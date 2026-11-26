import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { clearPagedListCache, usePagedList } from '../usePagedList';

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
