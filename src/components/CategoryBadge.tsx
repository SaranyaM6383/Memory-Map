import { MEMORY_CATEGORIES } from '../lib/categories';
import { MemoryCategory } from '../types/memory';

export function CategoryBadge({
  category,
  size = 'sm',
}: {
  category: MemoryCategory;
  size?: 'xs' | 'sm';
}) {
  const meta = MEMORY_CATEGORIES[category] || MEMORY_CATEGORIES.personal_note;
  const Icon = meta.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border ${meta.bgClass} ${meta.textClass} ${meta.borderClass} ${
        size === 'xs' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      } font-medium tracking-wide`}
    >
      <Icon className={size === 'xs' ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
      <span>{meta.singular}</span>
    </span>
  );
}
