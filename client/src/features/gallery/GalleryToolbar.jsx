import { useEffect, useState } from 'react';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { MEDIUMS, mediumLabel } from '@/lib/media';
import { cn } from '@/lib/cn';
import { useScrollEdges } from '@/hooks/useScrollEdges';
import { SearchField, SegmentedControl } from '@/components/ui';
import { artworkStatusStyle } from '@/features/artworks/status';

const STATUSES = [
  { value: '', label: 'All works' },
  { value: 'in_auction', label: 'On the block' },
  { value: 'available', label: 'Available' },
  { value: 'sold', label: 'Sold' },
];

const SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'title', label: 'Title A–Z' },
];

function Room({ active, onClick, children }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'relative shrink-0 pb-2 pt-1 font-display text-lg transition-colors duration-200 sm:text-xl',
        active ? 'text-fg' : 'text-fg-subtle hover:text-fg-muted'
      )}
    >
      {children}
      <span
        aria-hidden="true"
        className={cn(
          'absolute inset-x-0 bottom-0 h-px origin-left bg-accent transition-transform duration-300 ease-gallery',
          active ? 'scale-x-100' : 'scale-x-0'
        )}
      />
    </button>
  );
}

/**
 * Sticky exhibition toolbar: mediums as "rooms", status as a segmented control, search and sort.
 * `mediums` lists the rooms that have works (null shows every medium); the open room always stays.
 */
export function GalleryToolbar({ values, onChange, total, onClear, mediums = null, byColour = false }) {
  const [search, setSearch] = useState(values.q);
  const debouncedSearch = useDebouncedValue(search, 350);

  useEffect(() => {
    if (debouncedSearch !== values.q) onChange('q', debouncedSearch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  useEffect(() => {
    setSearch(values.q);
  }, [values.q]);

  const roomsScroll = useScrollEdges();
  const hasFilters = Boolean(values.q || values.medium || values.status || values.colour);
  const statusOptions = STATUSES.map((status) => ({
    ...status,
    dot: status.value && status.value !== 'available' ? artworkStatusStyle(status.value).dot : undefined,
  }));
  const rooms = mediums ? MEDIUMS.filter((m) => mediums.includes(m) || m === values.medium) : MEDIUMS;

  return (
    <div className="-mx-4 border-y border-line bg-canvas/95 px-4 md:bg-canvas/85 md:backdrop-blur-md sm:-mx-6 sm:px-6 md:sticky md:top-16 md:z-30 lg:-mx-8 lg:px-8">
      <div
        ref={roomsScroll.ref}
        role="group"
        aria-label="Rooms by medium"
        style={roomsScroll.style}
        className="scroll-fade-x -mx-4 flex gap-6 overflow-x-auto px-4 pt-3 [scrollbar-width:none] sm:gap-8 [&::-webkit-scrollbar]:hidden"
      >
        <Room active={!values.medium} onClick={() => onChange('medium', '')}>
          All rooms
        </Room>
        {rooms.map((medium) => (
          <Room
            key={medium}
            active={values.medium === medium}
            onClick={() => onChange('medium', values.medium === medium ? '' : medium)}
          >
            {mediumLabel(medium)}
          </Room>
        ))}
      </div>

      <div className="flex flex-col gap-3 border-t border-line py-3 lg:flex-row lg:items-center lg:justify-between">
        <SegmentedControl
          label="Filter by status"
          value={values.status}
          onChange={(status) => onChange('status', status)}
          options={statusOptions}
          className="self-start"
        />

        {/* searching and sorting don't apply while works are ranked by colour */}
        <div className={cn('flex items-center gap-3', byColour && 'hidden')}>
          <SearchField
            label="Search artworks"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search works"
            className="flex-1 lg:w-64 lg:flex-none"
          />
          <label className="shrink-0">
            <span className="sr-only">Sort artworks</span>
            <select
              value={values.sort}
              onChange={(event) => onChange('sort', event.target.value)}
              className="h-10 rounded-full border border-line-strong bg-surface-sunken px-4 text-sm text-fg transition-colors hover:border-fg-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
            >
              {SORTS.map((sort) => (
                <option key={sort.value} value={sort.value}>
                  {sort.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {(typeof total === 'number' || hasFilters) && (
        <div className="flex items-center justify-between gap-4 border-t border-line py-2 text-sm">
          <p className="tabular-nums text-fg-subtle" aria-live="polite">
            {typeof total === 'number' ? `${total} ${total === 1 ? 'work' : 'works'} on view` : ' '}
          </p>
          {hasFilters && (
            <button type="button" onClick={onClear} className="text-accent underline-offset-4 hover:underline">
              Clear filters
            </button>
          )}
        </div>
      )}
    </div>
  );
}
