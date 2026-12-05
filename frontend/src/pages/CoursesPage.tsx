import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { BookOpen, Clock, Layers, Loader2, Search } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { extractApiErrorMessage } from '@/services/api';
import { enrollInCourse, fetchCourses } from '@/services/courseApi';
import type { CourseSummary } from '@/types/course';

const CATEGORIES = [
  'All',
  'Programming',
  'DSA',
  'Web Development',
  'Computer Science',
  'Developer Tools',
  'Advanced',
];

const DIFFICULTIES = ['All', 'beginner', 'intermediate', 'advanced'];

export function CoursesPage() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [difficulty, setDifficulty] = useState('All');
  const [loading, setLoading] = useState(true);
  const [enrollingId, setEnrollingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadCourses = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const data = await fetchCourses(
          {
            search: search.trim() || undefined,
            category: category === 'All' ? undefined : category,
            difficulty: difficulty === 'All' ? undefined : difficulty,
          },
          { signal }
        );
        if (signal?.aborted) return;
        if (!Array.isArray(data)) {
          throw new Error('Unexpected response format from courses catalog API.');
        }
        setCourses(data);
      } catch (err) {
        if (axios.isCancel(err) || signal?.aborted) {
          return;
        }
        if (import.meta.env.DEV) {
          const errObj = err as {
            name?: string;
            message?: string;
            code?: string;
            stack?: string;
            response?: { status?: number; data?: unknown };
          };
          console.error('[CoursesPage] Failed to load courses:', {
            type: errObj?.name ?? typeof err,
            code: errObj?.code,
            status: errObj?.response?.status,
            data: errObj?.response?.data,
            message: errObj?.message ?? String(err),
            stack: errObj?.stack,
          });
        }
        setError(extractApiErrorMessage(err, 'Could not load free courses catalog.'));
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [search, category, difficulty]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadCourses(controller.signal);
    return () => {
      controller.abort();
    };
  }, [loadCourses]);

  const handleEnroll = async (course: CourseSummary) => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: `/courses/${course.id}` } });
      return;
    }

    setEnrollingId(course.id);
    setError(null);
    setFeedback(null);
    try {
      await enrollInCourse(course.id);
      setFeedback(`Enrolled in ${course.title}!`);
      await loadCourses();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Could not complete enrollment.'));
    } finally {
      setEnrollingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-950 dark:text-white">
            Free Courses Library
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            100% free structured technical courses with modules, lessons, assessments, and completion certificates.
          </p>
        </div>
        {isAuthenticated && (
          <Link
            to="/my-learning"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-navy-950 hover:bg-slate-50 dark:border-navy-800 dark:bg-navy-900 dark:text-white"
          >
            My Learning
          </Link>
        )}
      </div>

      {/* Search and Filters */}
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-navy-800 dark:bg-navy-900 md:grid-cols-4">
        <div className="relative md:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search courses by title, topic, or category..."
            aria-label="Search free courses"
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-royal-500 focus:outline-none dark:border-navy-800 dark:bg-navy-950 dark:text-white"
          />
        </div>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="Filter by category"
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-navy-800 dark:bg-navy-950 dark:text-white"
        >
          {CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat === 'All' ? 'All Categories' : cat}
            </option>
          ))}
        </select>

        <select
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value)}
          aria-label="Filter by difficulty"
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm capitalize text-slate-900 dark:border-navy-800 dark:bg-navy-950 dark:text-white"
        >
          {DIFFICULTIES.map((diff) => (
            <option key={diff} value={diff}>
              {diff === 'All' ? 'All Levels' : diff}
            </option>
          ))}
        </select>
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
          {feedback}
        </div>
      )}
      {error && (
        <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-navy-800 dark:bg-navy-900"
            />
          ))}
        </div>
      ) : courses.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-navy-800 dark:bg-navy-900">
          <BookOpen className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-3 text-sm font-semibold text-navy-950 dark:text-white">
            No matching courses found
          </p>
          <p className="mt-1 text-xs text-slate-500">Try clearing your search or filters.</p>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => (
            <article
              key={course.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-royal-500/40 dark:border-navy-800 dark:bg-navy-900"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-royal-500/10 px-3 py-1 text-xs font-semibold text-royal-700 dark:text-royal-300">
                    {course.category}
                  </span>
                  {course.is_published ? (
                    <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                      Free
                    </span>
                  ) : (
                    <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-navy-800 dark:text-slate-300">
                      Coming Soon
                    </span>
                  )}
                </div>

                <h2 className="mt-4 text-lg font-bold text-navy-950 dark:text-white">
                  {course.title}
                </h2>
                <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {course.description}
                </p>

                <div className="mt-4 flex flex-wrap gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1 capitalize">
                    <Layers className="h-3.5 w-3.5" />
                    {course.difficulty}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    {course.estimated_duration}
                  </span>
                  {course.is_published && (
                    <span>
                      {course.module_count} modules · {course.lesson_count} lessons
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-5 flex items-center gap-2 border-t border-slate-200 pt-4 dark:border-navy-800">
                {course.is_published ? (
                  <>
                    <Link
                      to={`/courses/${course.id}`}
                      className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-navy-800 dark:text-slate-200 dark:hover:bg-navy-800"
                    >
                      Details
                    </Link>

                    {course.is_enrolled ? (
                      <Link
                        to={`/courses/${course.id}/learn`}
                        className="flex-1 rounded-xl bg-emerald-600 px-4 py-2 text-center text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        Continue Learning ({course.progress_percentage}%)
                      </Link>
                    ) : (
                      <button
                        type="button"
                        disabled={enrollingId === course.id}
                        onClick={() => void handleEnroll(course)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-royal-600 to-accent-purple px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
                      >
                        {enrollingId === course.id && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        )}
                        <span>Enroll Free</span>
                      </button>
                    )}
                  </>
                ) : (
                  <span className="text-xs font-medium text-slate-400">
                    Curriculum under preparation — not open for enrollment yet
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
