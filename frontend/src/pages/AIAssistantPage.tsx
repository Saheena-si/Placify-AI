import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpenCheck,
  Bot,
  CheckCircle2,
  Loader2,
  MessageSquarePlus,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  deleteAIConversation,
  evaluatePracticeAnswer,
  fetchAIConversationDetail,
  fetchAIConversations,
  fetchAIStatus,
  generateInteractiveLesson,
  sendAIChatMessage,
} from '@/services/aiApi';
import type {
  AIConversationSummary,
  AIMessage,
  AIStatus,
  StructuredEvaluation,
  StructuredLesson,
} from '@/types/ai';

const SUGGESTED_PROMPTS = [
  'I want to learn DSA using Python.',
  'Teach me Java from basics.',
  'I want to learn Python automation.',
  'Teach me full-stack development.',
  'I want to learn DBMS for placements.',
  'Prepare me for technical interviews.',
  'Teach me machine learning.',
  'I want to learn cybersecurity.',
];

function extractErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null && 'response' in err) {
    const resp = (err as { response?: { data?: { detail?: string } } }).response;
    if (resp?.data?.detail) return resp.data.detail;
  }
  return fallback;
}

export function AIAssistantPage() {
  const [aiStatus, setAiStatus] = useState<AIStatus | null>(null);
  const [conversations, setConversations] = useState<AIConversationSummary[]>([]);
  const [activeConvoId, setActiveConvoId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [loadingInit, setLoadingInit] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Interactive lesson & practice evaluation drawer state
  const [showLessonForm, setShowLessonForm] = useState(false);
  const [lessonTopic, setLessonTopic] = useState('');
  const [lessonLevel, setLessonLevel] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner');
  const [lessonLanguage, setLessonLanguage] = useState('Python');
  const [generatingLesson, setGeneratingLesson] = useState(false);
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});
  const [evaluatingMsgId, setEvaluatingMsgId] = useState<string | null>(null);

  const loadInitialData = useCallback(async () => {
    setLoadingInit(true);
    try {
      const [statusData, convoList] = await Promise.all([
        fetchAIStatus(),
        fetchAIConversations(),
      ]);
      setAiStatus(statusData);
      setConversations(convoList);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load AI assistant status.'));
    } finally {
      setLoadingInit(false);
    }
  }, []);

  useEffect(() => {
    void loadInitialData();
  }, [loadInitialData]);

  const openConversation = async (convoId: string) => {
    setError(null);
    setActiveConvoId(convoId);
    try {
      const detail = await fetchAIConversationDetail(convoId);
      setMessages(detail.messages);
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not load conversation history.'));
    }
  };

  const handleNewConversation = () => {
    setActiveConvoId(null);
    setMessages([]);
    setError(null);
  };

  const handleDeleteConversation = async (convoId: string) => {
    try {
      await deleteAIConversation(convoId);
      setConversations((prev) => prev.filter((c) => c.id !== convoId));
      if (activeConvoId === convoId) {
        setActiveConvoId(null);
        setMessages([]);
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not delete conversation.'));
    }
  };

  const handleSendMessage = async (textOverride?: string) => {
    const content = (textOverride ?? inputText).trim();
    if (!content || sending) return;

    setSending(true);
    setError(null);
    if (!textOverride) setInputText('');

    try {
      const res = await sendAIChatMessage(content, activeConvoId ?? undefined);
      setActiveConvoId(res.conversation.id);
      setMessages((prev) => [...prev, res.user_message, res.assistant_message]);
      setConversations((prev) => {
        const filtered = prev.filter((c) => c.id !== res.conversation.id);
        return [res.conversation, ...filtered];
      });
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to get AI response.'));
    } finally {
      setSending(false);
    }
  };

  const handleGenerateLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lessonTopic.trim() || generatingLesson) return;

    setGeneratingLesson(true);
    setError(null);
    try {
      let targetConvoId = activeConvoId;
      if (!targetConvoId) {
        // Create or let chat establish conversation first if user wants history attached
        const res = await generateInteractiveLesson({
          topic: lessonTopic.trim(),
          learning_level: lessonLevel,
          preferred_language: lessonLanguage.trim() || 'Python',
        });
        const syntheticMsg: AIMessage = {
          id: `lesson-${Date.now()}`,
          conversation_id: 'standalone',
          role: 'assistant',
          content: `Interactive Lesson: ${res.topic}`,
          message_type: 'lesson',
          structured_payload: {
            ...(res.lesson as unknown as Record<string, unknown>),
            _topic: res.topic,
            _language: res.preferred_language,
          },
          created_at: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, syntheticMsg]);
      } else {
        await generateInteractiveLesson({
          topic: lessonTopic.trim(),
          learning_level: lessonLevel,
          preferred_language: lessonLanguage.trim() || 'Python',
          conversation_id: targetConvoId,
        });
        const detail = await fetchAIConversationDetail(targetConvoId);
        setMessages(detail.messages);
      }
      setLessonTopic('');
      setShowLessonForm(false);
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not generate interactive lesson.'));
    } finally {
      setGeneratingLesson(false);
    }
  };

  const handleEvaluatePractice = async (
    msgId: string,
    topic: string,
    question: string,
    language: string
  ) => {
    const answer = (answerDrafts[msgId] ?? '').trim();
    if (!answer) return;

    setEvaluatingMsgId(msgId);
    setError(null);
    try {
      const res = await evaluatePracticeAnswer({
        topic,
        question,
        student_answer: answer,
        preferred_language: language,
        conversation_id: activeConvoId ?? undefined,
      });

      if (activeConvoId) {
        const detail = await fetchAIConversationDetail(activeConvoId);
        setMessages(detail.messages);
      } else {
        const evalMsg: AIMessage = {
          id: `eval-${Date.now()}`,
          conversation_id: 'standalone',
          role: 'assistant',
          content: `Evaluation (${res.evaluation.score}/100): ${res.evaluation.constructive_feedback}`,
          message_type: 'evaluation',
          structured_payload: res.evaluation as unknown as Record<string, unknown>,
          created_at: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, evalMsg]);
      }
      setAnswerDrafts((prev) => ({ ...prev, [msgId]: '' }));
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to evaluate answer.'));
    } finally {
      setEvaluatingMsgId(null);
    }
  };

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-5 lg:flex-row">
      {/* Conversation History Sidebar */}
      <aside className="w-full shrink-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-navy-800 dark:bg-navy-900 lg:w-72">
        <button
          type="button"
          onClick={handleNewConversation}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-royal-600 to-accent-purple px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-95"
        >
          <MessageSquarePlus className="h-4 w-4" />
          <span>New Conversation</span>
        </button>

        <div className="mt-4">
          <p className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Conversation History
          </p>
          {loadingInit ? (
            <p className="mt-3 px-1 text-xs text-slate-400">Loading history...</p>
          ) : conversations.length === 0 ? (
            <p className="mt-3 px-1 text-xs text-slate-500 dark:text-slate-400">
              No saved conversations yet. Start chatting to create one.
            </p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {conversations.map((convo) => {
                const isActive = convo.id === activeConvoId;
                return (
                  <li
                    key={convo.id}
                    className={`group flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs transition ${
                      isActive
                        ? 'bg-royal-500/10 font-semibold text-royal-700 dark:bg-accent-purple/20 dark:text-white'
                        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => void openConversation(convo.id)}
                      className="min-w-0 flex-1 truncate text-left"
                    >
                      {convo.title}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteConversation(convo.id)}
                      aria-label={`Delete conversation ${convo.title}`}
                      className="rounded p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>

      {/* Main Tutor Workspace */}
      <section className="flex min-h-[640px] flex-1 flex-col rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-navy-800 dark:bg-navy-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-navy-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-royal-600 to-accent-purple text-white">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-navy-950 dark:text-white">
                AI Personal Learning Assistant
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Interactive Gemini tutor · Model: {aiStatus?.model ?? 'gemini-2.5-flash'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowLessonForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-navy-950 hover:bg-slate-100 dark:border-navy-800 dark:bg-navy-950 dark:text-white dark:hover:bg-navy-800"
          >
            <BookOpenCheck className="h-4 w-4 text-royal-600 dark:text-accent-violet" />
            <span>Interactive Lesson</span>
          </button>
        </div>

        {/* Missing Gemini API Key Banner */}
        {aiStatus && !aiStatus.configured && (
          <div
            role="status"
            className="mx-5 mt-4 flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <p className="font-semibold">Google Gemini API Key Not Configured</p>
              <p className="mt-1">{aiStatus.message}</p>
            </div>
          </div>
        )}

        {/* Interactive Lesson Generator Panel */}
        {showLessonForm && (
          <form
            onSubmit={handleGenerateLesson}
            className="mx-5 mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-navy-800 dark:bg-navy-950"
          >
            <p className="text-xs font-semibold text-navy-950 dark:text-white">
              Generate a Structured Interactive Lesson (with dry run &amp; practice question)
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <input
                type="text"
                value={lessonTopic}
                onChange={(e) => setLessonTopic(e.target.value)}
                placeholder="Topic (e.g., Binary Search)"
                aria-label="Lesson topic"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-navy-800 dark:bg-navy-900 dark:text-white"
              />
              <select
                value={lessonLevel}
                onChange={(e) =>
                  setLessonLevel(e.target.value as 'beginner' | 'intermediate' | 'advanced')
                }
                aria-label="Lesson level"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-navy-800 dark:bg-navy-900 dark:text-white"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
              <input
                type="text"
                value={lessonLanguage}
                onChange={(e) => setLessonLanguage(e.target.value)}
                placeholder="Language (Python / Java)"
                aria-label="Lesson programming language"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-navy-800 dark:bg-navy-900 dark:text-white"
              />
            </div>
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowLessonForm(false)}
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={generatingLesson}
                className="inline-flex items-center gap-1.5 rounded-lg bg-royal-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-royal-700 disabled:opacity-60"
              >
                {generatingLesson && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{generatingLesson ? 'Generating...' : 'Generate Lesson'}</span>
              </button>
            </div>
          </form>
        )}

        {error && (
          <div
            role="alert"
            className="mx-5 mt-4 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
          >
            {error}
          </div>
        )}

        {/* Messages Area */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.length === 0 ? (
            <div className="py-6">
              <div className="mx-auto max-w-2xl text-center">
                <Sparkles className="mx-auto h-8 w-8 text-royal-600 dark:text-accent-violet" />
                <h2 className="mt-3 text-base font-semibold text-navy-950 dark:text-white">
                  What would you like to learn today?
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Tell me your goal, or pick a prompt below. I&apos;ll identify your level, guide
                  you step by step, and evaluate your practice answers.
                </p>
              </div>

              <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
                {SUGGESTED_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void handleSendMessage(prompt)}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-left text-xs font-medium text-slate-700 transition hover:border-royal-500/40 hover:bg-white dark:border-navy-800 dark:bg-navy-950 dark:text-slate-200 dark:hover:bg-navy-800"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              if (msg.message_type === 'lesson' && msg.structured_payload) {
                const lesson = msg.structured_payload as unknown as StructuredLesson & {
                  _topic?: string;
                  _language?: string;
                };
                const topicLabel = lesson._topic || 'Practice Concept';
                const langLabel = lesson._language || lessonLanguage;
                return (
                  <div
                    key={msg.id}
                    className="rounded-2xl border border-royal-500/30 bg-slate-50 p-5 dark:border-royal-500/20 dark:bg-navy-950"
                  >
                    <p className="text-xs font-bold uppercase tracking-wider text-royal-600 dark:text-accent-violet">
                      Interactive Lesson
                    </p>
                    <p className="mt-2 text-sm font-semibold text-navy-950 dark:text-white">
                      {lesson.topic_introduction}
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                      {lesson.simple_explanation}
                    </p>
                    <div className="mt-3 rounded-xl bg-white p-3 text-xs dark:bg-navy-900">
                      <span className="font-semibold">Real-world example: </span>
                      {lesson.real_world_example}
                    </div>
                    {lesson.code_example && (
                      <pre className="mt-3 overflow-x-auto rounded-xl bg-navy-950 p-3 text-xs text-slate-100">
                        <code>{lesson.code_example}</code>
                      </pre>
                    )}
                    {lesson.line_by_line_explanation?.length > 0 && (
                      <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-slate-600 dark:text-slate-300">
                        {lesson.line_by_line_explanation.map((line, i) => (
                          <li key={i}>{line}</li>
                        ))}
                      </ul>
                    )}
                    <div className="mt-3 rounded-xl bg-white p-3 text-xs dark:bg-navy-900">
                      <span className="font-semibold">Dry Run: </span>
                      {lesson.dry_run}
                    </div>
                    <div className="mt-4 rounded-xl border border-accent-purple/30 bg-white p-4 dark:bg-navy-900">
                      <p className="text-xs font-semibold text-accent-purple dark:text-accent-violet">
                        Practice Question
                      </p>
                      <p className="mt-1 text-xs text-slate-700 dark:text-slate-200">
                        {lesson.practice_question}
                      </p>
                      <textarea
                        rows={3}
                        value={answerDrafts[msg.id] ?? ''}
                        onChange={(e) =>
                          setAnswerDrafts((prev) => ({ ...prev, [msg.id]: e.target.value }))
                        }
                        placeholder="Write your explanation or code snippet here for AI evaluation..."
                        className="mt-3 w-full rounded-lg border border-slate-300 bg-slate-50 p-2.5 text-xs text-slate-900 focus:border-royal-500 focus:outline-none dark:border-navy-800 dark:bg-navy-950 dark:text-white"
                      />
                      <div className="mt-2 flex justify-end">
                        <button
                          type="button"
                          disabled={evaluatingMsgId === msg.id}
                          onClick={() =>
                            void handleEvaluatePractice(
                              msg.id,
                              topicLabel,
                              lesson.practice_question,
                              langLabel
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg bg-royal-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-royal-700 disabled:opacity-60"
                        >
                          {evaluatingMsgId === msg.id && (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          )}
                          <span>Submit for AI Evaluation</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              }

              if (msg.message_type === 'evaluation' && msg.structured_payload) {
                const ev = msg.structured_payload as unknown as StructuredEvaluation;
                return (
                  <div
                    key={msg.id}
                    className="rounded-2xl border border-emerald-500/30 bg-emerald-50/50 p-4 text-xs dark:border-emerald-800 dark:bg-emerald-950/20"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-4 w-4" />
                        Answer Evaluation — Score: {ev.score}/100 ({ev.passed ? 'Passed' : 'Needs Revision'})
                      </span>
                      <span className="text-[11px] text-slate-500">{ev.understanding_level}</span>
                    </div>
                    <p className="mt-2 text-slate-700 dark:text-slate-200">
                      {ev.constructive_feedback}
                    </p>
                    {ev.weak_areas?.length > 0 && (
                      <p className="mt-2 text-amber-700 dark:text-amber-300">
                        Weak areas: {ev.weak_areas.join(', ')}
                      </p>
                    )}
                    <p className="mt-1 text-slate-600 dark:text-slate-400">
                      Next: {ev.revision_recommendation}
                    </p>
                  </div>
                );
              }

              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[82%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      isUser
                        ? 'bg-gradient-to-r from-royal-600 to-accent-purple text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-800 dark:border-navy-800 dark:bg-navy-950 dark:text-slate-200'
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              );
            })
          )}

          {sending && (
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-royal-600" />
              <span>Placify AI is thinking...</span>
            </div>
          )}
        </div>

        {/* Message Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSendMessage();
          }}
          className="border-t border-slate-200 p-4 dark:border-navy-800"
        >
          <div className="flex gap-2.5">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Ask a question, state your goal, or answer the tutor..."
              aria-label="Message AI Learning Assistant"
              className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-royal-500 focus:outline-none dark:border-navy-800 dark:bg-navy-950 dark:text-white"
            />
            <button
              type="submit"
              disabled={sending || !inputText.trim()}
              aria-label="Send message"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-royal-600 to-accent-purple px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
