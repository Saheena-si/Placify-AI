import { apiClient } from '@/services/api';

export interface DSAProblemItem {
  id: string;
  title: string;
  slug: string;
  topic: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  statement: string;
  examples: { input: string; output: string }[];
  constraints: string[];
  hints: string[];
  editorial: string;
  python_solution: string;
  java_solution: string;
  external_practice_url: string | null;
  status: 'unsolved' | 'attempted' | 'solved';
  is_bookmarked: boolean;
  in_revision_list: boolean;
  notes: string | null;
  last_language: string;
  last_code_draft: string | null;
  solved_at: string | null;
}

export interface DSAStats {
  total_problems: number;
  solved_count: number;
  attempted_count: number;
  easy_solved: number;
  medium_solved: number;
  hard_solved: number;
  bookmarked_count: number;
  revision_count: number;
  topic_breakdown: Record<string, { total: number; solved: number }>;
}

export interface PlacementGoal {
  target_role: string;
  target_companies: string[];
  daily_dsa_goal: number;
  resume_status: 'not_started' | 'draft' | 'reviewed' | 'ready';
  target_deadline: string | null;
}

export interface JobApplicationItem {
  id: string;
  company_name: string;
  job_role: string;
  status: string;
  application_date: string | null;
  interview_round: string | null;
  interview_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ChecklistItem {
  id: string;
  category: string;
  title: string;
  is_completed: boolean;
}

export interface StudentSkillItem {
  id: string;
  name: string;
  category: string;
  proficiency: 'Beginner' | 'Intermediate' | 'Advanced';
  needs_improvement: boolean;
}

export interface PlacementOverview {
  goal: PlacementGoal;
  applications: JobApplicationItem[];
  checklist: ChecklistItem[];
  skills: StudentSkillItem[];
  dsa_stats: DSAStats;
}

export async function fetchDSAProblems(params?: {
  topic?: string;
  difficulty?: string;
  bookmarked_only?: boolean;
  revision_only?: boolean;
}): Promise<DSAProblemItem[]> {
  const res = await apiClient.get<DSAProblemItem[]>('/api/v1/dsa/problems', { params });
  return res.data;
}

export async function fetchDSAStats(): Promise<DSAStats> {
  const res = await apiClient.get<DSAStats>('/api/v1/dsa/stats');
  return res.data;
}

export async function updateDSAProgress(
  problemId: string,
  payload: Partial<{
    status: 'unsolved' | 'attempted' | 'solved';
    is_bookmarked: boolean;
    in_revision_list: boolean;
    notes: string;
    last_language: 'Python' | 'Java';
    last_code_draft: string;
  }>
): Promise<DSAProblemItem> {
  const res = await apiClient.patch<DSAProblemItem>(
    `/api/v1/dsa/problems/${problemId}/progress`,
    payload
  );
  return res.data;
}

export async function fetchPlacementOverview(): Promise<PlacementOverview> {
  const res = await apiClient.get<PlacementOverview>('/api/v1/placement/overview');
  return res.data;
}

export async function savePlacementGoal(payload: PlacementGoal): Promise<PlacementGoal> {
  const res = await apiClient.put<PlacementGoal>('/api/v1/placement/goal', payload);
  return res.data;
}

export async function createJobApplication(payload: {
  company_name: string;
  job_role: string;
  status: string;
  application_date?: string | null;
  interview_round?: string | null;
  interview_date?: string | null;
  notes?: string | null;
}): Promise<JobApplicationItem> {
  const res = await apiClient.post<JobApplicationItem>('/api/v1/placement/applications', payload);
  return res.data;
}

export async function updateJobApplication(
  appId: string,
  payload: Partial<{ status: string; interview_round: string; notes: string }>
): Promise<JobApplicationItem> {
  const res = await apiClient.patch<JobApplicationItem>(
    `/api/v1/placement/applications/${appId}`,
    payload
  );
  return res.data;
}

export async function deleteJobApplication(appId: string): Promise<void> {
  await apiClient.delete(`/api/v1/placement/applications/${appId}`);
}

export async function addChecklistItem(payload: {
  category: string;
  title: string;
}): Promise<ChecklistItem> {
  const res = await apiClient.post<ChecklistItem>('/api/v1/placement/checklist', payload);
  return res.data;
}

export async function toggleChecklistItem(
  itemId: string,
  isCompleted: boolean
): Promise<ChecklistItem> {
  const res = await apiClient.patch<ChecklistItem>(`/api/v1/placement/checklist/${itemId}`, {
    is_completed: isCompleted,
  });
  return res.data;
}

export async function saveStudentSkill(payload: {
  name: string;
  category: string;
  proficiency: 'Beginner' | 'Intermediate' | 'Advanced';
  needs_improvement: boolean;
}): Promise<StudentSkillItem> {
  const res = await apiClient.post<StudentSkillItem>('/api/v1/placement/skills', payload);
  return res.data;
}

export async function deleteStudentSkill(skillId: string): Promise<void> {
  await apiClient.delete(`/api/v1/placement/skills/${skillId}`);
}
