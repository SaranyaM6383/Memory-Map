export type MemoryCategory =
  | 'photo'
  | 'video'
  | 'voice_note'
  | 'document'
  | 'event'
  | 'personal_note'
  | 'project'
  | 'person';

export interface ImportantDate {
  label: string;
  date: string;
}

export interface Memory {
  id: string;
  userId: string;
  title: string;
  description: string;
  category: MemoryCategory;
  aiSummary: string;
  extractedText: string;
  tags: string[];
  topics: string[];
  people: string[];
  location?: string | null;
  importantDates: ImportantDate[];
  filePath?: string | null;
  fileName?: string | null;
  fileMime?: string | null;
  fileSize?: number | null;
  fileUrl?: string | null;
  memoryDate: string;
  isFavorite: boolean;
  aiConfirmed: boolean;
  isSample?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MemoryConnection {
  id: string;
  sourceMemoryId: string;
  targetMemoryId: string;
  relationshipType: 'shared_person' | 'shared_topic' | 'chronological' | 'project_context' | 'location' | 'semantic';
  reason: string;
  strength: number;
}

export interface SearchResult {
  memory: Memory;
  score: number;
  matchType: 'semantic' | 'keyword' | 'multilingual' | 'date_filter' | 'category_filter';
  matchReason: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  referencedMemories: Memory[];
  unavailable?: boolean;
  createdAt: string;
}

export interface Reminder {
  id: string;
  memoryId: string;
  memoryTitle?: string;
  title: string;
  remindAt: string;
  isCompleted: boolean;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  preferredLanguage: 'en' | 'ta' | 'tanglish';
  privacyAiAnalysis: boolean;
  privacyAutoConnect: boolean;
  privacyReminders: boolean;
}

export interface SystemCapabilities {
  mode: 'production' | 'demo';
  supabaseConfigured: boolean;
  geminiConfigured: boolean;
  pgvectorEnabled: boolean;
  storageBucket: string;
}

export interface InsightsData {
  totalMemories: number;
  byCategory: { category: MemoryCategory; label: string; count: number; color: string }[];
  monthlyUploads: { month: string; count: number }[];
  topTopics: { topic: string; count: number }[];
  milestones: { id: string; title: string; date: string; category: MemoryCategory }[];
  activePeriod: string;
  totalConnections: number;
  forgottenTreasures: Memory[];
}
