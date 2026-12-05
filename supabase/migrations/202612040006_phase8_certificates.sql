-- Placify AI — Phase 8: Free Course Completion Certificates & Audit Logs
-- Preserves all Phase 3–7 tables.

CREATE TABLE IF NOT EXISTS public.certificates (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    certificate_code text UNIQUE NOT NULL,
    student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    student_name text NOT NULL,
    course_title text NOT NULL,
    completion_date timestamptz NOT NULL,
    issued_at timestamptz NOT NULL DEFAULT now(),
    status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
    revoked_reason text,
    revoked_at timestamptz,
    revoked_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    UNIQUE (student_id, course_id)
);

CREATE TABLE IF NOT EXISTS public.certificate_audit_logs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    certificate_id uuid NOT NULL REFERENCES public.certificates(id) ON DELETE CASCADE,
    actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    action text NOT NULL CHECK (action IN ('issued', 'downloaded', 'revoked', 'reinstated')),
    details text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_certificates_student ON public.certificates(student_id, issued_at DESC);
CREATE INDEX IF NOT EXISTS idx_certificates_code ON public.certificates(certificate_code);
CREATE INDEX IF NOT EXISTS idx_certificate_audit_cert ON public.certificate_audit_logs(certificate_id, created_at DESC);

ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certificate_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students view own certificates or admin all" ON public.certificates;
CREATE POLICY "Students view own certificates or admin all"
    ON public.certificates FOR SELECT TO authenticated
    USING (auth.uid() = student_id OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins manage certificates" ON public.certificates;
CREATE POLICY "Admins manage certificates"
    ON public.certificates FOR ALL TO authenticated
    USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Owners and admins view certificate audit logs" ON public.certificate_audit_logs;
CREATE POLICY "Owners and admins view certificate audit logs"
    ON public.certificate_audit_logs FOR SELECT TO authenticated
    USING (
        public.is_admin(auth.uid())
        OR EXISTS (
            SELECT 1 FROM public.certificates c
            WHERE c.id = certificate_id AND c.student_id = auth.uid()
        )
    );
