# ✨ GRWM — Get README With Me
<img width="889" height="671" alt="Screenshot 2026-05-19 120710" src="https://github.com/user-attachments/assets/d23b900d-9c0e-4ea1-944f-3467a3474044" />

> AI-powered GitHub profile README generator using multi-agent architecture.

## 🤖 How It Works

1. Enter any public GitHub username
2. **Detective Agent** — fetches profile & repository data (5-10s)
3. **CTO Agent** — analyzes tech stack (5-8s)
4. Choose a README style
5. **Ghostwriter Agent** — generates your README (10-15s)

## 📁 Project Structure

```
GRWM/
├── backend/          # FastAPI + LangGraph + Gemini
│   ├── main.py       # FastAPI app & routes
│   ├── agents.py     # AI agent pipeline
│   ├── tech_stack_badges.py
│   ├── test_agents.py
│   └── pyproject.toml
└── frontend/         # Next.js + Brutalist UI
    ├── app/
    │   ├── page.tsx  # Main GRWM app
    │   ├── layout.tsx
    │   └── globals.css
    ├── package.json
    └── next.config.ts
```

## 🛠 Tech Stack

### Frontend
- **Framework**: Next.js 16.1.1 (React 19.2.3)
- **Language**: TypeScript 5
- **Styling**: TailwindCSS 4 (Brutalist Design)
- **UI Components**: Custom + Lucide Icons
- **Markdown**: ReactMarkdown + remark-gfm + rehype-raw
- **Screenshot**: html2canvas-pro

### Backend
- **Framework**: FastAPI 0.115+
- **Language**: Python 3.11+
- **AI/ML**: LangGraph, LangChain, Google Gemini Flash
- **GitHub API**: PyGithub + httpx
- **State Management**: LangGraph MemorySaver
- **Async**: asyncio, uvicorn
- **Environment**: python-dotenv

### Infrastructure
- **Frontend Hosting**: Vercel
- **Backend Hosting**: Railway/Render/Fly.io
- **CDN**: Vercel Edge Network
- **Domain**: Custom domain support

## 🚀 Quick Start

### Backend

```bash
cd backend

# Create .env file
cp .env.example .env
# Add your GEMINI_API_KEY and GITHUB_TOKEN

# Install uv (if not installed)
pip install uv

# Install dependencies
uv pip install -e .

# Run server
uvicorn main:app --reload --port 8080
```

### Frontend

```bash
cd frontend

# Install dependencies
npm install

# Create .env.local
echo "NEXT_PUBLIC_API_URL=http://localhost:8080" > .env.local

# Run development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## 🎨 README Styles

| Style | Description |
|-------|-------------|
| **Professional** | Formal, achievement-focused, clean |
| **Creative** | Expressive, colorful, personality-driven |
| **Minimal** | Concise, clean, essentials only |
| **Storytelling** | Narrative journey, personal, inspiring |

## 🧪 Testing

### Backend Tests
```bash
cd backend

# Run test suite
python test_agents.py

# Test options:
# 1. Detective Agent Only
# 2. CTO Agent Only
# 3. Ghostwriter Agent Only
# 4. Complete Pipeline
```

### Frontend Tests
```bash
cd frontend

# Run type checking
npm run type-check

# Build test
npm run build

# Lint
npm run lint
```

## 🔑 Environment Variables

### Backend
```
GEMINI_API_KEY=your_gemini_api_key
GITHUB_TOKEN=your_github_personal_access_token (optional, increases rate limits)
```

### Frontend
```
NEXT_PUBLIC_API_URL=https://your-backend-url.com
```

## 🌐 API Reference

<details>
<summary>📄 Complete API Reference (Click to expand)</summary>

### 1. POST /api/generate
Start a new generation session.

**Request:**
```json
{ "github_username": "torvalds" }
```
**Response:**
```json
{ "session_id": "uuid-string", "message": "Generation started" }
```

### 2. GET /api/generate/{session_id}/stream
Server-Sent Events for real-time progress.

**Events:**
- `detective_progress` — Detective agent working
- `detective_complete` — Detective finished
- `cto_progress` — CTO agent analyzing
- `cto_complete` — CTO finished
- `awaiting_style_selection` — Waiting for style
- `ghostwriter_progress` — Ghostwriter generating
- `ghostwriter_complete` — README ready

### 3. POST /api/generate/{session_id}/continue
Continue after style selection.

**Request:**
```json
{
  "style": "professional",
  "description": "Highlight my open-source contributions"
}
```

### 4. GET /api/generate/{session_id}/readme
Stream the README generation.

</details>

## 🎨 Customization

- Add more style options in `agents.py` → `style_instructions`
- Customize badge colors in `tech_stack_badges.py`
- Modify the UI in `frontend/app/page.tsx`

## 📄 License

MIT License — feel free to fork and customize!

---

Made with ❤️ by [Prachi Singh](https://github.com/Param302) 
