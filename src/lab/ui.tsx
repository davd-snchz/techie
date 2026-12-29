'use client';

import { emailOTPClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';
import { oauthProviderClient } from '@better-auth/oauth-provider/client';
import { useState, type FormEvent } from 'react';

// Adds the signed query of the page to each request, so a connection that was waiting goes on.
const auth = createAuthClient({ plugins: [emailOTPClient(), oauthProviderClient()] });

type Answer = { data: unknown; error: { code?: string; message?: string } | null };

function goOn({ data, error }: Answer, say: (words: string) => void) {
  if (error?.code === 'account_needs_details') return location.assign(`/lab/welcome${location.search}`);
  if (error) return say(error.code ?? error.message ?? 'It did not work');
  const next = data as { url?: string } | null;
  location.assign(next?.url ?? '/lab/me');
}

const field = (form: HTMLFormElement, name: string) => String(new FormData(form).get(name) ?? '');

export function SignIn({ google }: { google: boolean }) {
  const [email, setEmail] = useState('');
  const [words, say] = useState('');

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const address = field(event.currentTarget, 'email');
    const { error } = await auth.emailOtp.sendVerificationOtp({ email: address, type: 'sign-in' });
    if (error) return say(error.code ?? error.message ?? 'It did not work');
    setEmail(address);
  }
  async function enter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    goOn(await auth.signIn.emailOtp({ email, otp: field(event.currentTarget, 'code') }), say);
  }

  return (
    <>
      {google && (
        <p>
          <button
            onClick={() =>
              auth.signIn.social({
                provider: 'google',
                callbackURL: '/lab/me',
                errorCallbackURL: `/lab/welcome${location.search}`,
              })
            }
          >
            Continue with Google
          </button>
        </p>
      )}
      {email ? (
        <form onSubmit={enter}>
          <label>
            Code sent to {email} <input name="code" inputMode="numeric" autoComplete="one-time-code" required />
          </label>{' '}
          <button>Enter</button>
        </form>
      ) : (
        <form onSubmit={send}>
          <label>
            Email <input name="email" type="email" required />
          </label>{' '}
          <button>Send me a code</button>
        </form>
      )}
      <p role="status">{words}</p>
    </>
  );
}

export function Welcome() {
  const [words, say] = useState('');

  async function finish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const publicName = field(event.currentTarget, 'publicName');
    goOn(await auth.$fetch('/account/finish', { method: 'POST', body: { publicName, fourteenOrOlder: true } }), say);
  }

  return (
    <form onSubmit={finish}>
      <p>
        <label>
          Public Name <input name="publicName" minLength={3} maxLength={30} autoComplete="off" required />
        </label>
      </p>
      <p>
        <label>
          <input name="age" type="checkbox" required /> I am 14 or older
        </label>
      </p>
      <button>Create my account</button>
      <p role="status">{words}</p>
    </form>
  );
}

export function Consent() {
  const [words, say] = useState('');
  const answer = async (accept: boolean) => goOn(await auth.oauth2.consent({ accept }), say);
  return (
    <>
      <button onClick={() => answer(true)}>Accept</button> <button onClick={() => answer(false)}>Refuse</button>
      <p role="status">{words}</p>
    </>
  );
}

export function Disconnect({ clientId }: { clientId: string }) {
  return (
    <button
      onClick={async () => {
        await fetch('/lab/disconnect', { method: 'POST', body: JSON.stringify({ clientId }) });
        location.reload();
      }}
    >
      Disconnect
    </button>
  );
}

export function SignOut() {
  return <button onClick={async () => goOn(await auth.signOut(), () => {})}>Sign out</button>;
}
