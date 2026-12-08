import { formatPrice } from '@/lib/format';
import { mediumLabel } from '@/lib/media';

const STATUS = { in_auction: 'In auction', available: 'Not yet offered', sold: 'Sold' };
const SORT = {
  price_low: 'Cheapest first',
  price_high: 'Dearest first',
  ending_soon: 'Closing soonest first',
  newest: 'Newest first',
};

/** "Closing within a day", "Closing within a week", "Closing within 6 hours" */
export function withinLabel(hours) {
  if (hours === 24) return 'Closing within a day';
  if (hours === 168) return 'Closing within a week';
  if (hours % 24 === 0) return `Closing within ${hours / 24} days`;
  return `Closing within ${hours} hour${hours === 1 ? '' : 's'}`;
}

/** What the AI understood, as chips: colours (with their swatch), mediums, price, timing, status, order. */
export function planChips(plan) {
  if (!plan) return [];
  const chips = [];
  for (const c of plan.colors ?? []) chips.push({ key: `colour-${c.hex}`, label: c.name, hex: c.hex });
  for (const m of plan.mediums ?? []) chips.push({ key: `medium-${m}`, label: mediumLabel(m) });
  const { minPrice: lo, maxPrice: hi } = plan;
  if (lo || hi) {
    chips.push({
      key: 'price',
      label:
        lo && hi
          ? `${formatPrice(lo)}–${formatPrice(hi)}`
          : hi
            ? `Under ${formatPrice(hi)}`
            : `Over ${formatPrice(lo)}`,
    });
  }
  if (plan.endingWithinHours) chips.push({ key: 'ending', label: withinLabel(plan.endingWithinHours) });
  else if (plan.status) chips.push({ key: 'status', label: STATUS[plan.status] });
  if (SORT[plan.sort]) chips.push({ key: 'sort', label: SORT[plan.sort] });
  return chips;
}

/** Why one work came up: "ocean, waves · blue · ₹12,000" */
export function matchLine(match) {
  if (!match) return '';
  const parts = [];
  if (match.words?.length) parts.push(match.words.join(', '));
  if (match.colours?.length) parts.push(match.colours.join(', '));
  if (match.price != null) parts.push(formatPrice(match.price));
  return parts.join(' · ');
}
