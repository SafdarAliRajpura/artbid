import { useId, useState } from 'react';
import { cn } from '@/lib/cn';

const control =
  'w-full rounded-md border bg-surface-sunken px-3.5 text-sm text-fg placeholder:text-fg-subtle ' +
  'transition-[border-color,box-shadow] duration-200 ease-gallery ' +
  'focus:outline-none focus-visible:outline-none focus:ring-2 ' +
  'disabled:cursor-not-allowed disabled:opacity-50';

const okState = 'border-line-strong hover:border-fg-subtle focus:border-accent focus:ring-accent/25';
const errorState = 'border-danger/70 focus:border-danger focus:ring-danger/25';

function Field({ id, label, hint, error, required, children }) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={id} className="block text-sm font-medium text-fg">
          {label}
          {required && (
            <span className="ml-0.5 text-accent" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-fg-subtle">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function a11yProps(id, error, hint) {
  return {
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? `${id}-error` : hint ? `${id}-hint` : undefined,
  };
}

export function Input({ id, label, hint, error, required, className, ref, type, ...props }) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  // Password fields get a show/hide toggle: fewer typos, especially on phones
  const [revealed, setRevealed] = useState(false);
  const isPassword = type === 'password';

  const input = (
    <input
      ref={ref}
      id={fieldId}
      required={required}
      type={isPassword && revealed ? 'text' : type}
      {...a11yProps(fieldId, error, hint)}
      className={cn(control, 'h-11', isPassword && 'pr-20', error ? errorState : okState, className)}
      {...props}
    />
  );

  return (
    <Field id={fieldId} label={label} hint={hint} error={error} required={required}>
      {isPassword ? (
        <div className="relative">
          {input}
          <button
            type="button"
            onClick={() => setRevealed((value) => !value)}
            aria-pressed={revealed}
            aria-controls={fieldId}
            aria-label={revealed ? 'Hide password' : 'Show password'}
            className="absolute inset-y-1 right-1 rounded-md px-3 text-xs font-medium text-fg-muted transition-colors hover:bg-hover hover:text-fg"
          >
            {revealed ? 'Hide' : 'Show'}
          </button>
        </div>
      ) : (
        input
      )}
    </Field>
  );
}

export function Textarea({ id, label, hint, error, required, className, ref, ...props }) {
  const autoId = useId();
  const fieldId = id ?? autoId;

  return (
    <Field id={fieldId} label={label} hint={hint} error={error} required={required}>
      <textarea
        ref={ref}
        id={fieldId}
        required={required}
        {...a11yProps(fieldId, error, hint)}
        className={cn(control, 'min-h-28 resize-y py-3', error ? errorState : okState, className)}
        {...props}
      />
    </Field>
  );
}
