import { Link } from 'react-router';
import { Skeleton } from '@/components/ui';
import { useAsync } from '@/hooks/useAsync';
import { paths } from '@/routes/paths';
import { aiApi } from './api';
import { Sparkle } from './Sparkle';

const ask = (words) => `${paths.gallery}?ask=${encodeURIComponent(words)}`;

/**
 * "Curator's note": a short AI reading of the work (what to look at), its mood and its palette.
 * Each colour and the mood lead to Ask the gallery for more like it. Written once per artwork;
 * the first visitor may wait a few seconds. Shows nothing if the AI is off or fails.
 */
export function CuratorNote({ artworkId, translated }) {
  const note = useAsync((signal) => aiApi.curatorNote(artworkId, signal), [artworkId]);

  if (note.status === 'error') return null;
  if (note.status === 'loading') {
    return (
      <section aria-busy="true" aria-label="The curator's note is being written" className="space-y-2.5">
        <h2 className="eyebrow flex items-center gap-2 text-fg-subtle">
          <Sparkle className="size-3.5 animate-pulse text-accent motion-reduce:animate-none" /> Curator's note
        </h2>
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-11/12" />
        <Skeleton className="h-4 w-2/3" />
      </section>
    );
  }

  const { text, mood, palette = [], keywords = [] } = note.data;
  // in another language when the reader chose one; the links still search in English
  const inLang = translated?.note ? translated.lang : undefined;
  return (
    <section className="relative rounded-xl border border-accent/25 bg-accent-soft/30 p-5">
      <h2 className="eyebrow flex items-center gap-2 text-accent">
        <Sparkle className="size-3.5" /> Curator's note
      </h2>
      <p lang={inLang} className="mt-3 font-display text-lg leading-relaxed text-fg">
        {translated?.note || text}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
        {palette.length > 0 && (
          <div className="flex items-center gap-1.5" role="list" aria-label="Its palette">
            {palette.map((c) => (
              <Link
                key={c.hex}
                role="listitem"
                to={ask(`${c.name} works`)}
                title={`${c.name}: find more works in this colour`}
                className="size-6 rounded-full shadow-[0_0_0_1px_var(--line-strong),0_2px_6px_rgb(0_0_0/0.25)] transition-transform hover:scale-125 focus-visible:scale-125"
                style={{ background: c.hex }}
              >
                <span className="sr-only">{c.name}</span>
              </Link>
            ))}
          </div>
        )}
        {mood && (
          <Link
            to={ask(`${mood} ${keywords.slice(0, 3).join(' ')}`)}
            className="text-sm text-fg-muted transition-colors hover:text-accent"
          >
            Mood:{' '}
            <span lang={inLang} className="text-fg">
              {(inLang && translated.mood) || mood}
            </span>{' '}
            · more like this <span aria-hidden="true">→</span>
          </Link>
        )}
      </div>
      <p className="mt-4 text-[0.6875rem] text-fg-subtle">Written by ArtBid's AI curator from the image.</p>
    </section>
  );
}
