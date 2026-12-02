import { useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from '../../api/client';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Disclaimer } from '../../components/Disclaimer';
import { Input } from '../../components/Input';
import { useToast } from '../../components/Toast';

export default function Login() {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  async function sendLink(e: FormEvent) {
    e.preventDefault();
    setSending(true);
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    setSending(false);
    if (error) {
      toast.show("Couldn't send the link. Check internet and try again.", 'error');
      return;
    }
    setSent(true);
  }

  async function google() {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) toast.show("Couldn't start Google sign-in. Try again.", 'error');
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 bg-bg px-4 py-8 text-text dark:bg-bg-dark dark:text-text-dark">
      <h1 className="text-[28px] font-semibold">Physique Coach</h1>
      {sent ? (
        <Card>
          <h2 className="text-xl">Check your email</h2>
          <p className="mt-2 text-sm">
            We sent a sign-in link to {email.trim()}. Open it on this device.
          </p>
        </Card>
      ) : (
        <form
          onSubmit={(e) => {
            void sendLink(e);
          }}
          className="flex flex-col gap-4"
        >
          <Input
            label="Email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Button type="submit" loading={sending}>
            Email me a sign-in link
          </Button>
        </form>
      )}
      <Button
        variant="secondary"
        onClick={() => {
          void google();
        }}
      >
        Continue with Google
      </Button>
      <Disclaimer />
    </main>
  );
}
