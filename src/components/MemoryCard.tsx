import { motion } from 'framer-motion';
import { Calendar, Heart, MapPin, Paperclip } from 'lucide-react';
import { formatMemoryDate, MEMORY_CATEGORIES } from '../lib/categories';
import { Memory } from '../types/memory';
import { CategoryBadge } from './CategoryBadge';

export function MemoryCard({
  memory,
  onSelect,
  onToggleFavorite,
  subtitleBadge,
}: {
  memory: Memory;
  onSelect: (memory: Memory) => void;
  onToggleFavorite?: (memory: Memory, e: React.MouseEvent) => void;
  subtitleBadge?: string;
}) {
  const cat = MEMORY_CATEGORIES[memory.category] || MEMORY_CATEGORIES.personal_note;

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -3 }}
      transition={{ duration: 0.22 }}
      onClick={() => onSelect(memory)}
      className="glass-panel glass-panel-hover group relative flex cursor-pointer flex-col justify-between rounded-2xl p-5"
    >
      <div>
        <div className="mb-3 flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <CategoryBadge category={memory.category} size="xs" />
            {memory.isSample && (
              <span className="rounded-full border border-amber-400/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-amber-300">
                Sample
              </span>
            )}
          </div>

          {onToggleFavorite && (
            <button
              type="button"
              onClick={(e) => onToggleFavorite(memory, e)}
              aria-label={memory.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
              className={`rounded-lg p-1.5 transition ${
                memory.isFavorite
                  ? 'bg-rose-500/15 text-rose-400'
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              <Heart className={`h-4 w-4 ${memory.isFavorite ? 'fill-current' : ''}`} />
            </button>
          )}
        </div>

        <h3 className="font-display line-clamp-2 text-base font-semibold text-white transition group-hover:text-[#C4B5FD]">
          {memory.title}
        </h3>

        <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-300/85">
          {memory.aiSummary || memory.description}
        </p>

        {subtitleBadge && (
          <div className="mt-3 rounded-lg border border-[#38BDF8]/25 bg-[#38BDF8]/10 px-2.5 py-1.5 text-[11px] text-sky-200">
            {subtitleBadge}
          </div>
        )}
      </div>

      <div className="mt-4 border-t border-white/10 pt-3">
        {memory.tags.length > 0 && (
          <div className="mb-2.5 flex flex-wrap gap-1.5">
            {memory.tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="rounded-md bg-white/5 px-2 py-0.5 text-[11px] text-slate-300"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3 w-3" style={{ color: cat.color }} />
            {formatMemoryDate(memory.memoryDate)}
          </span>
          <div className="flex items-center gap-2.5">
            {memory.location && (
              <span className="inline-flex max-w-[115px] items-center gap-1 truncate">
                <MapPin className="h-3 w-3 text-[#38BDF8]" />
                {memory.location}
              </span>
            )}
            {memory.fileName && (
              <span className="inline-flex items-center gap-1 text-[#C4B5FD]">
                <Paperclip className="h-3 w-3" />
              </span>
            )}
          </div>
        </div>
      </div>
    </motion.article>
  );
}
