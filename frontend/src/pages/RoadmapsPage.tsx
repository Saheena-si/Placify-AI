import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  Loader2,
  Map,
  Pause,
  Play,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import {
  evaluatePracticeAnswer,
  fetchAIStatus,
  fetchMyRoadmaps,
  generateAIRoadmap,
  generateInteractiveLesson,
  updateRoadmapState,
} from '@/services/aiApi';
import type { AIStatus, LearningRoadmap, StructuredLesson } from '@/types/ai';

const GOAL_PRESETS = [
  'Software Engineer',
  'Python Developer',
  'Java Developer',
  'Full Stack Developer',
  'AI/ML Engineer',
  'Data Analyst',
  'Cybersecurity Engineer',
  'DSA and Coding Interview Preparation',
];

function getErrMsg(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null && 'response' in err) {
    const resp = (err as { response?: { data?: { detail?: string } } }).response;
    if (resp?.data?.detail) return resp.data.detail;
  }
  return fallback;
}

export function RoadmapsPage() {
  const [aiStatus, setAiStatus] = useState<AIStatus | null>(null);
  const [roadmaps, setRoadmaps] = useState<LearningRoadmap[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Generation Form
  const [goal, setGoal] = useState('Software Engineer');
  const [level, setLevel] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner');
  const [language, setLanguage] = useState('Python');
  const [weeklyHours, setWeeklyHours] = useState('6-8 hours/week');

  // Interactive Lesson + Evaluation modal state for a roadmap lesson
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [activeLessonContent, setActiveLessonContent] = useState<StructuredLesson | null>(null);
  const [activeLessonTopic, setActiveLessonTopic] = useState('');
  const [lessonLoading, setLessonLoading] = useState(false);
  const [answerText, setAnswerText] = useState('');
  const [evaluating, setEvaluating] = useState(false);
  const [evalMessage, setEvalMessage] = useState<string | null>(null);
  const [confirmRegenerate, setConfirmRegenerate] = useState(false);

  const loadRoadmaps = useCallback(async () => {
    setLoading(true);
    try {
      const [statusData, list] = await Promise.all([fetchAIStatus(), fetchMyRoadmaps()]);
      setAiStatus(statusData);
      setRoadmaps(list);
      setSelectedId((prev) => prev ?? (list[0]?.id ?? null));
    } catch (err) {
      setError(getErrMsg(err, 'Unable to load roadmaps.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRoadmaps();
  }, [loadRoadmaps]);

  const selectedRoadmap = roadmaps.find((r) => r.id === selectedId) ?? roadmaps[0] ?? null;

  const handleGenerate = async (e: React.FormEvent, regenerateId?: string) => {
    e.preventDefault();
    if (!goal.trim() || generating) return;
    setGenerating(true);
    setError(null);
    setConfirmRegenerate(false);
    try {
      const created = await generateAIRoadmap({
        learning_goal: goal.trim(),
        knowledge_level: level,
        preferred_language: language.trim() || 'Python',
        weekly_hours: weeklyHours.trim() || '6-8 hours/week',
        regenerate_roadmap_id: regenerateId,
      });
      setRoadmaps((prev) => {
        const filtered = prev.filter((r) => r.id !== created.id);
        return [created, ...filtered];
      });
      setSelectedId(created.id);
    } catch (err) {
      setError(getErrMsg(err, 'Failed to generate roadmap.'));
    } finally {
      setGenerating(false);
    }
  };

  const handleTogglePause = async (roadmap: LearningRoadmap) => {
    const nextStatus = roadmap.status === 'paused' ? 'active' : 'paused';
    try {
      const updated = await updateRoadmapState(roadmap.id, { status: nextStatus });
      setRoadmaps((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    } catch (err) {
      setError(getErrMsg(err, 'Could not update roadmap status.'));
    }
  };

  const handleOpenLesson = async (
    lessonId: string,
    topic: string,
    existingContent: StructuredLesson | null
  ) => {
    setActiveLessonId(lessonId);
    setActiveLessonTopic(topic);
    setEvalMessage(null);
    setAnswerText('');

    if (existingContent) {
      setActiveLessonContent(existingContent);
      return;
    }

    setLessonLoading(true);
    setActiveLessonContent(null);
    try {
      const res = await generateInteractiveLesson({
        topic,
        learning_level: selectedRoadmap?.difficulty ?? 'beginner',
        preferred_language: language,
        roadmap_lesson_id: lessonId,
      });
      setActiveLessonContent(res.lesson);
    } catch (err) {
      setError(getErrMsg(err, 'Could not generate interactive lesson content.'));
      setActiveLessonId(null);
    } finally {
      setLessonLoading(false);
    }
  };

  const handleEvaluateLessonAnswer = async () => {
    if (!activeLessonId || !activeLessonContent || !answerText.trim()) return;
    setEvaluating(true);
    setEvalMessage(null);
    try {
      const res = await evaluatePracticeAnswer({
        topic: activeLessonTopic,
        question: activeLessonContent.practice_question,
        student_answer: answerText.trim(),
        preferred_language: language,
        roadmap_lesson_id: activeLessonId,
      });
      setEvalMessage(
        `Score: ${res.evaluation.score}/100 — ${
          res.lesson_marked_completed
            ? 'Passed! Lesson marked completed.'
            : 'Revision needed before completion.'
        } ${res.evaluation.constructive_feedback}`
      );
      await loadRoadmaps();
    } catch (err) {
      setError(getErrMsg(err, 'Failed to evaluate practice answer.'));
    } finally {
      setEvaluating(false);
    }
  };

  const handleManualValidateLesson = async (roadmapId: string, lessonId: string) => {
    try {
      const updated = await updateRoadmapState(roadmapId, { complete_lesson_id: lessonId });
      setRoadmaps((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    } catch (err) {
      setError(getErrMsg(err, 'Could not mark lesson completed.'));
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-navy-950 dark:text-white">
          My Learning Roadmaps
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Generate personalized multi-module roadmaps with Gemini AI and track lesson completion.
        </p>
      </div>

      {aiStatus && !aiStatus.configured && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">Gemini API Key Required for Roadmap Generation</p>
            <p className="mt-0.5">{aiStatus.message}</p>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
        >
          {error}
        </div>
      )}

      {/* Roadmap Generator Card */}
      <form
        onSubmit={(e) => void handleGenerate(e)}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-navy-800 dark:bg-navy-900"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-navy-950 dark:text-white">
          <Sparkles className="h-4 w-4 text-royal-600 dark:text-accent-violet" />
          <span>Generate a Personalized Roadmap</span>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {GOAL_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setGoal(preset)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                goal === preset
                  ? 'bg-royal-600 text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-navy-800 dark:bg-navy-950 dark:text-slate-300'
              }`}
            >
              {preset}
            </button>
          ))}
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="roadmap-goal" className="block text-xs font-medium">
              Target Goal
            </label>
            <input
              id="roadmap-goal"
              type="text"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-navy-800 dark:bg-navy-950 dark:text-white"
            />
          </div>
          <div>
            <label htmlFor="roadmap-level" className="block text-xs font-medium">
              Knowledge Level
            </label>
            <select
              id="roadmap-level"
              value={level}
              onChange={(e) =>
                setLevel(e.target.value as 'beginner' | 'intermediate' | 'advanced')
              }
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-navy-800 dark:bg-navy-950 dark:text-white"
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </div>
          <div>
            <label htmlFor="roadmap-lang" className="block text-xs font-medium">
              Preferred Language
            </label>
            <input
              id="roadmap-lang"
              type="text"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-navy-800 dark:bg-navy-950 dark:text-white"
            />
          </div>
          <div>
            <label htmlFor="roadmap-hours" className="block text-xs font-medium">
              Weekly Study Time
            </label>
            <input
              id="roadmap-hours"
              type="text"
              value={weeklyHours}
              onChange={(e) => setWeeklyHours(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-navy-800 dark:bg-navy-950 dark:text-white"
            />
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            disabled={generating}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-royal-600 to-accent-purple px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-60"
          >
            {generating && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{generating ? 'Generating Roadmap...' : 'Generate Roadmap'}</span>
          </button>
        </div>
      </form>

      {/* Roadmaps List & Detail */}
      {loading ? (
        <div className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-navy-800 dark:bg-navy-900" />
      ) : roadmaps.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-navy-800 dark:bg-navy-900">
          <Map className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-3 text-sm font-semibold text-navy-950 dark:text-white">
            No saved roadmaps yet
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Select a career goal above and generate your first personalized roadmap.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-3">
            {roadmaps.map((rm) => (
              <button
                key={rm.id}
                type="button"
                onClick={() => setSelectedId(rm.id)}
                className={`w-full rounded-2xl border p-4 text-left transition ${
                  selectedRoadmap?.id === rm.id
                    ? 'border-royal-600 bg-royal-500/5 shadow-sm dark:border-accent-violet dark:bg-navy-900'
                    : 'border-slate-200 bg-white hover:border-slate-300 dark:border-navy-800 dark:bg-navy-900'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-navy-950 dark:text-white">
                    {rm.title}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold capitalize text-slate-600 dark:bg-navy-950 dark:text-slate-300">
                    {rm.status}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {rm.learning_goal} · {rm.progress_percentage}% complete
                </p>
              </button>
            ))}
          </div>

          {selectedRoadmap && (
            <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-navy-800 dark:bg-navy-900 lg:col-span-2">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-navy-950 dark:text-white">
                    {selectedRoadmap.title}
                  </h2>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {selectedRoadmap.learning_goal} · {selectedRoadmap.difficulty} ·{' '}
                    {selectedRoadmap.estimated_duration ?? 'Self-paced'}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleTogglePause(selectedRoadmap)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-navy-800 dark:text-slate-200 dark:hover:bg-navy-800"
                  >
                    {selectedRoadmap.status === 'paused' ? (
                      <>
                        <Play className="h-3.5 w-3.5" />
                        <span>Resume</span>
                      </>
                    ) : (
                      <>
                        <Pause className="h-3.5 w-3.5" />
                        <span>Pause</span>
                      </>
                    )}
                  </button>

                  {!confirmRegenerate ? (
                    <button
                      type="button"
                      onClick={() => setConfirmRegenerate(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-navy-800 dark:text-slate-200 dark:hover:bg-navy-800"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Regenerate</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => void handleGenerate(e, selectedRoadmap.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                    >
                      Confirm Regenerate
                    </button>
                  )}
                </div>
              </div>

              <p className="text-sm text-slate-600 dark:text-slate-300">
                {selectedRoadmap.description}
              </p>

              <div>
                <div className="flex justify-between text-xs font-semibold">
                  <span>Overall Roadmap Progress</span>
                  <span>{selectedRoadmap.progress_percentage}%</span>
                </div>
                <div className="mt-1.5 h-2 w-full rounded-full bg-slate-100 dark:bg-navy-950">
                  <div
                    className="h-2 rounded-full bg-gradient-to-r from-royal-600 to-accent-purple"
                    style={{ width: `${selectedRoadmap.progress_percentage}%` }}
                  />
                </div>
              </div>

              <div className="space-y-4">
                {selectedRoadmap.modules.map((mod) => (
                  <div
                    key={mod.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-navy-800 dark:bg-navy-950/60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-navy-950 dark:text-white">
                        {mod.title}
                      </h3>
                      <span className="text-[11px] font-medium capitalize text-slate-500">
                        {mod.status.replace('_', ' ')}
                      </span>
                    </div>
                    {mod.description && (
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                        {mod.description}
                      </p>
                    )}

                    <ul className="mt-3 space-y-2">
                      {mod.lessons.map((lesson) => (
                        <li
                          key={lesson.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-navy-800 dark:bg-navy-900"
                        >
                          <div className="flex items-center gap-2">
                            {lesson.is_completed ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                            ) : (
                              <Circle className="h-4 w-4 text-slate-400" />
                            )}
                            <span className="font-medium text-navy-950 dark:text-white">
                              {lesson.title}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                void handleOpenLesson(
                                  lesson.id,
                                  lesson.topic,
                                  lesson.lesson_content
                                )
                              }
                              className="rounded-lg bg-royal-500/10 px-2.5 py-1 text-[11px] font-semibold text-royal-700 hover:bg-royal-500/20 dark:text-royal-300"
                            >
                              Learn &amp; Practice
                            </button>
                            {!lesson.is_completed && (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleManualValidateLesson(selectedRoadmap.id, lesson.id)
                                }
                                className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 dark:border-navy-800 dark:text-slate-300"
                              >
                                Mark Done
                              </button>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Interactive Lesson & Practice Answer Modal */}
      {activeLessonId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-sm">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-navy-800 dark:bg-navy-900">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-navy-950 dark:text-white">
                {activeLessonTopic}
              </h3>
              <button
                type="button"
                onClick={() => setActiveLessonId(null)}
                className="text-xs font-semibold text-slate-500 hover:text-navy-950 dark:hover:text-white"
              >
                Close
              </button>
            </div>

            {lessonLoading ? (
              <div className="flex items-center gap-2 py-8 text-sm text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-royal-600" />
                <span>Generating interactive lesson with Gemini...</span>
              </div>
            ) : (
              activeLessonContent && (
                <div className="mt-4 space-y-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  <p className="font-semibold text-navy-950 dark:text-white">
                    {activeLessonContent.topic_introduction}
                  </p>
                  <p>{activeLessonContent.simple_explanation}</p>
                  {activeLessonContent.code_example && (
                    <pre className="overflow-x-auto rounded-xl bg-navy-950 p-3 text-slate-100">
                      <code>{activeLessonContent.code_example}</code>
                    </pre>
                  )}
                  <p>
                    <span className="font-semibold">Dry Run: </span>
                    {activeLessonContent.dry_run}
                  </p>
                  <div className="rounded-xl border border-accent-purple/30 bg-slate-50 p-4 dark:bg-navy-950">
                    <p className="font-semibold text-accent-purple dark:text-accent-violet">
                      Practice Task: {activeLessonContent.practice_question}
                    </p>
                    <textarea
                      rows={3}
                      value={answerText}
                      onChange={(e) => setAnswerText(e.target.value)}
                      placeholder="Submit your answer for AI evaluation..."
                      className="mt-2 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs dark:border-navy-800 dark:bg-navy-900 dark:text-white"
                    />
                    {evalMessage && (
                      <p className="mt-2 font-medium text-emerald-700 dark:text-emerald-300">
                        {evalMessage}
                      </p>
                    )}
                    <div className="mt-3 flex justify-end">
                      <button
                        type="button"
                        disabled={evaluating || !answerText.trim()}
                        onClick={() => void handleEvaluateLessonAnswer()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-royal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-royal-700 disabled:opacity-60"
                      >
                        {evaluating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        <span>Evaluate Answer</span>
                      </button>
                    </div>
                  </div>
                </div>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
}
