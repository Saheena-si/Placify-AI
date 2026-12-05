# Placify AI

**Learn. Build. Practice. Get Placed.**

Placify AI is a multi-user AI-powered learning, free courses, PDF certification, DSA practice, and placement preparation platform built for college students.

## Architecture Overview

- **Frontend (`frontend/`)**: React 18, TypeScript, Vite, Tailwind CSS, React Router, Recharts, Axios, React Hook Form + Zod.
- **Backend (`backend/`)**: Python 3.11, FastAPI, Pydantic v2, SQLAlchemy 2, Alembic, ReportLab + QRCode, Google Gemini SDK (`google-genai`).
- **Database & Auth (`supabase/`)**: Supabase PostgreSQL with Row Level Security (RLS), Supabase Auth (Email/Password + Phone OTP), and JWT-based backend verification.

## Project Structure

```text
Placify-AI/
├── frontend/               # React + TypeScript + Vite + Tailwind CSS
│   ├── src/
│   │   ├── components/     # Reusable UI components
│   │   ├── pages/          # Route pages
│   │   ├── layouts/        # Public and dashboard layouts
│   │   ├── hooks/          # Custom React hooks
│   │   ├── services/       # API clients
│   │   ├── context/        # Auth and theme contexts
│   │   ├── types/          # Shared TypeScript interfaces
│   │   ├── utils/          # Formatting and validation helpers
│   │   └── assets/         # Static assets
│   ├── public/
│   └── package.json
├── backend/                # FastAPI REST API
│   ├── app/
│   │   ├── api/            # Versioned API routers and endpoints
│   │   ├── core/           # Configuration, security, database setup
│   │   ├── models/         # SQLAlchemy ORM models
│   │   ├── schemas/        # Pydantic request/response schemas
│   │   ├── services/       # Business logic layer
│   │   ├── repositories/   # Database data-access layer
│   │   ├── ai/             # Google Gemini integrations
│   │   ├── certificates/   # ReportLab PDF + QR generation
│   │   └── main.py         # FastAPI app entrypoint
│   ├── migrations/         # Alembic migrations
│   ├── tests/              # Pytest test suite
│   └── requirements.txt
├── supabase/
│   └── migrations/         # Supabase SQL schema & RLS migrations
├── docs/                   # Architecture and setup documentation
├── .env.example
└── .gitignore
```

## Quick Start (Local Development)

### 1. Backend Setup

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Backend API docs will be available at `http://localhost:8000/docs` and health check at `http://localhost:8000/api/v1/health`.

### 2. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Frontend will run on `http://localhost:5173` and proxy `/api/*` requests to `http://127.0.0.1:8000`.

### 3. Running Tests

```bash
# Backend
cd backend
pytest

# Frontend
cd frontend
npm test
```

## Current Status

- **Phase 1 (Foundation)**: Completed — project structure, React/Vite/TS/Tailwind setup, FastAPI core + health check, test runners, and documentation initialized.
- **Phase 2 (UI & Branding)**: Completed — Placify AI branding, light/dark themes, public landing page, React Hook Form + Zod auth pages, responsive dashboard layout with 13 navigation routes, student dashboard, profile, settings, and route placeholders.
- **Phase 3 (Authentication & Database)**: Completed — Supabase SQL migration (`profiles`, `user_roles`, auto-profile trigger, immutable field guard, RLS policies), backend JWT verification (`get_current_user`, `require_admin`), profile/auth/admin endpoints, and frontend Supabase AuthContext wiring. See [docs/supabase-setup.md](docs/supabase-setup.md) for live Supabase configuration steps.
