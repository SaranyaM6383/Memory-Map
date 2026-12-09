import {
  ArrowRight,
  Bell,
  Camera,
  CheckCircle2,
  Compass,
  FileText,
  GitBranch,
  Orbit,
  PlusCircle,
  Search,
  Sparkles,
  Video,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmptyState } from '../components/EmptyState';
import { MemoryCard } from '../components/MemoryCard';
import { MemoryDetailModal } from '../components/MemoryDetailModal';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { formatMemoryDate } from '../lib/categories';
import { InsightsData, Memory, MemoryConnection, Reminder } from '../types/memory';

export function OverviewPage() {
  const { user, isDemoSession } = useAuth();
  const navigate = useNavigate();

  const [memories, setMemories] = useState<Memory[]>([]);
  const [connections, setConnections] = useState<MemoryConnection[]>([]);
  const [insights, setInsights] = useState<InsightsData | null>(null);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [quickQuery, setQuickQuery] = useState('');
  const [selectedMemory, setSelectedMemory] = useState<Memory | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [memRes, galRes, insRes, remRes] = await Promise.all([
        api.listMemories(),
        api.getGalaxy(),
        api.getInsights(),
        api.listReminders(),
      ]);
      setMemories(memRes.memories);
      setConnections(galRes.connections);
      setInsights(insRes.insights);
      setReminders(remRes.reminders);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const counts = useMemo(() => {
    const photos = memories.filter((m) => m.category === 'photo').length;
    const videos = memories.filter((m) => m.category === 'video').length;
    const documents = memories.filter(
      (m) => m.category === 'document' || m.category === 'personal_note'
    ).length;
    return { total: memories.length, photos, videos, documents };
  }, [memories]);

  const todaysRediscoveries = useMemo(() => {
    const today = new Date();
    const m = today.getMonth();
    const d = today.getDate();
    const onThisDay = memories.filter((mem) => {
      const md = new Date(mem.memoryDate);
      return md.getMonth() === m && md.getDate() === d && md.getFullYear() < today.getFullYear();
    });
    if (onThisDay.length > 0) return onThisDay;
    return insights?.forgottenTreasures.slice(0, 2) || [];
  }, [memories, insights]);

  const suggestedConnections = useMemo(() => {
    const map = new Map(memories.map((m) => [m.id, m]));
    return connections
      .slice(0, 3)
      .map((c) => ({
        connection: c,
        source: map.get(c.sourceMemoryId),
        target: map.get(c.targetMemoryId),
      }))
      .filter((item) => item.source && item.target);
  }, [connections, memories]);

  const handleToggleFavorite = async (mem: Memory, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const res = await api.updateMemory(mem.id, { isFavorite: !mem.isFavorite });
      setMemories((prev) => prev.map((m) => (m.id === mem.id ? res.memory : m)));
    } catch {
      // ignore
    }
  };

  const handleToggleReminder = async (rem: Reminder) => {
    try {
      const res = await api.toggleReminder(rem.id, !rem.isCompleted);
      setReminders((prev) =>
        prev.map((r) => (r.id === rem.id ? { ...r, isCompleted: res.reminder.isCompleted } : r))
      );
    } catch {
      // ignore
    }
  };

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(`/app/search?q=${encodeURIComponent(quickQuery.trim())}`);
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="glass-panel h-32 animate-pulse rounded-2xl" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="glass-panel h-28 animate-pulse rounded-2xl" />
          ))}
        </div>
        <div className="glass-panel h-64 animate-pulse rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-7">
      {/* Header & Quick Search */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
              Welcome back, {user?.fullName?.split(' ')[0] || 'Explorer'}
            </h1>
            {isDemoSession && (
              <span className="rounded-full border border-amber-400/35 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-300">
                Sample Demo Vault
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-300/85">
            Your living knowledge constellation — ready to search, connect, and rediscover.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/app/galaxy')}
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-white/10"
          >
            <Orbit className="h-4 w-4 text-[#38BDF8]" />
            Open Galaxy
          </button>
          <button
            type="button"
            onClick={() => navigate('/app/capture')}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8] px-4 py-2.5 text-sm font-semibold text-white shadow-violet-glow transition hover:opacity-95"
          >
            <PlusCircle className="h-4 w-4" />
            Quick Capture
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* Search Your Memories Input */}
      <form
        onSubmit={handleQuickSearch}
        className="glass-panel flex flex-col gap-2 rounded-2xl p-2 sm:flex-row sm:items-center"
      >
        <div className="flex flex-1 items-center gap-3 px-3 py-1.5">
          <Search className="h-5 w-5 text-[#38BDF8]" />
          <input
            value={quickQuery}
            onChange={(e) => setQuickQuery(e.target.value)}
            placeholder="Search your memories in English, Tamil, or Tanglish..."
            className="w-full bg-transparent text-sm text-white placeholder-slate-400 outline-none"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#8B5CF6] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#7C3AED]"
        >
          AI Search
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>

      {/* Summary Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: 'Total Memories',
            value: counts.total,
            sub: `${connections.length} graph connections`,
            icon: Sparkles,
            accent: 'text-[#C4B5FD]',
          },
          {
            label: 'Photos Captured',
            value: counts.photos,
            sub: 'Visual life moments',
            icon: Camera,
            accent: 'text-[#38BDF8]',
          },
          {
            label: 'Videos Stored',
            value: counts.videos,
            sub: 'Demos & clips',
            icon: Video,
            accent: 'text-pink-300',
          },
          {
            label: 'Documents & Notes',
            value: counts.documents,
            sub: 'PDFs, study & journals',
            icon: FileText,
            accent: 'text-emerald-300',
          },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="glass-panel rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">{stat.label}</span>
                <Icon className={`h-4 w-4 ${stat.accent}`} />
              </div>
              <p className="font-display mt-2 text-3xl font-bold text-white">{stat.value}</p>
              <p className="mt-1 text-xs text-slate-400">{stat.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Activity Chart + Today's Rediscoveries */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="glass-panel rounded-2xl p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                Memory Activity Rhythm
              </h2>
              <p className="text-xs text-slate-400">
                Memories captured over time across your timeline
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/app/insights')}
              className="text-xs font-medium text-[#38BDF8] hover:underline"
            >
              Full Insights →
            </button>
          </div>
          <div className="h-56 w-full">
            {insights && insights.monthlyUploads.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={insights.monthlyUploads}>
                  <defs>
                    <linearGradient id="memActivityGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.55} />
                      <stop offset="95%" stopColor="#38BDF8" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="month" stroke="#64748b" fontSize={11} />
                  <YAxis stroke="#64748b" fontSize={11} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#10162A',
                      borderColor: 'rgba(196,181,253,0.2)',
                      borderRadius: '12px',
                      color: '#fff',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="count"
                    stroke="#38BDF8"
                    strokeWidth={2.2}
                    fill="url(#memActivityGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                Capture your first memories to view upload activity.
              </div>
            )}
          </div>
        </div>

        {/* Today's Rediscoveries */}
        <div className="glass-panel rounded-2xl p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-amber-300" />
              <h2 className="font-display text-lg font-semibold text-white">
                Today&apos;s Rediscoveries
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/app/timeline')}
              className="text-xs font-medium text-[#C4B5FD] hover:underline"
            >
              Timeline →
            </button>
          </div>

          {todaysRediscoveries.length === 0 ? (
            <p className="text-xs text-slate-400">
              No past-year milestones on today&apos;s date yet. Keep capturing memories to build your
              On This Day archive.
            </p>
          ) : (
            <div className="space-y-3">
              {todaysRediscoveries.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMemory(m)}
                  className="w-full rounded-xl border border-amber-400/20 bg-amber-500/[0.06] p-3.5 text-left transition hover:border-amber-300/45"
                >
                  <div className="flex items-center justify-between text-[11px] text-amber-200">
                    <span>On This Day • {formatMemoryDate(m.memoryDate)}</span>
                    {m.isSample && <span>Sample</span>}
                  </div>
                  <p className="font-display mt-1 text-sm font-semibold text-white">{m.title}</p>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-300/85">{m.aiSummary}</p>
                </button>
              ))}
            </div>
          )}

          {/* Upcoming Reminders */}
          {reminders.length > 0 && (
            <div className="mt-5 border-t border-white/10 pt-4">
              <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#38BDF8]">
                <Bell className="h-3.5 w-3.5" />
                Active Reminders
              </div>
              <div className="space-y-2">
                {reminders.slice(0, 2).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => handleToggleReminder(r)}
                    className="flex w-full items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-left text-xs transition hover:bg-white/[0.06]"
                  >
                    <span
                      className={`inline-flex items-center gap-2 truncate ${
                        r.isCompleted ? 'text-slate-500 line-through' : 'text-slate-200'
                      }`}
                    >
                      <CheckCircle2
                        className={`h-3.5 w-3.5 shrink-0 ${
                          r.isCompleted ? 'text-emerald-400' : 'text-slate-400'
                        }`}
                      />
                      {r.title}
                    </span>
                    <span className="shrink-0 text-[10px] text-slate-400">
                      {formatMemoryDate(r.remindAt)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Suggested Memory Connections */}
      {suggestedConnections.length > 0 && (
        <div className="glass-panel rounded-2xl p-6">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <GitBranch className="h-4 w-4 text-[#8B5CF6]" />
              <h2 className="font-display text-lg font-semibold text-white">
                Suggested Memory Connections
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/app/galaxy')}
              className="text-xs font-medium text-[#38BDF8] hover:underline"
            >
              Inspect in Galaxy →
            </button>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {suggestedConnections.map(({ connection, source, target }) => (
              <div
                key={connection.id}
                onClick={() => source && setSelectedMemory(source)}
                className="cursor-pointer rounded-xl border border-white/10 bg-[#080B18]/75 p-4 transition hover:border-[#8B5CF6]/45"
              >
                <div className="flex items-center justify-between text-[11px] text-[#C4B5FD]">
                  <span className="uppercase tracking-wider">
                    {connection.relationshipType.replace('_', ' ')}
                  </span>
                  <span>{Math.round(connection.strength * 100)}% match</span>
                </div>
                <p className="mt-2 text-xs font-semibold text-white">
                  {source?.title} <span className="text-[#38BDF8]">↔</span> {target?.title}
                </p>
                <p className="mt-1.5 text-xs text-slate-400">{connection.reason}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Memories */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-white">Recent Memories</h2>
          <span className="text-xs text-slate-400">{memories.length} total saved</span>
        </div>

        {memories.length === 0 ? (
          <EmptyState
            title="Your Memory Universe Awaits"
            description="Capture your first photo, PDF, voice recording, or personal reflection to watch MemoryMap AI build your connected story."
            actionLabel="Capture First Memory"
            onAction={() => navigate('/app/capture')}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {memories.slice(0, 6).map((m) => (
              <MemoryCard
                key={m.id}
                memory={m}
                onSelect={setSelectedMemory}
                onToggleFavorite={handleToggleFavorite}
              />
            ))}
          </div>
        )}
      </div>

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
