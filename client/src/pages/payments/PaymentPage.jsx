import { Link, useParams } from 'react-router';
import { useAsync } from '@/hooks/useAsync';
import { paths } from '@/routes/paths';
import { Alert, Badge, Button, Price, Skeleton } from '@/components/ui';
import { paymentsApi } from '@/features/payments/api';
import { usePayForLot } from '@/features/payments/usePayForLot';
import { dueText, methodLabel, paymentLabel } from '@/features/payments/paymentView';
import { responsiveImage } from '@/lib/images';
import { formatDateTime, formatPrice } from '@/lib/format';

function Frame({ image, title }) {
  return (
    <div className="relative isolate grid place-items-center px-8 py-12 sm:py-16">
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-[radial-gradient(55%_60%_at_50%_35%,rgb(233_207_143/0.22),transparent_70%)]"
      />
      <span
        className="rounded-[3px] p-2 shadow-frame motion-safe:animate-hang-in"
        style={{ background: 'linear-gradient(135deg, #e9cf8f, #c9a24d 40%, #85672c)' }}
      >
        {image ? (
          <img
            {...responsiveImage(image, { width: 420 })}
            alt={title}
            className="block max-h-[22rem] w-auto max-w-full bg-paper-100 object-contain p-1.5"
          />
        ) : (
          <span className="block h-64 w-52 bg-surface-sunken" />
        )}
      </span>
      <span aria-hidden="true" className="mt-6 h-3 w-44 rounded-[50%] bg-black/60 blur-md" />
    </div>
  );
}

function Receipt({ data }) {
  const rows = [
    ['Amount', <Price key="a" value={data.amount} size="md" />],
    data.paidAt && ['Paid on', formatDateTime(data.paidAt)],
    data.payment?.method && ['Method', methodLabel(data.payment.method)],
    data.payment?.reference && [
      'Reference',
      <span key="r" className="font-mono text-xs">
        {data.payment.reference}
      </span>,
    ],
    data.payment?.amountRefunded > 0 && ['Refunded', <Price key="f" value={data.payment.amountRefunded} size="md" />],
  ].filter(Boolean);
  return (
    <dl className="divide-y divide-line rounded-xl border border-line bg-surface/60 text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="flex items-center justify-between gap-4 px-4 py-2.5">
          <dt className="text-fg-subtle">{label}</dt>
          <dd className="text-right text-fg">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function PaidSeal() {
  return (
    <span
      aria-hidden="true"
      className="grid size-12 shrink-0 place-items-center rounded-full bg-success/15 text-success ring-1 ring-success/40 motion-safe:animate-scale-in"
    >
      <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 12.5l4.5 4.5L19 7" />
      </svg>
    </span>
  );
}

function PaymentPanel({ data, onPaid }) {
  const { phase, error, pay, busy } = usePayForLot(data.auctionId, { onPaid });
  const isBuyer = data.viewer === 'buyer';
  const badge = paymentLabel(data.status);
  const paid = data.status === 'paid';

  return (
    <div className="flex flex-col gap-5 p-6 sm:p-9">
      <div>
        <p className="eyebrow text-accent">{isBuyer ? 'Your win' : 'Your sale'}</p>
        <h1 className="mt-2 font-display text-display-md leading-tight">{data.artwork.title}</h1>
        {data.artist && (
          <p className="mt-1 text-sm text-fg-muted">
            by{' '}
            <Link to={paths.artist(data.artist.slug)} className="text-fg hover:text-accent">
              {data.artist.name}
            </Link>
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow text-fg-subtle">Winning bid</p>
          <Price value={data.amount} size="xl" tone="accent" />
        </div>
        <Badge tone={badge.tone} dot>
          {badge.label}
        </Badge>
      </div>

      {paid ? (
        <div className="space-y-4 motion-safe:animate-fade-up">
          <div className="flex items-center gap-4">
            <PaidSeal />
            <p className="text-sm text-fg-muted">
              {isBuyer ? (
                <>
                  <span className="font-medium text-fg">Payment complete. It's yours.</span> We've told the artist, who will be in
                  touch about delivering the original file.
                </>
              ) : (
                <>
                  <span className="font-medium text-fg">The collector has paid.</span> Please reach out to deliver the original
                  file.
                </>
              )}
            </p>
          </div>
          <Receipt data={data} />
        </div>
      ) : data.status === 'refunded' ? (
        <div className="space-y-4">
          <Alert tone="info">
            This payment was refunded. It usually reaches the original payment method in 5–7 working days.
          </Alert>
          <Receipt data={data} />
        </div>
      ) : isBuyer ? (
        <div className="space-y-4">
          {data.dueAt && <p className="text-sm text-fg-muted">{dueText(data.dueAt)}.</p>}
          {error && <Alert>{error}</Alert>}
          {!error && data.payment?.failureReason && (
            <Alert tone="warning">Your last attempt didn't go through ({data.payment.failureReason}). You can try again.</Alert>
          )}
          <Button size="lg" fullWidth onClick={pay} loading={busy} disabled={!data.canPay}>
            {phase === 'verifying'
              ? 'Confirming your payment…'
              : busy
                ? 'Opening secure payment…'
                : `Pay ${formatPrice(data.amount)}`}
          </Button>
          <p className="flex items-center justify-center gap-2 text-xs text-fg-subtle">
            <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <rect x="5" y="11" width="14" height="9" rx="2" />
              <path d="M8 11V8a4 4 0 118 0v3" />
            </svg>
            Secured by Razorpay · UPI, cards, netbanking and wallets
          </p>
          <p className="text-center text-xs text-fg-subtle [&_a]:text-fg-muted [&_a]:underline-offset-4 hover:[&_a]:text-accent hover:[&_a]:underline">
            By paying you agree to our <Link to={paths.terms}>terms</Link>,{' '}
            <Link to={paths.refunds}>refund policy</Link> and <Link to={paths.delivery}>delivery policy</Link>.
          </p>
        </div>
      ) : (
        <p className="text-sm text-fg-muted">
          Waiting for the collector to pay.{data.dueAt ? ` ${dueText(data.dueAt).replace('Pay within', 'Due within')}.` : ''}{' '}
          We'll let you know the moment it arrives.
        </p>
      )}

      <p className="text-center text-xs text-fg-subtle">
        <Link
          to={`${paths.contact}?topic=payment${data.payment?.reference ? `&ref=${encodeURIComponent(data.payment.reference)}` : ''}`}
          className="underline-offset-4 hover:text-accent hover:underline"
        >
          Need help with this payment?
        </Link>
      </p>

      {data.testMode && data.canPay && (
        <p className="rounded-md border border-dashed border-warning/40 px-3 py-2 text-xs text-warning">
          Test mode: no real money is taken. Pay with a Razorpay test card or the UPI id success@razorpay.
        </p>
      )}
    </div>
  );
}

/** /me/payments/:auctionId — pay for a won lot, or see its receipt (the winner and the artist). */
export default function PaymentPage() {
  const { auctionId } = useParams();
  const summary = useAsync((signal) => paymentsApi.forAuction(auctionId, signal), [auctionId]);
  const data = summary.data;

  return (
    <div className="mx-auto max-w-5xl">
      <Link
        to={data?.viewer === 'seller' ? paths.studio : paths.myBids}
        className="inline-flex items-center gap-1.5 text-sm text-fg-muted transition-colors hover:text-fg"
      >
        <span aria-hidden="true">←</span> {data?.viewer === 'seller' ? 'Studio' : 'My bids'}
      </Link>

      {summary.status === 'error' ? (
        <Alert className="mt-6">{summary.error?.message ?? "We couldn't load this payment."}</Alert>
      ) : !data ? (
        <Skeleton className="mt-6 h-[30rem] w-full rounded-3xl" />
      ) : (
        <div
          data-theme="night"
          className="mt-6 grid overflow-hidden rounded-3xl border border-line bg-canvas text-fg shadow-frame md:grid-cols-[1fr_1.05fr]"
        >
          <Frame image={data.artwork.image} title={data.artwork.title} />
          <div className="border-t border-line bg-surface md:border-l md:border-t-0">
            <PaymentPanel data={data} onPaid={(next) => summary.setData(next)} />
          </div>
        </div>
      )}
    </div>
  );
}
