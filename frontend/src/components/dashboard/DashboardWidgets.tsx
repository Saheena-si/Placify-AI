import { Link } from 'react-router-dom';
import { BookOpen, Check, Clock, Map, PlayCircle, Sparkles, X } from 'lucide-react';
import { updateRecommendationStatus } from '@/services/aiApi';
import type {
  ActiveRoadmapSummary,
  ContinueLearningCourseItem,
  RecentActivityItem,
  RecommendationsData,
} from '@/types/dashboard';

export function RoadmapOverviewCard({ roadmap }: { roadmap: ActiveRoadmapSummary | null }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-navy-800 dark:bg-navy-900">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-navy-950 dark:text-white">
          Current Learning Roadmap
        </h2>
        <Map className="h-4 w-4 text-royal-600 dark:text-accent-violet" />
      </div>

      {!roadmap ? (
        <div className="mt-4">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
            Start your personalized learning journey with AI.
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Create a structured roadmap tailored to your target role, current skill level, and
            weekly schedule.
          </p>
          <Link
            to="/ai-assistant"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-royal-600 to-accent-purple px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:opacity-95"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Open AI Learning Assistant</span>
          </Link>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          <div>
            <p className="text-sm font-semibold text-navy-950 dark:text-white">{roadmap.title}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Goal: {roadmap.learning_goal}
              {roadmap.estimated_duration ? ` · ${roadmap.estimated_duration}` : ''}
            </p>
          </div>
          <div>
            <div className="flex justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
              <span>
                {roadmap.completed_modules} / {roadmap.total_modules} modules
              </span>
              <span>{roadmap.progress_percentage}%</span>
            </div>
            <div className="mt-1.5 h-2 w-full rounded-full bg-slate-100 dark:bg-navy-950">
              <div
                className="h-2 rounded-full bg-gradient-to-r from-royal-600 to-accent-purple transition-all"
                style={{ width: `${Math.min(100, Math.max(0, roadmap.progress_percentage))}%` }}
              />
            </div>
          </div>
          {roadmap.current_module && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Current module: <span className="font-medium">{roadmap.current_module}</span>
            </p>
          )}
          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              to={`/roadmaps?selected=${roadmap.id}`}
              className="text-xs font-semibold text-royal-600 hover:underline dark:text-accent-violet"
            >
              Open Roadmap →
            </Link>
            <Link
              to="/ai-assistant"
              className="text-xs font-semibold text-slate-600 hover:underline dark:text-slate-300"
            >
              Continue with AI →
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}

export function ContinueLearningCard({
  items,
  coursesAvailable,
}: {
  items: ContinueLearningCourseItem[];
  coursesAvailable: boolean;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-navy-800 dark:bg-navy-900">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-navy-950 dark:text-white">
          Continue Learning
        </h2>
        <PlayCircle className="h-4 w-4 text-royal-600 dark:text-accent-violet" />
      </div>

      {items.length === 0 ? (
        <div className="mt-4">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {coursesAvailable
              ? 'No active courses in progress yet. Enroll in a free course to start learning.'
              : 'No lessons started yet. Enrolled course lessons will appear here.'}
          </p>
          <Link
            to="/courses"
            className="mt-4 inline-block text-xs font-semibold text-royal-600 hover:underline dark:text-accent-violet"
          >
            Browse Free Courses →
          </Link>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {items.slice(0, 2).map((course) => (
            <div
              key={course.course_id}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-navy-800 dark:bg-navy-950/60"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-sm font-semibold text-navy-950 dark:text-white">
                  {course.title}
                </p>
                <span className="text-xs font-semibold text-royal-600 dark:text-accent-violet">
                  {course.progress_percentage}%
                </span>
              </div>
              {course.last_accessed_lesson_title && (
                <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
                  Last lesson: {course.last_accessed_lesson_title}
                </p>
              )}
              <Link
                to={`/courses/${course.course_id}/learn`}
                className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-royal-600 hover:underline dark:text-accent-violet"
              >
                Continue →
              </Link>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function EnrolledCoursesCard({
  items,
}: {
  items: ContinueLearningCourseItem[];
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-navy-800 dark:bg-navy-900">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-navy-950 dark:text-white">
          Enrolled Courses
        </h2>
        <BookOpen className="h-4 w-4 text-royal-600 dark:text-accent-violet" />
      </div>

      {items.length === 0 ? (
        <div className="mt-4">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            0 enrolled courses. Explore free structured courses to build core skills.
          </p>
          <Link
            to="/my-learning"
            className="mt-4 inline-block text-xs font-semibold text-royal-600 hover:underline dark:text-accent-violet"
          >
            Go to My Learning →
          </Link>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {items.slice(0, 3).map((course) => (
            <div
              key={course.course_id}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-navy-800 dark:bg-navy-950/60"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-navy-950 dark:text-white">
                  {course.title}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {course.completed_lessons}/{course.total_lessons} lessons · {course.enrollment_status}
                </p>
              </div>
              <Link
                to={`/courses/${course.course_id}/learn`}
                className="shrink-0 rounded-lg bg-royal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-royal-700"
              >
                Open
              </Link>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function RecentActivitiesCard({ items }: { items: RecentActivityItem[] }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-navy-800 dark:bg-navy-900">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-navy-950 dark:text-white">
          Recent Activities
        </h2>
        <Clock className="h-4 w-4 text-royal-600 dark:text-accent-violet" />
      </div>

      {items.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
          No recorded activities yet. Your completed lessons, enrollments, study sessions, and
          roadmaps will appear here with timestamps.
        </p>
      ) : (
        <ul className="mt-4 space-y-2.5">
          {items.slice(0, 5).map((item) => (
            <li
              key={item.id}
              className="rounded-xl border border-slate-200/70 bg-slate-50 px-3.5 py-2.5 dark:border-navy-800 dark:bg-navy-950"
            >
              <p className="text-xs font-semibold text-navy-950 dark:text-white">{item.title}</p>
              {item.description && (
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {item.description}
                </p>
              )}
              <p className="mt-1 text-[10px] text-slate-400">
                {new Date(item.created_at).toLocaleString()}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function RecommendationsCard({
  data,
  onRecommendationUpdated,
}: {
  data: RecommendationsData;
  onRecommendationUpdated?: () => Promise<void>;
}) {
  const handleAction = async (recId: string, status: 'completed' | 'dismissed') => {
    await updateRecommendationStatus(recId, status);
    if (onRecommendationUpdated) {
      await onRecommendationUpdated();
    }
  };

  return (
    <section className="rounded-2xl border border-dashed border-accent-purple/40 bg-gradient-to-br from-white to-purple-50/40 p-6 shadow-sm dark:border-accent-purple/30 dark:from-navy-900 dark:to-navy-950">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-accent-purple dark:text-accent-violet">
        <Sparkles className="h-4 w-4" />
        <span>AI Recommendations</span>
      </div>

      {data.items.length === 0 ? (
        <div className="mt-3">
          <h2 className="text-base font-semibold text-navy-950 dark:text-white">
            No recommendations yet
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Start a conversation in the AI Learning Assistant or begin a course so Placify AI can
            generate recommendations grounded in your actual progress.
          </p>
          <Link
            to="/ai-assistant"
            className="mt-4 inline-flex items-center rounded-xl border border-accent-purple/30 px-4 py-2 text-xs font-semibold text-accent-purple transition hover:bg-accent-purple/10 dark:text-accent-violet"
          >
            Open AI Learning Assistant
          </Link>
        </div>
      ) : (
        <ul className="mt-4 space-y-2.5">
          {data.items.slice(0, 3).map((rec) => (
            <li
              key={rec.id}
              className="rounded-xl border border-slate-200 bg-white/90 p-3 dark:border-navy-800 dark:bg-navy-900"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-semibold text-navy-950 dark:text-white">{rec.title}</p>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    aria-label={`Complete recommendation ${rec.title}`}
                    onClick={() => void handleAction(rec.id, 'completed')}
                    className="rounded p-1 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Dismiss recommendation ${rec.title}`}
                    onClick={() => void handleAction(rec.id, 'dismissed')}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-navy-800"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                {rec.description}
              </p>
              {rec.target_route && (
                <Link
                  to={rec.target_route}
                  className="mt-1.5 inline-block text-[11px] font-semibold text-royal-600 hover:underline dark:text-accent-violet"
                >
                  Open →
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
