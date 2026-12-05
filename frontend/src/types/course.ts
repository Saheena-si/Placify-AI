export interface CourseResourceItem {
  title: string;
  url: string;
  resource_type: string;
}

export interface CourseSummary {
  id: string;
  title: string;
  slug: string;
  description: string;
  category: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  instructor_name: string;
  thumbnail_url: string | null;
  estimated_duration: string;
  is_free: boolean;
  is_published: boolean;
  module_count: number;
  lesson_count: number;
  is_enrolled: boolean;
  enrollment_status: string | null;
  progress_percentage: number;
}

export interface CourseLesson {
  id: string;
  module_id: string;
  course_id: string;
  title: string;
  description: string | null;
  learning_objectives: string[];
  content: string;
  notes: string | null;
  resources: CourseResourceItem[];
  video_url: string | null;
  video_provider: 'none' | 'html5' | 'youtube' | 'external';
  estimated_duration_minutes: number;
  order_index: number;
  is_required: boolean;
  is_published: boolean;
  lesson_status: string | null;
  watched_percentage: number;
  is_verified_playback: boolean;
}

export interface CourseModule {
  id: string;
  course_id: string;
  title: string;
  description: string | null;
  order_index: number;
  lessons: CourseLesson[];
}

export interface CourseDetail extends CourseSummary {
  learning_objectives: string[];
  syllabus: string[];
  certificate_min_lesson_pct: number;
  certificate_min_quiz_pct: number;
  modules: CourseModule[];
}

export interface CourseEnrollmentItem {
  id: string;
  course_id: string;
  course_title: string;
  course_slug: string;
  category: string;
  difficulty: string;
  thumbnail_url: string | null;
  status: string;
  progress_percentage: number;
  completed_lessons: number;
  total_lessons: number;
  last_accessed_lesson_id: string | null;
  last_accessed_lesson_title: string | null;
  enrolled_at: string;
  completed_at: string | null;
}

export interface LessonProgressResult {
  lesson_id: string;
  course_id: string;
  status: string;
  started_at: string | null;
  completed_at: string | null;
  video_started: boolean;
  watched_duration_seconds: number;
  total_duration_seconds: number;
  watched_percentage: number;
  is_verified_playback: boolean;
  course_progress_percentage: number;
}
