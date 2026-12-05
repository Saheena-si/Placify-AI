-- Placify AI — Phase 9 & Phase 10: DSA Practice & Placement Tracker
-- Preserves all Phase 3–8 tables.

CREATE TABLE IF NOT EXISTS public.dsa_problems (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    title text NOT NULL,
    slug text UNIQUE NOT NULL,
    topic text NOT NULL,
    difficulty text NOT NULL CHECK (difficulty IN ('Easy', 'Medium', 'Hard')),
    statement text NOT NULL,
    examples jsonb NOT NULL DEFAULT '[]'::jsonb,
    constraints jsonb NOT NULL DEFAULT '[]'::jsonb,
    hints jsonb NOT NULL DEFAULT '[]'::jsonb,
    editorial text NOT NULL,
    python_solution text NOT NULL,
    java_solution text NOT NULL,
    external_practice_url text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.dsa_user_progress (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    problem_id uuid NOT NULL REFERENCES public.dsa_problems(id) ON DELETE CASCADE,
    status text NOT NULL DEFAULT 'unsolved' CHECK (status IN ('unsolved', 'attempted', 'solved')),
    is_bookmarked boolean NOT NULL DEFAULT false,
    in_revision_list boolean NOT NULL DEFAULT false,
    notes text,
    last_language text NOT NULL DEFAULT 'Python',
    last_code_draft text,
    solved_at timestamptz,
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (student_id, problem_id)
);

CREATE TABLE IF NOT EXISTS public.placement_goals (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id uuid UNIQUE NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    target_role text NOT NULL DEFAULT 'Software Engineer',
    target_companies jsonb NOT NULL DEFAULT '[]'::jsonb,
    daily_dsa_goal integer NOT NULL DEFAULT 2 CHECK (daily_dsa_goal BETWEEN 1 AND 50),
    resume_status text NOT NULL DEFAULT 'not_started'
        CHECK (resume_status IN ('not_started', 'draft', 'reviewed', 'ready')),
    target_deadline date,
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.job_applications (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    company_name text NOT NULL,
    job_role text NOT NULL,
    status text NOT NULL DEFAULT 'Interested' CHECK (status IN (
        'Interested',
        'Preparing',
        'Applied',
        'Online Assessment',
        'Technical Interview',
        'HR Interview',
        'Selected',
        'Rejected'
    )),
    application_date date,
    interview_round text,
    interview_date date,
    notes text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.placement_checklist_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    category text NOT NULL CHECK (category IN (
        'OOP', 'DBMS', 'Operating Systems', 'Computer Networks', 'Aptitude', 'Resume', 'General'
    )),
    title text NOT NULL,
    is_completed boolean NOT NULL DEFAULT false,
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.student_skills (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    name text NOT NULL,
    category text NOT NULL DEFAULT 'Programming',
    proficiency text NOT NULL DEFAULT 'Intermediate'
        CHECK (proficiency IN ('Beginner', 'Intermediate', 'Advanced')),
    needs_improvement boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (student_id, name)
);

CREATE INDEX IF NOT EXISTS idx_dsa_problems_topic_diff ON public.dsa_problems(topic, difficulty);
CREATE INDEX IF NOT EXISTS idx_dsa_user_progress_student ON public.dsa_user_progress(student_id, status);
CREATE INDEX IF NOT EXISTS idx_job_applications_student ON public.job_applications(student_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_placement_checklist_student ON public.placement_checklist_items(student_id, category);
CREATE INDEX IF NOT EXISTS idx_student_skills_student ON public.student_skills(student_id);

DROP TRIGGER IF EXISTS trg_dsa_user_progress_updated_at ON public.dsa_user_progress;
CREATE TRIGGER trg_dsa_user_progress_updated_at
    BEFORE UPDATE ON public.dsa_user_progress FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_placement_goals_updated_at ON public.placement_goals;
CREATE TRIGGER trg_placement_goals_updated_at
    BEFORE UPDATE ON public.placement_goals FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_job_applications_updated_at ON public.job_applications;
CREATE TRIGGER trg_job_applications_updated_at
    BEFORE UPDATE ON public.job_applications FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_placement_checklist_updated_at ON public.placement_checklist_items;
CREATE TRIGGER trg_placement_checklist_updated_at
    BEFORE UPDATE ON public.placement_checklist_items FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.dsa_problems ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dsa_user_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.placement_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.placement_checklist_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_skills ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Read dsa problems" ON public.dsa_problems;
CREATE POLICY "Read dsa problems" ON public.dsa_problems FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admins manage dsa problems" ON public.dsa_problems;
CREATE POLICY "Admins manage dsa problems" ON public.dsa_problems FOR ALL TO authenticated
    USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Students manage own dsa_user_progress" ON public.dsa_user_progress;
CREATE POLICY "Students manage own dsa_user_progress" ON public.dsa_user_progress FOR ALL TO authenticated
    USING (auth.uid() = student_id OR public.is_admin(auth.uid())) WITH CHECK (auth.uid() = student_id);

DROP POLICY IF EXISTS "Students manage own placement_goals" ON public.placement_goals;
CREATE POLICY "Students manage own placement_goals" ON public.placement_goals FOR ALL TO authenticated
    USING (auth.uid() = student_id OR public.is_admin(auth.uid())) WITH CHECK (auth.uid() = student_id);

DROP POLICY IF EXISTS "Students manage own job_applications" ON public.job_applications;
CREATE POLICY "Students manage own job_applications" ON public.job_applications FOR ALL TO authenticated
    USING (auth.uid() = student_id OR public.is_admin(auth.uid())) WITH CHECK (auth.uid() = student_id);

DROP POLICY IF EXISTS "Students manage own placement_checklist_items" ON public.placement_checklist_items;
CREATE POLICY "Students manage own placement_checklist_items" ON public.placement_checklist_items FOR ALL TO authenticated
    USING (auth.uid() = student_id OR public.is_admin(auth.uid())) WITH CHECK (auth.uid() = student_id);

DROP POLICY IF EXISTS "Students manage own student_skills" ON public.student_skills;
CREATE POLICY "Students manage own student_skills" ON public.student_skills FOR ALL TO authenticated
    USING (auth.uid() = student_id OR public.is_admin(auth.uid())) WITH CHECK (auth.uid() = student_id);
