import { Link } from 'react-router-dom';
import { BrandLogo } from '@/components/BrandLogo';

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white dark:border-navy-800 dark:bg-navy-950">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <BrandLogo to="/" showTagline />
            <p className="mt-4 max-w-md text-sm text-slate-600 dark:text-slate-400">
              An EdTech learning and placement preparation ecosystem built for college students —
              combining structured free courses, verified completion certificates, DSA practice, and
              AI-assisted guidance.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-navy-950 dark:text-white">Platform</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li>
                <a href="#features" className="hover:text-royal-600 dark:hover:text-white">
                  Features
                </a>
              </li>
              <li>
                <a href="#courses" className="hover:text-royal-600 dark:hover:text-white">
                  Explore Courses
                </a>
              </li>
              <li>
                <a href="#how-it-works" className="hover:text-royal-600 dark:hover:text-white">
                  How It Works
                </a>
              </li>
              <li>
                <a href="#faq" className="hover:text-royal-600 dark:hover:text-white">
                  FAQ
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-navy-950 dark:text-white">Account</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li>
                <Link to="/register" className="hover:text-royal-600 dark:hover:text-white">
                  Create Student Account
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-royal-600 dark:hover:text-white">
                  Student Login
                </Link>
              </li>
              <li>
                <Link to="/forgot-password" className="hover:text-royal-600 dark:hover:text-white">
                  Reset Password
                </Link>
              </li>
              <li>
                <Link to="/status" className="hover:text-royal-600 dark:hover:text-white">
                  System Status
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-slate-200 pt-6 text-xs text-slate-500 dark:border-navy-800 dark:text-slate-400 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} Placify AI. Platform-issued learning certificates.</p>
          <p>Learn. Build. Practice. Get Placed.</p>
        </div>
      </div>
    </footer>
  );
}
