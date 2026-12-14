import { describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useAsync } from '../useAsync';

describe('useAsync', () => {
  it('keeps the last good data when a reload of the same thing fails', async () => {
    const loader = vi.fn().mockResolvedValueOnce({ sales: 5 }).mockRejectedValueOnce(new Error('Server asleep'));
    const { result } = renderHook(() => useAsync(loader, ['overview']));
    await waitFor(() => expect(result.current.data).toEqual({ sales: 5 }));

    act(() => result.current.reload());
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.data).toEqual({ sales: 5 });
    expect(result.current.error.message).toBe('Server asleep');
  });

  it("never shows one key's data under another key's error", async () => {
    const loader = vi.fn((signal, id) => (id === 'a' ? Promise.resolve({ id: 'a' }) : Promise.reject(new Error('Not found'))));
    const { result, rerender } = renderHook(({ id }) => useAsync((signal) => loader(signal, id), [id]), {
      initialProps: { id: 'a' },
    });
    await waitFor(() => expect(result.current.data).toEqual({ id: 'a' }));

    rerender({ id: 'b' });
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.data).toBeNull();
  });

  it('recovers on retry', async () => {
    const loader = vi.fn().mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce([1, 2]);
    const { result } = renderHook(() => useAsync(loader, []));
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.data).toBeNull();
    act(() => result.current.reload());
    await waitFor(() => expect(result.current.data).toEqual([1, 2]));
  });
});
