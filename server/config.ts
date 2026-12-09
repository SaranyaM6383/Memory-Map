import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

const supabaseUrl = (process.env.SUPABASE_URL || '').trim();
const supabaseAnonKey = (process.env.SUPABASE_ANON_KEY || '').trim();
const supabaseServiceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const geminiApiKey = (process.env.GEMINI_API_KEY || '').trim();

export const serverConfig = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret: process.env.JWT_SECRET || 'memorymap-local-dev-secret-change-in-production',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  geminiApiKey,
  geminiChatModel: process.env.GEMINI_CHAT_MODEL || 'gemini-2.5-flash',
  geminiEmbeddingModel: process.env.GEMINI_EMBEDDING_MODEL || 'text-embedding-004',
  supabaseUrl,
  supabaseAnonKey,
  supabaseServiceKey,
  supabaseStorageBucket: process.env.SUPABASE_STORAGE_BUCKET || 'memories',
  dataDir: path.resolve(process.cwd(), '.data'),
  uploadsDir: path.resolve(process.cwd(), 'uploads'),
  maxFileSizeBytes: 25 * 1024 * 1024, // 25 MB
};

export const systemCapabilities = {
  mode: supabaseUrl && supabaseAnonKey && supabaseServiceKey ? ('production' as const) : ('demo' as const),
  supabaseConfigured: Boolean(supabaseUrl && supabaseAnonKey && supabaseServiceKey),
  geminiConfigured: Boolean(geminiApiKey),
  pgvectorEnabled: Boolean(supabaseUrl && supabaseAnonKey && supabaseServiceKey),
  storageBucket: serverConfig.supabaseStorageBucket,
};
