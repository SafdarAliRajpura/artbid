import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/context/ToastContext';
import { useSocketConnected, useSocketEvent } from '@/hooks/useSocket';
import { notificationsApi } from '@/features/notifications/api';
import { paymentsApi } from '@/features/payments/api';
import { WinnerModal } from '@/features/notifications/WinnerModal';

const NotificationContext = createContext(null);

const TOAST_TONES = {
  outbid: 'warning',
  new_bid: 'accent',
  auction_sold: 'success',
  auction_unsold: 'info',
  auction_lost: 'info',
  auction_started: 'info',
  payment_received: 'success',
  sale_paid: 'success',
  system: 'info',
};

/** Room pages already show these inline, so no toast there */
const ROOM_HANDLED = ['outbid', 'new_bid'];

export function NotificationProvider({ children }) {
  const { status, user } = useAuth();
  const { show } = useToast();
  const location = useLocation();
  const connected = useSocketConnected();
  const authed = status === 'authenticated';

  const [unreadCount, setUnreadCount] = useState(0);
  const [recent, setRecent] = useState([]);
  const [recentStatus, setRecentStatus] = useState('idle');
  const [celebration, setCelebration] = useState(null);
  // The latest change, so an open Notifications page can patch its list in place
  // instead of refetching (and losing loaded pages) on every new notification.
  const [lastEvent, setLastEvent] = useState(null);

  const refresh = useCallback(async () => {
    if (!authed) return;
    setRecentStatus((s) => (s === 'idle' ? 'loading' : s));
    try {
      const { items, meta } = await notificationsApi.list({ limit: 8 });
      setRecent(items);
      setUnreadCount(meta.unreadCount);
      setRecentStatus('success');
    } catch {
      setRecentStatus('error');
    }
  }, [authed]);

  // Load on sign-in; reset on sign-out. Also surface a win that happened while away.
  useEffect(() => {
    if (!authed) {
      setRecent([]);
      setUnreadCount(0);
      setCelebration(null);
      setRecentStatus('idle');
      return;
    }

    refresh();
    // Celebrate the newest win that still waits for payment. Notices for lots already paid,
    // refunded or passed to another collector are just marked read on the way.
    let active = true;
    notificationsApi
      .list({ type: 'auction_won', unread: 'true', limit: 5 })
      .then(async ({ items }) => {
        let settled = 0;
        for (const win of items) {
          const auctionId = win.data?.auctionId;
          if (!auctionId) continue;
          let summary = null;
          try {
            summary = await paymentsApi.forAuction(auctionId);
          } catch (error) {
            // 403/404: the lot is no longer this collector's to pay. Anything else: try next time.
            if (![403, 404].includes(error?.status)) break;
          }
          if (!active) return;
          if (summary?.canPay) {
            setCelebration(win);
            break;
          }
          await notificationsApi.markRead(win.id);
          settled += 1;
        }
        if (active && settled) refresh();
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [authed, user?.id, refresh]);

  // Catch up after the socket reconnects
  const connection = useRef({ seen: false, lost: false });
  useEffect(() => {
    const c = connection.current;
    if (connected) {
      if (c.lost) refresh();
      c.seen = true;
      c.lost = false;
    } else if (c.seen) {
      c.lost = true;
    }
  }, [connected, refresh]);

  useSocketEvent('notification:new', ({ notification, replacesId }) => {
    if (!authed) return;

    setRecent((current) =>
      [notification, ...current.filter((n) => n.id !== replacesId && n.id !== notification.id)].slice(0, 8)
    );
    if (!replacesId) setUnreadCount((c) => c + 1);
    setLastEvent({ kind: 'new', notification, replacesId });

    if (notification.type === 'auction_won') {
      setCelebration(notification);
      return;
    }

    const inThisRoom = location.pathname === `/auctions/${notification.data?.auctionId}`;
    if (inThisRoom && ROOM_HANDLED.includes(notification.type)) return;

    show({
      tone: TOAST_TONES[notification.type] ?? 'info',
      title: notification.title,
      message: notification.message,
      link: notification.link || undefined,
      linkLabel: notification.type === 'outbid' ? 'Bid again' : 'View',
    });
  });

  const markRead = useCallback(
    async (notification) => {
      if (!notification || notification.readAt) return;
      const readAt = new Date().toISOString();
      setRecent((current) => current.map((n) => (n.id === notification.id ? { ...n, readAt } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
      try {
        await notificationsApi.markRead(notification.id);
      } catch {
        refresh();
      }
    },
    [refresh]
  );

  const markAllRead = useCallback(async () => {
    const readAt = new Date().toISOString();
    setRecent((current) => current.map((n) => (n.readAt ? n : { ...n, readAt })));
    setUnreadCount(0);
    try {
      await notificationsApi.markAllRead();
    } catch {
      refresh();
    }
    setLastEvent({ kind: 'allRead', readAt });
  }, [refresh]);

  const closeCelebration = useCallback(() => {
    markRead(celebration);
    setCelebration(null);
  }, [celebration, markRead]);

  const value = useMemo(
    () => ({ unreadCount, recent, recentStatus, lastEvent, refresh, markRead, markAllRead }),
    [unreadCount, recent, recentStatus, lastEvent, refresh, markRead, markAllRead]
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
      <WinnerModal notification={celebration} onClose={closeCelebration} />
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) throw new Error('useNotifications must be used inside <NotificationProvider>');
  return context;
}
