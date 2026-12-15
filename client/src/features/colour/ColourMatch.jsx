import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui';
import { cn } from '@/lib/cn';
import { MAX_COLOURS, SWATCHES, colourName, inkOn, normalHex, paletteFromPhoto } from './colour';

function Check({ colour }) {
  return (
    <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke={inkOn(colour)} strokeWidth="2.2" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="m5 10.5 3 3 7-7" />
    </svg>
  );
}

/** A round colour button that toggles one colour of the search. */
function Swatch({ hex, label, selected, onToggle, size = 'md' }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={label}
      title={label}
      onClick={onToggle}
      className={cn(
        'grid shrink-0 place-items-center rounded-full ring-1 ring-line-strong ring-inset transition-[transform,box-shadow] duration-150 hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        size === 'md' ? 'size-9 pointer-coarse:size-11' : 'size-8',
        selected && 'scale-110 shadow-[0_0_0_2px_var(--canvas),0_0_0_4px_var(--accent)]'
      )}
      style={{ backgroundColor: hex }}
    >
      {selected && <Check colour={hex} />}
    </button>
  );
}

/**
 * "Find by colour": pick up to three swatches (or any colour), or let a photo of your wall pick
 * them. The photo is read on this device and never uploaded; only its colours are used.
 */
export function ColourMatch({ colours, onChange, total, status }) {
  const [wall, setWall] = useState(null); // { url, palette } from the reader's photo
  const [wallError, setWallError] = useState('');
  const [reading, setReading] = useState(false);
  const photoInput = useRef(null);
  const customInput = useRef(null);
  const active = colours.length > 0;

  useEffect(() => () => wall && URL.revokeObjectURL(wall.url), [wall]);

  const has = (hex) => colours.includes(normalHex(hex));
  const toggle = (hex) => {
    const value = normalHex(hex);
    if (has(value)) onChange(colours.filter((c) => c !== value));
    else onChange([...colours, value].slice(-MAX_COLOURS)); // a fourth replaces the oldest
  };

  // The native picker fires "input" while dragging; search only once a colour is chosen
  useEffect(() => {
    const input = customInput.current;
    if (!input) return undefined;
    const choose = () => toggle(input.value);
    input.addEventListener('change', choose);
    return () => input.removeEventListener('change', choose);
  });

  async function readWall(file) {
    setWallError('');
    setReading(true);
    try {
      const palette = await paletteFromPhoto(file);
      if (!palette.length) throw new Error('empty');
      setWall({ url: URL.createObjectURL(file), palette });
      onChange(palette.slice(0, MAX_COLOURS).map((c) => c.hex));
    } catch {
      setWallError("That photo couldn't be read here. Try a JPG or PNG.");
    } finally {
      setReading(false);
    }
  }

  const custom = colours.filter((hex) => !SWATCHES.some((s) => s.hex === hex) && !wall?.palette.some((c) => c.hex === hex));

  return (
    <section aria-labelledby="colour-match-title" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="colour-match-title" className="eyebrow text-fg-subtle">
          Find by colour
        </h2>
        <div className="flex items-center gap-2">
          <input
            ref={photoInput}
            type="file"
            accept="image/*"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) readWall(file);
            }}
          />
          <Button variant="outline" size="sm" loading={reading} onClick={() => photoInput.current?.click()}>
            <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 6.5h3l1.5-2h5L14 6.5h3v9H3zM10 13.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" />
            </svg>
            Match my wall
          </Button>
          {active && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                onChange([]);
                setWall(null);
              }}
            >
              Clear colours
            </Button>
          )}
        </div>
      </div>

      <div role="group" aria-label="Colours" className="-mx-1 flex gap-2.5 overflow-x-auto px-1 py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {SWATCHES.map((swatch) => (
          <Swatch key={swatch.hex} hex={swatch.hex} label={swatch.name} selected={has(swatch.hex)} onToggle={() => toggle(swatch.hex)} />
        ))}
        {custom.map((hex) => (
          <Swatch key={hex} hex={hex} label={`Your colour (${colourName(hex)})`} selected onToggle={() => toggle(hex)} />
        ))}
        <label
          title="Any colour"
          className="relative grid size-9 shrink-0 cursor-pointer place-items-center rounded-full border border-dashed border-line-strong text-fg-muted transition-colors hover:border-accent hover:text-accent focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent pointer-coarse:size-11"
        >
          <span className="sr-only">Pick any colour</span>
          <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <path strokeLinecap="round" d="M10 4.5v11M4.5 10h11" />
          </svg>
          <input ref={customInput} type="color" defaultValue="#7a5c8f" className="absolute inset-0 size-full cursor-pointer opacity-0" />
        </label>
      </div>

      {wall && (
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-line bg-surface p-3">
          <img src={wall.url} alt="Your photo" className="size-16 rounded-lg object-cover" />
          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-sm text-fg">Colours from your photo</p>
            <div role="group" aria-label="Colours from your photo" className="flex flex-wrap gap-2">
              {wall.palette.map((c) => (
                <Swatch
                  key={c.hex}
                  size="sm"
                  hex={c.hex}
                  label={`${colourName(c.hex)}, ${Math.round(c.weight * 100)}% of your photo`}
                  selected={has(c.hex)}
                  onToggle={() => toggle(c.hex)}
                />
              ))}
            </div>
          </div>
          <p className="basis-full text-xs text-fg-subtle sm:basis-auto sm:max-w-56">
            Your photo stays on this device. Only its colours are used to search.
          </p>
        </div>
      )}
      {wallError && (
        <p role="alert" className="text-sm text-danger">
          {wallError}
        </p>
      )}

      {active && (
        <p className="text-sm text-fg-muted" aria-live="polite">
          {status === 'loading'
            ? 'Looking for those colours…'
            : status === 'success'
              ? colours.length === 1
                ? `${total} ${total === 1 ? 'work carries' : 'works carry'} ${colourName(colours[0])}`
                : `${total} ${total === 1 ? 'work picks' : 'works pick'} up ${colours.map(colourName).join(', ')}, closest first`
              : ' '}
        </p>
      )}
    </section>
  );
}

/** The line under a matched work: the tones in it that matched, as dots with names. */
export function ColourMatchNote({ match }) {
  if (!match?.hits?.length) return null;
  return (
    <span className="inline-flex items-center gap-2 text-fg-muted">
      {match.hits.map((hit) => (
        <span key={hit.wanted} className="inline-flex items-center gap-1">
          <span aria-hidden="true" className="size-2.5 rounded-full ring-1 ring-black/25" style={{ backgroundColor: hit.hex }} />
          {colourName(hit.hex)}
        </span>
      ))}
    </span>
  );
}
