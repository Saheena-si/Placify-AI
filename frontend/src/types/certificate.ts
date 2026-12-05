export interface CertificateEligibility {
  course_id: string;
  course_title: string;
  lesson_progress_pct: number;
  required_lesson_pct: number;
  lessons_met: boolean;
  mandatory_assignments_total: number;
  mandatory_assignments_approved: number;
  assignments_met: boolean;
  final_quiz_best_score: number | null;
  required_quiz_pct: number;
  quiz_met: boolean;
  eligible: boolean;
  already_issued: boolean;
  certificate_id: string | null;
  certificate_code: string | null;
  missing_reasons: string[];
}

export interface CertificateRecord {
  id: string;
  certificate_code: string;
  student_id: string;
  course_id: string;
  student_name: string;
  course_title: string;
  completion_date: string;
  issued_at: string;
  status: 'active' | 'revoked';
  revoked_reason: string | null;
  verification_url: string;
}

export interface PublicCertificateVerification {
  certificate_code: string;
  status: 'active' | 'revoked';
  student_name: string;
  course_title: string;
  completion_date: string;
  issued_at: string;
  issuing_organization: string;
  revoked_reason: string | null;
  credential_notice: string;
}
