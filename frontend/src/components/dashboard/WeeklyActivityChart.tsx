import { useState } from 'react';
import { Activity, Loader2, Plus, X } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { logStudySession } from '@/services/dashboardApi';
import type { DashboardActivity } from '@/types/dashboard';

interface WeeklyActivityChartProps {
  activity: DashboardActivity;
  onSessionLogged: () => Promise<void>;
}

export function WeeklyActivityChart({ activity, onSessionLogged }: WeeklyActivityChartProps) {
  const [showForm, setShowForm] = useState(false);
  const [topic, setTopic] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('45');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Number(durationMinutes);
    if (!topic.trim() || topic.trim().length < 2) {
      setError('Enter a study topic (at least 2 characters).');
      return;
    }
    if (!Number.isInteger(mins) || mins < 1 || mins > 720) {
      setError('Duration must be between 1 and 720 minutes.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await logStudySession({
        topic: topic.trim(),
        duration_minutes: mins,
        source_type: 'self_study',
      });
      setTopic('');
      setDurationMinutes('45');
      setShowForm(false);
      await onSessionLogged();
    } catch {
      setError('Could not save study session. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-navy-800 dark:bg-navy-900 lg:col-span-2">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-royal-600 dark:text-accent-violet" />
            <h2 className="text-base font-semibold text-navy-950 dark:text-white">
              Weekly Learning Activity
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {activity.weekly_hours} hrs · {activity.total_sessions} sessions · {activity.active_days} active days in the last 7 days
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-navy-950 transition hover:bg-slate-100 dark:border-navy-800 dark:bg-navy-950 dark:text-white dark:hover:bg-navy-800"
        >
          {showForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          <span>{showForm ? 'Cancel' : 'Log Study Session'}</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-navy-800 dark:bg-navy-950"
        >
          {error && (
            <p className="mb-2 text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>
          )}
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Topic studied (e.g., Python Loops)"
              aria-label="Study session topic"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-royal-500 focus:outline-none dark:border-navy-800 dark:bg-navy-900 dark:text-white sm:col-span-2"
            />
            <input
              type="number"
              min={1}
              max={720}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value)}
              placeholder="Minutes"
              aria-label="Study duration in minutes"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-royal-500 focus:outline-none dark:border-navy-800 dark:bg-navy-900 dark:text-white"
            />
          </div>
          <div className="mt-3 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-royal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-royal-700 disabled:opacity-60"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{saving ? 'Saving...' : 'Save Session'}</span>
            </button>
          </div>
        </form>
      )}

      {!activity.has_activity ? (
        <div className="mt-5 flex h-56 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center dark:border-navy-800 dark:bg-navy-950/50">
          <Activity className="h-8 w-8 text-slate-400" />
          <p className="mt-3 text-sm font-semibold text-navy-950 dark:text-white">
            No learning activity recorded this week
          </p>
          <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            Begin a course lesson, practice with the AI tutor, or log a study session to see your
            daily learning hours and study consistency here.
          </p>
        </div>
      ) : (
        <div className="mt-5 h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={activity.daily}>
              <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
              <XAxis dataKey="day_label" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip
                formatter={(value: number) => [`${value} hrs`, 'Study Hours']}
              />
              <Bar dataKey="hours" fill="#2563EB" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
