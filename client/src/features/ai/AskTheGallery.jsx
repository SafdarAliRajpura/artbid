import { useEffect, useState } from 'react';
import { Button } from '@/components/ui';
import { cn } from '@/lib/cn';
import { planChips } from './askMath';
import { Sparkle } from './Sparkle';

const SUGGESTIONS = [
  'Calm blue seascapes',
  'Portraits under ₹25,000',
  'Lots closing in the next day',
  'Japanese woodblock prints',
  'Warm golden landscapes',
];

/**
 * "Ask the gallery": a sentence box above the gallery. While a question is open it shows what
 * the AI understood (a summary and chips) and a way back to the whole gallery.
 */
export function AskTheGallery({ ask, result, onAsk, onClear }) {
  const [text, setText] = useState(ask);
  useEffect(() => setText(ask), [ask]);

  const submit = (event) => {
    event.preventDefault();
    const q = text.trim();
    if (q.length >= 2) onAsk(q);
  };
  // the worked example doesn't fit a phone's box; the chips below show examples there
  const narrow = typeof window !== 'undefined' && window.matchMedia?.('(max-width: 639px)').matches;
  const thinking = Boolean(ask) && result.status === 'loading';
  const plan = result.data?.plan;
  // filters the AI guessed that matched nothing, so the search set them aside
  const used = new Set(planChips(plan).map((c) => c.key));
  const setAside = planChips(result.data?.asked).filter((c) => !used.has(c.key));

  return (
    <section aria-label="Ask the gallery" className="space-y-3">
      <form
        onSubmit={submit}
        role="search"
        className={cn(
          'relative flex items-center gap-2 rounded-2xl border bg-surface p-2 pl-4 shadow-card transition-[border-color,box-shadow] duration-300 focus-within:border-accent/60 focus-within:shadow-glow',
          ask ? 'border-accent/40' : 'border-line-strong'
        )}
      >
        <Sparkle className={cn('size-5 text-accent', thinking && 'animate-pulse motion-reduce:animate-none')} />
        <label htmlFor="ask-the-gallery" className="sr-only">
          Ask the gallery in your own words
        </label>
        <input
          id="ask-the-gallery"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={200}
          placeholder={narrow ? 'Ask the gallery…' : 'Ask the gallery: “a calm blue seascape under ₹30,000”'}
          className="h-11 min-w-0 flex-1 bg-transparent text-base text-fg placeholder:text-fg-subtle focus:outline-none"
          autoComplete="off"
          enterKeyHint="search"
        />
        <Button type="submit" loading={thinking} disabled={text.trim().length < 2}>
          Ask
        </Button>
      </form>

      {!ask && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs text-fg-subtle">Try</span>
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onAsk(s)}
              className="rounded-full border border-line px-3 py-1 text-xs text-fg-muted transition-colors hover:border-accent/50 hover:text-accent"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {ask && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2" aria-live="polite">
          {thinking ? (
            <p className="text-sm text-fg-muted">Reading your question and walking the rooms…</p>
          ) : result.status === 'error' ? (
            <p className="text-sm text-danger">{result.error?.message || "The gallery couldn't answer just now."}</p>
          ) : (
            <>
              <p className="font-display text-xl text-fg">
                {plan?.summary}
                <span className="ml-2 font-sans text-sm tabular-nums text-fg-subtle">
                  {result.data?.total} work{result.data?.total === 1 ? '' : 's'}
                </span>
              </p>
              <ul className="flex flex-wrap gap-1.5" aria-label="What the AI understood">
                {planChips(plan).map((chip) => (
                  <li
                    key={chip.key}
                    className="flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-1 text-xs text-accent"
                  >
                    {chip.hex && (
                      <span
                        aria-hidden="true"
                        className="size-3 rounded-full ring-1 ring-black/20"
                        style={{ background: chip.hex }}
                      />
                    )}
                    {chip.label}
                  </li>
                ))}
              </ul>
              {setAside.length > 0 && (
                <p className="order-last basis-full text-xs text-fg-subtle">
                  Nothing matched all of that, so this leaves out: {setAside.map((c) => c.label).join(' · ')}
                </p>
              )}
            </>
          )}
          <Button type="button" variant="ghost" size="sm" className="ml-auto" onClick={onClear}>
            Back to the whole gallery
          </Button>
        </div>
      )}
    </section>
  );
}
