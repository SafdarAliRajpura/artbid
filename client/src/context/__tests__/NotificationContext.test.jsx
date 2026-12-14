import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { NotificationProvider } from '../NotificationContext';
import { notificationsApi } from '@/features/notifications/api';
import { paymentsApi } from '@/features/payments/api';

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ status: 'authenticated', user: { id: 'u1' } }) }));
vi.mock('@/context/ToastContext', () => ({ useToast: () => ({ show: vi.fn() }) }));
vi.mock('@/hooks/useSocket', () => ({ useSocketConnected: () => true, useSocketEvent: () => {} }));
vi.mock('@/features/notifications/WinnerModal', () => ({
  WinnerModal: ({ notification }) => (notification ? <p data-testid="winner">{notification.id}</p> : null),
}));

const win = (id, auctionId) => ({ id, type: 'auction_won', readAt: null, data: { auctionId } });
let unreadWins = [];
vi.mock('@/features/notifications/api', () => ({
  notificationsApi: {
    list: vi.fn(async (params) =>
      params.type === 'auction_won' ? { items: unreadWins } : { items: [], meta: { unreadCount: 1 } }
    ),
    markRead: vi.fn(async () => ({})),
  },
}));
vi.mock('@/features/payments/api', () => ({ paymentsApi: { forAuction: vi.fn() } }));

const renderProvider = () =>
  render(
    <MemoryRouter>
      <NotificationProvider>
        <span />
      </NotificationProvider>
    </MemoryRouter>
  );

beforeEach(() => {
  unreadWins = [win('n1', 'a1')];
});
afterEach(() => vi.clearAllMocks());

describe('winner pop-up after sign-in', () => {
  it('celebrates a win that still waits for payment', async () => {
    paymentsApi.forAuction.mockResolvedValueOnce({ viewer: 'buyer', status: 'awaiting', canPay: true });
    renderProvider();
    expect(await screen.findByTestId('winner')).toHaveTextContent('n1');
    expect(notificationsApi.markRead).not.toHaveBeenCalled();
  });

  it('stays quiet for a lot that is already paid, and marks the notice read', async () => {
    paymentsApi.forAuction.mockResolvedValueOnce({ viewer: 'buyer', status: 'paid', canPay: false });
    renderProvider();
    await waitFor(() => expect(notificationsApi.markRead).toHaveBeenCalledWith('n1'));
    expect(screen.queryByTestId('winner')).toBeNull();
  });

  it('skips a newer paid win to celebrate an older one that still waits for payment', async () => {
    unreadWins = [win('n2', 'a2'), win('n1', 'a1')];
    paymentsApi.forAuction
      .mockResolvedValueOnce({ viewer: 'buyer', status: 'paid', canPay: false })
      .mockResolvedValueOnce({ viewer: 'buyer', status: 'awaiting', canPay: true });
    renderProvider();
    expect(await screen.findByTestId('winner')).toHaveTextContent('n1');
    expect(notificationsApi.markRead).toHaveBeenCalledTimes(1);
    expect(notificationsApi.markRead).toHaveBeenCalledWith('n2');
  });

  it('stays quiet when the lot passed to another collector (403)', async () => {
    paymentsApi.forAuction.mockRejectedValueOnce(Object.assign(new Error('Forbidden'), { status: 403 }));
    renderProvider();
    await waitFor(() => expect(notificationsApi.markRead).toHaveBeenCalledWith('n1'));
    expect(screen.queryByTestId('winner')).toBeNull();
  });

  it('keeps the notice for next time when the network fails', async () => {
    paymentsApi.forAuction.mockRejectedValueOnce(Object.assign(new Error('Offline'), { status: 0 }));
    renderProvider();
    await waitFor(() => expect(paymentsApi.forAuction).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(notificationsApi.markRead).not.toHaveBeenCalled();
    expect(screen.queryByTestId('winner')).toBeNull();
  });
});
