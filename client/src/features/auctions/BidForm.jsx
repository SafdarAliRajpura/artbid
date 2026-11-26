import { useEffect, useState } from 'react';
import { Button, ConfirmDialog, Input } from '@/components/ui';
import { formatPrice } from '@/lib/format';
import { cn } from '@/lib/cn';

const MAX_PRICE = 100_000_000;

const chipClass = (active) =>
  cn(
    'rounded-full border px-4 py-1.5 text-sm tabular-nums transition-colors duration-200 disabled:opacity-50',
    active ? 'border-accent bg-accent-soft text-accent' : 'border-line-strong text-fg-muted hover:border-fg-subtle hover:text-fg'
  );

export function BidForm({ auction, onSubmit, onConflict, disabled = false }) {
  const min = auction.nextMinBid;
  const step = auction.minIncrement;

  const [value, setValue] = useState(String(min));
  const [typed, setTyped] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmAmount, setConfirmAmount] = useState(null);

  // When someone else bids, keep the field at least at the new minimum
  useEffect(() => {
    setValue((current) => (!typed || Number(current) < min ? String(min) : current));
    setError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [min]);

  const amount = Number(value);
  const quickAmounts = [min, min + step * 2, min + step * 5];

  function validate(a) {
    if (!Number.isInteger(a) || a < 1) return 'Enter a whole amount';
    if (a < min) return `Bid at least ${formatPrice(min)}`;
    if (a > MAX_PRICE) return 'That is above the ₹10 crore limit';
    return '';
  }

  async function place(a) {
    setSubmitting(true);
    setError('');
    try {
      await onSubmit(a);
      setTyped(false);
    } catch (err) {
      setError(err.message);
      if (err.status === 400 || err.status === 409) onConflict?.();
    } finally {
      setSubmitting(false);
      setConfirmAmount(null);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    const message = validate(amount);
    if (message) {
      setError(message);
      return;
    }
    // Guard against fat-finger bids (e.g. an extra zero)
    if (amount >= min * 3 && amount - min >= 10_000) {
      setConfirmAmount(amount);
      return;
    }
    place(amount);
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <Input
        label="Your bid (₹)"
        inputMode="numeric"
        autoComplete="off"
        value={value}
        disabled={disabled || submitting}
        onChange={(event) => {
          setTyped(true);
          setValue(event.target.value.replace(/[^\d]/g, ''));
          setError('');
        }}
        error={error}
        hint={`Minimum ${formatPrice(min)} · steps of ${formatPrice(step)}`}
      />

      <div className="flex flex-wrap gap-2" role="group" aria-label="Quick bid amounts">
        {quickAmounts.map((quick) => (
          <button
            key={quick}
            type="button"
            disabled={disabled || submitting}
            className={chipClass(amount === quick)}
            onClick={() => {
              setTyped(quick !== min);
              setValue(String(quick));
              setError('');
            }}
          >
            {formatPrice(quick)}
          </button>
        ))}
      </div>

      <Button type="submit" size="lg" fullWidth loading={submitting} disabled={disabled}>
        {disabled ? "You're the highest bidder" : `Place bid · ${formatPrice(amount >= 1 ? amount : min)}`}
      </Button>

      <ConfirmDialog
        open={confirmAmount !== null}
        onClose={() => setConfirmAmount(null)}
        onConfirm={() => place(confirmAmount)}
        loading={submitting}
        tone="primary"
        title="Confirm a large bid"
        description={`You're about to bid ${formatPrice(confirmAmount ?? 0)}, well above the minimum of ${formatPrice(min)}. Bids can't be withdrawn.`}
        confirmLabel={`Bid ${formatPrice(confirmAmount ?? 0)}`}
      />
    </form>
  );
}
