-- Placify AI — Phase 7: Course Assignments, Quizzes, Questions, Attempts & Submissions
-- Preserves all Phase 3–6 tables.

CREATE TABLE IF NOT EXISTS public.course_assignments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    title text NOT NULL,
    description text NOT NULL,
    instructions text NOT NULL,
    difficulty text NOT NULL DEFAULT 'beginner'
        CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
    evaluation_criteria jsonb NOT NULL DEFAULT '[]'::jsonb,
    is_mandatory boolean NOT NULL DEFAULT true,
    due_days_after_enroll integer,
    order_index integer NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.assignment_submissions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    assignment_id uuid NOT NULL REFERENCES public.course_assignments(id) ON DELETE CASCADE,
    course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    submission_text text,
    code_submission text,
    github_url text,
    status text NOT NULL DEFAULT 'submitted'
        CHECK (status IN ('submitted', 'under_review', 'approved', 'needs_revision')),
    score integer CHECK (score BETWEEN 0 AND 100),
    feedback text,
    reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    submitted_at timestamptz NOT NULL DEFAULT now(),
    reviewed_at timestamptz,
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.course_quizzes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    title text NOT NULL,
    topic text NOT NULL,
    description text,
    passing_percentage integer NOT NULL DEFAULT 70 CHECK (passing_percentage BETWEEN 1 AND 100),
    time_limit_minutes integer CHECK (time_limit_minutes IS NULL OR time_limit_minutes BETWEEN 1 AND 180),
    is_final_assessment boolean NOT NULL DEFAULT false,
    order_index integer NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.quiz_questions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    quiz_id uuid NOT NULL REFERENCES public.course_quizzes(id) ON DELETE CASCADE,
    question_text text NOT NULL,
    question_type text NOT NULL DEFAULT 'single_choice'
        CHECK (question_type IN ('single_choice', 'multiple_select')),
    options jsonb NOT NULL DEFAULT '[]'::jsonb,
    correct_options jsonb NOT NULL DEFAULT '[]'::jsonb,
    explanation text NOT NULL,
    code_snippet text,
    order_index integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.quiz_attempts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    quiz_id uuid NOT NULL REFERENCES public.course_quizzes(id) ON DELETE CASCADE,
    course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    status text NOT NULL DEFAULT 'in_progress'
        CHECK (status IN ('in_progress', 'submitted', 'expired')),
    answers jsonb NOT NULL DEFAULT '{}'::jsonb,
    score_percentage numeric(5,2) NOT NULL DEFAULT 0,
    correct_count integer NOT NULL DEFAULT 0,
    total_questions integer NOT NULL DEFAULT 0,
    passed boolean NOT NULL DEFAULT false,
    started_at timestamptz NOT NULL DEFAULT now(),
    submitted_at timestamptz
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_course_assignments_course ON public.course_assignments(course_id, order_index);
CREATE INDEX IF NOT EXISTS idx_assignment_submissions_student ON public.assignment_submissions(student_id, assignment_id, submitted_at DESC);
CREATE INDEX IF NOT EXISTS idx_course_quizzes_course ON public.course_quizzes(course_id, order_index);
CREATE INDEX IF NOT EXISTS idx_quiz_questions_quiz ON public.quiz_questions(quiz_id, order_index);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_student ON public.quiz_attempts(student_id, quiz_id, started_at DESC);

DROP TRIGGER IF EXISTS trg_assignment_submissions_updated_at ON public.assignment_submissions;
CREATE TRIGGER trg_assignment_submissions_updated_at
    BEFORE UPDATE ON public.assignment_submissions
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Row Level Security
ALTER TABLE public.course_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Read assignments for published courses" ON public.course_assignments;
CREATE POLICY "Read assignments for published courses"
    ON public.course_assignments FOR SELECT
    USING (
        EXISTS (SELECT 1 FROM public.courses c WHERE c.id = course_id AND (c.is_published = true OR public.is_admin(auth.uid())))
    );

DROP POLICY IF EXISTS "Admins manage course_assignments" ON public.course_assignments;
CREATE POLICY "Admins manage course_assignments"
    ON public.course_assignments FOR ALL TO authenticated
    USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Students manage own assignment_submissions" ON public.assignment_submissions;
CREATE POLICY "Students manage own assignment_submissions"
    ON public.assignment_submissions FOR ALL TO authenticated
    USING (auth.uid() = student_id OR public.is_admin(auth.uid()))
    WITH CHECK (auth.uid() = student_id OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Read quizzes for published courses" ON public.course_quizzes;
CREATE POLICY "Read quizzes for published courses"
    ON public.course_quizzes FOR SELECT
    USING (
        EXISTS (SELECT 1 FROM public.courses c WHERE c.id = course_id AND (c.is_published = true OR public.is_admin(auth.uid())))
    );

DROP POLICY IF EXISTS "Admins manage course_quizzes" ON public.course_quizzes;
CREATE POLICY "Admins manage course_quizzes"
    ON public.course_quizzes FOR ALL TO authenticated
    USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

-- Quiz questions readable via backend API (or admins); restrict raw correct_options exposure via backend service
DROP POLICY IF EXISTS "Admins manage quiz_questions" ON public.quiz_questions;
CREATE POLICY "Admins manage quiz_questions"
    ON public.quiz_questions FOR ALL TO authenticated
    USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Students manage own quiz_attempts" ON public.quiz_attempts;
CREATE POLICY "Students manage own quiz_attempts"
    ON public.quiz_attempts FOR ALL TO authenticated
    USING (auth.uid() = student_id OR public.is_admin(auth.uid()))
    WITH CHECK (auth.uid() = student_id);
