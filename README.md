<div align="center">

# PPL: Please Patch Legacy
**Live Demo:** https://ppl-please-patch-legacy.onrender.com/  
**A Rosaria-themed web app that uses Gemini and NVIDIA AI to update old code and show what changed.**  
*Styled after Rosaria's **Indenture** namecard from Genshin Impact.*

![Python](https://img.shields.io/badge/Python-3.11%2B-9c4e60?style=flat-square)
![FastAPI](https://img.shields.io/badge/FastAPI-Backend-ad556c?style=flat-square)
![SQLite](https://img.shields.io/badge/SQLite-History_%26_Analytics-7c3749?style=flat-square)
![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-Rosaria_Theme-d5a3aa?style=flat-square)

</div>

---

## Preview

<img width="1366" height="613" alt="Screenshot (80)" src="https://github.com/user-attachments/assets/227069b7-ce0d-4e8d-b9e2-ed143cdcd212" />
<img width="1366" height="599" alt="Screenshot (81)" src="https://github.com/user-attachments/assets/9d935cff-e70b-4689-ab6b-3d9e50666479" />
<img width="1366" height="610" alt="Screenshot (82)" src="https://github.com/user-attachments/assets/96ade087-3586-4acb-b801-ddab4a239a76" />

---

## Why I Built PPL

TBH, I built **PPL** to rescue myself from the pain of manually researching outdated library migrations, cleaning messy datasets, and dealing with brittle legacy code. It took over a month of trial, error, and questioning my life choices as someone new to fullstack development.

I started with one free AI model (*because nothing is free these days*), and after browsing Instagram for a bit I found out NVIDIA also had free developer models, so I hooked them in as an optional Second-Agent auditor. The visual theme is inspired by **Rosaria's *Indenture* namecard** (Genshin Impact), and the name **PPL** came because I found it funny, T~T.

---

## How It Works

```mermaid
flowchart LR
    A["Input<br/>Paste / Upload / GitHub URL"] --> B["FastAPI Routers & Services"]
    B --> C["Primary AI Agent<br/>Gemini + Auto-Retries & Fallback"]
    C --> D{"Optional Agent 2<br/>NVIDIA NIM Audit"}
    D --> E["Side-by-Side Before vs. After<br/>+ Unified Line Diff"]
    E --> F[("SQLite History<br/>& Live Charts")]
```

---

## Key Features

- **3 Ways to Load Legacy Code:** Paste code directly, drag-and-drop plain-text source or manifest files (`requirements.txt`, `package.json`, `.py`, `.js`, etc.), or paste any **public GitHub file or repository URL** to browse and load files straight from GitHub.
- **15+ Migration Presets & Custom Goals:** Covers Python 2 → 3.12+, Flask → FastAPI + Pydantic v2, Django 5, Sync `requests` → Async `httpx`, Pydantic v1 → v2, SQLAlchemy 1.x → 2.0, Legacy JS → TypeScript, React Class → Hooks, Security Hardening, and custom target stacks.
- **Resilient Dual-Agent Pipeline:** Primary refactoring runs via the official `google-genai` SDK (`gemini-4-hydrogen` with automatic backoff retries, multi-key rotation, `gemini-3.8-flash` fallback, and NVIDIA NIM fallback), paired with an optional **Agent 2** reviewer using NVIDIA NIM's free catalog (DeepSeek, Qwen, Nemotron, Llama, Mistral).
- **Side-by-Side Diff & Confidence Gauge:** Synchronized Before vs. After panes, browser-side LCS line-by-line (`- / +`) diffing, breaking-change notes, and 1-click file download.
- **SQLite Telemetry & Theme Switcher:** Persists patch history locally in SQLite (`refactoring_history.db`), plots Before-vs-After line trends and language distributions, and switches between **Rosaria (Indenture)**, **Bloodmoon Crimson**, and **Cathedral Rose (Light)**.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Backend** | Python 3.11+, FastAPI, Uvicorn, Pydantic v2 |
| **Primary AI Engine** | Official `google-genai` SDK (`gemini-4-hydrogen`, `gemini-3.8-flash` fallback) |
| **Optional Agent 2** | NVIDIA NIM OpenAI-compatible API (`build.nvidia.com`) |
| **Database** | SQLite (`sqlite3`) with automatic in-place schema migration |
| **Frontend** | HTML5, Tailwind CSS (CDN), Vanilla JS modules, Custom CSS & SVG Art |
| **Security** | `.env` via `python-dotenv`, GitHub-only URL allowlist, binary upload checks, per-IP rate limiting |

---

## Run Locally

### 1. Clone the repository
```bash
git clone https://github.com/angiecodescode/PPL-Please-Patch-Legacy.git
cd PPL-Please-Patch-Legacy
```

### 2. Create & activate a virtual environment
**Windows (PowerShell):**
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

**macOS / Linux:**
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

### 3. Add your API keys to `.env`
Copy `.env.example` to `.env` and fill in your keys:
```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_API_KEYS=
NVIDIA_API_KEY=
```
- Get a Gemini API key from **Google AI Studio**.
- *(Optional)* Grab a free `nvapi-...` key from **build.nvidia.com** for the live Agent 2 model catalog and fallback support.

### 4. Launch the server
```bash
python -m uvicorn main:app --reload
```
Then open **`http://127.0.0.1:8000`** in your browser.

### 5. Run tests *(optional)*
```bash
pytest
```

---

## Project Structure

```text
├── .env.example              # Safe environment variable template
├── .gitattributes            # Language stats configuration for GitHub
├── .gitignore                # Protects .env, virtual environments, and local .db files
├── LICENSE                   # Project license
├── README.md                 # Project documentation
├── requirements.txt          # Python dependencies
├── database.py               # SQLite storage, migrations, and analytics queries
├── main.py                   # FastAPI entrypoint, lifespan, exception mapping, and router wiring
├── models/
│   ├── __init__.py
│   └── schemas.py            # Pydantic request & structured AI output schemas
├── routers/
│   ├── __init__.py
│   ├── github.py             # Public GitHub URL inspection & file fetching endpoints
│   ├── history.py            # SQLite patch history & analytics endpoints
│   ├── refactor.py           # Code paste & file upload refactoring endpoints
│   └── system.py             # UI home route, health check & NVIDIA model catalog
├── services/
│   ├── __init__.py
│   ├── ai_service.py         # Gemini retries/fallback, NVIDIA NIM Agent 2 & catalog
│   ├── exceptions.py         # Domain exception hierarchy mapped by FastAPI
│   ├── github_service.py     # Safe GitHub URL parser & repository tree filter
│   ├── http_client.py        # Shared HTTPS helpers & binary-file validation
│   └── rate_limiter.py       # Sliding-window per-IP rate limiter
├── static/
│   ├── app.js                # Core app wiring, theme switcher & refactor submission
│   ├── charts.js             # Confidence gauge ring & SQLite telemetry bar charts
│   ├── diff.js               # Line-numbered Before/After panes, LCS diff & sync scroll
│   ├── history.js            # Patch Chronicle cards & SQLite history actions
│   ├── integrations.js       # GitHub file browser & NVIDIA Agent 2 model picker
│   ├── presets.js            # Migration goal presets, sample snippets & default About text
│   └── styles.css            # Rosaria, Bloodmoon, and Cathedral CSS themes
├── templates/
│   └── index.html            # Rosaria-themed HTML + Tailwind CSS workbench
└── tests/
    └── test_main.py          # Automated FastAPI endpoint & validation tests
```

---

## Contributing

I'm new to fullstack development, so feedback, bug fixes, and new migration presets are super welcome! Feel free to open an issue, submit a PR, or just yap and advise on any flaws.