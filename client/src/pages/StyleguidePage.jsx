import { useState } from 'react';
import {
  AuctionStatusBadge,
  Badge,
  Button,
  Card,
  Input,
  Price,
  SectionHeading,
  Skeleton,
  Spinner,
  Textarea,
} from '@/components/ui';

const palette = [
  {
    name: 'Ink',
    swatches: [
      ['950', '#0b0b0d'], ['900', '#111114'], ['850', '#16161b'], ['800', '#1d1d23'],
      ['700', '#2a2a32'], ['600', '#3b3b45'], ['500', '#56565f'], ['400', '#75757f'],
    ],
  },
  {
    name: 'Paper',
    swatches: [
      ['50', '#faf7f0'], ['100', '#f3eee3'], ['200', '#e6dfd0'], ['300', '#cfc6b4'],
      ['400', '#a89f8e'], ['500', '#918979'], ['600', '#6b6457'],
    ],
  },
  {
    name: 'Gold',
    swatches: [
      ['200', '#f3e3b8'], ['300', '#e9cf8f'], ['400', '#d9b46a'], ['500', '#c9a24d'],
      ['600', '#a8843a'], ['700', '#85672c'], ['800', '#5e4920'],
    ],
  },
  {
    name: 'Copper',
    swatches: [['300', '#e0a57f'], ['400', '#d08a5c'], ['500', '#b87333'], ['600', '#96592a']],
  },
];

const semanticTokens = [
  'canvas', 'surface', 'surface-raised', 'surface-sunken', 'fg', 'fg-muted',
  'fg-subtle', 'accent', 'copper', 'live', 'success', 'warning', 'info',
];

const typeScale = [
  { cls: 'text-display-xl', label: 'Display XL · 48–92px', sample: 'Nocturne in Gold' },
  { cls: 'text-display-lg', label: 'Display LG · 40–64px', sample: 'The Quiet Harbour' },
  { cls: 'text-display-md', label: 'Display MD · 32–44px', sample: 'Ending soon' },
  { cls: 'text-display-sm', label: 'Display SM · 28px', sample: 'Bid history' },
];

const mockAuctions = [
  {
    title: 'Saffron Dusk',
    artist: 'Meera Kapadia',
    status: 'live',
    price: 48500,
    meta: '02:14:09 left',
    gradient: 'linear-gradient(140deg, #2a1d12 0%, #85672c 45%, #b87333 70%, #16161b 100%)',
  },
  {
    title: 'Monsoon Study No. 4',
    artist: 'Arjun Desai',
    status: 'scheduled',
    price: 15000,
    meta: 'Starts 28 Nov, 7:00 pm',
    gradient: 'linear-gradient(160deg, #1d2430 0%, #3b4a5f 40%, #7c9cc9 75%, #111114 100%)',
  },
  {
    title: 'Ink & Ember',
    artist: 'Zoya Merchant',
    status: 'ended',
    price: 92000,
    meta: 'Sold 24 Nov',
    gradient: 'linear-gradient(120deg, #111114 0%, #3b3b45 40%, #e5484d 85%, #2a2a32 100%)',
  },
];

function Section({ title, children }) {
  return (
    <section className="space-y-6 border-t border-line pt-10">
      <h2 className="text-display-sm">{title}</h2>
      {children}
    </section>
  );
}

function MockAuctionCard({ title, artist, status, price, meta, gradient }) {
  return (
    <Card as="article" interactive className="overflow-hidden">
      <div className="relative aspect-[4/5]" style={{ background: gradient }}>
        <div className="absolute left-3 top-3 rounded-full bg-canvas/70 backdrop-blur-sm">
          <AuctionStatusBadge status={status} />
        </div>
      </div>
      <div className="space-y-4 p-5">
        <div>
          <h3 className="text-2xl leading-tight">{title}</h3>
          <p className="mt-1 text-sm text-fg-muted">by {artist}</p>
        </div>
        <div className="flex items-end justify-between gap-3 border-t border-line pt-4">
          <div>
            <p className="eyebrow text-fg-subtle">{status === 'ended' ? 'Sold for' : 'Current bid'}</p>
            <Price value={price} size="lg" tone="accent" />
          </div>
          <p className="text-right text-xs tabular-nums text-fg-muted">{meta}</p>
        </div>
      </div>
    </Card>
  );
}

export default function StyleguidePage() {
  const [replay, setReplay] = useState(0);
  const [price, setPrice] = useState(48500);
  const [bidCount, setBidCount] = useState(0);

  return (
    <div className="space-y-14">
      <SectionHeading
        as="h1"
        eyebrow="Dev only · Design system"
        title="ArtBid styleguide"
        description="Every token and UI primitive in one place. Build new screens from these, not from one-off styles."
      />

      <Section title="Colour">
        <div className="space-y-6">
          {palette.map((group) => (
            <div key={group.name}>
              <p className="eyebrow mb-3 text-fg-subtle">{group.name}</p>
              <div className="grid grid-cols-4 gap-3 sm:grid-cols-8">
                {group.swatches.map(([step, hex]) => (
                  <div key={step}>
                    <div className="h-14 rounded-md border border-line" style={{ background: hex }} />
                    <p className="mt-1.5 text-xs">{step}</p>
                    <p className="text-[0.6875rem] uppercase text-fg-subtle">{hex}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
          <div>
            <p className="eyebrow mb-3 text-fg-subtle">Semantic tokens</p>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-6 lg:grid-cols-7">
              {semanticTokens.map((token) => (
                <div key={token}>
                  <div className="h-12 rounded-md border border-line" style={{ background: `var(--${token})` }} />
                  <p className="mt-1.5 text-xs text-fg-muted">{token}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Section>

      <Section title="Typography">
        <div className="space-y-6">
          {typeScale.map((t) => (
            <div key={t.cls} className="grid gap-2 sm:grid-cols-[14rem_1fr] sm:items-baseline">
              <p className="eyebrow text-fg-subtle">{t.label}</p>
              <p className={`font-display font-semibold ${t.cls}`}>{t.sample}</p>
            </div>
          ))}
          <div className="grid gap-2 sm:grid-cols-[14rem_1fr] sm:items-baseline">
            <p className="eyebrow text-fg-subtle">Body · Inter 16px</p>
            <p className="max-w-prose text-fg-muted">
              A slow study of light on wet stone, painted digitally over forty hours. Edition of one, delivered
              as a high-resolution file with a signed certificate of authenticity.
            </p>
          </div>
          <div className="grid gap-2 sm:grid-cols-[14rem_1fr] sm:items-baseline">
            <p className="eyebrow text-fg-subtle">Eyebrow</p>
            <p className="eyebrow text-accent">Featured auction</p>
          </div>
        </div>
      </Section>

      <Section title="Buttons">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Place bid</Button>
          <Button variant="secondary">Watch</Button>
          <Button variant="outline">Sign in</Button>
          <Button variant="ghost">Cancel</Button>
          <Button variant="danger">Delete</Button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm">Small</Button>
          <Button size="md">Medium</Button>
          <Button size="lg">Large</Button>
          <Button loading>Placing bid</Button>
          <Button disabled>Disabled</Button>
        </div>
      </Section>

      <Section title="Form fields">
        <div className="grid max-w-3xl gap-6 sm:grid-cols-2">
          <Input label="Email" type="email" placeholder="you@studio.com" required />
          <Input label="Your bid" type="number" placeholder="49,000" hint="Must be higher than ₹48,500" />
          <Input label="Password" type="password" defaultValue="short" error="Password must be at least 8 characters" />
          <Input label="Disabled" placeholder="Not editable" disabled />
          <div className="sm:col-span-2">
            <Textarea label="Artist statement" placeholder="Tell collectors about your practice…" />
          </div>
        </div>
      </Section>

      <Section title="Badges">
        <div className="flex flex-wrap items-center gap-3">
          <AuctionStatusBadge status="live" />
          <AuctionStatusBadge status="scheduled" />
          <AuctionStatusBadge status="ended" />
          <Badge tone="accent">Leading</Badge>
          <Badge tone="success">Won</Badge>
          <Badge tone="warning">Ending soon</Badge>
          <Badge tone="danger">Outbid</Badge>
          <Badge>Digital painting</Badge>
        </div>
      </Section>

      <Section title="Cards">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {mockAuctions.map((auction) => (
            <MockAuctionCard key={auction.title} {...auction} />
          ))}
        </div>
      </Section>

      <Section title="Price & countdown">
        <div className="flex flex-wrap items-end gap-10">
          <div>
            <p className="eyebrow mb-2 text-fg-subtle">Current bid (flashes on change)</p>
            <Price value={price} size="xl" tone="accent" flashKey={bidCount} />
          </div>
          <Button
            variant="secondary"
            onClick={() => {
              setPrice((p) => p + 2500);
              setBidCount((c) => c + 1);
            }}
          >
            Simulate new bid
          </Button>
        </div>
        <div className="flex flex-wrap gap-10">
          <div>
            <p className="eyebrow mb-2 text-fg-subtle">Countdown · normal</p>
            <p className="font-sans text-3xl font-semibold tabular-nums">
              02<span className="text-fg-subtle">:</span>14<span className="text-fg-subtle">:</span>09
            </p>
          </div>
          <div>
            <p className="eyebrow mb-2 text-fg-subtle">Countdown · final minute</p>
            <p className="font-sans text-3xl font-semibold tabular-nums text-live">
              00<span className="opacity-50">:</span>00<span className="opacity-50">:</span>47
            </p>
          </div>
        </div>
      </Section>

      <Section title="Loading states">
        <div className="flex items-center gap-6 text-accent">
          <Spinner size="sm" />
          <Spinner />
          <Spinner size="lg" />
        </div>
        <Card className="max-w-xs overflow-hidden">
          <Skeleton className="aspect-[4/5] rounded-none" />
          <div className="space-y-3 p-5">
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-8 w-1/3" />
          </div>
        </Card>
      </Section>

      <Section title="Motion">
        <div className="flex flex-wrap items-center gap-6">
          <Card key={replay} className="p-6 motion-safe:animate-fade-up">
            <p className="font-display text-2xl">Gallery entrance</p>
            <p className="mt-1 text-sm text-fg-muted">fade-up · 700ms · ease-gallery</p>
          </Card>
          <Button variant="secondary" onClick={() => setReplay((r) => r + 1)}>
            Replay
          </Button>
        </div>
        <p className="text-sm text-fg-subtle">
          Turn on "reduce motion" in your OS settings and reload: these animations should stop.
        </p>
      </Section>
    </div>
  );
}
