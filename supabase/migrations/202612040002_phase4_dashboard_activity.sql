-- Placify AI — Phase 4: Student Dashboard Supporting Tables & RLS
-- Preserves all Phase 3 tables (`profiles`, `user_roles`).

CREATE TABLE IF NOT EXISTS public.study_sessions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    topic text NOT NULL,
    source_type text NOT NULL DEFAULT 'self_study'
        CHECK (source_type IN ('course_lesson', 'ai_tutor', 'roadmap', 'dsa_practice', 'self_study')),
    duration_minutes integer NOT NULL CHECK (duration_minutes BETWEEN 1 AND 720),
    session_date date NOT NULL DEFAULT CURRENT_DATE,
    notes text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.student_activities (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    activity_type text NOT NULL
        CHECK (activity_type IN (
            'lesson_completed',
            'course_enrolled',
            'roadmap_created',
            'roadmap_updated',
            'study_session',
            'ai_practice',
            'profile_updated'
        )),
    title text NOT NULL,
    description text,
    entity_type text,
    entity_id uuid,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_study_sessions_student_date
    ON public.study_sessions(student_id, session_date DESC);

CREATE INDEX IF NOT EXISTS idx_student_activities_student_created
    ON public.student_activities(student_id, created_at DESC);

-- Row Level Security
ALTER TABLE public.study_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_activities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students manage own study_sessions" ON public.study_sessions;
CREATE POLICY "Students manage own study_sessions"
    ON public.study_sessions
    FOR ALL
    TO authenticated
    USING (auth.uid() = student_id OR public.is_admin(auth.uid()))
    WITH CHECK (auth.uid() = student_id);

DROP POLICY IF EXISTS "Students manage own student_activities" ON public.student_activities;
CREATE POLICY "Students manage own student_activities"
    ON public.student_activities
    FOR ALL
    TO authenticated
    USING (auth.uid() = student_id OR public.is_admin(auth.uid()))
    WITH CHECK (auth.uid() = student_id);
