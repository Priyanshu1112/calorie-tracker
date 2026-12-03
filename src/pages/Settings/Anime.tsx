import { useId } from 'react';
import { Link } from 'react-router-dom';
import { Avatar, avatarFromSettings } from '../../anime/avatar/Avatar';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { useAnimeSettings, useSaveAnimeProfile } from '../../hooks/useAnime';
import type { AnimeSettings } from '../../hooks/useAnime';
import { useProfile } from '../../hooks/useProfile';
import { useSession } from '../../hooks/useSession';

const INTENSITIES = ['calm', 'normal', 'hype'] as const;
const THEMES = ['goal', 'sunset', 'ocean', 'forest', 'mono'] as const;
const AURAS = ['goal', 'blue', 'gold', 'red', 'violet', 'green'] as const;
const OUTFITS = ['tee', 'hoodie', 'gi', 'jacket', 'armor', 'cape'] as const;
const POSES = ['stand', 'flex', 'rest'] as const;

// Rank unlocks (T-45) are not built yet: only the starting choices are selectable.
const FREE_OUTFIT = 'tee';
const FREE_AURA = 'goal';
const LOCKED = 'Unlocks with rank';

// Select where some options can be disabled (the shared Select has no per-option disable).
function ChoiceSelect({
  label: text,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string; disabled?: boolean }[];
  onChange: (v: string) => void;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm text-text dark:text-text-dark">
        {text}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-[44px] rounded-card border border-muted/40 bg-surface px-3 text-base text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary dark:bg-surface-dark dark:text-text-dark"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

const label = (v: string) => v.charAt(0).toUpperCase() + v.slice(1);

export default function Anime() {
  const { session } = useSession();
  const userId = session?.user.id;
  const { data: profile } = useProfile(userId);
  const { settings, isPending } = useAnimeSettings(userId);
  const save = useSaveAnimeProfile(userId);
  const update = (patch: Partial<AnimeSettings>) => save.mutate(patch);
  const flagged = (profile?.safety_flags.length ?? 0) > 0;

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 pt-4">
      <h1 className="text-[28px] font-semibold">Anime mode</h1>
      <Card>
        <label className="flex min-h-[44px] items-center justify-between gap-3">
          <span>Anime mode</span>
          <input
            type="checkbox"
            role="switch"
            className="h-6 w-6 accent-primary"
            checked={settings.enabled}
            disabled={isPending}
            onChange={(e) => update({ enabled: e.target.checked })}
          />
        </label>
        <p className="mt-2 text-sm text-muted dark:text-muted-dark">
          Original art made for this app. Motion inspired by Sakuga VFX (MIT).
        </p>
        {flagged && (
          <p role="note" className="mt-3 text-sm">
            Anime mode will only change how buttons look and move. Body changes and ranks are off
            for your account.
          </p>
        )}
      </Card>

      {settings.enabled && (
        <>
          <Card>
            <div className="flex flex-col gap-3">
              <div role="group" aria-label="Intensity" className="flex flex-col gap-1">
                <span className="text-sm">Intensity</span>
                <div className="flex gap-2">
                  {INTENSITIES.map((v) => (
                    <Button
                      key={v}
                      variant={settings.intensity === v ? 'primary' : 'secondary'}
                      aria-pressed={settings.intensity === v}
                      className="flex-1"
                      onClick={() => update({ intensity: v })}
                    >
                      {label(v)}
                    </Button>
                  ))}
                </div>
              </div>
              <label className="flex min-h-[44px] items-center justify-between gap-3">
                <span>SFX words</span>
                <input
                  type="checkbox"
                  role="switch"
                  className="h-6 w-6 accent-primary"
                  checked={settings.sfx}
                  onChange={(e) => update({ sfx: e.target.checked })}
                />
              </label>
              <ChoiceSelect
                label="Theme"
                value={settings.theme}
                options={THEMES.map((v) => ({ value: v, label: label(v) }))}
                onChange={(v) => update({ theme: v })}
              />
              <ChoiceSelect
                label="Aura colour"
                value={settings.aura_color}
                options={AURAS.map((v) => ({
                  value: v,
                  label: v === FREE_AURA ? label(v) : `${label(v)} (${LOCKED})`,
                  disabled: v !== FREE_AURA,
                }))}
                onChange={(v) => update({ aura_color: v })}
              />
              <ChoiceSelect
                label="Pose"
                value={settings.pose}
                options={POSES.map((v) => ({ value: v, label: label(v) }))}
                onChange={(v) => update({ pose: v })}
              />
              <ChoiceSelect
                label="Outfit"
                value={settings.outfit}
                options={OUTFITS.map((v) => ({
                  value: v,
                  label: v === FREE_OUTFIT ? label(v) : `${label(v)} (${LOCKED})`,
                  disabled: v !== FREE_OUTFIT,
                }))}
                onChange={(v) => update({ outfit: v })}
              />
            </div>
          </Card>
          <Card>
            <h2 className="text-xl font-semibold">Your avatar</h2>
            <div className="mt-2 flex items-center gap-4">
              <div className="rounded-card bg-[#eef0ff] px-2 pt-2">
                <Avatar {...avatarFromSettings(settings, 'Your avatar', { size: 120 })} />
              </div>
              <Link to="/settings/anime/avatar" className="inline-flex min-h-[44px] items-center underline">
                Edit face
              </Link>
            </div>
          </Card>
        </>
      )}
      <p className="text-sm text-muted dark:text-muted-dark">Not medical advice.</p>
      <Link to="/settings" className="min-h-[44px] text-sm underline">
        Back to settings
      </Link>
    </main>
  );
}
