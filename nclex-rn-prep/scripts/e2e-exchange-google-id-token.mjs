#!/usr/bin/env node
/**
 * Frontend-side contract test for the native Sign-In → API exchange.
 * Mirrors `exchangeGoogleIdToken` in lib/auth/apiAuthRepository.ts without RN.
 *
 * Expects the backend + fake tokeninfo stack from
 * `backend/scripts/e2e-google-id-token.mjs` OR a live API with the same env.
 *
 * Standalone mode: boots its own tokeninfo mock expectations against an
 * already-running API at EXPO_PUBLIC_API_URL / API_URL (default :4010).
 */
const API_URL = (process.env.EXPO_PUBLIC_API_URL || process.env.API_URL || 'http://127.0.0.1:4010').replace(
  /\/$/,
  ''
);
const FAKE_ID_TOKEN = process.env.E2E_FAKE_ID_TOKEN || 'e2e.native.google.id.token';

async function exchangeGoogleIdToken(idToken) {
  const response = await fetch(`${API_URL}/api/auth/google/id-token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ idToken }),
  });
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { error: text };
  }
  if (!response.ok) {
    const message =
      data && typeof data === 'object' && typeof data.error === 'string'
        ? data.error
        : `Request failed (${response.status})`;
    throw new Error(message);
  }
  return {
    token: data.token,
    user: {
      id: data.user.id,
      email: data.user.email,
      name: data.user.name,
      provider: data.user.provider ?? 'email',
    },
    createdAt: new Date().toISOString(),
  };
}

async function main() {
  console.log(`[fe-e2e] API ${API_URL}`);
  const session = await exchangeGoogleIdToken(FAKE_ID_TOKEN);
  if (!session.token) throw new Error('missing token');
  if (session.user.provider !== 'google') throw new Error(`provider=${session.user.provider}`);

  const meRes = await fetch(`${API_URL}/api/users/me`, {
    headers: { Authorization: `Bearer ${session.token}`, Accept: 'application/json' },
  });
  const me = await meRes.json();
  if (!meRes.ok) throw new Error(`/api/users/me failed: ${JSON.stringify(me)}`);
  if (me.email !== session.user.email) throw new Error('email mismatch on /me');

  console.log('[fe-e2e] PASS exchangeGoogleIdToken → session → /api/users/me');
  console.log(JSON.stringify({ user: session.user, tokenPrefix: session.token.slice(0, 16) + '…' }, null, 2));
}

main().catch((err) => {
  console.error('[fe-e2e] FAIL', err.message || err);
  process.exit(1);
});
