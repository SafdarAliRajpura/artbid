import { useEffect, useState } from 'react';
import { Input, Select } from '@/components/ui';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { MEDIUMS, mediumLabel } from '@/lib/media';
import { cn } from '@/lib/cn';

const chipClass = (active) =>
  cn(
    'shrink-0 rounded-full border px-4 py-1.5 text-sm transition-colors duration-200',
    active
      ? 'border-accent bg-accent-soft text-accent'
      : 'border-line-strong text-fg-muted hover:border-fg-subtle hover:text-fg'
  );

export function ArtworkFilters({ values, onChange, total }) {
  const [search, setSearch] = useState(values.q);
  const debouncedSearch = useDebouncedValue(search, 350);

  useEffect(() => {
    if (debouncedSearch !== values.q) onChange('q', debouncedSearch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  useEffect(() => {
    setSearch(values.q);
  }, [values.q]);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-[1fr_12rem_12rem]">
        <Input
          type="search"
          aria-label="Search artworks"
          placeholder="Search titles, tags, descriptions…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <Select aria-label="Filter by status" value={values.status} onChange={(e) => onChange('status', e.target.value)}>
          <option value="">All statuses</option>
          <option value="in_auction">In auction</option>
          <option value="available">Available</option>
          <option value="sold">Sold</option>
        </Select>
        <Select aria-label="Sort artworks" value={values.sort} onChange={(e) => onChange('sort', e.target.value)}>
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="title">Title A–Z</option>
        </Select>
      </div>

      <div className="flex items-center justify-between gap-4">
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0" role="group" aria-label="Filter by medium">
          <button type="button" aria-pressed={!values.medium} className={chipClass(!values.medium)} onClick={() => onChange('medium', '')}>
            All
          </button>
          {MEDIUMS.map((medium) => (
            <button
              key={medium}
              type="button"
              aria-pressed={values.medium === medium}
              className={chipClass(values.medium === medium)}
              onClick={() => onChange('medium', values.medium === medium ? '' : medium)}
            >
              {mediumLabel(medium)}
            </button>
          ))}
        </div>
        {typeof total === 'number' && (
          <p className="hidden shrink-0 text-sm tabular-nums text-fg-subtle lg:block" aria-live="polite">
            {total} {total === 1 ? 'work' : 'works'}
          </p>
        )}
      </div>
    </div>
  );
}
