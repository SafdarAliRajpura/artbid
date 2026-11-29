/**
 * The text and form inside the ivory panel of the sign-in / sign-up card: a small lead-in
 * ("Sign in to"), a large display headline, the form, and the switch link.
 * The artwork, backdrop, back link and logo live in features/auth/AuthLayout.jsx.
 */
export function AuthShell({ eyebrow, title, description, children, footer }) {
  return (
    <div className="motion-safe:animate-fade-up">
      <p className="text-base text-fg-muted">{eyebrow}</p>
      <h1 className="mt-1 font-display text-4xl font-semibold leading-[1.05] text-balance sm:text-[2.75rem]">{title}</h1>
      {description && <p className="mt-3 text-sm text-fg-muted">{description}</p>}
      <div className="mt-7">{children}</div>
      {footer && <div className="mt-6 text-sm text-fg-muted">{footer}</div>}
    </div>
  );
}
