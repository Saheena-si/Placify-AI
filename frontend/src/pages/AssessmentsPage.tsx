import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileQuestion,
  Loader2,
  Send,
} from 'lucide-react';
import {
  fetchAssessmentsOverview,
  fetchCourseAssessments,
  startQuizAttempt,
  submitAssignment,
  submitQuizAttempt,
} from '@/services/assessmentApi';
import type { AssignmentItem, QuizItem, SubmitQuizResult } from '@/types/assessment';

interface AssessmentsPageProps {
  defaultTab?: 'assignments' | 'quizzes';
}

export function AssessmentsPage({ defaultTab = 'assignments' }: AssessmentsPageProps) {
  const { courseId } = useParams<{ courseId: string }>();

  const [tab, setTab] = useState<'assignments' | 'quizzes'>(defaultTab);
  const [courseTitle, setCourseTitle] = useState<string | null>(null);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [quizzes, setQuizzes] = useState<QuizItem[]>([]);
  const [areasToImprove, setAreasToImprove] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Assignment submission drafts
  const [textDrafts, setTextDrafts] = useState<Record<string, string>>({});
  const [codeDrafts, setCodeDrafts] = useState<Record<string, string>>({});
  const [urlDrafts, setUrlDrafts] = useState<Record<string, string>>({});
  const [submittingAssignId, setSubmittingAssignId] = useState<string | null>(null);

  // Active Quiz state
  const [activeQuiz, setActiveQuiz] = useState<QuizItem | null>(null);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, number[]>>({});
  const [submittingQuiz, setSubmittingQuiz] = useState(false);
  const [quizResult, setQuizResult] = useState<SubmitQuizResult | null>(null);

  useEffect(() => {
    setTab(defaultTab);
  }, [defaultTab]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (courseId) {
        const res = await fetchCourseAssessments(courseId);
        setCourseTitle(res.course_title);
        setAssignments(res.assignments);
        setQuizzes(res.quizzes);
      } else {
        const res = await fetchAssessmentsOverview();
        setCourseTitle(null);
        setAssignments(res.available_assignments);
        setQuizzes(res.quizzes);
        setAreasToImprove(res.areas_to_improve);
      }
    } catch (err) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setError(detail ?? 'Unable to load assignments and quizzes.');
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAssignmentSubmit = async (assignmentId: string) => {
    setSubmittingAssignId(assignmentId);
    setError(null);
    try {
      await submitAssignment(assignmentId, {
        submission_text: textDrafts[assignmentId] || undefined,
        code_submission: codeDrafts[assignmentId] || undefined,
        github_url: urlDrafts[assignmentId] || undefined,
      });
      await loadData();
    } catch (err) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setError(detail ?? 'Failed to submit assignment.');
    } finally {
      setSubmittingAssignId(null);
    }
  };

  const handleStartQuiz = async (quiz: QuizItem) => {
    setError(null);
    setQuizResult(null);
    setAnswers({});
    try {
      const started = await startQuizAttempt(quiz.id);
      setActiveQuiz(quiz);
      setAttemptId(started.attempt_id);
    } catch (err) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setError(detail ?? 'Could not start quiz.');
    }
  };

  const toggleOption = (qId: string, idx: number, type: 'single_choice' | 'multiple_select') => {
    setAnswers((prev) => {
      if (type === 'single_choice') {
        return { ...prev, [qId]: [idx] };
      }
      const curr = prev[qId] ?? [];
      return {
        ...prev,
        [qId]: curr.includes(idx) ? curr.filter((i) => i !== idx) : [...curr, idx],
      };
    });
  };

  const handleSubmitQuiz = async () => {
    if (!activeQuiz) return;
    setSubmittingQuiz(true);
    setError(null);
    try {
      const res = await submitQuizAttempt(activeQuiz.id, {
        attempt_id: attemptId ?? undefined,
        answers,
      });
      setQuizResult(res);
      await loadData();
    } catch (err) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setError(detail ?? 'Failed to submit quiz.');
    } finally {
      setSubmittingQuiz(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-950 dark:text-white">
            {courseTitle ? `${courseTitle} — Assessments` : 'Assignments & Quizzes'}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Submit course assignments and complete timed quizzes to satisfy certificate requirements.
          </p>
        </div>

        <div className="flex gap-2 rounded-xl bg-slate-100 p-1 dark:bg-navy-900">
          <button
            type="button"
            onClick={() => setTab('assignments')}
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold ${
              tab === 'assignments'
                ? 'bg-white text-navy-950 shadow-sm dark:bg-navy-800 dark:text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Assignments ({assignments.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('quizzes')}
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold ${
              tab === 'quizzes'
                ? 'bg-white text-navy-950 shadow-sm dark:bg-navy-800 dark:text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Quizzes ({quizzes.length})
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {areasToImprove.length > 0 && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <p className="font-semibold">Areas to Improve</p>
          <ul className="mt-1 list-disc pl-5">
            {areasToImprove.map((area) => (
              <li key={area}>{area}</li>
            ))}
          </ul>
        </div>
      )}

      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-navy-800 dark:bg-navy-900" />
      ) : tab === 'assignments' ? (
        assignments.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-navy-800 dark:bg-navy-900">
            <ClipboardCheck className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-3 text-sm font-semibold text-navy-950 dark:text-white">
              No assignments available yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Enroll in a free course to unlock its mandatory assignments.
            </p>
            <Link
              to="/courses"
              className="mt-4 inline-block rounded-xl bg-royal-600 px-4 py-2 text-xs font-semibold text-white"
            >
              Explore Free Courses
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            {assignments.map((assign) => (
              <div
                key={assign.id}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-navy-800 dark:bg-navy-900"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    {assign.course_title && (
                      <p className="text-xs font-semibold text-royal-600 dark:text-accent-violet">
                        {assign.course_title}
                      </p>
                    )}
                    <h2 className="text-lg font-bold text-navy-950 dark:text-white">
                      {assign.title}
                    </h2>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold capitalize text-slate-700 dark:bg-navy-950 dark:text-slate-300">
                    {assign.latest_submission ? assign.latest_submission.status.replace('_', ' ') : 'Not submitted'}
                  </span>
                </div>

                <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{assign.description}</p>
                <p className="mt-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-700 dark:bg-navy-950 dark:text-slate-300">
                  <span className="font-semibold">Instructions: </span>
                  {assign.instructions}
                </p>

                {assign.evaluation_criteria.length > 0 && (
                  <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-slate-500 dark:text-slate-400">
                    {assign.evaluation_criteria.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                )}

                {assign.latest_submission && (
                  <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-navy-800 dark:bg-navy-950">
                    <p className="font-semibold text-navy-950 dark:text-white">
                      Latest Submission ({new Date(assign.latest_submission.submitted_at).toLocaleString()})
                    </p>
                    {assign.latest_submission.score !== null && (
                      <p className="mt-1">Score: {assign.latest_submission.score}/100</p>
                    )}
                    {assign.latest_submission.feedback && (
                      <p className="mt-1 text-slate-600 dark:text-slate-300">
                        Feedback: {assign.latest_submission.feedback}
                      </p>
                    )}
                  </div>
                )}

                <div className="mt-4 space-y-3 border-t border-slate-200 pt-4 dark:border-navy-800">
                  <input
                    type="url"
                    value={urlDrafts[assign.id] ?? ''}
                    onChange={(e) => setUrlDrafts((p) => ({ ...p, [assign.id]: e.target.value }))}
                    placeholder="GitHub repository URL (optional, https://...)"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-navy-800 dark:bg-navy-950 dark:text-white"
                  />
                  <textarea
                    rows={3}
                    value={codeDrafts[assign.id] ?? ''}
                    onChange={(e) => setCodeDrafts((p) => ({ ...p, [assign.id]: e.target.value }))}
                    placeholder="Paste your code solution (evaluated via rubric/review, never executed unsafely)..."
                    className="w-full rounded-xl border border-slate-300 bg-white p-3 font-mono text-xs dark:border-navy-800 dark:bg-navy-950 dark:text-white"
                  />
                  <textarea
                    rows={2}
                    value={textDrafts[assign.id] ?? ''}
                    onChange={(e) => setTextDrafts((p) => ({ ...p, [assign.id]: e.target.value }))}
                    placeholder="Notes or explanation..."
                    className="w-full rounded-xl border border-slate-300 bg-white p-3 text-xs dark:border-navy-800 dark:bg-navy-950 dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={submittingAssignId === assign.id}
                    onClick={() => void handleAssignmentSubmit(assign.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-royal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-royal-700 disabled:opacity-60"
                  >
                    {submittingAssignId === assign.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    <span>Submit Assignment</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : quizzes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-navy-800 dark:bg-navy-900">
          <FileQuestion className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-3 text-sm font-semibold text-navy-950 dark:text-white">
            No quizzes available yet
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Enroll in a free course to attempt topic quizzes and final assessments.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {quizzes.map((quiz) => (
            <div
              key={quiz.id}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-navy-800 dark:bg-navy-900"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  {quiz.course_title && (
                    <p className="text-xs font-semibold text-royal-600 dark:text-accent-violet">
                      {quiz.course_title}
                    </p>
                  )}
                  <h2 className="text-lg font-bold text-navy-950 dark:text-white">{quiz.title}</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    {quiz.questions.length} questions · Pass ≥ {quiz.passing_percentage}%
                    {quiz.time_limit_minutes ? ` · ${quiz.time_limit_minutes} min limit` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  {quiz.best_score !== null && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                        quiz.passed
                          ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {quiz.passed && <CheckCircle2 className="h-3.5 w-3.5" />}
                      Best: {quiz.best_score}%
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleStartQuiz(quiz)}
                    className="rounded-xl bg-gradient-to-r from-royal-600 to-accent-purple px-4 py-2 text-xs font-semibold text-white"
                  >
                    {quiz.attempts.length > 0 ? 'Retry Quiz' : 'Start Quiz'}
                  </button>
                </div>
              </div>

              {activeQuiz?.id === quiz.id && (
                <div className="mt-5 space-y-4 border-t border-slate-200 pt-5 dark:border-navy-800">
                  {quiz.time_limit_minutes && (
                    <p className="inline-flex items-center gap-1.5 text-xs font-medium text-royal-600 dark:text-accent-violet">
                      <Clock className="h-3.5 w-3.5" />
                      <span>Timed attempt started — {quiz.time_limit_minutes} minutes allowed</span>
                    </p>
                  )}

                  {!quizResult ? (
                    <>
                      {quiz.questions.map((q, idx) => (
                        <div
                          key={q.id}
                          className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-navy-800 dark:bg-navy-950"
                        >
                          <p className="text-sm font-semibold text-navy-950 dark:text-white">
                            Q{idx + 1}. {q.question_text}
                          </p>
                          {q.code_snippet && (
                            <pre className="mt-2 overflow-x-auto rounded-lg bg-navy-950 p-3 text-xs text-slate-100">
                              <code>{q.code_snippet}</code>
                            </pre>
                          )}
                          <div className="mt-3 space-y-2">
                            {q.options.map((opt, optIdx) => {
                              const checked = (answers[q.id] ?? []).includes(optIdx);
                              return (
                                <label
                                  key={optIdx}
                                  className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-navy-800 dark:bg-navy-900"
                                >
                                  <input
                                    type={q.question_type === 'single_choice' ? 'radio' : 'checkbox'}
                                    name={`q-${q.id}`}
                                    checked={checked}
                                    onChange={() => toggleOption(q.id, optIdx, q.question_type)}
                                  />
                                  <span>{opt}</span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      ))}

                      <button
                        type="button"
                        disabled={submittingQuiz}
                        onClick={() => void handleSubmitQuiz()}
                        className="inline-flex items-center gap-2 rounded-xl bg-royal-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-royal-700 disabled:opacity-60"
                      >
                        {submittingQuiz && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        <span>Submit Quiz</span>
                      </button>
                    </>
                  ) : (
                    <div className="space-y-3">
                      <div className="rounded-xl border border-royal-500/30 bg-royal-500/5 p-4 text-sm">
                        <p className="font-bold text-navy-950 dark:text-white">
                          Score: {quizResult.attempt.score_percentage}% ({quizResult.attempt.correct_count}/
                          {quizResult.attempt.total_questions}) —{' '}
                          {quizResult.attempt.passed ? 'Passed!' : 'Needs Retry'}
                        </p>
                      </div>
                      {quizResult.question_results.map((res, idx) => (
                        <div
                          key={res.id}
                          className={`rounded-xl border p-4 text-xs ${
                            res.is_correct
                              ? 'border-emerald-300 bg-emerald-50/50 dark:border-emerald-800 dark:bg-emerald-950/20'
                              : 'border-rose-300 bg-rose-50/50 dark:border-rose-800 dark:bg-rose-950/20'
                          }`}
                        >
                          <p className="font-semibold">
                            Q{idx + 1}. {res.question_text}
                          </p>
                          <p className="mt-1">
                            {res.is_correct ? 'Correct' : 'Incorrect'} — {res.explanation}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
