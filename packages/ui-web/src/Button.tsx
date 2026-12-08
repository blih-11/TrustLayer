import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from 'react';
import { cn } from './cn';

type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'link';
type Size = 'md' | 'sm';

const styles: Record<Variant, string> = {
  primary: 'bg-brand-accent text-text-on-accent hover:bg-brand-accent-hover',
  secondary: 'bg-brand-accent-subtle text-brand-accent hover:brightness-95',
  outline:
    'border border-border-default bg-surface-primary text-text-primary hover:bg-background-secondary',
  ghost: 'bg-transparent text-brand-accent hover:bg-brand-accent-subtle',
  danger: 'bg-status-danger text-white hover:brightness-110',
  link: 'bg-transparent px-0! min-h-0! text-brand-accent hover:underline',
};
const sizes: Record<Size, string> = { md: 'min-h-10 px-4 text-sm', sm: 'min-h-8 px-3 text-xs' };

export const buttonClass = (variant: Variant = 'primary', size: Size = 'md', className?: string) =>
  cn(
    'inline-flex items-center justify-center gap-2 rounded-lg font-semibold whitespace-nowrap transition',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:cursor-not-allowed disabled:opacity-50',
    styles[variant],
    sizes[size],
    className,
  );

export function Button({
  variant = 'primary',
  size = 'md',
  loading,
  className,
  children,
  disabled,
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}) {
  return (
    <button
      {...rest}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClass(variant, size, className)}
    >
      {loading && (
        <span
          className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden
        />
      )}
      {children}
    </button>
  );
}

/** A link that looks like a button. */
export function ButtonLink({
  variant = 'primary',
  size = 'md',
  className,
  ...rest
}: AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: Variant; size?: Size }) {
  return <a {...rest} className={buttonClass(variant, size, className)} />;
}
