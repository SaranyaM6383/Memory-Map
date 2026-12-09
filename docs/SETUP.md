# MemoryMap AI — Setup & Integration Guide

## 1. Prerequisites
- Node.js `>= 20` (tested on v22)
- npm `>= 10`
- Optional for Production Mode:
  - A [Supabase](https://supabase.com) project (PostgreSQL + pgvector + Auth + Private Storage)
  - A [Google AI Studio / Gemini API](https://aistudio.google.com) key

## 2. Quick Start (Interactive Demo Mode)
MemoryMap AI runs out-of-the-box without external API credentials in a transparent **Demo Mode**:
1. Install dependencies:
   ```bash
   npm install
   ```
2. Start both the Express API (`:4000`) and Vite React app (`:5173`):
   ```bash
   npm run dev
   ```
3. Open `http://localhost:5173`.
   - Click **"Enter Interactive Demo"** or register a local account.
   - Sample memories are clearly labelled with a `SAMPLE` badge, and all uploads, edits, searches, graph exploration, and AI chat persist locally in `.data/` (and uploaded files in `uploads/`).
   - Demo Mode never pretends real Gemini or Supabase credentials are active; check **Settings → System Integration Status** to inspect connection state at any time.

## 3. Production Setup (Supabase + Gemini AI)
1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. In your Supabase SQL Editor, execute:
   `supabase/migrations/001_initial_schema.sql`
   This provisions:
   - `vector` (`pgvector`) extension
   - `profiles`, `memories`, `memory_connections`, `memory_reminders`, `chat_messages` tables
   - Strict Row Level Security (`auth.uid() = user_id`) on every table
   - Private `memories` Storage bucket + per-user folder RLS policies
   - `match_memories` cosine-similarity RPC function
3. Fill `.env` with your credentials:
   - `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
   - `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (public anon keys only)
   - `GEMINI_API_KEY` (server-side only — never prefixed with `VITE_`)
   - `JWT_SECRET` (random 32+ char string)
4. Build and run:
   ```bash
   npm run build
   npm start
   ```
