import { useState } from 'react';
import { usePageMeta } from '@/hooks/usePageMeta';
import { usePagedList } from '@/hooks/usePagedList';
import { useToast } from '@/context/ToastContext';
import { Button } from '@/components/ui';
import { formatDateTime, formatPrice } from '@/lib/format';
import { methodLabel } from '@/features/payments/paymentView';
import { adminApi } from '@/features/admin/api';
import { CountUp, ReasonDialog, Tabs, Thumb } from '@/features/admin/components';
import { DataTable, PageHeader, PaymentBadge, Toolbar, useQueryFilter, useReloadOn } from '@/features/admin/listing';
import { usePanel } from '@/features/admin/panels';
import { CoinJourneys } from '@/features/admin/CoinJourneys';
import { Panel } from '@/features/admin/components';
import { useAsync } from '@/hooks/useAsync';
import { Skeleton } from '@/components/ui';

const TABS = [
  { value: '', label: 'All' },
  { value: 'paid', label: 'Paid' },
  { value: 'partially_refunded', label: 'Part refunded' },
  { value: 'refunded', label: 'Refunded' },
  { value: 'failed', label: 'Failed' },
];

const COLUMNS = [
  { key: 'lot', label: 'Lot' },
  { key: 'buyer', label: 'Buyer' },
  { key: 'amount', label: 'Amount', className: 'text-right' },
  { key: 'method', label: 'Method' },
  { key: 'status', label: 'Status' },
  { key: 'ref', label: 'Payment ID' },
  { key: 'when', label: 'Paid' },
  { key: 'actions', label: '', className: 'text-right' },
];

/** /admin/payments — every payment through Razorpay; refund a sale in full or in part. */
export default function AdminPaymentsPage() {
  usePageMeta({ title: 'Payments' });
  const toast = useToast();
  const [status, setStatus] = useQueryFilter('status');
  const [target, setTarget] = useState(null);
  const list = usePagedList((page, signal) => adminApi.payments({ status, page, limit: 20 }, signal), [status]);
  useReloadOn('payments', list.reload);
  const { open } = usePanel();
  const totals = list.meta?.totals;
  const [flowDays, setFlowDays] = useState(30);
  const flow = useAsync((signal) => adminApi.moneyFlow(flowDays, signal), [flowDays]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Money"
        title="Payments"
        description="Every payment made through Razorpay. Click a row for its webhook events and refunds. Refunds go back to the buyer's original payment method; the buyer and the artist are told."
      >
        <Button as="a" href={adminApi.exportUrl('payments', { status })} size="sm" variant="secondary" download>
          Export CSV
        </Button>
      </PageHeader>

      <Panel
        eyebrow="Where the money goes"
        title="Money flow"
        action={
          <Tabs
            label="Money flow range"
            value={flowDays}
            onChange={setFlowDays}
            options={[
              { value: 30, label: '30 days' },
              { value: 90, label: '90 days' },
            ]}
          />
        }
      >
        {flow.data ? <CoinJourneys data={flow.data} /> : <Skeleton className="h-80 rounded-xl" />}
      </Panel>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4" data-reveal-stagger>
        {[
          ['Paid in', totals?.paid, formatPrice],
          ['Refunded', totals?.refunded, formatPrice],
          ['Payments', totals?.count, (n) => Math.round(n)],
          ['Failed attempts', totals?.failed, (n) => Math.round(n)],
        ].map(([label, value, format]) => (
          <div key={label} className="rounded-xl border border-line bg-surface px-4 py-3">
            <p className="text-xs text-fg-subtle">{label}</p>
            <p className="mt-1 font-display text-2xl text-fg">
              {value == null ? '—' : <CountUp value={value} format={format} />}
            </p>
          </div>
        ))}
      </div>

      <Toolbar>
        <Tabs label="Filter by status" value={status} onChange={setStatus} options={TABS} />
      </Toolbar>

      <DataTable
        list={list}
        columns={COLUMNS}
        empty="No payments match."
        onRowClick={(p) => open('payment', p.id)}
        row={(p) => [
          <span key="lot" className="group flex items-center gap-3">
            <Thumb image={p.image} />
            <span className="min-w-0">
              <span className="block max-w-52 truncate text-fg group-hover:text-accent">{p.title}</span>
              <span className="block text-xs text-fg-subtle">{p.artist}</span>
            </span>
          </span>,
          <span key="b" className="min-w-0">
            <span className="block truncate text-fg">{p.buyer?.name ?? '—'}</span>
            {p.buyer?.email && (
              <a href={`mailto:${p.buyer.email}`} className="block truncate text-xs text-fg-subtle hover:text-accent">
                {p.buyer.email}
              </a>
            )}
          </span>,
          <span key="a" className="tabular-nums">
            <span className="block text-fg">{formatPrice(p.amount)}</span>
            {p.amountRefunded > 0 && <span className="block text-xs text-info">−{formatPrice(p.amountRefunded)} refunded</span>}
          </span>,
          <span key="m" className="text-fg-muted">
            {p.method ? methodLabel(p.method) : '—'}
          </span>,
          <span key="s">
            <PaymentBadge status={p.status} />
            {p.duplicate && <span className="mt-1 block text-xs text-fg-subtle">Duplicate, auto-refunded</span>}
          </span>,
          <code key="r" className="text-xs text-fg-subtle">
            {p.reference ?? '—'}
          </code>,
          <span key="w" className="whitespace-nowrap text-xs text-fg-muted">
            {p.paidAt ? formatDateTime(p.paidAt) : '—'}
          </span>,
          p.refundable > 0 ? (
            <Button key="x" size="sm" variant="ghost" onClick={() => setTarget(p)}>
              Refund
            </Button>
          ) : null,
        ]}
      />

      <ReasonDialog
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        title={`Refund ${target?.buyer?.name ?? 'the buyer'}?`}
        description={
          target
            ? `For "${target.title}". Razorpay sends the money back to the original payment method; it usually arrives in 5–7 working days.`
            : ''
        }
        amount={target ? { max: target.refundable } : undefined}
        reasonHint="Sent to the artist and kept in the action log."
        confirmLabel="Refund"
        onConfirm={async ({ reason, amount }) => {
          const result = await adminApi.refund(target.id, { amount: amount === target.refundable ? undefined : amount, reason });
          list.reload();
          toast.show({
            tone: 'success',
            title: `Refund of ${formatPrice(result.refund.amount)} started`,
            message: 'The buyer and the artist have been told.',
          });
        }}
      />
    </div>
  );
}
