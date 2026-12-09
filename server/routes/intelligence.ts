import { Router } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth.js';
import { answerMemoryQuestion, searchMemoriesIntelligent } from '../services/aiService.js';
import {
  appendChatMessage,
  clearUserChatHistory,
  createUserReminder,
  deleteUserReminder,
  getSignedFileUrl,
  listUserChatMessages,
  listUserConnections,
  listUserMemories,
  listUserReminders,
  updateUserReminder,
} from '../services/storeService.js';
import { MemoryCategory, MemoryRecord } from '../types.js';

const router = Router();

const CATEGORY_META: Record<MemoryCategory, { label: string; color: string }> = {
  photo: { label: 'Photos', color: '#38BDF8' },
  video: { label: 'Videos', color: '#F472B6' },
  voice_note: { label: 'Voice Notes', color: '#A78BFA' },
  document: { label: 'Documents', color: '#60A5FA' },
  event: { label: 'Events', color: '#FBBF24' },
  personal_note: { label: 'Personal Notes', color: '#C4B5FD' },
  project: { label: 'Projects', color: '#34D399' },
  person: { label: 'People', color: '#FB7185' },
};

function stripEmbedding(m: MemoryRecord, fileUrl: string | null = null) {
  const { embedding: _, ...rest } = m;
  return { ...rest, fileUrl };
}

// ------------------------------------------------------------------
// MEMORY GALAXY (REAL SAVED MEMORIES & CONNECTIONS)
// ------------------------------------------------------------------
router.get('/galaxy', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const [memories, connections] = await Promise.all([
      listUserMemories(req.user!.id),
      listUserConnections(req.user!.id),
    ]);

    const enrichedMemories = await Promise.all(
      memories.map(async (m) => stripEmbedding(m, await getSignedFileUrl(req.user!.id, m)))
    );

    const validIds = new Set(enrichedMemories.map((m) => m.id));
    const validConnections = connections.filter(
      (c) => validIds.has(c.sourceMemoryId) && validIds.has(c.targetMemoryId)
    );

    return res.json({
      memories: enrichedMemories,
      connections: validConnections,
    });
  } catch {
    return res.status(500).json({ error: 'Failed to load Memory Galaxy.' });
  }
});

// ------------------------------------------------------------------
// AI MEMORY SEARCH (SEMANTIC + KEYWORD + TAMIL/TANGLISH + FILTERS)
// ------------------------------------------------------------------
router.post('/search', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const schema = z.object({
      query: z.string().max(400).optional().default(''),
      category: z.string().optional(),
      dateFrom: z.string().optional(),
      dateTo: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid search query.' });
    }

    const memories = await listUserMemories(req.user!.id);
    const hits = await searchMemoriesIntelligent({
      query: parsed.data.query,
      memories,
      category: parsed.data.category,
      dateFrom: parsed.data.dateFrom,
      dateTo: parsed.data.dateTo,
    });

    const results = await Promise.all(
      hits.map(async (h) => ({
        memory: stripEmbedding(h.memory, await getSignedFileUrl(req.user!.id, h.memory)),
        score: h.score,
        matchType: h.matchType,
        matchReason: h.matchReason,
      }))
    );

    return res.json({ results });
  } catch {
    return res.status(500).json({ error: 'Search failed.' });
  }
});

// ------------------------------------------------------------------
// AI MEMORY CHAT (GROUNDED STRICTLY IN USER MEMORIES)
// ------------------------------------------------------------------
router.get('/chat', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const [messages, memories] = await Promise.all([
      listUserChatMessages(req.user!.id),
      listUserMemories(req.user!.id),
    ]);
    const memoryMap = new Map(memories.map((m) => [m.id, m]));

    const hydrated = messages.map((msg) => ({
      id: msg.id,
      role: msg.role,
      content: msg.content,
      unavailable: msg.unavailable,
      createdAt: msg.createdAt,
      referencedMemories: msg.referencedMemoryIds
        .map((id) => memoryMap.get(id))
        .filter((m): m is MemoryRecord => Boolean(m))
        .map((m) => stripEmbedding(m, null)),
    }));

    return res.json({ messages: hydrated });
  } catch {
    return res.status(500).json({ error: 'Failed to load chat history.' });
  }
});

router.post('/chat', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const schema = z.object({
      question: z.string().min(1).max(1000),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please enter a question.' });
    }

    const userId = req.user!.id;
    const [memories, history] = await Promise.all([
      listUserMemories(userId),
      listUserChatMessages(userId),
    ]);

    const userMsg = await appendChatMessage(userId, {
      role: 'user',
      content: parsed.data.question,
      referencedMemoryIds: [],
    });

    const response = await answerMemoryQuestion({
      question: parsed.data.question,
      memories,
      history: history.map((h) => ({ role: h.role, content: h.content })),
    });

    const assistantMsg = await appendChatMessage(userId, {
      role: 'assistant',
      content: response.answer,
      referencedMemoryIds: response.referencedMemories.map((m) => m.id),
      unavailable: response.unavailable,
    });

    const referencedWithUrls = await Promise.all(
      response.referencedMemories.map(async (m) =>
        stripEmbedding(m, await getSignedFileUrl(userId, m))
      )
    );

    return res.json({
      userMessage: {
        id: userMsg.id,
        role: userMsg.role,
        content: userMsg.content,
        referencedMemories: [],
        createdAt: userMsg.createdAt,
      },
      assistantMessage: {
        id: assistantMsg.id,
        role: assistantMsg.role,
        content: assistantMsg.content,
        unavailable: assistantMsg.unavailable,
        referencedMemories: referencedWithUrls,
        createdAt: assistantMsg.createdAt,
      },
    });
  } catch {
    return res.status(500).json({ error: 'Failed to generate memory answer.' });
  }
});

router.delete('/chat', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    await clearUserChatHistory(req.user!.id);
    return res.json({ success: true });
  } catch {
    return res.status(500).json({ error: 'Failed to clear chat history.' });
  }
});

// ------------------------------------------------------------------
// INSIGHTS & FORGOTTEN TREASURES
// ------------------------------------------------------------------
router.get('/insights', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const [memories, connections] = await Promise.all([
      listUserMemories(req.user!.id),
      listUserConnections(req.user!.id),
    ]);

    const categoryCounts = new Map<MemoryCategory, number>();
    const monthCounts = new Map<string, number>();
    const topicCounts = new Map<string, number>();

    for (const m of memories) {
      categoryCounts.set(m.category, (categoryCounts.get(m.category) || 0) + 1);
      const d = new Date(m.memoryDate);
      const monthKey = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
      monthCounts.set(monthKey, (monthCounts.get(monthKey) || 0) + 1);

      for (const topic of m.topics) {
        topicCounts.set(topic, (topicCounts.get(topic) || 0) + 1);
      }
    }

    const byCategory = (Object.keys(CATEGORY_META) as MemoryCategory[]).map((cat) => ({
      category: cat,
      label: CATEGORY_META[cat].label,
      count: categoryCounts.get(cat) || 0,
      color: CATEGORY_META[cat].color,
    }));

    const monthlyUploads = Array.from(monthCounts.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-12)
      .map(([month, count]) => ({ month, count }));

    const topTopics = Array.from(topicCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([topic, count]) => ({ topic, count }));

    const activeEntry = Array.from(monthCounts.entries()).sort((a, b) => b[1] - a[1])[0];
    const activePeriod = activeEntry ? activeEntry[0] : 'No uploads yet';

    const milestones = memories
      .filter((m) => m.category === 'project' || m.category === 'event' || m.importantDates.length > 0)
      .slice(0, 6)
      .map((m) => ({
        id: m.id,
        title: m.title,
        date: m.memoryDate,
        category: m.category,
      }));

    // Forgotten Treasures: memories older than 9 months, prioritized by non-recent update
    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - 9);
    const forgottenTreasures = memories
      .filter((m) => new Date(m.memoryDate) <= cutoff)
      .sort((a, b) => new Date(a.memoryDate).getTime() - new Date(b.memoryDate).getTime())
      .slice(0, 4)
      .map((m) => stripEmbedding(m, null));

    return res.json({
      insights: {
        totalMemories: memories.length,
        byCategory,
        monthlyUploads,
        topTopics,
        milestones,
        activePeriod,
        totalConnections: connections.length,
        forgottenTreasures,
      },
    });
  } catch {
    return res.status(500).json({ error: 'Failed to compute memory insights.' });
  }
});

// ------------------------------------------------------------------
// USER-CONTROLLED REMINDERS
// ------------------------------------------------------------------
router.get('/reminders', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const [reminders, memories] = await Promise.all([
      listUserReminders(req.user!.id),
      listUserMemories(req.user!.id),
    ]);
    const memMap = new Map(memories.map((m) => [m.id, m.title]));
    return res.json({
      reminders: reminders.map((r) => ({
        ...r,
        memoryTitle: memMap.get(r.memoryId) || 'Memory',
      })),
    });
  } catch {
    return res.status(500).json({ error: 'Failed to load reminders.' });
  }
});

router.post('/reminders', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const schema = z.object({
      memoryId: z.string().min(1),
      title: z.string().min(1).max(200),
      remindAt: z.string().min(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid reminder payload.' });
    }
    const reminder = await createUserReminder(req.user!.id, parsed.data);
    return res.status(201).json({ reminder });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to create reminder.';
    return res.status(400).json({ error: msg });
  }
});

router.patch('/reminders/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const isCompleted = Boolean(req.body.isCompleted);
    const updated = await updateUserReminder(req.user!.id, String(req.params.id), isCompleted);
    if (!updated) return res.status(404).json({ error: 'Reminder not found.' });
    return res.json({ reminder: updated });
  } catch {
    return res.status(500).json({ error: 'Failed to update reminder.' });
  }
});

router.delete('/reminders/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const deleted = await deleteUserReminder(req.user!.id, String(req.params.id));
    if (!deleted) return res.status(404).json({ error: 'Reminder not found.' });
    return res.json({ success: true });
  } catch {
    return res.status(500).json({ error: 'Failed to delete reminder.' });
  }
});

// ------------------------------------------------------------------
// USER DATA EXPORT (JSON)
// ------------------------------------------------------------------
router.get('/export', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const [memories, connections, reminders] = await Promise.all([
      listUserMemories(req.user!.id),
      listUserConnections(req.user!.id),
      listUserReminders(req.user!.id),
    ]);

    const payload = {
      exportedAt: new Date().toISOString(),
      application: 'MemoryMap AI',
      memories: memories.map((m) => stripEmbedding(m, null)),
      connections,
      reminders,
    };

    res.setHeader('Content-Disposition', 'attachment; filename="memorymap-export.json"');
    res.setHeader('Content-Type', 'application/json');
    return res.send(JSON.stringify(payload, null, 2));
  } catch {
    return res.status(500).json({ error: 'Failed to export memories.' });
  }
});

export default router;
