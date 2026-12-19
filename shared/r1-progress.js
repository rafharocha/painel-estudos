// Lógica compartilhada de normalização e merge do progresso do Treino R-1
// Funciona tanto no servidor (Node.js / Vercel + Supabase) quanto no navegador (offline-first).

export const R1_MODULE_IDS = [
  'simetria',
  'quantidade',
  'rotacao',
  'cores',
  'analogia',
  'sobreposicao_soma',
  'sobreposicao_cancelar',
  'sobreposicao_mista',
  'combinadas'
];

const MAX_ATTEMPTS = 500;
const MAX_SIMULATIONS = 60;
const MAX_PRACTICE_DAYS = 400;

function isValidIsoDay(day) {
  return typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day);
}

export function toIsoDay(dateOrIso = new Date()) {
  const d = dateOrIso instanceof Date ? dateOrIso : new Date(dateOrIso);
  if (Number.isNaN(d.getTime())) {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function createEmptyModuleStats() {
  return {
    answered: 0,
    correct: 0,
    hintsUsed: 0,
    recent: [],
    lastAt: null
  };
}

export function createEmptyR1Progress(nowIso = new Date().toISOString()) {
  const modules = {};
  for (const id of R1_MODULE_IDS) {
    modules[id] = createEmptyModuleStats();
  }
  return {
    v: 1,
    meta: {
      rev: 0,
      updatedAt: nowIso
    },
    profile: {
      dailyGoal: 10,
      hideTimerInSim: false
    },
    archived: {
      answered: 0,
      correct: 0,
      hintsUsed: 0,
      byModule: {}
    },
    practiceDays: [],
    attempts: [],
    simulations: [],
    totals: {
      answered: 0,
      correct: 0,
      hintsUsed: 0,
      streakDays: 0,
      bestStreakDays: 0,
      lastPracticeDay: null
    },
    modules
  };
}

function sanitizeAttempt(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = String(raw.id || '').trim().slice(0, 80);
  const moduleId = String(raw.moduleId || '').trim();
  if (!id || !R1_MODULE_IDS.includes(moduleId)) return null;
  const ts = typeof raw.ts === 'string' && !Number.isNaN(Date.parse(raw.ts))
    ? raw.ts
    : new Date().toISOString();
  const day = isValidIsoDay(raw.day) ? raw.day : toIsoDay(ts);
  const allowedModes = ['modulo', 'sobreposicao', 'diario', 'simulado'];
  const mode = allowedModes.includes(raw.mode) ? raw.mode : 'modulo';
  const hintLevel = Math.max(0, Math.min(3, Math.floor(Number(raw.hintLevel) || 0)));
  const timeSec = Math.max(0, Math.min(3600, Math.round(Number(raw.timeSec) || 0)));
  return {
    id,
    ts,
    day,
    moduleId,
    mode,
    correct: Boolean(raw.correct),
    hintLevel,
    timeSec
  };
}

function sanitizeSimulation(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = String(raw.id || '').trim().slice(0, 80);
  if (!id) return null;
  const ts = typeof raw.ts === 'string' && !Number.isNaN(Date.parse(raw.ts))
    ? raw.ts
    : new Date().toISOString();
  const day = isValidIsoDay(raw.day) ? raw.day : toIsoDay(ts);
  const total = Math.max(1, Math.min(100, Math.floor(Number(raw.total) || 40)));
  const correct = Math.max(0, Math.min(total, Math.floor(Number(raw.correct) || 0)));
  const durationSec = Math.max(0, Math.min(7200, Math.round(Number(raw.durationSec) || 0)));
  const timeLimitSec = Math.max(60, Math.min(7200, Math.round(Number(raw.timeLimitSec) || 1800)));
  const byModule = {};
  if (raw.byModule && typeof raw.byModule === 'object') {
    for (const modId of R1_MODULE_IDS) {
      const entry = raw.byModule[modId];
      if (!entry || typeof entry !== 'object') continue;
      const ans = Math.max(0, Math.min(100, Math.floor(Number(entry.answered) || 0)));
      const cor = Math.max(0, Math.min(ans, Math.floor(Number(entry.correct) || 0)));
      if (ans > 0) {
        byModule[modId] = { answered: ans, correct: cor };
      }
    }
  }
  return {
    id,
    ts,
    day,
    total,
    correct,
    durationSec,
    timeLimitSec,
    byModule
  };
}

function computeStreaks(sortedDays, todayDay) {
  if (!sortedDays.length) {
    return { streakDays: 0, bestStreakDays: 0, lastPracticeDay: null };
  }
  const dayToEpochDays = (iso) => {
    const [y, m, d] = iso.split('-').map(Number);
    return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  };

  let best = 1;
  let run = 1;
  for (let i = 1; i < sortedDays.length; i++) {
    const diff = dayToEpochDays(sortedDays[i]) - dayToEpochDays(sortedDays[i - 1]);
    if (diff === 1) {
      run += 1;
      if (run > best) best = run;
    } else if (diff > 1) {
      run = 1;
    }
  }

  const lastDay = sortedDays[sortedDays.length - 1];
  const gapToToday = dayToEpochDays(todayDay) - dayToEpochDays(lastDay);
  let currentStreak = 0;
  if (gapToToday <= 1) {
    currentStreak = 1;
    for (let i = sortedDays.length - 2; i >= 0; i--) {
      const diff = dayToEpochDays(sortedDays[i + 1]) - dayToEpochDays(sortedDays[i]);
      if (diff === 1) {
        currentStreak += 1;
      } else {
        break;
      }
    }
  }

  return {
    streakDays: currentStreak,
    bestStreakDays: best,
    lastPracticeDay: lastDay
  };
}

export function normalizeR1Progress(raw, { nowIso = new Date().toISOString() } = {}) {
  const base = createEmptyR1Progress(nowIso);
  if (!raw || typeof raw !== 'object') {
    return base;
  }

  const rev = Math.max(0, Math.floor(Number(raw.meta && raw.meta.rev) || 0));
  const updatedAt = (raw.meta && typeof raw.meta.updatedAt === 'string' && !Number.isNaN(Date.parse(raw.meta.updatedAt)))
    ? raw.meta.updatedAt
    : nowIso;

  const profile = {
    dailyGoal: Math.max(5, Math.min(60, Math.floor(Number(raw.profile && raw.profile.dailyGoal) || 10))),
    hideTimerInSim: Boolean(raw.profile && raw.profile.hideTimerInSim)
  };

  const archived = {
    answered: Math.max(0, Math.floor(Number(raw.archived && raw.archived.answered) || 0)),
    correct: Math.max(0, Math.floor(Number(raw.archived && raw.archived.correct) || 0)),
    hintsUsed: Math.max(0, Math.floor(Number(raw.archived && raw.archived.hintsUsed) || 0)),
    byModule: {}
  };
  if (raw.archived && raw.archived.byModule && typeof raw.archived.byModule === 'object') {
    for (const modId of R1_MODULE_IDS) {
      const entry = raw.archived.byModule[modId];
      if (!entry || typeof entry !== 'object') continue;
      archived.byModule[modId] = {
        answered: Math.max(0, Math.floor(Number(entry.answered) || 0)),
        correct: Math.max(0, Math.floor(Number(entry.correct) || 0)),
        hintsUsed: Math.max(0, Math.floor(Number(entry.hintsUsed) || 0))
      };
    }
  }

  // Deduplica tentativas por id e ordena cronologicamente
  const attemptsById = new Map();
  if (Array.isArray(raw.attempts)) {
    for (const item of raw.attempts) {
      const clean = sanitizeAttempt(item);
      if (clean && !attemptsById.has(clean.id)) {
        attemptsById.set(clean.id, clean);
      }
    }
  }
  let attempts = Array.from(attemptsById.values()).sort((a, b) => a.ts.localeCompare(b.ts));

  // Se exceder MAX_ATTEMPTS, arquiva os mais antigos sem perder estatísticas
  if (attempts.length > MAX_ATTEMPTS) {
    const overflow = attempts.slice(0, attempts.length - MAX_ATTEMPTS);
    attempts = attempts.slice(attempts.length - MAX_ATTEMPTS);
    for (const att of overflow) {
      archived.answered += 1;
      if (att.correct) archived.correct += 1;
      if (att.hintLevel > 0) archived.hintsUsed += 1;
      if (!archived.byModule[att.moduleId]) {
        archived.byModule[att.moduleId] = { answered: 0, correct: 0, hintsUsed: 0 };
      }
      archived.byModule[att.moduleId].answered += 1;
      if (att.correct) archived.byModule[att.moduleId].correct += 1;
      if (att.hintLevel > 0) archived.byModule[att.moduleId].hintsUsed += 1;
    }
  }

  // Deduplica simulados por id
  const simsById = new Map();
  if (Array.isArray(raw.simulations)) {
    for (const item of raw.simulations) {
      const clean = sanitizeSimulation(item);
      if (clean && !simsById.has(clean.id)) {
        simsById.set(clean.id, clean);
      }
    }
  }
  const simulations = Array.from(simsById.values())
    .sort((a, b) => a.ts.localeCompare(b.ts))
    .slice(-MAX_SIMULATIONS);

  // Dias de prática (união dos explícitos + derivados das tentativas/simulados)
  const daySet = new Set();
  if (Array.isArray(raw.practiceDays)) {
    for (const d of raw.practiceDays) {
      if (isValidIsoDay(d)) daySet.add(d);
    }
  }
  for (const att of attempts) daySet.add(att.day);
  for (const sim of simulations) daySet.add(sim.day);
  const practiceDays = Array.from(daySet).sort().slice(-MAX_PRACTICE_DAYS);

  // Recalcula métricas determinísticas a partir de archived + attempts
  const modules = {};
  for (const modId of R1_MODULE_IDS) {
    const archMod = archived.byModule[modId] || { answered: 0, correct: 0, hintsUsed: 0 };
    modules[modId] = {
      answered: archMod.answered,
      correct: archMod.correct,
      hintsUsed: archMod.hintsUsed,
      recent: [],
      lastAt: null
    };
  }

  let totalAnswered = archived.answered;
  let totalCorrect = archived.correct;
  let totalHintsUsed = archived.hintsUsed;

  for (const att of attempts) {
    totalAnswered += 1;
    if (att.correct) totalCorrect += 1;
    if (att.hintLevel > 0) totalHintsUsed += 1;

    const mod = modules[att.moduleId];
    if (mod) {
      mod.answered += 1;
      if (att.correct) mod.correct += 1;
      if (att.hintLevel > 0) mod.hintsUsed += 1;
      mod.recent.push(att.correct);
      if (mod.recent.length > 20) mod.recent.shift();
      mod.lastAt = att.ts;
    }
  }

  const todayDay = toIsoDay(nowIso);
  const streaks = computeStreaks(practiceDays, todayDay);

  return {
    v: 1,
    meta: { rev, updatedAt },
    profile,
    archived,
    practiceDays,
    attempts,
    simulations,
    totals: {
      answered: totalAnswered,
      correct: totalCorrect,
      hintsUsed: totalHintsUsed,
      ...streaks
    },
    modules
  };
}

export function isProgressEmpty(progress) {
  if (!progress || typeof progress !== 'object') return true;
  const ans = Number(progress.totals && progress.totals.answered) || 0;
  const attLen = Array.isArray(progress.attempts) ? progress.attempts.length : 0;
  const simLen = Array.isArray(progress.simulations) ? progress.simulations.length : 0;
  return ans === 0 && attLen === 0 && simLen === 0;
}

export function mergeR1Progress(serverRaw, clientRaw, { nowIso = new Date().toISOString() } = {}) {
  const server = serverRaw ? normalizeR1Progress(serverRaw, { nowIso }) : null;
  const client = clientRaw ? normalizeR1Progress(clientRaw, { nowIso }) : null;

  if (!server && !client) {
    return createEmptyR1Progress(nowIso);
  }
  if (!server) {
    return {
      ...client,
      meta: { rev: Math.max(1, client.meta.rev || 1), updatedAt: nowIso }
    };
  }
  if (!client) {
    return server;
  }

  // Perfil vence o mais recente (por updatedAt)
  const clientNewer = client.meta.updatedAt >= server.meta.updatedAt;
  const profile = clientNewer ? client.profile : server.profile;

  // Archived: pega o maior contador de cada métrica
  const archivedByModule = {};
  for (const modId of R1_MODULE_IDS) {
    const sMod = server.archived.byModule[modId] || { answered: 0, correct: 0, hintsUsed: 0 };
    const cMod = client.archived.byModule[modId] || { answered: 0, correct: 0, hintsUsed: 0 };
    const ans = Math.max(sMod.answered, cMod.answered);
    const cor = Math.min(ans, Math.max(sMod.correct, cMod.correct));
    const hints = Math.min(ans, Math.max(sMod.hintsUsed, cMod.hintsUsed));
    if (ans > 0) {
      archivedByModule[modId] = { answered: ans, correct: cor, hintsUsed: hints };
    }
  }
  const archived = {
    answered: Math.max(server.archived.answered, client.archived.answered),
    correct: Math.max(server.archived.correct, client.archived.correct),
    hintsUsed: Math.max(server.archived.hintsUsed, client.archived.hintsUsed),
    byModule: archivedByModule
  };

  // União de tentativas, simulados e dias
  const mergedRaw = {
    v: 1,
    meta: {
      rev: (server.meta.rev || 0) + 1,
      updatedAt: nowIso
    },
    profile,
    archived,
    practiceDays: [...server.practiceDays, ...client.practiceDays],
    attempts: [...server.attempts, ...client.attempts],
    simulations: [...server.simulations, ...client.simulations]
  };

  return normalizeR1Progress(mergedRaw, { nowIso });
}

export function resolveR1Sync({
  serverProgress,
  clientProgress,
  forceReplace = false,
  nowIso = new Date().toISOString()
}) {
  const serverNorm = serverProgress ? normalizeR1Progress(serverProgress, { nowIso }) : null;
  const clientNorm = clientProgress ? normalizeR1Progress(clientProgress, { nowIso }) : createEmptyR1Progress(nowIso);

  if (forceReplace) {
    const nextRev = (serverNorm ? serverNorm.meta.rev : 0) + 1;
    const replaced = {
      ...clientNorm,
      meta: { rev: nextRev, updatedAt: nowIso }
    };
    return {
      progress: replaced,
      rev: nextRev,
      merged: false,
      skippedEmptyClient: false
    };
  }

  // Protege contra um navegador recém-aberto/vazio sobrescrever dados do servidor
  if (serverNorm && !isProgressEmpty(serverNorm) && isProgressEmpty(clientNorm)) {
    return {
      progress: serverNorm,
      rev: serverNorm.meta.rev || 1,
      merged: false,
      skippedEmptyClient: true
    };
  }

  const merged = mergeR1Progress(serverNorm, clientNorm, { nowIso });
  const nextRev = Math.max((serverNorm ? serverNorm.meta.rev : 0) + 1, merged.meta.rev || 1);
  merged.meta.rev = nextRev;
  merged.meta.updatedAt = nowIso;

  return {
    progress: merged,
    rev: nextRev,
    merged: Boolean(serverNorm && !isProgressEmpty(serverNorm)),
    skippedEmptyClient: false
  };
}
