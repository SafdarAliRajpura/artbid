import { useMemo } from 'react';
import { useColumnCount } from '@/hooks/useColumnCount';

/**
 * Stable masonry: each item goes into the currently shortest column (by aspect ratio),
 * so appending "Load more" items never reshuffles existing cards.
 */
export function MasonryGrid({ items, renderItem, getRatio, maxColumns = 4, captionRatio = 0.32 }) {
  const columnCount = useColumnCount(maxColumns);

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
    <div className="flex items-start gap-6">
      {columns.map((column, index) => (
        <div key={index} className="flex min-w-0 flex-1 flex-col gap-6">
          {column.items.map(renderItem)}
        </div>
      ))}
    </div>
  );
}
