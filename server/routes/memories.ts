import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { serverConfig } from '../config.js';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth.js';
import { analyzeMemoryInput } from '../services/aiService.js';
import {
  createMemory,
  deleteMemory,
  getSignedFileUrl,
  getUserMemoryById,
  listUserConnections,
  listUserMemories,
  resolveLocalFilePath,
  updateMemory,
} from '../services/storeService.js';
import { MemoryCategory, MemoryRecord } from '../types.js';

const router = Router();

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/ogg',
  'audio/webm',
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'text/plain',
  'text/markdown',
  'text/csv',
  'application/json',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: serverConfig.maxFileSizeBytes },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype) || /\.(txt|md|jpg|jpeg|png|pdf|mp3|wav|mp4|webm)$/i.test(file.originalname)) {
      cb(null, true);
    } else {
      cb(new Error(`Unsupported file type: ${file.mimetype}. Allowed: JPG, PNG, PDF, MP3, WAV, MP4, WEBM, TXT.`));
    }
  },
});

function sanitizeMemoryForClient(m: MemoryRecord, fileUrl: string | null) {
  const { embedding: _, ...rest } = m;
  return { ...rest, fileUrl };
}

function parseJsonArray<T>(val: unknown, fallback: T[]): T[] {
  if (Array.isArray(val)) return val as T[];
  if (typeof val === 'string' && val.trim()) {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed : fallback;
    } catch {
      return val
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean) as unknown as T[];
    }
  }
  return fallback;
}

router.get('/', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const memories = await listUserMemories(req.user!.id);
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const favorite = req.query.favorite === 'true';

    const filtered = memories.filter((m) => {
      if (category && category !== 'all' && m.category !== category) return false;
      if (favorite && !m.isFavorite) return false;
      return true;
    });

    const enriched = await Promise.all(
      filtered.map(async (m) => {
        const url = await getSignedFileUrl(req.user!.id, m);
        return sanitizeMemoryForClient(m, url);
      })
    );

    return res.json({ memories: enriched });
  } catch {
    return res.status(500).json({ error: 'Failed to load memories.' });
  }
});

router.post('/analyze', requireAuth, upload.single('file'), async (req: AuthenticatedRequest, res) => {
  try {
    const title = typeof req.body.title === 'string' ? req.body.title : undefined;
    const description = typeof req.body.description === 'string' ? req.body.description : undefined;
    const rawText = typeof req.body.rawText === 'string' ? req.body.rawText : undefined;

    const analysis = await analyzeMemoryInput({
      file: req.file,
      title,
      description,
      rawText,
    });

    return res.json({ analysis });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to analyze memory.';
    return res.status(400).json({ error: msg });
  }
});

router.post('/', requireAuth, upload.single('file'), async (req: AuthenticatedRequest, res) => {
  try {
    const validCategories: MemoryCategory[] = [
      'photo',
      'video',
      'voice_note',
      'document',
      'event',
      'personal_note',
      'project',
      'person',
    ];

    const title = String(req.body.title || '').trim();
    if (!title) {
      return res.status(400).json({ error: 'Memory title is required.' });
    }

    const categoryRaw = String(req.body.category || 'personal_note') as MemoryCategory;
    const category: MemoryCategory = validCategories.includes(categoryRaw) ? categoryRaw : 'personal_note';

    const tags = parseJsonArray<string>(req.body.tags, []);
    const topics = parseJsonArray<string>(req.body.topics, []);
    const people = parseJsonArray<string>(req.body.people, []);
    const importantDates = parseJsonArray<{ label: string; date: string }>(req.body.importantDates, []);

    const { memory, newConnections } = await createMemory(req.user!.id, {
      title,
      description: String(req.body.description || ''),
      category,
      aiSummary: String(req.body.aiSummary || req.body.description || title),
      extractedText: String(req.body.extractedText || ''),
      tags,
      topics,
      people,
      location: typeof req.body.location === 'string' ? req.body.location : undefined,
      importantDates,
      memoryDate: typeof req.body.memoryDate === 'string' ? req.body.memoryDate : undefined,
      isFavorite: req.body.isFavorite === 'true' || req.body.isFavorite === true,
      aiConfirmed: req.body.aiConfirmed !== 'false' && req.body.aiConfirmed !== false,
      file: req.file,
    });

    const url = await getSignedFileUrl(req.user!.id, memory);
    return res.status(201).json({
      memory: sanitizeMemoryForClient(memory, url),
      newConnections,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to save memory.';
    return res.status(400).json({ error: msg });
  }
});

router.get('/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const memory = await getUserMemoryById(req.user!.id, String(req.params.id));
    if (!memory) {
      return res.status(404).json({ error: 'Memory not found.' });
    }
    const [fileUrl, connections, allMemories] = await Promise.all([
      getSignedFileUrl(req.user!.id, memory),
      listUserConnections(req.user!.id),
      listUserMemories(req.user!.id),
    ]);

    const related = connections
      .filter((c) => c.sourceMemoryId === memory.id || c.targetMemoryId === memory.id)
      .map((c) => {
        const peerId = c.sourceMemoryId === memory.id ? c.targetMemoryId : c.sourceMemoryId;
        const peer = allMemories.find((m) => m.id === peerId);
        return peer
          ? {
              connection: c,
              memory: sanitizeMemoryForClient(peer, null),
            }
          : null;
      })
      .filter(Boolean);

    return res.json({
      memory: sanitizeMemoryForClient(memory, fileUrl),
      related,
    });
  } catch {
    return res.status(500).json({ error: 'Failed to load memory details.' });
  }
});

router.get('/:id/file', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const memory = await getUserMemoryById(req.user!.id, String(req.params.id));
    if (!memory || !memory.filePath) {
      return res.status(404).json({ error: 'File not found.' });
    }
    const localPath = resolveLocalFilePath(req.user!.id, memory.filePath);
    if (!localPath) {
      const signed = await getSignedFileUrl(req.user!.id, memory);
      if (signed && signed.startsWith('http')) {
        return res.redirect(signed);
      }
      return res.status(404).json({ error: 'Stored file not found.' });
    }
    if (memory.fileMime) {
      res.setHeader('Content-Type', memory.fileMime);
    }
    return res.sendFile(localPath);
  } catch {
    return res.status(500).json({ error: 'Unable to retrieve file.' });
  }
});

router.patch('/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const schema = z.object({
      title: z.string().min(1).max(200).optional(),
      description: z.string().max(4000).optional(),
      category: z
        .enum(['photo', 'video', 'voice_note', 'document', 'event', 'personal_note', 'project', 'person'])
        .optional(),
      aiSummary: z.string().max(2000).optional(),
      extractedText: z.string().max(15000).optional(),
      tags: z.array(z.string()).optional(),
      topics: z.array(z.string()).optional(),
      people: z.array(z.string()).optional(),
      location: z.string().nullable().optional(),
      memoryDate: z.string().optional(),
      isFavorite: z.boolean().optional(),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update payload.' });
    }

    const updated = await updateMemory(req.user!.id, String(req.params.id), {
      ...parsed.data,
      location: parsed.data.location === null ? undefined : parsed.data.location,
    });
    if (!updated) {
      return res.status(404).json({ error: 'Memory not found.' });
    }
    const url = await getSignedFileUrl(req.user!.id, updated);
    return res.json({ memory: sanitizeMemoryForClient(updated, url) });
  } catch {
    return res.status(500).json({ error: 'Failed to update memory.' });
  }
});

router.delete('/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const deleted = await deleteMemory(req.user!.id, String(req.params.id));
    if (!deleted) {
      return res.status(404).json({ error: 'Memory not found.' });
    }
    return res.json({ success: true });
  } catch {
    return res.status(500).json({ error: 'Failed to delete memory.' });
  }
});

export default router;
