export interface AIStatus {
  configured: boolean;
  model: string;
  message: string;
}

export interface StructuredLesson {
  topic_introduction: string;
  simple_explanation: string;
  real_world_example: string;
  code_example: string;
  line_by_line_explanation: string[];
  dry_run: string;
  practice_question: string;
  next_lesson_recommendation: string;
}

export interface StructuredEvaluation {
  score: number;
  passed: boolean;
  correctness_summary: string;
  explanation_quality: string;
  understanding_level: string;
  missing_concepts: string[];
  weak_areas: string[];
  constructive_feedback: string;
  suggested_improvement: string;
  revision_recommendation: string;
}

export interface AIMessage {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  message_type: 'chat' | 'lesson' | 'evaluation' | 'roadmap_prompt';
  structured_payload: Record<string, unknown> | null;
  created_at: string;
}

export interface AIConversationSummary {
  id: string;
  title: string;
  learning_goal: string | null;
  knowledge_level: string | null;
  preferred_language: string | null;
  weekly_hours: string | null;
  created_at: string;
  updated_at: string;
}

export interface AIConversationDetail extends AIConversationSummary {
  messages: AIMessage[];
}

export interface ChatResponse {
  conversation: AIConversationSummary;
  user_message: AIMessage;
  assistant_message: AIMessage;
}

export interface RoadmapLesson {
  id: string;
  module_id: string;
  title: string;
  topic: string;
  difficulty: string;
  estimated_duration: string | null;
  lesson_content: StructuredLesson | null;
  order_index: number;
  is_completed: boolean;
  completed_at: string | null;
}

export interface RoadmapModule {
  id: string;
  title: string;
  description: string | null;
  topics: string[];
  resources: string[];
  estimated_duration: string | null;
  order_index: number;
  status: 'not_started' | 'in_progress' | 'completed';
  lessons: RoadmapLesson[];
}

export interface LearningRoadmap {
  id: string;
  title: string;
  learning_goal: string;
  description: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  estimated_duration: string | null;
  required_skills: string[];
  prerequisites: string[];
  status: 'active' | 'paused' | 'completed';
  progress_percentage: number;
  created_at: string;
  updated_at: string;
  modules: RoadmapModule[];
}

export interface GenerateRoadmapPayload {
  learning_goal: string;
  knowledge_level: 'beginner' | 'intermediate' | 'advanced';
  preferred_language: string;
  weekly_hours: string;
  additional_notes?: string;
  regenerate_roadmap_id?: string;
}

export interface GenerateLessonResponse {
  topic: string;
  learning_level: string;
  preferred_language: string;
  lesson: StructuredLesson;
  roadmap_lesson_id: string | null;
}

export interface EvaluateAnswerResponse {
  evaluation: StructuredEvaluation;
  lesson_marked_completed: boolean;
  updated_weak_topics: string[];
}
