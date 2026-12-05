-- Placify AI — Phase 3: Profiles, Roles, Triggers, and Row Level Security
-- Run this migration in Supabase SQL Editor or via Supabase CLI (`supabase db push`).

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Student & Platform Profiles
CREATE TABLE IF NOT EXISTS public.profiles (
    id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    student_code text UNIQUE NOT NULL,
    full_name text NOT NULL,
    email text UNIQUE,
    phone text UNIQUE,
    college text,
    department text,
    current_study_year integer CHECK (current_study_year BETWEEN 1 AND 6),
    graduation_year integer CHECK (graduation_year BETWEEN 2020 AND 2040),
    avatar_url text,
    account_status text NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'suspended')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT profiles_contact_required CHECK (email IS NOT NULL OR phone IS NOT NULL)
);

-- 2. Role Management (strictly separated from editable profile data)
CREATE TABLE IF NOT EXISTS public.user_roles (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid UNIQUE NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role text NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
    granted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Indexes
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);
CREATE INDEX IF NOT EXISTS idx_profiles_phone ON public.profiles(phone);
CREATE INDEX IF NOT EXISTS idx_profiles_college ON public.profiles(college);
CREATE INDEX IF NOT EXISTS idx_profiles_account_status ON public.profiles(account_status);
CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON public.user_roles(user_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_role ON public.user_roles(role);

-- 4. Updated-at Timestamp Trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_user_roles_updated_at ON public.user_roles;
CREATE TRIGGER trg_user_roles_updated_at
    BEFORE UPDATE ON public.user_roles
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

-- 5. Security Helper: Check Admin Role without RLS recursion
CREATE OR REPLACE FUNCTION public.is_admin(check_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.user_roles
        WHERE user_id = check_user_id
          AND role = 'admin'
    );
$$;

REVOKE ALL ON FUNCTION public.is_admin(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin(uuid) TO authenticated, service_role;

-- 6. Guard Immutable Profile Fields for Non-Admin Users
CREATE OR REPLACE FUNCTION public.guard_profile_immutable_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    -- Allow trusted DB/service-role callers when auth.uid() is null or admin
    IF auth.uid() IS NOT NULL AND NOT public.is_admin(auth.uid()) THEN
        IF NEW.id IS DISTINCT FROM OLD.id THEN
            RAISE EXCEPTION 'Cannot modify profile id';
        END IF;
        IF NEW.student_code IS DISTINCT FROM OLD.student_code THEN
            RAISE EXCEPTION 'Cannot modify student_code';
        END IF;
        IF NEW.email IS DISTINCT FROM OLD.email THEN
            RAISE EXCEPTION 'Cannot modify email directly in profiles';
        END IF;
        IF NEW.account_status IS DISTINCT FROM OLD.account_status THEN
            RAISE EXCEPTION 'Cannot modify account_status';
        END IF;
        IF NEW.created_at IS DISTINCT FROM OLD.created_at THEN
            RAISE EXCEPTION 'Cannot modify created_at';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_guard_immutable ON public.profiles;
CREATE TRIGGER trg_profiles_guard_immutable
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.guard_profile_immutable_fields();

-- 7. Automatic Profile & Student Role Creation Trigger on auth.users Insert
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    meta jsonb := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
    v_full_name text;
    v_phone text;
    v_study_year integer := NULL;
    v_grad_year integer := NULL;
    v_student_code text;
BEGIN
    v_full_name := COALESCE(NULLIF(btrim(meta ->> 'full_name'), ''), 'Student');
    v_phone := COALESCE(NULLIF(btrim(NEW.phone), ''), NULLIF(btrim(meta ->> 'phone'), ''));

    IF (meta ->> 'current_study_year') ~ '^\d+$' THEN
        v_study_year := (meta ->> 'current_study_year')::integer;
        IF v_study_year < 1 OR v_study_year > 6 THEN
            v_study_year := NULL;
        END IF;
    END IF;

    IF (meta ->> 'graduation_year') ~ '^\d+$' THEN
        v_grad_year := (meta ->> 'graduation_year')::integer;
        IF v_grad_year < 2020 OR v_grad_year > 2040 THEN
            v_grad_year := NULL;
        END IF;
    END IF;

    v_student_code := 'STU-' || upper(substr(replace(NEW.id::text, '-', ''), 1, 8));

    INSERT INTO public.profiles (
        id,
        student_code,
        full_name,
        email,
        phone,
        college,
        department,
        current_study_year,
        graduation_year,
        avatar_url
    )
    VALUES (
        NEW.id,
        v_student_code,
        v_full_name,
        NULLIF(btrim(NEW.email), ''),
        v_phone,
        NULLIF(btrim(meta ->> 'college'), ''),
        NULLIF(btrim(meta ->> 'department'), ''),
        v_study_year,
        v_grad_year,
        NULLIF(btrim(meta ->> 'avatar_url'), '')
    )
    ON CONFLICT (id) DO NOTHING;

    -- Always assign 'student' role on registration; ignore any client-supplied role.
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'student')
    ON CONFLICT (user_id) DO NOTHING;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user();

-- 8. Row Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Profiles policies
DROP POLICY IF EXISTS "Users can view own profile or admin all" ON public.profiles;
CREATE POLICY "Users can view own profile or admin all"
    ON public.profiles
    FOR SELECT
    TO authenticated
    USING (auth.uid() = id OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Users can update own profile or admin all" ON public.profiles;
CREATE POLICY "Users can update own profile or admin all"
    ON public.profiles
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = id OR public.is_admin(auth.uid()))
    WITH CHECK (auth.uid() = id OR public.is_admin(auth.uid()));

-- User roles policies (read-only for authenticated users; mutations restricted to service_role/SQL)
DROP POLICY IF EXISTS "Users can view own role or admin all" ON public.user_roles;
CREATE POLICY "Users can view own role or admin all"
    ON public.user_roles
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id OR public.is_admin(auth.uid()));
