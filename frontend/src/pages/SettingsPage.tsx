import { Link, useNavigate } from 'react-router-dom';
import { KeyRound, LogOut, Moon, Sun } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';

export function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { signOut, user } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-navy-950 dark:text-white">
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Manage appearance, security, and active session preferences.
        </p>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-navy-800 dark:bg-navy-900">
        <h2 className="text-base font-semibold text-navy-950 dark:text-white">Theme</h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Choose between light mode and dark mode across the Placify AI workspace.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:max-w-sm">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium transition ${
              theme === 'light'
                ? 'border-royal-600 bg-royal-500/10 text-royal-700 dark:text-royal-300'
                : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-navy-800 dark:text-slate-300 dark:hover:bg-navy-800'
            }`}
          >
            <Sun className="h-4 w-4" />
            <span>Light</span>
          </button>
          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium transition ${
              theme === 'dark'
                ? 'border-royal-600 bg-royal-500/10 text-royal-700 dark:text-royal-300'
                : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-navy-800 dark:text-slate-300 dark:hover:bg-navy-800'
            }`}
          >
            <Moon className="h-4 w-4" />
            <span>Dark</span>
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-navy-800 dark:bg-navy-900">
        <h2 className="text-base font-semibold text-navy-950 dark:text-white">
          Account Security
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Signed in as <span className="font-medium">{user?.email ?? user?.phone ?? 'Student'}</span>
        </p>

        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            to="/reset-password"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-navy-800 dark:text-slate-200 dark:hover:bg-navy-800"
          >
            <KeyRound className="h-4 w-4" />
            <span>Change Password</span>
          </Link>

          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-2 rounded-xl border border-rose-300 px-4 py-2.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400 dark:hover:bg-rose-950/40"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </section>
    </div>
  );
}
