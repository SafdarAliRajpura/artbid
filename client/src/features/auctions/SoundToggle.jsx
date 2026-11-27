import { useEffect, useState } from 'react';
import { useCountdown } from '@/hooks/useCountdown';
import { playTick, setSoundEnabled, soundEnabled } from '@/lib/sound';
import { cn } from '@/lib/cn';

/** Speaker toggle for the auction room's (opt-in) sound design. */
export function SoundToggle({ onChange }) {
  const [on, setOn] = useState(soundEnabled);
  const toggle = () => {
    const next = !on;
    setSoundEnabled(next);
    setOn(next);
    onChange?.(next);
  };
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={on}
      aria-label={on ? 'Turn auction sounds off' : 'Turn auction sounds on'}
      title={on ? 'Sound on' : 'Sound off'}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs transition-colors hover:bg-hover',
        on ? 'text-accent' : 'text-fg-subtle hover:text-fg'
      )}
    >
      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <path strokeLinejoin="round" d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
        {on ? (
          <path strokeLinecap="round" d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
        ) : (
          <path strokeLinecap="round" d="M16 9.5l5 5M21 9.5l-5 5" />
        )}
      </svg>
      {on ? 'Sound on' : 'Sound off'}
    </button>
  );
}

/** Soft clock ticks during the final ten seconds (only if sound is on). Renders nothing. */
export function FinalTicks({ end }) {
  const c = useCountdown(end);
  useEffect(() => {
    if (c.critical) playTick();
  }, [c.critical, c.seconds]);
  return null;
}
