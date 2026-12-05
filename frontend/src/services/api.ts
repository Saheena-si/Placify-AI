import axios, { type InternalAxiosRequestConfig } from 'axios';
import { supabase } from '@/services/supabase';
import type { ProfileUpdatePayload, StudentProfile, UserRole } from '@/types/auth';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 45000,
});

let inFlightRefresh: Promise<string | null> | null = null;

async function getValidAccessToken(): Promise<string | null> {
  if (!supabase) return null;

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    return null;
  }

  const nowEpoch = Math.floor(Date.now() / 1000);
  if (session.expires_at && session.expires_at <= nowEpoch + 30) {
    if (!inFlightRefresh) {
      inFlightRefresh = supabase.auth
        .refreshSession()
        .then(({ data }) => data.session?.access_token ?? session.access_token)
        .catch(() => session.access_token)
        .finally(() => {
          inFlightRefresh = null;
        });
    }
    return inFlightRefresh;
  }

  return session.access_token;
}

apiClient.interceptors.request.use(async (config) => {
  const accessToken = await getValidAccessToken();
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retried?: boolean;
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (!axios.isAxiosError(error) || axios.isCancel(error)) {
      return Promise.reject(error);
    }

    const config = error.config as RetryableRequestConfig | undefined;
    const method = (config?.method ?? 'get').toLowerCase();
    // Retry once on transient network / Render cold-start failures for idempotent GETs
    if (config && method === 'get' && !config._retried && !error.response) {
      config._retried = true;
      await new Promise((resolve) => setTimeout(resolve, 1500));
      return apiClient.request(config);
    }

    return Promise.reject(error);
  }
);

export function extractApiErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const status = err.response?.status;
    const endpoint = err.config?.url ? ` (${err.config.url})` : '';
    const data = err.response?.data as { detail?: unknown; message?: unknown } | undefined;
    const detail =
      typeof data?.detail === 'string' && data.detail.trim()
        ? data.detail.trim()
        : typeof data?.message === 'string' && data.message.trim()
          ? data.message.trim()
          : null;

    if (status && detail) {
      return `Backend API error (HTTP ${status}): ${detail}${endpoint}`;
    }
    if (status) {
      return `Backend API returned HTTP ${status}${endpoint}. ${fallback}`;
    }
    if (err.code === 'ECONNABORTED') {
      return `Backend API request timed out${endpoint}. Confirm FastAPI is running and PostgreSQL is reachable.`;
    }
    if (err.request) {
      const target = API_BASE_URL || 'the configured API proxy';
      return `Cannot reach the backend API at ${target}${endpoint}. Confirm FastAPI is running and CORS is configured.`;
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
