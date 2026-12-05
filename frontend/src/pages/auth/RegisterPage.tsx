import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2 } from 'lucide-react';
import { AuthLayout } from '@/components/AuthLayout';
import { useAuth } from '@/context/AuthContext';

const currentYear = new Date().getFullYear();

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters'),
    email: z.string().trim().email('Enter a valid email address'),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[1-9]\d{7,14}$/, 'Enter a valid phone number with country code (e.g. +919876543210)'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Include at least one uppercase letter')
      .regex(/[0-9]/, 'Include at least one number'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
    college: z.string().trim().min(2, 'College name is required'),
    department: z.string().trim().min(2, 'Department is required'),
    currentStudyYear: z.coerce
      .number()
      .int()
      .min(1, 'Study year must be between 1 and 6')
      .max(6, 'Study year must be between 1 and 6'),
    graduationYear: z.coerce
      .number()
      .int()
      .min(currentYear - 1, 'Enter a valid graduation year')
      .max(currentYear + 10, 'Enter a valid graduation year'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const { signUpWithEmail } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      currentStudyYear: 3,
      graduationYear: currentYear + 1,
    },
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    setSuccessMessage(null);

    const result = await signUpWithEmail({
      fullName: values.fullName,
      email: values.email,
      phone: values.phone,
      password: values.password,
      college: values.college,
      department: values.department,
      currentStudyYear: values.currentStudyYear,
      graduationYear: values.graduationYear,
    });

    if (result.error) {
      setServerError(result.error);
      return;
    }

    if (result.message?.includes('confirm your address')) {
      setSuccessMessage(result.message);
      return;
    }

    navigate('/dashboard', { replace: true });
  };

  const inputClass =
    'mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-royal-500 focus:outline-none focus:ring-2 focus:ring-royal-500/20 dark:border-navy-800 dark:bg-navy-950 dark:text-white';

  return (
    <AuthLayout
      title="Create your Placify AI account"
      subtitle="Join with your student details to access free courses, AI guidance, and placement tracking."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError && (
          <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
            {serverError}
          </div>
        )}
        {successMessage && (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
            {successMessage}
          </div>
        )}

        <div>
          <label htmlFor="fullName" className="block text-sm font-medium">
            Full Name
          </label>
          <input
            id="fullName"
            type="text"
            placeholder="Aarav Sharma"
            className={inputClass}
            {...register('fullName')}
          />
          {errors.fullName && (
            <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
              {errors.fullName.message}
            </p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="email" className="block text-sm font-medium">
              Email Address
            </label>
            <input
              id="email"
              type="email"
              placeholder="aarav@college.edu"
              className={inputClass}
              {...register('email')}
            />
            {errors.email && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {errors.email.message}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="phone" className="block text-sm font-medium">
              Phone Number
            </label>
            <input
              id="phone"
              type="tel"
              placeholder="+919876543210"
              className={inputClass}
              {...register('phone')}
            />
            {errors.phone && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {errors.phone.message}
              </p>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="college" className="block text-sm font-medium">
              College Name
            </label>
            <input
              id="college"
              type="text"
              placeholder="National Institute of Technology"
              className={inputClass}
              {...register('college')}
            />
            {errors.college && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {errors.college.message}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="department" className="block text-sm font-medium">
              Department
            </label>
            <input
              id="department"
              type="text"
              placeholder="Computer Science & Engineering"
              className={inputClass}
              {...register('department')}
            />
            {errors.department && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {errors.department.message}
              </p>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="currentStudyYear" className="block text-sm font-medium">
              Current Year of Study
            </label>
            <select id="currentStudyYear" className={inputClass} {...register('currentStudyYear')}>
              <option value={1}>1st Year</option>
              <option value={2}>2nd Year</option>
              <option value={3}>3rd Year</option>
              <option value={4}>4th Year</option>
              <option value={5}>5th Year</option>
            </select>
            {errors.currentStudyYear && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {errors.currentStudyYear.message}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="graduationYear" className="block text-sm font-medium">
              Graduation Year
            </label>
            <input
              id="graduationYear"
              type="number"
              className={inputClass}
              {...register('graduationYear')}
            />
            {errors.graduationYear && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {errors.graduationYear.message}
              </p>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="password" className="block text-sm font-medium">
              Password
            </label>
            <input
              id="password"
              type="password"
              placeholder="Min 8 chars, 1 uppercase, 1 number"
              className={inputClass}
              {...register('password')}
            />
            {errors.password && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {errors.password.message}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="confirmPassword" className="block text-sm font-medium">
              Confirm Password
            </label>
            <input
              id="confirmPassword"
              type="password"
              placeholder="Re-enter password"
              className={inputClass}
              {...register('confirmPassword')}
            />
            {errors.confirmPassword && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {errors.confirmPassword.message}
              </p>
            )}
          </div>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-royal-600 to-accent-purple px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{isSubmitting ? 'Creating account...' : 'Create Student Account'}</span>
        </button>

        <p className="text-center text-sm text-slate-600 dark:text-slate-400">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-royal-600 hover:underline dark:text-accent-violet">
            Sign in
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
