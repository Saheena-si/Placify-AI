import { Link } from 'react-router-dom';
import { ArrowLeft, Construction } from 'lucide-react';

interface ComingSoonPageProps {
  title: string;
  phase: string;
  description: string;
}

export function ComingSoonPage({ title, phase, description }: ComingSoonPageProps) {
  return (
    <div className="mx-auto max-w-3xl">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-navy-800 dark:bg-navy-900">
        <div className="inline-flex items-center gap-2 rounded-full bg-royal-500/10 px-3 py-1 text-xs font-semibold text-royal-700 dark:text-royal-300">
          <Construction className="h-3.5 w-3.5" />
          <span>Scheduled for {phase}</span>
        </div>

        <h1 className="mt-4 text-2xl font-bold tracking-tight text-navy-950 dark:text-white">
          {title}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {description}
        </p>

        <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 dark:border-navy-800 dark:bg-navy-950 dark:text-slate-400">
          This navigation route is reserved in the Placify AI shell and will connect to real
          database records and backend services when {phase} is implemented.
        </div>

        <Link
          to="/dashboard"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-royal-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-royal-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Dashboard</span>
        </Link>
      </div>
    </div>
  );
}
