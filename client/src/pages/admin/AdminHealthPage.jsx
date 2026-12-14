import { useEffect } from 'react';
import { usePageMeta } from '@/hooks/usePageMeta';
import { useAsync } from '@/hooks/useAsync';
import { Alert, Badge, Skeleton } from '@/components/ui';
import { formatDateTime, formatRelative } from '@/lib/format';
import { cn } from '@/lib/cn';
import { adminApi } from '@/features/admin/api';
import { CountUp, Panel } from '@/features/admin/components';
import { PageHeader } from '@/features/admin/listing';
import { GalleryLights } from '@/features/admin/GalleryLights';

const REFRESH_MS = 15_000;

function uptime(seconds) {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return [d && `${d}d`, (d || h) && `${h}h`, `${m}m`].filter(Boolean).join(' ');
}

function Light({ ok, warn, off }) {
  // off = not set up: a grey light, matching the dim plaque on the wall
  const tone = ok ? 'bg-success' : off ? 'bg-fg-subtle' : warn ? 'bg-warning' : 'bg-danger';
  return (
    <span className="relative flex size-3">
      {ok && <span className={cn('absolute inset-0 rounded-full opacity-60 motion-safe:animate-ping', tone)} />}
      <span className={cn('relative size-3 rounded-full', tone)} />
    </span>
  );
}

function Check({ title, ok, warn, off, status, children }) {
  return (
    <section className="rounded-xl border border-line bg-surface p-5 shadow-card">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-xl text-fg">{title}</h2>
        <span className="flex items-center gap-2 text-xs text-fg-muted">
          <Light ok={ok} warn={warn} off={off} />
          {status}
        </span>
      </div>
      <div className="mt-4 text-sm">{children}</div>
    </section>
  );
}

function Row({ label, children }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line py-1.5 last:border-0">
      <dt className="text-fg-subtle">{label}</dt>
      <dd className="text-right tabular-nums text-fg">{children}</dd>
    </div>
  );
}

const WEBHOOK_LABELS = {
  'payment.captured': 'Payment captured',
  'order.paid': 'Order paid',
  'payment.failed': 'Payment failed',
  'refund.created': 'Refund started',
  'refund.processed': 'Refund processed',
  'refund.failed': 'Refund failed',
};

/** /admin/health — is everything working? Refreshes itself every 15 seconds. */
export default function AdminHealthPage() {
  usePageMeta({ title: 'Health' });
  const state = useAsync((signal) => adminApi.health(signal), []);
  const { reload } = state;
  useEffect(() => {
    const timer = setInterval(() => !document.hidden && reload(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [reload]);

  const h = state.data;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="System"
        title="Health"
        description="The API, database, live connections, auction scheduler, email and payments at a glance."
      >
        {h && <p className="text-xs text-fg-subtle">Checked {formatRelative(h.checkedAt)} · refreshes every 15 s</p>}
      </PageHeader>

      {state.status === 'error' && !h ? (
        <Alert>
          The API didn't answer. It may be waking up (the free plan sleeps after a while); try again in a moment.
        </Alert>
      ) : !h ? (
        <div className="grid gap-4 *:min-w-0 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-48 rounded-xl" />
          ))}
        </div>
      ) : (
        <>
          <GalleryLights health={h} />
          <details className="group rounded-xl border border-line bg-surface open:pb-4">
            <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 text-sm text-fg-muted hover:text-fg">
              Technical details (server, database, webhooks)
              <span aria-hidden="true" className="transition-transform group-open:rotate-180">
                ▾
              </span>
            </summary>
            <div className="space-y-6 px-4">
              <div className="grid gap-4 *:min-w-0 md:grid-cols-2 xl:grid-cols-3" data-reveal-stagger>
                <Check title="API" ok status="Running">
                  <dl>
                    <Row label="Up for">{uptime(h.api.uptimeSeconds)}</Row>
                    <Row label="Memory">{h.api.memoryMb} MB</Row>
                    <Row label="Node">{h.api.node}</Row>
                    <Row label="Mode">{h.api.env}</Row>
                  </dl>
                </Check>
                <Check title="Database" ok={h.database.ok} status={h.database.ok ? 'Connected' : h.database.state}>
                  <dl>
                    <Row label="Response time">{h.database.pingMs != null ? `${h.database.pingMs} ms` : '—'}</Row>
                    <Row label="State">{h.database.state}</Row>
                  </dl>
                </Check>
                <Check title="Live connections" ok status="Socket.IO">
                  <p className="font-display text-5xl text-fg">
                    <CountUp value={h.sockets.connections} />
                  </p>
                  <p className="mt-1 text-fg-muted">
                    open now, {h.sockets.admins} of them admin
                    {h.sockets.admins === 1 ? '' : 's'}
                  </p>
                </Check>
                <Check
                  title="Auction scheduler"
                  ok={h.scheduler.healthy}
                  warn={h.scheduler.running}
                  status={h.scheduler.healthy ? 'On time' : h.scheduler.running ? 'Starting' : 'Stopped'}
                >
                  <dl>
                    <Row label="Last run">
                      {h.scheduler.lastTickAt ? formatRelative(h.scheduler.lastTickAt) : 'not yet'}
                    </Row>
                    <Row label="Runs every">{h.scheduler.intervalSeconds} s</Row>
                  </dl>
                  <p className="mt-2 text-xs text-fg-subtle">
                    Opens and closes auctions on time and sends payment reminders.
                  </p>
                </Check>
                <Check
                  title="Email"
                  ok={h.email.configured && !h.email.recentFailures?.length}
                  warn={h.email.configured}
                  off={!h.email.configured}
                  status={
                    !h.email.configured
                      ? 'Not set up'
                      : h.email.failuresLastWeek
                        ? `${h.email.failuresLastWeek} failed this week`
                        : h.email.recentFailures?.length
                          ? 'Some failed this month'
                          : 'Sending'
                  }
                >
                  {h.email.recentFailures?.length ? (
                    <ul className="space-y-2" aria-label="Failed in the last 30 days">
                      {h.email.recentFailures.map((f) => (
                        <li key={f.id} className="rounded-lg border border-danger/30 bg-danger/5 px-3 py-2">
                          <p className="truncate text-fg">{f.subject}</p>
                          <p className="truncate text-xs text-fg-subtle">
                            to {f.to} · {formatRelative(f.at)}
                          </p>
                          <p className="truncate text-xs text-danger">{f.error}</p>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-fg-muted">
                      {h.email.configured
                        ? 'No failed emails in the last 30 days.'
                        : 'Emails are only printed in the server log.'}
                    </p>
                  )}
                </Check>
                <Check
                  title="Payments"
                  ok={h.payments.configured && h.payments.webhookConfigured}
                  warn={h.payments.configured}
                  off={!h.payments.configured}
                  status={h.payments.configured ? `Razorpay, ${h.payments.mode} mode` : 'Not set up'}
                >
                  <dl>
                    <Row label="Keys">{h.payments.configured ? 'Set' : 'Missing'}</Row>
                    <Row label="Webhook">{h.payments.webhookConfigured ? 'Set' : 'Missing'}</Row>
                    <Row label="Last webhook">
                      {h.payments.recentWebhooks[0] ? formatRelative(h.payments.recentWebhooks[0].at) : 'none yet'}
                    </Row>
                  </dl>
                </Check>
              </div>

              <Panel eyebrow="Razorpay → ArtBid" title="Recent webhook events">
                {h.payments.recentWebhooks.length ? (
                  <ol className="divide-y divide-line">
                    {h.payments.recentWebhooks.map((w) => (
                      <li key={w.id} className="flex flex-wrap items-center gap-3 py-2 text-sm">
                        <span className="w-40 text-fg">{WEBHOOK_LABELS[w.type] ?? w.type}</span>
                        {w.matched ? <Badge tone="success">ArtBid order</Badge> : <Badge>Other project</Badge>}
                        <code className="text-xs text-fg-subtle">{w.paymentId || '—'}</code>
                        <span className="ml-auto text-xs text-fg-subtle" title={formatDateTime(w.at)}>
                          {formatRelative(w.at)}
                        </span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-sm text-fg-subtle">
                    No webhook events yet. They appear when Razorpay confirms payments and refunds.
                  </p>
                )}
              </Panel>
            </div>
          </details>
        </>
      )}
    </div>
  );
}
