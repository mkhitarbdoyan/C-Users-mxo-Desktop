#!/usr/bin/env node
/**
 * End-to-end exercise of:
 *   frontend-equivalent idToken → POST /api/auth/google/id-token → session JWT
 *
 * Spins up a fake Google tokeninfo server, starts the API against local Postgres,
 * posts a synthetic ID token, then validates /api/users/me with the returned JWT.
 *
 * Usage (from backend/):
 *   node scripts/e2e-google-id-token.mjs
 */
import http from 'node:http';
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WEB_CLIENT_ID = 'e2e-web-client.apps.googleusercontent.com';
const IOS_CLIENT_ID = 'e2e-ios-client.apps.googleusercontent.com';
const API_PORT = Number(process.env.E2E_API_PORT || 4010);
const TOKENINFO_PORT = Number(process.env.E2E_TOKENINFO_PORT || 4099);
const DATABASE_URL =
  process.env.DATABASE_URL ||
  'postgresql://nclex:nclex@127.0.0.1:5432/nclex_rn_prep?schema=public';
const JWT_SECRET = process.env.JWT_SECRET || 'e2e-jwt-secret-change-me';

const FAKE_ID_TOKEN = 'e2e.native.google.id.token';
const PROFILE = {
  sub: 'google-sub-e2e-001',
  email: 'native.google.e2e@example.com',
  name: 'Native Google E2E',
  email_verified: 'true',
  aud: WEB_CLIENT_ID,
};

function log(step, detail = '') {
  console.log(`[e2e] ${step}${detail ? ` — ${detail}` : ''}`);
}

function startTokenInfoServer() {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url || '/', `http://127.0.0.1:${TOKENINFO_PORT}`);
    if (url.pathname !== '/tokeninfo' && url.pathname !== '/') {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'not_found' }));
      return;
    }
    const idToken = url.searchParams.get('id_token');
    if (idToken !== FAKE_ID_TOKEN) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'invalid_token', error_description: 'Unknown test token' }));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(PROFILE));
  });

  return new Promise((resolve) => {
    server.listen(TOKENINFO_PORT, '127.0.0.1', () => {
      log('tokeninfo mock listening', `http://127.0.0.1:${TOKENINFO_PORT}`);
      resolve(server);
    });
  });
}

function startApi() {
  const child = spawn(
    'npx',
    ['tsx', 'src/index.ts'],
    {
      cwd: ROOT,
      env: {
        ...process.env,
        PORT: String(API_PORT),
        DATABASE_URL,
        JWT_SECRET,
        GOOGLE_CLIENT_ID: WEB_CLIENT_ID,
        GOOGLE_IOS_CLIENT_ID: IOS_CLIENT_ID,
        // secret not required for id-token path
        GOOGLE_CLIENT_SECRET: '',
        GOOGLE_TOKENINFO_BASE_URL: `http://127.0.0.1:${TOKENINFO_PORT}/tokeninfo`,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  );

  let output = '';
  child.stdout.on('data', (buf) => {
    output += buf.toString();
    process.stdout.write(buf);
  });
  child.stderr.on('data', (buf) => {
    output += buf.toString();
    process.stderr.write(buf);
  });

  return { child, getOutput: () => output };
}

async function waitForHealth(timeoutMs = 20000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const res = await fetch(`http://127.0.0.1:${API_PORT}/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await sleep(250);
  }
  throw new Error(`API health check timed out on port ${API_PORT}`);
}

async function main() {
  const failures = [];
  const tokenInfo = await startTokenInfoServer();
  const api = startApi();

  const shutdown = async () => {
    api.child.kill('SIGTERM');
    await new Promise((r) => tokenInfo.close(r));
  };

  try {
    log('waiting for API health');
    await waitForHealth();
    log('API up');

    // 1) Missing idToken → 400
    {
      const res = await fetch(`http://127.0.0.1:${API_PORT}/api/auth/google/id-token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({}),
      });
      const body = await res.json();
      if (res.status !== 400) {
        failures.push(`expected 400 for missing idToken, got ${res.status}`);
      } else {
        log('PASS', 'missing idToken → 400');
      }
      void body;
    }

    // 2) Bad token → 401
    {
      const res = await fetch(`http://127.0.0.1:${API_PORT}/api/auth/google/id-token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ idToken: 'not-a-real-token' }),
      });
      if (res.status !== 401) {
        failures.push(`expected 401 for invalid idToken, got ${res.status}`);
      } else {
        log('PASS', 'invalid idToken → 401');
      }
    }

    // 3) Happy path: frontend native token → session
    let sessionToken = '';
    let user = null;
    {
      const res = await fetch(`http://127.0.0.1:${API_PORT}/api/auth/google/id-token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ idToken: FAKE_ID_TOKEN }),
      });
      const body = await res.json();
      if (res.status !== 200) {
        failures.push(`id-token happy path failed: ${res.status} ${JSON.stringify(body)}`);
      } else if (!body.token || !body.user?.id || body.user.email !== PROFILE.email) {
        failures.push(`unexpected session payload: ${JSON.stringify(body)}`);
      } else if (body.user.provider !== 'google') {
        failures.push(`expected provider=google, got ${body.user.provider}`);
      } else {
        sessionToken = body.token;
        user = body.user;
        log('PASS', `id-token → session for ${user.email} (${user.id})`);
      }
    }

    // 4) Session JWT authorizes /api/users/me
    if (sessionToken) {
      const res = await fetch(`http://127.0.0.1:${API_PORT}/api/users/me`, {
        headers: { Authorization: `Bearer ${sessionToken}`, Accept: 'application/json' },
      });
      const body = await res.json();
      if (res.status !== 200 || body.email !== PROFILE.email) {
        failures.push(`/api/users/me failed: ${res.status} ${JSON.stringify(body)}`);
      } else {
        log('PASS', '/api/users/me with returned JWT');
      }
    } else {
      failures.push('skipped /api/users/me — no session token');
    }

    // 5) Frontend exchange helper shape (mirror apiAuthRepository.exchangeGoogleIdToken)
    {
      const res = await fetch(`http://127.0.0.1:${API_PORT}/api/auth/google/id-token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ idToken: FAKE_ID_TOKEN }),
      });
      const data = await res.json();
      const session = {
        token: data.token,
        user: {
          id: data.user?.id,
          email: data.user?.email,
          name: data.user?.name,
          provider: data.user?.provider ?? 'email',
        },
        createdAt: new Date().toISOString(),
      };
      if (!session.token || session.user.provider !== 'google') {
        failures.push(`frontend session shape invalid: ${JSON.stringify(session)}`);
      } else {
        log('PASS', 'frontend session shape from id-token response');
      }
    }

    if (failures.length) {
      console.error('\n[e2e] FAILURES:');
      for (const f of failures) console.error(` - ${f}`);
      await shutdown();
      process.exit(1);
    }

    console.log('\n[e2e] All Google id-token path checks passed.');
    await shutdown();
    process.exit(0);
  } catch (err) {
    console.error('[e2e] fatal:', err);
    console.error(api.getOutput());
    await shutdown();
    process.exit(1);
  }
}

main();
