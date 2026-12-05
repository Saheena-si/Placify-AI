import { apiClient } from '@/services/api';
import type {
  AssessmentsOverviewData,
  AssignmentSubmissionItem,
  QuizItem,
  AssignmentItem,
  SubmitQuizResult,
} from '@/types/assessment';

export async function fetchAssessmentsOverview(): Promise<AssessmentsOverviewData> {
  const response = await apiClient.get<AssessmentsOverviewData>('/api/v1/assessments/overview');
  return response.data;
}

export async function fetchCourseAssessments(courseId: string): Promise<{
  course_id: string;
  course_title: string;
  assignments: AssignmentItem[];
  quizzes: QuizItem[];
}> {
  const response = await apiClient.get(`/api/v1/assessments/courses/${courseId}`);
  return response.data;
}

export async function submitAssignment(
  assignmentId: string,
  payload: { submission_text?: string; code_submission?: string; github_url?: string }
): Promise<AssignmentSubmissionItem> {
  const response = await apiClient.post<AssignmentSubmissionItem>(
    `/api/v1/assessments/assignments/${assignmentId}/submit`,
    payload
  );
  return response.data;
}

export async function startQuizAttempt(quizId: string): Promise<{
  attempt_id: string;
  quiz_id: string;
  started_at: string;
  time_limit_minutes: number | null;
}> {
  const response = await apiClient.post(`/api/v1/assessments/quizzes/${quizId}/start`);
  return response.data;
}

export async function submitQuizAttempt(
  quizId: string,
  payload: { attempt_id?: string; answers: Record<string, number[]> }
): Promise<SubmitQuizResult> {
  const response = await apiClient.post<SubmitQuizResult>(
    `/api/v1/assessments/quizzes/${quizId}/submit`,
    payload
  );
  return response.data;
}
