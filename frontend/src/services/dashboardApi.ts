import { apiClient } from '@/services/api';
import type {
  DashboardActivity,
  DashboardOverview,
  LearningProgressData,
  LogStudySessionPayload,
  RecentActivityItem,
  RecommendationsData,
} from '@/types/dashboard';

export async function fetchDashboardOverview(): Promise<DashboardOverview> {
  const response = await apiClient.get<DashboardOverview>('/api/v1/dashboard/overview');
  return response.data;
}

export async function fetchDashboardActivity(): Promise<DashboardActivity> {
  const response = await apiClient.get<DashboardActivity>('/api/v1/dashboard/activity');
  return response.data;
}

export async function fetchRecentActivities(limit = 10): Promise<RecentActivityItem[]> {
  const response = await apiClient.get<{ items: RecentActivityItem[] }>(
    '/api/v1/dashboard/recent-activities',
    { params: { limit } }
  );
  return response.data.items;
}

export async function fetchDashboardLearningProgress(): Promise<LearningProgressData> {
  const response = await apiClient.get<LearningProgressData>('/api/v1/dashboard/learning-progress');
  return response.data;
}

export async function fetchDashboardRecommendations(): Promise<RecommendationsData> {
  const response = await apiClient.get<RecommendationsData>('/api/v1/dashboard/recommendations');
  return response.data;
}

export async function logStudySession(payload: LogStudySessionPayload): Promise<void> {
  await apiClient.post('/api/v1/dashboard/study-sessions', payload);
}
