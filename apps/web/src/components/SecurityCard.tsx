'use client';
import { PasswordInput } from '@/components/PasswordInput';
import { Check, Copy, Download, KeyRound, LifeBuoy, LockKeyhole, MailCheck, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { CodeInput, RecoveryCodes, TwoFactorSetup } from './TwoFactorSetup';
import { Badge, Card, ErrorBox, Field, Modal, Spinner, useToast } from './ui';

function Row({ icon: Icon, title, status, children }: { icon: typeof KeyRound; title: string; status?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="py-5 first:pt-0 last:pb-0">
      <div className="mb-3 flex items-center gap-2.5">
        <Icon size={16} className="text-ink-400" />
        <h3 className="text-[14px] font-semibold">{title}</h3>
        {status && <span className="ml-auto">{status}</span>}
      </div>
      {children}
    </section>
  );
}

/** Email confirmation, password, and two-factor sign-in. */
export function SecurityCard() {
  const { me, refresh } = useAuth();
  const toast = useToast();
  const sec = me?.security;

  /* password */
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [pwBusy, setPwBusy] = useState(false);
  const [pwErr, setPwErr] = useState<string | null>(null);

  /* two-factor */
  const [setupOpen, setSetupOpen] = useState(false);
  const [codeAction, setCodeAction] = useState<'disable' | 'codes' | null>(null);
  const [code, setCode] = useState('');
  const [useRecovery, setUseRecovery] = useState(false);
  const [codeBusy, setCodeBusy] = useState(false);
  const [codeErr, setCodeErr] = useState<string | null>(null);
  const [newCodes, setNewCodes] = useState<string[] | null>(null);

  /* password recovery code (shown once: only a hash is stored) */
  const [rcOpen, setRcOpen] = useState(false);
  const [rcPw, setRcPw] = useState('');
  const [rcBusy, setRcBusy] = useState(false);
  const [rcErr, setRcErr] = useState<string | null>(null);
  const [rcCode, setRcCode] = useState<string | null>(null);
  const [rcCopied, setRcCopied] = useState(false);

  if (!me || !sec) return null;

  function closeRc() {
    setRcOpen(false);
    setRcPw('');
    setRcErr(null);
    setRcCode(null);
    setRcCopied(false);
  }
  async function createRecoveryCode(e: React.FormEvent) {
    e.preventDefault();
    setRcBusy(true);
    setRcErr(null);
    try {
      const r = await post<{ recoveryCode: string }>('/auth/recovery-code', { currentPassword: sec!.hasPassword ? rcPw : undefined });
      setRcCode(r.recoveryCode);
      await refresh();
    } catch (err: any) {
      setRcErr(err.message);
    } finally {
      setRcBusy(false);
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwErr(null);
    if (pw.next !== pw.confirm) return setPwErr('The new passwords don’t match');
    setPwBusy(true);
    try {
      await post('/auth/change-password', { currentPassword: sec!.hasPassword ? pw.current : undefined, newPassword: pw.next });
      setPw({ current: '', next: '', confirm: '' });
      await refresh();
      toast(sec!.hasPassword ? 'Password changed. Other devices were signed out.' : 'Password added');
    } catch (err: any) {
      setPwErr(err.details?.fieldErrors?.newPassword?.[0] ?? err.message);
    } finally {
      setPwBusy(false);
    }
  }

  async function submitCode(e: React.FormEvent) {
    e.preventDefault();
    setCodeBusy(true);
    setCodeErr(null);
    try {
      if (codeAction === 'disable') {
        await post('/auth/2fa/disable', { code: code.replace(/\s/g, '') });
        toast('Two-factor sign-in is off');
        closeCode();
      } else {
        const r = await post<{ recoveryCodes: string[] }>('/auth/2fa/recovery-codes', { code: code.replace(/\s/g, '') });
        setNewCodes(r.recoveryCodes);
      }
      await refresh();
    } catch (err: any) {
      setCodeErr(err.message);
    } finally {
      setCodeBusy(false);
    }
  }
  function closeCode() {
    setCodeAction(null);
    setCode('');
    setUseRecovery(false);
    setCodeErr(null);
    setNewCodes(null);
  }

  async function resend() {
    try {
      await post('/auth/resend-verification');
      toast(`Link sent to ${me!.user.email}`);
    } catch (err: any) {
      toast(err.message, 'err');
    }
  }

  return (
    <Card title={<span className="flex items-center gap-2"><LockKeyhole size={16} className="text-brand-600" /> Security</span>}>
      <div className="divide-y divide-[color:var(--line)]">
        <Row icon={MailCheck} title="Email address" status={!sec.emailVerificationRequired ? undefined : sec.emailVerified ? <Badge tone="green">Confirmed</Badge> : <Badge tone="amber">Not confirmed</Badge>}>
          {sec.emailVerified || !sec.emailVerificationRequired ? (
            <p className="text-[13px] text-ink-500">{me.user.email}</p>
          ) : (
            <p className="text-[13px] text-ink-600">
              Check {me.user.email} for a confirmation link.{' '}
              <button className="font-medium text-brand-700 hover:underline" onClick={resend}>
                Send it again
              </button>
            </p>
          )}
        </Row>

        <Row icon={KeyRound} title={sec.hasPassword ? 'Password' : 'Add a password'}>
          {!sec.hasPassword && <p className="mb-3 text-[13px] text-ink-500">You sign in with Google. Add a password to also sign in with your email.</p>}
          <form onSubmit={changePassword} className="space-y-3">
            <ErrorBox message={pwErr} />
            {sec.hasPassword && (
              <Field label="Current password">
                <PasswordInput autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} required />
              </Field>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="New password" hint="8+ characters, with a letter and a number">
                <PasswordInput autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} required minLength={8} />
              </Field>
              <Field label="Repeat new password">
                <PasswordInput autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} required minLength={8} />
              </Field>
            </div>
            <button className="btn-secondary text-[13px]" disabled={pwBusy || !pw.next}>
              {pwBusy && <Spinner />} {sec.hasPassword ? 'Change password' : 'Add password'}
            </button>
          </form>
        </Row>

        <Row icon={LifeBuoy} title="Password recovery code" status={sec.hasRecoveryCode ? <Badge tone="green">Set</Badge> : <Badge tone="amber">Not set</Badge>}>
          <div className="space-y-3 text-[13px] text-ink-600">
            <p>
              {sec.hasRecoveryCode
                ? 'A recovery code is set. It lets you reset a forgotten password without email. For your safety only a scrambled copy is stored, so it can’t be shown again. Create a new one if you’ve lost it; the old one then stops working.'
                : 'You don’t have a recovery code yet. It lets you reset a forgotten password without email. Create one and write it down somewhere safe.'}
            </p>
            <button className="btn-secondary text-[13px]" onClick={() => setRcOpen(true)}>
              {sec.hasRecoveryCode ? 'Create a new recovery code' : 'Create a recovery code'}
            </button>
          </div>
        </Row>

        <Row icon={ShieldCheck} title="Two-factor sign-in" status={sec.mfaEnabled ? <Badge tone="green">On</Badge> : sec.mfaRequired ? <Badge tone="amber">Required</Badge> : <Badge>Off</Badge>}>
          {sec.mfaEnabled ? (
            <div className="space-y-3 text-[13px] text-ink-600">
              <p>
                Signing in needs your password and a code from your authenticator app.{' '}
                {sec.recoveryCodesLeft !== null && (
                  <span className={sec.recoveryCodesLeft <= 3 ? 'font-medium text-amber-700' : ''}>
                    {sec.recoveryCodesLeft} recovery code{sec.recoveryCodesLeft === 1 ? '' : 's'} left.
                  </span>
                )}
              </p>
              <div className="flex flex-wrap gap-2">
                <button className="btn-secondary text-[13px]" onClick={() => setCodeAction('codes')}>
                  New recovery codes
                </button>
                {!sec.mfaRequired && (
                  <button className="btn-ghost text-[13px] text-red-700" onClick={() => setCodeAction('disable')}>
                    Turn off
                  </button>
                )}
              </div>
              {sec.mfaRequired && <p className="text-[12px] text-ink-400">Required for staff accounts on this programme.</p>}
            </div>
          ) : setupOpen ? (
            <TwoFactorSetup
              onComplete={async () => {
                setSetupOpen(false);
                await refresh();
                toast('Two-factor sign-in is on');
              }}
              onCancel={() => setSetupOpen(false)}
            />
          ) : (
            <div className="text-[13px] text-ink-600">
              <p>Add a second step at sign-in using an authenticator app, so a stolen password isn’t enough to get in.</p>
              <button className="btn-secondary mt-3 text-[13px]" onClick={() => setSetupOpen(true)}>
                Turn on
              </button>
            </div>
          )}
        </Row>
      </div>

      <Modal open={rcOpen} onClose={closeRc} title={rcCode ? 'Your recovery code' : sec.hasRecoveryCode ? 'Create a new recovery code' : 'Create a recovery code'}>
        {rcCode ? (
          <div>
            <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 px-3.5 py-3 text-[13px] text-amber-900 ring-1 ring-inset ring-amber-200">
              <KeyRound size={16} className="mt-0.5 shrink-0" />
              <p>Write this code down or save it now. On the “Forgot password” page, enter it with your email to choose a new password. <strong>You won’t see it again.</strong></p>
            </div>
            <p className="mt-4 rounded-lg border border-[color:var(--line)] bg-ink-50/60 px-3 py-3 text-center font-mono text-[18px] tracking-widest">{rcCode}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                className="btn-secondary text-[13px]"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(rcCode);
                    setRcCopied(true);
                  } catch {
                    /* clipboard blocked: the download still works */
                  }
                }}
              >
                {rcCopied ? <Check size={14} /> : <Copy size={14} />} {rcCopied ? 'Copied' : 'Copy'}
              </button>
              <a className="btn-secondary text-[13px]" href={`data:text/plain;charset=utf-8,${encodeURIComponent(`Mentor Bridge password recovery code\nKeep it somewhere safe.\n\n${rcCode}\n`)}`} download="mentor-bridge-recovery-code.txt">
                <Download size={14} /> Download
              </a>
              <button type="button" className="btn-primary ml-auto text-[13px]" onClick={() => (closeRc(), toast('Recovery code saved'))}>
                I’ve saved it
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={createRecoveryCode} className="space-y-3">
            <ErrorBox message={rcErr} />
            <p className="text-[13.5px] text-ink-600">
              {sec.hasRecoveryCode ? 'Your current recovery code will stop working. ' : ''}
              {sec.hasPassword ? 'Enter your current password to continue.' : 'We’ll make a code for you to save.'}
            </p>
            {sec.hasPassword && (
              <Field label="Current password">
                <PasswordInput autoComplete="current-password" value={rcPw} onChange={(e) => setRcPw(e.target.value)} required autoFocus />
              </Field>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" className="btn-ghost" onClick={closeRc}>
                Cancel
              </button>
              <button className="btn-primary" disabled={rcBusy || (sec.hasPassword && !rcPw)}>
                {rcBusy && <Spinner />} Create code
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={codeAction !== null} onClose={closeCode} title={newCodes ? 'Your new recovery codes' : codeAction === 'disable' ? 'Turn off two-factor sign-in' : 'Replace recovery codes'}>
        {newCodes ? (
          <RecoveryCodes codes={newCodes} onDone={closeCode} doneLabel="Done" />
        ) : (
          <form onSubmit={submitCode} className="space-y-3">
            <ErrorBox message={codeErr} />
            <p className="text-[13.5px] text-ink-600">{codeAction === 'disable' ? 'Enter a code from your authenticator app to confirm. Other devices will be signed out.' : 'Your old recovery codes will stop working. Enter a code from your authenticator app to continue.'}</p>
            <CodeInput value={code} onChange={setCode} autoFocus recovery={useRecovery} />
            <button type="button" className="text-[12.5px] font-medium text-brand-700 hover:underline" onClick={() => (setUseRecovery((r) => !r), setCode(''))}>
              {useRecovery ? 'Use an authenticator code' : 'Use a recovery code instead'}
            </button>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" className="btn-ghost" onClick={closeCode}>
                Cancel
              </button>
              <button className={codeAction === 'disable' ? 'btn bg-red-600 text-white hover:bg-red-700' : 'btn-primary'} disabled={codeBusy || code.trim().length < 6}>
                {codeBusy && <Spinner />} {codeAction === 'disable' ? 'Turn off' : 'Replace codes'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </Card>
  );
}
