import { useEffect, useId, useRef } from 'react';
import { cn } from '@/lib/cn';
import { Button } from './Button';
import { Alert } from './Alert';

/** Native <dialog> modal: focus trap, Esc and backdrop click handled by the browser + us. */
export function Dialog({ open, onClose, title, description, children, footer, className }) {
  const ref = useRef(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        event.preventDefault();
        // React passes cancel up through parent components, so without this, Esc in a dialog
        // opened from the admin side panel would close the panel too.
        event.stopPropagation();
        onClose?.();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
      className={cn(
        'm-auto max-h-[calc(100dvh-2rem)] w-[min(32rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-line bg-surface-raised p-0 text-fg shadow-frame backdrop:bg-canvas/75 backdrop:backdrop-blur-sm open:motion-safe:animate-scale-in',
        className
      )}
    >
      <div className="p-6">
        <h2 id={titleId} className="text-display-sm">
          {title}
        </h2>
        {description && (
          <p id={descriptionId} className="mt-2 text-sm text-fg-muted">
            {description}
          </p>
        )}
        {children && <div className="mt-5">{children}</div>}
      </div>
      {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line px-6 py-4">{footer}</div>}
    </dialog>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  // name it when "Cancel" would read like the action itself (e.g. "Keep auction" beside "Cancel auction")
  dismissLabel = 'Cancel',
  tone = 'danger',
  loading = false,
  error,
}) {
  return (
    <Dialog
      open={open}
      onClose={loading ? undefined : onClose}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={loading}>
            {dismissLabel}
          </Button>
          <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {error && <Alert>{error}</Alert>}
    </Dialog>
  );
}
