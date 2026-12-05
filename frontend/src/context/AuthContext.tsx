import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { extractApiErrorMessage, fetchMyProfile, updateMyProfile } from '@/services/api';
import { isSupabaseConfigured, supabase } from '@/services/supabase';
import type {
  ProfileUpdatePayload,
  RegisterPayload,
  StudentProfile,
  UserRole,
} from '@/types/auth';

interface AuthActionResult {
  error: string | null;
  message?: string;
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: StudentProfile | null;
  role: UserRole;
  loading: boolean;
  isConfigured: boolean;
  isAuthenticated: boolean;
  signUpWithEmail: (payload: RegisterPayload) => Promise<AuthActionResult>;
  signInWithEmail: (email: string, password: string) => Promise<AuthActionResult>;
  sendPhoneOtp: (phone: string) => Promise<AuthActionResult>;
  verifyPhoneOtp: (phone: string, token: string) => Promise<AuthActionResult>;
  requestPasswordReset: (email: string) => Promise<AuthActionResult>;
  updatePassword: (newPassword: string) => Promise<AuthActionResult>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateProfile: (payload: ProfileUpdatePayload) => Promise<AuthActionResult>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const NOT_CONFIGURED_MESSAGE =
  'Supabase authentication is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to frontend/.env.';

function buildMetadataProfileFallback(user: User): StudentProfile {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const compactId = user.id.replace(/-/g, '').slice(0, 8).toUpperCase();
  return {
    id: user.id,
    student_code: `STU-${compactId}`,
    full_name: typeof meta.full_name === 'string' && meta.full_name.trim() ? meta.full_name.trim() : 'Student',
    email: user.email ?? null,
    phone: user.phone ?? (typeof meta.phone === 'string' ? meta.phone : null),
    college: typeof meta.college === 'string' ? meta.college : null,
    department: typeof meta.department === 'string' ? meta.department : null,
    current_study_year:
      typeof meta.current_study_year === 'number' ? meta.current_study_year : null,
    graduation_year: typeof meta.graduation_year === 'number' ? meta.graduation_year : null,
    avatar_url: typeof meta.avatar_url === 'string' ? meta.avatar_url : null,
    account_status: 'active',
    role: 'student',
    created_at: user.created_at ?? new Date().toISOString(),
    updated_at: user.updated_at ?? new Date().toISOString(),
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const inFlightProfileRef = useRef<{ userId: string; promise: Promise<void> } | null>(null);

  const loadProfileForUser = useCallback(async (authUser: User | null, force = false) => {
    if (!authUser) {
      inFlightProfileRef.current = null;
      setProfile(null);
      return;
    }

    if (!force && inFlightProfileRef.current?.userId === authUser.id) {
      await inFlightProfileRef.current.promise;
      return;
    }

    const run = (async () => {
      try {
        const apiProfile = await fetchMyProfile();
        setProfile(apiProfile);
        return;
      } catch (err) {
        // Fallback to Supabase RLS-protected PostgREST query if backend DB is unavailable
        if (import.meta.env.DEV) {
          console.warn(
            'Backend /api/v1/profiles/me unavailable; falling back to Supabase PostgREST:',
            extractApiErrorMessage(err, 'Profile API unavailable')
          );
        }
      }

      if (supabase) {
        const { data: profileRow, error: profileErr } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', authUser.id)
          .maybeSingle();

        const { data: roleRow } = await supabase
          .from('user_roles')
          .select('role')
          .eq('user_id', authUser.id)
          .maybeSingle();

        if (!profileErr && profileRow) {
          setProfile({
            ...(profileRow as Omit<StudentProfile, 'role'>),
            role: roleRow?.role === 'admin' ? 'admin' : 'student',
          });
          return;
        }
      }

      setProfile(buildMetadataProfileFallback(authUser));
    })();

    inFlightProfileRef.current = { userId: authUser.id, promise: run };
    try {
      await run;
    } finally {
      if (inFlightProfileRef.current?.promise === run) {
        inFlightProfileRef.current = null;
      }
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;
    let initialResolved = false;

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!mounted) return;
        setSession(data.session);
        setUser(data.session?.user ?? null);
        await loadProfileForUser(data.session?.user ?? null);
      })
      .finally(() => {
        initialResolved = true;
        if (mounted) {
          setLoading(false);
        }
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      if (event === 'INITIAL_SESSION' && !initialResolved) {
        return;
      }
      if (event === 'TOKEN_REFRESHED') {
        return;
      }
      void loadProfileForUser(nextSession?.user ?? null);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadProfileForUser]);

  const signUpWithEmail = useCallback(async (payload: RegisterPayload): Promise<AuthActionResult> => {
    if (!supabase) {
      return { error: NOT_CONFIGURED_MESSAGE };
    }

    const { data, error } = await supabase.auth.signUp({
      email: payload.email.trim(),
      password: payload.password,
      options: {
        data: {
          full_name: payload.fullName.trim(),
          phone: payload.phone.trim(),
          college: payload.college.trim(),
          department: payload.department.trim(),
          current_study_year: payload.currentStudyYear,
          graduation_year: payload.graduationYear,
        },
      },
    });

    if (error) {
      return { error: error.message };
    }

    if (!data.session) {
      return {
        error: null,
        message:
          'Account created. Please check your email inbox to confirm your address before signing in.',
      };
    }

    return { error: null, message: 'Account created successfully.' };
  }, []);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      if (!supabase) {
        return { error: NOT_CONFIGURED_MESSAGE };
      }

      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        return { error: error.message };
      }

      return { error: null };
    },
    []
  );

  const sendPhoneOtp = useCallback(async (phone: string): Promise<AuthActionResult> => {
    if (!supabase) {
      return { error: NOT_CONFIGURED_MESSAGE };
    }

    const { error } = await supabase.auth.signInWithOtp({
      phone: phone.trim(),
    });

    if (error) {
      return { error: error.message };
    }

    return {
      error: null,
      message: 'Verification code sent via SMS. Enter the 6-digit OTP below.',
    };
  }, []);

  const verifyPhoneOtp = useCallback(
    async (phone: string, token: string): Promise<AuthActionResult> => {
      if (!supabase) {
        return { error: NOT_CONFIGURED_MESSAGE };
      }

      const { error } = await supabase.auth.verifyOtp({
        phone: phone.trim(),
        token: token.trim(),
        type: 'sms',
      });

      if (error) {
        return { error: error.message };
      }

      return { error: null };
    },
    []
  );

  const requestPasswordReset = useCallback(async (email: string): Promise<AuthActionResult> => {
    if (!supabase) {
      return { error: NOT_CONFIGURED_MESSAGE };
    }

    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });

    if (error) {
      return { error: error.message };
    }

    return {
      error: null,
      message: 'Password reset instructions have been sent to your email address.',
    };
  }, []);

  const updatePassword = useCallback(async (newPassword: string): Promise<AuthActionResult> => {
    if (!supabase) {
      return { error: NOT_CONFIGURED_MESSAGE };
    }

    const { error } = await supabase.auth.updateUser({ password: newPassword });

    if (error) {
      return { error: error.message };
    }

    return { error: null, message: 'Your password has been updated.' };
  }, []);

  const signOut = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setUser(null);
    setProfile(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    await loadProfileForUser(user, true);
  }, [loadProfileForUser, user]);

  const updateProfile = useCallback(
    async (payload: ProfileUpdatePayload): Promise<AuthActionResult> => {
      if (!user) {
        return { error: 'You must be signed in to update your profile.' };
      }

      try {
        const updated = await updateMyProfile(payload);
        setProfile(updated);
        return { error: null, message: 'Profile updated successfully.' };
      } catch {
        // Fallback to RLS-enforced direct update if backend DB is not configured yet
        if (supabase) {
          const { data, error } = await supabase
            .from('profiles')
            .update({
              full_name: payload.full_name,
              phone: payload.phone,
              college: payload.college,
              department: payload.department,
              current_study_year: payload.current_study_year,
              graduation_year: payload.graduation_year,
              avatar_url: payload.avatar_url,
            })
            .eq('id', user.id)
            .select('*')
            .single();

          if (!error && data) {
            setProfile((prev) => ({
              ...(data as Omit<StudentProfile, 'role'>),
              role: prev?.role ?? 'student',
            }));
            return { error: null, message: 'Profile updated successfully.' };
          }
          if (error) {
            return { error: error.message };
          }
        }
        return { error: 'Unable to update profile. Check backend or Supabase configuration.' };
      }
    },
    [user]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user,
      profile,
      role: profile?.role ?? 'student',
      loading,
      isConfigured: isSupabaseConfigured,
      isAuthenticated: Boolean(session && user),
      signUpWithEmail,
      signInWithEmail,
      sendPhoneOtp,
      verifyPhoneOtp,
      requestPasswordReset,
      updatePassword,
      signOut,
      refreshProfile,
      updateProfile,
    }),
    [
      session,
      user,
      profile,
      loading,
      signUpWithEmail,
      signInWithEmail,
      sendPhoneOtp,
      verifyPhoneOtp,
      requestPasswordReset,
      updatePassword,
      signOut,
      refreshProfile,
      updateProfile,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
