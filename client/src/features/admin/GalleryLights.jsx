import { formatRelative } from '@/lib/format';
import { cn } from '@/lib/cn';
import { CountUp } from './components';
import { Icon } from './icons';

/**
 * The Health page as a gallery wall: each part of the system is a framed plaque under its own
 * spotlight. Light on = working, a flickering amber light = needs attention, light off with a red
 * tag = down, a dim plaque = not set up. Everything is said in plain words.
 */

const STATE_WORDS = {
  ok: 'Working',
  warn: 'Check this',
  down: 'Down',
  off: 'Not set up',
};

/** Each part of the system: its state and a plain-words line, from the health report. */
export function describeSystem(h) {
  const scheduler = h.scheduler.healthy ? 'ok' : h.scheduler.running ? 'warn' : 'down';
  const email = !h.email.configured ? 'off' : h.email.failuresLastWeek ? 'warn' : 'ok';
  const payments = !h.payments.configured ? 'off' : h.payments.webhookConfigured ? 'ok' : 'warn';
  return [
    {
      key: 'database',
      name: 'Database',
      icon: 'database',
      state: h.database.ok ? 'ok' : 'down',
      line: h.database.ok ? `Answers in ${h.database.pingMs} ms` : "The site can't read or save anything",
    },
    {
      key: 'sockets',
      name: 'Live updates',
      icon: 'live',
      state: 'ok',
      count: h.sockets.connections,
      line: `${h.sockets.connections === 1 ? 'person' : 'people'} connected right now`,
    },
    {
      key: 'scheduler',
      name: 'Auction clock',
      icon: 'clock',
      state: scheduler,
      line:
        scheduler === 'ok'
          ? `Opens and closes auctions on time · checked ${h.scheduler.lastTickAt ? formatRelative(h.scheduler.lastTickAt) : 'just now'}`
          : scheduler === 'warn'
            ? 'Starting up: auctions may open a little late'
            : "Stopped: auctions won't open or close on time",
    },
    {
      key: 'email',
      name: 'Email',
      icon: 'mail',
      state: email,
      line:
        email === 'ok'
          ? 'Sending receipts, alerts and replies'
          : email === 'warn'
            ? `${h.email.failuresLastWeek} email${h.email.failuresLastWeek === 1 ? '' : 's'} failed to send this week`
            : 'Emails are only written to the server log',
    },
    {
      key: 'payments',
      name: 'Payments',
      icon: 'coin',
      state: payments,
      line:
        payments === 'ok'
          ? `Razorpay connected (${h.payments.mode} mode)`
          : payments === 'warn'
            ? 'Razorpay works, but its confirmations (webhook) are not set up'
            : 'Razorpay keys are not set up, so winners cannot pay',
    },
  ];
}

function headline(parts) {
  const down = parts.filter((p) => p.state === 'down');
  const warn = parts.filter((p) => p.state === 'warn');
  if (down.length)
    return {
      tone: 'down',
      title: `${down.map((p) => p.name).join(' and ')} ${down.length === 1 ? 'is' : 'are'} down`,
      sub: warn.length
        ? `Look at this first. Also worth a look: ${warn.map((p) => p.name).join(', ')}.`
        : 'Visitors will notice: look at this first.',
    };
  if (warn.length)
    return {
      tone: 'warn',
      title: `${warn.length} thing${warn.length === 1 ? ' needs' : 's need'} attention`,
      sub: `${warn.map((p) => p.name).join(', ')}. The site still works.`,
    };
  return {
    tone: 'ok',
    title: 'Everything is running smoothly',
    sub: 'All the lights are on.',
  };
}

function Plaque({ part, index }) {
  const { state } = part;
  return (
    <li
      className="group relative flex flex-col items-center last:col-span-2 last:w-[calc(50%-0.375rem)] last:justify-self-center md:last:col-span-1 md:last:w-full"
      style={{ '--i': index }}
    >
      {/* the light fitting on the rail, and its beam */}
      <span
        aria-hidden="true"
        className={cn(
          'relative z-10 h-2.5 w-8 rounded-b-md',
          state === 'down' || state === 'off'
            ? 'bg-line-strong'
            : 'bg-[#c9a24d] shadow-[0_2px_10px_rgb(255_220_150/0.8)]'
        )}
      />
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute left-1/2 top-2 h-56 w-[150%] -translate-x-1/2 [clip-path:polygon(44%_0,56%_0,100%_100%,0_100%)]',
          'bg-[linear-gradient(to_bottom,rgb(255_228_170/0.55),rgb(255_228_170/0.06)_85%,transparent)]',
          state === 'warn' &&
            'bg-[linear-gradient(to_bottom,rgb(255_170_60/0.55),rgb(255_170_60/0.05)_85%,transparent)] motion-safe:animate-[light-flicker_3.2s_steps(1)_infinite]',
          state === 'ok' && 'motion-safe:animate-[light-breathe_5s_ease-in-out_infinite]',
          (state === 'down' || state === 'off') && 'opacity-0'
        )}
        style={{ animationDelay: `calc(var(--i) * 0.4s)` }}
      />
      {/* the plaque in its gold frame */}
      <div
        className={cn(
          'relative z-0 mt-8 flex w-full flex-1 rounded-[4px] p-[5px] shadow-[0_18px_40px_rgb(0_0_0/0.35)] transition-transform duration-500 motion-safe:group-hover:-rotate-1',
          state === 'ok' || state === 'warn'
            ? 'bg-[linear-gradient(135deg,#f1da98,#c9a24d_30%,#8a6a2c_55%,#e6c97f_78%,#7a5a22)]'
            : 'bg-[linear-gradient(135deg,#7a6f5c,#4a4438_45%,#6b6250_75%,#3d382f)]',
          state === 'off' && 'opacity-70'
        )}
      >
        <div
          className={cn(
            'relative flex w-full min-h-[13rem] flex-col items-center gap-2 rounded-[2px] px-2.5 py-5 sm:px-4 text-center',
            state === 'down'
              ? 'bg-[color-mix(in_oklab,var(--surface-sunken)_80%,var(--danger))]'
              : 'bg-[color-mix(in_oklab,var(--surface)_88%,var(--accent))]'
          )}
        >
          {/* the pool of light on the plaque */}
          {(state === 'ok' || state === 'warn') && (
            <span
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute inset-0',
                state === 'ok'
                  ? 'bg-[radial-gradient(ellipse_at_50%_0%,rgb(255_228_170/0.22),transparent_70%)]'
                  : 'bg-[radial-gradient(ellipse_at_50%_0%,rgb(255_170_60/0.2),transparent_70%)]'
              )}
            />
          )}
          <span
            className={cn(
              'relative inline-flex size-12 items-center justify-center rounded-full',
              state === 'ok' && 'bg-success/15 text-success',
              state === 'warn' && 'bg-warning/15 text-warning',
              state === 'down' && 'bg-danger/15 text-danger',
              state === 'off' && 'bg-hover text-fg-subtle'
            )}
          >
            <Icon name={part.icon} className="size-6" />
          </span>
          <h3 className="relative font-display text-xl leading-tight text-fg sm:text-2xl">{part.name}</h3>
          {part.count != null && (
            <p className="relative font-display text-4xl leading-none text-accent">
              <CountUp value={part.count} />
            </p>
          )}
          <p className="relative text-sm leading-snug text-fg-muted">{part.line}</p>
          <span
            className={cn(
              'relative mt-auto inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[0.6875rem] font-semibold uppercase tracking-[0.14em]',
              state === 'ok' && 'bg-success/10 text-success',
              state === 'warn' && 'bg-warning/10 text-warning',
              state === 'down' && 'bg-danger text-white',
              state === 'off' && 'bg-hover text-fg-subtle'
            )}
          >
            <span
              className={cn('size-1.5 rounded-full bg-current', state === 'down' && 'motion-safe:animate-live-pulse')}
            />
            {STATE_WORDS[state]}
          </span>
        </div>
      </div>
    </li>
  );
}

export function GalleryLights({ health }) {
  const parts = describeSystem(health);
  const head = headline(parts);
  const load = Math.round(health.api.loadMs ?? 0);
  return (
    <section aria-label="System status">
      <div
        className={cn(
          'flex flex-wrap items-center gap-4 rounded-xl border px-5 py-4',
          head.tone === 'ok' && 'border-success/30 bg-success/5',
          head.tone === 'warn' && 'border-warning/40 bg-warning/5',
          head.tone === 'down' && 'border-danger/40 bg-danger/10'
        )}
      >
        <span
          className={cn(
            'inline-flex size-12 shrink-0 items-center justify-center rounded-full',
            head.tone === 'ok'
              ? 'bg-success/15 text-success'
              : head.tone === 'warn'
                ? 'bg-warning/15 text-warning'
                : 'bg-danger/15 text-danger'
          )}
        >
          <Icon name={head.tone === 'ok' ? 'check' : 'shield'} className="size-6" strokeWidth={2} />
        </span>
        <div className="min-w-[12rem] flex-1">
          <h2 className="font-display text-2xl leading-tight text-fg sm:text-3xl">{head.title}</h2>
          <p className="text-sm text-fg-muted">{head.sub}</p>
        </div>
        <p className="w-full text-sm text-fg-muted sm:w-auto">
          Server is <span className="text-fg">{load < 50 ? 'calm' : load < 150 ? 'busy' : 'struggling'}</span> ({load}{' '}
          ms delay)
        </p>
      </div>

      {/* the wall, with its picture rail */}
      <div className="relative mt-6 overflow-hidden rounded-xl border border-line bg-[linear-gradient(to_bottom,color-mix(in_oklab,var(--surface)_70%,var(--canvas)),var(--canvas))] px-4 pb-8 pt-3 sm:px-8">
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-3 h-px bg-[linear-gradient(90deg,transparent,rgb(201_162_77/0.6),transparent)]"
        />
        <ul className="grid grid-cols-2 gap-x-3 gap-y-4 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-5">
          {parts.map((part, i) => (
            <Plaque key={part.key} part={part} index={i} />
          ))}
        </ul>
        <p className="mt-6 text-center text-xs text-fg-subtle">
          A lit plaque is working · a flickering amber light needs attention · a dark plaque with a red tag is down · a
          dim plaque isn't set up yet
        </p>
      </div>
    </section>
  );
}
