import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  ExternalLink,
  Loader2,
  PlayCircle,
} from 'lucide-react';
import { extractApiErrorMessage } from '@/services/api';
import {
  completeCourseLesson,
  fetchCourseDetail,
  startCourseLesson,
  updateLessonVideoProgress,
} from '@/services/courseApi';
import type { CourseDetail, CourseLesson } from '@/types/course';

export function CoursePlayerPage() {
  const { courseId } = useParams<{ courseId: string }>();

  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [collapsedModules, setCollapsedModules] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [completing, setCompleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadCourse = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    try {
      const data = await fetchCourseDetail(courseId);
      setCourse(data);
      const firstLesson = data.modules[0]?.lessons[0]?.id ?? null;
      setActiveLessonId((prev) => prev ?? firstLesson);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Unable to load course content.'));
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    void loadCourse();
  }, [loadCourse]);

  const orderedLessons = useMemo<CourseLesson[]>(() => {
    if (!course) return [];
    return course.modules.flatMap((m) => m.lessons);
  }, [course]);

  const activeIndex = orderedLessons.findIndex((l) => l.id === activeLessonId);
  const activeLesson = activeIndex >= 0 ? orderedLessons[activeIndex] : orderedLessons[0] ?? null;

  useEffect(() => {
    if (course?.is_enrolled && activeLesson) {
      void startCourseLesson(activeLesson.id).catch(() => {});
    }
  }, [course?.is_enrolled, activeLesson?.id]);

  const handleCompleteLesson = async () => {
    if (!activeLesson || completing) return;
    setCompleting(true);
    setError(null);
    try {
      await completeCourseLesson(activeLesson.id);
      await loadCourse();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Could not mark lesson completed.'));
    } finally {
      setCompleting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl">
        <div className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-navy-800 dark:bg-navy-900" />
      </div>
    );
  }

  if (!course) {
    return (
      <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-navy-800 dark:bg-navy-900">
        <p className="text-sm font-semibold">{error ?? 'Course not found.'}</p>
        <Link to="/courses" className="mt-4 inline-block text-xs font-semibold text-royal-600">
          ← Back to Courses
        </Link>
      </div>
    );
  }

  if (!course.is_enrolled) {
    return (
      <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-navy-800 dark:bg-navy-900">
        <p className="text-base font-bold text-navy-950 dark:text-white">
          Enroll to access {course.title}
        </p>
        <p className="mt-2 text-xs text-slate-500">
          Free enrollment unlocks lesson progress tracking, notes, and completion certificates.
        </p>
        <Link
          to={`/courses/${course.id}`}
          className="mt-5 inline-flex items-center rounded-xl bg-royal-600 px-5 py-2.5 text-xs font-semibold text-white"
        >
          Go to Course Details to Enroll
        </Link>
      </div>
    );
  }

  const completedCount = orderedLessons.filter((l) => l.lesson_status === 'completed').length;
  const remainingCount = Math.max(0, orderedLessons.length - completedCount);

  return (
    <div className="mx-auto grid max-w-7xl gap-6 lg:grid-cols-12">
      {/* Left Sidebar: Modules & Lessons */}
      <aside className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-navy-800 dark:bg-navy-900 lg:col-span-3">
        <Link
          to={`/courses/${course.id}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-royal-600 hover:underline dark:text-accent-violet"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{course.title}</span>
        </Link>

        <div className="mt-4 space-y-3">
          {course.modules.map((mod) => {
            const isCollapsed = Boolean(collapsedModules[mod.id]);
            return (
              <div key={mod.id} className="rounded-xl border border-slate-200 dark:border-navy-800">
                <button
                  type="button"
                  onClick={() =>
                    setCollapsedModules((prev) => ({ ...prev, [mod.id]: !prev[mod.id] }))
                  }
                  className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-xs font-semibold text-navy-950 dark:text-white"
                >
                  <span className="truncate">{mod.title}</span>
                  {isCollapsed ? (
                    <ChevronRight className="h-4 w-4 shrink-0" />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0" />
                  )}
                </button>
                {!isCollapsed && (
                  <ul className="space-y-1 border-t border-slate-200 p-2 dark:border-navy-800">
                    {mod.lessons.map((lesson) => {
                      const isCurrent = lesson.id === activeLesson?.id;
                      const isDone = lesson.lesson_status === 'completed';
                      return (
                        <li key={lesson.id}>
                          <button
                            type="button"
                            onClick={() => setActiveLessonId(lesson.id)}
                            className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition ${
                              isCurrent
                                ? 'bg-royal-500/10 font-semibold text-royal-700 dark:bg-accent-purple/20 dark:text-white'
                                : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-navy-800'
                            }`}
                          >
                            {isDone ? (
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                            ) : (
                              <Circle className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                            )}
                            <span className="truncate">{lesson.title}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </aside>

      {/* Main Section: Lesson Content, Video, Notes & Navigation */}
      <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-navy-800 dark:bg-navy-900 lg:col-span-6">
        {error && (
          <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {activeLesson ? (
          <>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-royal-600 dark:text-accent-violet">
                Lesson {activeIndex + 1} of {orderedLessons.length}
              </p>
              <h1 className="mt-1 text-2xl font-bold text-navy-950 dark:text-white">
                {activeLesson.title}
              </h1>
              {activeLesson.description && (
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                  {activeLesson.description}
                </p>
              )}
            </div>

            {/* Video Area (only verified playback for html5; external links clearly marked) */}
            {activeLesson.video_url && activeLesson.video_provider === 'html5' && (
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-black dark:border-navy-800">
                <video
                  controls
                  className="w-full"
                  src={activeLesson.video_url}
                  onTimeUpdate={(e) => {
                    const el = e.currentTarget;
                    if (el.duration > 0 && Math.floor(el.currentTime) % 10 === 0) {
                      void updateLessonVideoProgress(activeLesson.id, {
                        watched_duration_seconds: Math.floor(el.currentTime),
                        total_duration_seconds: Math.floor(el.duration),
                        provider: 'html5',
                      }).catch(() => {});
                    }
                  }}
                />
                <p className="bg-navy-950 px-3 py-1.5 text-[11px] text-slate-300">
                  Verified watched: {activeLesson.watched_percentage}%
                </p>
              </div>
            )}

            {activeLesson.video_url &&
              (activeLesson.video_provider === 'external' ||
                activeLesson.video_provider === 'youtube') && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <PlayCircle className="h-4 w-4" />
                      External Video Resource
                    </span>
                    <a
                      href={activeLesson.video_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-semibold underline"
                    >
                      Open Video <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                  <p className="mt-1">
                    External video playback cannot be reliably verified automatically; complete the
                    lesson study notes and assessments below before marking complete.
                  </p>
                </div>
              )}

            {/* Lesson Content */}
            <div className="whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm leading-relaxed text-slate-800 dark:border-navy-800 dark:bg-navy-950 dark:text-slate-200">
              {activeLesson.content}
            </div>

            {activeLesson.notes && (
              <div className="rounded-xl border border-royal-500/20 bg-royal-500/5 p-4 text-xs text-slate-700 dark:text-slate-300">
                <p className="font-semibold text-royal-700 dark:text-royal-300">Learning Notes</p>
                <p className="mt-1">{activeLesson.notes}</p>
              </div>
            )}

            {activeLesson.resources.length > 0 && (
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Reference Resources
                </h2>
                <ul className="mt-2 space-y-1.5">
                  {activeLesson.resources.map((res) => (
                    <li key={res.url}>
                      <a
                        href={res.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-royal-600 hover:underline dark:text-accent-violet"
                      >
                        <span>{res.title}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Lesson Navigation & Completion */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-navy-800">
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={activeIndex <= 0}
                  onClick={() => setActiveLessonId(orderedLessons[activeIndex - 1].id)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-navy-800 dark:text-slate-200"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  disabled={activeIndex < 0 || activeIndex >= orderedLessons.length - 1}
                  onClick={() => setActiveLessonId(orderedLessons[activeIndex + 1].id)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-navy-800 dark:text-slate-200"
                >
                  <span>Next</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              {activeLesson.lesson_status === 'completed' ? (
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  Completed
                </span>
              ) : (
                <button
                  type="button"
                  disabled={completing}
                  onClick={() => void handleCompleteLesson()}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-royal-600 to-accent-purple px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
                >
                  {completing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Mark as Completed</span>
                </button>
              )}
            </div>
          </>
        ) : (
          <p className="text-sm text-slate-500">No lessons published in this course yet.</p>
        )}
      </section>

      {/* Right Section: Progress, Assessments & Completion Criteria */}
      <aside className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-navy-800 dark:bg-navy-900 lg:col-span-3">
        <div>
          <h2 className="text-sm font-semibold text-navy-950 dark:text-white">Course Progress</h2>
          <p className="mt-2 text-2xl font-bold text-royal-600 dark:text-accent-violet">
            {course.progress_percentage}%
          </p>
          <div className="mt-2 h-2 w-full rounded-full bg-slate-100 dark:bg-navy-950">
            <div
              className="h-2 rounded-full bg-gradient-to-r from-royal-600 to-accent-purple transition-all"
              style={{ width: `${course.progress_percentage}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {completedCount} completed · {remainingCount} remaining
          </p>
        </div>

        <div className="border-t border-slate-200 pt-4 dark:border-navy-800">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold text-navy-950 dark:text-white">
            <Award className="h-4 w-4 text-royal-600 dark:text-accent-violet" />
            <span>Completion Requirements</span>
          </h3>
          <ul className="mt-2 space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
            <li>• Required lessons: ≥{course.certificate_min_lesson_pct}%</li>
            <li>• Mandatory assignments &amp; final quiz: ≥{course.certificate_min_quiz_pct}%</li>
          </ul>
          <Link
            to={`/courses/${course.id}/assessments`}
            className="mt-3 inline-block text-xs font-semibold text-royal-600 hover:underline dark:text-accent-violet"
          >
            Open Course Assignments &amp; Quizzes →
          </Link>
        </div>
      </aside>
    </div>
  );
}
