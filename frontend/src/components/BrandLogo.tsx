import { GraduationCap } from 'lucide-react';
import { Link } from 'react-router-dom';

interface BrandLogoProps {
  to?: string;
  showTagline?: boolean;
  compact?: boolean;
}

export function BrandLogo({ to = '/', showTagline = false, compact = false }: BrandLogoProps) {
  const content = (
    <div className="inline-flex items-center gap-3">
      <div
        className={`flex items-center justify-center rounded-xl bg-gradient-to-br from-navy-900 via-royal-600 to-accent-purple text-white shadow-sm ${
          compact ? 'h-9 w-9' : 'h-10 w-10'
        }`}
      >
        <GraduationCap className={compact ? 'h-5 w-5' : 'h-6 w-6'} />
      </div>
      <div className="leading-tight">
        <span className="block text-lg font-bold tracking-tight text-navy-950 dark:text-white">
          Placify <span className="text-royal-600 dark:text-accent-violet">AI</span>
        </span>
        {showTagline && (
          <span className="block text-xs font-medium text-slate-500 dark:text-slate-400">
            Learn. Build. Practice. Get Placed.
          </span>
        )}
      </div>
    </div>
  );

  if (!to) {
    return content;
  }

  return (
    <Link to={to} className="inline-flex items-center focus:outline-none">
      {content}
    </Link>
  );
}
