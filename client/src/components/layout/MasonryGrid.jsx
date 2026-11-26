import { useMemo } from 'react';
import { useColumnCount } from '@/hooks/useColumnCount';
import { cn } from '@/lib/cn';

/**
 * Stable masonry: each item goes into the currently shortest column (by aspect ratio),
 * so appending "Load more" items never reshuffles existing cards.
 */
export function MasonryGrid({ items, renderItem, getRatio, maxColumns = 4, minColumns = 1, captionRatio = 0.32 }) {
  const columnCount = Math.max(minColumns, useColumnCount(maxColumns));
  // Multi-column on phones needs tighter gutters.
  const compact = minColumns > 1;

  const columns = useMemo(() => {
    const cols = Array.from({ length: columnCount }, () => ({ height: 0, items: [] }));
    for (const item of items) {
      const shortest = cols.reduce((min, col) => (col.height < min.height ? col : min), cols[0]);
      shortest.items.push(item);
      shortest.height += getRatio(item) + captionRatio;
    }
    return cols;
  }, [items, columnCount, getRatio, captionRatio]);

  return (
    <div className={cn('flex items-start', compact ? 'gap-3 sm:gap-6' : 'gap-6')}>
      {columns.map((column, index) => (
        <div key={index} className={cn('flex min-w-0 flex-1 flex-col', compact ? 'gap-6 sm:gap-8' : 'gap-6')}>
          {column.items.map(renderItem)}
        </div>
      ))}
    </div>
  );
}
