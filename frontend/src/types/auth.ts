export type UserRole = 'student' | 'admin';

export interface StudentProfile {
  id: string;
  student_code: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  college: string | null;
  department: string | null;
  current_study_year: number | null;
  graduation_year: number | null;
  avatar_url: string | null;
  account_status: 'active' | 'suspended';
  role: UserRole;
  created_at: string;
  updated_at: string;
}

export interface ProfileUpdatePayload {
  full_name?: string;
  phone?: string | null;
  college?: string | null;
  department?: string | null;
  current_study_year?: number | null;
  graduation_year?: number | null;
  avatar_url?: string | null;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  college: string;
  department: string;
  currentStudyYear: number;
  graduationYear: number;
}
