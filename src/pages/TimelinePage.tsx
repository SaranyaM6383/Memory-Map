import { motion } from 'framer-motion';
import { Calendar, Clock, Compass, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { CategoryBadge } from '../components/CategoryBadge';
import { EmptyState } from '../components/EmptyState';
import { MemoryDetailModal } from '../components/MemoryDetailModal';
import { api } from '../lib/api';
import { CATEGORY_LIST, formatMemoryDate } from '../lib/categories';
import { Memory } from '../types/memory';

type ViewGranularity = 'daily' | 'monthly' | 'yearly';

export function TimelinePage() {
  const [memories, setMemories] = useState<Memory[]>([]);
  const [granularity, setGranularity] = useState<ViewGranularity>('monthly');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [approxDate, setApproxDate] = useState('');
  const [selectedMemory, setSelectedMemory] = useState<Memory | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .listMemories()
      .then((res) => setMemories(res.memories))
      .finally(() => setLoading(false));
  }, []);

  const onThisDay = useMemo(() => {
    const now = new Date();
    return memories.filter((m) => {
      const d = new Date(m.memoryDate);
      return (
        d.getMonth() === now.getMonth() &&
        d.getDate() === now.getDate() &&
        d.getFullYear() < now.getFullYear()
      );
    });
  }, [memories]);

  const filtered = useMemo(() => {
    const q = approxDate.trim().toLowerCase();
    return memories.filter((m) => {
      if (categoryFilter !== 'all' && m.category !== categoryFilter) return false;
      if (!q) return true;
      const d = new Date(m.memoryDate);
      const formatted = d
        .toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
        .toLowerCase();
      const iso = m.memoryDate.slice(0, 10);
      return formatted.includes(q) || iso.includes(q);
    });
  }, [memories, categoryFilter, approxDate]);

  const grouped = useMemo(() => {
    const buckets = new Map<string, Memory[]>();
    for (const m of filtered) {
      const d = new Date(m.memoryDate);
      let key = '';
      if (granularity === 'yearly') {
        key = String(d.getFullYear());
      } else if (granularity === 'monthly') {
        key = d.toLocaleDateString('en-US', { year: 'numeric', month: 'long' });
      } else {
        key = d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
      }
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key)!.push(m);
    }
    return Array.from(buckets.entries());
  }, [filtered, granularity]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
            Time Travel Timeline
          </h1>
          <p className="mt-1 text-sm text-slate-300/85">
            Walk chronologically through your memories across days, months, and years.
          </p>
        </div>

        {/* Granularity Switcher */}
        <div className="inline-flex rounded-xl border border-white/15 bg-[#10162A] p-1">
          {(['daily', 'monthly', 'yearly'] as ViewGranularity[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setGranularity(mode)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium capitalize transition ${
                granularity === mode
                  ? 'bg-[#8B5CF6] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* On This Day Rediscovery Banner */}
      {onThisDay.length > 0 && (
        <div className="gradient-border-card glass-panel p-5">
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
            <Sparkles className="h-4 w-4" />
            On This Day — Previous Year Rediscoveries
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {onThisDay.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedMemory(m)}
                className="flex items-start justify-between gap-3 rounded-xl border border-amber-400/25 bg-amber-500/[0.08] p-4 text-left transition hover:border-amber-300/50"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <CategoryBadge category={m.category} size="xs" />
                    <span className="text-xs text-amber-200">{formatMemoryDate(m.memoryDate)}</span>
                  </div>
                  <p className="font-display mt-1.5 text-sm font-semibold text-white">{m.title}</p>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-300">{m.aiSummary}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Filters & Approximate Date Search */}
      <div className="glass-panel flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center">
        <div className="flex flex-1 items-center gap-2.5 rounded-xl border border-white/10 bg-[#080B18]/75 px-3.5 py-2">
          <Calendar className="h-4 w-4 text-[#38BDF8]" />
          <input
            value={approxDate}
            onChange={(e) => setApproxDate(e.target.value)}
            placeholder="Search approximate date (e.g. 'December', '2024', '2025-12')..."
            className="w-full bg-transparent text-sm text-white placeholder-slate-400 outline-none"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-xl border border-white/15 bg-[#080B18]/80 px-3.5 py-2.5 text-xs text-white outline-none focus:border-[#8B5CF6]"
        >
          <option value="all">All Categories</option>
          {CATEGORY_LIST.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>

        {grouped.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {grouped.slice(0, 4).map(([label]) => (
              <a
                key={label}
                href={`#tl-${label.replace(/\s+/g, '-')}`}
                className="shrink-0 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] text-slate-300 hover:text-white"
              >
                {label}
              </a>
            ))}
          </div>
        )}
      </div>

      {/* Chronological Spine */}
      {loading ? (
        <div className="glass-panel h-64 animate-pulse rounded-2xl" />
      ) : grouped.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No Memories Match This Time Filter"
          description="Try clearing your approximate date query or switching category filters."
          actionLabel="Reset Filters"
          onAction={() => {
            setApproxDate('');
            setCategoryFilter('all');
          }}
        />
      ) : (
        <div className="relative space-y-8 pl-6 before:absolute before:bottom-2 before:left-2.5 before:top-2 before:w-px before:bg-gradient-to-b before:from-[#8B5CF6] before:via-[#38BDF8] before:to-transparent">
          {grouped.map(([period, items]) => (
            <section key={period} id={`tl-${period.replace(/\s+/g, '-')}`} className="relative">
              <div className="mb-4 flex items-center gap-3">
                <span className="absolute -left-[21px] flex h-4 w-4 items-center justify-center rounded-full border border-[#38BDF8] bg-[#080B18]">
                  <span className="h-2 w-2 rounded-full bg-[#38BDF8]" />
                </span>
                <h2 className="font-display text-lg font-bold text-[#C4B5FD]">{period}</h2>
                <span className="rounded-full bg-white/5 px-2.5 py-0.5 text-xs text-slate-400">
                  {items.length} {items.length === 1 ? 'memory' : 'memories'}
                </span>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {items.map((m) => (
                  <motion.div
                    key={m.id}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    onClick={() => setSelectedMemory(m)}
                    className="glass-panel glass-panel-hover cursor-pointer rounded-2xl p-5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <CategoryBadge category={m.category} size="xs" />
                      <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                        <Compass className="h-3 w-3 text-[#38BDF8]" />
                        {formatMemoryDate(m.memoryDate)}
                      </span>
                    </div>
                    <h3 className="font-display mt-3 text-base font-semibold text-white">
                      {m.title}
                    </h3>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-300/85">
                      {m.aiSummary || m.description}
                    </p>
                    {m.tags.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {m.tags.slice(0, 4).map((t) => (
                          <span
                            key={t}
                            className="rounded-md bg-white/5 px-2 py-0.5 text-[11px] text-slate-300"
                          >
                            #{t}
                          </span>
                        ))}
                      </div>
                    )}
                  </motion.div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <MemoryDetailModal
        memory={selectedMemory}
        onClose={() => setSelectedMemory(null)}
        onUpdated={(updated) => {
          setMemories((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
          setSelectedMemory(updated);
        }}
        onDeleted={(id) => {
          setMemories((prev) => prev.filter((m) => m.id !== id));
          setSelectedMemory(null);
        }}
        onSelectRelated={(peer) => setSelectedMemory(peer)}
      />
    </div>
  );
}
