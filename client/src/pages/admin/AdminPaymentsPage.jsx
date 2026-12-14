import { useState } from 'react';
import { usePageMeta } from '@/hooks/usePageMeta';
import { usePagedList } from '@/hooks/usePagedList';
import { useToast } from '@/context/ToastContext';
import { Button } from '@/components/ui';
import { formatAmount, formatPrice } from '@/lib/format';
import { adminApi } from '@/features/admin/api';
import { LoadError, Panel, ReasonDialog, Tabs } from '@/features/admin/components';
import { PageHeader, Toolbar, useQueryFilter, useReloadOn } from '@/features/admin/listing';
import { usePanel } from '@/features/admin/panels';
import { paymentPlaques } from '@/features/admin/adminMath';
import { CoinJourneys } from '@/features/admin/CoinJourneys';
import { Plaque } from '@/features/admin/HousePlaques';
import { SaleReceipts } from '@/features/admin/SaleReceipts';
import { useAsync } from '@/hooks/useAsync';
import { Skeleton } from '@/components/ui';

const TABS = [
  { value: '', label: 'All' },
  { value: 'paid', label: 'Paid' },
  { value: 'partially_refunded', label: 'Part refunded' },
  { value: 'refunded', label: 'Refunded' },
  { value: 'failed', label: 'Failed' },
];

/** /admin/payments — every payment through Razorpay as a receipt; refund a sale in full or in part. */
export default function AdminPaymentsPage() {
  usePageMeta({ title: 'Payments' });
  const toast = useToast();
  const [status, setStatus] = useQueryFilter('status');
  const [target, setTarget] = useState(null);
  const list = usePagedList(
    (page, signal, cursor) => adminApi.payments({ status, page, limit: 20, ...cursor }, signal),
    [status]
  );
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
        description="Every payment made through Razorpay, as a receipt. Click one for its webhook events and refunds. Refunds go back to the buyer's original payment method; the buyer and the artist are told."
      >
        <Button as="a" href={adminApi.exportUrl('payments', { status })} size="sm" variant="secondary" download>
          Export CSV
        </Button>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4" data-reveal-stagger>
        {paymentPlaques(totals, formatPrice).map((p) => (
          <Plaque
            key={p.key}
            still
            icon={p.icon}
            value={totals ? p.value : null}
            format={p.money ? formatPrice : undefined}
            label={p.label}
            context={totals ? p.context : ' '}
            attention={p.attention}
          />
        ))}
      </div>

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
        {flow.data ? (
          <CoinJourneys data={flow.data} />
        ) : flow.status === 'error' ? (
          <LoadError error={flow.error} fallback="Couldn't load the money flow." onRetry={flow.reload} />
        ) : (
          <Skeleton className="h-80 rounded-xl" />
        )}
      </Panel>

      <Toolbar>
        <Tabs label="Filter by status" value={status} onChange={setStatus} options={TABS} />
      </Toolbar>

      <SaleReceipts list={list} empty="No payments match." onOpen={(p) => open('payment', p.id)} onRefund={setTarget} />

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
          const result = await adminApi.refund(target.id, {
            amount: amount === target.refundable ? undefined : amount,
            reason,
          });
          list.reload();
          toast.show({
            tone: 'success',
            title: `Refund of ${formatAmount(result.refund.amount)} started`,
            message: 'The buyer and the artist have been told.',
          });
        }}
      />
    </div>
  );
}
