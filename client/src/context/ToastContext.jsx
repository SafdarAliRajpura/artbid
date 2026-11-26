import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { cn } from '@/lib/cn';

const ToastContext = createContext(null);
let nextId = 1;

const BAR = {
  info: 'bg-info',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  accent: 'bg-accent',
};

function ToastItem({ toast, onDismiss }) {
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || !toast.duration) return undefined;
    const timer = setTimeout(() => onDismiss(toast.id), toast.duration);
    return () => clearTimeout(timer);
  }, [paused, toast, onDismiss]);

  return (
    // No role here: the toast container is already an aria-live region (a role="status"
    // inside it made screen readers announce each toast twice).
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="pointer-events-auto relative overflow-hidden rounded-xl border border-line bg-surface-raised p-4 pl-5 shadow-frame motion-safe:animate-fade-up"
    >
      <span aria-hidden="true" className={cn('absolute inset-y-0 left-0 w-1', BAR[toast.tone] ?? BAR.info)} />
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-fg">{toast.title}</p>
          {toast.message && <p className="mt-0.5 text-sm text-fg-muted">{toast.message}</p>}
          {toast.link && (
            <Link
              to={toast.link}
              onClick={() => onDismiss(toast.id)}
              className="mt-2 inline-block text-xs text-accent underline-offset-4 hover:underline"
            >
              {toast.linkLabel ?? 'View'}
            </Link>
          )}
        </div>
        <button
          type="button"
          aria-label="Dismiss notification"
          onClick={() => onDismiss(toast.id)}
          className="-mr-2.5 -mt-2.5 grid size-10 place-items-center rounded-full text-fg-subtle transition-colors hover:bg-white/5 hover:text-fg"
        >
          <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            <path strokeLinecap="round" d="M5 5l10 10M15 5L5 15" />
          </svg>
        </button>
      </div>
    </div>
  );
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => setToasts((current) => current.filter((t) => t.id !== id)), []);

  const show = useCallback((toast) => {
    const id = nextId++;
    // keep at most 4 on screen
    // Toasts with an action stay longer so there's time to reach the link (they also pause on hover/focus)
    const duration = toast.link ? 10_000 : 6000;
    setToasts((current) => [...current.slice(-3), { id, tone: 'info', duration, ...toast }]);
    return id;
  }, []);

  const value = useMemo(() => ({ show, dismiss }), [show, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-4 right-4 z-[70] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-3"
      >
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside <ToastProvider>');
  return context;
}
