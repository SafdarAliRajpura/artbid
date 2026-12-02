import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { cn } from '@/lib/cn';
import { loadSite } from './site';

const STORAGE_KEY = 'artbid_announcement_closed';

const TONES = {
  info: 'bg-[color-mix(in_oklab,var(--info)_16%,var(--surface))] text-fg',
  celebrate:
    'bg-[linear-gradient(90deg,color-mix(in_oklab,var(--accent)_22%,var(--surface)),color-mix(in_oklab,var(--copper)_18%,var(--surface)))] text-fg',
  warning: 'bg-[color-mix(in_oklab,var(--warning)_20%,var(--surface))] text-fg',
};
const ICONS = { info: 'ℹ', celebrate: '✦', warning: '!' };

function readClosed() {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/** The admin's site-wide announcement: a slim banner above the header, closable per announcement. */
export function SiteBanner() {
  const [announcement, setAnnouncement] = useState(null);
  const [closed, setClosed] = useState(readClosed);

  useEffect(() => {
    let active = true;
    loadSite().then((site) => active && setAnnouncement(site.announcement));
    return () => {
      active = false;
    };
  }, []);

  if (!announcement || closed === announcement.key) return null;
  const external = /^https?:\/\//.test(announcement.link);

  const close = () => {
    setClosed(announcement.key);
    try {
      window.localStorage.setItem(STORAGE_KEY, announcement.key);
    } catch {
      /* storage unavailable: closed for this page view */
    }
  };

  return (
    <div
      role="region"
      aria-label="Announcement"
      className={cn(
        'relative z-40 border-b border-line text-sm motion-safe:animate-fade-in',
        TONES[announcement.tone] ?? TONES.info
      )}
    >
      <div className="page-shell flex items-center gap-3 py-2">
        <span
          aria-hidden="true"
          className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-fg/10 text-xs text-accent"
        >
          {ICONS[announcement.tone] ?? ICONS.info}
        </span>
        <p className="min-w-0 flex-1">
          {announcement.text}
          {announcement.link && (
            <>
              {' '}
              {external ? (
                <a
                  href={announcement.link}
                  className="font-medium text-accent underline underline-offset-4"
                  target="_blank"
                  rel="noreferrer"
                >
                  {announcement.linkLabel || 'Learn more'}
                </a>
              ) : (
                <Link to={announcement.link} className="font-medium text-accent underline underline-offset-4">
                  {announcement.linkLabel || 'Learn more'}
                </Link>
              )}
            </>
          )}
        </p>
        <button
          type="button"
          onClick={close}
          className="inline-flex size-7 shrink-0 items-center justify-center rounded-full text-fg-muted hover:bg-hover hover:text-fg"
          aria-label="Close the announcement"
        >
          <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
    </div>
  );
}
