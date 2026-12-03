import type { ButtonHTMLAttributes } from 'react';
import { useOnline } from '../hooks/useOnline';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  loading?: boolean;
  // Save/add buttons: disabled with the label "Needs internet" while offline.
  needsInternet?: boolean;
}

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-[#0B0F14] font-semibold',
  secondary: 'bg-surface dark:bg-surface-dark text-text dark:text-text-dark border border-muted/40',
  ghost: 'bg-transparent text-text dark:text-text-dark',
};

export function Button({
  variant = 'primary',
  loading = false,
  needsInternet = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  const online = useOnline();
  const blocked = needsInternet && !online;
  return (
    <button
      type={type}
      disabled={disabled || loading || blocked}
      aria-busy={loading}
      className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-card px-4 text-base focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50 ${variants[variant]} ${className}`}
      {...rest}
    >
      {loading && (
        <span
          aria-hidden="true"
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      )}
      {blocked ? 'Needs internet' : children}
    </button>
  );
}
