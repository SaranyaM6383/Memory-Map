import { GoogleGenAI } from '@google/genai';
import { createRequire } from 'module';
import { serverConfig, systemCapabilities } from '../config.js';
import { ImportantDate, MemoryCategory, MemoryConnectionRecord, MemoryRecord } from '../types.js';

const require = createRequire(import.meta.url);
// pdf-parse has CommonJS export
const pdfParse: (dataBuffer: Buffer) => Promise<{ text: string; numpages: number }> = require('pdf-parse');

const genAI = serverConfig.geminiApiKey
  ? new GoogleGenAI({ apiKey: serverConfig.geminiApiKey })
  : null;

const MULTILINGUAL_SYNONYMS: Record<string, string[]> = {
  // Tamil script & Tanglish -> English/related concepts
  'பிறந்தநாள்': ['birthday', 'piranthanaal', 'celebration', 'amma'],
  piranthanaal: ['birthday', 'பிறந்தநாள்', 'celebration'],
  pirandhanaal: ['birthday', 'பிறந்தநாள்', 'celebration'],
  birthday: ['பிறந்தநாள்', 'piranthanaal', 'celebration', 'cake'],
  'பயணம்': ['travel', 'trip', 'place', 'visited', 'payanam', 'kodaikanal', 'pondicherry'],
  payanam: ['travel', 'trip', 'place', 'visited', 'பயணம்'],
  sutrula: ['travel', 'trip', 'place', 'visited'],
  oor: ['place', 'visited', 'location', 'kodaikanal', 'pondicherry'],
  'புகைப்படம்': ['photo', 'photos', 'pugaipadam', 'image'],
  pugaipadam: ['photo', 'photos', 'image', 'புகைப்படம்'],
  padam: ['photo', 'image', 'video'],
  'குரல்': ['voice', 'voice_note', 'audio', 'recording', 'kural'],
  kural: ['voice', 'voice_note', 'audio', 'recording', 'குரல்'],
  'கல்லூரி': ['college', 'kalloori', 'capstone', 'project'],
  kalloori: ['college', 'capstone', 'project', 'கல்லூரி'],
  thittam: ['project', 'capstone'],
  'வேலை': ['job', 'career', 'resume', 'application', 'velai', 'interview'],
  velai: ['job', 'career', 'resume', 'application', 'வேலை'],
  'படிப்பு': ['study', 'notes', 'java', 'padippu', 'document'],
  padippu: ['study', 'notes', 'java', 'படிப்பு'],
  kurippu: ['notes', 'personal_note', 'document'],
  'குறிப்பு': ['notes', 'personal_note', 'document'],
  'நினைவுகள்': ['memories', 'memory', 'ninaivugal', 'story', 'journal'],
  ninaivugal: ['memories', 'memory', 'நினைவுகள்', 'story'],
  'அம்மா': ['amma', 'mother', 'family', 'meenakshi'],
  amma: ['அம்மா', 'mother', 'family', 'meenakshi'],
  'நண்பர்கள்': ['friends', 'nanbargal', 'karthik', 'priya', 'vikram'],
  nanbargal: ['friends', 'நண்பர்கள்', 'karthik', 'priya', 'vikram'],
  varusham: ['year', 'last year'],
  pona: ['last', 'previous'],
};

const QUERY_STOP_WORDS = new Set([
  'the', 'and', 'for', 'are', 'you', 'your', 'this', 'that', 'with', 'from', 'have', 'been',
  'were', 'was', 'what', 'when', 'where', 'who', 'which', 'how', 'why', 'show', 'find', 'give',
  'tell', 'about', 'related', 'does', 'did', 'mine', 'can', 'could', 'would', 'should', 'into',
  'there', 'their', 'they', 'some', 'any', 'all', 'the', 'name',
]);

export function expandMultilingualTokens(input: string): string[] {
  const cleaned = input
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !QUERY_STOP_WORDS.has(t));

  const expanded = new Set<string>(cleaned);
  for (const token of cleaned) {
    const mapped = MULTILINGUAL_SYNONYMS[token];
    if (mapped) {
      for (const m of mapped) {
        expanded.add(m.toLowerCase());
      }
    }
  }
  return Array.from(expanded);
}

function hashToken(str: string, dims: number): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % dims;
}

export function generateLocalEmbedding(text: string, dims = 256): number[] {
  const vec = new Array<number>(dims).fill(0);
  const tokens = expandMultilingualTokens(text);

  for (const tok of tokens) {
    const idx = hashToken(tok, dims);
    vec[idx] += 1.5;
    if (tok.length >= 3) {
      for (let i = 0; i <= tok.length - 3; i++) {
        const tri = tok.slice(i, i + 3);
        vec[hashToken(`tri:${tri}`, dims)] += 0.45;
      }
    }
  }

  let norm = 0;
  for (let i = 0; i < dims; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm) || 1;
  return vec.map((v) => Number((v / norm).toFixed(6)));
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom === 0 ? 0 : dot / denom;
}

export async function generateMemoryEmbedding(memory: {
  title: string;
  description: string;
  aiSummary: string;
  extractedText: string;
  tags: string[];
  topics: string[];
  people: string[];
  location?: string | null;
  category: string;
}): Promise<number[]> {
  const combined = [
    memory.title,
    memory.category,
    memory.description,
    memory.aiSummary,
    memory.extractedText,
    memory.tags.join(' '),
    memory.topics.join(' '),
    memory.people.join(' '),
    memory.location || '',
  ]
    .filter(Boolean)
    .join('\n');

  if (genAI && systemCapabilities.geminiConfigured) {
    try {
      const response = await genAI.models.embedContent({
        model: serverConfig.geminiEmbeddingModel,
        contents: combined.slice(0, 8000),
      });
      const values = response.embeddings?.[0]?.values;
      if (values && values.length > 0) {
        return values;
      }
    } catch (err) {
      console.warn('[AI] Gemini embedding failed, falling back to local embedding:', err);
    }
  }

  return generateLocalEmbedding(combined);
}

export async function generateQueryEmbedding(query: string, useGeminiDims = false): Promise<number[]> {
  if (useGeminiDims && genAI && systemCapabilities.geminiConfigured) {
    try {
      const response = await genAI.models.embedContent({
        model: serverConfig.geminiEmbeddingModel,
        contents: query,
      });
      const values = response.embeddings?.[0]?.values;
      if (values && values.length > 0) return values;
    } catch (err) {
      console.warn('[AI] Gemini query embedding failed, falling back to local:', err);
    }
  }
  return generateLocalEmbedding(query);
}

export interface AnalyzedMetadata {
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

function inferCategoryFromMimeAndText(mime?: string, fileName?: string, text = ''): MemoryCategory {
  const lowerName = (fileName || '').toLowerCase();
  const lowerText = text.toLowerCase();

  if (mime?.startsWith('image/')) return 'photo';
  if (mime?.startsWith('video/')) return 'video';
  if (mime?.startsWith('audio/')) return 'voice_note';
  if (mime === 'application/pdf' || lowerName.endsWith('.pdf')) return 'document';
  if (lowerText.includes('project') || lowerText.includes('architecture') || lowerText.includes('milestone')) {
    return 'project';
  }
  if (lowerText.includes('meetup') || lowerText.includes('conference') || lowerText.includes('birthday')) {
    return 'event';
  }
  if (mime?.startsWith('text/') || lowerName.endsWith('.txt') || lowerName.endsWith('.md')) {
    return 'personal_note';
  }
  return 'personal_note';
}

function extractImportantDatesFromText(text: string): ImportantDate[] {
  const results: ImportantDate[] = [];
  const isoMatches = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/g) || [];
  for (const d of isoMatches.slice(0, 3)) {
    results.push({ label: 'Extracted Date', date: d });
  }
  return results;
}

function deriveLocalTags(text: string, fileName?: string): string[] {
  const stopWords = new Set([
    'this', 'that', 'with', 'from', 'have', 'been', 'were', 'their', 'about', 'there',
    'which', 'would', 'could', 'should', 'into', 'after', 'before', 'memory', 'notes',
    'file', 'document', 'the', 'and', 'for', 'are', 'you', 'your',
  ]);
  const raw = `${fileName || ''} ${text}`
    .toLowerCase()
    .replace(/\.[^.]+$/, '')
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !stopWords.has(w));

  const freq = new Map<string, number>();
  for (const w of raw) freq.set(w, (freq.get(w) || 0) + 1);
  return Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([w]) => w);
}

export async function analyzeMemoryInput(params: {
  file?: Express.Multer.File;
  title?: string;
  description?: string;
  rawText?: string;
}): Promise<AnalyzedMetadata> {
  const { file, title, description, rawText } = params;
  let extractedText = (rawText || '').trim();

  // Extract local text for TXT and PDF files so it is always authentic
  if (file) {
    if (file.mimetype.startsWith('text/') || /\.(txt|md|csv|json)$/i.test(file.originalname)) {
      extractedText = [extractedText, file.buffer.toString('utf8').slice(0, 12000)].filter(Boolean).join('\n');
    } else if (file.mimetype === 'application/pdf' || /\.pdf$/i.test(file.originalname)) {
      try {
        const parsed = await pdfParse(file.buffer);
        if (parsed.text?.trim()) {
          extractedText = [extractedText, parsed.text.trim().slice(0, 12000)].filter(Boolean).join('\n');
        }
      } catch (err) {
        console.warn('[AI] Local PDF text parse failed:', err);
      }
    }
  }

  // If Gemini API is configured, run real multimodal analysis
  if (genAI && systemCapabilities.geminiConfigured) {
    try {
      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
        {
          text: `You are MemoryMap AI's personal memory analyzer. Inspect the attached file and user text, and return ONLY valid JSON with these exact keys:
{
  "suggestedTitle": "concise human title",
  "suggestedCategory": "one of: photo | video | voice_note | document | event | personal_note | project | person",
  "aiSummary": "2 sentence warm, accurate summary based ONLY on observed content",
  "extractedText": "OCR text, document text, or audio speech transcript if applicable",
  "tags": ["up to 6 lowercase tags"],
  "topics": ["1 to 3 high-level life/knowledge topics"],
  "people": ["any people names explicitly present"],
  "location": "explicit location if present, else empty string",
  "importantDates": [{"label": "event label", "date": "YYYY-MM-DD"}]
}
User title hint: ${title || ''}
User description: ${description || ''}
Already extracted text: ${extractedText.slice(0, 4000)}`,
        },
      ];

      if (file && file.buffer.length <= 15 * 1024 * 1024) {
        const supportedInline =
          file.mimetype.startsWith('image/') ||
          file.mimetype.startsWith('audio/') ||
          file.mimetype.startsWith('video/') ||
          file.mimetype === 'application/pdf';
        if (supportedInline) {
          parts.push({
            inlineData: {
              mimeType: file.mimetype,
              data: file.buffer.toString('base64'),
            },
          });
        }
      }

      const result = await genAI.models.generateContent({
        model: serverConfig.geminiChatModel,
        contents: parts,
      });

      const raw = result.text || '';
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        const validCats: MemoryCategory[] = [
          'photo',
          'video',
          'voice_note',
          'document',
          'event',
          'personal_note',
          'project',
          'person',
        ];
        const cat = validCats.includes(parsed.suggestedCategory)
          ? parsed.suggestedCategory
          : inferCategoryFromMimeAndText(file?.mimetype, file?.originalname, extractedText);

        return {
          suggestedTitle: parsed.suggestedTitle || title || file?.originalname || 'Untitled Memory',
          suggestedCategory: cat,
          aiSummary: parsed.aiSummary || description || 'Analyzed with Gemini AI.',
          extractedText: parsed.extractedText || extractedText,
          tags: Array.isArray(parsed.tags) ? parsed.tags.slice(0, 8) : [],
          topics: Array.isArray(parsed.topics) ? parsed.topics.slice(0, 4) : [],
          people: Array.isArray(parsed.people) ? parsed.people : [],
          location: typeof parsed.location === 'string' ? parsed.location : '',
          importantDates: Array.isArray(parsed.importantDates) ? parsed.importantDates : [],
          analysisProvider: 'gemini',
        };
      }
    } catch (err) {
      console.warn('[AI] Gemini multimodal analysis failed, using local extractor:', err);
    }
  }

  // Transparent local deterministic extractor (when Gemini key is absent or unavailable)
  const combinedText = [title, description, extractedText].filter(Boolean).join(' ');
  const suggestedCategory = inferCategoryFromMimeAndText(file?.mimetype, file?.originalname, combinedText);
  const cleanFileName = file?.originalname?.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
  const suggestedTitle = title?.trim() || cleanFileName || 'Captured Personal Memory';

  const summarySnippet = extractedText
    ? extractedText.slice(0, 220).replace(/\s+/g, ' ').trim() + (extractedText.length > 220 ? '...' : '')
    : description?.trim() ||
      (file
        ? `Uploaded ${file.mimetype} file (${file.originalname}, ${(file.size / 1024).toFixed(1)} KB). Review or edit metadata before saving.`
        : 'Personal note ready for tagging and connection mapping.');

  const tags = deriveLocalTags(combinedText, file?.originalname);
  const topics: string[] = [];
  if (suggestedCategory === 'photo' || suggestedCategory === 'video') topics.push('Visual Memories');
  if (suggestedCategory === 'document' || suggestedCategory === 'project') topics.push('Knowledge & Work');
  if (suggestedCategory === 'voice_note' || suggestedCategory === 'personal_note') topics.push('Thoughts & Voice');
  if (topics.length === 0) topics.push('Life Archive');

  return {
    suggestedTitle,
    suggestedCategory,
    aiSummary: summarySnippet,
    extractedText,
    tags: tags.length > 0 ? tags : [suggestedCategory],
    topics,
    people: [],
    location: '',
    importantDates: extractImportantDatesFromText(combinedText),
    analysisProvider: 'local-extractor',
  };
}

export function detectMemoryConnections(
  newMemory: MemoryRecord,
  existingMemories: MemoryRecord[],
  userId: string
): MemoryConnectionRecord[] {
  const connections: MemoryConnectionRecord[] = [];
  const createdAt = new Date().toISOString();

  for (const other of existingMemories) {
    if (other.id === newMemory.id) continue;

    const sharedPeople = newMemory.people.filter((p) =>
      other.people.some((op) => op.toLowerCase() === p.toLowerCase())
    );
    const sharedTopics = newMemory.topics.filter((t) =>
      other.topics.some((ot) => ot.toLowerCase() === t.toLowerCase())
    );
    const sharedTags = newMemory.tags.filter((t) =>
      other.tags.some((ot) => ot.toLowerCase() === t.toLowerCase())
    );

    const sameLocation =
      Boolean(newMemory.location && other.location) &&
      newMemory.location!.toLowerCase().trim() === other.location!.toLowerCase().trim();

    let sim = 0;
    if (newMemory.embedding && other.embedding && newMemory.embedding.length === other.embedding.length) {
      sim = cosineSimilarity(newMemory.embedding, other.embedding);
    }

    let relationshipType: MemoryConnectionRecord['relationshipType'] | null = null;
    let reason = '';
    let strength = 0;

    if (sharedPeople.length > 0) {
      relationshipType = 'shared_person';
      reason = `Both memories involve ${sharedPeople.join(', ')}.`;
      strength = Math.min(0.95, 0.78 + sharedPeople.length * 0.08);
    } else if (sameLocation) {
      relationshipType = 'location';
      reason = `Both memories took place in ${newMemory.location}.`;
      strength = 0.82;
    } else if (sharedTags.length >= 2 || (sharedTopics.length > 0 && sharedTags.length >= 1)) {
      relationshipType = newMemory.category === 'project' || other.category === 'project' ? 'project_context' : 'shared_topic';
      const overlap = [...new Set([...sharedTags, ...sharedTopics])].slice(0, 3);
      reason = `Connected through shared themes: ${overlap.join(', ')}.`;
      strength = Math.min(0.92, 0.68 + overlap.length * 0.07);
    } else if (sim >= 0.48) {
      relationshipType = 'semantic';
      reason = `Semantically related concepts and context (${Math.round(sim * 100)}% similarity).`;
      strength = Number(Math.min(0.9, sim).toFixed(2));
    }

    if (relationshipType) {
      connections.push({
        id: `conn-${newMemory.id.slice(0, 8)}-${other.id.slice(0, 8)}`,
        userId,
        sourceMemoryId: newMemory.id,
        targetMemoryId: other.id,
        relationshipType,
        reason,
        strength,
        createdAt,
      });
    }
  }

  return connections.sort((a, b) => b.strength - a.strength).slice(0, 5);
}

export interface RankedSearchHit {
  memory: MemoryRecord;
  score: number;
  matchType: 'semantic' | 'keyword' | 'multilingual' | 'date_filter' | 'category_filter';
  matchReason: string;
}

export async function searchMemoriesIntelligent(params: {
  query: string;
  memories: MemoryRecord[];
  category?: string;
  dateFrom?: string;
  dateTo?: string;
}): Promise<RankedSearchHit[]> {
  const { query, memories, category, dateFrom, dateTo } = params;
  const trimmed = query.trim();
  const hasTamilChars = /[\u0B80-\u0BFF]/.test(trimmed);
  const queryTokens = expandMultilingualTokens(trimmed);

  // Detect natural language year hints (e.g., "last year" relative to 2026 -> 2025, or explicit 2024/2025/2026)
  const explicitYearMatch = trimmed.match(/\b(20\d{2})\b/);
  const asksLastYear = /\b(last year|pona varusham|கடந்த வருடம்)\b/i.test(trimmed);
  const inferredYear = explicitYearMatch ? explicitYearMatch[1] : asksLastYear ? '2025' : null;

  const queryVec = trimmed ? generateLocalEmbedding(trimmed) : [];
  const geminiQueryVec =
    trimmed && systemCapabilities.geminiConfigured ? await generateQueryEmbedding(trimmed, true) : null;

  const hits: RankedSearchHit[] = [];

  for (const m of memories) {
    if (category && category !== 'all' && m.category !== category) continue;

    const memDate = new Date(m.memoryDate);
    if (dateFrom && memDate < new Date(dateFrom)) continue;
    if (dateTo && memDate > new Date(`${dateTo}T23:59:59.999Z`)) continue;

    if (!trimmed) {
      hits.push({
        memory: m,
        score: 0.75,
        matchType: category && category !== 'all' ? 'category_filter' : 'date_filter',
        matchReason:
          category && category !== 'all'
            ? `Filtered by category "${m.category.replace('_', ' ')}".`
            : 'Matched active date range filter.',
      });
      continue;
    }

    const haystack = [
      m.title,
      m.description,
      m.aiSummary,
      m.extractedText,
      m.tags.join(' '),
      m.topics.join(' '),
      m.people.join(' '),
      m.location || '',
      m.category.replace('_', ' '),
    ]
      .join(' ')
      .toLowerCase();

    const matchedTokens: string[] = [];
    for (const tok of queryTokens) {
      if (tok.length >= 2 && haystack.includes(tok)) {
        matchedTokens.push(tok);
      }
    }

    let semanticScore = 0;
    if (geminiQueryVec && m.embedding && m.embedding.length === geminiQueryVec.length) {
      semanticScore = cosineSimilarity(geminiQueryVec, m.embedding);
    } else {
      const memLocalVec =
        m.embedding && m.embedding.length === queryVec.length
          ? m.embedding
          : generateLocalEmbedding(haystack);
      semanticScore = cosineSimilarity(queryVec, memLocalVec);
    }

    let yearBonus = 0;
    if (inferredYear && m.memoryDate.startsWith(inferredYear)) {
      yearBonus = 0.22;
    }

    const tokenCoverage = queryTokens.length > 0 ? matchedTokens.length / Math.min(queryTokens.length, 5) : 0;
    const totalScore = Math.min(0.99, semanticScore * 0.55 + Math.min(1, tokenCoverage) * 0.45 + yearBonus);

    if (matchedTokens.length > 0 || semanticScore >= 0.42) {
      const isMultilingual =
        hasTamilChars ||
        queryTokens.some((t) => Boolean(MULTILINGUAL_SYNONYMS[t]));

      const reasonParts: string[] = [];
      if (matchedTokens.length > 0) {
        reasonParts.push(`Matched keywords: ${[...new Set(matchedTokens)].slice(0, 4).join(', ')}`);
      }
      if (inferredYear && m.memoryDate.startsWith(inferredYear)) {
        reasonParts.push(`Occurred in ${inferredYear}`);
      }
      if (semanticScore >= 0.25) {
        reasonParts.push(`Semantic alignment (${Math.round(semanticScore * 100)}%)`);
      }

      hits.push({
        memory: m,
        score: Number(totalScore.toFixed(3)),
        matchType: isMultilingual ? 'multilingual' : matchedTokens.length > 0 ? 'keyword' : 'semantic',
        matchReason: reasonParts.join(' · ') || 'Matched semantic context across title and summary.',
      });
    }
  }

  return hits.sort((a, b) => b.score - a.score);
}

export async function answerMemoryQuestion(params: {
  question: string;
  memories: MemoryRecord[];
  history: { role: 'user' | 'assistant'; content: string }[];
}): Promise<{
  answer: string;
  referencedMemories: MemoryRecord[];
  unavailable: boolean;
}> {
  const { question, memories, history } = params;

  const ranked = await searchMemoriesIntelligent({ query: question, memories });
  const topHits = ranked.filter((r) => r.score >= 0.3).slice(0, 4);

  if (topHits.length === 0) {
    return {
      answer:
        "I searched your saved memories, but I couldn't find any stored photo, note, recording, or document that answers this question. Try capturing a memory about it or rephrasing with a person, place, or topic from your vault.",
      referencedMemories: [],
      unavailable: true,
    };
  }

  const referencedMemories = topHits.map((h) => h.memory);

  if (genAI && systemCapabilities.geminiConfigured) {
    try {
      const contextBlocks = topHits
        .map(
          ({ memory, matchReason }, i) =>
            `[Memory ${i + 1}]
Title: ${memory.title}
Category: ${memory.category}
Date: ${memory.memoryDate.slice(0, 10)}
Location: ${memory.location || 'N/A'}
People: ${memory.people.join(', ') || 'N/A'}
Summary: ${memory.aiSummary}
Extracted Text: ${memory.extractedText}
Match Reason: ${matchReason}`
        )
        .join('\n\n');

      const recentHistory = history
        .slice(-6)
        .map((h) => `${h.role === 'user' ? 'User' : 'Assistant'}: ${h.content}`)
        .join('\n');

      const prompt = `You are MemoryMap AI, a grounded personal memory assistant.
RULES:
1. Answer ONLY using facts explicitly present in the Retrieved Memories below.
2. NEVER invent dates, places, names, or events that are not in the retrieved memories.
3. If the retrieved memories only partially answer the question, state clearly what is available and what is missing.
4. Support English, Tamil, and Tanglish naturally matching the user's question language when helpful.
5. Keep the response warm, concise, and cite the memory titles.

Conversation History:
${recentHistory || 'None'}

Retrieved Memories:
${contextBlocks}

User Question: ${question}`;

      const result = await genAI.models.generateContent({
        model: serverConfig.geminiChatModel,
        contents: prompt,
      });

      const answer = result.text?.trim();
      if (answer) {
        return {
          answer,
          referencedMemories,
          unavailable: false,
        };
      }
    } catch (err) {
      console.warn('[AI] Gemini chat generation failed, falling back to grounded local response:', err);
    }
  }

  // Deterministic grounded summary strictly from topHits (never fabricates)
  const primary = topHits[0].memory;
  const dateFormatted = new Date(primary.memoryDate).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const bullets = topHits.map((hit) => {
    const m = hit.memory;
    const d = new Date(m.memoryDate).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
    const loc = m.location ? ` (${m.location})` : '';
    return `• **${m.title}** — ${d}${loc}: ${m.aiSummary}`;
  });

  const answer = `Based strictly on your saved memories, here is what I found:\n\n${bullets.join('\n')}\n\nMost relevant match: **${primary.title}** (${dateFormatted}). Click any source card below to inspect the full memory and original file.`;

  return {
    answer,
    referencedMemories,
    unavailable: false,
  };
}
