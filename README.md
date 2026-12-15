# CampusConnect AI — Coding Analytics & Placement Readiness Portal

Full-stack student coding intelligence, GitHub-verified resume auditing, spoken AI mock interviewing, and placement cohort analytics built with **React 18 + TypeScript + Tailwind CSS (shadcn/ui)**, **FastAPI (Python)**, and **PostgreSQL / SQLAlchemy**.

---

## Architecture

```
React 18 + TypeScript + Tailwind (Vite / Nginx)  [:3000]
         │  Bearer Auth & Role Guards (/api/*)
         ▼
FastAPI Backend (Uvicorn)                        [:8000]  ──► PostgreSQL / SQLite
   ├── GitHub, LeetCode, Codeforces & HackerRank Scrapers    (TTL Cache + APScheduler hourly sync)
   ├── Resume Checker Bot + PyPDF2 + 3-Tier GitHub Audit
   ├── Voice AI Technical Interviewer                        (Web Speech API STT/TTS + Gemini AI)
   ├── Inactivity Alert Scanner & Auto-Resolution
   └── Pandas CSV Segmentation + AI Content Studio
```

---

## Key Features

### Student Workspace
- **4-Platform Live Coding Sync:** Connects **GitHub**, **LeetCode**, **Codeforces**, and **HackerRank** with TTL caching and automated hourly synchronization (`APScheduler`).
- **GitHub-Verified Resume Checker Bot:** Extracts resume PDF text (`PyPDF2`), computes role-fit scores, runs a 3-tier verification check against linked GitHub repos, generates a **Proof Score**, and answers follow-up career questions.
- **Voice AI Mock Interviewer:** Conducts 5-stage spoken technical & behavioral interviews (`Web Speech API` TTS + microphone dictation/fallback text), saves structured scorecards (`Overall`, `Technical`, `Communication`), and shares completed results with faculty mentors.
- **LinkedIn Project Coach:** Turns uploaded project PDFs or descriptions into structured LinkedIn launch hooks, takeaways, and hashtags.

### Faculty & Placement Coordinator Workspace
- **Placement Dossier & CSV Export:** Search and filter students by skill, recommended role, linked platforms, or uploaded resume; inspect coding stats, AI resume summaries, resume PDFs, mock interview scores, and export filtered shortlists to CSV.
- **Cohort Analytics & CSV Segmentation:** Visualizes cross-platform engagement trends, composite score rankings (`Recharts`), and uploaded admissions dataset segmentation (`pandas`).
- **Automated Activity Alerts:** Flags inactive (`>7 days`) or unlinked student profiles and auto-resolves alerts when activity refreshes.
- **Personalized Content Studio:** Generates breaking-news or segment-targeted campus campaigns with AI channel recommendation.

---

## Quick Start (Docker Compose — Recommended)

1. Copy the environment template and configure secrets:
   ```bash
   cp .env.example .env
   ```
   Set `DB_PASSWORD`, `JWT_SECRET`, `GEMINI_API_KEY`, and optionally `GITHUB_TOKEN`.

2. Start PostgreSQL, FastAPI backend, and Nginx React frontend:
   ```bash
   docker compose up --build
   ```

3. Open **http://localhost:3000** (interactive API docs at **http://localhost:8000/docs**):
   - **Showcase Landing Page:** `/` (includes 1-click demo buttons)
   - **Demo Student:** `student1` / `123456`
   - **Demo Teacher:** `teacher` / `123456`

---

## Local Development (Without Docker)

### 1. FastAPI Backend (`:8000`)
```bash
cd backend
python -m venv venv
# Windows: .\venv\Scripts\Activate.ps1 | macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```
*(Uses local SQLite `backend/online_platform_monitoring.db` when `DATABASE_URL` is unset, or connects to PostgreSQL when `DATABASE_URL` is set in `backend/.env`.)*

### 2. React Frontend (`:3000`)
```bash
cd frontend
npm install
npm run dev
```

---

## Verification & Tests

- **FastAPI Backend (`pytest`):**
  ```bash
  cd backend
  pytest tests -v
  ```
- **Frontend (`tsc` + Vite production build):**
  ```bash
  cd frontend
  npx tsc --noEmit && npm run build
  ```

---

## Cloud Deployment (Vercel + Render/Railway + Neon/Supabase)

1. **PostgreSQL:** Create a database on **Neon** or **Supabase** and copy its `postgresql://...` URL.
2. **FastAPI Backend (`backend/Dockerfile` on Render / Railway):**
   - Root Directory: `backend`
   - Env vars: `DATABASE_URL`, `JWT_SECRET`, `GEMINI_API_KEY`, `GITHUB_TOKEN`, `CORS_ALLOWED_ORIGINS` (your Vercel origin).
3. **Frontend (`frontend/` on Vercel):**
   - Root Directory: `frontend` (Vite preset; [vercel.json](frontend/vercel.json) configures SPA routing).
   - Env var: `VITE_API_URL` = your deployed FastAPI URL.
