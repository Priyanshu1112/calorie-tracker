import { Link } from 'react-router-dom';
import { Card } from '../../components/Card';
import { roleBadgeText } from '../../api/social';
import type { PostedDiet } from '../../api/postedDiets';
import { RoleBadge } from '../Social/RoleBadge';

export const DIET_TYPE_LABEL: Record<string, string> = {
  veg: 'Veg',
  egg: 'Egg',
  nonveg: 'Non-veg',
  jain: 'Jain',
};

export function mean(values: readonly number[]): number {
  return values.length === 0 ? 0 : values.reduce((s, v) => s + v, 0) / values.length;
}

/** One diet in a list: title, author with role badge, rating and the average day. */
export function DietCard({ diet, hideKcal }: { diet: PostedDiet; hideKcal: boolean }) {
  const avgKcal = Math.round(mean(diet.day_kcal));
  return (
    <Card className="flex flex-col gap-1">
      <Link
        to={`/diets/${diet.id}`}
        className="flex min-h-[44px] flex-col justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
      >
        <span className="break-words font-semibold underline">{diet.title}</span>
      </Link>
      <p className="flex flex-wrap items-center gap-2 text-sm text-muted dark:text-muted-dark">
        <span>{diet.author_name ?? 'Unknown'}</span>
        {roleBadgeText(diet.author_role ?? 'user', diet.author_role_verified ?? false) && (
          <RoleBadge
            role={diet.author_role ?? 'user'}
            verified={diet.author_role_verified ?? false}
          />
        )}
      </p>
      <p className="text-sm tabular-nums">
        {DIET_TYPE_LABEL[diet.diet_type] ?? diet.diet_type} ·{' '}
        {diet.avg_rating !== null
          ? `${diet.avg_rating.toFixed(1)} ★ (${diet.rating_count})`
          : 'Not rated yet'}
        {hideKcal ? '' : ` · ${avgKcal} kcal/day`}
      </p>
      {diet.is_mine && diet.hidden && (
        <p role="status" className="text-sm">
          Hidden pending review.
        </p>
      )}
    </Card>
  );
}
