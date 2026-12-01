'use client';
import { MailCheck } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { PasswordInput } from '@/components/PasswordInput';
import { AuthFrame } from '@/components/AuthFrame';
import { ErrorBox, Field, Spinner, cx } from '@/components/ui';
import { post } from '@/lib/api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const [mode, setMode] = useState<'code' | 'email'>('code');
  const [rc, setRc] = useState({ code: '', pw: '', confirm: '' });

  async function submitCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (rc.pw !== rc.confirm) return setError('The passwords don’t match');
    setBusy(true);
    try {
      await post('/auth/reset-password-with-code', { email, recoveryCode: rc.code, password: rc.pw });
      router.replace('/login?reset=1');
    } catch (err: any) {
      setError(err.details?.fieldErrors?.password?.[0] ?? err.message);
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await post('/auth/forgot-password', { email });
      setSent(true);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthFrame
      title={sent ? 'Check your email' : 'Reset your password'}
      subtitle={sent ? undefined : mode === 'code' ? 'Use the recovery code you chose when you signed up.' : 'We’ll email you a link to choose a new one.'}
      footer={
        <>
          Remembered it?{' '}
          <Link className="font-semibold text-brand-700 hover:text-brand-800" href="/login">
            Back to sign in
          </Link>
        </>
      }
    >
      {sent ? (
        <div className="text-[13.5px] text-ink-600">
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
            <MailCheck size={22} />
          </div>
          <p>
            If an account exists for <span className="font-medium text-ink-900">{email}</span>, a reset link is on its way. It works for 30 minutes.
          </p>
          <p className="mt-3 text-ink-500">Nothing arrived after a few minutes? Check your spam folder, or make sure you used the email you signed up with.</p>
          <button className="btn-secondary mt-5" onClick={() => setSent(false)}>
            Try a different email
          </button>
        </div>
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-ink-100 p-1">
            {([['code', 'Recovery code'], ['email', 'Email link']] as const).map(([m, label]) => (
              <button type="button" key={m} onClick={() => (setMode(m), setError(null))} className={cx('rounded-lg py-2 text-sm font-semibold transition-colors', mode === m ? 'bg-surface text-ink-900 shadow-card' : 'text-ink-500 hover:text-ink-700')}>
                {label}
              </button>
            ))}
          </div>
          {mode === 'code' ? (
            <form onSubmit={submitCode} className="space-y-4">
              <ErrorBox message={error} />
              <Field label="Email">
                <input className="input" type="email" autoComplete="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
              </Field>
              <Field label="Recovery code" hint="Never set one? Switch to “Email link”.">
                <PasswordInput required autoComplete="off" value={rc.code} onChange={(e) => setRc({ ...rc, code: e.target.value })} />
              </Field>
              <Field label="New password" hint="8+ characters, with a letter and a number">
                <PasswordInput autoComplete="new-password" required minLength={8} value={rc.pw} onChange={(e) => setRc({ ...rc, pw: e.target.value })} />
              </Field>
              <Field label="Repeat password">
                <PasswordInput autoComplete="new-password" required minLength={8} value={rc.confirm} onChange={(e) => setRc({ ...rc, confirm: e.target.value })} />
              </Field>
              <button className="btn-primary w-full py-2.5" disabled={busy}>
                {busy && <Spinner />} Change password
              </button>
              <p className="text-[12.5px] text-ink-500">You’ll be signed out on all your devices.</p>
            </form>
          ) : (
        <form onSubmit={submit} className="space-y-4">
          <ErrorBox message={error} />
          <Field label="Email">
            <input className="input" type="email" autoComplete="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <button className="btn-primary w-full py-2.5" disabled={busy}>
            {busy && <Spinner />} Send reset link
          </button>
        </form>
          )}
        </>
      )}
    </AuthFrame>
  );
}
