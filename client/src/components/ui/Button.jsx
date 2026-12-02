import { cn } from '@/lib/cn';
import { Spinner } from './Spinner';

const base =
  'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-md font-medium tracking-wide ' +
  'transition-[background-color,color,border-color,box-shadow,transform] duration-200 ease-gallery ' +
  'active:translate-y-px disabled:pointer-events-none disabled:opacity-50';

const variants = {
  primary: 'bg-accent text-accent-fg hover:bg-accent-hover hover:shadow-glow',
  secondary: 'border border-line-strong bg-surface-raised text-fg hover:border-accent/50 hover:text-accent',
  outline: 'border border-accent/60 text-accent hover:bg-accent-soft',
  ghost: 'text-fg-muted hover:bg-hover hover:text-fg',
  // quiet actions that still say what they do: destructive in red, restoring in green
  'ghost-danger': 'text-danger hover:bg-danger/10',
  'ghost-success': 'text-success hover:bg-success/10',
  danger: 'bg-danger-strong text-white hover:bg-danger-strong/90',
};

const sizes = {
  sm: 'h-8 px-3 text-xs pointer-coarse:h-10 pointer-coarse:px-4', // bigger touch target on phones
  md: 'h-10 px-5 text-sm',
  lg: 'h-12 px-7 text-base',
  icon: 'size-10',
};

export function Button({
  as: Comp = 'button',
  variant = 'primary',
  size = 'md',
  loading = false,
  fullWidth = false,
  disabled,
  className,
  children,
  ...props
}) {
  const isNativeButton = Comp === 'button';

  return (
    <Comp
      {...props}
      type={isNativeButton ? (props.type ?? 'button') : undefined}
      disabled={isNativeButton ? disabled || loading : undefined}
      aria-disabled={!isNativeButton && disabled ? true : undefined}
      aria-busy={loading || undefined}
      className={cn(base, variants[variant], sizes[size], fullWidth && 'w-full', className)}
    >
      {loading && <Spinner size="sm" label="Working" />}
      {children}
    </Comp>
  );
}
