import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useAuth } from '@/hooks/useAuth';
import { useAsync } from '@/hooks/useAsync';
import { usePagedList } from '@/hooks/usePagedList';
import { PriceGuide } from '@/features/ai/PriceGuide';
import { artistsApi } from '@/features/artists/api';
import { artworksApi } from '@/features/artworks/api';
import { auctionsApi } from '@/features/auctions/api';
import { Alert, Button, Card, Chip, EmptyState, Input, LoadMore, PageHeader, PageLoader, Price } from '@/components/ui';
import { paths } from '@/routes/paths';
import { toFieldErrors } from '@/lib/errors';
import { formatDateTime, formatDuration, formatPrice, toDateTimeLocal } from '@/lib/format';
import { cn } from '@/lib/cn';
import { MAX_PRICE, MAX_PRICE_LABEL } from '@/lib/limits';
import { serverNow } from '@/lib/clock';
import { responsiveImage } from '@/lib/images';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const MIN_DURATION = 5 * MINUTE;
const MAX_DURATION = 30 * DAY;

const INCREMENTS = [100, 500, 1000, 5000];
const DURATIONS = [
  ...(import.meta.env.DEV ? [{ id: '5m', label: '5 min (dev)', ms: 5 * MINUTE }] : []),
  { id: '1h', label: '1 hour', ms: HOUR },
  { id: '6h', label: '6 hours', ms: 6 * HOUR },
  { id: '24h', label: '24 hours', ms: DAY },
  { id: '3d', label: '3 days', ms: 3 * DAY },
  { id: '7d', label: '7 days', ms: 7 * DAY },
  { id: 'custom', label: 'Custom' },
];

function nextFullHour() {
  const d = new Date(Date.now() + HOUR);
  d.setMinutes(0, 0, 0);
  return toDateTimeLocal(d);
}

/** "Now" on the server's clock: the server rejects start times in the past by its own clock. */
const serverDate = () => new Date(serverNow());

function computeWindow(form, now = serverDate()) {
  const start = form.startMode === 'now' ? now : new Date(form.startAt);
  const preset = DURATIONS.find((d) => d.id === form.duration);
  const end = form.duration === 'custom' ? new Date(form.endAt) : new Date(start.getTime() + preset.ms);
  return { start, end };
}

function validateAuction(form, now = serverDate()) {
  const errors = {};
  if (!form.artworkId) errors.artworkId = 'Choose an artwork to auction';

  if (!/^\d+$/.test(form.startingPrice) || Number(form.startingPrice) < 1) {
    errors.startingPrice = 'Enter a whole amount of at least ₹1';
  } else if (Number(form.startingPrice) > MAX_PRICE) {
    errors.startingPrice = `That is above the ${MAX_PRICE_LABEL} limit`;
  }

  if (!/^\d+$/.test(form.minIncrement) || Number(form.minIncrement) < 1) {
    errors.minIncrement = 'Enter a whole amount of at least ₹1';
  }

  const { start, end } = computeWindow(form, now);
  if (form.startMode === 'schedule') {
    if (Number.isNaN(start.getTime())) errors.startTime = 'Pick a start date and time';
    else if (start < now) errors.startTime = 'That start time is in the past';
  }
  if (!errors.startTime) {
    if (Number.isNaN(end.getTime())) errors.endTime = 'Pick an end date and time';
    else if (end - start < MIN_DURATION) errors.endTime = 'Auctions must run for at least 5 minutes';
    else if (end - start > MAX_DURATION) errors.endTime = 'Auctions can run for at most 30 days';
  }
  return errors;
}

export default function AuctionFormPage() {
  const { user, artistProfile } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const slug = artistProfile?.slug;

  // Every available work, a page at a time (an artist with a big portfolio can reach them all)
  const works = usePagedList(
    (page, signal) =>
      slug ? artistsApi.artworks(slug, { status: 'available', page, limit: 24 }, signal) : Promise.resolve({ items: [], meta: null }),
    [slug]
  );

  // Any auctions API response syncs serverNow(); make sure it has happened before "Start now".
  useEffect(() => {
    auctionsApi.list({ limit: 1 }).catch(() => {});
  }, []);

  const requestedId = searchParams.get('artwork') ?? '';
  // The work named in the link may sit past the first page, so it is fetched on its own
  const requested = useAsync((signal) => (requestedId ? artworksApi.get(requestedId, signal) : Promise.resolve(null)), [requestedId]);
  const [form, setForm] = useState({
    artworkId: requestedId,
    startingPrice: '',
    minIncrement: '500',
    startMode: 'now',
    startAt: nextFullHour(),
    duration: '24h',
    endAt: '',
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const requestedWork = requested.data;
  // a work ArtBid has hidden can't be auctioned, so it isn't offered here (the server refuses it too)
  const requestedOk = Boolean(
    requestedWork &&
      requestedWork.status === 'available' &&
      !requestedWork.hidden &&
      String(requestedWork.artist) === String(user?.id)
  );
  const items = useMemo(() => {
    const open = works.items.filter((a) => !a.hidden);
    return requestedOk ? [requestedWork, ...open.filter((a) => a.id !== requestedWork.id)] : open;
  }, [requestedOk, requestedWork, works.items]);
  const requestedUnavailable =
    Boolean(requestedId) && (requested.status === 'error' || (requested.status === 'success' && !requestedOk));

  useEffect(() => {
    if (requestedUnavailable) setForm((current) => ({ ...current, artworkId: '' }));
  }, [requestedUnavailable]);

  const set = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined, startTime: undefined, endTime: undefined }));
  };

  if (works.status === 'loading' || requested.status === 'loading') {
    return <PageLoader label="Loading your artworks" title="Put a piece under the hammer" />;
  }

  if (works.status === 'error' && !works.items.length) {
    return (
      <EmptyState
        as="h1"
        title="We couldn't load your artworks"
        description={works.error?.message}
        action={<Button variant="outline" onClick={works.reload}>Try again</Button>}
      />
    );
  }

  if (!items.length) {
    return (
      <EmptyState
        as="h1"
        title="Nothing ready to auction"
        description="Every artwork is already in an auction, sold or hidden by ArtBid. Upload a new piece to auction it."
        action={<Button as={Link} to={paths.studioNewArtwork}>Upload artwork</Button>}
      />
    );
  }

  const selected = items.find((a) => a.id === form.artworkId);
  const cover = selected?.coverImage ?? selected?.images?.[0];
  const { start, end } = computeWindow(form);
  const windowValid = !Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && end > start;

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');

    const now = serverDate();
    const clientErrors = validateAuction(form, now);
    if (Object.keys(clientErrors).length) {
      setErrors(clientErrors);
      return;
    }

    const window = computeWindow(form, now);
    setSubmitting(true);
    try {
      await auctionsApi.create({
        artworkId: form.artworkId,
        startingPrice: Number(form.startingPrice),
        minIncrement: Number(form.minIncrement),
        startTime: window.start.toISOString(),
        endTime: window.end.toISOString(),
      });
      navigate(paths.artwork(form.artworkId));
    } catch (err) {
      const fieldErrors = toFieldErrors(err);
      setErrors(fieldErrors);
      if (!Object.keys(fieldErrors).length) setFormError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-10">
      <PageHeader
        back={
          <Link to={paths.studio} className="tap-link text-sm text-fg-muted transition-colors hover:text-fg">
            <span aria-hidden="true">←</span> Back to studio
          </Link>
        }
        eyebrow="New auction"
        title="Put a piece under the hammer"
      />

      <form onSubmit={handleSubmit} noValidate className="grid gap-10 lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-10">
          {formError && <Alert>{formError}</Alert>}
          {requestedUnavailable && (
            <Alert tone="warning">That artwork can't be auctioned right now. It may already be in an auction, sold or hidden by ArtBid.</Alert>
          )}

          <section className="space-y-4">
            <h2 className="eyebrow text-fg-subtle">1 · Artwork</h2>
            <div
              className="grid grid-cols-2 gap-3 sm:grid-cols-3"
              role="radiogroup"
              aria-label="Artwork"
              onKeyDown={(event) => {
                // Radio-group keyboard pattern: arrows move the selection, Tab leaves the group
                const delta = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
                if (!delta || !items.length) return;
                event.preventDefault();
                const current = items.findIndex((a) => a.id === form.artworkId);
                const next = items[(Math.max(current, 0) + delta + items.length) % items.length];
                set('artworkId', next.id);
                event.currentTarget.querySelector(`[data-artwork-id="${next.id}"]`)?.focus();
              }}
            >
              {items.map((artwork, index) => {
                const active = artwork.id === form.artworkId;
                const image = artwork.coverImage ?? artwork.images?.[0];
                // One tab stop for the group: the selected artwork, or the first if none is selected
                const tabbable = active || (!form.artworkId && index === 0);
                return (
                  <button
                    key={artwork.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    data-artwork-id={artwork.id}
                    tabIndex={tabbable ? 0 : -1}
                    onClick={() => set('artworkId', artwork.id)}
                    className={cn(
                      'overflow-hidden rounded-lg border text-left transition-colors duration-200',
                      active ? 'border-accent ring-2 ring-accent/40' : 'border-line hover:border-line-strong'
                    )}
                  >
                    {image && <img {...responsiveImage(image, { width: 160 })} alt="" className="aspect-square w-full object-cover" />}
                    <span className="block truncate px-3 py-2 text-sm">{artwork.title}</span>
                  </button>
                );
              })}
            </div>
            <LoadMore list={works} label="Show more artworks" size="sm" className="flex flex-col items-center gap-3" />
            {errors.artworkId && (
              <p role="alert" className="text-xs text-danger">
                {errors.artworkId}
              </p>
            )}
          </section>

          <section className="space-y-5">
            <h2 className="eyebrow text-fg-subtle">2 · Pricing</h2>
            <Input
              label="Starting price (₹)"
              inputMode="numeric"
              placeholder="25000"
              value={form.startingPrice}
              onChange={(e) => set('startingPrice', e.target.value.replace(/[^\d]/g, ''))}
              error={errors.startingPrice}
              hint={form.startingPrice ? `Opening bid: ${formatPrice(form.startingPrice)}` : 'The first bid must be at least this amount.'}
              required
            />
            {selected && (
              <PriceGuide
                medium={selected.medium}
                current={form.startingPrice}
                onUse={(value) => set('startingPrice', value)}
              />
            )}
            <div className="space-y-3">
              <p className="text-sm font-medium text-fg">Minimum increment</p>
              <div className="flex flex-wrap gap-2">
                {INCREMENTS.map((value) => (
                  <Chip key={value} active={Number(form.minIncrement) === value} aria-pressed={Number(form.minIncrement) === value} onClick={() => set('minIncrement', String(value))}>
                    {formatPrice(value)}
                  </Chip>
                ))}
              </div>
              <Input
                aria-label="Custom minimum increment"
                inputMode="numeric"
                value={form.minIncrement}
                onChange={(e) => set('minIncrement', e.target.value.replace(/[^\d]/g, ''))}
                error={errors.minIncrement}
                hint="Each new bid must beat the current price by at least this much."
              />
            </div>
          </section>

          <section className="space-y-5">
            <h2 className="eyebrow text-fg-subtle">3 · Timing</h2>
            <div className="flex flex-wrap gap-2">
              <Chip active={form.startMode === 'now'} aria-pressed={form.startMode === 'now'} onClick={() => set('startMode', 'now')}>
                Start now
              </Chip>
              <Chip active={form.startMode === 'schedule'} aria-pressed={form.startMode === 'schedule'} onClick={() => set('startMode', 'schedule')}>
                Schedule
              </Chip>
            </div>
            {form.startMode === 'schedule' && (
              <Input
                label="Opens at"
                type="datetime-local"
                min={toDateTimeLocal(new Date())}
                value={form.startAt}
                onChange={(e) => set('startAt', e.target.value)}
                error={errors.startTime}
              />
            )}
            {form.startMode === 'now' && errors.startTime && (
              <p role="alert" className="text-xs text-danger">
                {errors.startTime}
              </p>
            )}

            <div className="space-y-3">
              <p className="text-sm font-medium text-fg">Duration</p>
              <div className="flex flex-wrap gap-2">
                {DURATIONS.map((d) => (
                  <Chip key={d.id} active={form.duration === d.id} aria-pressed={form.duration === d.id} onClick={() => set('duration', d.id)}>
                    {d.label}
                  </Chip>
                ))}
              </div>
              {form.duration === 'custom' ? (
                <Input
                  label="Closes at"
                  type="datetime-local"
                  min={toDateTimeLocal(new Date())}
                  value={form.endAt}
                  onChange={(e) => set('endAt', e.target.value)}
                  error={errors.endTime}
                />
              ) : (
                errors.endTime && (
                  <p role="alert" className="text-xs text-danger">
                    {errors.endTime}
                  </p>
                )
              )}
            </div>
          </section>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Card className="overflow-hidden">
            {cover ? (
              <img {...responsiveImage(cover, { width: 400 })} alt="" className="aspect-[4/3] w-full object-cover" />
            ) : (
              <div className="grid aspect-[4/3] place-items-center bg-surface-sunken text-sm text-fg-subtle">Choose an artwork</div>
            )}
            <div className="space-y-5 p-6">
              <div>
                <p className="eyebrow text-fg-subtle">Summary</p>
                <h2 className="mt-2 text-display-sm">{selected?.title ?? 'Untitled auction'}</h2>
              </div>
              <dl className="space-y-3 text-sm">
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-fg-subtle">Starting price</dt>
                  <dd>{form.startingPrice ? <Price value={form.startingPrice} tone="accent" size="lg" /> : '—'}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-fg-subtle">Min. increment</dt>
                  <dd className="tabular-nums">{form.minIncrement ? formatPrice(form.minIncrement) : '—'}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-fg-subtle">Opens</dt>
                  <dd className="text-right tabular-nums">
                    {form.startMode === 'now' ? 'Immediately' : windowValid ? formatDateTime(start) : '—'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-fg-subtle">Closes</dt>
                  <dd className="text-right tabular-nums">{windowValid ? formatDateTime(end) : '—'}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-fg-subtle">Runs for</dt>
                  <dd className="tabular-nums">{windowValid ? formatDuration(end - start) : '—'}</dd>
                </div>
              </dl>
              <p className="border-t border-line pt-4 text-xs text-fg-subtle">
                Anti-sniping is on: a bid in the final minute extends the auction by one minute, so everyone gets a fair last chance.
              </p>
              <Button type="submit" size="lg" fullWidth loading={submitting}>
                {form.startMode === 'now' ? 'Start auction now' : 'Schedule auction'}
              </Button>
            </div>
          </Card>
        </aside>
      </form>
    </div>
  );
}
