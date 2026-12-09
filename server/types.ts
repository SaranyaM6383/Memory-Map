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

export interface MemoryRecord {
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
  memoryDate: string;
  isFavorite: boolean;
  aiConfirmed: boolean;
  isSample?: boolean;
  embedding?: number[] | null;
  createdAt: string;
  updatedAt: string;
}

export interface MemoryConnectionRecord {
  id: string;
  userId: string;
  sourceMemoryId: string;
  targetMemoryId: string;
  relationshipType:
    | 'shared_person'
    | 'shared_topic'
    | 'chronological'
    | 'project_context'
    | 'location'
    | 'semantic';
  reason: string;
  strength: number;
  createdAt: string;
}

export interface ReminderRecord {
  id: string;
  userId: string;
  memoryId: string;
  title: string;
  remindAt: string;
  isCompleted: boolean;
  createdAt: string;
}

export interface ChatMessageRecord {
  id: string;
  userId: string;
  role: 'user' | 'assistant';
  content: string;
  referencedMemoryIds: string[];
  unavailable?: boolean;
  createdAt: string;
}

export interface UserRecord {
  id: string;
  email: string;
  passwordHash?: string;
  fullName: string;
  preferredLanguage: 'en' | 'ta' | 'tanglish';
  privacyAiAnalysis: boolean;
  privacyAutoConnect: boolean;
  privacyReminders: boolean;
  createdAt: string;
}

export interface LocalDatabase {
  users: UserRecord[];
  memories: MemoryRecord[];
  connections: MemoryConnectionRecord[];
  reminders: ReminderRecord[];
  chatMessages: ChatMessageRecord[];
}
