import axios from 'axios';
import { supabase } from '@/services/supabase';
import type { ProfileUpdatePayload, StudentProfile, UserRole } from '@/types/auth';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 25000,
});

apiClient.interceptors.request.use(async (config) => {
  if (supabase) {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    let accessToken = session?.access_token;
    const nowEpoch = Math.floor(Date.now() / 1000);
    if (session?.expires_at && session.expires_at <= nowEpoch + 30) {
      const { data: refreshed } = await supabase.auth.refreshSession();
      accessToken = refreshed.session?.access_token ?? accessToken;
    }

    if (accessToken) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }
  }
  return config;
});

export function extractApiErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const status = err.response?.status;
    const data = err.response?.data as { detail?: unknown; message?: unknown } | undefined;
    const detail =
      typeof data?.detail === 'string' && data.detail.trim()
        ? data.detail.trim()
        : typeof data?.message === 'string' && data.message.trim()
          ? data.message.trim()
          : null;

    if (status && detail) {
      return `Backend API error (HTTP ${status}): ${detail}`;
    }
    if (status) {
      return `Backend API returned HTTP ${status}. ${fallback}`;
    }
    if (err.code === 'ECONNABORTED') {
      return 'Backend API request timed out. Confirm FastAPI is running and PostgreSQL is reachable.';
    }
    if (err.request) {
      const target = API_BASE_URL || 'the configured API proxy';
      return `Cannot reach the backend API at ${target}. Confirm FastAPI is running and CORS is configured.`;
    }
  }
  if (err instanceof Error && err.message.trim()) {
    return `${fallback} (${err.message.trim()})`;
  }
  return fallback;
}

export interface HealthResponse {
  status: string;
  service: string;
  version: string;
  environment: string;
}

export interface AuthMeResponse {
  user_id: string;
  email: string | null;
  phone: string | null;
  role: UserRole;
}

export async function fetchHealth(): Promise<HealthResponse> {
  const response = await apiClient.get<HealthResponse>('/api/v1/health');
  return response.data;
}

export async function fetchAuthMe(): Promise<AuthMeResponse> {
  const response = await apiClient.get<AuthMeResponse>('/api/v1/auth/me');
  return response.data;
}

export async function fetchMyProfile(): Promise<StudentProfile> {
  const response = await apiClient.get<StudentProfile>('/api/v1/profiles/me');
  return response.data;
}

export async function updateMyProfile(payload: ProfileUpdatePayload): Promise<StudentProfile> {
  const response = await apiClient.patch<StudentProfile>('/api/v1/profiles/me', payload);
  return response.data;
}
