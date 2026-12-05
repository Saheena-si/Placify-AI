export interface AssignmentSubmissionItem {
  id: string;
  assignment_id: string;
  course_id: string;
  submission_text: string | null;
  code_submission: string | null;
  github_url: string | null;
  status: string;
  score: number | null;
  feedback: string | null;
  submitted_at: string;
  reviewed_at: string | null;
}

export interface AssignmentItem {
  id: string;
  course_id: string;
  course_title: string | null;
  title: string;
  description: string;
  instructions: string;
  difficulty: string;
  evaluation_criteria: string[];
  is_mandatory: boolean;
  due_date: string | null;
  latest_submission: AssignmentSubmissionItem | null;
  submission_history: AssignmentSubmissionItem[];
}

export interface QuizQuestionPublic {
  id: string;
  question_text: string;
  question_type: 'single_choice' | 'multiple_select';
  options: string[];
  code_snippet: string | null;
  order_index: number;
}

export interface QuizQuestionResult extends QuizQuestionPublic {
  selected_options: number[];
  correct_options: number[];
  is_correct: boolean;
  explanation: string;
}

export interface QuizAttemptSummary {
  id: string;
  quiz_id: string;
  status: string;
  score_percentage: number;
  correct_count: number;
  total_questions: number;
  passed: boolean;
  started_at: string;
  submitted_at: string | null;
}

export interface QuizItem {
  id: string;
  course_id: string;
  course_title: string | null;
  title: string;
  topic: string;
  description: string | null;
  passing_percentage: number;
  time_limit_minutes: number | null;
  is_final_assessment: boolean;
  questions: QuizQuestionPublic[];
  attempts: QuizAttemptSummary[];
  best_score: number | null;
  passed: boolean;
}

export interface SubmitQuizResult {
  attempt: QuizAttemptSummary;
  question_results: QuizQuestionResult[];
  areas_to_improve: string[];
}

export interface AssessmentsOverviewData {
  available_assignments: AssignmentItem[];
  quizzes: QuizItem[];
  areas_to_improve: string[];
}
