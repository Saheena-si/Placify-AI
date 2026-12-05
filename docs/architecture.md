# Placify AI — System Architecture (Phase 1)

## 1. Architectural Pattern

Placify AI uses a **decoupled client-server architecture**:

- **Presentation Tier (`frontend/`)**: React + TypeScript SPA powered by Vite and Tailwind CSS. Handles routing, responsive dashboards, charts (Recharts), forms (React Hook Form + Zod), and authenticated API calls via Axios.
- **API & Business Logic Tier (`backend/`)**: FastAPI layered into:
  - `api/` — HTTP routing, request validation, dependency injection, rate limiting.
  - `services/` — Business rules (certificate eligibility, roadmap progression, placement tracking).
  - `repositories/` — SQLAlchemy data access isolated from route handlers.
  - `ai/` — Server-side Google Gemini integration (tutor, roadmap generator, mock interviewer, recommendations).
  - `certificates/` — ReportLab A4 landscape PDF generator with embedded QR codes linking to `/verify/{certificate_id}`.
- **Persistence & Identity Tier (`supabase/`)**: Supabase PostgreSQL + Supabase Auth (Email/Password and Phone OTP), protected by Row Level Security (RLS) on user-owned tables and validated on the backend via JWT verification.

## 2. Security Boundaries

- `GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `SUPABASE_JWT_SECRET` live strictly on the backend and are never exposed to `frontend/`.
- Course completion, quiz scores, video watch progress, assignment approval, admin roles, and certificate issuance are always computed/verified server-side.
- Untrusted student DSA code is never executed directly inside the FastAPI process.
