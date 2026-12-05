import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, ArrowLeft, CheckCircle2, Cpu } from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';
import { ThemeToggle } from '@/components/ThemeToggle';
import { extractApiErrorMessage, fetchHealth, type HealthResponse } from '@/services/api';

export function StatusPage() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchHealth()
      .then((data) => {
        if (active) {
          setHealth(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(extractApiErrorMessage(err, 'Backend API is currently unreachable.'));
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="min-h-screen bg-slate-50 px-6 py-12 text-slate-900 dark:bg-navy-950 dark:text-slate-100">
      <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-navy-800 dark:bg-navy-900">
        <div className="flex items-center justify-between">
          <BrandLogo to="/" showTagline />
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-royal-600 dark:text-slate-300"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Home</span>
            </Link>
            <ThemeToggle />
          </div>
        </div>

        <div className="mt-8 rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-navy-800 dark:bg-navy-950/60">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
            <Activity className="h-4 w-4 text-royal-500" />
            <span>System Health Status</span>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-navy-800 dark:bg-navy-900">
              <div className="flex items-center gap-2 text-sm font-medium">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                <span>Frontend Runtime</span>
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                React + TypeScript + Vite + Tailwind CSS active
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-navy-800 dark:bg-navy-900">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Cpu className="h-4 w-4 text-royal-500" />
                <span>Backend API</span>
              </div>
              {loading && (
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Checking FastAPI health endpoint...
                </p>
              )}
              {!loading && health && (
                <p className="mt-1 text-xs text-emerald-600 dark:text-emerald-400">
                  {health.status.toUpperCase()} — {health.service} v{health.version} (
                  {health.environment})
                </p>
              )}
              {!loading && error && (
                <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">{error}</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
