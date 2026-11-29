import { useState } from 'react';
import { readTheme } from '@/lib/theme';
import { switchTheme } from '@/lib/themeSwitch';
import { cn } from '@/lib/cn';

/** Switches between the Night gallery (default) and the Day gallery, like a gallery light switch. */
export function ThemeToggle({ className }) {
  const [theme, setTheme] = useState(readTheme);
  const day = theme === 'day';

  return (
    <button
      type="button"
      onClick={(event) => {
        const box = event.currentTarget.getBoundingClientRect();
        switchTheme(day ? 'night' : 'day', { x: box.left + box.width / 2, y: box.top + box.height / 2 }, setTheme);
      }}
      aria-label={day ? 'Switch to the night gallery' : 'Switch to the day gallery'}
      title={day ? 'Night gallery' : 'Day gallery'}
      className={cn(
        'inline-flex size-10 items-center justify-center rounded-full text-fg-muted transition-colors hover:bg-hover hover:text-fg',
        className
      )}
    >
      <svg
        key={theme}
        viewBox="0 0 24 24"
        className="size-5 motion-safe:animate-[icon-turn_600ms_cubic-bezier(0.2,1.4,0.4,1)_both]"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        aria-hidden="true"
      >
        {day ? (
          // moon: go back to night
          <path strokeLinecap="round" strokeLinejoin="round" d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
        ) : (
          // sun: switch to day
          <>
            <circle cx="12" cy="12" r="4" />
            <path
              strokeLinecap="round"
              d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"
            />
          </>
        )}
      </svg>
    </button>
  );
}
