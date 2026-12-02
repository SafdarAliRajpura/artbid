import { useCallback, useEffect } from 'react';
import { ADMIN_CHANGED } from './api';
import { useSearchParams } from 'react-router';
import { Alert, Badge, Button, Skeleton } from '@/components/ui';
import { LoadMore } from '@/components/ui';
import { cn } from '@/lib/cn';

/** A filter kept in the address (so links like ?role=artist work and Back restores it). */
export function useQueryFilter(name, fallback = '') {
  const [params, setParams] = useSearchParams();
  const value = params.get(name) ?? fallback;
  const set = useCallback(
    (next) =>
      setParams(
        (current) => {
          const out = new URLSearchParams(current);
          if (next === fallback || next === '' || next == null) out.delete(name);
          else out.set(name, String(next));
          return out;
        },
        { replace: true }
      ),
    [name, fallback, setParams]
  );
  return [value, set];
}

export function PageHeader({ eyebrow, title, description, children }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="eyebrow text-accent">{eyebrow}</p>}
        <h1 className="mt-2 text-display-md">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-pretty text-fg-muted">{description}</p>}
      </div>
      {children}
    </header>
  );
}

export function Toolbar({ children }) {
  return <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">{children}</div>;
}

/**
 * A scrollable table with sticky header styling. `columns`: [{ key, label, className }];
 * `row(item)` returns the cells in the same order.
 */
export function DataTable({ list, columns, row, empty, rowKey = (item) => item.id, onRowClick }) {
  if (list.status === 'loading' && !list.items.length) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-16 rounded-lg" />
        ))}
      </div>
    );
  }
  if (list.status === 'error' && !list.items.length) {
    return (
      <Alert>
        {list.error?.message || "Couldn't load this list."}{' '}
        <Button variant="ghost" size="sm" onClick={list.reload}>
          Try again
        </Button>
      </Alert>
    );
  }
  if (!list.items.length) {
    return <p className="rounded-xl border border-dashed border-line-strong px-6 py-14 text-center text-fg-muted">{empty}</p>;
  }
  const click = (item) => (event) => {
    // buttons and links in the row do their own thing
    if (onRowClick && !event.target.closest('a, button, input')) onRowClick(item);
  };

  return (
    <div className="space-y-4">
      {/* phones: one card per row, the first cell as its title and the rest as labelled lines */}
      <ul className="space-y-3 sm:hidden" data-reveal-stagger>
        {list.items.map((item) => {
          const cells = row(item);
          return (
            <li
              key={rowKey(item)}
              onClick={click(item)}
              className={cn(
                'rounded-xl border border-line bg-surface p-4 shadow-card',
                onRowClick && 'cursor-pointer active:bg-hover'
              )}
            >
              {cells[0]}
              <dl className="mt-3 grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 text-sm">
                {cells.slice(1).map((cell, i) => {
                  const column = columns[i + 1];
                  if (cell == null || cell === false || !column.label) return null;
                  return (
                    <div key={column.key} className="contents">
                      <dt className="text-xs uppercase tracking-[0.12em] text-fg-subtle">{column.mobileLabel ?? column.label}</dt>
                      <dd className="min-w-0 text-right">{cell}</dd>
                    </div>
                  );
                })}
              </dl>
              {columns.map((column, i) =>
                !column.label && cells[i] ? (
                  <div key={column.key} className="mt-3 flex justify-end border-t border-line pt-3">
                    {cells[i]}
                  </div>
                ) : null
              )}
            </li>
          );
        })}
      </ul>

      <div className="hidden overflow-x-auto rounded-xl border border-line bg-surface shadow-card sm:block">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-line bg-[color-mix(in_oklab,var(--surface)_60%,var(--canvas))] text-xs uppercase tracking-[0.12em] text-fg-subtle">
            <tr>
              {columns.map((c) => (
                <th key={c.key} scope="col" className={cn('whitespace-nowrap px-4 py-3 font-medium', c.className)}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line" data-reveal-stagger>
            {list.items.map((item) => (
              <tr
                key={rowKey(item)}
                className={cn('transition-colors hover:bg-hover', onRowClick && 'cursor-pointer')}
                onClick={onRowClick ? click(item) : undefined}
              >
                {row(item).map((cell, i) => (
                  <td key={columns[i].key} className={cn('px-4 py-3 align-middle', columns[i].className)}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-center text-xs text-fg-subtle">
        Showing {list.items.length} of {list.meta?.total ?? list.items.length}
      </p>
      <LoadMore list={list} />
    </div>
  );
}

const PAYMENT_TONES = {
  paid: 'success',
  awaiting: 'warning',
  refunded: 'info',
  none: 'neutral',
  partially_refunded: 'info',
  failed: 'danger',
  created: 'neutral',
};
const PAYMENT_LABELS = {
  paid: 'Paid',
  awaiting: 'Awaiting',
  refunded: 'Refunded',
  none: '—',
  partially_refunded: 'Part refunded',
  failed: 'Failed',
  created: 'Started',
};

export function PaymentBadge({ status }) {
  if (!status || status === 'none') return <span className="text-fg-subtle">—</span>;
  return <Badge tone={PAYMENT_TONES[status] ?? 'neutral'}>{PAYMENT_LABELS[status] ?? status}</Badge>;
}

/** Reloads a list when a detail panel changes something of `kind` (see announceChange). */
export function useReloadOn(kind, reload) {
  useEffect(() => {
    const onChange = (event) => event.detail?.kind === kind && reload();
    window.addEventListener(ADMIN_CHANGED, onChange);
    return () => window.removeEventListener(ADMIN_CHANGED, onChange);
  }, [kind, reload]);
}
