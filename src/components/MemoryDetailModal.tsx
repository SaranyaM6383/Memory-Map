import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  Calendar,
  Check,
  Edit3,
  ExternalLink,
  FileText,
  GitBranch,
  Heart,
  MapPin,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { CATEGORY_LIST, formatMemoryDate, MEMORY_CATEGORIES } from '../lib/categories';
import { Memory, MemoryCategory, MemoryConnection } from '../types/memory';
import { CategoryBadge } from './CategoryBadge';

export function MemoryDetailModal({
  memory,
  onClose,
  onUpdated,
  onDeleted,
  onSelectRelated,
}: {
  memory: Memory | null;
  onClose: () => void;
  onUpdated: (updated: Memory) => void;
  onDeleted: (deletedId: string) => void;
  onSelectRelated?: (m: Memory) => void;
}) {
  const [detail, setDetail] = useState<Memory | null>(memory);
  const [related, setRelated] = useState<{ connection: MemoryConnection; memory: Memory }[]>([]);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [reminderOpen, setReminderOpen] = useState(false);
  const [reminderTitle, setReminderTitle] = useState('');
  const [reminderDate, setReminderDate] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  // Edit form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<MemoryCategory>('personal_note');
  const [tagsText, setTagsText] = useState('');
  const [location, setLocation] = useState('');
  const [memoryDate, setMemoryDate] = useState('');

  useEffect(() => {
    if (!memory) {
      setDetail(null);
      setRelated([]);
      return;
    }
    setDetail(memory);
    setEditing(false);
    setConfirmDelete(false);
    setReminderOpen(false);
    setFeedback(null);
    setTitle(memory.title);
    setDescription(memory.description);
    setCategory(memory.category);
    setTagsText(memory.tags.join(', '));
    setLocation(memory.location || '');
    setMemoryDate(memory.memoryDate.slice(0, 10));
    setReminderTitle(`Revisit: ${memory.title}`);
    setReminderDate(new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));

    api
      .getMemory(memory.id)
      .then((res) => {
        setDetail(res.memory);
        setRelated(res.related);
      })
      .catch(() => {
        // Keep passed memory if detail fetch fails
      });
  }, [memory]);

  if (!memory || !detail) return null;

  const fileUrl = api.authenticatedFileUrl(detail);
  const catMeta = MEMORY_CATEGORIES[detail.category] || MEMORY_CATEGORIES.personal_note;

  const handleSaveEdit = async () => {
    if (!title.trim()) return;
    setSaving(true);
    try {
      const res = await api.updateMemory(detail.id, {
        title: title.trim(),
        description: description.trim(),
        category,
        tags: tagsText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        location: location.trim() || null,
        memoryDate: memoryDate ? new Date(memoryDate).toISOString() : detail.memoryDate,
      });
      setDetail(res.memory);
      onUpdated(res.memory);
      setEditing(false);
      setFeedback('Memory updated.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleFav = async () => {
    try {
      const res = await api.updateMemory(detail.id, { isFavorite: !detail.isFavorite });
      setDetail(res.memory);
      onUpdated(res.memory);
    } catch {
      // ignore
    }
  };

  const handleDelete = async () => {
    setSaving(true);
    try {
      await api.deleteMemory(detail.id);
      onDeleted(detail.id);
      onClose();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Delete failed.');
      setSaving(false);
    }
  };

  const handleCreateReminder = async () => {
    if (!reminderTitle.trim() || !reminderDate) return;
    setSaving(true);
    try {
      await api.createReminder({
        memoryId: detail.id,
        title: reminderTitle.trim(),
        remindAt: new Date(reminderDate).toISOString(),
      });
      setReminderOpen(false);
      setFeedback('Reminder scheduled.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Could not schedule reminder.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          onClick={(e) => e.stopPropagation()}
          className="glass-panel relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl p-6 md:p-7"
        >
          {/* Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div className="flex flex-wrap items-center gap-2">
              <CategoryBadge category={detail.category} />
              {detail.isSample && (
                <span className="rounded-full border border-amber-400/35 bg-amber-500/10 px-2.5 py-0.5 text-xs text-amber-300">
                  Sample Memory
                </span>
              )}
              <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                <Calendar className="h-3.5 w-3.5" />
                {formatMemoryDate(detail.memoryDate)}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleToggleFav}
                className={`rounded-xl border border-white/10 p-2 transition ${
                  detail.isFavorite
                    ? 'bg-rose-500/20 text-rose-300'
                    : 'bg-white/5 text-slate-300 hover:text-white'
                }`}
                title="Toggle Favorite"
              >
                <Heart className={`h-4 w-4 ${detail.isFavorite ? 'fill-current' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => setReminderOpen((v) => !v)}
                className="rounded-xl border border-white/10 bg-white/5 p-2 text-slate-300 transition hover:text-[#38BDF8]"
                title="Set Reminder"
              >
                <Bell className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setEditing((v) => !v)}
                className="rounded-xl border border-white/10 bg-white/5 p-2 text-slate-300 transition hover:text-[#C4B5FD]"
                title="Edit Memory"
              >
                <Edit3 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete((v) => !v)}
                className="rounded-xl border border-white/10 bg-white/5 p-2 text-slate-300 transition hover:text-rose-400"
                title="Delete Memory"
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="ml-1 rounded-xl border border-white/10 bg-white/5 p-2 text-slate-300 transition hover:text-white"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {feedback && (
            <div className="mt-4 rounded-xl border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-4 py-2.5 text-xs text-sky-200">
              {feedback}
            </div>
          )}

          {confirmDelete && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4">
              <p className="text-sm text-rose-200">
                Permanently delete this memory and its stored file?
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleDelete}
                  className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-500"
                >
                  {saving ? 'Deleting...' : 'Confirm Delete'}
                </button>
              </div>
            </div>
          )}

          {reminderOpen && (
            <div className="mt-4 rounded-xl border border-[#8B5CF6]/35 bg-[#8B5CF6]/10 p-4">
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#C4B5FD]">
                Schedule Memory Reminder
              </h4>
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  value={reminderTitle}
                  onChange={(e) => setReminderTitle(e.target.value)}
                  placeholder="Reminder title"
                  className="sm:col-span-2 rounded-lg border border-white/15 bg-[#080B18]/80 px-3 py-2 text-sm text-white outline-none focus:border-[#8B5CF6]"
                />
                <input
                  type="date"
                  value={reminderDate}
                  onChange={(e) => setReminderDate(e.target.value)}
                  className="rounded-lg border border-white/15 bg-[#080B18]/80 px-3 py-2 text-sm text-white outline-none focus:border-[#8B5CF6]"
                />
              </div>
              <div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReminderOpen(false)}
                  className="rounded-lg px-3 py-1.5 text-xs text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleCreateReminder}
                  className="rounded-lg bg-[#8B5CF6] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#7C3AED]"
                >
                  Save Reminder
                </button>
              </div>
            </div>
          )}

          {/* Content / Edit Mode */}
          {editing ? (
            <div className="mt-5 space-y-4">
              <div>
                <label className="mb-1 block text-xs text-slate-400">Title</label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#080B18]/80 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#8B5CF6]"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as MemoryCategory)}
                    className="w-full rounded-xl border border-white/15 bg-[#080B18]/80 px-3 py-2.5 text-sm text-white outline-none focus:border-[#8B5CF6]"
                  >
                    {CATEGORY_LIST.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.singular}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Memory Date</label>
                  <input
                    type="date"
                    value={memoryDate}
                    onChange={(e) => setMemoryDate(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-[#080B18]/80 px-3 py-2.5 text-sm text-white outline-none focus:border-[#8B5CF6]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Location</label>
                  <input
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Optional place"
                    className="w-full rounded-xl border border-white/15 bg-[#080B18]/80 px-3 py-2.5 text-sm text-white outline-none focus:border-[#8B5CF6]"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Description</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#080B18]/80 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#8B5CF6]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Tags (comma separated)</label>
                <input
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#080B18]/80 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#8B5CF6]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="rounded-xl border border-white/15 px-4 py-2 text-xs text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveEdit}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8] px-4 py-2 text-xs font-medium text-white"
                >
                  <Check className="h-3.5 w-3.5" />
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-5 space-y-5">
              <div>
                <h2 className="font-display text-2xl font-bold text-white">{detail.title}</h2>
                {detail.description && (
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">{detail.description}</p>
                )}
              </div>

              {/* Media / File Preview */}
              {fileUrl && detail.fileMime?.startsWith('image/') && (
                <div className="overflow-hidden rounded-xl border border-white/10 bg-[#080B18]">
                  <img
                    src={fileUrl}
                    alt={detail.title}
                    className="max-h-80 w-full object-contain"
                  />
                </div>
              )}

              {fileUrl && detail.fileMime?.startsWith('audio/') && (
                <div className="rounded-xl border border-white/10 bg-[#080B18]/80 p-4">
                  <p className="mb-2 text-xs text-slate-400">Voice Recording: {detail.fileName}</p>
                  <audio controls src={fileUrl} className="w-full" />
                </div>
              )}

              {fileUrl && detail.fileMime?.startsWith('video/') && (
                <div className="overflow-hidden rounded-xl border border-white/10 bg-[#080B18]">
                  <video controls src={fileUrl} className="max-h-80 w-full" />
                </div>
              )}

              {fileUrl &&
                !detail.fileMime?.startsWith('image/') &&
                !detail.fileMime?.startsWith('audio/') &&
                !detail.fileMime?.startsWith('video/') && (
                  <a
                    href={fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-[#38BDF8] transition hover:bg-white/10"
                  >
                    <span className="inline-flex items-center gap-2">
                      <FileText className="h-4 w-4" />
                      {detail.fileName || 'Open attached file'}
                    </span>
                    <ExternalLink className="h-4 w-4" />
                  </a>
                )}

              {!fileUrl && detail.fileName && (
                <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#10162A]/70 px-4 py-3 text-xs text-slate-300">
                  <span className="inline-flex items-center gap-2">
                    <FileText className="h-4 w-4" style={{ color: catMeta.color }} />
                    Sample Attachment Reference: <strong className="text-white">{detail.fileName}</strong>
                  </span>
                  <span className="text-slate-400">
                    {detail.fileSize ? `${(detail.fileSize / 1024).toFixed(0)} KB` : ''}
                  </span>
                </div>
              )}

              {/* AI Summary */}
              {detail.aiSummary && (
                <div className="rounded-xl border border-[#8B5CF6]/25 bg-[#8B5CF6]/10 p-4">
                  <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#C4B5FD]">
                    <Sparkles className="h-3.5 w-3.5" />
                    AI Summary
                  </div>
                  <p className="text-sm leading-relaxed text-slate-200">{detail.aiSummary}</p>
                </div>
              )}

              {/* Extracted Text / OCR / Transcript */}
              {detail.extractedText && (
                <div className="rounded-xl border border-white/10 bg-[#080B18]/70 p-4">
                  <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Extracted Text / Transcript
                  </div>
                  <p className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-300">
                    {detail.extractedText}
                  </p>
                </div>
              )}

              {/* Metadata Pills */}
              <div className="grid gap-3 sm:grid-cols-2">
                {detail.people.length > 0 && (
                  <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
                    <div className="mb-2 flex items-center gap-1.5 text-xs text-slate-400">
                      <Users className="h-3.5 w-3.5 text-rose-300" />
                      People Mentioned
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {detail.people.map((p) => (
                        <span
                          key={p}
                          className="rounded-lg border border-rose-400/25 bg-rose-500/10 px-2.5 py-1 text-xs text-rose-200"
                        >
                          {p}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {detail.location && (
                  <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
                    <div className="mb-2 flex items-center gap-1.5 text-xs text-slate-400">
                      <MapPin className="h-3.5 w-3.5 text-[#38BDF8]" />
                      Location
                    </div>
                    <p className="text-sm text-white">{detail.location}</p>
                  </div>
                )}
              </div>

              {detail.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {detail.tags.map((t) => (
                    <span
                      key={t}
                      className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-[#C4B5FD]"
                    >
                      #{t}
                    </span>
                  ))}
                </div>
              )}

              {/* Connected Memories */}
              {related.length > 0 && (
                <div className="border-t border-white/10 pt-4">
                  <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#38BDF8]">
                    <GitBranch className="h-4 w-4" />
                    Connected Memories ({related.length})
                  </div>
                  <div className="space-y-2.5">
                    {related.map(({ connection, memory: peer }) => (
                      <button
                        key={connection.id}
                        type="button"
                        onClick={() => onSelectRelated && onSelectRelated(peer)}
                        className="flex w-full items-start justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-left transition hover:border-[#8B5CF6]/45 hover:bg-white/[0.06]"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <CategoryBadge category={peer.category} size="xs" />
                            <span className="text-sm font-medium text-white">{peer.title}</span>
                          </div>
                          <p className="mt-1 text-xs text-slate-300/85">{connection.reason}</p>
                        </div>
                        <span className="shrink-0 rounded-md bg-[#8B5CF6]/20 px-2 py-0.5 text-[11px] text-[#C4B5FD]">
                          {Math.round(connection.strength * 100)}% link
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
