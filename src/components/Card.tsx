import type { HTMLAttributes } from 'react';

export function Card({ className = '', children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`rounded-card bg-surface p-4 text-text dark:bg-surface-dark dark:text-text-dark ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}
