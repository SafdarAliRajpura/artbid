import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { useAuth } from '@/hooks/useAuth';
import { usePagedList } from '@/hooks/usePagedList';
import { useRoom, useSocketConnected, useSocketEvent } from '@/hooks/useSocket';
import { auctionsApi } from '@/features/auctions/api';
import { paymentsApi } from '@/features/payments/api';
import { winnerNextStep } from '@/features/payments/paymentView';
import { ShareButton } from '@/features/share/ShareButton';
import { auctionShareText } from '@/features/share/share';
import { cancelledCopy } from '@/features/auctions/cancelled';
import { useAsync } from '@/hooks/useAsync';
import { Countdown } from '@/features/auctions/Countdown';
import { BidForm } from '@/features/auctions/BidForm';
import { BidFeed, BidHistoryTable } from '@/features/auctions/BidHistory';
import { ConnectionStatus } from '@/features/auctions/ConnectionStatus';
import { MobileBidBar } from '@/features/auctions/MobileBidBar';
import { FramedArtwork3D } from '@/features/auctions/FramedArtwork3D';
import { RollingPrice } from '@/features/auctions/RollingPrice';
import { AuctionFuse } from '@/features/auctions/AuctionFuse';
import { getSocket } from '@/lib/socket';
import { SoundToggle, FinalTicks } from '@/features/auctions/SoundToggle';
import { playBidPlaced, playGavel, playOutbid } from '@/lib/sound';
import { Alert, AuctionStatusBadge, Avatar, Button, Card, EmptyState, SectionHeading, Skeleton, Spinner } from '@/components/ui';
import { paths } from '@/routes/paths';
import { isCanceled } from '@/lib/api';
import { serverNow } from '@/lib/clock';
import { formatDateTime, formatPrice } from '@/lib/format';
import { usePageMeta } from '@/hooks/usePageMeta';
import { HeroPreview } from '@/components/layout/HeroPreview';
import { previewFromState } from '@/lib/viewTransition';
import { AmbientGlow } from '@/components/layout/AmbientGlow';
import { Saleroom } from '@/features/saleroom/Saleroom';

const OPEN = ['scheduled', 'live'];
const ACTIVITY_VISIBLE_MS = 5000;

function RoomSkeleton({ preview }) {
  return (
    <div className="grid gap-10 lg:grid-cols-[1.2fr_1fr]" aria-hidden="true">
      <HeroPreview preview={preview} />
      <div className="space-y-4">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-14 w-4/5" />
        <Skeleton className="h-80 w-full rounded-xl" />
      </div>
    </div>
  );
}

export default function AuctionRoomPage() {
  const { auctionId } = useParams();
  const location = useLocation();
  const { user, isBidder } = useAuth();
  const connected = useSocketConnected();

  const [auction, setAuction] = useState(null);
  const [loadState, setLoadState] = useState({ status: 'loading', error: null });
  const [liveBids, setLiveBids] = useState([]);
  const [historyVersion, setHistoryVersion] = useState(0);
  const [flash, setFlash] = useState(undefined);
  const [viewers, setViewers] = useState(0);
  const [notice, setNotice] = useState(null);
  const [closing, setClosing] = useState(false);

  const auctionRef = useRef(null);
  const bidPanelRef = useRef(null);

  // The winner's own payment, so the room can offer "Pay now" or the receipt
  const wonByMe = Boolean(
    user && auction?.status === 'ended' && auction.viewerBidderId && auction.winner?.id === auction.viewerBidderId
  );
  const myPayment = useAsync(
    (signal) => (wonByMe ? paymentsApi.forAuction(auction.id, signal) : Promise.resolve(null)),
    [auction?.id, wonByMe]
  );

  // "Enter the 3D saleroom" lives at ?view=3d so it can be shared and survives a reload
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const inSaleroom = searchParams.get('view') === '3d';
  const openSaleroom = useCallback(() => {
    setSearchParams({ view: '3d' }, { state: { saleroom: true }, preventScrollReset: true });
  }, [setSearchParams]);
  const closeSaleroom = useCallback(() => {
    if (location.state?.saleroom) navigate(-1);
    else setSearchParams({}, { replace: true, preventScrollReset: true });
  }, [location.state, navigate, setSearchParams]);
  usePageMeta({
    title: auction?.artwork?.title
      ? `${auction.artwork.title} · ${auction.status === 'live' ? 'Live auction' : 'Auction'}`
      : undefined,
    description: auction?.artwork?.description,
  });
  useEffect(() => {
    auctionRef.current = auction;
  }, [auction]);

  // The id being viewed right now: responses for a previous auction are ignored.
  const auctionIdRef = useRef(auctionId);
  auctionIdRef.current = auctionId;

  // Delayed re-checks (start/end of the auction) are cancelled when leaving the room.
  const timers = useRef(new Set());
  const later = useCallback((fn, ms) => {
    const id = setTimeout(() => {
      timers.current.delete(id);
      fn();
    }, ms);
    timers.current.add(id);
  }, []);
  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach(clearTimeout);
      pending.clear();
    };
  }, [auctionId]);

  /* ---------- loading ---------- */

  const load = useCallback(
    async (signal) => {
      try {
        const fresh = await auctionsApi.get(auctionId, signal);
        if (fresh.id !== auctionIdRef.current) return null; // navigated to another auction meanwhile
        setAuction((current) => (current && current.id === fresh.id && fresh.bidCount < current.bidCount ? current : fresh));
        setLoadState({ status: 'ready', error: null });
        if (!OPEN.includes(fresh.status) || new Date(fresh.endTime).getTime() > serverNow()) setClosing(false);
        return fresh;
      } catch (err) {
        if (isCanceled(err) || auctionId !== auctionIdRef.current) return null;
        setLoadState((current) => (current.status === 'ready' ? current : { status: 'error', error: err }));
        return null;
      }
    },
    [auctionId]
  );

  useEffect(() => {
    const controller = new AbortController();
    setAuction(null);
    setLoadState({ status: 'loading', error: null });
    setLiveBids([]);
    setNotice(null);
    setClosing(false);
    setFlash(undefined);
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const history = usePagedList(
    (page, signal) => auctionsApi.bids(auctionId, { page, limit: 20 }, signal),
    [auctionId, historyVersion]
  );

  const refreshAll = useCallback(() => {
    load();
    setLiveBids([]);
    setHistoryVersion((v) => v + 1);
  }, [load]);

  /* ---------- real-time ---------- */

  useRoom({ join: 'auction:join', leave: 'auction:leave', payload: { auctionId } });

  const applySummary = useCallback((s) => {
    setAuction((current) => {
      if (!current || s.auctionId !== current.id || s.bidCount < current.bidCount) return current;
      return {
        ...current,
        status: s.status ?? current.status,
        currentPrice: s.currentPrice ?? current.currentPrice,
        nextMinBid: s.nextMinBid ?? current.nextMinBid,
        bidCount: s.bidCount ?? current.bidCount,
        startTime: s.startTime ?? current.startTime,
        endTime: s.endTime ?? current.endTime,
        highestBidder: s.highestBidder ?? current.highestBidder,
        viewerBidderId: s.viewerBidderId ?? current.viewerBidderId,
        ...(s.winner !== undefined && { winner: s.winner }),
      };
    });
  }, []);

  useSocketEvent('auction:bid', (payload) => {
    if (payload.auctionId !== auctionId) return;
    // Each bidder has a per-auction id; the server tells us which one is ours.
    const myBidderId = auctionRef.current?.viewerBidderId;
    const wasLeading = Boolean(myBidderId && auctionRef.current?.highestBidder?.id === myBidderId);
    applySummary(payload);
    setLiveBids((current) => (current.some((b) => b.id === payload.bid.id) ? current : [payload.bid, ...current]));
    setFlash((f) => (f ?? 0) + 1);
    if (wasLeading && payload.bid.bidder?.id !== myBidderId) {
      setNotice({ tone: 'warning', text: `You've been outbid. The minimum bid is now ${formatPrice(payload.nextMinBid)}.` });
      navigator.vibrate?.([70, 50, 70]); // a buzz on phones, so an outbid is felt even mid-scroll
      playOutbid();
    }
  });

  useSocketEvent('auction:extended', (payload) => {
    if (payload.auctionId !== auctionId) return;
    applySummary(payload);
    setClosing(false);
    setNotice({ tone: 'info', text: 'A last-minute bid extended the auction. Everyone gets a fair final chance.' });
  });

  useSocketEvent('auction:status', (payload) => {
    if (payload.auctionId === auctionId) applySummary(payload);
  });

  useSocketEvent('auction:ended', (payload) => {
    if (payload.auctionId !== auctionId) return;
    applySummary({ ...payload, status: 'ended' });
    setClosing(false);
    playGavel();
    load(); // pick up endedAt + populated winner
  });

  // "Someone is placing a bid…" for a few seconds after another collector starts typing
  const [activityAt, setActivityAt] = useState(0);
  const activeBidder = activityAt > 0;
  useSocketEvent('auction:activity', (payload) => {
    if (payload.auctionId === auctionId) setActivityAt(Date.now());
  });
  useEffect(() => {
    if (!activityAt) return undefined;
    const timer = setTimeout(() => setActivityAt(0), ACTIVITY_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [activityAt]);

  // Tell the room (anonymously) that we're about to bid — at most every few seconds
  const lastIntent = useRef(0);
  const signalIntent = useCallback(() => {
    const now = Date.now();
    if (now - lastIntent.current < 3000) return;
    lastIntent.current = now;
    getSocket().emit('auction:typing', { auctionId });
  }, [auctionId]);

  useSocketEvent('auction:viewers', (payload) => {
    if (payload.auctionId === auctionId) setViewers(payload.count);
  });

  // After a dropped connection comes back, resync everything we may have missed
  const connection = useRef({ seen: false, lost: false });
  useEffect(() => {
    const c = connection.current;
    if (connected) {
      if (c.lost) refreshAll();
      c.seen = true;
      c.lost = false;
    } else if (c.seen) {
      c.lost = true;
    }
  }, [connected, refreshAll]);

  // Polling fallback while the socket is down (one request at a time, never piling up)
  const isOpen = auction ? OPEN.includes(auction.status) : false;
  useEffect(() => {
    if (connected || !isOpen) return undefined;
    let inFlight = false;
    const timer = setInterval(async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const previousCount = auctionRef.current?.bidCount;
        const fresh = await load();
        if (fresh && fresh.bidCount !== previousCount) {
          setLiveBids([]);
          setHistoryVersion((v) => v + 1);
          setFlash((f) => (f ?? 0) + 1);
        }
      } finally {
        inFlight = false;
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [connected, isOpen, load]);

  /* ---------- actions ---------- */

  const handleEndReached = useCallback(() => {
    setClosing(true);
    later(() => load(), 2500); // GET also closes it on the server (check on access)
  }, [load, later]);

  const handleStartReached = useCallback(() => {
    later(() => load(), 1500);
  }, [load, later]);

  const submitBid = useCallback(
    async (amount) => {
      const result = await auctionsApi.placeBid(auctionId, amount);
      applySummary({ auctionId, ...result.auction });
      setLiveBids((current) => (current.some((b) => b.id === result.bid.id) ? current : [result.bid, ...current]));
      setFlash((f) => (f ?? 0) + 1);
      playBidPlaced();
      setNotice({
        tone: 'success',
        text: result.auction.extended
          ? `Bid placed at ${formatPrice(amount)}. Your late bid extended the auction.`
          : `Bid placed at ${formatPrice(amount)}. You're the highest bidder.`,
      });
    },
    [auctionId, applySummary]
  );

  /* ---------- derived ---------- */

  const bids = useMemo(() => {
    const seen = new Set();
    return [...liveBids, ...history.items].filter((b) => (seen.has(b.id) ? false : (seen.add(b.id), true)));
  }, [liveBids, history.items]);
  const newIds = useMemo(() => new Set(liveBids.map((b) => b.id)), [liveBids]);

  if (loadState.status === 'loading' || !auction) {
    if (loadState.status === 'error') {
      const missing = loadState.error.status === 404 || loadState.error.status === 400;
      return (
        <EmptyState
          as="h1"
          title={missing ? "This auction doesn't exist" : "We couldn't open the auction room"}
          description={missing ? 'The link may be wrong, or the auction was removed.' : loadState.error.message}
          action={
            <Button as={Link} to={paths.auctions} variant="outline">
              Browse auctions
            </Button>
          }
        />
      );
    }
    return <RoomSkeleton preview={previewFromState(location.state)} />;
  }

  const a = auction;
  const artwork = a.artwork ?? {};
  const image = artwork.images?.[0];
  const hasBids = a.bidCount > 0;
  const myBidderId = user ? a.viewerBidderId : null;
  const isLeader = Boolean(myBidderId && a.highestBidder?.id === myBidderId);
  const isOwner = Boolean(user && a.artist === user.id);
  const isWinner = Boolean(myBidderId && a.status === 'ended' && a.winner?.id === myBidderId);
  const winnerStep = isWinner ? winnerNextStep(myPayment.data) : null;
  const cancelled = cancelledCopy(a.cancelledBy);

  const PRICE_LABELS = { ended: 'Final price', cancelled: 'Bidding stopped at' };
  const priceLabel = hasBids ? (PRICE_LABELS[a.status] ?? 'Current bid') : 'Starting price';

  let bidArea = null;
  if (a.status === 'live') {
    if (closing) {
      bidArea = (
        <div className="flex items-center gap-3 text-fg-muted">
          <Spinner size="sm" className="text-accent" /> Closing the auction…
        </div>
      );
    } else if (!user) {
      bidArea = (
        <div className="space-y-3">
          <Button as={Link} to={paths.login} state={{ from: location }} size="lg" fullWidth>
            Sign in to bid
          </Button>
          <p className="text-center text-sm text-fg-muted">
            New here?{' '}
            <Link
              to={`${paths.register}?role=bidder`}
              state={{ from: location }}
              className="text-accent underline-offset-4 hover:underline"
            >
              Create a collector account
            </Link>
          </p>
        </div>
      );
    } else if (isOwner) {
      bidArea = <p className="text-sm text-fg-muted">This is your auction. Bids appear here the moment they land.</p>;
    } else if (!isBidder) {
      bidArea = <p className="text-sm text-fg-muted">Only collector accounts can bid. Artists can watch auctions live.</p>;
    } else {
      bidArea = (
        <BidForm auction={a} onSubmit={submitBid} onConflict={() => load()} onIntent={signalIntent} disabled={isLeader} />
      );
    }
  } else if (a.status === 'scheduled') {
    bidArea = (
      <p className="text-sm text-fg-muted">
        Bidding opens when the countdown reaches zero{isBidder ? '. Keep this page open and it will unlock automatically.' : '.'}
      </p>
    );
  }

  const bidPanel = (
    <Card className={a.status === 'live' ? 'space-y-6 p-6 ring-1 ring-live/30' : 'space-y-6 p-6'}>
      {a.status === 'live' && (
        <div>
          <p className="eyebrow mb-3 text-fg-subtle">Ends in</p>
          <Countdown target={a.endTime} label="Ends in" onComplete={handleEndReached} />
          <AuctionFuse start={a.startTime} end={a.endTime} />
        </div>
      )}
      {a.status === 'scheduled' && (
        <div>
          <p className="eyebrow mb-3 text-fg-subtle">Opens in</p>
          <Countdown target={a.startTime} label="Opens in" onComplete={handleStartReached} />
          <p className="mt-3 text-xs text-fg-subtle">{formatDateTime(a.startTime)}</p>
        </div>
      )}
      {a.status === 'ended' && (
        <div className="space-y-1">
          {a.winner ? (
            <>
              <p className="eyebrow text-fg-subtle">{isWinner ? 'Congratulations' : 'Sold to'}</p>
              <p className="font-display text-3xl">{isWinner ? 'You won this piece!' : a.winner.name}</p>
            </>
          ) : (
            <p className="font-display text-3xl">Ended without bids</p>
          )}
          <p className="text-sm text-fg-subtle">Closed {formatDateTime(a.endedAt ?? a.endTime)}</p>
          {isWinner && !a.artworkHidden && (
            <ShareButton
              type="auctions"
              id={a.id}
              title={artwork.title}
              text={auctionShareText(a, { isWinner: true })}
              label="Share your win"
              variant="outline"
              className="mt-3"
            />
          )}
          {winnerStep && (
            <div className="space-y-2 pt-4">
              <Button as={Link} to={paths.payment(a.id)} size="lg" fullWidth>
                {winnerStep.label}
              </Button>
              <p className="text-center text-sm text-fg-muted">{winnerStep.note}</p>
            </div>
          )}
        </div>
      )}
      {a.status === 'cancelled' && (
        <div className="space-y-2">
          <p className="font-display text-2xl">{cancelled.headline}</p>
          {cancelled.detail && <p className="text-sm text-fg-muted">{cancelled.detail}</p>}
        </div>
      )}

      <div className="border-t border-line pt-6">
        <p className="eyebrow text-fg-subtle">{priceLabel}</p>
        <RollingPrice
          value={hasBids ? a.currentPrice : a.startingPrice}
          flashKey={flash}
          className="text-4xl text-accent sm:text-5xl"
        />
        {a.status === 'live' && activeBidder && (
          <p role="status" className="mt-2 flex items-center gap-2 text-sm text-fg-muted motion-safe:animate-fade-in">
            <span aria-hidden="true" className="flex gap-1">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="size-1.5 rounded-full bg-accent motion-safe:animate-pulse"
                  style={{ animationDelay: `${i * 160}ms` }}
                />
              ))}
            </span>
            Someone is placing a bid…
          </p>
        )}
        <p className="mt-1 text-sm text-fg-muted">
          {a.bidCount} {a.bidCount === 1 ? 'bid' : 'bids'}
          {hasBids && OPEN.includes(a.status) && (isLeader ? ' · You are leading' : ` · Leading: ${a.highestBidder?.name}`)}
        </p>
      </div>

      {isLeader && a.status === 'live' && (
        <Alert tone="success">You're the highest bidder. We'll show it here if anyone outbids you.</Alert>
      )}
      {notice && <Alert tone={notice.tone}>{notice.text}</Alert>}
      {bidArea}
    </Card>
  );

  if (inSaleroom) {
    return (
      <Saleroom auction={a} liveBids={liveBids} myBidderId={myBidderId} viewers={viewers} onExit={closeSaleroom}>
        {bidPanel}
      </Saleroom>
    );
  }

  return (
    <div className="space-y-16">
      <AmbientGlow image={artwork.coverImage ?? image} />
      <div className="grid gap-10 lg:grid-cols-[1.2fr_1fr] lg:gap-14">
        <figure className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <FramedArtwork3D image={image} alt={artwork.title ?? ''} />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link to={paths.artwork(artwork.id)} className="tap-link text-sm text-fg-muted transition-colors hover:text-fg">
              View artwork details <span aria-hidden="true">→</span>
            </Link>
            <Button variant="secondary" size="sm" onClick={openSaleroom}>
              <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 20h18M5 20V9l7-5 7 5v11M9 20v-5h6v5" />
              </svg>
              Enter the 3D saleroom
            </Button>
          </div>
        </figure>

        <div className="space-y-6">
          <header className="space-y-4 motion-safe:animate-fade-up">
            <div className="flex flex-wrap items-center gap-3">
              <AuctionStatusBadge status={a.status} />
              {isOpen && <ConnectionStatus connected={connected} everConnected={connection.current.seen} />}
              {isOpen && <SoundToggle />}
              {a.status === 'live' && <FinalTicks end={a.endTime} />}
              {viewers > 1 && <span className="text-xs text-fg-subtle">{viewers} watching</span>}
            </div>
            <h1 className="text-display-lg wrap-anywhere">{artwork.title}</h1>
            <div className="flex flex-wrap items-center justify-between gap-3">
              {a.profile && (
                <Link to={paths.artist(a.profile.slug)} className="group inline-flex items-center gap-3">
                  <Avatar name={a.profile.displayName} src={a.profile.avatarUrl} size="md" />
                  <span className="text-sm text-fg-muted transition-colors group-hover:text-accent">
                    by {a.profile.displayName}
                  </span>
                </Link>
              )}
              {!a.artworkHidden && (
                <ShareButton type="auctions" id={a.id} title={artwork.title} text={auctionShareText(a)} heading="Share this lot" />
              )}
            </div>
          </header>

          <div ref={bidPanelRef}>{bidPanel}</div>

          <BidFeed bids={bids} newIds={newIds} currentUserId={myBidderId} status={a.status} winningBid={a.winningBid} />

          <MobileBidBar
            auction={a}
            panelRef={bidPanelRef}
            isLeader={isLeader}
            canBid={Boolean(user && isBidder && !isOwner && !closing)}
            isGuest={!user}
          />
          {OPEN.includes(a.status) && (
            <p className="text-xs text-fg-subtle">
              Anti-sniping: a bid in the final minute extends the auction, so the countdown may jump back.
            </p>
          )}
        </div>
      </div>

      <section className="space-y-6">
        <SectionHeading title="Bid history" description={`${a.bidCount} ${a.bidCount === 1 ? 'bid' : 'bids'}, newest first.`} />
        <BidHistoryTable list={history} bids={bids} newIds={newIds} currentUserId={myBidderId} status={a.status} winningBid={a.winningBid} />
      </section>
    </div>
  );
}
