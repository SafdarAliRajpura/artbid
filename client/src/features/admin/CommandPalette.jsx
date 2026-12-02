import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Avatar, Badge, Spinner } from '@/components/ui';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { isCanceled } from '@/lib/api';
import { roleLabel } from '@/lib/roles';
import { cn } from '@/lib/cn';
import { adminApi } from './api';
import { usePanel } from './panels';
import { Thumb } from './components';
import { Icon } from './icons';

const PAGES = [
  { label: 'Overview', to: '/admin', icon: 'overview' },
  { label: 'Live floor', to: '/admin/live', icon: 'live' },
  { label: 'Auctions', to: '/admin/auctions', icon: 'auctions' },
  { label: 'Overdue payments', to: '/admin/auctions?overdue=true', icon: 'payments' },
  { label: 'Users', to: '/admin/users', icon: 'users' },
  { label: 'Artworks', to: '/admin/artworks', icon: 'artworks' },
  { label: 'Payments', to: '/admin/payments', icon: 'payments' },
  { label: 'Messages', to: '/admin/messages', icon: 'messages' },
  { label: 'Homepage & announcement', to: '/admin/homepage', icon: 'site' },
  { label: 'System health', to: '/admin/health', icon: 'shield' },
  { label: 'Action log', to: '/admin/log', icon: 'log' },
];

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
export const SHORTCUT = isMac ? '⌘K' : 'Ctrl K';

/** Opens with Ctrl/⌘+K or "/" (outside text fields), or `window.dispatchEvent(new Event('artbid:search'))`. */
export function CommandPalette() {
  const ref = useRef(null);
  const inputRef = useRef(null);
  const navigate = useNavigate();
  const { open: openPanel } = usePanel();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const query = useDebouncedValue(q.trim(), 220);
  const [result, setResult] = useState({ status: 'idle', data: null });
  const [active, setActive] = useState(0);

  useEffect(() => {
    const onKey = (event) => {
      const typing = /input|textarea|select/i.test(event.target?.tagName ?? '') || event.target?.isContentEditable;
      if ((event.key === 'k' && (event.ctrlKey || event.metaKey)) || (event.key === '/' && !typing)) {
        event.preventDefault();
        setOpen(true);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener('keydown', onKey);
    window.addEventListener('artbid:search', onOpen);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('artbid:search', onOpen);
    };
  }, []);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      setQ('');
      setActive(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (query.length < 2) {
      setResult({ status: 'idle', data: null });
      return undefined;
    }
    const controller = new AbortController();
    setResult((r) => ({ ...r, status: 'loading' }));
    adminApi
      .search(query, controller.signal)
      .then((data) => setResult({ status: 'success', data }))
      .catch((err) => !isCanceled(err) && setResult({ status: 'error', data: null }));
    return () => controller.abort();
  }, [query]);

  // one flat list of choices, in the order shown, so the arrow keys walk through all groups
  const groups = useMemo(() => {
    const lower = q.trim().toLowerCase();
    const pages = PAGES.filter((p) => !lower || p.label.toLowerCase().includes(lower)).map((p) => ({
      key: `page:${p.to}`,
      group: 'Go to',
      run: () => navigate(p.to),
      render: () => (
        <>
          <Icon name={p.icon} className="size-4 text-fg-subtle" />
          <span className="text-fg">{p.label}</span>
        </>
      ),
    }));
    const d = result.data;
    if (!d) return pages.length ? [{ title: 'Go to', items: pages }] : [];
    const out = [];
    const add = (title, items) => items.length && out.push({ title, items });
    add(
      'Members',
      d.users.map((u) => ({
        key: `user:${u.id}`,
        run: () => openPanel('user', u.id),
        render: () => (
          <>
            <Avatar name={u.name} src={u.avatarUrl} size="sm" />
            <span className="min-w-0 flex-1 truncate text-fg">
              {u.name} <span className="text-fg-subtle">{u.email}</span>
            </span>
            <Badge>{roleLabel(u.role)}</Badge>
            {!u.isActive && <Badge tone="danger">Off</Badge>}
          </>
        ),
      }))
    );
    add(
      'Auctions',
      d.auctions.map((a) => ({
        key: `auction:${a.id}`,
        run: () => openPanel('auction', a.id),
        render: () => (
          <>
            <Thumb image={a.image} className="size-7" />
            <span className="min-w-0 flex-1 truncate text-fg">{a.title}</span>
            <span className="text-xs capitalize text-fg-subtle">{a.status}</span>
          </>
        ),
      }))
    );
    add(
      'Artworks',
      d.artworks.map((w) => ({
        key: `artwork:${w.id}`,
        run: () => navigate(`/admin/artworks?q=${encodeURIComponent(w.title)}`),
        render: () => (
          <>
            <Thumb image={w.image} className="size-7" />
            <span className="min-w-0 flex-1 truncate text-fg">
              {w.title} <span className="text-fg-subtle">{w.artist}</span>
            </span>
            {w.hidden && <Badge tone="warning">Hidden</Badge>}
          </>
        ),
      }))
    );
    add(
      'Payments',
      d.payments.map((p) => ({
        key: `payment:${p.id}`,
        run: () => openPanel('payment', p.id),
        render: () => (
          <>
            <Icon name="coin" className="size-4 text-fg-subtle" />
            <span className="min-w-0 flex-1 truncate text-fg">
              {p.title} <code className="text-xs text-fg-subtle">{p.reference}</code>
            </span>
            <span className="text-sm tabular-nums text-fg">{p.amount}</span>
          </>
        ),
      }))
    );
    add(
      'Messages',
      d.messages.map((m) => ({
        key: `message:${m.id}`,
        run: () => navigate(`/admin/messages?state=${m.handled ? 'handled' : 'open'}`),
        render: () => (
          <>
            <Icon name="messages" className="size-4 text-fg-subtle" />
            <span className="min-w-0 flex-1 truncate text-fg">
              {m.name} <span className="text-fg-subtle">{m.topic}</span>
            </span>
          </>
        ),
      }))
    );
    add('Go to', pages);
    return out;
  }, [q, result.data, navigate, openPanel]);

  const flat = groups.flatMap((g) => g.items);
  useEffect(() => setActive(0), [result.data, q]);

  const choose = (item) => {
    setOpen(false);
    item?.run();
  };

  return (
    <dialog
      ref={ref}
      aria-label="Search the dashboard"
      onCancel={(event) => {
        event.preventDefault();
        setOpen(false);
      }}
      onClick={(event) => event.target === event.currentTarget && setOpen(false)}
      className="mx-auto mt-[12vh] w-[min(40rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-line-strong bg-surface-raised p-0 text-fg shadow-frame backdrop:bg-canvas/70 backdrop:backdrop-blur-sm open:motion-safe:animate-scale-in"
    >
      <div className="flex items-center gap-3 border-b border-line px-4">
        <Icon name="search" className="size-5 text-fg-subtle" />
        <input
          ref={inputRef}
          value={q}
          onChange={(event) => setQ(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              setActive((i) => Math.min(flat.length - 1, i + 1));
            } else if (event.key === 'ArrowUp') {
              event.preventDefault();
              setActive((i) => Math.max(0, i - 1));
            } else if (event.key === 'Enter') {
              event.preventDefault();
              choose(flat[active]);
            }
          }}
          placeholder="Search members, lots, artworks, pay_… IDs, or jump to a page"
          aria-label="Search"
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-results"
          aria-activedescendant={flat[active] ? `palette-${flat[active].key}` : undefined}
          className="h-14 flex-1 bg-transparent text-base text-fg placeholder:text-fg-subtle focus:outline-none"
        />
        {result.status === 'loading' && <Spinner size="sm" />}
        <kbd className="rounded border border-line px-1.5 py-0.5 text-[0.6875rem] text-fg-subtle">Esc</kbd>
      </div>
      <div id="palette-results" role="listbox" className="max-h-[60vh] overflow-y-auto p-2">
        {q.trim().length >= 2 && result.status === 'success' && flat.length === 0 && (
          <p className="px-3 py-8 text-center text-sm text-fg-subtle">Nothing matches “{q.trim()}”.</p>
        )}
        {groups.map((g) => (
          <div key={g.title} className="mb-1">
            <p className="px-3 pb-1 pt-2 text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-fg-subtle">{g.title}</p>
            {g.items.map((item) => {
              const index = flat.indexOf(item);
              return (
                <button
                  key={item.key}
                  id={`palette-${item.key}`}
                  type="button"
                  role="option"
                  aria-selected={index === active}
                  onMouseMove={() => setActive(index)}
                  onClick={() => choose(item)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm',
                    index === active ? 'bg-accent-soft' : 'hover:bg-hover'
                  )}
                >
                  {item.render()}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <p className="flex gap-4 border-t border-line px-4 py-2 text-[0.6875rem] text-fg-subtle">
        <span>↑↓ to move</span>
        <span>Enter to open</span>
        <span>{SHORTCUT} anywhere</span>
      </p>
    </dialog>
  );
}
