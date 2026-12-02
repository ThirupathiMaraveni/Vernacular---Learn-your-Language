# Vernacular – Learn in Your Language

An AI-powered primary-school teaching assistant that translates classroom lessons and spoken explanations into students' mother tongues while verifying translation reliability with multi-signal quality checks, teacher human-in-the-loop review, and real BLEU / chrF evaluation.

## Key Capabilities

- **9 Supported Languages (Extensible Registry)**: English, Telugu, Hindi, Punjabi, Tamil, Kannada, Malayalam, Bengali, and Marathi (`backend/app/core/languages.py`).
- **10-Step Modular Translation Pipeline**:
  1. Text or speech input (`Workspace` / `Speech Studio`)
  2. Automatic script & lexical language detection
  3. Pedagogical normalization & classroom shorthand expansion (`Fig.`, `Q.`, `e.g.`)
  4. Configurable translation provider (`openai`, `gemini`, `libretranslate`, or explicitly labelled `demo` glossary mode)
  5. Sentence-level segmentation (handling `.`, `?`, `!`, `।`, `॥`, and decimals)
  6. Multi-signal quality assessment (target script fidelity, numeric preservation, length ratio, language alignment, ambiguity checks — never trusting model confidence alone)
  7. Automated sentence flagging (`GREEN`, `YELLOW`, `RED`, or explicit `UNAVAILABLE` when signals cannot be verified)
  8. Side-by-side teacher & student classroom reading views
  9. Teacher approval, inline editing, and 1–5 adequacy rating
  10. Persistent storage in PostgreSQL / Supabase or SQLite
- **Speech Translation**: Browser Web Speech API + audio upload fallback (`/api/speech/transcribe` via OpenAI Whisper when configured) with Play, Pause, and Replay controls.
- **Real BLEU & chrF Evaluation (`sacrebleu`)**: Compares a Raw MT Baseline against the Pedagogical Pipeline on identical human-referenced datasets, calculates Quality-Flag Precision, Flagged-Output Rate, and Human Adequacy Rating, and exports CSV/JSON reports.
- **Privacy & Security**: PBKDF2-HMAC-SHA256 password hashing, HS256 JWT authentication, role-based access (`teacher` / `admin`), sliding-window rate limiting, and zero personal student data collection.

## Architecture

```
CSE_CA1_G27/
├── backend/
│   ├── app/
│   │   ├── core/        # config, database, security, rate_limit, languages
│   │   ├── models/      # 10 SQLAlchemy tables
│   │   ├── schemas/     # Pydantic request/response models
│   │   ├── services/    # pipeline, translator, language_detect, preprocessor, quality_assessor, speech_service, evaluation_service
│   │   ├── routers/     # auth, translations, classrooms, lessons, speech, analytics, evaluation
│   │   ├── seed.py      # Starter teacher/admin accounts & benchmark datasets
│   │   └── main.py      # FastAPI app entrypoint
│   ├── tests/           # Unit & full API integration tests
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/  # Reusable UI primitives, QualityPanel, SentenceComparison, AppShell
│   │   ├── context/     # AuthContext
│   │   ├── lib/         # API client & language helpers
│   │   └── pages/       # Landing, Auth, Dashboard, Workspace, Classroom, Speech, Library, Analytics, Evaluation
│   └── package.json
├── .env.example
├── vercel.json
└── render.yaml
```

## Local Setup & Running

### 1. Backend (FastAPI)

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

Interactive API docs will be available at `http://localhost:8000/docs`.

### 2. Frontend (React + TypeScript + Vite)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite automatically proxies `/api` requests to `http://localhost:8000`.

### Starter Accounts (Seeded Automatically)

- **Teacher**: `teacher@vernacular.edu` / `Teacher@123`
- **Admin**: `admin@vernacular.edu` / `Admin@1234`

> **Note on Demo Mode**: When `OPENAI_API_KEY`, `GEMINI_API_KEY`, or `LIBRETRANSLATE_URL` is not configured, Vernacular operates in an explicitly labelled **Demo Mode** (`vernacular-demo-glossary`) so it never pretends simulated responses are live neural MT outputs.

## Running Tests

```bash
pytest backend/tests -v
```

## Deployment

- **Backend (Render)**: Connect repository using `render.yaml` (`rootDir: backend`), set `DATABASE_URL` (PostgreSQL / Supabase), `SECRET_KEY`, `CORS_ORIGINS`, and optional AI keys (`OPENAI_API_KEY` or `GEMINI_API_KEY`).
- **Frontend (Vercel)**: Deploy with `vercel.json` and set `VITE_API_BASE_URL` to your deployed Render backend URL.
