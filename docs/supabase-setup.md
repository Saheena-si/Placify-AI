# Supabase & Authentication Setup Guide (Phase 3)

## 1. Create a Supabase Project

1. Sign in to [Supabase](https://supabase.com) and create a new PostgreSQL project.
2. Open **Project Settings → API** and record:
   - `Project URL` (`SUPABASE_URL` / `VITE_SUPABASE_URL`)
   - `anon` public key (`SUPABASE_ANON_KEY` / `VITE_SUPABASE_ANON_KEY`)
   - `service_role` key (`SUPABASE_SERVICE_ROLE_KEY` — backend only, never expose to frontend)
3. Open **Project Settings → API → JWT Settings** (or **Authentication → Sign In / Providers**) and record:
   - `JWT Secret` (`SUPABASE_JWT_SECRET` — backend only)
4. Open **Project Settings → Database → Connection string (URI)** and record:
   - PostgreSQL URI (`DATABASE_URL` — backend only)

## 2. Apply the Phase 3 SQL Migration

Run [202612040001_phase3_auth_profiles_roles.sql](file:///c:/Users/Jayaprakash/OneDrive/Desktop/Placify-AI/supabase/migrations/202612040001_phase3_auth_profiles_roles.sql) in the **Supabase SQL Editor** (or via `supabase db push`).

This creates:
- `public.profiles`
- `public.user_roles`
- `public.handle_new_user()` trigger on `auth.users` (automatically creates profile + `'student'` role)
- `public.guard_profile_immutable_fields()` trigger
- `public.is_admin()` helper
- Row Level Security (RLS) policies on both tables

## 3. Configure Email & Phone OTP Authentication

### Email & Password
1. In Supabase Dashboard, go to **Authentication → Providers → Email**.
2. Enable **Email** provider.
3. Under **Authentication → URL Configuration**, add:
   - Site URL: `http://localhost:5173`
   - Redirect URLs: `http://localhost:5173/reset-password`, `http://localhost:5173/dashboard`

### Phone OTP
Phone OTP requires a real SMS provider configured in Supabase Auth:
1. Go to **Authentication → Providers → Phone** and toggle **Enable Phone provider**.
2. Select and configure a supported SMS provider (e.g., **Twilio**, **MessageBird**, **Vonage**, or **Textlocal**) with your provider credentials / messaging SID.
3. For local testing without sending real SMS messages, you can configure **Test Phone Numbers and OTPs** inside Supabase Auth settings.

## 4. Configure Environment Variables

Copy `.env.example` into `frontend/.env` and `backend/.env`:

- `frontend/.env`:
  ```env
  VITE_API_BASE_URL=http://localhost:8000
  VITE_SUPABASE_URL=https://your-project-ref.supabase.co
  VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
  ```
- `backend/.env`:
  ```env
  DATABASE_URL=postgresql://postgres:your-db-password@db.your-project-ref.supabase.co:5432/postgres
  SUPABASE_URL=https://your-project-ref.supabase.co
  SUPABASE_ANON_KEY=your-supabase-anon-key
  SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
  SUPABASE_JWT_SECRET=your-supabase-jwt-secret
  ```

## 5. Granting Admin Role (Trusted Process Only)

Students cannot self-assign `admin` through registration, profile updates, or API requests. To promote an existing user to `admin`, run the following in the Supabase SQL Editor as a database administrator:

```sql
UPDATE public.user_roles
SET role = 'admin', updated_at = now()
WHERE user_id = '00000000-0000-0000-0000-000000000000';
```
