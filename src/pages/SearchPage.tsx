import { Calendar, Filter, Loader2, Search, Sparkles } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { EmptyState } from '../components/EmptyState';
import { MemoryCard } from '../components/MemoryCard';
import { MemoryDetailModal } from '../components/MemoryDetailModal';
import { api } from '../lib/api';
import { CATEGORY_LIST } from '../lib/categories';
import { Memory, SearchResult } from '../types/memory';

const SUGGESTED_QUERIES = [
  'Show the birthday photos from last year.',
  'Find my old Java notes.',
  'What was the name of the place I visited?',
  'Find the voice recording about my college project.',
  'Show documents related to my job applications.',
  'பிறந்தநாள் photos',
  'kodaikanal payanam',
];

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searchedOnce, setSearchedOnce] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedMemory, setSelectedMemory] = useState<Memory | null>(null);

  const runSearch = async (
    qVal = query,
    catVal = category,
    fromVal = dateFrom,
    toVal = dateTo
  ) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.searchMemories({
        query: qVal,
        category: catVal,
        dateFrom: fromVal || undefined,
        dateTo: toVal || undefined,
      });
      setResults(res.results);
      setSearchedOnce(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const initialQ = searchParams.get('q') || '';
    runSearch(initialQ, category, dateFrom, dateTo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchParams(query.trim() ? { q: query.trim() } : {});
    runSearch(query, category, dateFrom, dateTo);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
          AI Memory Search
        </h1>
        <p className="mt-1 text-sm text-slate-300/85">
          Natural language, semantic, keyword, English, Tamil (தமிழ்), and Tanglish search across your vault.
        </p>
      </div>

      {/* Search Bar & Filters */}
      <form onSubmit={handleSubmit} className="glass-panel space-y-4 rounded-2xl p-5">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="flex flex-1 items-center gap-3 rounded-xl border border-white/15 bg-[#080B18]/80 px-4 py-3 focus-within:border-[#38BDF8]">
            <Search className="h-5 w-5 text-[#38BDF8]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ask anything: 'Find my old Java notes' or 'பிறந்தநாள் photos'..."
              className="w-full bg-transparent text-sm text-white placeholder-slate-400 outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8] px-6 py-3 text-sm font-semibold text-white shadow-violet-glow transition hover:opacity-95 disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            Search
          </button>
        </div>

        {/* Filters */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#080B18]/70 px-3 py-2">
            <Filter className="h-4 w-4 text-[#C4B5FD]" />
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                runSearch(query, e.target.value, dateFrom, dateTo);
              }}
              className="w-full bg-transparent text-xs text-white outline-none"
            >
              <option value="all" className="bg-[#10162A]">
                All Categories
              </option>
              {CATEGORY_LIST.map((c) => (
                <option key={c.id} value={c.id} className="bg-[#10162A]">
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#080B18]/70 px-3 py-2">
            <Calendar className="h-4 w-4 text-[#38BDF8]" />
            <span className="text-[11px] text-slate-400">From:</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                runSearch(query, category, e.target.value, dateTo);
              }}
              className="w-full bg-transparent text-xs text-white outline-none"
            />
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#080B18]/70 px-3 py-2">
            <Calendar className="h-4 w-4 text-[#38BDF8]" />
            <span className="text-[11px] text-slate-400">To:</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                runSearch(query, category, dateFrom, e.target.value);
              }}
              className="w-full bg-transparent text-xs text-white outline-none"
            />
          </div>
        </div>

        {/* Suggested Queries */}
        <div className="flex flex-wrap gap-2 pt-1">
          {SUGGESTED_QUERIES.map((sq) => (
            <button
              key={sq}
              type="button"
              onClick={() => {
                setQuery(sq);
                setSearchParams({ q: sq });
                runSearch(sq, category, dateFrom, dateTo);
              }}
              className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-300 transition hover:border-[#8B5CF6]/50 hover:text-white"
            >
              {sq}
            </button>
          ))}
        </div>
      </form>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* Results */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="glass-panel h-48 animate-pulse rounded-2xl" />
          ))}
        </div>
      ) : searchedOnce && results.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No Matching Memories Found"
          description="MemoryMap AI never invents answers or memories. Try broader keywords, clear your date filters, or capture a new memory about this topic."
          actionLabel="Clear Search Filters"
          onAction={() => {
            setQuery('');
            setCategory('all');
            setDateFrom('');
            setDateTo('');
            runSearch('', 'all', '', '');
          }}
        />
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>
              Found <strong className="text-white">{results.length}</strong> matching{' '}
              {results.length === 1 ? 'memory' : 'memories'}
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {results.map((hit) => (
              <MemoryCard
                key={hit.memory.id}
                memory={hit.memory}
                onSelect={setSelectedMemory}
                subtitleBadge={`${hit.matchType.replace('_', ' ').toUpperCase()} (${Math.round(
                  hit.score * 100
                )}%): ${hit.matchReason}`}
              />
            ))}
          </div>
        </div>
      )}

      <MemoryDetailModal
        memory={selectedMemory}
        onClose={() => setSelectedMemory(null)}
        onUpdated={(updated) => {
          setResults((prev) =>
            prev.map((r) => (r.memory.id === updated.id ? { ...r, memory: updated } : r))
          );
          setSelectedMemory(updated);
        }}
        onDeleted={(id) => {
          setResults((prev) => prev.filter((r) => r.memory.id !== id));
          setSelectedMemory(null);
        }}
        onSelectRelated={(peer) => setSelectedMemory(peer)}
      />
    </div>
  );
}
