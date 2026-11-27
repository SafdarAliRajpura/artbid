/**
 * In-app loading state that matches the boot loader: a gold line tracing a small picture frame.
 * The label is visible (and announced), so a slow load always says what it's waiting for.
 */
export function PageLoader({ label = 'Loading' }) {
  return (
    <div role="status" className="grid min-h-[40vh] place-items-center">
      <div className="flex flex-col items-center gap-4">
        <svg viewBox="0 0 40 50" className="h-14 w-auto overflow-visible text-accent" aria-hidden="true">
          <rect x="1" y="1" width="38" height="48" fill="none" stroke="var(--line-strong)" strokeWidth="1" />
          <path
            className="frame-trace"
            d="M20 1H39V49H1V1Z"
            pathLength="1"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
        <p className="eyebrow text-fg-subtle">{label}</p>
      </div>
    </div>
  );
}
