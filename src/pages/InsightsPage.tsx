import {
  Award,
  BarChart3,
  Bell,
  CheckCircle2,
  Gem,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CategoryBadge } from '../components/CategoryBadge';
import { MemoryCard } from '../components/MemoryCard';
import { MemoryDetailModal } from '../components/MemoryDetailModal';
import { api } from '../lib/api';
import { formatMemoryDate } from '../lib/categories';
import { InsightsData, Memory, Reminder } from '../types/memory';

export function InsightsPage() {
  const [insights, setInsights] = useState<InsightsData | null>(null);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [selectedMemory, setSelectedMemory] = useState<Memory | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const [insRes, remRes] = await Promise.all([api.getInsights(), api.listReminders()]);
      setInsights(insRes.insights);
      setReminders(remRes.reminders);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleToggleReminder = async (rem: Reminder) => {
    const res = await api.toggleReminder(rem.id, !rem.isCompleted);
    setReminders((prev) =>
      prev.map((r) => (r.id === rem.id ? { ...r, isCompleted: res.reminder.isCompleted } : r))
    );
  };

  const handleDeleteReminder = async (id: string) => {
    await api.deleteReminder(id);
    setReminders((prev) => prev.filter((r) => r.id !== id));
  };

  if (loading || !insights) {
    return <div className="glass-panel h-80 animate-pulse rounded-2xl" />;
  }

  return (
    <div className="space-y-7">
      <div>
        <div className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-[#38BDF8]" />
          <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
            Memory Insights & Intelligence
          </h1>
        </div>
        <p className="mt-1 text-sm text-slate-300/85">
          Patterns, active chapters, topic evolution, and Forgotten Treasures waiting to be revisited.
        </p>
      </div>

      {/* Top KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="glass-panel rounded-2xl p-5">
          <p className="text-xs text-slate-400">Total Memories</p>
          <p className="font-display mt-2 text-3xl font-bold text-white">
            {insights.totalMemories}
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-5">
          <p className="text-xs text-slate-400">Galaxy Connections</p>
          <p className="font-display mt-2 text-3xl font-bold text-[#38BDF8]">
            {insights.totalConnections}
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-5">
          <p className="text-xs text-slate-400">Most Active Period</p>
          <p className="font-display mt-2 text-2xl font-bold text-[#C4B5FD]">
            {insights.activePeriod}
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-5">
          <p className="text-xs text-slate-400">Top Discovered Topic</p>
          <p className="font-display mt-2 truncate text-xl font-bold text-emerald-300">
            {insights.topTopics[0]?.topic || 'None yet'}
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Monthly Uploads */}
        <div className="glass-panel rounded-2xl p-6">
          <h2 className="font-display text-lg font-semibold text-white">Monthly Uploads</h2>
          <p className="mb-4 text-xs text-slate-400">Capture volume across recent months</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={insights.monthlyUploads}>
                <defs>
                  <linearGradient id="insAreaGrad" x1="0" y1="0" x2="0" y2="1">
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
                  stroke="#8B5CF6"
                  strokeWidth={2.2}
                  fill="url(#insAreaGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category Distribution */}
        <div className="glass-panel rounded-2xl p-6">
          <h2 className="font-display text-lg font-semibold text-white">Category Distribution</h2>
          <p className="mb-4 text-xs text-slate-400">Breakdown across all 8 memory types</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={insights.byCategory}>
                <XAxis dataKey="label" stroke="#64748b" fontSize={10} interval={0} angle={-18} textAnchor="end" height={50} />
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
                <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                  {insights.byCategory.map((entry) => (
                    <Cell key={entry.category} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Popular Topics + Milestones */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="glass-panel rounded-2xl p-6 lg:col-span-5">
          <div className="mb-4 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#C4B5FD]" />
            <h2 className="font-display text-lg font-semibold text-white">Popular Topics</h2>
          </div>
          {insights.topTopics.length === 0 ? (
            <p className="text-xs text-slate-400">Topics appear as you save tagged memories.</p>
          ) : (
            <div className="space-y-3">
              {insights.topTopics.map((t) => {
                const pct = Math.min(100, Math.round((t.count / Math.max(1, insights.totalMemories)) * 100));
                return (
                  <div key={t.topic}>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="font-medium text-slate-200">{t.topic}</span>
                      <span className="text-slate-400">{t.count} memories</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8]"
                        style={{ width: `${Math.max(12, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="glass-panel rounded-2xl p-6 lg:col-span-7">
          <div className="mb-4 flex items-center gap-2">
            <Award className="h-4 w-4 text-emerald-300" />
            <h2 className="font-display text-lg font-semibold text-white">
              Learning & Project Milestones
            </h2>
          </div>
          {insights.milestones.length === 0 ? (
            <p className="text-xs text-slate-400">Capture projects or events to track milestones.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {insights.milestones.map((ms) => (
                <div
                  key={ms.id}
                  className="rounded-xl border border-white/10 bg-[#080B18]/70 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <CategoryBadge category={ms.category} size="xs" />
                    <span className="text-[11px] text-slate-400">{formatMemoryDate(ms.date)}</span>
                  </div>
                  <p className="mt-2 text-xs font-semibold text-white">{ms.title}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Special Section: Forgotten Treasures */}
      <section className="gradient-border-card glass-panel p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-500/15 text-amber-300">
              <Gem className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white">Forgotten Treasures</h2>
              <p className="text-xs text-slate-300/80">
                Older memories from your past chapters worth rediscovering today.
              </p>
            </div>
          </div>
        </div>

        {insights.forgottenTreasures.length === 0 ? (
          <p className="text-xs text-slate-400">
            Memories older than 9 months will surface here automatically for joyful rediscovery.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {insights.forgottenTreasures.map((m) => (
              <MemoryCard key={m.id} memory={m} onSelect={setSelectedMemory} />
            ))}
          </div>
        )}
      </section>

      {/* User-Controlled Reminders */}
      <section className="glass-panel rounded-2xl p-6">
        <div className="mb-4 flex items-center gap-2">
          <Bell className="h-4 w-4 text-[#38BDF8]" />
          <h2 className="font-display text-lg font-semibold text-white">
            User-Controlled Reminders
          </h2>
        </div>

        {reminders.length === 0 ? (
          <p className="text-xs text-slate-400">
            No active reminders. Open any memory and click the bell icon to schedule one.
          </p>
        ) : (
          <div className="space-y-2.5">
            {reminders.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#080B18]/75 px-4 py-3"
              >
                <button
                  type="button"
                  onClick={() => handleToggleReminder(r)}
                  className="flex flex-1 items-center gap-3 text-left"
                >
                  <CheckCircle2
                    className={`h-4 w-4 shrink-0 ${
                      r.isCompleted ? 'text-emerald-400' : 'text-slate-400'
                    }`}
                  />
                  <div>
                    <p
                      className={`text-sm font-medium ${
                        r.isCompleted ? 'text-slate-500 line-through' : 'text-white'
                      }`}
                    >
                      {r.title}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Memory: {r.memoryTitle} • Due {formatMemoryDate(r.remindAt)}
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteReminder(r.id)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-rose-300"
                  aria-label="Delete reminder"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <MemoryDetailModal
        memory={selectedMemory}
        onClose={() => setSelectedMemory(null)}
        onUpdated={(updated) => {
          setSelectedMemory(updated);
          loadData();
        }}
        onDeleted={() => {
          setSelectedMemory(null);
          loadData();
        }}
        onSelectRelated={(peer) => setSelectedMemory(peer)}
      />
    </div>
  );
}
