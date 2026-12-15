import { lazy, Suspense, useState } from 'react';
import { Button } from '@/components/ui';

const ShareSheet = lazy(() => import('./ShareSheet').then((m) => ({ default: m.ShareSheet })));

/** "Share" for an artwork or auction; opens the share sheet with its designed card. */
export function ShareButton({ type, id, title, text, heading, label = 'Share', variant = 'ghost', size = 'sm', className }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  return (
    <>
      <Button
        variant={variant}
        size={size}
        className={className}
        onClick={() => {
          setMounted(true);
          setOpen(true);
        }}
      >
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 15V4m0 0L8 8m4-4 4 4M6 12v6.5A1.5 1.5 0 0 0 7.5 20h9a1.5 1.5 0 0 0 1.5-1.5V12" />
        </svg>
        {label}
      </Button>
      {mounted && (
        <Suspense fallback={null}>
          <ShareSheet open={open} onClose={() => setOpen(false)} type={type} id={id} title={title} text={text} heading={heading ?? label} />
        </Suspense>
      )}
    </>
  );
}
