-- Placify AI — Phase 5: AI Personal Learning Assistant, Roadmaps, Weak Topics & Recommendations
-- Preserves all Phase 3 and Phase 4 tables.

CREATE TABLE IF NOT EXISTS public.ai_conversations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title text NOT NULL DEFAULT 'New Learning Session',
    learning_goal text,
    knowledge_level text CHECK (knowledge_level IN ('beginner', 'intermediate', 'advanced')),
    preferred_language text,
    weekly_hours text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ai_messages (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id uuid NOT NULL REFERENCES public.ai_conversations(id) ON DELETE CASCADE,
    student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    role text NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
    content text NOT NULL,
    message_type text NOT NULL DEFAULT 'chat'
        CHECK (message_type IN ('chat', 'lesson', 'evaluation', 'roadmap_prompt')),
    structured_payload jsonb,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.learning_roadmaps (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title text NOT NULL,
    learning_goal text NOT NULL,
    description text NOT NULL,
    difficulty text NOT NULL DEFAULT 'beginner'
        CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
    estimated_duration text,
    required_skills jsonb NOT NULL DEFAULT '[]'::jsonb,
    prerequisites jsonb NOT NULL DEFAULT '[]'::jsonb,
    status text NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'paused', 'completed')),
    progress_percentage numeric(5,2) NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.roadmap_modules (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    roadmap_id uuid NOT NULL REFERENCES public.learning_roadmaps(id) ON DELETE CASCADE,
    student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title text NOT NULL,
    description text,
    topics jsonb NOT NULL DEFAULT '[]'::jsonb,
    resources jsonb NOT NULL DEFAULT '[]'::jsonb,
    estimated_duration text,
    order_index integer NOT NULL,
    status text NOT NULL DEFAULT 'not_started'
        CHECK (status IN ('not_started', 'in_progress', 'completed')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.roadmap_lessons (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    module_id uuid NOT NULL REFERENCES public.roadmap_modules(id) ON DELETE CASCADE,
    roadmap_id uuid NOT NULL REFERENCES public.learning_roadmaps(id) ON DELETE CASCADE,
    student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title text NOT NULL,
    topic text NOT NULL,
    difficulty text NOT NULL DEFAULT 'beginner',
    estimated_duration text,
    lesson_content jsonb,
    order_index integer NOT NULL,
    is_completed boolean NOT NULL DEFAULT false,
    completed_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.learning_weak_topics (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    topic text NOT NULL,
    reason text NOT NULL,
    mistake_count integer NOT NULL DEFAULT 1,
    status text NOT NULL DEFAULT 'needs_revision'
        CHECK (status IN ('needs_revision', 'resolved')),
    last_evaluated_at timestamptz NOT NULL DEFAULT now(),
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (student_id, topic)
);

CREATE TABLE IF NOT EXISTS public.learning_recommendations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title text NOT NULL,
    description text NOT NULL,
    recommendation_type text NOT NULL
        CHECK (recommendation_type IN ('next_lesson', 'revision', 'course', 'dsa', 'roadmap')),
    target_route text,
    status text NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'completed', 'dismissed')),
    created_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_ai_conversations_student_updated
    ON public.ai_conversations(student_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_messages_conversation_created
    ON public.ai_messages(conversation_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_learning_roadmaps_student_updated
    ON public.learning_roadmaps(student_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_roadmap_modules_roadmap_order
    ON public.roadmap_modules(roadmap_id, order_index ASC);

CREATE INDEX IF NOT EXISTS idx_roadmap_lessons_module_order
    ON public.roadmap_lessons(module_id, order_index ASC);

CREATE INDEX IF NOT EXISTS idx_learning_weak_topics_student
    ON public.learning_weak_topics(student_id, status);

CREATE INDEX IF NOT EXISTS idx_learning_recommendations_student_status
    ON public.learning_recommendations(student_id, status, created_at DESC);

-- Updated-at triggers (reuse Phase 3 public.set_updated_at)
DROP TRIGGER IF EXISTS trg_ai_conversations_updated_at ON public.ai_conversations;
CREATE TRIGGER trg_ai_conversations_updated_at
    BEFORE UPDATE ON public.ai_conversations
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_learning_roadmaps_updated_at ON public.learning_roadmaps;
CREATE TRIGGER trg_learning_roadmaps_updated_at
    BEFORE UPDATE ON public.learning_roadmaps
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_roadmap_modules_updated_at ON public.roadmap_modules;
CREATE TRIGGER trg_roadmap_modules_updated_at
    BEFORE UPDATE ON public.roadmap_modules
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_roadmap_lessons_updated_at ON public.roadmap_lessons;
CREATE TRIGGER trg_roadmap_lessons_updated_at
    BEFORE UPDATE ON public.roadmap_lessons
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Row Level Security (strict student isolation)
ALTER TABLE public.ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_roadmaps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roadmap_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roadmap_lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_weak_topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_recommendations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students manage own ai_conversations" ON public.ai_conversations;
CREATE POLICY "Students manage own ai_conversations"
    ON public.ai_conversations FOR ALL TO authenticated
    USING (auth.uid() = student_id OR public.is_admin(auth.uid()))
    WITH CHECK (auth.uid() = student_id);

DROP POLICY IF EXISTS "Students manage own ai_messages" ON public.ai_messages;
CREATE POLICY "Students manage own ai_messages"
    ON public.ai_messages FOR ALL TO authenticated
    USING (auth.uid() = student_id OR public.is_admin(auth.uid()))
    WITH CHECK (auth.uid() = student_id);

DROP POLICY IF EXISTS "Students manage own learning_roadmaps" ON public.learning_roadmaps;
CREATE POLICY "Students manage own learning_roadmaps"
    ON public.learning_roadmaps FOR ALL TO authenticated
    USING (auth.uid() = student_id OR public.is_admin(auth.uid()))
    WITH CHECK (auth.uid() = student_id);

DROP POLICY IF EXISTS "Students manage own roadmap_modules" ON public.roadmap_modules;
CREATE POLICY "Students manage own roadmap_modules"
    ON public.roadmap_modules FOR ALL TO authenticated
    USING (auth.uid() = student_id OR public.is_admin(auth.uid()))
    WITH CHECK (auth.uid() = student_id);

DROP POLICY IF EXISTS "Students manage own roadmap_lessons" ON public.roadmap_lessons;
CREATE POLICY "Students manage own roadmap_lessons"
    ON public.roadmap_lessons FOR ALL TO authenticated
    USING (auth.uid() = student_id OR public.is_admin(auth.uid()))
    WITH CHECK (auth.uid() = student_id);

DROP POLICY IF EXISTS "Students manage own learning_weak_topics" ON public.learning_weak_topics;
CREATE POLICY "Students manage own learning_weak_topics"
    ON public.learning_weak_topics FOR ALL TO authenticated
    USING (auth.uid() = student_id OR public.is_admin(auth.uid()))
    WITH CHECK (auth.uid() = student_id);

DROP POLICY IF EXISTS "Students manage own learning_recommendations" ON public.learning_recommendations;
CREATE POLICY "Students manage own learning_recommendations"
    ON public.learning_recommendations FOR ALL TO authenticated
    USING (auth.uid() = student_id OR public.is_admin(auth.uid()))
    WITH CHECK (auth.uid() = student_id);
