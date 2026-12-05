import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2, Mail, Smartphone } from 'lucide-react';
import { AuthLayout } from '@/components/AuthLayout';
import { useAuth } from '@/context/AuthContext';

const emailLoginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

const phoneSendSchema = z.object({
  phone: z
    .string()
    .trim()
    .regex(/^\+?[1-9]\d{7,14}$/, 'Use E.164 format with country code (e.g. +919876543210)'),
});

const phoneVerifySchema = z.object({
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit verification code'),
});

type EmailLoginValues = z.infer<typeof emailLoginSchema>;
type PhoneSendValues = z.infer<typeof phoneSendSchema>;
type PhoneVerifyValues = z.infer<typeof phoneVerifySchema>;

export function LoginPage() {
  const { signInWithEmail, sendPhoneOtp, verifyPhoneOtp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTarget = (location.state as { from?: string } | null)?.from ?? '/dashboard';

  const [mode, setMode] = useState<'email' | 'phone'>('email');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authInfo, setAuthInfo] = useState<string | null>(null);
  const [otpPhone, setOtpPhone] = useState<string | null>(null);

  const emailForm = useForm<EmailLoginValues>({
    resolver: zodResolver(emailLoginSchema),
  });

  const phoneSendForm = useForm<PhoneSendValues>({
    resolver: zodResolver(phoneSendSchema),
  });

  const phoneVerifyForm = useForm<PhoneVerifyValues>({
    resolver: zodResolver(phoneVerifySchema),
  });

  const handleEmailSubmit = async (values: EmailLoginValues) => {
    setAuthError(null);
    setAuthInfo(null);
    const result = await signInWithEmail(values.email, values.password);
    if (result.error) {
      setAuthError(result.error);
      return;
    }
    navigate(redirectTarget, { replace: true });
  };

  const handleSendOtp = async (values: PhoneSendValues) => {
    setAuthError(null);
    setAuthInfo(null);
    const result = await sendPhoneOtp(values.phone);
    if (result.error) {
      setAuthError(result.error);
      return;
    }
    setOtpPhone(values.phone);
    setAuthInfo(result.message ?? 'OTP sent to your phone.');
  };

  const handleVerifyOtp = async (values: PhoneVerifyValues) => {
    if (!otpPhone) return;
    setAuthError(null);
    setAuthInfo(null);
    const result = await verifyPhoneOtp(otpPhone, values.otp);
    if (result.error) {
      setAuthError(result.error);
      return;
    }
    navigate(redirectTarget, { replace: true });
  };

  const inputClass =
    'mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-royal-500 focus:outline-none focus:ring-2 focus:ring-royal-500/20 dark:border-navy-800 dark:bg-navy-950 dark:text-white';

  return (
    <AuthLayout
      title="Welcome back to Placify AI"
      subtitle="Sign in with your email & password or phone OTP to continue learning."
    >
      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1 dark:bg-navy-950">
        <button
          type="button"
          onClick={() => {
            setMode('email');
            setAuthError(null);
            setAuthInfo(null);
          }}
          className={`inline-flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold transition ${
            mode === 'email'
              ? 'bg-white text-navy-950 shadow-sm dark:bg-navy-800 dark:text-white'
              : 'text-slate-600 hover:text-navy-950 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          <Mail className="h-3.5 w-3.5" />
          <span>Email & Password</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('phone');
            setAuthError(null);
            setAuthInfo(null);
          }}
          className={`inline-flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold transition ${
            mode === 'phone'
              ? 'bg-white text-navy-950 shadow-sm dark:bg-navy-800 dark:text-white'
              : 'text-slate-600 hover:text-navy-950 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          <Smartphone className="h-3.5 w-3.5" />
          <span>Phone & OTP</span>
        </button>
      </div>

      {authError && (
        <div role="alert" className="mt-4 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
          {authError}
        </div>
      )}

      {authInfo && (
        <div className="mt-4 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
          {authInfo}
        </div>
      )}

      {mode === 'email' ? (
        <form onSubmit={emailForm.handleSubmit(handleEmailSubmit)} className="mt-5 space-y-4" noValidate>
          <div>
            <label htmlFor="login-email" className="block text-sm font-medium">
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              placeholder="student@college.edu"
              className={inputClass}
              {...emailForm.register('email')}
            />
            {emailForm.formState.errors.email && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {emailForm.formState.errors.email.message}
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="login-password" className="block text-sm font-medium">
                Password
              </label>
              <Link
                to="/forgot-password"
                className="text-xs font-semibold text-royal-600 hover:underline dark:text-accent-violet"
              >
                Forgot password?
              </Link>
            </div>
            <input
              id="login-password"
              type="password"
              placeholder="Enter your password"
              className={inputClass}
              {...emailForm.register('password')}
            />
            {emailForm.formState.errors.password && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {emailForm.formState.errors.password.message}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={emailForm.formState.isSubmitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-royal-600 to-accent-purple px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {emailForm.formState.isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{emailForm.formState.isSubmitting ? 'Signing in...' : 'Sign In'}</span>
          </button>
        </form>
      ) : (
        <div className="mt-5 space-y-4">
          <p className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 dark:border-navy-800 dark:bg-navy-950 dark:text-slate-400">
            Phone OTP requires an SMS provider (such as Twilio) enabled in Supabase Auth →
            Providers → Phone.
          </p>

          {!otpPhone ? (
            <form onSubmit={phoneSendForm.handleSubmit(handleSendOtp)} className="space-y-4" noValidate>
              <div>
                <label htmlFor="login-phone" className="block text-sm font-medium">
                  Phone Number (E.164)
                </label>
                <input
                  id="login-phone"
                  type="tel"
                  placeholder="+919876543210"
                  className={inputClass}
                  {...phoneSendForm.register('phone')}
                />
                {phoneSendForm.formState.errors.phone && (
                  <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                    {phoneSendForm.formState.errors.phone.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={phoneSendForm.formState.isSubmitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-royal-600 to-accent-purple px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
              >
                {phoneSendForm.formState.isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{phoneSendForm.formState.isSubmitting ? 'Sending OTP...' : 'Send OTP'}</span>
              </button>
            </form>
          ) : (
            <form onSubmit={phoneVerifyForm.handleSubmit(handleVerifyOtp)} className="space-y-4" noValidate>
              <div>
                <label htmlFor="login-otp" className="block text-sm font-medium">
                  6-Digit OTP for {otpPhone}
                </label>
                <input
                  id="login-otp"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="123456"
                  className={inputClass}
                  {...phoneVerifyForm.register('otp')}
                />
                {phoneVerifyForm.formState.errors.otp && (
                  <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                    {phoneVerifyForm.formState.errors.otp.message}
                  </p>
                )}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setOtpPhone(null);
                    setAuthInfo(null);
                  }}
                  className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-navy-800 dark:text-slate-300 dark:hover:bg-navy-800"
                >
                  Change Number
                </button>
                <button
                  type="submit"
                  disabled={phoneVerifyForm.formState.isSubmitting}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-royal-600 to-accent-purple px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
                >
                  {phoneVerifyForm.formState.isSubmitting && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  <span>
                    {phoneVerifyForm.formState.isSubmitting ? 'Verifying...' : 'Verify & Sign In'}
                  </span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
        New to Placify AI?{' '}
        <Link to="/register" className="font-semibold text-royal-600 hover:underline dark:text-accent-violet">
          Create a free account
        </Link>
      </p>
    </AuthLayout>
  );
}
