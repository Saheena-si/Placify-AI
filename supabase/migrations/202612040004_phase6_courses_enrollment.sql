-- Placify AI — Phase 6: Free Courses, Modules, Lessons, Enrollments, Lesson & Video Progress
-- Preserves all Phase 3, 4, and 5 tables.

CREATE TABLE IF NOT EXISTS public.courses (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    title text NOT NULL,
    slug text UNIQUE NOT NULL,
    description text NOT NULL,
    category text NOT NULL CHECK (category IN (
        'Programming',
        'DSA',
        'Web Development',
        'Computer Science',
        'Developer Tools',
        'Advanced'
    )),
    difficulty text NOT NULL CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
    instructor_name text NOT NULL DEFAULT 'Placify AI Curriculum Team',
    thumbnail_url text,
    estimated_duration text NOT NULL DEFAULT '4 hours',
    learning_objectives jsonb NOT NULL DEFAULT '[]'::jsonb,
    syllabus jsonb NOT NULL DEFAULT '[]'::jsonb,
    certificate_min_lesson_pct integer NOT NULL DEFAULT 80 CHECK (certificate_min_lesson_pct BETWEEN 0 AND 100),
    certificate_min_quiz_pct integer NOT NULL DEFAULT 70 CHECK (certificate_min_quiz_pct BETWEEN 0 AND 100),
    is_free boolean NOT NULL DEFAULT true CHECK (is_free = true),
    is_published boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.course_modules (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    title text NOT NULL,
    description text,
    order_index integer NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.course_lessons (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    module_id uuid NOT NULL REFERENCES public.course_modules(id) ON DELETE CASCADE,
    course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    title text NOT NULL,
    description text,
    learning_objectives jsonb NOT NULL DEFAULT '[]'::jsonb,
    content text NOT NULL,
    notes text,
    resources jsonb NOT NULL DEFAULT '[]'::jsonb,
    video_url text,
    video_provider text NOT NULL DEFAULT 'none'
        CHECK (video_provider IN ('none', 'html5', 'youtube', 'external')),
    estimated_duration_minutes integer NOT NULL DEFAULT 15 CHECK (estimated_duration_minutes >= 1),
    order_index integer NOT NULL,
    is_required boolean NOT NULL DEFAULT true,
    is_published boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.course_enrollments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    status text NOT NULL DEFAULT 'enrolled' CHECK (status IN ('enrolled', 'in_progress', 'completed')),
    last_accessed_lesson_id uuid REFERENCES public.course_lessons(id) ON DELETE SET NULL,
    enrolled_at timestamptz NOT NULL DEFAULT now(),
    completed_at timestamptz,
    UNIQUE (student_id, course_id)
);

CREATE TABLE IF NOT EXISTS public.course_lesson_progress (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    lesson_id uuid NOT NULL REFERENCES public.course_lessons(id) ON DELETE CASCADE,
    status text NOT NULL DEFAULT 'started' CHECK (status IN ('started', 'completed')),
    started_at timestamptz NOT NULL DEFAULT now(),
    completed_at timestamptz,
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (student_id, lesson_id)
);

CREATE TABLE IF NOT EXISTS public.video_watch_progress (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    lesson_id uuid NOT NULL REFERENCES public.course_lessons(id) ON DELETE CASCADE,
    started boolean NOT NULL DEFAULT false,
    watched_duration_seconds integer NOT NULL DEFAULT 0 CHECK (watched_duration_seconds >= 0),
    total_duration_seconds integer NOT NULL DEFAULT 0 CHECK (total_duration_seconds >= 0),
    watched_percentage numeric(5,2) NOT NULL DEFAULT 0,
    is_verified_playback boolean NOT NULL DEFAULT false,
    completed boolean NOT NULL DEFAULT false,
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (student_id, lesson_id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_courses_category_published ON public.courses(category, is_published);
CREATE INDEX IF NOT EXISTS idx_course_modules_course_order ON public.course_modules(course_id, order_index);
CREATE INDEX IF NOT EXISTS idx_course_lessons_module_order ON public.course_lessons(module_id, order_index);
CREATE INDEX IF NOT EXISTS idx_course_lessons_course ON public.course_lessons(course_id);
CREATE INDEX IF NOT EXISTS idx_course_enrollments_student ON public.course_enrollments(student_id, enrolled_at DESC);
CREATE INDEX IF NOT EXISTS idx_course_lesson_progress_student_course ON public.course_lesson_progress(student_id, course_id);
CREATE INDEX IF NOT EXISTS idx_video_watch_progress_student ON public.video_watch_progress(student_id, lesson_id);

-- Updated-at triggers
DROP TRIGGER IF EXISTS trg_courses_updated_at ON public.courses;
CREATE TRIGGER trg_courses_updated_at
    BEFORE UPDATE ON public.courses
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_course_lesson_progress_updated_at ON public.course_lesson_progress;
CREATE TRIGGER trg_course_lesson_progress_updated_at
    BEFORE UPDATE ON public.course_lesson_progress
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_video_watch_progress_updated_at ON public.video_watch_progress;
CREATE TRIGGER trg_video_watch_progress_updated_at
    BEFORE UPDATE ON public.video_watch_progress
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Row Level Security
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_lesson_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.video_watch_progress ENABLE ROW LEVEL SECURITY;

-- Catalog tables: anyone authenticated/anon can read published courses; only admins write
DROP POLICY IF EXISTS "Public read published courses" ON public.courses;
CREATE POLICY "Public read published courses"
    ON public.courses FOR SELECT
    USING (is_published = true OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins manage courses" ON public.courses;
CREATE POLICY "Admins manage courses"
    ON public.courses FOR ALL TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Public read modules of published courses" ON public.course_modules;
CREATE POLICY "Public read modules of published courses"
    ON public.course_modules FOR SELECT
    USING (
        EXISTS (SELECT 1 FROM public.courses c WHERE c.id = course_id AND (c.is_published = true OR public.is_admin(auth.uid())))
    );

DROP POLICY IF EXISTS "Admins manage course_modules" ON public.course_modules;
CREATE POLICY "Admins manage course_modules"
    ON public.course_modules FOR ALL TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Public read published lessons of published courses" ON public.course_lessons;
CREATE POLICY "Public read published lessons of published courses"
    ON public.course_lessons FOR SELECT
    USING (
        (is_published = true AND EXISTS (SELECT 1 FROM public.courses c WHERE c.id = course_id AND c.is_published = true))
        OR public.is_admin(auth.uid())
    );

DROP POLICY IF EXISTS "Admins manage course_lessons" ON public.course_lessons;
CREATE POLICY "Admins manage course_lessons"
    ON public.course_lessons FOR ALL TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

-- Student-owned enrollment & progress records
DROP POLICY IF EXISTS "Students manage own enrollments" ON public.course_enrollments;
CREATE POLICY "Students manage own enrollments"
    ON public.course_enrollments FOR ALL TO authenticated
    USING (auth.uid() = student_id OR public.is_admin(auth.uid()))
    WITH CHECK (auth.uid() = student_id);

DROP POLICY IF EXISTS "Students manage own lesson progress" ON public.course_lesson_progress;
CREATE POLICY "Students manage own lesson progress"
    ON public.course_lesson_progress FOR ALL TO authenticated
    USING (auth.uid() = student_id OR public.is_admin(auth.uid()))
    WITH CHECK (auth.uid() = student_id);

DROP POLICY IF EXISTS "Students manage own video progress" ON public.video_watch_progress;
CREATE POLICY "Students manage own video progress"
    ON public.video_watch_progress FOR ALL TO authenticated
    USING (auth.uid() = student_id OR public.is_admin(auth.uid()))
    WITH CHECK (auth.uid() = student_id);
