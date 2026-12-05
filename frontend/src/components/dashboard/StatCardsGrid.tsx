import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Code2,
  Flame,
  FolderGit2,
  TrendingUp,
} from 'lucide-react';
import type { DashboardOverview } from '@/types/dashboard';

export function StatCardsGrid({ overview }: { overview: DashboardOverview }) {
  const cards = [
    {
      label: 'Overall Prep Progress',
      value: `${overview.overall_preparation_progress}%`,
      sub: 'Calculated from active learning tracks',
      icon: TrendingUp,
    },
    {
      label: 'Total Learning Hours',
      value: `${overview.total_learning_hours} hrs`,
      sub: 'Logged study & lesson sessions',
      icon: Clock,
    },
    {
      label: 'Daily Learning Streak',
      value: `${overview.daily_learning_streak} days`,
      sub: 'Consecutive days studied',
      icon: Flame,
    },
    {
      label: 'DSA Problems Solved',
      value: overview.dsa_problems_solved !== null ? String(overview.dsa_problems_solved) : 'Coming soon',
      sub: overview.dsa_problems_solved !== null ? 'Verified submissions' : 'Available in Phase 9',
      icon: Code2,
    },
    {
      label: 'Courses Enrolled',
      value: String(overview.courses_enrolled),
      sub: 'Active free course enrollments',
      icon: BookOpen,
    },
    {
      label: 'Courses Completed',
      value: String(overview.courses_completed),
      sub: '100% required lessons done',
      icon: CheckCircle2,
    },
    {
      label: 'Certificates Earned',
      value: overview.certificates_earned !== null ? String(overview.certificates_earned) : 'Coming soon',
      sub: overview.certificates_earned !== null ? 'QR-verified PDFs' : 'Available in Phase 8',
      icon: Award,
    },
    {
      label: 'Projects Completed',
      value: overview.projects_completed !== null ? String(overview.projects_completed) : 'Coming soon',
      sub: overview.projects_completed !== null ? 'Placement portfolio' : 'Available in Phase 10',
      icon: FolderGit2,
    },
  ];

  return (
    <section aria-label="Student Progress Overview">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          const isComingSoon = card.value === 'Coming soon';
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-royal-500/30 dark:border-navy-800 dark:bg-navy-900"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {card.label}
                </span>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-royal-500/10 text-royal-600 dark:bg-accent-purple/20 dark:text-accent-violet">
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p
                className={`mt-3 font-bold ${
                  isComingSoon
                    ? 'text-base text-slate-400 dark:text-slate-500'
                    : 'text-2xl text-navy-950 dark:text-white'
                }`}
              >
                {card.value}
              </p>
              <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">{card.sub}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
