import { motion } from 'framer-motion';
import {
  Check,
  FileText,
  GitBranch,
  Loader2,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { AnalyzedMetadataResponse, api } from '../lib/api';
import { CATEGORY_LIST } from '../lib/categories';
import { MemoryCategory, MemoryConnection } from '../types/memory';

interface DraftQueueItem {
  localId: string;
  file?: File;
  previewUrl?: string;
  title: string;
  description: string;
  category: MemoryCategory;
  aiSummary: string;
  extractedText: string;
  tagsText: string;
  topicsText: string;
  peopleText: string;
  location: string;
  memoryDate: string;
  importantDates: { label: string; date: string }[];
  analysisProvider?: 'gemini' | 'local-extractor';
  analyzing: boolean;
  analyzed: boolean;
  saving: boolean;
  saved: boolean;
  progress: number;
  error?: string;
  newConnections?: MemoryConnection[];
}

export function CapturePage() {
  const { capabilities } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [queue, setQueue] = useState<DraftQueueItem[]>([]);

  // Quick Note Builder (no file required)
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [noteDate, setNoteDate] = useState(new Date().toISOString().slice(0, 10));

  const analyzeFileDraft = async (draft: DraftQueueItem) => {
    setQueue((prev) =>
      prev.map((q) => (q.localId === draft.localId ? { ...q, analyzing: true, progress: 45, error: undefined } : q))
    );

    try {
      const fd = new FormData();
      if (draft.file) fd.append('file', draft.file);
      if (draft.title) fd.append('title', draft.title);
      if (draft.description) fd.append('description', draft.description);
      if (draft.extractedText) fd.append('rawText', draft.extractedText);

      const res = await api.analyzeMemory(fd);
      const a: AnalyzedMetadataResponse = res.analysis;

      setQueue((prev) =>
        prev.map((q) =>
          q.localId === draft.localId
            ? {
                ...q,
                title: a.suggestedTitle,
                category: a.suggestedCategory,
                aiSummary: a.aiSummary,
                extractedText: a.extractedText,
                tagsText: a.tags.join(', '),
                topicsText: a.topics.join(', '),
                peopleText: a.people.join(', '),
                location: a.location,
                importantDates: a.importantDates,
                analysisProvider: a.analysisProvider,
                analyzing: false,
                analyzed: true,
                progress: 100,
              }
            : q
        )
      );
    } catch (err) {
      setQueue((prev) =>
        prev.map((q) =>
          q.localId === draft.localId
            ? {
                ...q,
                analyzing: false,
                progress: 0,
                error: err instanceof Error ? err.message : 'Analysis failed.',
              }
            : q
        )
      );
    }
  };

  const enqueueFiles = (files: FileList | File[]) => {
    const arr = Array.from(files);
    const created: DraftQueueItem[] = arr.map((file) => {
      const previewUrl =
        file.type.startsWith('image/') || file.type.startsWith('audio/') || file.type.startsWith('video/')
          ? URL.createObjectURL(file)
          : undefined;
      return {
        localId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        previewUrl,
        title: file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '),
        description: '',
        category: 'personal_note',
        aiSummary: '',
        extractedText: '',
        tagsText: '',
        topicsText: '',
        peopleText: '',
        location: '',
        memoryDate: new Date().toISOString().slice(0, 10),
        importantDates: [],
        analyzing: true,
        analyzed: false,
        saving: false,
        saved: false,
        progress: 25,
      };
    });

    setQueue((prev) => [...created, ...prev]);
    created.forEach((d) => analyzeFileDraft(d));
  };

  const handleAddTextNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() && !noteBody.trim()) return;
    const draft: DraftQueueItem = {
      localId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: noteTitle.trim() || 'Personal Note',
      description: noteBody.trim().slice(0, 240),
      category: 'personal_note',
      aiSummary: '',
      extractedText: noteBody.trim(),
      tagsText: '',
      topicsText: '',
      peopleText: '',
      location: '',
      memoryDate: noteDate,
      importantDates: [],
      analyzing: true,
      analyzed: false,
      saving: false,
      saved: false,
      progress: 30,
    };
    setQueue((prev) => [draft, ...prev]);
    setNoteTitle('');
    setNoteBody('');
    analyzeFileDraft(draft);
  };

  const updateDraft = (localId: string, patch: Partial<DraftQueueItem>) => {
    setQueue((prev) => prev.map((q) => (q.localId === localId ? { ...q, ...patch } : q)));
  };

  const removeDraft = (localId: string) => {
    setQueue((prev) => prev.filter((q) => q.localId !== localId));
  };

  const handleConfirmSave = async (draft: DraftQueueItem) => {
    if (!draft.title.trim()) {
      updateDraft(draft.localId, { error: 'Please provide a title before saving.' });
      return;
    }
    updateDraft(draft.localId, { saving: true, error: undefined });

    try {
      const fd = new FormData();
      if (draft.file) fd.append('file', draft.file);
      fd.append('title', draft.title.trim());
      fd.append('description', draft.description.trim());
      fd.append('category', draft.category);
      fd.append('aiSummary', draft.aiSummary.trim());
      fd.append('extractedText', draft.extractedText.trim());
      fd.append(
        'tags',
        JSON.stringify(
          draft.tagsText
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
        )
      );
      fd.append(
        'topics',
        JSON.stringify(
          draft.topicsText
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
        )
      );
      fd.append(
        'people',
        JSON.stringify(
          draft.peopleText
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
        )
      );
      fd.append('location', draft.location.trim());
      fd.append('memoryDate', draft.memoryDate ? new Date(draft.memoryDate).toISOString() : new Date().toISOString());
      fd.append('importantDates', JSON.stringify(draft.importantDates));
      fd.append('aiConfirmed', 'true');

      const res = await api.createMemory(fd);
      updateDraft(draft.localId, {
        saving: false,
        saved: true,
        newConnections: res.newConnections,
      });
    } catch (err) {
      updateDraft(draft.localId, {
        saving: false,
        error: err instanceof Error ? err.message : 'Save failed.',
      });
    }
  };

  return (
    <div className="space-y-7">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
            Smart Memory Capture
          </h1>
          <p className="mt-1 text-sm text-slate-300/85">
            Upload photos, PDFs, voice notes, videos, or text. Review AI-extracted metadata before saving.
          </p>
        </div>
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#8B5CF6]/35 bg-[#8B5CF6]/15 px-3 py-1 text-xs text-[#C4B5FD]">
          <Sparkles className="h-3.5 w-3.5" />
          {capabilities?.geminiConfigured
            ? 'Gemini Multimodal Analysis Active'
            : 'Local File Extractor Active (Demo Mode)'}
        </span>
      </div>

      {/* Drag & Drop + Quick Note Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Drop Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (e.dataTransfer.files.length > 0) {
              enqueueFiles(e.dataTransfer.files);
            }
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`glass-panel flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition lg:col-span-7 ${
            dragging
              ? 'border-[#38BDF8] bg-[#38BDF8]/10'
              : 'border-[#8B5CF6]/35 hover:border-[#38BDF8]/60'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".jpg,.jpeg,.png,.webp,.pdf,.mp3,.wav,.ogg,.mp4,.webm,.txt,.md"
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                enqueueFiles(e.target.files);
                e.target.value = '';
              }
            }}
          />
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#38BDF8]/30 bg-[#38BDF8]/15 text-[#38BDF8] shadow-neon-glow">
            <UploadCloud className="h-7 w-7" />
          </div>
          <h2 className="font-display text-lg font-semibold text-white">
            Drag & Drop Memories Here
          </h2>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-300/80">
            Supports multiple files up to 25 MB each: <strong>JPG, PNG, PDF, MP3, WAV, MP4, WEBM, TXT</strong>.
          </p>
          <button
            type="button"
            className="mt-5 rounded-xl bg-white/10 px-4 py-2 text-xs font-medium text-white transition hover:bg-white/15"
          >
            Browse Files
          </button>
        </div>

        {/* Direct Text / Personal Note */}
        <form onSubmit={handleAddTextNote} className="glass-panel rounded-2xl p-6 lg:col-span-5">
          <h2 className="font-display text-base font-semibold text-white">
            Capture a Thought or Note
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Write a reflection, mentor quote, or project idea directly.
          </p>
          <div className="mt-4 space-y-3">
            <input
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="Title (e.g. System Design Study Plan)"
              className="w-full rounded-xl border border-white/15 bg-[#080B18]/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-[#8B5CF6]"
            />
            <textarea
              rows={4}
              value={noteBody}
              onChange={(e) => setNoteBody(e.target.value)}
              placeholder="Write your note, Tamil/Tanglish memory, or details..."
              className="w-full rounded-xl border border-white/15 bg-[#080B18]/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-[#8B5CF6]"
            />
            <div className="flex items-center justify-between gap-3">
              <input
                type="date"
                value={noteDate}
                onChange={(e) => setNoteDate(e.target.value)}
                className="rounded-xl border border-white/15 bg-[#080B18]/80 px-3 py-2 text-xs text-white outline-none focus:border-[#8B5CF6]"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8] px-4 py-2 text-xs font-semibold text-white"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Analyze & Review
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Confirmation Queue */}
      {queue.length > 0 && (
        <div className="space-y-4">
          <h2 className="font-display text-lg font-semibold text-white">
            Review & Confirm AI Metadata ({queue.length})
          </h2>

          {queue.map((item) => (
            <motion.div
              key={item.localId}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="glass-panel rounded-2xl p-6"
            >
              {/* Top Row */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div className="flex items-center gap-3">
                  <FileText className="h-5 w-5 text-[#38BDF8]" />
                  <div>
                    <p className="text-sm font-semibold text-white">
                      {item.file ? item.file.name : item.title}
                    </p>
                    <p className="text-xs text-slate-400">
                      {item.file
                        ? `${item.file.type || 'file'} • ${(item.file.size / 1024).toFixed(1)} KB`
                        : 'Personal Text Note'}
                      {item.analysisProvider &&
                        ` • Analyzed via ${
                          item.analysisProvider === 'gemini' ? 'Gemini AI' : 'Local Extractor'
                        }`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {item.saved && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-300">
                      <Check className="h-3.5 w-3.5" />
                      Saved to Universe
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => removeDraft(item.localId)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-rose-300"
                    title="Remove from queue"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Progress */}
              {item.analyzing && (
                <div className="mt-4">
                  <div className="mb-1.5 flex items-center gap-2 text-xs text-[#C4B5FD]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Extracting text, summary, tags, and dates...
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8] transition-all"
                      style={{ width: `${item.progress}%` }}
                    />
                  </div>
                </div>
              )}

              {item.error && (
                <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
                  {item.error}
                </div>
              )}

              {/* Preview + Editable Metadata */}
              {!item.analyzing && !item.saved && (
                <div className="mt-5 grid gap-5 lg:grid-cols-12">
                  {item.previewUrl && (
                    <div className="lg:col-span-4">
                      <p className="mb-2 text-xs text-slate-400">File Preview</p>
                      <div className="overflow-hidden rounded-xl border border-white/10 bg-[#080B18] p-2">
                        {item.file?.type.startsWith('image/') && (
                          <img
                            src={item.previewUrl}
                            alt={item.title}
                            className="max-h-56 w-full rounded-lg object-contain"
                          />
                        )}
                        {item.file?.type.startsWith('audio/') && (
                          <audio controls src={item.previewUrl} className="w-full" />
                        )}
                        {item.file?.type.startsWith('video/') && (
                          <video controls src={item.previewUrl} className="max-h-56 w-full rounded-lg" />
                        )}
                      </div>
                    </div>
                  )}

                  <div className={`space-y-3.5 ${item.previewUrl ? 'lg:col-span-8' : 'lg:col-span-12'}`}>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs text-slate-400">Title</label>
                        <input
                          value={item.title}
                          onChange={(e) => updateDraft(item.localId, { title: e.target.value })}
                          className="w-full rounded-xl border border-white/15 bg-[#080B18]/80 px-3 py-2 text-sm text-white outline-none focus:border-[#8B5CF6]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-slate-400">Category</label>
                        <select
                          value={item.category}
                          onChange={(e) =>
                            updateDraft(item.localId, { category: e.target.value as MemoryCategory })
                          }
                          className="w-full rounded-xl border border-white/15 bg-[#080B18]/80 px-3 py-2 text-sm text-white outline-none focus:border-[#8B5CF6]"
                        >
                          {CATEGORY_LIST.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.singular}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-xs text-slate-400">Memory Date</label>
                        <input
                          type="date"
                          value={item.memoryDate}
                          onChange={(e) => updateDraft(item.localId, { memoryDate: e.target.value })}
                          className="w-full rounded-xl border border-white/15 bg-[#080B18]/80 px-3 py-2 text-sm text-white outline-none focus:border-[#8B5CF6]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-slate-400">Location</label>
                        <input
                          value={item.location}
                          onChange={(e) => updateDraft(item.localId, { location: e.target.value })}
                          placeholder="e.g. Chennai, Pondicherry"
                          className="w-full rounded-xl border border-white/15 bg-[#080B18]/80 px-3 py-2 text-sm text-white outline-none focus:border-[#8B5CF6]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-slate-400">People (comma separated)</label>
                        <input
                          value={item.peopleText}
                          onChange={(e) => updateDraft(item.localId, { peopleText: e.target.value })}
                          placeholder="e.g. Amma, Karthik"
                          className="w-full rounded-xl border border-white/15 bg-[#080B18]/80 px-3 py-2 text-sm text-white outline-none focus:border-[#8B5CF6]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs text-slate-400">
                        AI-Generated Summary (Editable before saving)
                      </label>
                      <textarea
                        rows={2}
                        value={item.aiSummary}
                        onChange={(e) => updateDraft(item.localId, { aiSummary: e.target.value })}
                        className="w-full rounded-xl border border-white/15 bg-[#080B18]/80 px-3 py-2 text-sm text-white outline-none focus:border-[#8B5CF6]"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs text-slate-400">
                        Description & Personal Context
                      </label>
                      <textarea
                        rows={2}
                        value={item.description}
                        onChange={(e) => updateDraft(item.localId, { description: e.target.value })}
                        placeholder="Add personal story or context..."
                        className="w-full rounded-xl border border-white/15 bg-[#080B18]/80 px-3 py-2 text-sm text-white outline-none focus:border-[#8B5CF6]"
                      />
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs text-slate-400">Tags (comma separated)</label>
                        <input
                          value={item.tagsText}
                          onChange={(e) => updateDraft(item.localId, { tagsText: e.target.value })}
                          className="w-full rounded-xl border border-white/15 bg-[#080B18]/80 px-3 py-2 text-sm text-white outline-none focus:border-[#8B5CF6]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-slate-400">Topics (comma separated)</label>
                        <input
                          value={item.topicsText}
                          onChange={(e) => updateDraft(item.localId, { topicsText: e.target.value })}
                          className="w-full rounded-xl border border-white/15 bg-[#080B18]/80 px-3 py-2 text-sm text-white outline-none focus:border-[#8B5CF6]"
                        />
                      </div>
                    </div>

                    {item.extractedText && (
                      <div>
                        <label className="mb-1 block text-xs text-slate-400">
                          Extracted Text / OCR / Transcript
                        </label>
                        <textarea
                          rows={3}
                          value={item.extractedText}
                          onChange={(e) =>
                            updateDraft(item.localId, { extractedText: e.target.value })
                          }
                          className="w-full rounded-xl border border-white/15 bg-[#080B18]/80 px-3 py-2 font-mono text-xs text-slate-200 outline-none focus:border-[#8B5CF6]"
                        />
                      </div>
                    )}

                    <div className="flex justify-end pt-2">
                      <button
                        type="button"
                        disabled={item.saving}
                        onClick={() => handleConfirmSave(item)}
                        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8] px-5 py-2.5 text-sm font-semibold text-white shadow-violet-glow transition hover:opacity-95 disabled:opacity-60"
                      >
                        {item.saving ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Saving & Mapping Connections...
                          </>
                        ) : (
                          <>
                            <Check className="h-4 w-4" />
                            Confirm & Save to Memory Universe
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Saved Confirmation + Discovered Connections */}
              {item.saved && (
                <div className="mt-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-400/25 bg-emerald-500/10 p-4 text-xs text-emerald-200">
                    <span>
                      <strong>{item.title}</strong> is now indexed in your Memory Universe.
                    </span>
                    <button
                      type="button"
                      onClick={() => navigate('/app/galaxy')}
                      className="font-semibold text-[#38BDF8] hover:underline"
                    >
                      View in Memory Galaxy →
                    </button>
                  </div>
                  {item.newConnections && item.newConnections.length > 0 && (
                    <div className="rounded-xl border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 p-4">
                      <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#C4B5FD]">
                        <GitBranch className="h-3.5 w-3.5" />
                        AI Discovered {item.newConnections.length} New Connections
                      </div>
                      <ul className="space-y-1 text-xs text-slate-200">
                        {item.newConnections.map((c) => (
                          <li key={c.id}>• {c.reason}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
