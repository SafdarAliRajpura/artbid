import { formatRelative } from '@/lib/format';
import { cn } from '@/lib/cn';
import { Painting } from './GalleryArt';

/**
 * The Health page as a gallery room. Each part of the system hangs as a painting under a brass
 * picture light, with a museum label that says in plain words how it is doing:
 * - lit, with dust drifting in the beam: working
 * - a flickering amber light and an "Under inspection" tag: needs a look
 * - light off, painting dark, a velvet rope in front: down
 * - an empty space on the wall, the nail still there: not set up yet
 */

const STATE_WORDS = { ok: 'Working', warn: 'Needs a look', down: 'Down', off: 'Not set up' };
// the state words on the cream label: each at least 4.9:1
const STATE_INK = { ok: '#2a7046', warn: '#8f5208', down: '#b3261e', off: '#6b645a' };

/** Each part of the system: its state and a plain-words line, from the health report. */
export function describeSystem(h) {
  const scheduler = h.scheduler.healthy ? 'ok' : h.scheduler.running ? 'warn' : 'down';
  // amber whenever the Health page lists failed emails (the last 30 days), not only this week's
  const email = !h.email.configured ? 'off' : h.email.recentFailures?.length ? 'warn' : 'ok';
  const payments = !h.payments.configured ? 'off' : h.payments.webhookConfigured ? 'ok' : 'warn';
  const people = h.sockets.connections;
  return [
    {
      key: 'database',
      name: 'Database',
      title: 'The Archive',
      art: 'archive',
      shape: 'w-[78%] aspect-[3/4]',
      state: h.database.ok ? 'ok' : 'down',
      line: h.database.ok
        ? `Keeps every artwork, bid and sale. Answers in ${h.database.pingMs} ms.`
        : "The site can't read or save anything",
    },
    {
      key: 'sockets',
      name: 'Live updates',
      title: 'Ripples',
      art: 'ripples',
      shape: 'w-[90%] aspect-square',
      state: 'ok',
      count: people,
      line: `${people} ${people === 1 ? 'person is' : 'people are'} connected right now, seeing bids as they happen.`,
    },
    {
      key: 'scheduler',
      name: 'Auction clock',
      title: 'Keeper of Hours',
      art: 'clock',
      shape: 'w-[82%] aspect-[4/5]',
      state: scheduler,
      interval: h.scheduler.intervalSeconds || 5,
      line:
        scheduler === 'ok'
          ? `Opens and closes auctions on time. Last checked ${h.scheduler.lastTickAt ? formatRelative(h.scheduler.lastTickAt) : 'just now'}.`
          : scheduler === 'warn'
            ? 'Starting up: auctions may open a little late'
            : "Stopped: auctions won't open or close on time",
    },
    {
      key: 'email',
      name: 'Email',
      title: 'Letters in Flight',
      art: 'letters',
      shape: 'w-[94%] aspect-[5/4]',
      state: email,
      line:
        email === 'ok'
          ? 'Sending receipts, alerts and replies. No failures this month.'
          : email === 'warn'
            ? h.email.failuresLastWeek
              ? `${h.email.failuresLastWeek} email${h.email.failuresLastWeek === 1 ? '' : 's'} failed to send this week`
              : 'Some emails failed to send earlier this month'
            : 'Emails are only written to the server log',
    },
    {
      key: 'payments',
      name: 'Payments',
      title: 'Gold Leaf',
      art: 'gold',
      shape: 'w-[78%] aspect-[3/4]',
      state: payments,
      line:
        payments === 'ok'
          ? `Winners pay through Razorpay (${h.payments.mode} mode), and every payment is confirmed.`
          : payments === 'warn'
            ? 'Razorpay works, but its confirmations (webhook) are not set up'
            : 'Razorpay keys are not set up, so winners cannot pay',
    },
  ];
}

function headline(parts) {
  const names = (list) => list.map((p) => p.name).join(', ');
  const down = parts.filter((p) => p.state === 'down');
  const warn = parts.filter((p) => p.state === 'warn');
  if (down.length)
    return {
      tone: 'down',
      title: `${down.map((p) => p.name).join(' and ')} ${down.length === 1 ? 'is' : 'are'} down`,
      sub: warn.length
        ? `Visitors will notice: look at this first. ${names(warn)} also need${warn.length === 1 ? 's' : ''} a look.`
        : 'Visitors will notice: look at this first.',
    };
  if (warn.length)
    return {
      tone: 'warn',
      title: `${warn.length} thing${warn.length === 1 ? ' needs' : 's need'} a look`,
      sub: `${names(warn)}. The site still works for visitors.`,
    };
  return {
    tone: 'ok',
    title: 'Everything is running smoothly',
    sub: 'Every light in the room is on.',
  };
}

const lightAnim = (state) =>
  state === 'warn'
    ? 'motion-safe:animate-[light-flicker_3.2s_steps(1)_infinite]'
    : 'motion-safe:animate-[light-breathe_5s_ease-in-out_infinite]';

const MOTES = [
  [32, 12, 6, -6],
  [58, 4, 7.5, 10],
  [70, 22, 5.5, -4],
  [44, 30, 8, 8],
  [62, 40, 6.5, -10],
  [38, 52, 7, 5],
];

/** A brass picture light above the frame, its beam over the painting, and dust in the beam. */
function PictureLight({ state, index }) {
  const lit = state === 'ok' || state === 'warn';
  const delay = { animationDelay: `${index * 0.45}s` };
  return (
    <>
      {/* glow on the wall round the frame */}
      {lit && (
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute -inset-x-[45%] -top-16 -z-10 h-[95%]',
            state === 'warn'
              ? 'bg-[radial-gradient(closest-side,rgb(255_160_60/0.3),transparent)]'
              : 'bg-[radial-gradient(closest-side,rgb(255_222_160/0.3),transparent)]',
            lightAnim(state)
          )}
          style={delay}
        />
      )}
      {/* the lamp: a brass hood on an arm */}
      <span aria-hidden="true" className="absolute -top-5 left-1/2 z-20 h-5 w-[64%] -translate-x-1/2">
        <span className="absolute left-1/2 top-2 h-3 w-[3px] -translate-x-1/2 bg-[linear-gradient(90deg,#6e4c18,#e2bd6a,#6e4c18)]" />
        <span
          className={cn(
            'absolute inset-x-0 top-0 h-2.5 rounded-full bg-[linear-gradient(to_bottom,#f6e3a8,#b8892f_55%,#5e4018)] shadow-[0_2px_3px_rgb(0_0_0/0.5)]',
            !lit && 'brightness-75 saturate-50'
          )}
        />
        {lit && (
          <span
            className={cn(
              'absolute inset-x-2 top-[0.4rem] h-1 rounded-full',
              state === 'warn'
                ? 'bg-[#ffd08a] shadow-[0_0_12px_4px_rgb(255_160_60/0.85)]'
                : 'bg-[#fff1c9] shadow-[0_0_12px_4px_rgb(255_214_140/0.85)]',
              lightAnim(state)
            )}
            style={delay}
          />
        )}
      </span>
      {/* the beam over the painting, with dust drifting through it */}
      {lit && (
        <span
          aria-hidden="true"
          className={cn(
            'gl-beam pointer-events-none absolute -inset-x-[6%] -top-3 bottom-0 z-10 overflow-hidden [clip-path:polygon(20%_0,80%_0,100%_100%,0_100%)]',
            state === 'warn'
              ? 'bg-[linear-gradient(to_bottom,rgb(255_170_70/0.5),rgb(255_170_70/0.06)_80%,transparent)]'
              : 'bg-[linear-gradient(to_bottom,rgb(255_228_170/0.5),rgb(255_228_170/0.05)_80%,transparent)]',
            lightAnim(state)
          )}
          style={delay}
        >
          {MOTES.map(([left, top, duration, dx], i) => (
            <span
              key={i}
              className="absolute size-[3px] rounded-full bg-[#fff3d0] opacity-0 blur-[0.5px] motion-safe:animate-[gl-mote_6s_linear_infinite]"
              style={{
                left: `${left}%`,
                top: `${top}%`,
                animationDuration: `${duration}s`,
                animationDelay: `${-(i * 1.3 + index)}s`,
                '--dx': `${dx}px`,
              }}
            />
          ))}
        </span>
      )}
    </>
  );
}

function Frame({ part }) {
  return (
    <div className={cn('gl-frame', part.state === 'down' && '[filter:brightness(0.45)_saturate(0.35)]')}>
      <span className="gl-rosette left-[1%] top-[1%]" />
      <span className="gl-rosette right-[1%] top-[1%]" />
      <span className="gl-rosette bottom-[1%] left-[1%]" />
      <span className="gl-rosette bottom-[1%] right-[1%]" />
      <div className={cn('relative w-full overflow-hidden', part.shape.split(' ')[1])}>
        <div className={cn('size-full', part.state === 'warn' && '[filter:sepia(0.3)_saturate(0.85)]')}>
          <Painting art={part.art} state={part.state} count={part.count} interval={part.interval} />
        </div>
        <span className="gl-weave" />
      </div>
    </div>
  );
}

/** Hung from the frame's corner while something needs a look. */
function InspectionTag() {
  return (
    <span
      aria-hidden="true"
      className="absolute -right-6 -top-1 z-30 flex origin-top flex-col items-center motion-safe:animate-[gl-swing_3.4s_ease-in-out_infinite]"
    >
      <span className="h-4 w-px bg-[#e9d9b0]" />
      <span className="rounded-[2px] bg-[linear-gradient(135deg,#f3dc95,#b8892f)] px-1.5 py-1 text-center text-2xs font-bold uppercase leading-tight tracking-[0.12em] text-[#4a3410] shadow-[0_3px_6px_rgb(0_0_0/0.45)]">
        Under
        <br />
        inspection
      </span>
    </span>
  );
}

/** A velvet rope between two brass posts, in front of a painting that is down. */
function VelvetRope() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 200 64"
      className="absolute -bottom-[9%] -left-[12%] z-30 w-[124%] drop-shadow-[0_6px_6px_rgb(0_0_0/0.5)]"
    >
      <defs>
        <linearGradient id="gl-post" x1="0" x2="1">
          <stop offset="0" stopColor="#6e4c18" />
          <stop offset="0.45" stopColor="#f3dc95" />
          <stop offset="1" stopColor="#7b5620" />
        </linearGradient>
      </defs>
      {[6, 188].map((x) => (
        <g key={x}>
          <rect x={x} y="14" width="6" height="46" rx="1" fill="url(#gl-post)" />
          <circle cx={x + 3} cy="12" r="5" fill="url(#gl-post)" />
          <rect x={x - 4} y="58" width="14" height="5" rx="1" fill="url(#gl-post)" />
        </g>
      ))}
      <path d="M12 20Q100 58 188 20" fill="none" stroke="#6d1020" strokeWidth="5.5" strokeLinecap="round" />
      <path d="M12 19Q100 56 188 19" fill="none" stroke="#c2414f" strokeOpacity="0.6" strokeWidth="1.2" />
      <line x1="100" y1="39" x2="100" y2="42" stroke="#c9a24d" strokeWidth="0.8" />
      <rect x="76" y="42" width="48" height="15" rx="2" fill="#f4ecdb" stroke="#6d1020" strokeWidth="1" />
      <text x="100" y="52.5" textAnchor="middle" fontSize="7" fontWeight="700" letterSpacing="1.4" fill="#6d1020">
        CLOSED
      </text>
    </svg>
  );
}

/** Where a painting will hang once the service is set up: a paler patch, the nail and its wire. */
function EmptySpace({ shape }) {
  return (
    <div className={cn('relative text-fg-subtle', shape)}>
      <svg
        aria-hidden="true"
        viewBox="0 0 100 20"
        className="absolute -top-6 left-0 h-6 w-full"
        preserveAspectRatio="none"
      >
        <path d="M6 20L50 4L94 20" fill="none" stroke="currentColor" strokeOpacity="0.4" strokeWidth="0.6" />
      </svg>
      <span
        aria-hidden="true"
        className="absolute -top-7 left-1/2 size-2 -translate-x-1/2 rounded-full bg-[#9a8a6a] shadow-[0_1px_2px_rgb(0_0_0/0.6)]"
      />
      <div className="flex size-full items-center justify-center rounded-[2px] border border-dashed border-fg-subtle/40 bg-[var(--gl-patch)] p-3 text-center shadow-[inset_0_0_24px_rgb(0_0_0/0.12)]">
        <span className="font-display text-base italic leading-snug">
          Space reserved
          <br />
          for this work
        </span>
      </div>
    </div>
  );
}

/** The museum label under each work, in plain words. */
function Label({ part }) {
  return (
    <div className="mx-auto mt-5 w-[90%] rounded-[2px] bg-[#f3ead8] px-3 py-2.5 text-left shadow-[0_10px_16px_-8px_rgb(0_0_0/0.6),inset_0_0_0_1px_rgb(0_0_0/0.06)]">
      <p className="text-2xs font-semibold uppercase tracking-[0.2em] text-gold-800">{part.name}</p>
      <h3 className="mt-0.5 font-display text-lg italic leading-tight text-[#1f1a14]">{part.title}</h3>
      <p className="mt-1 text-xs leading-snug text-[#574d40]">{part.line}</p>
      <p
        className="mt-2 flex items-center gap-1.5 text-2xs font-bold uppercase tracking-[0.14em]"
        style={{ color: STATE_INK[part.state] }}
      >
        <span
          className={cn('size-1.5 rounded-full bg-current', part.state === 'down' && 'motion-safe:animate-live-pulse')}
        />
        {STATE_WORDS[part.state]}
      </p>
    </div>
  );
}

function Work({ part, index }) {
  const { state } = part;
  const lit = state === 'ok' || state === 'warn';
  return (
    <li className="relative flex w-[76%] shrink-0 snap-center flex-col px-3 pt-8 sm:w-[44%] sm:px-4 md:w-[31%] lg:w-auto">
      {/* the hanging space: every work centred on the same line, so the labels line up */}
      <div className="relative flex aspect-[9/10] items-center justify-center">
        {state === 'off' ? (
          <EmptySpace shape={part.shape} />
        ) : (
          <div className={cn('relative isolate', part.shape.split(' ')[0])}>
            <PictureLight state={state} index={index} />
            <Frame part={part} />
            {state === 'warn' && <InspectionTag />}
            {state === 'down' && <VelvetRope />}
          </div>
        )}
      </div>
      <Label part={part} />
      {/* stands on the room's floor: a pool of light under a lit work */}
      <div aria-hidden="true" className="relative mt-auto h-28">
        {lit && (
          <span
            className={cn(
              'absolute inset-x-[8%] bottom-3 h-12 rounded-[50%] blur-lg',
              state === 'warn' ? 'bg-[rgb(255_170_70/0.28)]' : 'bg-[rgb(255_222_160/0.28)]'
            )}
          />
        )}
      </div>
    </li>
  );
}

const TONE_TEXT = { ok: 'text-fg', warn: 'text-warning', down: 'text-danger' };
const TONE_FILL = { ok: 'bg-accent/70', warn: 'bg-warning/70', down: 'bg-danger/70' };
const TONE_BORDER = { ok: 'border-accent', warn: 'border-warning', down: 'border-danger' };

export function GalleryLights({ health }) {
  const parts = describeSystem(health);
  const head = headline(parts);
  const load = Math.round(health.api.loadMs ?? 0);
  return (
    <section aria-label="System status">
      <div className="gl-room relative isolate overflow-hidden rounded-2xl border border-line shadow-frame">
        {/* the exhibition title, painted on the wall */}
        <header className="relative px-5 pt-9 text-center">
          <p className="text-2xs font-semibold uppercase tracking-[0.3em] text-accent">
            Now showing · System health
          </p>
          <h2 className={cn('mt-3 font-display text-3xl italic leading-tight sm:text-5xl', TONE_TEXT[head.tone])}>
            {head.title}
          </h2>
          <div aria-hidden="true" className="mx-auto mt-3 flex w-48 items-center gap-2">
            <span className={cn('h-px flex-1', TONE_FILL[head.tone])} />
            <span className={cn('size-1.5 rotate-45', TONE_FILL[head.tone])} />
            <span className={cn('size-2 rotate-45 border', TONE_BORDER[head.tone])} />
            <span className={cn('size-1.5 rotate-45', TONE_FILL[head.tone])} />
            <span className={cn('h-px flex-1', TONE_FILL[head.tone])} />
          </div>
          <p className="mx-auto mt-3 max-w-xl text-pretty text-sm text-fg-muted">{head.sub}</p>
          <p className="mt-3 inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent/5 px-3 py-1 text-xs text-fg-muted">
            <span className="size-1.5 rounded-full bg-accent" />
            <span>
              The server is{' '}
              <span className="font-medium text-fg">{load < 50 ? 'calm' : load < 150 ? 'busy' : 'struggling'}</span> ·{' '}
              {load} ms delay
            </span>
          </p>
          <p className="mt-4 text-xs text-fg-subtle lg:hidden">Swipe along the wall to see all five <span aria-hidden="true">→</span></p>
        </header>

        {/* the dado rail and the floorboards, running the length of the room */}
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-20">
          <div className="gl-dado h-8" />
          <div className="relative h-12 overflow-hidden">
            <div className="gl-floor absolute -inset-x-1/4 top-0 h-24 origin-top [transform:perspective(180px)_rotateX(38deg)]" />
            <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgb(0_0_0/0.35),transparent_70%)]" />
          </div>
        </div>

        <ul className="relative flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] lg:grid lg:grid-cols-5 lg:overflow-visible [&::-webkit-scrollbar]:hidden">
          {parts.map((part, i) => (
            <Work key={part.key} part={part} index={i} />
          ))}
        </ul>
      </div>

      {/* how to read the room */}
      <ul className="mt-3 flex flex-wrap justify-center gap-x-6 gap-y-2 text-xs text-fg-subtle">
        <li className="inline-flex items-center gap-2">
          <span className="size-2.5 rounded-full border border-gold-500 bg-[#fff1c9] shadow-[0_0_8px_2px_rgb(255_214_140/0.8)]" />
          Lit: working
        </li>
        <li className="inline-flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-[#ffb35c] shadow-[0_0_8px_2px_rgb(255_160_60/0.7)]" />
          Flickering amber: needs a look
        </li>
        <li className="inline-flex items-center gap-2">
          <span className="h-1 w-4 rounded-full bg-[#8d1a2c]" />
          Dark and roped off: down
        </li>
        <li className="inline-flex items-center gap-2">
          <span className="size-2.5 border border-dashed border-fg-subtle" />
          Empty space: not set up yet
        </li>
      </ul>
    </section>
  );
}
