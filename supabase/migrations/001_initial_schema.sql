-- ============================================================
-- MEMORYMAP AI — SUPABASE POSTGRESQL + PGVECTOR + RLS SCHEMA
-- ============================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "vector";

-- ------------------------------------------------------------
-- 1. PROFILES TABLE
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL DEFAULT 'Memory Explorer',
  avatar_url TEXT,
  preferred_language TEXT NOT NULL DEFAULT 'en',
  privacy_ai_analysis BOOLEAN NOT NULL DEFAULT TRUE,
  privacy_auto_connect BOOLEAN NOT NULL DEFAULT TRUE,
  privacy_reminders BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

-- ------------------------------------------------------------
-- 2. MEMORIES TABLE
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.memories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL CHECK (
    category IN (
      'photo',
      'video',
      'voice_note',
      'document',
      'event',
      'personal_note',
      'project',
      'person'
    )
  ),
  ai_summary TEXT NOT NULL DEFAULT '',
  extracted_text TEXT NOT NULL DEFAULT '',
  tags TEXT[] NOT NULL DEFAULT '{}',
  topics TEXT[] NOT NULL DEFAULT '{}',
  people TEXT[] NOT NULL DEFAULT '{}',
  location TEXT,
  important_dates JSONB NOT NULL DEFAULT '[]'::jsonb,
  file_path TEXT,
  file_name TEXT,
  file_mime TEXT,
  file_size BIGINT,
  memory_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
  ai_confirmed BOOLEAN NOT NULL DEFAULT TRUE,
  is_sample BOOLEAN NOT NULL DEFAULT FALSE,
  embedding vector(768),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_memories_user_date
  ON public.memories (user_id, memory_date DESC);

CREATE INDEX IF NOT EXISTS idx_memories_user_category
  ON public.memories (user_id, category);

CREATE INDEX IF NOT EXISTS idx_memories_tags
  ON public.memories USING GIN (tags);

CREATE INDEX IF NOT EXISTS idx_memories_embedding
  ON public.memories USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 100);

ALTER TABLE public.memories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own memories"
  ON public.memories FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own memories"
  ON public.memories FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own memories"
  ON public.memories FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own memories"
  ON public.memories FOR DELETE
  USING (auth.uid() = user_id);

-- ------------------------------------------------------------
-- 3. MEMORY CONNECTIONS (GRAPH EDGES)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.memory_connections (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  source_memory_id UUID NOT NULL REFERENCES public.memories(id) ON DELETE CASCADE,
  target_memory_id UUID NOT NULL REFERENCES public.memories(id) ON DELETE CASCADE,
  relationship_type TEXT NOT NULL DEFAULT 'related_topic',
  reason TEXT NOT NULL,
  strength NUMERIC(3, 2) NOT NULL DEFAULT 0.75 CHECK (strength >= 0 AND strength <= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, source_memory_id, target_memory_id)
);

CREATE INDEX IF NOT EXISTS idx_connections_user
  ON public.memory_connections (user_id);

ALTER TABLE public.memory_connections ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own connections"
  ON public.memory_connections FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own connections"
  ON public.memory_connections FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own connections"
  ON public.memory_connections FOR DELETE
  USING (auth.uid() = user_id);

-- ------------------------------------------------------------
-- 4. REMINDERS TABLE
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.memory_reminders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  memory_id UUID NOT NULL REFERENCES public.memories(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  remind_at TIMESTAMPTZ NOT NULL,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.memory_reminders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own reminders"
  ON public.memory_reminders FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ------------------------------------------------------------
-- 5. CHAT HISTORY TABLE
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.chat_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  referenced_memory_ids UUID[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_user_created
  ON public.chat_messages (user_id, created_at ASC);

ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own chat messages"
  ON public.chat_messages FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ------------------------------------------------------------
-- 6. SEMANTIC SEARCH RPC (PGVECTOR)
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.match_memories(
  query_embedding vector(768),
  match_threshold FLOAT DEFAULT 0.35,
  match_count INT DEFAULT 12,
  p_user_id UUID DEFAULT auth.uid()
)
RETURNS TABLE (
  id UUID,
  title TEXT,
  description TEXT,
  category TEXT,
  ai_summary TEXT,
  extracted_text TEXT,
  tags TEXT[],
  topics TEXT[],
  people TEXT[],
  location TEXT,
  file_path TEXT,
  file_name TEXT,
  file_mime TEXT,
  memory_date TIMESTAMPTZ,
  is_favorite BOOLEAN,
  similarity FLOAT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF p_user_id IS NULL OR p_user_id <> auth.uid() THEN
    RAISE EXCEPTION 'Unauthorized semantic search access';
  END IF;

  RETURN QUERY
  SELECT
    m.id,
    m.title,
    m.description,
    m.category,
    m.ai_summary,
    m.extracted_text,
    m.tags,
    m.topics,
    m.people,
    m.location,
    m.file_path,
    m.file_name,
    m.file_mime,
    m.memory_date,
    m.is_favorite,
    1 - (m.embedding <=> query_embedding) AS similarity
  FROM public.memories m
  WHERE m.user_id = p_user_id
    AND m.embedding IS NOT NULL
    AND 1 - (m.embedding <=> query_embedding) >= match_threshold
  ORDER BY m.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;

-- ------------------------------------------------------------
-- 7. PRIVATE STORAGE BUCKET & POLICIES
-- ------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('memories', 'memories', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Users can upload own memory files"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'memories'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Users can view own memory files"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'memories'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Users can update own memory files"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'memories'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Users can delete own memory files"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'memories'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );
