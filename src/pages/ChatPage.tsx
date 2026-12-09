import { motion } from 'framer-motion';
import {
  AlertCircle,
  Loader2,
  MessageSquareText,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { CategoryBadge } from '../components/CategoryBadge';
import { MemoryDetailModal } from '../components/MemoryDetailModal';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { formatMemoryDate } from '../lib/categories';
import { ChatMessage, Memory } from '../types/memory';

const CHAT_SUGGESTIONS = [
  'Show the birthday photos from last year.',
  'What was the name of the place I visited?',
  'Summarize my college project voice recording and capstone.',
  'What documents do I have for my job applications?',
  'Find my old Java notes.',
];

export function ChatPage() {
  const { capabilities } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedMemory, setSelectedMemory] = useState<Memory | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    api
      .getChatHistory()
      .then((res) => setMessages(res.messages))
      .catch(() => setError('Could not load conversation history.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendQuestion = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setError(null);
    setSending(true);
    setInput('');

    try {
      const res = await api.askChat(trimmed);
      setMessages((prev) => [...prev, res.userMessage, res.assistantMessage]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to get answer.');
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendQuestion(input);
  };

  const handleClear = async () => {
    await api.clearChat();
    setMessages([]);
  };

  return (
    <div className="flex h-[calc(100vh-8.5rem)] flex-col gap-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <MessageSquareText className="h-5 w-5 text-[#38BDF8]" />
            <h1 className="font-display text-2xl font-bold text-white">AI Memory Chat</h1>
          </div>
          <p className="mt-0.5 text-xs text-slate-300/85">
            Answers grounded strictly in your saved memories •{' '}
            {capabilities?.geminiConfigured
              ? 'Powered by Gemini RAG'
              : 'Grounded Local Retrieval (Demo Mode)'}
          </p>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs text-slate-300 transition hover:text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear History
          </button>
        )}
      </div>

      {/* Chat Stream */}
      <div className="glass-panel flex-1 overflow-y-auto rounded-2xl p-4 sm:p-6">
        {loading ? (
          <div className="flex h-full items-center justify-center text-xs text-slate-400">
            Loading conversation history...
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#8B5CF6]/35 bg-[#8B5CF6]/15 text-[#C4B5FD]">
              <Sparkles className="h-7 w-7" />
            </div>
            <h2 className="font-display text-lg font-semibold text-white">
              Ask Your Personal Memory Assistant
            </h2>
            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-300/80">
              Every response cites your real saved photos, voice notes, documents, and reflections.
              If something isn&apos;t in your vault, I&apos;ll tell you honestly.
            </p>
            <div className="mt-6 flex max-w-xl flex-wrap justify-center gap-2">
              {CHAT_SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => sendQuestion(s)}
                  className="rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs text-slate-200 transition hover:border-[#38BDF8]/50 hover:bg-white/10"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-2xl rounded-2xl px-4 py-3.5 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-gradient-to-r from-[#8B5CF6] to-[#6366F1] text-white'
                      : 'border border-white/10 bg-[#080B18]/85 text-slate-200'
                  }`}
                >
                  {msg.unavailable && (
                    <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/10 px-2.5 py-0.5 text-[11px] text-amber-300">
                      <AlertCircle className="h-3 w-3" />
                      Not available in saved memories
                    </div>
                  )}

                  <p className="whitespace-pre-wrap">{msg.content}</p>

                  {msg.referencedMemories && msg.referencedMemories.length > 0 && (
                    <div className="mt-4 border-t border-white/10 pt-3">
                      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#38BDF8]">
                        Source Memories ({msg.referencedMemories.length})
                      </p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {msg.referencedMemories.map((ref) => (
                          <button
                            key={ref.id}
                            type="button"
                            onClick={() => setSelectedMemory(ref)}
                            className="rounded-xl border border-white/10 bg-white/[0.04] p-2.5 text-left transition hover:border-[#8B5CF6]/50 hover:bg-white/[0.08]"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <CategoryBadge category={ref.category} size="xs" />
                              <span className="text-[10px] text-slate-400">
                                {formatMemoryDate(ref.memoryDate)}
                              </span>
                            </div>
                            <p className="mt-1.5 line-clamp-1 text-xs font-semibold text-white">
                              {ref.title}
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            ))}

            {sending && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-[#080B18]/85 px-4 py-3 text-xs text-[#C4B5FD]">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Searching your memory universe...
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="glass-panel flex items-center gap-3 rounded-2xl p-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask a question about your photos, notes, voice recordings, or documents..."
          className="flex-1 bg-transparent px-3 py-2 text-sm text-white placeholder-slate-400 outline-none"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8] px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          <span className="hidden sm:inline">Ask</span>
        </button>
      </form>

      <MemoryDetailModal
        memory={selectedMemory}
        onClose={() => setSelectedMemory(null)}
        onUpdated={(updated) => setSelectedMemory(updated)}
        onDeleted={() => setSelectedMemory(null)}
        onSelectRelated={(peer) => setSelectedMemory(peer)}
      />
    </div>
  );
}
