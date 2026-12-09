# MemoryMap AI

> **"Your Memories Are More Than Files. They Are Your Story."**  
> *"Every Memory Has a Place. Every Story Has a Connection."*

MemoryMap AI is a personal AI-powered memory universe that transforms scattered photos, videos, voice recordings, PDFs, documents, events, and notes into an interconnected, searchable knowledge constellation.

---

## Core Capabilities

- **Memory Galaxy (Signature Knowledge Graph)**: Interactive React Flow universe where every saved memory is a glowing category-styled node connected by real, explained relationships (shared people, topics, locations, projects, or semantic similarity). Supports zoom, pan, search, category filters, and Focus Mode.
- **Smart Memory Capture**: Drag-and-drop multi-file uploader supporting `JPG`, `PNG`, `PDF`, `MP3`, `WAV`, `MP4`, `WEBM`, and `TXT`. Extracts text (PDF/TXT/OCR/audio transcription), generates AI summaries, tags, topics, and important dates, and lets users **review and confirm** AI metadata before saving.
- **Multilingual AI Memory Search**: Natural-language semantic + keyword search supporting **English**, **Tamil (தமிழ்)**, and **Tanglish** queries, date filters, category filters, and explicit per-result match reasons. Never fabricates memories.
- **AI Memory Chat**: Grounded personal memory assistant with persisted conversation history, clickable source memory previews, and honest unavailability messages when your vault has no matching facts.
- **Time Travel Timeline**: Daily, monthly, and yearly views with *On This Day* and previous-year rediscoveries plus approximate date search.
- **Memory Intelligence & Forgotten Treasures**: Automatic categorization, semantic embeddings, relationship detection, topic discovery, important date extraction, user-controlled reminders, and a *Forgotten Treasures* rediscovery engine.
- **Memory Insights**: Interactive Recharts analytics for monthly uploads, category distribution, active periods, popular topics, and learning/project milestones.
- **Privacy-First Architecture**: Authenticated user-specific access, Supabase Row Level Security (RLS), private storage policies, file type/size validation, JSON export, and full account/data deletion.

---

## Tech Stack

- **Frontend**: React 19, Vite, TypeScript, Tailwind CSS, Framer Motion, Lucide React, React Router, `@xyflow/react` (React Flow), Recharts
- **Backend**: Node.js, Express, Multer, Zod, JWT / Supabase Auth
- **Database & Storage**: Supabase PostgreSQL + `pgvector` + Private Storage (or transparent local Demo Mode fallback when keys are not configured)
- **AI**: Google Gemini API (`@google/genai`) for multimodal OCR, audio transcription, summarization, embeddings, and grounded RAG

---

## Quick Start

```bash
npm install
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:4000`

See [docs/SETUP.md](docs/SETUP.md) for Supabase & Gemini production configuration and [docs/API.md](docs/API.md) for API endpoint details.
