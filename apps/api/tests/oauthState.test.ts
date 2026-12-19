/** OAuth `state` values travel through the browser and to Google, so they must never work as a session. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { env } from '../src/config/env.js';
import { authUrl } from '../src/services/calendar.js';
import { googleAuthUrl } from '../src/services/googleAuth.js';
import { api, clearDb, makeStudent, startDb, stopDb } from './helpers.js';

beforeAll(startDb);
afterAll(stopDb);
beforeEach(clearDb);

const stateOf = (url: string) => new URL(url).searchParams.get('state')!;

describe('OAuth state tokens are not session tokens', () => {
  it('a calendar connect state is refused as a Bearer token', async () => {
    env.googleClientId = env.googleClientId || 'test-client';
    const { user } = await makeStudent();
    const state = stateOf(authUrl('google', String(user._id)));
    const res = await api().get('/api/auth/me').set('Authorization', `Bearer ${state}`);
    expect(res.status).toBe(401);
  });

  it('a Google sign-in state is refused as a Bearer token', async () => {
    env.googleClientId = env.googleClientId || 'test-client';
    const state = stateOf(googleAuthUrl('student', '').url);
    const res = await api().get('/api/auth/me').set('Authorization', `Bearer ${state}`);
    expect(res.status).toBe(401);
  });
});
