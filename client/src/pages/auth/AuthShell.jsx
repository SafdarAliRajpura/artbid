/**
 * The form column of the sign-in / sign-up pages. The 3D membership card beside it lives in the
 * shared layout (features/auth/AuthLayout.jsx), so it stays on screen and flips between the pages.
 */
export function AuthShell({ eyebrow, title, description, children, footer }) {
  return (
    <div className="mx-auto w-full max-w-md py-2 motion-safe:animate-fade-up lg:py-10">
      <p className="eyebrow text-accent">{eyebrow}</p>
      <h1 className="mt-4 text-display-md">{title}</h1>
      {description && <p className="mt-3 text-fg-muted">{description}</p>}
      <div className="mt-8">{children}</div>
      {footer && <div className="mt-8 border-t border-line pt-6 text-sm text-fg-muted">{footer}</div>}
    </div>
  );
}
