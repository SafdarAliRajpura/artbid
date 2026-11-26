const ART_BACKGROUND = [
  'radial-gradient(120% 80% at 20% 10%, #85672c 0%, transparent 55%)',
  'radial-gradient(90% 70% at 85% 35%, #b87333 0%, transparent 50%)',
  'radial-gradient(100% 90% at 50% 100%, #3b3b45 0%, transparent 60%)',
  'linear-gradient(160deg, #16161b, #0b0b0d)',
].join(', ');

export function AuthShell({ eyebrow, title, description, children, footer }) {
  return (
    <div className="grid items-stretch gap-10 lg:grid-cols-[1fr_1.05fr] lg:gap-16">
      <div className="mx-auto w-full max-w-md py-2 motion-safe:animate-fade-up lg:py-8">
        <p className="eyebrow text-accent">{eyebrow}</p>
        <h1 className="mt-4 text-display-md">{title}</h1>
        {description && <p className="mt-3 text-fg-muted">{description}</p>}
        <div className="mt-8">{children}</div>
        {footer && <div className="mt-8 border-t border-line pt-6 text-sm text-fg-muted">{footer}</div>}
      </div>

      <aside
        aria-hidden="true"
        className="relative hidden min-h-[36rem] overflow-hidden rounded-frame shadow-frame lg:block"
      >
        <div className="absolute inset-0" style={{ background: ART_BACKGROUND }} />
        <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-canvas/95 via-canvas/40 to-transparent p-10">
          <p className="font-display text-4xl italic leading-tight">Every piece here is one of one.</p>
          <p className="eyebrow mt-3 text-fg-subtle">ArtBid · Live digital art auctions</p>
        </div>
      </aside>
    </div>
  );
}
