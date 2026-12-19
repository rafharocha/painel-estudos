import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';

import {
  R1_MODULES,
  generateR1Question,
  buildR1SessionPlan
} from '../public/r1/r1-engine.js';
import {
  renderCellSvg,
  getCellVisualSignature
} from '../public/r1/r1-svg.js';
import {
  createEmptyR1Progress,
  normalizeR1Progress,
  resolveR1Sync
} from '../shared/r1-progress.js';
import { createStorageAdapter, R1_PROGRESS_KEY } from '../shared/storage.js';
import { createAuthHelper } from '../shared/auth.js';

test('Todos os 9 módulos R-1 geram questões válidas com 6 alternativas visualmente distintas', () => {
  assert.equal(R1_MODULES.length, 9);

  for (const mod of R1_MODULES) {
    for (let s = 1; s <= 25; s++) {
      const q = generateR1Question(mod.id, { seed: s * 997 + mod.order * 31 });
      assert.equal(q.moduleId, mod.id);
      assert.equal(q.options.length, 6, `Módulo ${mod.id} seed ${s} deve ter 6 opções`);
      assert.ok(q.correctIndex >= 0 && q.correctIndex < 6);
      assert.equal(q.correctLetter, q.options[q.correctIndex].letter);
      assert.equal(q.hints.length, 3);

      // Todas as 6 opções precisam ser visualmente distintas
      const sigs = new Set(q.options.map((o) => getCellVisualSignature(o.cell)));
      assert.equal(sigs.size, 6, `Módulo ${mod.id} seed ${s} gerou opções visualmente duplicadas`);

      // Todas as células da grade e das opções renderizam SVG válido
      for (const row of q.grid) {
        for (const cell of row) {
          const svg = renderCellSvg(cell);
          assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>'));
        }
      }
      for (const opt of q.options) {
        const svg = renderCellSvg(opt.cell);
        assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>'));
      }
    }
  }
});

test('Módulos de sobreposição de traços garantem matemática exata (união, cancelamento XOR e interseção) e Raio-X', () => {
  const strokeMods = ['sobreposicao_soma', 'sobreposicao_cancelar', 'sobreposicao_mista'];

  for (const modId of strokeMods) {
    for (let s = 1; s <= 20; s++) {
      const q = generateR1Question(modId, { seed: 5000 + s * 73 });
      assert.ok(q.explanation.xray, `Módulo ${modId} deve incluir Raio-X`);
      const { op, figA, figB, xrayCell, resultCell } = q.explanation.xray;
      const setA = new Set(figA.strokes);
      const setB = new Set(figB.strokes);
      const expected = [];
      for (const k of new Set([...setA, ...setB])) {
        if (op === 'union' && (setA.has(k) || setB.has(k))) expected.push(k);
        if (op === 'xor' && (setA.has(k) !== setB.has(k))) expected.push(k);
        if (op === 'intersect' && (setA.has(k) && setB.has(k))) expected.push(k);
      }
      expected.sort();
      assert.deepEqual([...resultCell.strokes].sort(), expected);

      const correctOpt = q.options[q.correctIndex].cell;
      assert.deepEqual([...correctOpt.strokes].sort(), expected);

      if (op === 'xor') {
        assert.ok(xrayCell.xray.bothCancel.length >= 1, 'Cancelamento deve ter ao menos 1 traço repetido');
      }
      if (op === 'intersect') {
        assert.ok(resultCell.strokes.length >= 1, 'Interseção deve manter ao menos 1 traço em comum');
      }

      const xraySvg = renderCellSvg(xrayCell);
      assert.ok(xraySvg.startsWith('<svg') && xraySvg.endsWith('</svg>'));
    }
  }
});

test('Planos de sessão geram tamanhos corretos (sobreposição=10, diário=10, simulado=40)', () => {
  const sob = buildR1SessionPlan({ mode: 'sobreposicao', count: 10, seed: 42 });
  assert.equal(sob.length, 10);
  assert.ok(sob.every((i) => i.moduleId.startsWith('sobreposicao_')));

  const daily = buildR1SessionPlan({ mode: 'diario', count: 10, progress: createEmptyR1Progress(), seed: 42 });
  assert.equal(daily.length, 10);

  const sim = buildR1SessionPlan({ mode: 'simulado', count: 40, seed: 42 });
  assert.equal(sim.length, 40);
});

test('Merge de progresso R-1 deduplica tentativas/simulados e protege contra cliente vazio', () => {
  const serverProg = normalizeR1Progress({
    meta: { rev: 3, updatedAt: '2026-12-18T12:00:00.000Z' },
    attempts: [
      { id: 'a1', ts: '2026-12-17T10:00:00.000Z', day: '2026-12-17', moduleId: 'sobreposicao_soma', mode: 'modulo', correct: true, hintLevel: 0, timeSec: 12 },
      { id: 'a2', ts: '2026-12-18T10:00:00.000Z', day: '2026-12-18', moduleId: 'sobreposicao_cancelar', mode: 'sobreposicao', correct: false, hintLevel: 2, timeSec: 25 }
    ],
    simulations: [
      { id: 's1', ts: '2026-12-18T11:00:00.000Z', day: '2026-12-18', total: 40, correct: 31, durationSec: 1400, timeLimitSec: 1800, byModule: {} }
    ]
  }, { nowIso: '2026-12-18T12:00:00.000Z' });

  // Cliente recém-aberto/vazio não deve apagar dados do servidor
  const emptyRes = resolveR1Sync({
    serverProgress: serverProg,
    clientProgress: createEmptyR1Progress(),
    nowIso: '2026-12-19T10:00:00.000Z'
  });
  assert.equal(emptyRes.skippedEmptyClient, true);
  assert.equal(emptyRes.progress.totals.answered, 2);

  // Cliente offline com 1 tentativa repetida (a2) + 1 nova (a3) faz merge sem duplicar
  const clientOffline = {
    meta: { rev: 2, updatedAt: '2026-12-19T09:00:00.000Z' },
    attempts: [
      { id: 'a2', ts: '2026-12-18T10:00:00.000Z', day: '2026-12-18', moduleId: 'sobreposicao_cancelar', mode: 'sobreposicao', correct: false, hintLevel: 2, timeSec: 25 },
      { id: 'a3', ts: '2026-12-19T09:00:00.000Z', day: '2026-12-19', moduleId: 'sobreposicao_cancelar', mode: 'sobreposicao', correct: true, hintLevel: 1, timeSec: 18 }
    ],
    simulations: []
  };

  const mergedRes = resolveR1Sync({
    serverProgress: serverProg,
    clientProgress: clientOffline,
    nowIso: '2026-12-19T10:00:00.000Z'
  });
  assert.equal(mergedRes.skippedEmptyClient, false);
  assert.equal(mergedRes.merged, true);
  assert.equal(mergedRes.rev, 4);
  assert.equal(mergedRes.progress.totals.answered, 3);
  assert.equal(mergedRes.progress.totals.correct, 2);
  assert.equal(mergedRes.progress.totals.streakDays, 3);
  assert.equal(mergedRes.progress.simulations.length, 1);
});

test('Storage adapter persiste r1_progress isoladamente no disco local e no Supabase mockado', async () => {
  // 1) Disco local
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'r1-storage-test-'));
  try {
    const localStorage = createStorageAdapter({ dataDir: tmpDir, supabaseUrl: '', supabaseKey: '', isVercel: false });
    assert.equal(await localStorage.readR1Progress(), null);
    const saved = await localStorage.syncR1Progress((serverProgress) =>
      resolveR1Sync({
        serverProgress,
        clientProgress: {
          attempts: [{ id: 'loc1', ts: '2026-12-19T10:00:00.000Z', day: '2026-12-19', moduleId: 'simetria', mode: 'modulo', correct: true, hintLevel: 0, timeSec: 9 }]
        },
        nowIso: '2026-12-19T10:00:00.000Z'
      })
    );
    assert.equal(saved.progress.totals.answered, 1);
    const readBack = await localStorage.readR1Progress();
    assert.equal(readBack.totals.answered, 1);
    // Garante que painel-data.json não foi tocado
    assert.equal(await localStorage.readState(), null);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }

  // 2) Supabase mockado (chave r1_progress na tabela painel_store)
  const store = new Map();
  const mockFetch = async (url, init = {}) => {
    const method = (init.method || 'GET').toUpperCase();
    const u = new URL(url);
    if (method === 'GET') {
      const keyFilter = u.searchParams.get('key');
      const key = keyFilter ? keyFilter.replace(/^eq\./, '') : '';
      const row = store.get(key);
      return { ok: true, status: 200, text: async () => JSON.stringify(row ? [row] : []) };
    }
    if (method === 'POST') {
      const body = JSON.parse(init.body);
      store.set(body.key, body);
      return { ok: true, status: 201, text: async () => JSON.stringify([body]) };
    }
    if (method === 'PATCH') {
      const key = (u.searchParams.get('key') || '').replace(/^eq\./, '');
      const expectedRev = Number((u.searchParams.get('rev') || '').replace(/^eq\./, ''));
      const cur = store.get(key);
      if (!cur || Number(cur.rev) !== expectedRev) {
        return { ok: true, status: 200, text: async () => JSON.stringify([]) };
      }
      const body = JSON.parse(init.body);
      const updated = { ...cur, ...body };
      store.set(key, updated);
      return { ok: true, status: 200, text: async () => JSON.stringify([updated]) };
    }
    return { ok: false, status: 400, text: async () => 'bad' };
  };

  const cloudStorage = createStorageAdapter({
    supabaseUrl: 'https://fake.supabase.co',
    supabaseKey: 'sb_secret_test',
    isVercel: true,
    fetchImpl: mockFetch
  });

  await cloudStorage.syncR1Progress((serverProgress) =>
    resolveR1Sync({
      serverProgress,
      clientProgress: {
        attempts: [{ id: 'supa1', ts: '2026-12-19T10:00:00.000Z', day: '2026-12-19', moduleId: 'sobreposicao_cancelar', mode: 'sobreposicao', correct: true, hintLevel: 1, timeSec: 15 }]
      },
      nowIso: '2026-12-19T10:00:00.000Z'
    })
  );

  assert.ok(store.has(R1_PROGRESS_KEY));
  assert.equal(store.get(R1_PROGRESS_KEY).payload.totals.answered, 1);
  assert.equal(store.has('painel_state'), false);
});

test('Isolamento de autenticação: /api/r1/* é independente de APP_PASSWORD e suporta R1_PIN opcional', () => {
  const runMw = (mw, req) => {
    let calledNext = false;
    let statusCode = 200;
    let body = null;
    const res = {
      status(code) { statusCode = code; return this; },
      json(payload) { body = payload; return this; }
    };
    mw(req, res, () => { calledNext = true; });
    return { calledNext, statusCode, body };
  };

  // Caso 1: APP_PASSWORD ativo na Vercel, mas R1_PIN vazio -> /api/state bloqueado, /api/r1/* livre
  const authOpenR1 = createAuthHelper({ appPassword: 'segredo-painel', r1Pin: '', isVercel: true });
  const stateBlocked = runMw(authOpenR1.requireAuthMiddleware, { path: '/api/state', headers: {} });
  assert.equal(stateBlocked.calledNext, false);
  assert.equal(stateBlocked.statusCode, 401);

  const r1PassesMain = runMw(authOpenR1.requireAuthMiddleware, { path: '/api/r1/progress', headers: {} });
  assert.equal(r1PassesMain.calledNext, true);
  const r1PassesOwn = runMw(authOpenR1.requireR1AuthMiddleware, { path: '/api/r1/progress', headers: {} });
  assert.equal(r1PassesOwn.calledNext, true);

  // Caso 2: R1_PIN configurado -> /api/r1/* exige PIN, mas cookie do R-1 NUNCA libera /api/state!
  const authPinR1 = createAuthHelper({ appPassword: 'segredo-painel', r1Pin: '2468', isVercel: true });
  const r1Blocked = runMw(authPinR1.requireR1AuthMiddleware, { path: '/api/r1/progress', headers: {} });
  assert.equal(r1Blocked.calledNext, false);
  assert.equal(r1Blocked.statusCode, 401);

  let r1CookieHeader = '';
  authPinR1.issueR1SessionCookie({ secure: true, headers: {} }, {
    setHeader(k, v) { if (k === 'Set-Cookie') r1CookieHeader = v.split(';')[0]; }
  });
  const r1Allowed = runMw(authPinR1.requireR1AuthMiddleware, { path: '/api/r1/progress', headers: { cookie: r1CookieHeader } });
  assert.equal(r1Allowed.calledNext, true);

  const stateStillBlocked = runMw(authPinR1.requireAuthMiddleware, { path: '/api/state', headers: { cookie: r1CookieHeader } });
  assert.equal(stateStillBlocked.calledNext, false);
  assert.equal(stateStillBlocked.statusCode, 401);
});
