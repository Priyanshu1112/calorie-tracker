import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { deleteMyAccount, signOutLocal } from '../../api/dataRights';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { useToast } from '../../components/Toast';

export default function DeleteAccount() {
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);

  async function remove() {
    setBusy(true);
    const res = await deleteMyAccount();
    if (res.error) {
      setBusy(false);
      toast.show("Couldn't delete your account. Check internet and try again.", 'error');
      return;
    }
    await signOutLocal();
    queryClient.clear();
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch {
      // Storage can be blocked; the account is already deleted.
    }
    navigate('/goodbye', { replace: true });
  }

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 pt-4">
      <h1 className="text-[28px] font-semibold">Delete account</h1>
      <Card>
        <p>
          This permanently deletes your account and all your data: profile, food log, weights,
          targets and everything else. It cannot be undone.
        </p>
        <p className="mt-2 text-sm text-muted dark:text-muted-dark">
          Want a copy first?{' '}
          <Link to="/settings/export" className="underline">
            Export my data
          </Link>
          .
        </p>
        <div className="mt-3">
          <Input
            label="Type DELETE to confirm"
            value={word}
            autoComplete="off"
            onChange={(e) => setWord(e.target.value)}
          />
        </div>
        <Button
          className="mt-3 !bg-danger !text-white"
          disabled={word !== 'DELETE'}
          loading={busy}
          onClick={() => void remove()}
        >
          Delete my account forever
        </Button>
      </Card>
      <Link to="/settings" className="min-h-[44px] text-sm underline">
        Cancel
      </Link>
    </main>
  );
}

// Shown after deletion; public, because the session is gone.
export function Goodbye() {
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 pt-8 text-text dark:text-text-dark">
      <h1 className="text-[28px] font-semibold">Your account is deleted</h1>
      <p>All your data has been removed. Thank you for trying Physique Coach.</p>
      <Link to="/login" className="min-h-[44px] underline">
        Back to sign in
      </Link>
    </main>
  );
}
