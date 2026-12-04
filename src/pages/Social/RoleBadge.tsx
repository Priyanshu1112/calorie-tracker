import { roleBadgeText } from '../../api/social';

/** "{Role} · not verified" for any role other than user; nothing for user. */
export function RoleBadge({ role, verified = false }: { role: string; verified?: boolean }) {
  const text = roleBadgeText(role, verified);
  if (!text) return null;
  return (
    <span className="inline-flex min-h-[24px] items-center rounded-full border border-muted/40 px-2 text-xs text-text dark:text-text-dark">
      {text}
    </span>
  );
}
