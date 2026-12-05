import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2, Shield } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

const profileSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name must be at least 2 characters'),
  phone: z
    .string()
    .trim()
    .refine(
      (val) => val === '' || /^\+?[1-9]\d{7,14}$/.test(val),
      'Enter a valid phone number with country code or leave blank'
    ),
  college: z.string().trim().max(160, 'College name is too long'),
  department: z.string().trim().max(120, 'Department name is too long'),
  current_study_year: z.coerce.number().int().min(1).max(6),
  graduation_year: z.coerce.number().int().min(2020).max(2040),
  avatar_url: z
    .string()
    .trim()
    .refine((val) => val === '' || /^https?:\/\/.+/.test(val), 'Enter a valid http(s) URL'),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

export function ProfilePage() {
  const { profile, user, role, updateProfile } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      full_name: profile?.full_name ?? '',
      phone: profile?.phone ?? '',
      college: profile?.college ?? '',
      department: profile?.department ?? '',
      current_study_year: profile?.current_study_year ?? 1,
      graduation_year: profile?.graduation_year ?? new Date().getFullYear() + 1,
      avatar_url: profile?.avatar_url ?? '',
    },
  });

  useEffect(() => {
    if (profile) {
      reset({
        full_name: profile.full_name ?? '',
        phone: profile.phone ?? '',
        college: profile.college ?? '',
        department: profile.department ?? '',
        current_study_year: profile.current_study_year ?? 1,
        graduation_year: profile.graduation_year ?? new Date().getFullYear() + 1,
        avatar_url: profile.avatar_url ?? '',
      });
    }
  }, [profile, reset]);

  const onSubmit = async (values: ProfileFormValues) => {
    setServerError(null);
    setSuccessMessage(null);

    const result = await updateProfile({
      full_name: values.full_name,
      phone: values.phone || null,
      college: values.college || null,
      department: values.department || null,
      current_study_year: values.current_study_year,
      graduation_year: values.graduation_year,
      avatar_url: values.avatar_url || null,
    });

    if (result.error) {
      setServerError(result.error);
      return;
    }

    setSuccessMessage(result.message ?? 'Profile updated.');
  };

  const inputClass =
    'mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-royal-500 focus:outline-none focus:ring-2 focus:ring-royal-500/20 dark:border-navy-800 dark:bg-navy-950 dark:text-white';

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-navy-950 dark:text-white">
          Student Profile
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          View your verified account identity and update permitted academic details.
        </p>
      </div>

      {/* Read-Only Account Identity */}
      <section className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-navy-800 dark:bg-navy-900 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Student ID</p>
          <p className="mt-1 text-sm font-semibold text-navy-950 dark:text-white">
            {profile?.student_code ?? 'Pending'}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Email Address</p>
          <p className="mt-1 truncate text-sm font-semibold text-navy-950 dark:text-white">
            {profile?.email ?? user?.email ?? '—'}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Account Role</p>
          <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-royal-500/10 px-2.5 py-0.5 text-xs font-semibold capitalize text-royal-700 dark:text-royal-300">
            <Shield className="h-3 w-3" />
            {role}
          </span>
        </div>
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Joined Date</p>
          <p className="mt-1 text-sm font-semibold text-navy-950 dark:text-white">
            {profile?.created_at
              ? new Date(profile.created_at).toLocaleDateString()
              : '—'}
          </p>
        </div>
      </section>

      {/* Editable Permitted Fields */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-navy-800 dark:bg-navy-900">
        <h2 className="text-base font-semibold text-navy-950 dark:text-white">
          Academic &amp; Contact Information
        </h2>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4" noValidate>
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

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="profile-full-name" className="block text-sm font-medium">
                Full Name
              </label>
              <input id="profile-full-name" type="text" className={inputClass} {...register('full_name')} />
              {errors.full_name && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {errors.full_name.message}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="profile-phone" className="block text-sm font-medium">
                Phone Number
              </label>
              <input id="profile-phone" type="tel" className={inputClass} {...register('phone')} />
              {errors.phone && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {errors.phone.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="profile-college" className="block text-sm font-medium">
                College
              </label>
              <input id="profile-college" type="text" className={inputClass} {...register('college')} />
            </div>

            <div>
              <label htmlFor="profile-department" className="block text-sm font-medium">
                Department
              </label>
              <input
                id="profile-department"
                type="text"
                className={inputClass}
                {...register('department')}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="profile-study-year" className="block text-sm font-medium">
                Current Study Year
              </label>
              <select
                id="profile-study-year"
                className={inputClass}
                {...register('current_study_year')}
              >
                <option value={1}>1st Year</option>
                <option value={2}>2nd Year</option>
                <option value={3}>3rd Year</option>
                <option value={4}>4th Year</option>
                <option value={5}>5th Year</option>
              </select>
            </div>

            <div>
              <label htmlFor="profile-grad-year" className="block text-sm font-medium">
                Graduation Year
              </label>
              <input
                id="profile-grad-year"
                type="number"
                className={inputClass}
                {...register('graduation_year')}
              />
            </div>

            <div>
              <label htmlFor="profile-avatar-url" className="block text-sm font-medium">
                Profile Picture URL
              </label>
              <input
                id="profile-avatar-url"
                type="url"
                placeholder="https://..."
                className={inputClass}
                {...register('avatar_url')}
              />
              {errors.avatar_url && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {errors.avatar_url.message}
                </p>
              )}
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-royal-600 to-accent-purple px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{isSubmitting ? 'Saving changes...' : 'Save Profile'}</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
