<div align="center">

# Vernacular – Learn in Your Language

**An AI-powered primary-school teaching assistant that translates classroom lessons and spoken explanations into students' mother tongues—backed by multi-signal quality verification, teacher human-in-the-loop review, and real BLEU / chrF evaluation.**

[![Live App](https://img.shields.io/badge/Frontend-Vercel-000000?style=flat-square&logo=vercel)](https://vernacular-one.vercel.app)
[![Backend API](https://img.shields.io/badge/API%20Docs-Render%20%2F%20FastAPI-009688?style=flat-square&logo=fastapi)](https://vernacular-learn-your-language-1.onrender.com/docs)
[![Languages](https://img.shields.io/badge/Languages-21%20Supported-4f46e5?style=flat-square)](#supported-languages-21)
[![Python](https://img.shields.io/badge/Python-3.12%2B-3776ab?style=flat-square&logo=python&logoColor=white)](#tech-stack)
[![React](https://img.shields.io/badge/React-18%20%2B%20TypeScript-61dafb?style=flat-square&logo=react&logoColor=black)](#tech-stack)

[Live Website](https://vernacular-one.vercel.app) · [API Swagger Docs](https://vernacular-learn-your-language-1.onrender.com/docs) · [Local Setup](#local-setup--running) · [API Reference](#api-reference)

</div>

---

## Overview

Classroom translation tools often fail young learners when neural models hallucinate numbers, drop script fidelity, or translate idioms and polysemous school words literally (such as *"bark"*, *"bank"*, *"cell"*, or *"volume"*).

**Vernacular** solves this with a transparent, teacher-first **10-step modular translation pipeline** that:
1. Detects source languages automatically across scripts and lexical cues.
2. Expands classroom shorthand (`Fig.`, `Q.`, `Ans.`, `e.g.`, `i.e.`) before translation in **Primary School Clarity Mode**.
3. Translates via configurable live providers (**OpenAI**, **Google Gemini**, **LibreTranslate**, or zero-config **Public MT + Vercel Serverless Relay**) with an explicitly labelled offline **Demo Mode**.
4. Independently audits every translated sentence across multiple signals—never trusting raw model confidence alone—and flags uncertain sentences (`GREEN`, `YELLOW`, `RED`, or `UNAVAILABLE`) for teacher review.
5. Benchmarks raw MT against the pedagogical pipeline using **`sacrebleu`** (BLEU & chrF), Quality-Flag Precision, and human adequacy ratings.

---

## Key Capabilities

- **21 Supported Languages (Extensible Registry):** 11 Indian regional languages + English and 9 major global languages in [`backend/app/core/languages.py`](backend/app/core/languages.py) and [`frontend/src/lib/languages.ts`](frontend/src/lib/languages.ts).
- **10-Step Pedagogical Pipeline:**
  1. Text or speech input (`Workspace`, `Classroom`, `Speech Studio`, or public landing preview)
  2. Automatic Unicode script + lexical language detection (`hi`/`mr`, `ar`/`ur`, `zh`/`ja`, and Latin disambiguation)
  3. Unicode NFC normalization, smart-quote cleanup, and classroom abbreviation expansion
  4. Configurable translation provider (`openai`, `gemini`, `libretranslate`, keyless `google-translate` / Vercel `/api/mt` relay, or `demo`)
  5. Decimal-safe sentence segmentation across `.`, `?`, `!`, `।`, and `॥`
  6. Multi-signal quality assessment (target script ratio, numeric preservation, script-aware length ratio, language alignment, untranslated token leakage, and polysemy/idiom detection)
  7. Automated 3-tier sentence flagging (`GREEN`, `YELLOW`, `RED`) plus explicit `UNAVAILABLE` reporting when text cannot be reliably assessed
  8. Side-by-side teacher & student classroom reading views with TTS playback
  9. Teacher approval, inline editing, rejection, notes, and 1–5 adequacy ratings
  10. Persistent relational storage in PostgreSQL / Supabase or SQLite
- **Speech Studio:** Live browser Web Speech API microphone dictation, audio upload fallback (`/api/speech/transcribe` via OpenAI Whisper when configured), and browser TTS with Play, Pause, and Replay controls.
- **Real BLEU & chrF Evaluation (`sacrebleu`):** Runs side-by-side comparisons of **Raw MT Baseline** vs. **Pedagogical Pipeline** on built-in or uploaded CSV parallel datasets, computing corpus/sentence BLEU, chrF, Flagged-Output Rate, Quality-Flag Precision, and Mean Human Adequacy—with CSV & JSON export.
- **Privacy & Security:** PBKDF2-HMAC-SHA256 salted password hashing, HS256 JWT authentication, role-based access (`teacher` / `admin`), sliding-window IP rate limiting, and a strict **zero student PII** data model.

---

## Supported Languages (21)

| Region / Group | Languages & Codes | Scripts Covered |
| :--- | :--- | :--- |
| **Indian Regional** | Telugu (`te`), Hindi (`hi`), Punjabi (`pa`), Tamil (`ta`), Kannada (`kn`), Malayalam (`ml`), Bengali (`bn`), Marathi (`mr`), Gujarati (`gu`), Urdu (`ur`) | Telugu, Devanagari, Gurmukhi, Tamil, Kannada, Malayalam, Bengali, Gujarati, Arabic |
| **European & Global** | English (`en`), Spanish (`es`), French (`fr`), German (`de`), Portuguese (`pt`), Italian (`it`), Russian (`ru`) | Latin (+ Latin Extended `0x00C0–0x024F`), Cyrillic |
| **Middle East & East Asia** | Arabic (`ar`), Chinese (`zh`), Japanese (`ja`), Korean (`ko`) | Arabic, Han, Hiragana/Katakana/Kanji, Hangul |

> Adding a new language only requires appending a `LanguageSpec` entry to `SUPPORTED_LANGUAGES` in [`backend/app/core/languages.py`](backend/app/core/languages.py) and `DEFAULT_LANGUAGES` in [`frontend/src/lib/languages.ts`](frontend/src/lib/languages.ts).

---

## Architecture

```mermaid
flowchart LR
    U[Teacher / Student Browser] -->|SPA + /api Proxy| V[Vercel Frontend<br/>React + Vite + /api/mt Relay]
    V -->|HTTPS + CORS| B[FastAPI Backend<br/>Render / Local Uvicorn]
    B --> P[10-Step Pipeline<br/>Detect → Preprocess → Translate → Assess]
    P --> MT[Translation Providers<br/>OpenAI / Gemini / LibreTranslate / Public MT / Demo]
    B --> DB[(SQLite or PostgreSQL / Supabase<br/>10 Relational Tables)]
    B --> EV[Evaluation Engine<br/>sacrebleu BLEU & chrF]
```

### Repository Structure

```text
CSE_CA1_G27/
├── backend/
│   ├── app/
│   │   ├── core/
│   │   │   ├── config.py          # Env settings, CORS origins, provider & threshold config
│   │   │   ├── database.py        # SQLAlchemy engine & session management (SQLite / Postgres)
│   │   │   ├── languages.py       # 21-language registry (Unicode ranges, locales, greetings)
│   │   │   ├── rate_limit.py      # Sliding-window IP rate limiter middleware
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
│   │   │   ├── speech_service.py      # Whisper STT adapter & browser speech capabilities
│   │   │   └── translator.py          # OpenAI, Gemini, LibreTranslate, PublicMT & Demo providers
│   │   ├── main.py                # FastAPI entrypoint, CORS, middleware & lifespan seeding
│   │   └── seed.py                # Starter teacher/admin accounts, lessons & benchmark datasets
│   ├── tests/                     # Unit & end-to-end API integration tests (pytest)
│   ├── Dockerfile                 # Python 3.12 container image for backend hosting
│   └── requirements.txt
├── frontend/
│   ├── api/
│   │   └── mt.js                  # Vercel serverless MT relay (Google/MyMemory fallback)
│   ├── public/
│   │   └── favicon.svg            # Custom Vernacular SVG brand favicon
│   ├── src/
│   │   ├── components/            # AppShell, ProtectedRoute, QualityBadge, QualityPanel, SentenceComparison, UI primitives
│   │   ├── context/               # AuthContext (JWT session & login state)
│   │   ├── lib/                   # API client (api.ts) & language helpers (languages.ts)
│   │   ├── pages/                 # Landing, Auth, Dashboard, Workspace, Classroom, Speech, Library, Analytics, Evaluation
│   │   └── types/                 # Shared TypeScript interfaces
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.js
│   ├── vercel.json                # SPA fallback & /api + /health proxy rewrites
│   └── vite.config.ts             # Local dev server & /api proxy to 127.0.0.1:8000
├── .env.example                   # Root environment template
├── render.yaml                    # Render web service blueprint (backend)
├── vercel.json                    # Root fallback Vercel config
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
| **Deployment** | Vercel (Frontend + `/api/mt` serverless relay), Render (FastAPI backend), Docker (`python:3.12-slim`) |

---

## Translation Providers & Quality Gating

### Provider Resolution (`TRANSLATION_PROVIDER`)

| Mode / Provider | Behavior |
| :--- | :--- |
| **`auto` (Default)** | Uses `OpenAI` → `Gemini` → `LibreTranslate` if configured; otherwise uses keyless `PublicMTTranslationProvider` (Google Translate `gtx` → `clients5` → validated `MyMemory` → Vercel `/api/mt` relay). Falls back transparently to **Demo Mode** if all network endpoints are unreachable. |
| **`openai`** | Uses OpenAI Chat Completions (`OPENAI_API_KEY`, default `gpt-4o-mini`) with primary-school pedagogical prompting. |
| **`gemini`** | Uses Google Gemini (`GEMINI_API_KEY`, default `gemini-2.0-flash`). |
| **`libretranslate`** | Connects to a self-hosted or hosted LibreTranslate server (`LIBRETRANSLATE_URL`). |
| **`demo`** | Offline `DemoTranslationProvider` (`vernacular-demo-glossary`) with curated educational sentences & vocabulary, explicitly flagged with `provider_mode: "demo"`. |

### Multi-Signal Quality Score

Model confidence accounts for only **20%** of the sentence quality score (`assess_sentence_quality` in [`quality_assessor.py`](backend/app/services/quality_assessor.py)):

- **34%** Target Unicode script fidelity
- **22%** Script-aware length ratio (`0.15x–2.4x` for CJK; `0.45x–2.4x` for other scripts)
- **16%** Numeric preservation check
- **8%** Non-passthrough check (source ≠ target when languages differ)
- **20%** Provider confidence, minus penalties for untranslated tokens and ambiguous terms (`bark`, `bank`, `cell`, `spring`, `piece of cake`, etc.)

Sentences are automatically tagged `GREEN` (≥ `0.80`), `YELLOW` (`0.55–0.79` or flagged ambiguity), `RED` (< `0.55`, numeric/script mismatch, or passthrough), or `UNAVAILABLE` (assessment disabled or non-alphabetic input).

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
| `ENVIRONMENT` | `development` | `development` or `production` |
| `SECRET_KEY` | dev fallback | Long random JWT signing secret (**must override in production**) |
| `DATABASE_URL` | `sqlite:///./vernacular.db` | PostgreSQL / Supabase URI for production (`postgresql+psycopg://...`) |
| `CORS_ORIGINS` | `localhost:5173`, `127.0.0.1:5173`, `localhost:3000`, `https://vernacular-one.vercel.app` | Comma-separated allowed frontend origins |
| `TRANSLATION_PROVIDER` | `auto` | `auto`, `openai`, `gemini`, `libretranslate`, `google`, or `demo` |
| `OPENAI_API_KEY` | `""` | Optional OpenAI key (enables GPT translation + Whisper `/api/speech/transcribe`) |
| `GEMINI_API_KEY` | `""` | Optional Google Gemini API key |
| `LIBRETRANSLATE_URL` | `""` | Optional self-hosted/hosted LibreTranslate URL |
| `QUALITY_GREEN_THRESHOLD` | `0.80` | Minimum score for `GREEN` badge |
| `QUALITY_YELLOW_THRESHOLD` | `0.55` | Minimum score for `YELLOW` badge (`RED` below) |
| `RATE_LIMIT_REQUESTS` | `120` | Max requests per IP per window |
| `VITE_API_BASE_URL` | `""` | Frontend API base URL (leave blank locally or to use Vercel's `/api` proxy; set to Render URL for direct calls) |

---

## Testing & Verification

### Backend Unit & API Integration Tests

```powershell
# Windows
.\backend\.venv\Scripts\pytest.exe backend\tests -v

# macOS / Linux
pytest backend/tests -v
```

Covers language detection across Indian & global scripts, preprocessing/abbreviation expansion, quality assessment gating (`GREEN`/`YELLOW`/`RED`/`UNAVAILABLE`), `sacrebleu` BLEU/chrF evaluation, CSV upload parsing, auth & password reset flows, CORS headers, and end-to-end translation → flagging → teacher review → analytics workflows (**15 tests**).

### Frontend Type-Check & Production Build

```bash
cd frontend
npm run build   # runs `tsc -b && vite build`
```

---

## Deployment

### Frontend (Vercel)
- Connect the GitHub repository with **Root Directory** set to `frontend` and framework preset **Vite**.
- [`frontend/vercel.json`](frontend/vercel.json) handles client-side SPA routing (`/(.*) -> /index.html`), `/api` & `/health` proxying to the backend, and exposes the serverless MT relay at [`frontend/api/mt.js`](frontend/api/mt.js).
- Optionally set `VITE_API_BASE_URL` to your deployed backend URL (e.g., `https://vernacular-learn-your-language-1.onrender.com`).

### Backend (Render / Docker)
- Deploy using [`render.yaml`](render.yaml) (`rootDir: backend`) or [`backend/Dockerfile`](backend/Dockerfile).
- Set production environment variables: `DATABASE_URL` (PostgreSQL/Supabase), `SECRET_KEY`, `CORS_ORIGINS`, and optional `OPENAI_API_KEY` or `GEMINI_API_KEY`.
