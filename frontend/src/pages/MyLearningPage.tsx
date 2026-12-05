import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, CheckCircle2, Clock } from 'lucide-react';
import { extractApiErrorMessage } from '@/services/api';
import { fetchMyEnrollments } from '@/services/courseApi';
import type { CourseEnrollmentItem } from '@/types/course';

export function MyLearningPage() {
  const [enrollments, setEnrollments] = useState<CourseEnrollmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadEnrollments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMyEnrollments();
      setEnrollments(data);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Unable to load your enrolled courses.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEnrollments();
  }, [loadEnrollments]);

  const inProgress = enrollments.filter((e) => e.progress_percentage < 100);
  const completed = enrollments.filter((e) => e.progress_percentage >= 100);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-950 dark:text-white">
            My Learning
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Track your enrolled courses, last accessed lessons, and completion progress.
          </p>
        </div>
        <Link
          to="/courses"
          className="rounded-xl bg-gradient-to-r from-royal-600 to-accent-purple px-4 py-2 text-xs font-semibold text-white"
        >
          Browse Free Courses
        </Link>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 2 }).map((_, idx) => (
            <div
              key={idx}
              className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-navy-800 dark:bg-navy-900"
            />
          ))}
        </div>
      ) : enrollments.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-navy-800 dark:bg-navy-900">
          <BookOpen className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-3 text-sm font-semibold text-navy-950 dark:text-white">
            You have not enrolled in any courses yet
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Explore our free technical courses and enroll to start tracking your progress.
          </p>
          <Link
            to="/courses"
            className="mt-4 inline-flex items-center rounded-xl bg-royal-600 px-4 py-2 text-xs font-semibold text-white"
          >
            Explore Free Courses
          </Link>
        </div>
      ) : (
        <div className="space-y-8">
          <section>
            <h2 className="flex items-center gap-2 text-base font-semibold text-navy-950 dark:text-white">
              <Clock className="h-4 w-4 text-royal-600 dark:text-accent-violet" />
              <span>In Progress ({inProgress.length})</span>
            </h2>
            {inProgress.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">No courses currently in progress.</p>
            ) : (
              <div className="mt-3 grid gap-4 md:grid-cols-2">
                {inProgress.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-navy-800 dark:bg-navy-900"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-royal-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-royal-700 dark:text-royal-300">
                        {item.category}
                      </span>
                      <span className="text-xs font-bold text-royal-600 dark:text-accent-violet">
                        {item.progress_percentage}%
                      </span>
                    </div>
                    <h3 className="mt-3 text-base font-bold text-navy-950 dark:text-white">
                      {item.course_title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {item.completed_lessons} / {item.total_lessons} lessons · Enrolled{' '}
                      {new Date(item.enrolled_at).toLocaleDateString()}
                    </p>
                    {item.last_accessed_lesson_title && (
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                        Last accessed: {item.last_accessed_lesson_title}
                      </p>
                    )}
                    <div className="mt-3 h-1.5 w-full rounded-full bg-slate-100 dark:bg-navy-950">
                      <div
                        className="h-1.5 rounded-full bg-royal-600"
                        style={{ width: `${item.progress_percentage}%` }}
                      />
                    </div>
                    <Link
                      to={`/courses/${item.course_id}/learn`}
                      className="mt-4 inline-flex items-center rounded-xl bg-royal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-royal-700"
                    >
                      Continue Learning
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </section>

          {completed.length > 0 && (
            <section>
              <h2 className="flex items-center gap-2 text-base font-semibold text-navy-950 dark:text-white">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                <span>Completed Courses ({completed.length})</span>
              </h2>
              <div className="mt-3 grid gap-4 md:grid-cols-2">
                {completed.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-emerald-500/30 bg-white p-5 shadow-sm dark:bg-navy-900"
                  >
                    <h3 className="text-base font-bold text-navy-950 dark:text-white">
                      {item.course_title}
                    </h3>
                    <p className="mt-1 text-xs text-emerald-600 dark:text-emerald-400">
                      100% lessons completed
                    </p>
                    <div className="mt-4 flex gap-3">
                      <Link
                        to={`/courses/${item.course_id}/learn`}
                        className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold dark:border-navy-800"
                      >
                        Review Lessons
                      </Link>
                      <Link
                        to="/certificates"
                        className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white"
                      >
                        Check Certificate
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
