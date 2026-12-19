/** Password recovery code created from Settings: needs the password, shown once, replaces the old one. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { api, clearDb, startDb, stopDb } from './helpers.js';

beforeAll(startDb);
afterAll(stopDb);
beforeEach(clearDb);

const PW = 'Str0ngpass';
async function signUp(email: string, recoveryCode?: string) {
  const res = await api().post('/api/auth/register').send({ name: 'Rec Tester', email, password: PW, role: 'student', recoveryCode });
  expect(res.status).toBe(201);
  return res.body.token as string;
}
const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });

describe('POST /api/auth/recovery-code', () => {
  it('needs the current password', async () => {
    const token = await signUp('rc1@college.test');
    const res = await api().post('/api/auth/recovery-code').set(bearer(token)).send({ currentPassword: 'wrong-pass1' });
    expect(res.status).toBe(400);
    expect((await api().post('/api/auth/recovery-code').set(bearer(token)).send({})).status).toBe(400);
  });

  it('creates a code for someone who skipped it at sign-up, and it resets the password', async () => {
    const token = await signUp('rc2@college.test');
    expect((await api().get('/api/auth/me').set(bearer(token))).body.security.hasRecoveryCode).toBe(false);
    const res = await api().post('/api/auth/recovery-code').set(bearer(token)).send({ currentPassword: PW });
    expect(res.status).toBe(200);
    expect(res.body.recoveryCode).toMatch(/^[A-Z2-9]{4}(-[A-Z2-9]{4}){3}$/);
    expect((await api().get('/api/auth/me').set(bearer(token))).body.security.hasRecoveryCode).toBe(true);
    const reset = await api().post('/api/auth/reset-password-with-code').send({ email: 'rc2@college.test', recoveryCode: res.body.recoveryCode, password: 'Newpass123' });
    expect(reset.status).toBe(200);
    expect((await api().post('/api/auth/login').send({ email: 'rc2@college.test', password: 'Newpass123' })).status).toBe(200);
  });

  it('a new code replaces the old one', async () => {
    const token = await signUp('rc3@college.test', 'my-own-code-1');
    const res = await api().post('/api/auth/recovery-code').set(bearer(token)).send({ currentPassword: PW });
    expect(res.status).toBe(200);
    const old = await api().post('/api/auth/reset-password-with-code').send({ email: 'rc3@college.test', recoveryCode: 'my-own-code-1', password: 'Newpass123' });
    expect(old.status).toBe(400);
  });

  it('needs a signed-in user', async () => {
    expect((await api().post('/api/auth/recovery-code').send({})).status).toBe(401);
  });
});
