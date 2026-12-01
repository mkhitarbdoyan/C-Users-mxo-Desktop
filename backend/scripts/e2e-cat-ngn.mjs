#!/usr/bin/env node
/**
 * Smoke test: register → start CAT → answer → grow items / complete
 * and score an NGN SATA item inside a standard exam.
 */
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.E2E_API_PORT || 4020);
const DATABASE_URL =
  process.env.DATABASE_URL ||
  'postgresql://nclex:nclex@127.0.0.1:5432/nclex_rn_prep?schema=public';
const JWT_SECRET = process.env.JWT_SECRET || 'e2e-cat-ngn-secret';

function log(msg) {
  console.log(`[cat-ngn] ${msg}`);
}

async function waitHealth() {
  for (let i = 0; i < 40; i += 1) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await sleep(250);
  }
  throw new Error('API did not become healthy');
}

async function api(pathname, { method = 'GET', token, body } = {}) {
  const res = await fetch(`http://127.0.0.1:${PORT}${pathname}`, {
    method,
    headers: {
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${pathname} → ${res.status} ${JSON.stringify(data)}`);
  return data;
}

async function main() {
  const child = spawn('npx', ['tsx', 'src/index.ts'], {
    cwd: ROOT,
    env: {
      ...process.env,
      PORT: String(PORT),
      DATABASE_URL,
      JWT_SECRET,
      GOOGLE_CLIENT_ID: '',
      GOOGLE_CLIENT_SECRET: '',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', (b) => process.stdout.write(b));
  child.stderr.on('data', (b) => process.stderr.write(b));

  try {
    await waitHealth();
    const email = `cat.ngn.${Date.now()}@example.com`;
    const auth = await api('/api/auth/register', {
      method: 'POST',
      body: { name: 'CAT NGN Tester', email, password: 'secret12' },
    });
    const token = auth.token;
    log('registered');

    // Standard exam including NGN SATA
    const standard = await api('/api/exams/start', {
      method: 'POST',
      token,
      body: { mode: 'standard', questionCount: 40, durationMinutes: 20 },
    });
    const sata = standard.items.find((i) => i.question.itemType === 'sata');
    if (!sata) {
      const types = [...new Set(standard.items.map((i) => i.question.itemType))];
      throw new Error(`Expected a SATA item; got types=${types.join(',')}`);
    }
    await api(`/api/exams/${standard.id}/answers`, {
      method: 'POST',
      token,
      body: {
        questionId: sata.questionId,
        response: { type: 'sata', indices: [0, 2] },
      },
    });
    log('scored NGN SATA answer');

    const report = await api(`/api/exams/${standard.id}/end`, {
      method: 'POST',
      token,
      body: {},
    });
    const sataReport = report.items.find((i) => i.questionId === sata.questionId);
    if (!sataReport || typeof sataReport.scoreFraction !== 'number') {
      throw new Error('SATA report missing scoreFraction');
    }
    log(`SATA scoreFraction=${sataReport.scoreFraction}`);

    // CAT adaptive flow
    const cat = await api('/api/exams/start', {
      method: 'POST',
      token,
      body: { mode: 'cat', catMinItems: 3, catMaxItems: 5, durationMinutes: 20 },
    });
    if (cat.mode !== 'cat' || cat.items.length !== 1) {
      throw new Error('CAT start should create a single item');
    }
    log(`CAT started with ${cat.items[0].question.itemType}`);

    let exam = cat;
    let steps = 0;
    while (steps < 8) {
      const current = exam.items[exam.items.length - 1];
      const q = current.question;
      let body;
      if (q.itemType === 'multiple_choice') {
        body = { questionId: current.questionId, selectedIndex: 0 };
      } else if (q.itemType === 'sata') {
        body = { questionId: current.questionId, response: { type: 'sata', indices: [0] } };
      } else if (q.itemType === 'ordered_response') {
        body = {
          questionId: current.questionId,
          response: { type: 'ordered', order: [0, 1, 2, 3] },
        };
      } else if (q.itemType === 'bow_tie') {
        body = {
          questionId: current.questionId,
          response: { type: 'bow_tie', actions: [0], condition: 0, parameters: [0] },
        };
      } else if (q.itemType === 'matrix') {
        body = {
          questionId: current.questionId,
          response: { type: 'matrix', cells: { '0': 0, '1': 0, '2': 0, '3': 0 } },
        };
      } else if (q.itemType === 'cloze') {
        body = {
          questionId: current.questionId,
          response: { type: 'cloze', indices: [0, 0] },
        };
      } else {
        throw new Error(`Unhandled item type ${q.itemType}`);
      }

      const answered = await api(`/api/exams/${exam.id}/answers`, {
        method: 'POST',
        token,
        body,
      });
      steps += 1;
      exam = answered.exam;
      log(
        `CAT step ${steps}: items=${exam.items.length} catComplete=${Boolean(answered.catComplete)}`
      );
      if (answered.catComplete) break;
    }

    const catReport = await api(`/api/exams/${exam.id}/end`, {
      method: 'POST',
      token,
      body: {},
    });
    if (catReport.mode !== 'cat') throw new Error('CAT report mode mismatch');
    if (!catReport.readinessLabel) throw new Error('CAT report missing readinessLabel');
    log(`CAT readiness=${catReport.readinessLabel} percent=${catReport.percent}`);

    console.log('[cat-ngn] PASS');
    child.kill('SIGTERM');
    process.exit(0);
  } catch (err) {
    console.error('[cat-ngn] FAIL', err);
    child.kill('SIGTERM');
    process.exit(1);
  }
}

main();
