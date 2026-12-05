export interface ActiveRoadmapSummary {
  id: string;
  title: string;
  learning_goal: string;
  total_modules: number;
  completed_modules: number;
  current_module: string | null;
  progress_percentage: number;
  estimated_duration: string | null;
  status: string;
}

export interface DashboardOverview {
  student_name: string;
  student_code: string;
  college: string | null;
  department: string | null;
  graduation_year: number | null;
  overall_preparation_progress: number;
  total_learning_hours: number;
  daily_learning_streak: number;
  dsa_problems_solved: number | null;
  courses_enrolled: number;
  courses_completed: number;
  certificates_earned: number | null;
  projects_completed: number | null;
  active_roadmap: ActiveRoadmapSummary | null;
  placement_summary: Record<string, string | number | null>;
}

export interface DailyActivityPoint {
  date: string;
  day_label: string;
  hours: number;
  sessions_count: number;
}

export interface DashboardActivity {
  weekly_hours: number;
  total_sessions: number;
  active_days: number;
  has_activity: boolean;
  daily: DailyActivityPoint[];
}

export interface RecentActivityItem {
  id: string;
  activity_type: string;
  title: string;
  description: string | null;
  entity_type: string | null;
  entity_id: string | null;
  created_at: string;
}

export interface ContinueLearningCourseItem {
  course_id: string;
  title: string;
  slug: string;
  category: string;
  difficulty: string;
  thumbnail_url: string | null;
  enrollment_status: string;
  progress_percentage: number;
  completed_lessons: number;
  total_lessons: number;
  last_accessed_lesson_id: string | null;
  last_accessed_lesson_title: string | null;
  enrolled_at: string;
}

export interface LearningProgressData {
  continue_learning: ContinueLearningCourseItem[];
  enrolled_courses: ContinueLearningCourseItem[];
  courses_module_available: boolean;
}

export interface RecommendationItem {
  id: string;
  title: string;
  description: string;
  recommendation_type: string;
  target_route: string | null;
  status: string;
  created_at: string;
}

export interface RecommendationsData {
  items: RecommendationItem[];
  ai_module_available: boolean;
}

export interface LogStudySessionPayload {
  topic: string;
  source_type?: 'course_lesson' | 'ai_tutor' | 'roadmap' | 'dsa_practice' | 'self_study';
  duration_minutes: number;
  session_date?: string;
  notes?: string;
}
