import type { ReactNode } from 'react';

export interface EmptyStateProps {
  title: string;
  text: string;
  action?: ReactNode;
}

export function EmptyState({ title, text, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-8 text-center text-text dark:text-text-dark">
      <h3 className="text-xl">{title}</h3>
      <p className="text-sm text-muted dark:text-muted-dark">{text}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
