/**
 * The text and form inside the gilded panel on the sign-in / sign-up pages. The living painting
 * behind it and the Sign in | Create account switch live in features/auth/AuthLayout.jsx.
 */
export function AuthShell({ eyebrow, title, description, children, footer }) {
  return (
    <div className="motion-safe:animate-fade-up">
      <p className="eyebrow text-accent">{eyebrow}</p>
      <h1 className="mt-3 font-display text-4xl font-semibold leading-tight">{title}</h1>
      {description && <p className="mt-2 text-sm text-fg-muted">{description}</p>}
      <div className="mt-6">{children}</div>
      {footer && <div className="mt-6 border-t border-line pt-5 text-sm text-fg-muted">{footer}</div>}
    </div>
  );
}
