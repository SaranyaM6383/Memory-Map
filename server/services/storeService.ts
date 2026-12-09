import { createClient, SupabaseClient } from '@supabase/supabase-js';
import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';
import { serverConfig, systemCapabilities } from '../config.js';
import {
  buildSampleConnections,
  buildSampleMemories,
  buildSampleReminders,
  DEMO_USER_ID,
} from '../sampleData.js';
import {
  ChatMessageRecord,
  LocalDatabase,
  MemoryCategory,
  MemoryConnectionRecord,
  MemoryRecord,
  ReminderRecord,
  UserRecord,
} from '../types.js';
import { detectMemoryConnections, generateMemoryEmbedding } from './aiService.js';

const DB_FILE = path.join(serverConfig.dataDir, 'memorymap.json');

let supabaseAdmin: SupabaseClient | null = null;
if (systemCapabilities.supabaseConfigured) {
  supabaseAdmin = createClient(serverConfig.supabaseUrl, serverConfig.supabaseServiceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function ensureLocalDirs() {
  if (!fs.existsSync(serverConfig.dataDir)) {
    fs.mkdirSync(serverConfig.dataDir, { recursive: true });
  }
  if (!fs.existsSync(serverConfig.uploadsDir)) {
    fs.mkdirSync(serverConfig.uploadsDir, { recursive: true });
  }
}

function seedDemoDatabase(): LocalDatabase {
  const demoUser: UserRecord = {
    id: DEMO_USER_ID,
    email: 'explorer@memorymap.demo',
    passwordHash: bcrypt.hashSync('DemoExplorer2026!', 8),
    fullName: 'Arjun (Demo Explorer)',
    preferredLanguage: 'en',
    privacyAiAnalysis: true,
    privacyAutoConnect: true,
    privacyReminders: true,
    createdAt: new Date('2025-01-01T00:00:00.000Z').toISOString(),
  };

  return {
    users: [demoUser],
    memories: buildSampleMemories(DEMO_USER_ID),
    connections: buildSampleConnections(DEMO_USER_ID),
    reminders: buildSampleReminders(DEMO_USER_ID),
    chatMessages: [],
  };
}

function readLocalDb(): LocalDatabase {
  ensureLocalDirs();
  if (!fs.existsSync(DB_FILE)) {
    const initial = seedDemoDatabase();
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as LocalDatabase;
    return {
      users: parsed.users || [],
      memories: parsed.memories || [],
      connections: parsed.connections || [],
      reminders: parsed.reminders || [],
      chatMessages: parsed.chatMessages || [],
    };
  } catch {
    const fallback = seedDemoDatabase();
    fs.writeFileSync(DB_FILE, JSON.stringify(fallback, null, 2), 'utf8');
    return fallback;
  }
}

function writeLocalDb(db: LocalDatabase) {
  ensureLocalDirs();
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf8');
}

export function getSupabaseAdmin(): SupabaseClient | null {
  return supabaseAdmin;
}

// ------------------------------------------------------------------
// USER & AUTH OPERATIONS
// ------------------------------------------------------------------
export async function getOrCreateDemoUser(): Promise<UserRecord> {
  const db = readLocalDb();
  let demo = db.users.find((u) => u.id === DEMO_USER_ID);
  if (!demo) {
    const seeded = seedDemoDatabase();
    demo = seeded.users[0];
    db.users.push(demo);
    db.memories.push(...seeded.memories);
    db.connections.push(...seeded.connections);
    db.reminders.push(...seeded.reminders);
    writeLocalDb(db);
  }
  return demo;
}

export async function registerUserLocal(email: string, password: string, fullName: string): Promise<UserRecord> {
  const db = readLocalDb();
  const normalized = email.trim().toLowerCase();
  if (db.users.some((u) => u.email.toLowerCase() === normalized)) {
    throw new Error('An account with this email already exists.');
  }
  const user: UserRecord = {
    id: randomUUID(),
    email: normalized,
    passwordHash: await bcrypt.hash(password, 10),
    fullName: fullName.trim() || 'Memory Explorer',
    preferredLanguage: 'en',
    privacyAiAnalysis: true,
    privacyAutoConnect: true,
    privacyReminders: true,
    createdAt: new Date().toISOString(),
  };
  db.users.push(user);
  writeLocalDb(db);
  return user;
}

export async function loginUserLocal(email: string, password: string): Promise<UserRecord> {
  const db = readLocalDb();
  const normalized = email.trim().toLowerCase();
  const user = db.users.find((u) => u.email.toLowerCase() === normalized);
  if (!user || !user.passwordHash) {
    throw new Error('Invalid email or password.');
  }
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) {
    throw new Error('Invalid email or password.');
  }
  return user;
}

export async function getUserProfile(userId: string): Promise<UserRecord | null> {
  if (systemCapabilities.supabaseConfigured && supabaseAdmin && userId !== DEMO_USER_ID) {
    const { data, error } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    if (error || !data) return null;
    return {
      id: data.id,
      email: data.email,
      fullName: data.full_name,
      preferredLanguage: data.preferred_language || 'en',
      privacyAiAnalysis: data.privacy_ai_analysis ?? true,
      privacyAutoConnect: data.privacy_auto_connect ?? true,
      privacyReminders: data.privacy_reminders ?? true,
      createdAt: data.created_at,
    };
  }

  const db = readLocalDb();
  return db.users.find((u) => u.id === userId) || null;
}

export async function upsertSupabaseProfile(user: { id: string; email: string; fullName?: string }): Promise<UserRecord> {
  if (!supabaseAdmin) throw new Error('Supabase not configured');
  const { data: existing } = await supabaseAdmin.from('profiles').select('*').eq('id', user.id).maybeSingle();
  if (existing) {
    return {
      id: existing.id,
      email: existing.email,
      fullName: existing.full_name,
      preferredLanguage: existing.preferred_language || 'en',
      privacyAiAnalysis: existing.privacy_ai_analysis ?? true,
      privacyAutoConnect: existing.privacy_auto_connect ?? true,
      privacyReminders: existing.privacy_reminders ?? true,
      createdAt: existing.created_at,
    };
  }
  const { data, error } = await supabaseAdmin
    .from('profiles')
    .insert({
      id: user.id,
      email: user.email,
      full_name: user.fullName || user.email.split('@')[0],
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return {
    id: data.id,
    email: data.email,
    fullName: data.full_name,
    preferredLanguage: data.preferred_language,
    privacyAiAnalysis: data.privacy_ai_analysis,
    privacyAutoConnect: data.privacy_auto_connect,
    privacyReminders: data.privacy_reminders,
    createdAt: data.created_at,
  };
}

export async function updateUserPreferences(
  userId: string,
  updates: Partial<Pick<UserRecord, 'fullName' | 'preferredLanguage' | 'privacyAiAnalysis' | 'privacyAutoConnect' | 'privacyReminders'>>
): Promise<UserRecord> {
  if (systemCapabilities.supabaseConfigured && supabaseAdmin && userId !== DEMO_USER_ID) {
    const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (updates.fullName !== undefined) payload.full_name = updates.fullName;
    if (updates.preferredLanguage !== undefined) payload.preferred_language = updates.preferredLanguage;
    if (updates.privacyAiAnalysis !== undefined) payload.privacy_ai_analysis = updates.privacyAiAnalysis;
    if (updates.privacyAutoConnect !== undefined) payload.privacy_auto_connect = updates.privacyAutoConnect;
    if (updates.privacyReminders !== undefined) payload.privacy_reminders = updates.privacyReminders;

    const { data, error } = await supabaseAdmin
      .from('profiles')
      .update(payload)
      .eq('id', userId)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return {
      id: data.id,
      email: data.email,
      fullName: data.full_name,
      preferredLanguage: data.preferred_language,
      privacyAiAnalysis: data.privacy_ai_analysis,
      privacyAutoConnect: data.privacy_auto_connect,
      privacyReminders: data.privacy_reminders,
      createdAt: data.created_at,
    };
  }

  const db = readLocalDb();
  const idx = db.users.findIndex((u) => u.id === userId);
  if (idx === -1) throw new Error('User not found');
  db.users[idx] = { ...db.users[idx], ...updates };
  writeLocalDb(db);
  return db.users[idx];
}

// ------------------------------------------------------------------
// FILE STORAGE HELPERS
// ------------------------------------------------------------------
async function saveMemoryFile(
  userId: string,
  memoryId: string,
  file: Express.Multer.File
): Promise<{ filePath: string; fileName: string; fileMime: string; fileSize: number }> {
  const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');

  if (systemCapabilities.supabaseConfigured && supabaseAdmin && userId !== DEMO_USER_ID) {
    const storagePath = `${userId}/${memoryId}-${safeName}`;
    const { error } = await supabaseAdmin.storage
      .from(serverConfig.supabaseStorageBucket)
      .upload(storagePath, file.buffer, {
        contentType: file.mimetype,
        upsert: true,
      });
    if (error) throw new Error(`Storage upload failed: ${error.message}`);
    return {
      filePath: storagePath,
      fileName: file.originalname,
      fileMime: file.mimetype,
      fileSize: file.size,
    };
  }

  ensureLocalDirs();
  const userDir = path.join(serverConfig.uploadsDir, userId);
  if (!fs.existsSync(userDir)) fs.mkdirSync(userDir, { recursive: true });
  const relativePath = path.join(userId, `${memoryId}-${safeName}`);
  const fullPath = path.join(serverConfig.uploadsDir, relativePath);
  fs.writeFileSync(fullPath, file.buffer);
  return {
    filePath: relativePath,
    fileName: file.originalname,
    fileMime: file.mimetype,
    fileSize: file.size,
  };
}

async function deleteStoredFile(userId: string, filePath?: string | null) {
  if (!filePath) return;
  if (systemCapabilities.supabaseConfigured && supabaseAdmin && userId !== DEMO_USER_ID) {
    await supabaseAdmin.storage.from(serverConfig.supabaseStorageBucket).remove([filePath]);
    return;
  }
  const resolved = path.resolve(serverConfig.uploadsDir, filePath);
  const expectedRoot = path.resolve(serverConfig.uploadsDir, userId);
  if (resolved.startsWith(expectedRoot) && fs.existsSync(resolved)) {
    fs.unlinkSync(resolved);
  }
}

export async function getSignedFileUrl(userId: string, memory: MemoryRecord): Promise<string | null> {
  if (!memory.filePath) return null;
  if (systemCapabilities.supabaseConfigured && supabaseAdmin && userId !== DEMO_USER_ID) {
    const { data, error } = await supabaseAdmin.storage
      .from(serverConfig.supabaseStorageBucket)
      .createSignedUrl(memory.filePath, 3600);
    if (error) return null;
    return data.signedUrl;
  }
  return `/api/memories/${memory.id}/file`;
}

export function resolveLocalFilePath(userId: string, filePath: string): string | null {
  const resolved = path.resolve(serverConfig.uploadsDir, filePath);
  const expectedRoot = path.resolve(serverConfig.uploadsDir, userId);
  if (!resolved.startsWith(expectedRoot) || !fs.existsSync(resolved)) {
    return null;
  }
  return resolved;
}

// ------------------------------------------------------------------
// MEMORIES CRUD
// ------------------------------------------------------------------
function mapSupabaseMemory(row: Record<string, any>): MemoryRecord {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    description: row.description || '',
    category: row.category as MemoryCategory,
    aiSummary: row.ai_summary || '',
    extractedText: row.extracted_text || '',
    tags: row.tags || [],
    topics: row.topics || [],
    people: row.people || [],
    location: row.location || null,
    importantDates: row.important_dates || [],
    filePath: row.file_path || null,
    fileName: row.file_name || null,
    fileMime: row.file_mime || null,
    fileSize: row.file_size || null,
    memoryDate: row.memory_date,
    isFavorite: Boolean(row.is_favorite),
    aiConfirmed: Boolean(row.ai_confirmed),
    isSample: Boolean(row.is_sample),
    embedding: Array.isArray(row.embedding) ? row.embedding : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listUserMemories(userId: string): Promise<MemoryRecord[]> {
  if (systemCapabilities.supabaseConfigured && supabaseAdmin && userId !== DEMO_USER_ID) {
    const { data, error } = await supabaseAdmin
      .from('memories')
      .select('*')
      .eq('user_id', userId)
      .order('memory_date', { ascending: false });
    if (error) throw new Error(error.message);
    return (data || []).map(mapSupabaseMemory);
  }

  const db = readLocalDb();
  return db.memories
    .filter((m) => m.userId === userId)
    .sort((a, b) => new Date(b.memoryDate).getTime() - new Date(a.memoryDate).getTime());
}

export async function getUserMemoryById(userId: string, memoryId: string): Promise<MemoryRecord | null> {
  if (systemCapabilities.supabaseConfigured && supabaseAdmin && userId !== DEMO_USER_ID) {
    const { data, error } = await supabaseAdmin
      .from('memories')
      .select('*')
      .eq('id', memoryId)
      .eq('user_id', userId)
      .maybeSingle();
    if (error || !data) return null;
    return mapSupabaseMemory(data);
  }

  const db = readLocalDb();
  return db.memories.find((m) => m.id === memoryId && m.userId === userId) || null;
}

export async function createMemory(
  userId: string,
  input: {
    title: string;
    description: string;
    category: MemoryCategory;
    aiSummary: string;
    extractedText: string;
    tags: string[];
    topics: string[];
    people: string[];
    location?: string;
    importantDates?: { label: string; date: string }[];
    memoryDate?: string;
    isFavorite?: boolean;
    aiConfirmed?: boolean;
    file?: Express.Multer.File;
  }
): Promise<{ memory: MemoryRecord; newConnections: MemoryConnectionRecord[] }> {
  const id = randomUUID();
  const now = new Date().toISOString();

  let fileMeta: { filePath?: string; fileName?: string; fileMime?: string; fileSize?: number } = {};
  if (input.file) {
    fileMeta = await saveMemoryFile(userId, id, input.file);
  }

  const embedding = await generateMemoryEmbedding({
    title: input.title,
    description: input.description,
    aiSummary: input.aiSummary,
    extractedText: input.extractedText,
    tags: input.tags,
    topics: input.topics,
    people: input.people,
    location: input.location,
    category: input.category,
  });

  const record: MemoryRecord = {
    id,
    userId,
    title: input.title.trim(),
    description: input.description.trim(),
    category: input.category,
    aiSummary: input.aiSummary.trim(),
    extractedText: input.extractedText.trim(),
    tags: input.tags,
    topics: input.topics,
    people: input.people,
    location: input.location?.trim() || null,
    importantDates: input.importantDates || [],
    filePath: fileMeta.filePath || null,
    fileName: fileMeta.fileName || null,
    fileMime: fileMeta.fileMime || null,
    fileSize: fileMeta.fileSize || null,
    memoryDate: input.memoryDate ? new Date(input.memoryDate).toISOString() : now,
    isFavorite: Boolean(input.isFavorite),
    aiConfirmed: input.aiConfirmed ?? true,
    isSample: false,
    embedding,
    createdAt: now,
    updatedAt: now,
  };

  const existingMemories = await listUserMemories(userId);
  const profile = await getUserProfile(userId);
  const autoConnect = profile?.privacyAutoConnect ?? true;
  const newConnections = autoConnect ? detectMemoryConnections(record, existingMemories, userId) : [];

  if (systemCapabilities.supabaseConfigured && supabaseAdmin && userId !== DEMO_USER_ID) {
    const insertRow: Record<string, unknown> = {
      id: record.id,
      user_id: userId,
      title: record.title,
      description: record.description,
      category: record.category,
      ai_summary: record.aiSummary,
      extracted_text: record.extractedText,
      tags: record.tags,
      topics: record.topics,
      people: record.people,
      location: record.location,
      important_dates: record.importantDates,
      file_path: record.filePath,
      file_name: record.fileName,
      file_mime: record.fileMime,
      file_size: record.fileSize,
      memory_date: record.memoryDate,
      is_favorite: record.isFavorite,
      ai_confirmed: record.aiConfirmed,
      is_sample: false,
    };
    if (embedding.length === 768) {
      insertRow.embedding = embedding;
    }

    const { error } = await supabaseAdmin.from('memories').insert(insertRow);
    if (error) throw new Error(error.message);

    if (newConnections.length > 0) {
      await supabaseAdmin.from('memory_connections').insert(
        newConnections.map((c) => ({
          id: randomUUID(),
          user_id: userId,
          source_memory_id: c.sourceMemoryId,
          target_memory_id: c.targetMemoryId,
          relationship_type: c.relationshipType,
          reason: c.reason,
          strength: c.strength,
        }))
      );
    }

    return { memory: record, newConnections };
  }

  const db = readLocalDb();
  db.memories.unshift(record);
  if (newConnections.length > 0) {
    db.connections.push(...newConnections);
  }
  writeLocalDb(db);
  return { memory: record, newConnections };
}

export async function updateMemory(
  userId: string,
  memoryId: string,
  updates: Partial<
    Pick<
      MemoryRecord,
      'title' | 'description' | 'category' | 'aiSummary' | 'extractedText' | 'tags' | 'topics' | 'people' | 'location' | 'memoryDate' | 'isFavorite'
    >
  >
): Promise<MemoryRecord | null> {
  const existing = await getUserMemoryById(userId, memoryId);
  if (!existing) return null;

  const merged: MemoryRecord = {
    ...existing,
    ...updates,
    updatedAt: new Date().toISOString(),
  };

  if (systemCapabilities.supabaseConfigured && supabaseAdmin && userId !== DEMO_USER_ID) {
    const payload: Record<string, unknown> = { updated_at: merged.updatedAt };
    if (updates.title !== undefined) payload.title = updates.title;
    if (updates.description !== undefined) payload.description = updates.description;
    if (updates.category !== undefined) payload.category = updates.category;
    if (updates.aiSummary !== undefined) payload.ai_summary = updates.aiSummary;
    if (updates.extractedText !== undefined) payload.extracted_text = updates.extractedText;
    if (updates.tags !== undefined) payload.tags = updates.tags;
    if (updates.topics !== undefined) payload.topics = updates.topics;
    if (updates.people !== undefined) payload.people = updates.people;
    if (updates.location !== undefined) payload.location = updates.location;
    if (updates.memoryDate !== undefined) payload.memory_date = updates.memoryDate;
    if (updates.isFavorite !== undefined) payload.is_favorite = updates.isFavorite;

    const { data, error } = await supabaseAdmin
      .from('memories')
      .update(payload)
      .eq('id', memoryId)
      .eq('user_id', userId)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return mapSupabaseMemory(data);
  }

  const db = readLocalDb();
  const idx = db.memories.findIndex((m) => m.id === memoryId && m.userId === userId);
  if (idx === -1) return null;
  db.memories[idx] = merged;
  writeLocalDb(db);
  return merged;
}

export async function deleteMemory(userId: string, memoryId: string): Promise<boolean> {
  const existing = await getUserMemoryById(userId, memoryId);
  if (!existing) return false;

  await deleteStoredFile(userId, existing.filePath);

  if (systemCapabilities.supabaseConfigured && supabaseAdmin && userId !== DEMO_USER_ID) {
    const { error } = await supabaseAdmin
      .from('memories')
      .delete()
      .eq('id', memoryId)
      .eq('user_id', userId);
    if (error) throw new Error(error.message);
    return true;
  }

  const db = readLocalDb();
  db.memories = db.memories.filter((m) => !(m.id === memoryId && m.userId === userId));
  db.connections = db.connections.filter(
    (c) => !(c.userId === userId && (c.sourceMemoryId === memoryId || c.targetMemoryId === memoryId))
  );
  db.reminders = db.reminders.filter((r) => !(r.userId === userId && r.memoryId === memoryId));
  writeLocalDb(db);
  return true;
}

// ------------------------------------------------------------------
// CONNECTIONS (MEMORY GALAXY)
// ------------------------------------------------------------------
export async function listUserConnections(userId: string): Promise<MemoryConnectionRecord[]> {
  if (systemCapabilities.supabaseConfigured && supabaseAdmin && userId !== DEMO_USER_ID) {
    const { data, error } = await supabaseAdmin
      .from('memory_connections')
      .select('*')
      .eq('user_id', userId);
    if (error) throw new Error(error.message);
    return (data || []).map((r) => ({
      id: r.id,
      userId: r.user_id,
      sourceMemoryId: r.source_memory_id,
      targetMemoryId: r.target_memory_id,
      relationshipType: r.relationship_type,
      reason: r.reason,
      strength: Number(r.strength),
      createdAt: r.created_at,
    }));
  }

  const db = readLocalDb();
  return db.connections.filter((c) => c.userId === userId);
}

// ------------------------------------------------------------------
// REMINDERS
// ------------------------------------------------------------------
export async function listUserReminders(userId: string): Promise<ReminderRecord[]> {
  if (systemCapabilities.supabaseConfigured && supabaseAdmin && userId !== DEMO_USER_ID) {
    const { data, error } = await supabaseAdmin
      .from('memory_reminders')
      .select('*')
      .eq('user_id', userId)
      .order('remind_at', { ascending: true });
    if (error) throw new Error(error.message);
    return (data || []).map((r) => ({
      id: r.id,
      userId: r.user_id,
      memoryId: r.memory_id,
      title: r.title,
      remindAt: r.remind_at,
      isCompleted: r.is_completed,
      createdAt: r.created_at,
    }));
  }

  const db = readLocalDb();
  return db.reminders
    .filter((r) => r.userId === userId)
    .sort((a, b) => new Date(a.remindAt).getTime() - new Date(b.remindAt).getTime());
}

export async function createUserReminder(
  userId: string,
  input: { memoryId: string; title: string; remindAt: string }
): Promise<ReminderRecord> {
  const mem = await getUserMemoryById(userId, input.memoryId);
  if (!mem) throw new Error('Memory not found or access denied.');

  const record: ReminderRecord = {
    id: randomUUID(),
    userId,
    memoryId: input.memoryId,
    title: input.title.trim(),
    remindAt: new Date(input.remindAt).toISOString(),
    isCompleted: false,
    createdAt: new Date().toISOString(),
  };

  if (systemCapabilities.supabaseConfigured && supabaseAdmin && userId !== DEMO_USER_ID) {
    const { error } = await supabaseAdmin.from('memory_reminders').insert({
      id: record.id,
      user_id: userId,
      memory_id: record.memoryId,
      title: record.title,
      remind_at: record.remindAt,
      is_completed: false,
    });
    if (error) throw new Error(error.message);
    return record;
  }

  const db = readLocalDb();
  db.reminders.push(record);
  writeLocalDb(db);
  return record;
}

export async function updateUserReminder(
  userId: string,
  reminderId: string,
  isCompleted: boolean
): Promise<ReminderRecord | null> {
  if (systemCapabilities.supabaseConfigured && supabaseAdmin && userId !== DEMO_USER_ID) {
    const { data, error } = await supabaseAdmin
      .from('memory_reminders')
      .update({ is_completed: isCompleted })
      .eq('id', reminderId)
      .eq('user_id', userId)
      .select()
      .maybeSingle();
    if (error || !data) return null;
    return {
      id: data.id,
      userId: data.user_id,
      memoryId: data.memory_id,
      title: data.title,
      remindAt: data.remind_at,
      isCompleted: data.is_completed,
      createdAt: data.created_at,
    };
  }

  const db = readLocalDb();
  const idx = db.reminders.findIndex((r) => r.id === reminderId && r.userId === userId);
  if (idx === -1) return null;
  db.reminders[idx].isCompleted = isCompleted;
  writeLocalDb(db);
  return db.reminders[idx];
}

export async function deleteUserReminder(userId: string, reminderId: string): Promise<boolean> {
  if (systemCapabilities.supabaseConfigured && supabaseAdmin && userId !== DEMO_USER_ID) {
    const { error } = await supabaseAdmin
      .from('memory_reminders')
      .delete()
      .eq('id', reminderId)
      .eq('user_id', userId);
    return !error;
  }

  const db = readLocalDb();
  const before = db.reminders.length;
  db.reminders = db.reminders.filter((r) => !(r.id === reminderId && r.userId === userId));
  writeLocalDb(db);
  return db.reminders.length < before;
}

// ------------------------------------------------------------------
// CHAT HISTORY
// ------------------------------------------------------------------
export async function listUserChatMessages(userId: string): Promise<ChatMessageRecord[]> {
  if (systemCapabilities.supabaseConfigured && supabaseAdmin && userId !== DEMO_USER_ID) {
    const { data, error } = await supabaseAdmin
      .from('chat_messages')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true });
    if (error) throw new Error(error.message);
    return (data || []).map((m) => ({
      id: m.id,
      userId: m.user_id,
      role: m.role,
      content: m.content,
      referencedMemoryIds: m.referenced_memory_ids || [],
      createdAt: m.created_at,
    }));
  }

  const db = readLocalDb();
  return db.chatMessages
    .filter((c) => c.userId === userId)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
}

export async function appendChatMessage(
  userId: string,
  msg: Omit<ChatMessageRecord, 'id' | 'userId' | 'createdAt'>
): Promise<ChatMessageRecord> {
  const record: ChatMessageRecord = {
    id: randomUUID(),
    userId,
    role: msg.role,
    content: msg.content,
    referencedMemoryIds: msg.referencedMemoryIds,
    unavailable: msg.unavailable,
    createdAt: new Date().toISOString(),
  };

  if (systemCapabilities.supabaseConfigured && supabaseAdmin && userId !== DEMO_USER_ID) {
    const { error } = await supabaseAdmin.from('chat_messages').insert({
      id: record.id,
      user_id: userId,
      role: record.role,
      content: record.content,
      referenced_memory_ids: record.referencedMemoryIds,
    });
    if (error) throw new Error(error.message);
    return record;
  }

  const db = readLocalDb();
  db.chatMessages.push(record);
  writeLocalDb(db);
  return record;
}

export async function clearUserChatHistory(userId: string): Promise<void> {
  if (systemCapabilities.supabaseConfigured && supabaseAdmin && userId !== DEMO_USER_ID) {
    await supabaseAdmin.from('chat_messages').delete().eq('user_id', userId);
    return;
  }

  const db = readLocalDb();
  db.chatMessages = db.chatMessages.filter((c) => c.userId !== userId);
  writeLocalDb(db);
}

// ------------------------------------------------------------------
// EXPORT & ACCOUNT DELETION
// ------------------------------------------------------------------
export async function deleteAllUserData(userId: string): Promise<void> {
  const memories = await listUserMemories(userId);
  for (const m of memories) {
    await deleteStoredFile(userId, m.filePath);
  }

  if (systemCapabilities.supabaseConfigured && supabaseAdmin && userId !== DEMO_USER_ID) {
    await supabaseAdmin.from('memories').delete().eq('user_id', userId);
    await supabaseAdmin.from('chat_messages').delete().eq('user_id', userId);
    await supabaseAdmin.from('memory_reminders').delete().eq('user_id', userId);
    await supabaseAdmin.from('profiles').delete().eq('id', userId);
    await supabaseAdmin.auth.admin.deleteUser(userId);
    return;
  }

  const db = readLocalDb();
  db.memories = db.memories.filter((m) => m.userId !== userId);
  db.connections = db.connections.filter((c) => c.userId !== userId);
  db.reminders = db.reminders.filter((r) => r.userId !== userId);
  db.chatMessages = db.chatMessages.filter((c) => c.userId !== userId);
  if (userId !== DEMO_USER_ID) {
    db.users = db.users.filter((u) => u.id !== userId);
  } else {
    // Reset demo user's own uploaded memories back to clean state
    const seeded = seedDemoDatabase();
    db.memories.push(...seeded.memories);
    db.connections.push(...seeded.connections);
    db.reminders.push(...seeded.reminders);
  }
  writeLocalDb(db);
}
