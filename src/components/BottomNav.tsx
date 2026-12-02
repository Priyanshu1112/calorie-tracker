import type { ReactNode } from 'react';

export interface BottomNavItem {
  key: string;
  label: string;
  icon: ReactNode;
}

export interface BottomNavProps {
  items: BottomNavItem[];
  activeKey: string;
  onSelect: (key: string) => void;
}

export function BottomNav({ items, activeKey, onSelect }: BottomNavProps) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-muted/30 bg-bg dark:bg-bg-dark"
    >
      <ul className="mx-auto flex max-w-xl">
        {items.map((item) => {
          const active = item.key === activeKey;
          return (
            <li key={item.key} className="min-w-0 flex-1">
              <button
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onSelect(item.key)}
                className={`flex min-h-[56px] w-full flex-col items-center justify-center gap-1 text-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${active ? 'font-semibold text-primary' : 'text-text dark:text-text-dark'}`}
              >
                <span aria-hidden="true" className="text-xl leading-none">
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
