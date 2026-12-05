import { apiClient } from '@/services/api';
import type {
  CourseDetail,
  CourseEnrollmentItem,
  CourseSummary,
  LessonProgressResult,
} from '@/types/course';

export async function fetchCourses(
  params?: {
    search?: string;
    category?: string;
    difficulty?: string;
  },
  options?: { signal?: AbortSignal }
): Promise<CourseSummary[]> {
  const response = await apiClient.get<CourseSummary[]>('/api/v1/courses', {
    params,
    signal: options?.signal,
  });
  return response.data;
}

export async function fetchCourseDetail(courseId: string): Promise<CourseDetail> {
  const response = await apiClient.get<CourseDetail>(`/api/v1/courses/${courseId}`);
  return response.data;
}

export async function enrollInCourse(courseId: string): Promise<CourseEnrollmentItem> {
  const response = await apiClient.post<CourseEnrollmentItem>(`/api/v1/courses/${courseId}/enroll`);
  return response.data;
}

export async function fetchMyEnrollments(): Promise<CourseEnrollmentItem[]> {
  const response = await apiClient.get<CourseEnrollmentItem[]>('/api/v1/courses/my-enrollments');
  return response.data;
}

export async function startCourseLesson(lessonId: string): Promise<LessonProgressResult> {
  const response = await apiClient.post<LessonProgressResult>(
    `/api/v1/courses/lessons/${lessonId}/start`
  );
  return response.data;
}

export async function completeCourseLesson(lessonId: string): Promise<LessonProgressResult> {
  const response = await apiClient.post<LessonProgressResult>(
    `/api/v1/courses/lessons/${lessonId}/complete`
  );
  return response.data;
}

export async function updateLessonVideoProgress(
  lessonId: string,
  payload: {
    watched_duration_seconds: number;
    total_duration_seconds: number;
    provider: 'html5' | 'youtube' | 'external';
  }
): Promise<LessonProgressResult> {
  const response = await apiClient.post<LessonProgressResult>(
    `/api/v1/courses/lessons/${lessonId}/video-progress`,
    payload
  );
  return response.data;
}
