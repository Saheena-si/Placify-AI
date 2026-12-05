import { apiClient } from '@/services/api';
import type {
  AIConversationDetail,
  AIConversationSummary,
  AIStatus,
  ChatResponse,
  EvaluateAnswerResponse,
  GenerateLessonResponse,
  GenerateRoadmapPayload,
  LearningRoadmap,
} from '@/types/ai';

export async function fetchAIStatus(): Promise<AIStatus> {
  const response = await apiClient.get<AIStatus>('/api/v1/ai/status');
  return response.data;
}

export async function sendAIChatMessage(
  message: string,
  conversationId?: string
): Promise<ChatResponse> {
  const response = await apiClient.post<ChatResponse>('/api/v1/ai/chat', {
    message,
    conversation_id: conversationId ?? null,
  });
  return response.data;
}

export async function fetchAIConversations(): Promise<AIConversationSummary[]> {
  const response = await apiClient.get<AIConversationSummary[]>('/api/v1/ai/conversations');
  return response.data;
}

export async function fetchAIConversationDetail(
  conversationId: string
): Promise<AIConversationDetail> {
  const response = await apiClient.get<AIConversationDetail>(
    `/api/v1/ai/conversations/${conversationId}`
  );
  return response.data;
}

export async function deleteAIConversation(conversationId: string): Promise<void> {
  await apiClient.delete(`/api/v1/ai/conversations/${conversationId}`);
}

export async function generateAIRoadmap(
  payload: GenerateRoadmapPayload
): Promise<LearningRoadmap> {
  const response = await apiClient.post<LearningRoadmap>(
    '/api/v1/ai/roadmaps/generate',
    payload
  );
  return response.data;
}

export async function fetchMyRoadmaps(): Promise<LearningRoadmap[]> {
  const response = await apiClient.get<LearningRoadmap[]>('/api/v1/ai/roadmaps');
  return response.data;
}

export async function updateRoadmapState(
  roadmapId: string,
  payload: { status?: 'active' | 'paused' | 'completed'; complete_lesson_id?: string }
): Promise<LearningRoadmap> {
  const response = await apiClient.patch<LearningRoadmap>(
    `/api/v1/ai/roadmaps/${roadmapId}`,
    payload
  );
  return response.data;
}

export async function generateInteractiveLesson(payload: {
  topic: string;
  learning_level: 'beginner' | 'intermediate' | 'advanced';
  preferred_language: string;
  roadmap_lesson_id?: string;
  conversation_id?: string;
}): Promise<GenerateLessonResponse> {
  const response = await apiClient.post<GenerateLessonResponse>(
    '/api/v1/ai/lessons/generate',
    payload
  );
  return response.data;
}

export async function evaluatePracticeAnswer(payload: {
  topic: string;
  question: string;
  student_answer: string;
  preferred_language: string;
  roadmap_lesson_id?: string;
  conversation_id?: string;
}): Promise<EvaluateAnswerResponse> {
  const response = await apiClient.post<EvaluateAnswerResponse>(
    '/api/v1/ai/evaluate-answer',
    payload
  );
  return response.data;
}

export async function updateRecommendationStatus(
  recId: string,
  status: 'completed' | 'dismissed'
): Promise<void> {
  await apiClient.patch(`/api/v1/ai/recommendations/${recId}`, { status });
}
