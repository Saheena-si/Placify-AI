import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Briefcase, RefreshCw } from 'lucide-react';
import {
  ContinueLearningCard,
  EnrolledCoursesCard,
  RecentActivitiesCard,
  RecommendationsCard,
  RoadmapOverviewCard,
} from '@/components/dashboard/DashboardWidgets';
import { StatCardsGrid } from '@/components/dashboard/StatCardsGrid';
import { WeeklyActivityChart } from '@/components/dashboard/WeeklyActivityChart';
import { useAuth } from '@/context/AuthContext';
import { extractApiErrorMessage } from '@/services/api';
import {
  fetchDashboardActivity,
  fetchDashboardLearningProgress,
  fetchDashboardOverview,
  fetchDashboardRecommendations,
  fetchRecentActivities,
} from '@/services/dashboardApi';
import type {
  DashboardActivity,
  DashboardOverview,
  LearningProgressData,
  RecentActivityItem,
  RecommendationsData,
} from '@/types/dashboard';

export function DashboardPage() {
  const { profile, user, loading: authLoading, isAuthenticated } = useAuth();

  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [activity, setActivity] = useState<DashboardActivity | null>(null);
  const [recentActivities, setRecentActivities] = useState<RecentActivityItem[]>([]);
  const [learningProgress, setLearningProgress] = useState<LearningProgressData | null>(null);
  const [recommendations, setRecommendations] = useState<RecommendationsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, act, recActs, lp, recs] = await Promise.all([
        fetchDashboardOverview(),
        fetchDashboardActivity(),
        fetchRecentActivities(10),
        fetchDashboardLearningProgress(),
        fetchDashboardRecommendations(),
      ]);
      setOverview(ov);
      setActivity(act);
      setRecentActivities(recActs);
      setLearningProgress(lp);
      setRecommendations(recs);
    } catch (err) {
      setError(
        extractApiErrorMessage(
          err,
          'Could not load dashboard metrics from the backend API. Confirm the FastAPI server is running and Supabase migrations are applied.'
        )
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading || !isAuthenticated) return;
    void loadDashboard();
  }, [authLoading, isAuthenticated, loadDashboard]);

  const fallbackName =
    profile?.full_name ||
    (typeof user?.user_metadata?.full_name === 'string' && user.user_metadata.full_name) ||
    user?.email ||
    'Student';

  const studentName = overview?.student_name || fallbackName;
  const studentCode = overview?.student_code || profile?.student_code;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Welcome Banner */}
      <section className="rounded-2xl bg-gradient-to-r from-navy-950 via-navy-900 to-royal-700 p-6 text-white shadow-sm sm:p-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-royal-400">
              {studentCode ? `Student ID: ${studentCode}` : 'Student Dashboard'}
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
              Welcome back, {studentName}!
            </h1>
            <p className="mt-2 text-sm text-slate-200">
              Let&apos;s make progress towards your dream career today.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/ai-assistant"
              className="rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              AI Assistant
            </Link>
            <Link
              to="/courses"
              className="rounded-xl bg-white px-4 py-2 text-xs font-semibold text-navy-950 transition hover:bg-slate-100"
            >
              Explore Free Courses
            </Link>
          </div>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadDashboard()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {loading && !overview ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Loading dashboard">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-navy-800 dark:bg-navy-900"
            />
          ))}
        </div>
      ) : (
        overview &&
        activity &&
        learningProgress &&
        recommendations && (
          <>
            <StatCardsGrid overview={overview} />

            <div className="grid gap-6 lg:grid-cols-3">
              <WeeklyActivityChart activity={activity} onSessionLogged={loadDashboard} />
              <RecommendationsCard
                data={recommendations}
                onRecommendationUpdated={loadDashboard}
              />
            </div>

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              <RoadmapOverviewCard roadmap={overview.active_roadmap} />
              <ContinueLearningCard
                items={learningProgress.continue_learning}
                coursesAvailable={learningProgress.courses_module_available}
              />
              <EnrolledCoursesCard items={learningProgress.enrolled_courses} />
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <RecentActivitiesCard items={recentActivities} />

              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-navy-800 dark:bg-navy-900">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-navy-950 dark:text-white">
                    Placement Preparation Overview
                  </h2>
                  <Briefcase className="h-4 w-4 text-royal-600 dark:text-accent-violet" />
                </div>

                <div className="mt-4 space-y-3 text-xs text-slate-600 dark:text-slate-300">
                  <div>
                    <div className="flex justify-between font-medium">
                      <span>Learning Progress</span>
                      <span>{overview.overall_preparation_progress}%</span>
                    </div>
                    <div className="mt-1 h-1.5 w-full rounded-full bg-slate-100 dark:bg-navy-950">
                      <div
                        className="h-1.5 rounded-full bg-royal-600 transition-all"
                        style={{
                          width: `${Math.min(100, Math.max(0, overview.overall_preparation_progress))}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="grid gap-2 pt-2 sm:grid-cols-2">
                    <div className="rounded-xl bg-slate-50 px-3.5 py-2.5 dark:bg-navy-950">
                      <p className="text-[11px] text-slate-400">Active Goal</p>
                      <p className="mt-0.5 font-semibold text-navy-950 dark:text-white">
                        {overview.active_roadmap?.learning_goal ?? 'No roadmap goal set yet'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 px-3.5 py-2.5 dark:bg-navy-950">
                      <p className="text-[11px] text-slate-400">DSA / Projects / Skills</p>
                      <p className="mt-0.5 font-semibold text-slate-500 dark:text-slate-400">
                        {String(overview.placement_summary.dsa_status ?? 'Coming soon')}
                      </p>
                    </div>
                  </div>
                </div>

                <Link
                  to="/placement-tracker"
                  className="mt-4 inline-block text-xs font-semibold text-royal-600 hover:underline dark:text-accent-violet"
                >
                  Open Placement Tracker →
                </Link>
              </section>
            </div>
          </>
        )
      )}
    </div>
  );
}
