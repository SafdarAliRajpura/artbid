import { useId } from 'react';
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

export function Input({ id, label, hint, error, required, className, ref, ...props }) {
  const autoId = useId();
  const fieldId = id ?? autoId;

  return (
    <Field id={fieldId} label={label} hint={hint} error={error} required={required}>
      <input
        ref={ref}
        id={fieldId}
        required={required}
        {...a11yProps(fieldId, error, hint)}
        className={cn(control, 'h-11', error ? errorState : okState, className)}
        {...props}
      />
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
