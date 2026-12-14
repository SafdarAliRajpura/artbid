import { useEffect, useRef, useState } from 'react';
import { Button, Card } from '@/components/ui';
import { cn } from '@/lib/cn';
import { aiApi } from './api';
import { Sparkle } from './Sparkle';
import { scrollBehavior } from '@/lib/motion';

const STARTERS = ['What should I notice first?', "What's the story behind it?", 'Where would it look good at home?'];

/** Only what the page showed goes back as history: the last 6 turns. */
const historyOf = (turns) => turns.slice(-6).map(({ role, text }) => ({ role, text }));

/**
 * "Ask about this work": a short conversation with the AI guide about one artwork. Answers come
 * from the image, its details, its curator's note and its auction. Nothing is saved.
 */
export function AskAboutWork({ artworkId }) {
  const [turns, setTurns] = useState([]); // { role: 'collector' | 'guide', text, followUps? }
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef(null);
  // The artwork on screen now: a reply that arrives after the visitor moved on is dropped
  const currentArtwork = useRef(artworkId);

  useEffect(() => {
    currentArtwork.current = artworkId;
    setTurns([]);
    setText('');
    setError('');
    setBusy(false);
  }, [artworkId]);

  useEffect(() => {
    if (turns.length) endRef.current?.scrollIntoView?.({ block: 'nearest', behavior: scrollBehavior() });
  }, [turns.length, busy]);

  const ask = async (question) => {
    const q = question.trim();
    if (q.length < 2 || busy) return;
    setBusy(true);
    setError('');
    setText('');
    const before = turns;
    const askedAbout = artworkId;
    const stillHere = () => currentArtwork.current === askedAbout;
    setTurns([...before, { role: 'collector', text: q }]);
    try {
      const reply = await aiApi.ask(askedAbout, q, historyOf(before));
      if (stillHere()) setTurns((now) => [...now, { role: 'guide', text: reply.answer, followUps: reply.followUps }]);
    } catch (err) {
      if (!stillHere()) return;
      setTurns(before);
      setText(q);
      setError(err?.message || "The AI couldn't answer just now. Please try again.");
    } finally {
      if (stillHere()) setBusy(false);
    }
  };

  const last = turns.at(-1);
  const suggestions = !turns.length ? STARTERS : last?.role === 'guide' ? (last.followUps ?? []) : [];

  return (
    <Card as="section" size="sm" flat aria-label="Ask about this work" className="sm:p-5">
      <h2 className="eyebrow flex items-center gap-2 text-accent">
        <Sparkle className="size-3.5" /> Ask about this work
      </h2>
      {!turns.length && (
        <p className="mt-2 text-sm text-fg-muted">
          Curious about something? Ask the AI guide, which has looked closely at this piece.
        </p>
      )}

      {turns.length > 0 && (
        <ol className="mt-4 space-y-3" aria-live="polite">
          {turns.map((turn, i) => (
            <li key={i} className={cn('flex', turn.role === 'collector' ? 'justify-end' : 'justify-start')}>
              <p
                className={cn(
                  'max-w-[88%] whitespace-pre-line rounded-2xl px-4 py-2.5 text-sm leading-relaxed',
                  turn.role === 'collector'
                    ? 'rounded-br-md bg-accent-soft text-fg'
                    : 'rounded-bl-md border border-line bg-surface-sunken text-fg-muted'
                )}
              >
                <span className="sr-only">{turn.role === 'collector' ? 'You asked: ' : 'The guide: '}</span>
                {turn.text}
              </p>
            </li>
          ))}
          {busy && (
            <li className="flex justify-start" aria-label="The guide is thinking">
              <p className="flex gap-1 rounded-2xl rounded-bl-md border border-line bg-surface-sunken px-4 py-3.5">
                {[0, 150, 300].map((delay) => (
                  <span
                    key={delay}
                    className="size-1.5 animate-pulse rounded-full bg-accent motion-reduce:animate-none"
                    style={{ animationDelay: `${delay}ms` }}
                  />
                ))}
              </p>
            </li>
          )}
          <li ref={endRef} aria-hidden="true" />
        </ol>
      )}

      {suggestions.length > 0 && !busy && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => ask(s)}
              className="rounded-full border border-line px-3 py-1 text-left text-xs text-fg-muted transition-colors hover:border-accent/50 hover:text-accent"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      <form
        className="mt-4 flex items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          ask(text);
        }}
      >
        <label htmlFor={`ask-${artworkId}`} className="sr-only">
          Your question about this work
        </label>
        <input
          id={`ask-${artworkId}`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={300}
          placeholder={turns.length ? 'Ask another question…' : 'Ask anything about this piece…'}
          autoComplete="off"
          className="h-10 min-w-0 flex-1 rounded-lg border border-line-strong bg-surface-sunken px-3 text-sm text-fg placeholder:text-fg-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
        />
        <Button type="submit" size="sm" loading={busy} disabled={text.trim().length < 2}>
          Ask
        </Button>
      </form>
      {error && (
        <p role="alert" className="mt-2 text-xs text-danger">
          {error}
        </p>
      )}
      <p className="mt-3 text-2xs text-fg-subtle">
        AI answers can be wrong. It can't value or authenticate a work; ask the artist through their page.
      </p>
    </Card>
  );
}
