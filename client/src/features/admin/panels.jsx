import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { paths } from '@/routes/paths';
import { useAsync } from '@/hooks/useAsync';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/context/ToastContext';
import { Alert, AuctionStatusBadge, Avatar, Badge, Button, Skeleton } from '@/components/ui';
import { formatAmount, formatDateTime, formatPrice, formatRelative } from '@/lib/format';
import { roleLabel } from '@/lib/roles';
import { mediumLabel } from '@/lib/media';
import { methodLabel } from '@/features/payments/paymentView';
import { cn } from '@/lib/cn';
import { adminApi, announceChange } from './api';
import { LoadError, ReasonDialog, Thumb } from './components';
import { errorMessage } from '@/lib/errors';
import { PaymentBadge } from './listing';
import { Icon } from './icons';

/* ---------- opening and closing (kept in the address: ?panel=user:<id>) ---------- */

const KINDS = ['user', 'auction', 'payment'];

export function usePanel() {
  const [params, setParams] = useSearchParams();
  const raw = params.get('panel') ?? '';
  const [kind, id] = raw.split(':');
  const current = KINDS.includes(kind) && /^[a-f\d]{24}$/i.test(id ?? '') ? { kind, id } : null;
  const open = useCallback(
    (nextKind, nextId) =>
      setParams((p) => {
        const out = new URLSearchParams(p);
        out.set('panel', `${nextKind}:${nextId}`);
        return out;
      }),
    [setParams]
  );
  const close = useCallback(
    () =>
      setParams(
        (p) => {
          const out = new URLSearchParams(p);
          out.delete('panel');
          return out;
        },
        { replace: true }
      ),
    [setParams]
  );
  return { current, open, close };
}

/** A link-styled button that opens another panel (a buyer from a payment, say). */
function PanelLink({ kind, id, children, className }) {
  const { open } = usePanel();
  return (
    <button
      type="button"
      onClick={() => open(kind, id)}
      className={cn('text-left text-fg underline-offset-4 hover:text-accent hover:underline', className)}
    >
      {children}
    </button>
  );
}

/* ---------- the side sheet ---------- */

export function PanelHost() {
  const { current, close } = usePanel();
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (current && !dialog.open) dialog.showModal();
    if (!current && dialog.open) dialog.close();
  }, [current]);

  return (
    <dialog
      ref={ref}
      aria-label="Details"
      onCancel={(event) => {
        // Only Esc aimed at the panel itself; a dialog opened inside it handles its own.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        close();
      }}
      onClick={(event) => event.target === event.currentTarget && close()}
      className="fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none w-[min(36rem,100vw)] max-w-none overflow-y-auto border-l border-line bg-surface p-0 text-fg shadow-frame backdrop:bg-canvas/60 backdrop:backdrop-blur-sm open:motion-safe:animate-[sheet-in_0.35s_cubic-bezier(0.22,1,0.36,1)]"
    >
      {current && (
        <div className="min-h-full">
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface/90 px-5 py-3 backdrop-blur">
            <p className="eyebrow text-fg-subtle">
              {current.kind === 'user' ? 'Member' : current.kind === 'auction' ? 'Auction' : 'Payment'}
            </p>
            <button
              type="button"
              onClick={close}
              className="inline-flex size-9 items-center justify-center rounded-full text-fg-muted hover:bg-hover hover:text-fg"
              aria-label="Close"
            >
              <Icon name="close" />
            </button>
          </div>
          <div className="p-5">
            {current.kind === 'user' && <UserPanel key={current.id} id={current.id} />}
            {current.kind === 'auction' && <AuctionPanel key={current.id} id={current.id} />}
            {current.kind === 'payment' && <PaymentPanel key={current.id} id={current.id} />}
          </div>
        </div>
      )}
    </dialog>
  );
}

/* ---------- shared bits ---------- */

function Section({ title, count, children }) {
  return (
    <section className="mt-6">
      <h3 className="mb-2 flex items-baseline gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-fg-subtle">
        {title}
        {count != null && <span className="tabular-nums text-fg-subtle/70">{count}</span>}
      </h3>
      {children}
    </section>
  );
}

function Stat({ label, value }) {
  return (
    <div className="rounded-lg border border-line bg-surface-raised px-3 py-2">
      <p className="text-2xs text-fg-subtle">{label}</p>
      <p className="font-display text-xl tabular-nums text-fg">{value}</p>
    </div>
  );
}

function History({ items }) {
  if (!items.length) return null;
  return (
    <Section title="Admin history" count={items.length}>
      <ol className="space-y-2">
        {items.map((h) => (
          <li key={h.id} className="rounded-lg border border-line px-3 py-2 text-sm">
            <span className="text-fg">{h.admin}</span> <span className="text-fg-muted">{h.summary}</span>
            {h.reason && <span className="block text-xs text-fg-subtle">“{h.reason}”</span>}
            <span className="block text-xs text-fg-subtle">{formatRelative(h.at)}</span>
          </li>
        ))}
      </ol>
    </Section>
  );
}

function Empty({ children }) {
  return <p className="rounded-lg border border-dashed border-line px-3 py-3 text-sm text-fg-subtle">{children}</p>;
}

function PanelState({ state, children }) {
  if (state.status === 'loading' && !state.data) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-20 rounded-xl" />
        <Skeleton className="h-32 rounded-xl" />
        <Skeleton className="h-48 rounded-xl" />
      </div>
    );
  }
  if (state.status === 'error' && !state.data) return <LoadError error={state.error} onRetry={state.reload} />;
  return children(state.data);
}

/** One reason-dialog per panel, opened with { title, description, confirmLabel, tone, run, amount }. */
function useConfirm(onDone) {
  const [spec, setSpec] = useState(null);
  const dialog = (
    <ReasonDialog
      open={Boolean(spec)}
      onClose={() => setSpec(null)}
      title={spec?.title}
      description={spec?.description}
      confirmLabel={spec?.confirmLabel}
      tone={spec?.tone}
      amount={spec?.amount}
      reasonHint={spec?.reasonHint}
      onConfirm={async (values) => {
        await spec.run(values);
        onDone?.(spec);
      }}
    />
  );
  return [setSpec, dialog];
}

/* ---------- user ---------- */

function UserPanel({ id }) {
  const { user: me } = useAuth();
  const toast = useToast();
  const state = useAsync((signal) => adminApi.user(id, signal), [id]);
  const [ask, dialog] = useConfirm((spec) => {
    state.reload();
    announceChange('users');
    toast.show({ tone: 'success', title: spec.done });
  });

  return (
    <PanelState state={state}>
      {(u) => (
        <>
          <div className="flex items-start gap-4">
            <Avatar name={u.name} src={u.avatarUrl} size="lg" />
            <div className="min-w-0 flex-1">
              <h2 className="flex items-center gap-2 font-display text-2xl text-fg">
                <span className="truncate">{u.name}</span>
                {u.profile?.isVerified && (
                  <Icon name="check" className="size-5 shrink-0 rounded-full bg-accent p-0.5 text-accent-fg" strokeWidth={2.4} />
                )}
              </h2>
              <a href={`mailto:${u.email}`} className="block truncate text-sm text-fg-muted hover:text-accent">
                {u.email}
              </a>
              <div className="mt-2 flex flex-wrap gap-2">
                <Badge tone={u.role === 'artist' ? 'accent' : 'info'}>{roleLabel(u.role)}</Badge>
                <Badge tone={u.isActive ? 'success' : 'danger'} dot>
                  {u.isActive ? 'Active' : 'Deactivated'}
                </Badge>
              </div>
            </div>
          </div>
          <p className="mt-3 text-xs text-fg-subtle">
            Joined {formatDateTime(u.createdAt)} · last sign-in {u.lastLoginAt ? formatRelative(u.lastLoginAt) : 'never'}
          </p>

          {u.role !== 'admin' && u.id !== me.id && (
            <div className="mt-4 flex flex-wrap gap-2">
              {u.profile && (
                <Button
                  size="sm"
                  variant={u.profile.isVerified ? 'ghost' : 'outline'}
                  onClick={() =>
                    ask({
                      title: u.profile.isVerified ? `Remove ${u.name}'s verified tick?` : `Verify ${u.name}?`,
                      description: u.profile.isVerified
                        ? 'The gold tick disappears from their name across the site.'
                        : 'A gold tick shows next to their name across the site, and they appear first among artists.',
                      confirmLabel: u.profile.isVerified ? 'Remove tick' : 'Verify artist',
                      tone: u.profile.isVerified ? 'danger' : 'primary',
                      reasonHint: 'Kept in the action log (and sent to the artist if you remove it).',
                      done: u.profile.isVerified ? 'Verified tick removed' : 'Artist verified',
                      run: ({ reason }) => adminApi.setArtistVerified(u.profile.id, !u.profile.isVerified, reason),
                    })
                  }
                >
                  <Icon name="check" className="size-4" />
                  {u.profile.isVerified ? 'Remove verified tick' : 'Verify artist'}
                </Button>
              )}
              <Button
                size="sm"
                variant={u.isActive ? 'ghost-danger' : 'ghost-success'}
                onClick={() =>
                  ask({
                    title: u.isActive ? `Deactivate ${u.name}?` : `Reactivate ${u.name}?`,
                    description: u.isActive
                      ? "They're signed out everywhere and can't sign in until reactivated."
                      : 'They can sign in again straight away.',
                    confirmLabel: u.isActive ? 'Deactivate' : 'Reactivate',
                    tone: u.isActive ? 'danger' : 'primary',
                    done: u.isActive ? 'Account deactivated' : 'Account reactivated',
                    run: ({ reason }) => adminApi.setUserActive(u.id, !u.isActive, reason),
                  })
                }
              >
                <Icon name={u.isActive ? 'ban' : 'undo'} className="size-4" />
                {u.isActive ? 'Deactivate' : 'Reactivate'}
              </Button>
              {u.profile && (
                <Button as={Link} to={paths.artist(u.profile.slug)} size="sm" variant="ghost">
                  <Icon name="site" className="size-4" /> Public page
                </Button>
              )}
            </div>
          )}

          <div className="mt-5 grid grid-cols-3 gap-2">
            {u.role === 'artist' ? (
              <>
                <Stat label="Artworks" value={u.stats.artworks} />
                <Stat label="Sold & paid" value={u.stats.sales} />
                <Stat label="Raised" value={formatPrice(u.stats.raised)} />
              </>
            ) : (
              <>
                <Stat label="Bids" value={u.stats.bids} />
                <Stat label="Won" value={u.stats.wins} />
                <Stat label="Payments" value={u.stats.payments} />
              </>
            )}
          </div>

          {u.profile?.bio && <p className="mt-4 text-sm italic text-fg-muted">“{u.profile.bio}”</p>}

          {u.role === 'artist' && (
            <Section title="Artworks" count={u.stats.artworks}>
              {u.artworks.length ? (
                <ul className="grid grid-cols-4 gap-2">
                  {u.artworks.map((w) => (
                    <li key={w.id} className="relative" title={`${w.title}${w.hidden ? ' (hidden)' : ''}`}>
                      <Thumb
                        image={w.image}
                        px={128}
                        className={cn('aspect-square size-full', w.hidden && 'opacity-40 grayscale')}
                      />
                      {w.hidden && <Icon name="eyeOff" className="absolute right-1 top-1 size-4 text-warning" />}
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty>No artworks yet.</Empty>
              )}
            </Section>
          )}

          {u.role !== 'artist' && (
            <>
              <Section title="Wins" count={u.stats.wins}>
                {u.wins.length ? (
                  <ul className="space-y-2">
                    {u.wins.map((w) => (
                      <li key={w.auctionId} className="flex items-center gap-3">
                        <Thumb image={w.image} />
                        <span className="min-w-0 flex-1">
                          <PanelLink kind="auction" id={w.auctionId} className="block truncate text-sm">
                            {w.title}
                          </PanelLink>
                          <span className="text-xs text-fg-subtle">{formatPrice(w.price)}</span>
                        </span>
                        {w.overdue ? (
                          <Badge tone="danger">Overdue</Badge>
                        ) : (
                          <PaymentBadge status={w.paymentStatus === 'none' ? 'awaiting' : w.paymentStatus} />
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Empty>Hasn't won anything yet.</Empty>
                )}
              </Section>
              <Section title="Recent bids" count={u.stats.bids}>
                {u.bids.length ? (
                  <ol className="space-y-1.5">
                    {u.bids.map((b) => (
                      <li key={b.id} className="flex items-center gap-3 text-sm">
                        <span className="flex min-w-0 flex-1 items-center gap-2">
                          <PanelLink kind="auction" id={b.auctionId} className="min-w-0 truncate">
                            {b.title}
                          </PanelLink>
                          {b.leading && <Badge tone="live">Leading</Badge>}
                        </span>
                        <span className="w-20 shrink-0 text-right tabular-nums text-fg">{formatPrice(b.amount)}</span>
                        <span className="w-24 shrink-0 text-right text-xs text-fg-subtle">{formatRelative(b.at)}</span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <Empty>No bids yet.</Empty>
                )}
              </Section>
            </>
          )}

          {u.payments.length > 0 && (
            <Section title="Payments" count={u.stats.payments}>
              <ul className="space-y-1.5">
                {u.payments.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 text-sm">
                    <PanelLink kind="payment" id={p.id} className="min-w-0 truncate">
                      {p.title}
                    </PanelLink>
                    <span className="tabular-nums">{formatPrice(p.amount)}</span>
                    <PaymentBadge status={p.status} />
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {u.messages.length > 0 && (
            <Section title="Messages" count={u.messages.length}>
              <ul className="space-y-2">
                {u.messages.map((m) => (
                  <li key={m.id} className="rounded-lg border border-line px-3 py-2 text-sm">
                    <span className="text-xs text-fg-subtle">
                      {m.topic} · {formatRelative(m.at)} {m.handledAt ? '· handled' : '· open'}
                    </span>
                    <p className="line-clamp-2 text-fg-muted">{m.message}</p>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          <History items={u.history} />
          {dialog}
        </>
      )}
    </PanelState>
  );
}

/* ---------- auction ---------- */

function BidTimeline({ bids, winnerId }) {
  if (!bids.length) return <Empty>No bids.</Empty>;
  const top = Math.max(...bids.map((b) => b.amount));
  return (
    <ol className="relative space-y-2 before:absolute before:bottom-1 before:left-[0.4rem] before:top-1 before:w-px before:bg-line">
      {[...bids].reverse().map((b, i) => (
        <li key={b.id} className="relative flex items-center gap-3 pl-6 text-sm">
          <span
            className={cn(
              'absolute left-0 size-3.5 rounded-full border-2 border-surface',
              i === 0 ? 'bg-accent' : 'bg-line-strong'
            )}
          />
          <PanelLink kind="user" id={b.bidderId} className="min-w-0 flex-1 truncate">
            {b.bidder}
            {b.bidderId === winnerId && (
              <Badge tone="accent" className="ml-2">
                Winner
              </Badge>
            )}
          </PanelLink>
          <span className="relative h-1.5 w-20 overflow-hidden rounded-full bg-hover">
            <span
              className="absolute inset-y-0 left-0 rounded-full bg-accent/70"
              style={{ width: `${(b.amount / top) * 100}%` }}
            />
          </span>
          <span className="w-20 text-right tabular-nums text-fg">{formatPrice(b.amount)}</span>
          <span className="w-24 text-right text-xs text-fg-subtle">{formatDateTime(b.at).replace(/^\d+ \w+ \d{4}, /, '')}</span>
        </li>
      ))}
    </ol>
  );
}

function AuctionPanel({ id }) {
  const toast = useToast();
  const state = useAsync((signal) => adminApi.auction(id, signal), [id]);
  const [busy, setBusy] = useState(false);
  const [ask, dialog] = useConfirm((spec) => {
    state.reload();
    announceChange('auctions');
    toast.show({ tone: 'success', title: spec.done });
  });

  async function remind(a) {
    setBusy(true);
    try {
      await adminApi.remind(a.id);
      state.reload();
      announceChange('auctions');
      toast.show({ tone: 'success', title: `Reminder sent to ${a.winner?.name ?? 'the winner'}` });
    } catch (err) {
      toast.show({ tone: 'danger', title: errorMessage(err, 'The reminder could not be sent') });
    } finally {
      setBusy(false);
    }
  }

  return (
    <PanelState state={state}>
      {(a) => (
        <>
          <div className="flex gap-4">
            {a.image?.url && (
              <img src={a.image.url} alt="" className="size-28 shrink-0 rounded-lg object-cover ring-1 ring-line" />
            )}
            <div className="min-w-0">
              <h2 className="font-display text-2xl leading-tight text-fg">{a.title}</h2>
              <p className="mt-1 text-sm text-fg-muted">
                {a.artist?.name} · {mediumLabel(a.medium)}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <AuctionStatusBadge status={a.status} />
                {a.status === 'ended' &&
                  (!a.winner ? (
                    <Badge>No sale</Badge>
                  ) : a.overdue ? (
                    <Badge tone="danger">Payment overdue</Badge>
                  ) : (
                    <PaymentBadge status={a.paymentStatus === 'none' ? 'awaiting' : a.paymentStatus} />
                  ))}
                {a.artworkHidden && <Badge tone="warning">Hidden</Badge>}
              </div>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-2">
            <Stat label={a.status === 'ended' ? 'Final price' : 'Current price'} value={formatPrice(a.currentPrice)} />
            <Stat label="Bids" value={a.bidCount} />
            <Stat label="Starting price" value={formatPrice(a.startingPrice)} />
          </div>
          <p className="mt-3 text-xs text-fg-subtle">
            {formatDateTime(a.startTime)} → {formatDateTime(a.endTime)} · raises of {formatPrice(a.minIncrement)}
          </p>

          {a.winner && (
            <div
              className={cn(
                'mt-4 rounded-xl border p-4',
                a.overdue ? 'border-danger/40 bg-danger/5' : 'border-line bg-surface-raised'
              )}
            >
              <p className="text-sm text-fg">
                Won by{' '}
                <PanelLink kind="user" id={a.winner.id}>
                  {a.winner.name}
                </PanelLink>
                {a.paidAt
                  ? ` · paid ${formatRelative(a.paidAt)}`
                  : a.paymentDueAt
                    ? ` · ${a.overdue ? 'was due' : 'due'} ${formatRelative(a.paymentDueAt)}`
                    : ''}
              </p>
              {a.remindersSent > 0 && (
                <p className="mt-1 text-xs text-fg-subtle">
                  {a.remindersSent} reminder{a.remindersSent === 1 ? '' : 's'} sent, last {formatRelative(a.lastReminderAt)}
                </p>
              )}
              {a.passedOver.length > 0 && <p className="mt-1 text-xs text-fg-subtle">Passed over: {a.passedOver.join(', ')}</p>}
              {a.paymentStatus === 'awaiting' && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" loading={busy} onClick={() => remind(a)}>
                    <Icon name="messages" className="size-4" /> Send a reminder
                  </Button>
                  {a.overdue && a.runnerUp && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        ask({
                          title: `Offer it to ${a.runnerUp.name}?`,
                          description: `${a.winner.name} didn't pay in time. "${a.title}" passes to ${a.runnerUp.name} at their bid of ${formatPrice(a.runnerUp.amount)}, with ${a.paymentWindowHours} hours to pay. ${a.winner.name} is told, and can no longer pay for it.`,
                          confirmLabel: 'Offer to runner-up',
                          tone: 'primary',
                          reasonHint: 'Kept in the action log.',
                          done: `Offered to ${a.runnerUp.name}`,
                          run: ({ reason }) => adminApi.runnerUp(a.id, reason),
                        })
                      }
                    >
                      <Icon name="users" className="size-4" /> Offer to {a.runnerUp.name} ({formatPrice(a.runnerUp.amount)})
                    </Button>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            <Button as={Link} to={paths.auction(a.id)} size="sm" variant="ghost">
              <Icon name="site" className="size-4" /> Auction room
            </Button>
            <PanelLink
              kind="user"
              id={a.artistId}
              className="inline-flex h-8 items-center rounded-md px-3 text-xs text-fg-muted no-underline hover:bg-hover"
            >
              Artist details
            </PanelLink>
            {['scheduled', 'live'].includes(a.status) && (
              <Button
                size="sm"
                variant="ghost-danger"
                onClick={() =>
                  ask({
                    title: a.status === 'live' ? 'Stop this live auction?' : 'Cancel this auction?',
                    description: `"${a.title}". The artist and every bidder are told, and no one wins it.`,
                    confirmLabel: 'Cancel auction',
                    tone: 'danger',
                    reasonHint: 'Sent to the artist and kept in the action log.',
                    done: 'Auction cancelled',
                    run: ({ reason }) => adminApi.cancelAuction(a.id, reason),
                  })
                }
              >
                <Icon name="ban" className="size-4" /> Cancel auction
              </Button>
            )}
          </div>

          <Section title="Bid timeline" count={a.bidCount}>
            {a.bids.length < a.bidCount && (
              <p className="mb-2 text-xs text-fg-subtle">Showing the latest {a.bids.length} of {a.bidCount} bids.</p>
            )}
            <BidTimeline bids={a.bids} winnerId={a.winner?.id} />
          </Section>

          {a.payments.length > 0 && (
            <Section title="Payments" count={a.payments.length}>
              <ul className="space-y-1.5">
                {a.payments.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 text-sm">
                    <PanelLink kind="payment" id={p.id}>
                      {p.buyer || 'Payment'} · {formatPrice(p.amount)}
                    </PanelLink>
                    <PaymentBadge status={p.status} />
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {a.cancelReason && (
            <Section title="Cancelled">
              <p className="text-sm text-fg-muted">
                By {a.cancelledBy === 'admin' ? 'an admin' : 'the artist'}: “{a.cancelReason}”
              </p>
            </Section>
          )}
          <History items={a.history} />
          {dialog}
        </>
      )}
    </PanelState>
  );
}

/* ---------- payment ---------- */

const EVENT_LABELS = {
  'payment.captured': 'Payment captured',
  'order.paid': 'Order paid',
  'payment.failed': 'Payment failed',
  'refund.created': 'Refund started',
  'refund.processed': 'Refund processed',
  'refund.failed': 'Refund failed',
};

function PaymentPanel({ id }) {
  const toast = useToast();
  const state = useAsync((signal) => adminApi.payment(id, signal), [id]);
  const [ask, dialog] = useConfirm((spec) => {
    state.reload();
    announceChange('payments');
    toast.show({ tone: 'success', title: spec.done });
  });

  return (
    <PanelState state={state}>
      {(p) => (
        <>
          <div className="flex gap-4">
            <Thumb image={p.image} px={80} className="size-20" />
            <div className="min-w-0">
              <p className="font-display text-3xl tabular-nums text-fg">{formatPrice(p.amount)}</p>
              <PanelLink kind="auction" id={p.auctionId} className="block truncate text-sm">
                {p.title}
              </PanelLink>
              <div className="mt-2 flex flex-wrap gap-2">
                <PaymentBadge status={p.status} />
                {p.duplicate && <Badge>Duplicate</Badge>}
              </div>
            </div>
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <dt className="text-fg-subtle">Buyer</dt>
            <dd>
              {p.buyer ? (
                <PanelLink kind="user" id={p.buyer.id}>
                  {p.buyer.name}
                </PanelLink>
              ) : (
                '—'
              )}
            </dd>
            <dt className="text-fg-subtle">Artist</dt>
            <dd>
              {p.seller ? (
                <PanelLink kind="user" id={p.seller.id}>
                  {p.seller.name}
                </PanelLink>
              ) : (
                '—'
              )}
            </dd>
            <dt className="text-fg-subtle">Method</dt>
            <dd className="text-fg">{p.method ? methodLabel(p.method) : '—'}</dd>
            <dt className="text-fg-subtle">Paid</dt>
            <dd className="text-fg">{p.paidAt ? formatDateTime(p.paidAt) : '—'}</dd>
            <dt className="text-fg-subtle">Confirmed by</dt>
            <dd className="text-fg">
              {p.confirmedBy === 'webhook' ? 'Razorpay webhook' : p.confirmedBy === 'checkout' ? 'Checkout signature' : '—'}
            </dd>
            <dt className="text-fg-subtle">Payment ID</dt>
            <dd>
              <code className="text-xs text-fg">{p.reference ?? '—'}</code>
            </dd>
            <dt className="text-fg-subtle">Order ID</dt>
            <dd>
              <code className="text-xs text-fg">{p.orderId}</code>
            </dd>
          </dl>
          {p.failureReason && <Alert className="mt-4">{p.failureReason}</Alert>}

          {p.refundable > 0 && (
            <Button
              className="mt-4"
              size="sm"
              variant="outline"
              onClick={() =>
                ask({
                  title: `Refund ${p.buyer?.name ?? 'the buyer'}?`,
                  description: `For "${p.title}". The money goes back to the original payment method.`,
                  confirmLabel: 'Refund',
                  tone: 'danger',
                  amount: { max: p.refundable },
                  reasonHint: 'Sent to the artist and kept in the action log.',
                  done: 'Refund started',
                  run: ({ reason, amount }) =>
                    adminApi.refund(p.id, { amount: amount === p.refundable ? undefined : amount, reason }),
                })
              }
            >
              <Icon name="undo" className="size-4" /> Refund (up to {formatAmount(p.refundable)})
            </Button>
          )}

          {p.refunds.length > 0 && (
            <Section title="Refunds" count={p.refunds.length}>
              <ul className="space-y-1.5 text-sm">
                {p.refunds.map((r) => (
                  <li key={r.id} className="flex justify-between gap-3">
                    <span className="tabular-nums text-fg">{formatAmount(r.amount)}</span>
                    <Badge tone={r.status === 'processed' ? 'success' : r.status === 'failed' ? 'danger' : 'warning'}>
                      {r.status}
                    </Badge>
                    <span className="text-xs text-fg-subtle">{formatRelative(r.at)}</span>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          <Section title="Razorpay events" count={p.events.length}>
            {p.events.length ? (
              <ol className="space-y-1.5 text-sm">
                {p.events.map((e) => (
                  <li key={e.id} className="flex justify-between gap-3">
                    <span className="text-fg">{EVENT_LABELS[e.type] ?? e.type}</span>
                    <span className="text-xs text-fg-subtle">{formatDateTime(e.at)}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <Empty>No webhook events recorded for this payment.</Empty>
            )}
          </Section>
          <History items={p.history} />
          {dialog}
        </>
      )}
    </PanelState>
  );
}
