import {
  ChatMessage,
  ImportantDate,
  InsightsData,
  Memory,
  MemoryCategory,
  MemoryConnection,
  Reminder,
  SearchResult,
  SystemCapabilities,
  UserProfile,
} from '../types/memory';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

const TOKEN_KEY = 'memorymap_auth_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({ error: 'Request failed.' }));
    throw new Error(data.error || `HTTP ${res.status}`);
  }

  return res.json() as Promise<T>;
}

export interface AnalyzedMetadataResponse {
  suggestedTitle: string;
  suggestedCategory: MemoryCategory;
  aiSummary: string;
  extractedText: string;
  tags: string[];
  topics: string[];
  people: string[];
  location: string;
  importantDates: ImportantDate[];
  analysisProvider: 'gemini' | 'local-extractor';
}

export const api = {
  health: () => request<{ status: string; capabilities: SystemCapabilities }>('/health'),

  // Auth
  register: (payload: { email: string; password: string; fullName: string }) =>
    request<{ token: string; user: UserProfile; isDemoSession: boolean }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<{ token: string; user: UserProfile; isDemoSession: boolean }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  enterDemo: () =>
    request<{ token: string; user: UserProfile; isDemoSession: boolean }>('/auth/demo', {
      method: 'POST',
    }),

  me: () => request<{ user: UserProfile; isDemoSession: boolean }>('/auth/me'),

  updatePreferences: (updates: Partial<UserProfile>) =>
    request<{ user: UserProfile }>('/auth/preferences', {
      method: 'PATCH',
      body: JSON.stringify(updates),
    }),

  deleteAccount: () =>
    request<{ success: boolean; message: string }>('/auth/account', {
      method: 'DELETE',
    }),

  // Memories
  listMemories: (params?: { category?: string; favorite?: boolean }) => {
    const qs = new URLSearchParams();
    if (params?.category && params.category !== 'all') qs.set('category', params.category);
    if (params?.favorite) qs.set('favorite', 'true');
    const queryStr = qs.toString();
    return request<{ memories: Memory[] }>(`/memories${queryStr ? `?${queryStr}` : ''}`);
  },

  getMemory: (id: string) =>
    request<{
      memory: Memory;
      related: { connection: MemoryConnection; memory: Memory }[];
    }>(`/memories/${id}`),

  analyzeMemory: (formData: FormData) =>
    request<{ analysis: AnalyzedMetadataResponse }>('/memories/analyze', {
      method: 'POST',
      body: formData,
    }),

  createMemory: (formData: FormData) =>
    request<{ memory: Memory; newConnections: MemoryConnection[] }>('/memories', {
      method: 'POST',
      body: formData,
    }),

  updateMemory: (
    id: string,
    updates: Partial<
      Pick<
        Memory,
        | 'title'
        | 'description'
        | 'category'
        | 'aiSummary'
        | 'extractedText'
        | 'tags'
        | 'topics'
        | 'people'
        | 'location'
        | 'memoryDate'
        | 'isFavorite'
      >
    >
  ) =>
    request<{ memory: Memory }>(`/memories/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    }),

  deleteMemory: (id: string) =>
    request<{ success: boolean }>(`/memories/${id}`, {
      method: 'DELETE',
    }),

  // Galaxy, Search, Chat, Insights, Reminders
  getGalaxy: () => request<{ memories: Memory[]; connections: MemoryConnection[] }>('/galaxy'),

  searchMemories: (payload: {
    query: string;
    category?: string;
    dateFrom?: string;
    dateTo?: string;
  }) =>
    request<{ results: SearchResult[] }>('/search', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getChatHistory: () => request<{ messages: ChatMessage[] }>('/chat'),

  askChat: (question: string) =>
    request<{ userMessage: ChatMessage; assistantMessage: ChatMessage }>('/chat', {
      method: 'POST',
      body: JSON.stringify({ question }),
    }),

  clearChat: () => request<{ success: boolean }>('/chat', { method: 'DELETE' }),

  getInsights: () => request<{ insights: InsightsData }>('/insights'),

  listReminders: () => request<{ reminders: Reminder[] }>('/reminders'),

  createReminder: (payload: { memoryId: string; title: string; remindAt: string }) =>
    request<{ reminder: Reminder }>('/reminders', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  toggleReminder: (id: string, isCompleted: boolean) =>
    request<{ reminder: Reminder }>(`/reminders/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isCompleted }),
    }),

  deleteReminder: (id: string) =>
    request<{ success: boolean }>(`/reminders/${id}`, {
      method: 'DELETE',
    }),

  exportUrl: () => {
    const token = getStoredToken();
    return `${API_BASE}/export${token ? `?token=${encodeURIComponent(token)}` : ''}`;
  },

  authenticatedFileUrl: (memory: Memory) => {
    if (!memory.fileUrl) return null;
    if (memory.fileUrl.startsWith('http')) return memory.fileUrl;
    const token = getStoredToken();
    return `${memory.fileUrl}${token ? `?token=${encodeURIComponent(token)}` : ''}`;
  },
};
