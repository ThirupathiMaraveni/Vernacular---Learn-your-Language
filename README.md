<div align="center">

# Vernacular – Learn in Your Language

**A classroom-first multilingual teaching assistant that translates lessons and spoken explanations into students' mother tongues—backed by multi-signal quality verification, teacher human-in-the-loop review, and real BLEU / chrF evaluation.**

[![Live App](https://img.shields.io/badge/Frontend-Vercel-000000?style=flat-square&logo=vercel)](https://vernacular-one.vercel.app)
[![Backend API](https://img.shields.io/badge/API%20Docs-Render%20%2F%20FastAPI-1F6E58?style=flat-square&logo=fastapi&logoColor=white)](https://vernacular-learn-your-language-1.onrender.com/docs)
[![CI](https://github.com/ThirupathiMaraveni/Vernacular---Learn-your-Language/actions/workflows/ci.yml/badge.svg)](https://github.com/ThirupathiMaraveni/Vernacular---Learn-your-Language/actions/workflows/ci.yml)
[![Languages](https://img.shields.io/badge/Languages-21%20Supported-C2592B?style=flat-square)](#supported-languages-21)
[![Python](https://img.shields.io/badge/Python-3.12%2B-3776ab?style=flat-square&logo=python&logoColor=white)](#tech-stack)
[![React](https://img.shields.io/badge/React-18%20%2B%20TypeScript-61dafb?style=flat-square&logo=react&logoColor=black)](#tech-stack)

[Live Website](https://vernacular-one.vercel.app) · [API Swagger Docs](https://vernacular-learn-your-language-1.onrender.com/docs) · [Local Setup](#local-setup--running) · [API Reference](#api-reference) · [Deployment](#deployment)

</div>

---

## Table of Contents

- [Overview](#overview)
- [Key Capabilities](#key-capabilities)
- [Supported Languages (21)](#supported-languages-21)
- [System Architecture](#system-architecture)
- [Translation Providers & Quality Gating](#translation-providers--quality-gating)
- [Security & Privacy Architecture](#security--privacy-architecture)
- [Database Schema](#database-schema)
- [API Reference](#api-reference)
- [Local Setup & Running](#local-setup--running)
- [Environment Variables](#environment-variables)
- [Testing & CI](#testing--ci)
- [Deployment](#deployment)

---

## Overview

Generic machine-translation tools often fail primary-school learners when models drop numbers, mix scripts, or translate textbook shorthand and double-meaning words literally (such as *"bark"*, *"bank"*, *"cell"*, or *"volume"*).

**Vernacular** addresses this with an auditable **10-step modular translation pipeline** built for real classrooms:

1. **Detects source language automatically** across Unicode script ranges and lexical cues (`hi`/`mr`, `ar`/`ur`, `zh`/`ja`, and Latin-script disambiguation).
2. **Preprocesses classroom text** by normalizing Unicode (NFC), protecting decimals (`3.14`), and expanding shorthand (`Fig.`, `Ch.`, `Q.`, `Ans.`, `e.g.`, `i.e.`) in **Primary School Clarity Mode**.
3. **Translates sentence-by-sentence** via configurable live providers (**OpenAI**, **Google Gemini**, **LibreTranslate**, or zero-config **Public MT + Vercel Serverless Relay**) with an explicitly labelled offline **Demo Mode**.
4. **Independently audits every translated sentence** across multiple non-model signals—never trusting raw provider confidence alone—and assigns `GREEN`, `YELLOW`, `RED`, or `UNAVAILABLE`.
5. **Empowers teachers** with side-by-side classroom reading views, inline editing, approval tracking, and real **`sacrebleu`** (BLEU & chrF) benchmarking against a raw MT baseline.

---

## Key Capabilities

- **21 Supported Languages (Extensible Registry):** 10 Indian regional languages, English, and 10 major global languages defined in [`backend/app/core/languages.py`](backend/app/core/languages.py) and [`frontend/src/lib/languages.ts`](frontend/src/lib/languages.ts).
- **Editorial Classroom UI with Light & Dark Mode:**
  - Warm ivory-paper (`#FAF8F4`) & chalkboard-green (`#1F6E58`) light theme paired with a low-glare dark theme (`#121413`), Fraunces + Plus Jakarta Sans typography, and custom SVG brand favicon ([`frontend/public/favicon.svg`](frontend/public/favicon.svg)).
  - System-aware `ThemeContext` ([`ThemeContext.tsx`](frontend/src/context/ThemeContext.tsx)) + instant `<ThemeToggle />` persisted in `localStorage` with an anti-flash inline bootstrap in [`frontend/index.html`](frontend/index.html).
- **10-Step Pedagogical Pipeline:**
  1. Text or speech input (`Workspace`, `Classroom`, `Speech Studio`, or public landing preview)
  2. Automatic Unicode script + lexical language detection
  3. Unicode NFC normalization, smart-quote cleanup, and classroom abbreviation expansion
  4. Configurable live or offline translation provider resolution
  5. Decimal-safe sentence segmentation across `.`, `?`, `!`, `।`, and `॥`
  6. Multi-signal quality assessment (script fidelity, numeric preservation, script-aware length ratio, language alignment, untranslated token leakage, and ambiguity checks)
  7. Automated 3-tier flagging (`GREEN`, `YELLOW`, `RED`) plus explicit `UNAVAILABLE` reporting when signals cannot be computed
  8. Side-by-side teacher & student classroom reading views with TTS playback
  9. Teacher approval, inline editing, rejection, notes, and 1–5 adequacy ratings
  10. Persistent storage in PostgreSQL / Supabase or SQLite
- **Speech Studio:** Browser Web Speech API microphone dictation, optional Whisper server transcription (`/api/speech/transcribe` when `OPENAI_API_KEY` is set), and browser TTS playback with Play, Pause, and Replay controls.
- **Real BLEU & chrF Evaluation (`sacrebleu`):** Compares **Raw MT Baseline** (`pedagogical_mode=False`) vs. **Pedagogical Pipeline** (`pedagogical_mode=True`) on built-in or uploaded CSV corpora—calculating corpus/sentence BLEU, chrF, Flagged-Output Rate, Quality-Flag Precision, and Mean Human Adequacy with CSV & JSON export.

---

## Supported Languages (21)

| Group | Languages & ISO Codes | Scripts Covered |
| :--- | :--- | :--- |
| **Indian Regional (10)** | Telugu (`te`), Hindi (`hi`), Punjabi (`pa`), Tamil (`ta`), Kannada (`kn`), Malayalam (`ml`), Bengali (`bn`), Marathi (`mr`), Gujarati (`gu`), Urdu (`ur`) | Telugu, Devanagari, Gurmukhi, Tamil, Kannada, Malayalam, Bengali, Gujarati, Arabic |
| **European & Global (7)** | English (`en`), Spanish (`es`), French (`fr`), German (`de`), Portuguese (`pt`), Italian (`it`), Russian (`ru`) | Latin (+ Latin Extended `0x00C0–0x024F`), Cyrillic |
| **Middle East & East Asia (4)** | Arabic (`ar`), Chinese (`zh`), Japanese (`ja`), Korean (`ko`) | Arabic, Han, Hiragana/Katakana/Kanji, Hangul |

> Extending Vernacular with a new language only requires adding a `LanguageSpec` entry in [`backend/app/core/languages.py`](backend/app/core/languages.py) and [`frontend/src/lib/languages.ts`](frontend/src/lib/languages.ts).

---

## System Architecture

```mermaid
flowchart LR
    U[Teacher / Student Browser] -->|SPA + /api Proxy| V[Vercel Frontend<br/>React + Vite + /api/mt Relay]
    V -->|HTTPS + CORS| B[FastAPI Backend<br/>Render / Local Uvicorn]
    B --> RL[Proxy-Aware Rate Limiter<br/>X-Forwarded-For]
    RL --> P[10-Step Pipeline<br/>Detect → Preprocess → Translate → Assess]
    P --> MT[Translation Providers<br/>OpenAI / Gemini / LibreTranslate / Public MT / Demo]
    B --> DB[(SQLite or PostgreSQL / Supabase<br/>10 Relational Tables)]
    B --> EV[Evaluation Engine<br/>sacrebleu BLEU & chrF]
```

### Repository Structure

```text
CSE_CA1_G27/
├── .github/
│   └── workflows/
│       └── ci.yml                 # Automated pytest + Vite TypeScript CI on main
├── backend/
│   ├── app/
│   │   ├── core/
│   │   │   ├── config.py          # Env settings, CORS origins, provider & quality thresholds
│   │   │   ├── database.py        # SQLAlchemy engine & session management (SQLite / Postgres)
│   │   │   ├── languages.py       # 21-language registry (Unicode ranges, locales, greetings)
│   │   │   ├── rate_limit.py      # Proxy-aware sliding-window IP rate limiter + pruning
│   │   │   └── security.py        # PBKDF2-HMAC-SHA256 hashing & HS256 JWT tokens
│   │   ├── models/
│   │   │   └── entities.py        # 10 SQLAlchemy ORM tables
│   │   ├── routers/               # auth, translations, classrooms, lessons, speech, analytics, evaluation
│   │   ├── schemas/
│   │   │   └── api.py             # Pydantic v2 request/response validation schemas
│   │   ├── services/
│   │   │   ├── evaluation_service.py  # sacrebleu BLEU/chrF, flag precision & CSV/JSON export
│   │   │   ├── language_detect.py     # Script + lexical language identification
│   │   │   ├── pipeline.py            # 10-step modular pipeline orchestration & persistence
│   │   │   ├── preprocessor.py        # Normalization, abbreviation expansion, sentence split
│   │   │   ├── quality_assessor.py    # Multi-signal quality scoring & G/Y/R/UNAVAILABLE gating
│   │   │   ├── speech_service.py      # Whisper STT adapter & 21-language TTS capability map
│   │   │   └── translator.py          # OpenAI, Gemini, LibreTranslate, PublicMT & Demo providers
│   │   ├── main.py                # FastAPI entrypoint, CORS (+ Vercel preview regex) & lifespan
│   │   └── seed.py                # Starter teacher/admin accounts, lessons & benchmark datasets
│   ├── tests/                     # 16 unit & end-to-end API integration tests (pytest)
│   ├── Dockerfile                 # Python 3.12 container image for backend hosting
│   └── requirements.txt
├── frontend/
│   ├── api/
│   │   └── mt.js                  # Vercel serverless MT relay (Google/MyMemory fallback)
│   ├── public/
│   │   └── favicon.svg            # Custom Vernacular SVG brand favicon
│   ├── src/
│   │   ├── components/            # AppShell, ProtectedRoute, ThemeToggle, QualityBadge, QualityPanel, SentenceComparison, UI primitives
│   │   ├── context/               # AuthContext (JWT session) & ThemeContext (light/dark state)
│   │   ├── lib/                   # API client (api.ts) & language helpers (languages.ts)
│   │   ├── pages/                 # Landing, Auth, Dashboard, Workspace, Classroom, Speech, Library, Analytics, Evaluation
│   │   └── types/                 # Shared TypeScript interfaces
│   ├── index.html                 # Font loading, favicon link & anti-flash theme bootstrap
│   ├── package.json
│   ├── tailwind.config.js         # Class-based dark mode & editorial font config
│   ├── vercel.json                # SPA fallback, /api & /health proxy rewrites
│   └── vite.config.ts             # Local dev server & /api proxy to 127.0.0.1:8000
├── .env.example                   # Root environment template
├── render.yaml                    # Render web service blueprint (backend)
├── vercel.json                    # Root Vercel config targeting frontend/dist
└── README.md
```

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, TypeScript 5.6, Vite 5.4, React Router 6, Tailwind CSS 3.4, Framer Motion 11, Lucide React |
| **Backend** | FastAPI (`>=0.115`), Uvicorn, SQLAlchemy 2 (`>=2.0.35`), Pydantic v2 (`>=2.9`), HTTPX, `python-multipart` |
| **Evaluation** | `sacrebleu` (corpus & sentence BLEU with `intl`/`13a` tokenization, chrF) |
| **Database** | SQLite (zero-config local development) / PostgreSQL + `psycopg` (Supabase / production) |
| **CI/CD & Hosting** | GitHub Actions, Vercel (Frontend + `/api/mt` serverless relay), Render (FastAPI backend), Docker (`python:3.12-slim`) |

---

## Translation Providers & Quality Gating

### Provider Resolution (`TRANSLATION_PROVIDER`)

| Mode / Provider | Behavior |
| :--- | :--- |
| **`auto` (Default)** | Uses `OpenAI` → `Gemini` → `LibreTranslate` if configured; otherwise uses keyless `PublicMTTranslationProvider` (Google Translate `gtx` → `clients5` → validated `MyMemory` → Vercel `/api/mt` serverless relay). Falls back transparently to **Demo Mode** if all network endpoints are unreachable. |
| **`openai`** | Uses OpenAI Chat Completions (`OPENAI_API_KEY`, default `gpt-4o-mini`) with primary-school pedagogical prompting. |
| **`gemini`** | Uses Google Gemini (`GEMINI_API_KEY`, default `gemini-2.0-flash`). |
| **`libretranslate`** | Connects to a self-hosted or hosted LibreTranslate server (`LIBRETRANSLATE_URL`). |
| **`demo`** | Offline `DemoTranslationProvider` (`vernacular-demo-glossary`) with curated educational sentences & vocabulary, explicitly flagged with `provider_mode: "demo"`. |

### Multi-Signal Quality Score

Model confidence contributes only **20%** of the sentence quality score (`assess_sentence_quality` in [`quality_assessor.py`](backend/app/services/quality_assessor.py)):

- **34%** Target Unicode script fidelity
- **22%** Script-aware length ratio (`0.15x–2.4x` for CJK `zh`/`ja`/`ko`; `0.45x–2.4x` for other scripts)
- **16%** Numeric preservation check
- **8%** Non-passthrough check (source ≠ target when languages differ)
- **20%** Provider confidence, minus penalties for untranslated tokens and ambiguous terms (`bark`, `bank`, `cell`, `spring`, `piece of cake`, etc.)

Sentences are automatically tagged `GREEN` (≥ `0.80`), `YELLOW` (`0.55–0.79` or flagged ambiguity), `RED` (< `0.55`, numeric/script mismatch, or passthrough), or `UNAVAILABLE` (assessment disabled or non-alphabetic input).

---

## Security & Privacy Architecture

- **Password & Token Security:** Salted PBKDF2-HMAC-SHA256 password hashing and HS256 JWT authentication ([`security.py`](backend/app/core/security.py)).
- **Role-Escalation Prevention:** Public registration (`POST /api/auth/register`) strictly assigns `role="teacher"`, ignoring or rejecting client-supplied admin roles ([`auth.py`](backend/app/routers/auth.py)).
- **Production Reset Token Guard:** Password reset tokens are only surfaced in `dev_reset_token` when `ENVIRONMENT != "production"`.
- **Proxy-Aware Rate Limiting:** [`RateLimitMiddleware`](backend/app/core/rate_limit.py) resolves end-user IPs from `X-Forwarded-For` / `X-Real-IP` behind reverse proxies, exempts CORS `OPTIONS` preflights and health probes, and prunes stale in-memory buckets.
- **Zero Student PII:** Classrooms store only grade level, subject, and language preferences—no student names, emails, or personal identifiers.

---

## Database Schema

Defined in [`backend/app/models/entities.py`](backend/app/models/entities.py) across **10 relational tables**:

1. `users` — Teacher/admin accounts, salted password hashes, reset tokens, preferred language
2. `classrooms` — Grade level, subject, teaching/target language (no student PII)
3. `lessons` — Lesson source text, translated output, status (`draft` / `in_review` / `approved`)
4. `translation_records` — Full translation execution metadata (`provider_name`, `provider_mode`, `pipeline_version`, `input_type`)
5. `translation_sentences` — Sentence-level source, raw MT, teacher-edited final text, script/numeric/length metrics, badge
6. `quality_assessments` — Aggregate quality scores, signals JSON, ambiguous spans, human review status
7. `flagged_outputs` — Individual `YELLOW`/`RED` flags and resolution timestamps
8. `teacher_reviews` — Audit log of teacher `approve` / `edit` / `reject` actions, adequacy ratings (`1–5`), and notes
9. `evaluation_datasets` — Parallel source/reference corpora (built-in & CSV uploads)
10. `evaluation_results` — Saved BLEU, chrF, Flagged-Output Rate, Quality-Flag Precision, and item-level breakdowns

---

## API Reference

Interactive Swagger docs are served at **`/docs`** (and ReDoc at **`/redoc`**).

| Group | Endpoints |
| :--- | :--- |
| **Health** | `GET /health` |
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password` |
| **Translations** | `GET /api/translations/languages`, `POST /api/translations/preview`, `POST /api/translations`, `GET /api/translations`, `GET /api/translations/{record_id}`, `POST /api/translations/{record_id}/review` |
| **Classrooms** | `GET /api/classrooms`, `POST /api/classrooms`, `DELETE /api/classrooms/{classroom_id}` |
| **Lessons** | `GET /api/lessons`, `POST /api/lessons`, `GET /api/lessons/{lesson_id}`, `PATCH /api/lessons/{lesson_id}`, `POST /api/lessons/{lesson_id}/reuse`, `DELETE /api/lessons/{lesson_id}` |
| **Speech** | `GET /api/speech/capabilities`, `POST /api/speech/transcribe` |
| **Analytics** | `GET /api/analytics/overview` |
| **Evaluation** | `GET /api/evaluation/datasets`, `POST /api/evaluation/datasets`, `POST /api/evaluation/datasets/upload`, `POST /api/evaluation/run`, `GET /api/evaluation/results`, `PATCH /api/evaluation/results/{result_id}/adequacy`, `GET /api/evaluation/results/{result_id}/export` |

---

## Local Setup & Running

### Prerequisites
- **Python 3.12+** (standard Windows CPython or macOS/Linux Python)
- **Node.js 18+ (LTS)** and **npm**

### 1. Start the Backend (FastAPI)

**Windows (PowerShell):**
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn app.main:app --reload --port 8000
```
*(If PowerShell blocks `Activate.ps1`, run `.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000` directly.)*

**macOS / Linux:**
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

- Backend API: `http://127.0.0.1:8000`
- Swagger UI: `http://127.0.0.1:8000/docs`

### 2. Start the Frontend (React + Vite)

Open a second terminal at the project root:
```bash
cd frontend
npm install
npm run dev
```

- Frontend App: `http://localhost:5173`
- Vite automatically proxies `/api` and `/health` requests to `http://127.0.0.1:8000` (configured in [`frontend/vite.config.ts`](frontend/vite.config.ts)).

### Starter Accounts (Seeded Automatically)

On first startup, [`backend/app/seed.py`](backend/app/seed.py) creates starter accounts and sample benchmark datasets:

| Role | Email | Password |
| :--- | :--- | :--- |
| **Teacher** | `teacher@vernacular.edu` | `Teacher@123` |
| **Admin** | `admin@vernacular.edu` | `Admin@1234` |

---

## Environment Variables

Configure these in `backend/.env` (see [`.env.example`](.env.example)):

| Variable | Default | Description |
| :--- | :--- | :--- |
| `ENVIRONMENT` | `development` | Set to `production` on Render/live servers |
| `SECRET_KEY` | dev fallback | Long random JWT signing secret (**must override in production**) |
| `DATABASE_URL` | `sqlite:///./vernacular.db` | PostgreSQL / Supabase URI for production (`postgresql+psycopg://...`) |
| `CORS_ORIGINS` | `localhost:5173`, `127.0.0.1:5173`, `localhost:3000`, `https://vernacular-one.vercel.app` | Comma-separated allowed frontend origins (plus `*.vercel.app` regex) |
| `TRANSLATION_PROVIDER` | `auto` | `auto`, `openai`, `gemini`, `libretranslate`, `google`, or `demo` |
| `OPENAI_API_KEY` | `""` | Optional OpenAI key (enables GPT translation + Whisper `/api/speech/transcribe`) |
| `GEMINI_API_KEY` | `""` | Optional Google Gemini API key |
| `LIBRETRANSLATE_URL` | `""` | Optional self-hosted/hosted LibreTranslate URL |
| `QUALITY_GREEN_THRESHOLD` | `0.80` | Minimum score for `GREEN` badge |
| `QUALITY_YELLOW_THRESHOLD` | `0.55` | Minimum score for `YELLOW` badge (`RED` below) |
| `RATE_LIMIT_REQUESTS` | `120` | Max requests per client IP per window |
| `VITE_API_BASE_URL` | `""` | Frontend API base URL (leave blank locally or to use Vercel's `/api` proxy; set to Render URL for direct calls) |

---

## Testing & CI

### Backend Unit & API Integration Tests (16 Tests)

```powershell
# Windows
.\backend\.venv\Scripts\pytest.exe backend\tests -v

# macOS / Linux
pytest backend/tests -v
```

Covers script/lexical detection across 21 languages, preprocessing/abbreviation expansion, quality gating (`GREEN`/`YELLOW`/`RED`/`UNAVAILABLE`), `sacrebleu` BLEU/chrF evaluation, CSV upload parsing, auth & password reset flows, registration role-escalation protection, `X-Forwarded-For` IP extraction, CORS headers, and end-to-end translation → flagging → teacher review → analytics workflows.

### Frontend Type-Check & Production Build

```bash
cd frontend
npm run build   # runs `tsc -b && vite build`
```

### Continuous Integration
[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs both `pytest backend/tests -v` (Python 3.12) and `npm ci && npm run build` (Node 20) automatically on every push and pull request to `main`.

---

## Deployment

### Frontend (Vercel)
- Connect the GitHub repository with **Root Directory** set to `frontend` and framework preset **Vite** (or deploy from root via [`vercel.json`](vercel.json)).
- [`frontend/vercel.json`](frontend/vercel.json) configures client-side SPA routing (`/(.*) -> /index.html`), `/api` & `/health` proxying to the backend, and preserves the serverless MT relay at [`frontend/api/mt.js`](frontend/api/mt.js).
- Optionally set `VITE_API_BASE_URL` to your deployed backend URL (e.g., `https://vernacular-learn-your-language-1.onrender.com`).

### Backend (Render / Docker)
- Deploy using [`render.yaml`](render.yaml) (`rootDir: backend`) or [`backend/Dockerfile`](backend/Dockerfile).
- **Production checklist in Render Dashboard → Environment:**
  - `ENVIRONMENT=production` *(prevents returning `dev_reset_token` on password reset)*
  - `SECRET_KEY=<long random secret>`
  - `DATABASE_URL=<PostgreSQL / Supabase URI>` *(prevents ephemeral SQLite resets across restarts)*
  - `CORS_ORIGINS=https://vernacular-one.vercel.app`
  - Optional: `OPENAI_API_KEY` or `GEMINI_API_KEY`
