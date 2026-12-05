import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Award, BookOpen, CheckCircle2, Clock, Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { extractApiErrorMessage } from '@/services/api';
import { enrollInCourse, fetchCourseDetail } from '@/services/courseApi';
import type { CourseDetail } from '@/types/course';

export function CourseDetailPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadCourse = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchCourseDetail(courseId);
      setCourse(data);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Course not found or unavailable.'));
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    void loadCourse();
  }, [loadCourse]);

  const handleEnroll = async () => {
    if (!course) return;
    if (!isAuthenticated) {
      navigate('/login', { state: { from: `/courses/${course.id}` } });
      return;
    }

    setEnrolling(true);
    setError(null);
    try {
      await enrollInCourse(course.id);
      await loadCourse();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to enroll in course.'));
    } finally {
      setEnrolling(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl">
        <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-navy-800 dark:bg-navy-900" />
      </div>
    );
  }

  if (!course) {
    return (
      <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-navy-800 dark:bg-navy-900">
        <p className="text-sm font-semibold">{error ?? 'Course unavailable.'}</p>
        <Link to="/courses" className="mt-4 inline-block text-xs font-semibold text-royal-600">
          ← Back to Free Courses
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link
        to="/courses"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-royal-600 dark:text-slate-300"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to Free Courses</span>
      </Link>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300">
          {error}
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-navy-800 dark:bg-navy-900 sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-royal-500/10 px-3 py-1 text-xs font-semibold text-royal-700 dark:text-royal-300">
            {course.category}
          </span>
          <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            100% Free
          </span>
          <span className="text-xs capitalize text-slate-500 dark:text-slate-400">
            {course.difficulty}
          </span>
        </div>

        <h1 className="mt-4 text-3xl font-bold tracking-tight text-navy-950 dark:text-white">
          {course.title}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {course.description}
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-5 text-xs text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-4 w-4" />
            {course.estimated_duration}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <BookOpen className="h-4 w-4" />
            {course.module_count} modules · {course.lesson_count} lessons
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Award className="h-4 w-4" />
            Certificate: ≥{course.certificate_min_lesson_pct}% lessons &amp; ≥
            {course.certificate_min_quiz_pct}% final quiz
          </span>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          {course.is_enrolled ? (
            <Link
              to={`/courses/${course.id}/learn`}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700"
            >
              Continue Learning ({course.progress_percentage}%)
            </Link>
          ) : (
            <button
              type="button"
              disabled={enrolling}
              onClick={() => void handleEnroll()}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-royal-600 to-accent-purple px-6 py-3 text-sm font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-60"
            >
              {enrolling && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{enrolling ? 'Enrolling...' : 'Enroll for Free'}</span>
            </button>
          )}
        </div>
      </section>

      {/* Learning Objectives */}
      {course.learning_objectives.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-navy-800 dark:bg-navy-900">
          <h2 className="text-base font-semibold text-navy-950 dark:text-white">
            What You Will Learn
          </h2>
          <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {course.learning_objectives.map((obj) => (
              <li key={obj} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                <span>{obj}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Syllabus / Modules */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-navy-800 dark:bg-navy-900">
        <h2 className="text-base font-semibold text-navy-950 dark:text-white">
          Course Syllabus &amp; Modules
        </h2>
        <div className="mt-4 space-y-4">
          {course.modules.map((mod) => (
            <div
              key={mod.id}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-navy-800 dark:bg-navy-950/60"
            >
              <h3 className="text-sm font-semibold text-navy-950 dark:text-white">{mod.title}</h3>
              {mod.description && (
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{mod.description}</p>
              )}
              <ul className="mt-3 space-y-1.5">
                {mod.lessons.map((lesson) => (
                  <li
                    key={lesson.id}
                    className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300"
                  >
                    <span>• {lesson.title}</span>
                    <span className="text-slate-400">{lesson.estimated_duration_minutes} mins</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
