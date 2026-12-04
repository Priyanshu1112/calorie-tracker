import { useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { useToast } from '../../components/Toast';
import { communityErrorCode } from '../../api/community';
import { useCommunityMutations } from '../../hooks/useCommunityDish';
import {
  DISPLAY_NAME_MAX,
  DISPLAY_NAME_MIN,
  communityMessage,
  validDisplayName,
} from '../../lib/community';

function nameError(message: string): string {
  if (message.includes('duplicate key') || message.includes('public_profiles_name_uq')) {
    return 'That name is taken. Try another.';
  }
  return communityMessage(communityErrorCode(message), 'name');
}

function NameForm({
  initial,
  onSaved,
  onCancel,
}: {
  initial: string;
  onSaved: (name: string) => void;
  onCancel: () => void;
}) {
  const toast = useToast();
  const { setName } = useCommunityMutations();
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const valid = validDisplayName(value);

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        setError(null);
        setName.mutate(value, {
          onSuccess: () => {
            toast.show('Display name saved', 'success');
            onSaved(value.trim());
          },
          onError: (err) => setError(nameError(err.message)),
        });
      }}
    >
      <p className="text-sm text-muted dark:text-muted-dark">
        Shown next to recipes you share with your name. {DISPLAY_NAME_MIN} to {DISPLAY_NAME_MAX}{' '}
        characters. Do not use your real full name if you want to stay private.
      </p>
      <Input
        label="Display name"
        value={value}
        maxLength={DISPLAY_NAME_MAX}
        autoComplete="off"
        onChange={(e) => setValue(e.target.value)}
        error={error ?? undefined}
      />
      <Button type="submit" needsInternet disabled={!valid} loading={setName.isPending}>
        Save name
      </Button>
      <Button type="button" variant="ghost" onClick={onCancel}>
        Cancel
      </Button>
    </form>
  );
}

/** Choose or change the public display name (3 to 30 characters). */
export function DisplayNameSheet({
  open,
  initial = '',
  onClose,
  onSaved,
}: {
  open: boolean;
  initial?: string;
  onClose: () => void;
  onSaved: (name: string) => void;
}) {
  return (
    <BottomSheet open={open} onClose={onClose} title="Display name">
      <NameForm initial={initial} onSaved={onSaved} onCancel={onClose} />
    </BottomSheet>
  );
}
