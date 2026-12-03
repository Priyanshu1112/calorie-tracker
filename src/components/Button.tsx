import { useEffect, useRef } from 'react';
import type { ButtonHTMLAttributes, MouseEventHandler } from 'react';
import type { SakugaButtonElement } from '../vendor/sakuga-vfx/sakuga.d.ts';
import { useAnime } from '../anime/AnimeContext';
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

// Anime mode: the primary button becomes <sakuga-button> (same label, disabled, type and click).
function AnimePrimary({
  quiet,
  disabled,
  type,
  onClick,
  className,
  label,
  props,
  children,
}: {
  quiet: boolean;
  disabled: boolean;
  type: 'button' | 'submit' | 'reset';
  onClick: MouseEventHandler<HTMLElement> | undefined;
  className: string;
  label: string | undefined;
  props: Pick<ButtonProps, 'id' | 'title' | 'aria-describedby'>;
  children: ButtonProps['children'];
}) {
  const ref = useRef<SakugaButtonElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.disabled = disabled;
  }, [disabled]);
  return (
    <sakuga-button
      ref={ref}
      variant={quiet ? 'secondary' : 'primary'}
      type={type === 'submit' ? 'submit' : 'button'}
      onClick={onClick}
      aria-label={label}
      className={`min-h-[44px] min-w-[44px] ${className}`}
      {...props}
    >
      {children}
    </sakuga-button>
  );
}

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
  const anime = useAnime();
  // Toggle-style buttons (aria-pressed) keep their native button semantics.
  if (
    anime.on &&
    anime.ready &&
    variant === 'primary' &&
    !loading &&
    rest['aria-pressed'] === undefined
  ) {
    return (
      <AnimePrimary
        quiet={anime.intensity === 'calm'}
        disabled={Boolean(disabled) || blocked}
        type={type}
        onClick={rest.onClick}
        className={className}
        label={rest['aria-label']}
        props={{
          id: rest.id,
          title: rest.title,
          'aria-describedby': rest['aria-describedby'],
        }}
      >
        {blocked ? 'Needs internet' : children}
      </AnimePrimary>
    );
  }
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
