import { cn } from '@/lib/cn';
import { formatPrice } from '@/lib/format';

const DIGITS = '0123456789'.split('');

/** One digit as a vertical strip of 0–9 that slides to the right number (an odometer wheel). */
function DigitWheel({ digit }) {
  return (
    <span className="relative inline-block h-[1em] overflow-hidden">
      <span
        className="block transition-transform duration-700 ease-gallery motion-reduce:transition-none"
        style={{ transform: `translateY(-${digit * 10}%)` }}
      >
        {DIGITS.map((d) => (
          <span key={d} className="block h-[1em] leading-none">
            {d}
          </span>
        ))}
      </span>
    </span>
  );
}

/**
 * A price whose digits roll like an odometer when it changes, so every new bid is felt.
 * Digits are keyed from the right, so ₹9,500 → ₹10,000 rolls the matching places.
 * Screen readers get the plain formatted price.
 */
export function RollingPrice({ value, flashKey, className }) {
  const text = formatPrice(value);
  const chars = [...text];

  return (
    <span className={cn('relative inline-block rounded-sm font-sans font-semibold tabular-nums tracking-tight', className)}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="relative inline-flex items-end leading-none">
        {chars.map((char, index) => {
          const place = chars.length - index;
          return /\d/.test(char) ? (
            <DigitWheel key={`d${place}`} digit={Number(char)} />
          ) : (
            <span key={`s${place}${char}`} className="inline-block h-[1em] leading-none">
              {char}
            </span>
          );
        })}
      </span>
      {/* gold flash behind the number when a new bid lands (replays because the key changes) */}
      {flashKey !== undefined && (
        <span
          key={flashKey}
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-1.5 -inset-y-1 rounded-sm motion-safe:animate-bid-flash"
        />
      )}
    </span>
  );
}
