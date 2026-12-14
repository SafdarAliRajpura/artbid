import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { appendNew, clearPagedListCache, nextPageFor, usePagedList } from '../usePagedList';

const page = (n, totalPages = 3) => ({
  items: [{ id: `a${n}` }, { id: `b${n}` }],
  meta: { page: n, totalPages, total: totalPages * 2 },
});

describe('usePagedList cache', () => {
  afterEach(() => clearPagedListCache());

  it('restores every loaded page when the visitor comes back, without refetching', async () => {
    const fetchPage = vi.fn((n) => Promise.resolve(page(n)));
    const first = renderHook(() => usePagedList(fetchPage, ['x'], { cacheKey: 'gallery' }));
    await waitFor(() => expect(first.result.current.status).toBe('success'));
    act(() => first.result.current.loadMore());
    await waitFor(() => expect(first.result.current.items).toHaveLength(4));
    first.unmount(); // navigated to an artwork

    fetchPage.mockClear();
    const back = renderHook(() => usePagedList(fetchPage, ['x'], { cacheKey: 'gallery' }));
    expect(back.result.current.status).toBe('success'); // instantly, on first render
    expect(back.result.current.items).toHaveLength(4);
    expect(fetchPage).not.toHaveBeenCalled();
  });

  it('fetches normally without a cacheKey', async () => {
    const fetchPage = vi.fn((n) => Promise.resolve(page(n)));
    const a = renderHook(() => usePagedList(fetchPage, ['y']));
    await waitFor(() => expect(a.result.current.status).toBe('success'));
    a.unmount();
    const b = renderHook(() => usePagedList(fetchPage, ['y']));
    expect(b.result.current.status).toBe('loading');
    await waitFor(() => expect(fetchPage).toHaveBeenCalledTimes(2));
  });

  it('keeps separate entries per filter', async () => {
    const fetchPage = vi.fn((n) => Promise.resolve(page(n, 1)));
    const a = renderHook(({ q }) => usePagedList(fetchPage, [q], { cacheKey: 'g' }), { initialProps: { q: 'one' } });
    await waitFor(() => expect(a.result.current.status).toBe('success'));
    a.rerender({ q: 'two' });
    await waitFor(() => expect(fetchPage).toHaveBeenCalledTimes(2));
  });
});

/** A server-side list of ids, newest first, that tests can change between requests. */
function fakeServer(count, limit) {
  const rows = Array.from({ length: count }, (_, i) => ({ id: `n${count - 1 - i}` }));
  const byPage = vi.fn(async (page) => {
    const items = rows.slice((page - 1) * limit, page * limit);
    return { items, meta: { page, limit, total: rows.length, totalPages: Math.max(1, Math.ceil(rows.length / limit)) } };
  });
  const byCursor = vi.fn(async (page, _signal, { before } = {}) => {
    const start = before ? rows.findIndex((r) => r.id === before) + 1 : 0;
    const items = rows.slice(start, start + limit);
    const more = start + limit < rows.length;
    return { items, meta: { page, limit, total: rows.length, totalPages: 1, nextCursor: more ? items.at(-1).id : null } };
  });
  return { rows, byPage, byCursor };
}

describe('usePagedList paging', () => {
  afterEach(() => clearPagedListCache());

  it('appendNew skips ids already shown', () => {
    expect(appendNew([{ id: 1 }, { id: 2 }], [{ id: 2 }, { id: 3 }, { id: 3 }])).toEqual([{ id: 1 }, { id: 2 }, { id: 3 }]);
    const same = [{ id: 1 }];
    expect(appendNew(same, [{ id: 1 }])).toBe(same);
  });

  it('nextPageFor never asks past what is loaded', () => {
    expect(nextPageFor({ page: 2, limit: 10 }, 20)).toBe(3);
    expect(nextPageFor({ page: 2, limit: 10 }, 17)).toBe(2); // 3 removed: page 2 again, overlap dropped
    expect(nextPageFor({ page: 2, limit: 10 }, 23)).toBe(3); // 3 prepended: still page 3, dupes dropped
    expect(nextPageFor({ page: 2, totalPages: 4 }, 3)).toBe(3); // no page size known
  });

  it('pages by cursor when the server offers one, with no repeats after items arrive', async () => {
    const server = fakeServer(25, 10);
    const { result } = renderHook(() => usePagedList(server.byCursor, ['feed']));
    await waitFor(() => expect(result.current.items).toHaveLength(10));
    expect(result.current.hasMore).toBe(true);

    server.rows.unshift({ id: 'new1' }, { id: 'new2' }); // arrived meanwhile
    act(() => result.current.prependItem({ id: 'new1' }));
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.items).toHaveLength(21));
    expect(server.byCursor).toHaveBeenLastCalledWith(2, expect.anything(), { before: 'n15' });
    expect(new Set(result.current.items.map((i) => i.id)).size).toBe(21);

    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.hasMore).toBe(false));
    expect(result.current.items.at(-1).id).toBe('n0');
  });

  it('does not skip items on a numbered list after some were removed here and on the server', async () => {
    const server = fakeServer(30, 10);
    const { result } = renderHook(() => usePagedList(server.byPage, ['inbox']));
    await waitFor(() => expect(result.current.items).toHaveLength(10));

    // three handled messages leave the "open" list, here and on the server
    for (const id of ['n29', 'n28', 'n27']) {
      server.rows.splice(server.rows.findIndex((r) => r.id === id), 1);
      act(() => result.current.removeItem(id));
    }
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.status).toBe('success'));
    await waitFor(() => expect(result.current.items.length).toBeGreaterThan(7));

    const ids = result.current.items.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    // n19..n17 slid onto page 1 on the server; page-number paging would have skipped them
    expect(ids).toEqual(expect.arrayContaining(['n19', 'n18', 'n17']));
    expect(ids.slice(0, 7)).toEqual(['n26', 'n25', 'n24', 'n23', 'n22', 'n21', 'n20']);
  });

  it('lets a page adjust its meta in place', async () => {
    const fetchPage = vi.fn(async () => ({ items: [{ id: 'a' }], meta: { page: 1, totalPages: 1, open: 4 } }));
    const { result } = renderHook(() => usePagedList(fetchPage, ['m']));
    await waitFor(() => expect(result.current.meta?.open).toBe(4));
    act(() => result.current.patchMeta((meta) => ({ ...meta, open: meta.open - 1 })));
    expect(result.current.meta.open).toBe(3);
  });
});
