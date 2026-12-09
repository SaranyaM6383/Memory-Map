import { Heart } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { EmptyState } from '../components/EmptyState';
import { MemoryCard } from '../components/MemoryCard';
import { MemoryDetailModal } from '../components/MemoryDetailModal';
import { api } from '../lib/api';
import { Memory } from '../types/memory';

export function FavoritesPage() {
  const navigate = useNavigate();
  const [memories, setMemories] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedMemory, setSelectedMemory] = useState<Memory | null>(null);

  useEffect(() => {
    api
      .listMemories({ favorite: true })
      .then((res) => setMemories(res.memories))
      .finally(() => setLoading(false));
  }, []);

  const handleToggleFavorite = async (mem: Memory, e: React.MouseEvent) => {
    e.stopPropagation();
    await api.updateMemory(mem.id, { isFavorite: false });
    setMemories((prev) => prev.filter((m) => m.id !== mem.id));
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <Heart className="h-5 w-5 fill-rose-400 text-rose-400" />
          <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
            Favorite Memories
          </h1>
        </div>
        <p className="mt-1 text-sm text-slate-300/85">
          Your starred milestones, treasured photos, and essential notes.
        </p>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="glass-panel h-48 animate-pulse rounded-2xl" />
          ))}
        </div>
      ) : memories.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="No Favorite Memories Yet"
          description="Tap the heart icon on any memory card across Overview, Search, or Timeline to pin your most cherished moments here."
          actionLabel="Explore Overview"
          onAction={() => navigate('/app')}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {memories.map((m) => (
            <MemoryCard
              key={m.id}
              memory={m}
              onSelect={setSelectedMemory}
              onToggleFavorite={handleToggleFavorite}
            />
          ))}
        </div>
      )}

      <MemoryDetailModal
        memory={selectedMemory}
        onClose={() => setSelectedMemory(null)}
        onUpdated={(updated) => {
          if (!updated.isFavorite) {
            setMemories((prev) => prev.filter((m) => m.id !== updated.id));
          } else {
            setMemories((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
          }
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
