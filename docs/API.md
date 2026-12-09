# MemoryMap AI — REST API Documentation

Base URL: `/api`

All protected routes require `Authorization: Bearer <token>`.

## System
- `GET /api/health` — Server health and active mode (`production` vs `demo`) plus integration flags (`supabaseConfigured`, `geminiConfigured`, `pgvectorEnabled`).

## Authentication
- `POST /api/auth/register` — Register user (`email`, `password`, `fullName`).
- `POST /api/auth/login` — Sign in (`email`, `password`).
- `POST /api/auth/demo` — Issue a session for the labelled sample-data Demo Explorer workspace (only when running in Demo Mode or explicitly requested).
- `GET /api/auth/me` — Fetch authenticated user profile & preferences.
- `PATCH /api/auth/preferences` — Update language (`en`, `ta`, `tanglish`) and privacy toggles.
- `DELETE /api/auth/account` — Permanently delete all user memories, files, reminders, chat history, and profile.

## Memories & Smart Capture
- `GET /api/memories` — List authenticated user's memories (`?category=&q=&favorite=true`).
- `GET /api/memories/:id` — Fetch single memory, signed/authenticated file URL, and related connections.
- `POST /api/memories/analyze` — Upload (`multipart/form-data`, field `file`, max 25MB) or submit text/note for AI extraction (OCR/PDF text/audio summary/tags/important dates) **before** saving so the user can review and confirm metadata.
- `POST /api/memories` — Save confirmed memory (`multipart/form-data` or JSON), compute vector embedding, and create meaningful graph edges.
- `PATCH /api/memories/:id` — Update title, description, tags, category, date, or favorite state.
- `DELETE /api/memories/:id` — Delete memory, stored file, and associated graph edges.
- `GET /api/memories/:id/file` — Authenticated private file stream (or signed URL redirect in Supabase mode).

## Memory Galaxy (Knowledge Graph)
- `GET /api/galaxy` — Returns nodes (real saved memories) and edges (`memory_connections` with `relationshipType`, `reason`, `strength`).

## AI Search & Chat
- `POST /api/search` — Natural language, semantic (`pgvector` / local cosine), keyword, Tamil, English, and Tanglish search with date/category filters and per-result match reasons.
- `GET /api/chat` — Fetch persisted conversation history with grounded memory references.
- `POST /api/chat` — Ask a question answered strictly from the authenticated user's saved memories; returns cited memory objects or explicitly states when unavailable.
- `DELETE /api/chat` — Clear conversation history.

## Insights, Reminders & Export
- `GET /api/insights` — Aggregated analytics (category counts, monthly uploads, top topics, milestones, active period, and Forgotten Treasures).
- `GET /api/reminders` / `POST /api/reminders` / `PATCH /api/reminders/:id` / `DELETE /api/reminders/:id` — Manage user-controlled memory reminders.
- `GET /api/export` — Export all user memories, connections, and reminders as JSON.
