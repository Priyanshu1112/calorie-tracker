import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Avatar, BEARDS, FACE_SHAPES, HAIR_LENGTHS, avatarFromSettings } from '../../anime/avatar/Avatar';
import { HAIR_COLORS, HAIR_HEX, HAIR_LABEL, SKIN_HEX } from '../../anime/avatar/palette';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { useToast } from '../../components/Toast';
import { useAnimeSettings, useSaveAnimeProfile } from '../../hooks/useAnime';
import type { AnimeSettings } from '../../hooks/useAnime';
import { useSession } from '../../hooks/useSession';

type FaceDraft = Pick<
  AnimeSettings,
  'skin_tone' | 'hair_color' | 'hair_length' | 'face_shape' | 'beard' | 'glasses'
>;

const label = (v: string) => v.charAt(0).toUpperCase() + v.slice(1);

// Round colour swatches as a radio group; every swatch is 44x44 px.
function Swatches({
  name,
  items,
  value,
  onPick,
}: {
  name: string;
  items: { key: string; label: string; hex: string }[];
  value: string;
  onPick: (key: string) => void;
}) {
  return (
    <div role="radiogroup" aria-label={name} className="flex flex-wrap gap-2">
      {items.map((it) => {
        const on = it.key === value;
        return (
          <button
            key={it.key}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={it.label}
            title={it.label}
            onClick={() => onPick(it.key)}
            className="h-11 w-11 rounded-full border-2 border-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            style={{
              backgroundColor: it.hex,
              borderColor: on ? '#22C55E' : undefined,
              boxShadow: on ? '0 0 0 3px #22C55E' : undefined,
            }}
          />
        );
      })}
    </div>
  );
}

function Choice<T extends string>({
  name,
  options,
  value,
  onPick,
}: {
  name: string;
  options: readonly T[];
  value: string;
  onPick: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={name} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <Button
          key={o}
          variant={value === o ? 'primary' : 'secondary'}
          aria-pressed={value === o}
          onClick={() => onPick(o)}
        >
          {label(o)}
        </Button>
      ))}
    </div>
  );
}

function Field({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <h2 className="text-base font-semibold">{title}</h2>
      {children}
    </div>
  );
}

function Editor({ initial, userId }: { initial: AnimeSettings; userId: string | undefined }) {
  const toast = useToast();
  const save = useSaveAnimeProfile(userId);
  const [draft, setDraft] = useState<FaceDraft>({
    skin_tone: initial.skin_tone,
    hair_color: initial.hair_color,
    hair_length: initial.hair_length,
    face_shape: initial.face_shape,
    beard: initial.beard,
    glasses: initial.glasses,
  });
  const set = (patch: Partial<FaceDraft>) => setDraft((d) => ({ ...d, ...patch }));

  async function onSave() {
    try {
      await save.mutateAsync(draft);
      toast.show('Saved', 'success');
    } catch {
      // useSaveAnimeProfile already shows the error toast.
    }
  }

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 pb-8 pt-4">
      <h1 className="text-[28px] font-semibold">Edit face</h1>
      <p className="text-sm text-muted dark:text-muted-dark">
        Pick what looks like you. Everything is optional and you can change it any time.
      </p>
      {/* A "Use a selfie instead" button is added here by T-44. */}
      <div className="flex justify-center rounded-card bg-[#eef0ff] px-4 pt-3">
        <Avatar {...avatarFromSettings({ ...initial, ...draft }, 'Your avatar preview', { size: 200 })} />
      </div>
      <Card>
        <div className="flex flex-col gap-5">
          <Field title="Skin tone">
            <Swatches
              name="Skin tone"
              items={SKIN_HEX.map((hex, i) => ({ key: String(i + 1), label: `Skin tone ${i + 1}`, hex }))}
              value={String(draft.skin_tone)}
              onPick={(k) => set({ skin_tone: Number(k) })}
            />
          </Field>
          <Field title="Hair colour">
            <Swatches
              name="Hair colour"
              items={HAIR_COLORS.map((c) => ({ key: c, label: HAIR_LABEL[c], hex: HAIR_HEX[c] }))}
              value={draft.hair_color}
              onPick={(k) => set({ hair_color: k })}
            />
          </Field>
          <Field title="Hair length">
            <Choice name="Hair length" options={HAIR_LENGTHS} value={draft.hair_length} onPick={(v) => set({ hair_length: v })} />
          </Field>
          <Field title="Face shape">
            <Choice name="Face shape" options={FACE_SHAPES} value={draft.face_shape} onPick={(v) => set({ face_shape: v })} />
          </Field>
          <Field title="Beard">
            <Choice name="Beard" options={BEARDS} value={draft.beard} onPick={(v) => set({ beard: v })} />
          </Field>
          <label className="flex min-h-[44px] items-center justify-between gap-3">
            <span>Glasses</span>
            <input
              type="checkbox"
              role="switch"
              className="h-6 w-6 accent-primary"
              checked={draft.glasses}
              onChange={(e) => set({ glasses: e.target.checked })}
            />
          </label>
        </div>
      </Card>
      <Button needsInternet loading={save.isPending} onClick={() => void onSave()}>
        Save
      </Button>
      <p className="text-sm text-muted dark:text-muted-dark">
        Only for looks. It is not a body measurement. Not medical advice.
      </p>
      <Link to="/settings/anime" className="min-h-[44px] text-sm underline">
        Back to Anime mode
      </Link>
    </main>
  );
}

export default function AvatarEditor() {
  const { session } = useSession();
  const userId = session?.user.id;
  const { settings, isPending } = useAnimeSettings(userId);
  if (isPending) return <p className="p-4 text-text dark:text-text-dark">Loading…</p>;
  return <Editor initial={settings} userId={userId} />;
}
