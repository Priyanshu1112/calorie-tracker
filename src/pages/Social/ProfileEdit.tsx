import { useState } from 'react';
import { useDraft } from '../../hooks/useDraft';
import { useUrlDialog } from '../../hooks/useUrlDialog';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { Select } from '../../components/Select';
import { useToast } from '../../components/Toast';
import {
  ANONYMOUS_NOTE,
  BIO_MAX,
  isRole,
  PUBLIC_MODE_TEXT,
  ROLES,
  roleLabel,
  socialMessage,
} from '../../api/social';
import type { Role, SocialProfile } from '../../api/social';
import { useOwnSocialProfile, useSaveSocialProfile } from '../../hooks/useSocial';
import { useSession } from '../../hooks/useSession';
import { DISPLAY_NAME_MAX, DISPLAY_NAME_MIN, validDisplayName } from '../../lib/community';

/** Turning public mode on needs this checkbox ticked. */
export function PublicConsentSheet({
  open,
  onConfirm,
  onClose,
}: {
  open: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const [agreed, setAgreed] = useState(false);
  return (
    <BottomSheet open={open} onClose={onClose} title="Make my profile public">
      <div className="flex flex-col gap-3">
        <p>{PUBLIC_MODE_TEXT}</p>
        <label className="flex min-h-[44px] items-center gap-3">
          <input
            type="checkbox"
            className="h-5 w-5 accent-primary"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
          />
          <span>I agree to make my profile public</span>
        </label>
        <Button type="button" disabled={!agreed} onClick={onConfirm}>
          Make public
        </Button>
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </BottomSheet>
  );
}

function Form({ existing }: { existing: SocialProfile | null }) {
  const toast = useToast();
  const save = useSaveSocialProfile();
  // Unsaved edits are a session draft (display names never go in the URL); cleared on save.
  const initialRole: Role = existing && isRole(existing.role) ? existing.role : 'user';
  const [draft, setDraft, clearDraft] = useDraft('profile-edit', {
    name: existing?.display_name ?? '',
    role: initialRole,
    bio: existing?.bio ?? '',
    pub: existing?.mode === 'public',
  });
  const { name, bio, pub } = draft;
  const role: Role = isRole(draft.role) ? draft.role : initialRole;
  const setName = (v: string) => setDraft((d) => ({ ...d, name: v }));
  const setRole = (v: Role) => setDraft((d) => ({ ...d, role: v }));
  const setBio = (v: string) => setDraft((d) => ({ ...d, bio: v }));
  const setPub = (v: boolean) => setDraft((d) => ({ ...d, pub: v }));
  // The public-mode consent sheet is in the URL (?sheet=public); Back closes it.
  const url = useUrlDialog();
  const sheet = url.params.get('sheet') === 'public';
  const setSheet = (on: boolean) => (on ? url.open({ sheet: 'public' }) : url.close(['sheet']));
  const [error, setError] = useState<string | null>(null);
  const valid = validDisplayName(name) && bio.length <= BIO_MAX;

  function onToggle() {
    if (pub) setPub(false);
    else setSheet(true);
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        setError(null);
        save.mutate(
          { display_name: name, mode: pub ? 'public' : 'anonymous', role, bio: bio.trim() || null },
          {
            onSuccess: () => {
              clearDraft();
              toast.show('Profile saved', 'success');
            },
            onError: (err) => setError(socialMessage(err.message)),
          },
        );
      }}
    >
      <Input
        label="Display name"
        value={name}
        maxLength={DISPLAY_NAME_MAX}
        autoComplete="off"
        onChange={(e) => setName(e.target.value)}
        error={error ?? undefined}
      />
      <p className="-mt-2 text-sm text-muted dark:text-muted-dark">
        {DISPLAY_NAME_MIN} to {DISPLAY_NAME_MAX} characters. Do not use your real full name if you
        want to stay private.
      </p>
      <label className="flex min-h-[44px] items-center justify-between gap-3">
        <span>Public profile</span>
        <input
          type="checkbox"
          role="switch"
          className="h-6 w-6 accent-primary"
          checked={pub}
          onChange={onToggle}
        />
      </label>
      {!pub && <p className="text-sm text-muted dark:text-muted-dark">{ANONYMOUS_NOTE}</p>}
      <Select
        label="Role"
        value={role}
        onChange={(e) => setRole(e.target.value as Role)}
        options={ROLES.map((r) => ({ value: r, label: roleLabel(r) }))}
      />
      <p className="-mt-2 text-sm text-muted dark:text-muted-dark">
        Roles are self-declared. They show as &apos;not verified&apos;.
      </p>
      <div className="flex flex-col gap-1">
        <label htmlFor="bio" className="text-sm">
          Short bio ({bio.length}/{BIO_MAX})
        </label>
        <textarea
          id="bio"
          rows={3}
          maxLength={BIO_MAX}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          className="rounded-card border border-muted/40 bg-surface p-3 text-base text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary dark:bg-surface-dark dark:text-text-dark"
        />
      </div>
      <Button type="submit" needsInternet disabled={!valid} loading={save.isPending}>
        Save profile
      </Button>
      {sheet && (
        <PublicConsentSheet
          open
          onClose={() => setSheet(false)}
          onConfirm={() => {
            setPub(true);
            setSheet(false);
          }}
        />
      )}
    </form>
  );
}

/** Settings → Public profile. */
export default function ProfileEdit() {
  const { session } = useSession();
  const own = useOwnSocialProfile(session?.user.id);
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 pt-4">
      <h1 className="text-[28px] font-semibold">Public profile</h1>
      <Card>
        {own.isPending ? (
          <p>Loading…</p>
        ) : own.isError ? (
          <p>Couldn't load. Check internet and refresh.</p>
        ) : (
          <Form key={own.data?.updated_at ?? 'new'} existing={own.data} />
        )}
      </Card>
    </main>
  );
}
