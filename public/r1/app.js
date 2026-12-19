// Aplicativo mobile-first "Treino R-1" — funciona offline + sincroniza com Supabase (/api/r1/progress)

import { renderCellSvg } from './r1-svg.js';
import { R1_MODULES, R1_MODULES_BY_ID, buildR1SessionPlan } from './r1-engine.js';

const LOCAL_STORAGE_KEY = 'treino_r1_progress_v1';
const SIM_TIME_LIMIT_SEC = 30 * 60; // 30 minutos (padrão R-1)

// =========================================================================
// ESTADO & PERSISTÊNCIA LOCAL + SUPABASE
// =========================================================================
function todayIsoDay() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function makeEmptyProgress() {
  const modules = {};
  for (const m of R1_MODULES) {
    modules[m.id] = { answered: 0, correct: 0, hintsUsed: 0, recent: [], lastAt: null };
  }
  return {
    v: 1,
    meta: { rev: 0, updatedAt: new Date().toISOString() },
    profile: { dailyGoal: 10, hideTimerInSim: false },
    archived: { answered: 0, correct: 0, hintsUsed: 0, byModule: {} },
    practiceDays: [],
    attempts: [],
    simulations: [],
    totals: { answered: 0, correct: 0, hintsUsed: 0, streakDays: 0, bestStreakDays: 0, lastPracticeDay: null },
    modules
  };
}

function loadLocalProgress() {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return makeEmptyProgress();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return makeEmptyProgress();
    const base = makeEmptyProgress();
    return {
      ...base,
      ...parsed,
      meta: { ...base.meta, ...(parsed.meta || {}) },
      profile: { ...base.profile, ...(parsed.profile || {}) },
      totals: { ...base.totals, ...(parsed.totals || {}) },
      modules: { ...base.modules, ...(parsed.modules || {}) },
      attempts: Array.isArray(parsed.attempts) ? parsed.attempts : [],
      simulations: Array.isArray(parsed.simulations) ? parsed.simulations : [],
      practiceDays: Array.isArray(parsed.practiceDays) ? parsed.practiceDays : []
    };
  } catch {
    return makeEmptyProgress();
  }
}

function saveLocalProgress(prog) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(prog));
  } catch {
    /* ignore quota errors */
  }
}

function recomputeLocalMetrics(prog) {
  const baseArch = prog.archived || { answered: 0, correct: 0, hintsUsed: 0, byModule: {} };
  const modules = {};
  for (const m of R1_MODULES) {
    const am = (baseArch.byModule && baseArch.byModule[m.id]) || { answered: 0, correct: 0, hintsUsed: 0 };
    modules[m.id] = {
      answered: Number(am.answered) || 0,
      correct: Number(am.correct) || 0,
      hintsUsed: Number(am.hintsUsed) || 0,
      recent: [],
      lastAt: null
    };
  }
  let answered = Number(baseArch.answered) || 0;
  let correct = Number(baseArch.correct) || 0;
  let hintsUsed = Number(baseArch.hintsUsed) || 0;

  const daySet = new Set(Array.isArray(prog.practiceDays) ? prog.practiceDays : []);
  for (const att of (prog.attempts || [])) {
    answered += 1;
    if (att.correct) correct += 1;
    if (att.hintLevel > 0) hintsUsed += 1;
    if (att.day) daySet.add(att.day);
    const mod = modules[att.moduleId];
    if (mod) {
      mod.answered += 1;
      if (att.correct) mod.correct += 1;
      if (att.hintLevel > 0) mod.hintsUsed += 1;
      mod.recent.push(Boolean(att.correct));
      if (mod.recent.length > 20) mod.recent.shift();
      mod.lastAt = att.ts;
    }
  }
  for (const sim of (prog.simulations || [])) {
    if (sim.day) daySet.add(sim.day);
  }

  const sortedDays = Array.from(daySet).sort();
  const toDays = (iso) => {
    const [y, m, d] = iso.split('-').map(Number);
    return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  };
  let best = sortedDays.length ? 1 : 0;
  let run = 1;
  for (let i = 1; i < sortedDays.length; i++) {
    if (toDays(sortedDays[i]) - toDays(sortedDays[i - 1]) === 1) {
      run += 1;
      if (run > best) best = run;
    } else {
      run = 1;
    }
  }
  let streak = 0;
  if (sortedDays.length) {
    const last = sortedDays[sortedDays.length - 1];
    if (toDays(todayIsoDay()) - toDays(last) <= 1) {
      streak = 1;
      for (let i = sortedDays.length - 2; i >= 0; i--) {
        if (toDays(sortedDays[i + 1]) - toDays(sortedDays[i]) === 1) streak += 1;
        else break;
      }
    }
  }

  prog.practiceDays = sortedDays;
  prog.modules = modules;
  prog.totals = {
    answered,
    correct,
    hintsUsed,
    streakDays: streak,
    bestStreakDays: best,
    lastPracticeDay: sortedDays[sortedDays.length - 1] || null
  };
  return prog;
}

const state = {
  tab: 'home',
  progress: recomputeLocalMetrics(loadLocalProgress()),
  syncStatus: 'idle', // idle | saving | ok | offline | pin
  storageBackend: 'cloud',
  syncTimer: null,
  session: null
};

// =========================================================================
// SINCRONIZAÇÃO COM SERVIDOR (SUPABASE / DISCO LOCAL)
// =========================================================================
function setSyncBadge(status, label) {
  state.syncStatus = status;
  const badge = document.getElementById('syncBadge');
  const txt = document.getElementById('syncText');
  const detail = document.getElementById('progSyncDetail');
  if (badge) {
    badge.className = `r1-sync-badge ${status}`;
  }
  if (txt) txt.textContent = label;
  if (detail) {
    const rev = state.progress.meta && state.progress.meta.rev ? ` · versão #${state.progress.meta.rev}` : '';
    const where = state.storageBackend === 'supabase' ? 'Supabase (nuvem)' : 'Servidor';
    if (status === 'ok') {
      detail.textContent = `Sincronizado com ${where}${rev}. Você pode abrir /r1 no celular ou no computador para acompanhar.`;
    } else if (status === 'saving') {
      detail.textContent = 'Salvando alterações na nuvem…';
    } else if (status === 'pin') {
      detail.textContent = 'Informe o PIN para ativar a sincronização na nuvem.';
    } else {
      detail.textContent = 'Modo offline: seu progresso continua salvo neste aparelho e será sincronizado assim que a internet voltar.';
    }
  }
}

async function syncWithServer({ pushLocal = true } = {}) {
  try {
    setSyncBadge('saving', 'Sincronizando…');
    const authRes = await fetch('/api/r1/auth/status', { credentials: 'same-origin' });
    if (authRes.ok) {
      const authData = await authRes.json();
      if (authData.storageBackend) state.storageBackend = authData.storageBackend;
      if (authData.pinRequired && !authData.authenticated) {
        setSyncBadge('pin', 'PIN necessário');
        document.getElementById('pinModal').classList.remove('hidden');
        return false;
      }
    }

    let res;
    if (pushLocal) {
      res = await fetch('/api/r1/progress/sync', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ progress: state.progress })
      });
    } else {
      res = await fetch('/api/r1/progress', { credentials: 'same-origin' });
    }

    if (res.status === 401) {
      setSyncBadge('pin', 'PIN necessário');
      document.getElementById('pinModal').classList.remove('hidden');
      return false;
    }

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const data = await res.json();
    if (data.storageBackend) state.storageBackend = data.storageBackend;
    if (data && data.progress) {
      state.progress = recomputeLocalMetrics(data.progress);
      saveLocalProgress(state.progress);
      renderHome();
      renderProgressView();
    }
    const label = state.storageBackend === 'supabase' ? 'Salvo na nuvem' : 'Sincronizado';
    setSyncBadge('ok', label);
    return true;
  } catch {
    setSyncBadge('offline', 'Offline (salvo aqui)');
    return false;
  }
}

function scheduleSync() {
  saveLocalProgress(state.progress);
  if (state.syncTimer) clearTimeout(state.syncTimer);
  state.syncTimer = setTimeout(() => {
    syncWithServer({ pushLocal: true });
  }, 600);
}

function recordAttempt({ moduleId, mode, correct, hintLevel, timeSec }) {
  const nowIso = new Date().toISOString();
  const att = {
    id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    ts: nowIso,
    day: todayIsoDay(),
    moduleId,
    mode,
    correct: Boolean(correct),
    hintLevel: Number(hintLevel) || 0,
    timeSec: Math.max(0, Math.round(Number(timeSec) || 0))
  };
  state.progress.attempts.push(att);
  state.progress.meta.updatedAt = nowIso;
  recomputeLocalMetrics(state.progress);
  scheduleSync();
}

function recordSimulation({ total, correct, durationSec, byModule }) {
  const nowIso = new Date().toISOString();
  state.progress.simulations.push({
    id: `sim_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    ts: nowIso,
    day: todayIsoDay(),
    total,
    correct,
    durationSec,
    timeLimitSec: SIM_TIME_LIMIT_SEC,
    byModule
  });
  state.progress.meta.updatedAt = nowIso;
  recomputeLocalMetrics(state.progress);
  scheduleSync();
}

// =========================================================================
// NAVEGAÇÃO ENTRE TELAS
// =========================================================================
function showView(viewId) {
  const shell = document.getElementById('app');
  const isQuiz = viewId === 'viewQuiz';
  shell.classList.toggle('in-quiz', isQuiz);

  document.querySelectorAll('.r1-view').forEach((el) => {
    el.classList.toggle('active', el.id === viewId);
  });

  const tabMap = { viewHome: 'home', viewProgress: 'progress', viewGuide: 'guide' };
  const activeTab = tabMap[viewId];
  if (activeTab) {
    state.tab = activeTab;
    document.querySelectorAll('.r1-nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === activeTab);
    });
  }

  window.scrollTo({ top: 0, behavior: 'instant' });
}

// =========================================================================
// RENDER: INÍCIO, EVOLUÇÃO E GUIA VISUAL
// =========================================================================
function formatAcc(correct, answered) {
  if (!answered) return 'Novo';
  return `${Math.round((correct / answered) * 100)}%`;
}

function accClass(correct, answered) {
  if (!answered) return '';
  const pct = (correct / answered) * 100;
  if (pct >= 75) return 'good';
  if (pct >= 50) return 'mid';
  return 'low';
}

function renderHome() {
  const today = todayIsoDay();
  const todayCount = (state.progress.attempts || []).filter((a) => a.day === today).length;
  const goal = (state.progress.profile && state.progress.profile.dailyGoal) || 10;

  document.getElementById('homeTodayCount').textContent = `${todayCount} / ${goal}`;
  const streak = state.progress.totals.streakDays || 0;
  document.getElementById('homeStreak').textContent = `${streak} ${streak === 1 ? 'dia' : 'dias'}`;
  const totAns = state.progress.totals.answered || 0;
  document.getElementById('homeAcc').textContent = totAns > 0
    ? `${Math.round((state.progress.totals.correct / totAns) * 100)}%`
    : '—';

  const container = document.getElementById('modulesList');
  container.innerHTML = R1_MODULES.map((mod) => {
    const st = (state.progress.modules && state.progress.modules[mod.id]) || { answered: 0, correct: 0 };
    const pct = st.answered > 0 ? Math.round((st.correct / st.answered) * 100) : 0;
    const barCls = accClass(st.correct, st.answered);
    const label = st.answered > 0 ? `${pct}% (${st.correct}/${st.answered})` : 'Começar';
    return `<button class="r1-module-card ${mod.focus ? 'is-focus' : ''}" data-module="${mod.id}" type="button">
      <div class="r1-module-ico">${mod.icon}</div>
      <div class="r1-module-body">
        <div class="r1-module-top">
          <span class="r1-module-title">${mod.order}. ${mod.title}</span>
          <span class="r1-module-tag">${mod.tag}</span>
        </div>
        <p class="r1-module-sub">${mod.subtitle}</p>
        <div class="r1-mini-bar-wrap">
          <div class="r1-mini-bar"><div class="r1-mini-bar-fill ${barCls}" style="width: ${st.answered > 0 ? Math.max(8, pct) : 0}%"></div></div>
          <span class="r1-mini-bar-lbl">${label}</span>
        </div>
      </div>
      <span class="r1-chevron">›</span>
    </button>`;
  }).join('');

  container.querySelectorAll('.r1-module-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      startSession({ mode: 'modulo', moduleId: btn.dataset.module, count: 8 });
    });
  });
}

function renderProgressView() {
  const t = state.progress.totals;
  document.getElementById('progTotalAnswered').textContent = String(t.answered || 0);
  document.getElementById('progAccuracy').textContent = t.answered > 0
    ? `${Math.round((t.correct / t.answered) * 100)}%`
    : '—';
  document.getElementById('progStreak').textContent = `${t.streakDays || 0} ${(t.streakDays || 0) === 1 ? 'dia' : 'dias'}`;
  document.getElementById('progBestStreak').textContent = `${t.bestStreakDays || 0} ${(t.bestStreakDays || 0) === 1 ? 'dia' : 'dias'}`;

  const modList = document.getElementById('progModulesList');
  modList.innerHTML = R1_MODULES.map((mod) => {
    const st = (state.progress.modules && state.progress.modules[mod.id]) || { answered: 0, correct: 0 };
    const pct = st.answered > 0 ? Math.round((st.correct / st.answered) * 100) : 0;
    const barCls = accClass(st.correct, st.answered);
    return `<div class="r1-prog-row">
      <div class="r1-prog-row-top">
        <strong>${mod.icon} ${mod.title}</strong>
        <span>${st.answered > 0 ? `${pct}% (${st.correct}/${st.answered})` : 'Ainda não praticou'}</span>
      </div>
      <div class="r1-mini-bar">
        <div class="r1-mini-bar-fill ${barCls}" style="width: ${st.answered > 0 ? Math.max(6, pct) : 0}%"></div>
      </div>
    </div>`;
  }).join('');

  const simsList = document.getElementById('progSimsList');
  const sims = [...(state.progress.simulations || [])].reverse();
  if (!sims.length) {
    simsList.innerHTML = '<p class="r1-muted-note">Nenhum simulado completo ainda. Quando se sentir confiante nos módulos, faça o Simulado de 40 questões!</p>';
  } else {
    simsList.innerHTML = sims.slice(0, 12).map((s) => {
      const mins = Math.floor((s.durationSec || 0) / 60);
      const secs = (s.durationSec || 0) % 60;
      const dateStr = s.day ? s.day.split('-').reverse().join('/') : '';
      const pct = Math.round((s.correct / Math.max(1, s.total)) * 100);
      return `<div class="r1-sim-item">
        <div>
          <strong>Simulado ${dateStr}</strong>
          <div class="r1-muted-note">Tempo: ${mins}min ${String(secs).padStart(2, '0')}s · ${pct}% de acerto</div>
        </div>
        <div class="r1-sim-score">${s.correct}/${s.total}</div>
      </div>`;
    }).join('');
  }
}

function renderXrayStripHtml(xray, title = 'Raio-X da Sobreposição') {
  if (!xray) return '';
  const op = xray.op;
  let legend = '';
  if (op === 'union') {
    legend = `
      <span class="r1-leg-item"><i class="r1-leg-dot" style="background:#2563eb"></i> Só na 1ª</span>
      <span class="r1-leg-item"><i class="r1-leg-dot" style="background:#ea580c"></i> Só na 2ª</span>
      <span class="r1-leg-item"><i class="r1-leg-dot" style="background:#059669"></i> Nas duas (fica!)</span>
    `;
  } else if (op === 'xor') {
    legend = `
      <span class="r1-leg-item"><i class="r1-leg-dot" style="background:#2563eb"></i> Só na 1ª (fica)</span>
      <span class="r1-leg-item"><i class="r1-leg-dot" style="background:#ea580c"></i> Só na 2ª (fica)</span>
      <span class="r1-leg-item"><i class="r1-leg-dot" style="background:#dc2626"></i> Repetiu → sumiu!</span>
    `;
  } else {
    legend = `
      <span class="r1-leg-item"><i class="r1-leg-dot" style="background:#059669"></i> Está nas 2 (fica!)</span>
      <span class="r1-leg-item"><i class="r1-leg-dot" style="background:#cbd5e1"></i> Só em 1 (some)</span>
    `;
  }

  return `<div class="r1-xray-panel">
    <div class="r1-xray-title">${title}</div>
    <div class="r1-xray-strip">
      <div class="r1-xray-slot">
        <div class="r1-xray-box">${renderCellSvg(xray.figA, { strokeColor: '#2563eb' })}</div>
        <span class="r1-xray-lbl">1ª fig</span>
      </div>
      <span class="r1-xray-op">+</span>
      <div class="r1-xray-slot">
        <div class="r1-xray-box">${renderCellSvg(xray.figB, { strokeColor: '#ea580c' })}</div>
        <span class="r1-xray-lbl">2ª fig</span>
      </div>
      <span class="r1-xray-op">=</span>
      <div class="r1-xray-slot">
        <div class="r1-xray-box">${renderCellSvg(xray.xrayCell)}</div>
        <span class="r1-xray-lbl">Raio-X</span>
      </div>
      <span class="r1-xray-op">→</span>
      <div class="r1-xray-slot">
        <div class="r1-xray-box is-result">${renderCellSvg(xray.resultCell)}</div>
        <span class="r1-xray-lbl">Certa</span>
      </div>
    </div>
    <div class="r1-xray-legend">${legend}</div>
  </div>`;
}

function renderGuideExamples() {
  const container = document.getElementById('guideXrayExamples');
  const examples = [
    {
      title: '1. Papel Manteiga (Soma / Juntar tudo)',
      desc: 'Tudo que está na 1ª figura + tudo que está na 2ª figura aparece junto na 3ª.',
      xray: {
        op: 'union',
        figA: { kind: 'strokes', template: 'box', strokes: ['top', 'left'] },
        figB: { kind: 'strokes', template: 'box', strokes: ['bottom', 'diag1'] },
        xrayCell: { kind: 'strokes', template: 'box', xray: { onlyA: ['top', 'left'], onlyB: ['bottom', 'diag1'], bothKeep: [] } },
        resultCell: { kind: 'strokes', template: 'box', strokes: ['top', 'left', 'bottom', 'diag1'] }
      }
    },
    {
      title: '2. Repetiu, Sumiu! (Cancelamento)',
      desc: 'O traço que aparece nas DUAS figuras (em vermelho com ×) se anula e desaparece!',
      xray: {
        op: 'xor',
        figA: { kind: 'strokes', template: 'box', strokes: ['top', 'hMid', 'left'] },
        figB: { kind: 'strokes', template: 'box', strokes: ['hMid', 'right'] },
        xrayCell: { kind: 'strokes', template: 'box', xray: { onlyA: ['top', 'left'], onlyB: ['right'], bothCancel: ['hMid'] } },
        resultCell: { kind: 'strokes', template: 'box', strokes: ['top', 'left', 'right'] }
      }
    },
    {
      title: '3. Só o Igual Fica (Em Comum)',
      desc: 'Só sobrevive na 3ª figura o traço que existia tanto na 1ª quanto na 2ª ao mesmo tempo.',
      xray: {
        op: 'intersect',
        figA: { kind: 'strokes', template: 'box', strokes: ['top', 'vMid', 'diag2'] },
        figB: { kind: 'strokes', template: 'box', strokes: ['vMid', 'bottom', 'left'] },
        xrayCell: { kind: 'strokes', template: 'box', xray: { bothKeep: ['vMid'], dropped: ['top', 'diag2', 'bottom', 'left'] } },
        resultCell: { kind: 'strokes', template: 'box', strokes: ['vMid'] }
      }
    }
  ];

  container.innerHTML = examples.map((ex) => `
    <div class="r1-guide-ex-card">
      <h4>${ex.title}</h4>
      <p>${ex.desc}</p>
      ${renderXrayStripHtml(ex.xray, 'Veja como funciona')}
    </div>
  `).join('');
}

// =========================================================================
// FLUXO DO EXERCÍCIO E SIMULADO
// =========================================================================
function clearSessionTimer() {
  if (state.session && state.session.timerInterval) {
    clearInterval(state.session.timerInterval);
    state.session.timerInterval = null;
  }
}

function startSession({ mode = 'modulo', moduleId = 'sobreposicao_soma', count = 10 } = {}) {
  clearSessionTimer();
  const items = buildR1SessionPlan({
    mode,
    moduleId,
    count,
    progress: state.progress
  });

  state.session = {
    mode,
    moduleId,
    isSimulado: mode === 'simulado',
    items,
    currentIdx: 0,
    startedAt: Date.now(),
    questionStartedAt: Date.now(),
    remainingSec: SIM_TIME_LIMIT_SEC,
    hideTimer: Boolean(state.progress.profile && state.progress.profile.hideTimerInSim),
    timerInterval: null,
    // Estado por questão
    answers: items.map(() => ({
      selectedIdx: null,
      confirmed: false,
      eliminated: new Set(),
      hintLevel: 0,
      timeSec: 0
    }))
  };

  if (state.session.isSimulado) {
    state.session.timerInterval = setInterval(() => {
      if (!state.session) return;
      state.session.remainingSec = Math.max(0, state.session.remainingSec - 1);
      updateTimerDisplay();
      if (state.session.remainingSec === 0) {
        finishSession();
      }
    }, 1000);
  }

  showView('viewQuiz');
  renderCurrentQuestion();
}

function updateTimerDisplay() {
  if (!state.session || !state.session.isSimulado) return;
  const txt = document.getElementById('quizTimerText');
  if (!txt) return;
  if (state.session.hideTimer) {
    txt.textContent = 'Oculto';
    return;
  }
  const m = Math.floor(state.session.remainingSec / 60);
  const s = state.session.remainingSec % 60;
  txt.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function renderBoardHtml(q) {
  let bannerText = '';
  if (q.readingDirection === 'row') bannerText = '➡️ Leia cada linha da esquerda para a direita';
  else if (q.readingDirection === 'col') bannerText = '⬇️ Leia cada coluna de cima para baixo';
  else if (q.readingDirection === 'pair') bannerText = '➡️ Compare a linha de cima e repita embaixo';
  else bannerText = '🪞 Observe o espelho nos 4 cantos do desenho';

  let boardHtml = '';
  if (q.layout === 'quadrant') {
    const flat = [...q.grid[0], ...q.grid[1]];
    boardHtml = `<div class="r1-quadrant-board">
      ${flat.map((cell) => `<div class="r1-quadrant-cell">${renderCellSvg(cell)}</div>`).join('')}
    </div>`;
  } else if (q.layout === 'pair2x2') {
    boardHtml = `<div class="r1-pair-board">
      ${q.grid.map((row) => `
        <div class="r1-pair-row">
          <div class="r1-matrix-cell">${renderCellSvg(row[0])}</div>
          <span class="r1-pair-arrow" aria-hidden="true">→</span>
          <div class="r1-matrix-cell ${row[1].missing ? 'is-missing' : ''}">${renderCellSvg(row[1])}</div>
        </div>
      `).join('')}
    </div>`;
  } else {
    const flat = q.grid.flat();
    boardHtml = `<div class="r1-matrix-3x3">
      ${flat.map((cell) => `<div class="r1-matrix-cell ${cell.missing ? 'is-missing' : ''}">${renderCellSvg(cell)}</div>`).join('')}
    </div>`;
  }

  return `<div class="r1-reading-banner">${bannerText}</div>${boardHtml}`;
}

function renderCurrentQuestion() {
  const sess = state.session;
  if (!sess) return;
  const item = sess.items[sess.currentIdx];
  const q = item.question;
  const ans = sess.answers[sess.currentIdx];
  const mod = R1_MODULES_BY_ID[item.moduleId];

  // Top bar
  document.getElementById('quizCounter').textContent = `Questão ${sess.currentIdx + 1} / ${sess.items.length}`;
  document.getElementById('quizTag').textContent = sess.isSimulado
    ? 'Simulado R-1'
    : (mod ? `${mod.icon} ${mod.shortTitle}` : 'Treino R-1');

  const pct = ((sess.currentIdx + 1) / sess.items.length) * 100;
  document.getElementById('quizProgressBar').style.width = `${pct}%`;

  const timerWrap = document.getElementById('quizTimerWrap');
  const quickGuideBtn = document.getElementById('btnQuickGuideInQuiz');
  const simNavBar = document.getElementById('simNavBar');
  const hintSection = document.getElementById('hintSection');

  if (sess.isSimulado) {
    timerWrap.classList.remove('hidden');
    quickGuideBtn.classList.add('hidden');
    simNavBar.classList.remove('hidden');
    hintSection.classList.add('hidden');
    updateTimerDisplay();
    const answeredCount = sess.answers.filter((a) => a.selectedIdx !== null).length;
    document.getElementById('btnSimMap').textContent = `Mapa (${answeredCount}/${sess.items.length})`;
    document.getElementById('btnSimPrev').disabled = sess.currentIdx === 0;
  } else {
    timerWrap.classList.add('hidden');
    quickGuideBtn.classList.remove('hidden');
    simNavBar.classList.add('hidden');
    hintSection.classList.remove('hidden');
  }

  document.getElementById('quizPrompt').textContent = q.prompt;

  // Board
  const boardWrap = document.getElementById('quizBoardWrap');
  boardWrap.innerHTML = renderBoardHtml(q);
  boardWrap.classList.remove('highlight-active', 'highlight-row', 'highlight-col');
  if (ans.hintLevel >= 1) {
    boardWrap.classList.add('highlight-active');
    if (q.readingDirection === 'row') boardWrap.classList.add('highlight-row');
    if (q.readingDirection === 'col') boardWrap.classList.add('highlight-col');
  }

  // Hints UI
  renderHintsUi();

  // Options UI
  renderOptionsUi();

  // Feedback & Footer
  renderFeedbackAndFooterUi();
}

function renderHintsUi() {
  const sess = state.session;
  if (!sess || sess.isSimulado) return;
  const q = sess.items[sess.currentIdx].question;
  const ans = sess.answers[sess.currentIdx];
  const btnHint = document.getElementById('btnHint');
  const hintBox = document.getElementById('hintBox');

  if (ans.confirmed) {
    btnHint.classList.add('hidden');
  } else {
    btnHint.classList.remove('hidden');
    if (ans.hintLevel === 0) {
      btnHint.textContent = '💡 Me ajude a ver a lógica (Dica 1/3)';
      btnHint.disabled = false;
    } else if (ans.hintLevel === 1) {
      btnHint.textContent = '🔎 Mostrar o segredo da regra (Dica 2/3)';
      btnHint.disabled = false;
    } else if (ans.hintLevel === 2) {
      btnHint.textContent = '✂️ Riscar 2 alternativas erradas (Dica 3/3)';
      btnHint.disabled = false;
    } else {
      btnHint.textContent = '✅ Todas as 3 dicas mostradas';
      btnHint.disabled = true;
    }
  }

  if (ans.hintLevel === 0) {
    hintBox.classList.add('hidden');
    hintBox.innerHTML = '';
  } else {
    const lines = [];
    for (let i = 0; i < ans.hintLevel; i++) {
      if (q.hints[i]) {
        lines.push(`<p class="r1-hint-item"><strong>Dica ${i + 1}:</strong> ${q.hints[i]}</p>`);
      }
    }
    hintBox.innerHTML = lines.join('');
    hintBox.classList.remove('hidden');
  }
}

function renderOptionsUi() {
  const sess = state.session;
  if (!sess) return;
  const q = sess.items[sess.currentIdx].question;
  const ans = sess.answers[sess.currentIdx];
  const container = document.getElementById('quizOptions');

  container.innerHTML = q.options.map((opt, idx) => {
    const classes = ['r1-option-card'];
    if (ans.selectedIdx === idx) classes.push('selected');
    if (ans.eliminated.has(idx) && !ans.confirmed) classes.push('eliminated');
    if (ans.confirmed && !sess.isSimulado) {
      if (idx === q.correctIndex) classes.push('is-correct');
      else if (idx === ans.selectedIdx) classes.push('is-wrong');
    }

    return `<div class="${classes.join(' ')}" data-idx="${idx}" role="button" tabindex="0" aria-label="Alternativa ${opt.letter}">
      <span class="r1-option-letter">${opt.letter}</span>
      ${!ans.confirmed ? `<button class="r1-option-elim-btn" data-elim="${idx}" type="button" title="Riscar ou desriscar alternativa ${opt.letter}" aria-label="Riscar alternativa ${opt.letter}">✕</button>` : ''}
      <div class="r1-option-figure">${renderCellSvg(opt.cell, { ariaLabel: `Alternativa ${opt.letter}` })}</div>
    </div>`;
  }).join('');

  container.querySelectorAll('.r1-option-card').forEach((card) => {
    const idx = Number(card.dataset.idx);
    card.addEventListener('click', (ev) => {
      if (ev.target && ev.target.closest('.r1-option-elim-btn')) return;
      if (ans.confirmed && !sess.isSimulado) return;
      if (ans.eliminated.has(idx)) {
        ans.eliminated.delete(idx);
      }
      ans.selectedIdx = idx;
      if (sess.isSimulado) {
        const answeredCount = sess.answers.filter((a) => a.selectedIdx !== null).length;
        document.getElementById('btnSimMap').textContent = `Mapa (${answeredCount}/${sess.items.length})`;
      }
      renderOptionsUi();
      renderFeedbackAndFooterUi();
    });
  });

  container.querySelectorAll('.r1-option-elim-btn').forEach((btn) => {
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const idx = Number(btn.dataset.elim);
      if (ans.eliminated.has(idx)) {
        ans.eliminated.delete(idx);
      } else {
        ans.eliminated.add(idx);
        if (ans.selectedIdx === idx) ans.selectedIdx = null;
      }
      renderOptionsUi();
      renderFeedbackAndFooterUi();
    });
  });
}

function renderFeedbackAndFooterUi() {
  const sess = state.session;
  if (!sess) return;
  const q = sess.items[sess.currentIdx].question;
  const ans = sess.answers[sess.currentIdx];

  const feedbackBox = document.getElementById('feedbackBox');
  const btnConfirm = document.getElementById('btnConfirmAnswer');
  const btnNext = document.getElementById('btnNextQuestion');

  if (sess.isSimulado) {
    feedbackBox.classList.add('hidden');
    btnConfirm.classList.add('hidden');
    btnNext.classList.remove('hidden');
    const isLast = sess.currentIdx === sess.items.length - 1;
    btnNext.textContent = isLast ? '✅ Finalizar e ver resultado' : 'Próxima questão →';
    return;
  }

  if (!ans.confirmed) {
    feedbackBox.classList.add('hidden');
    btnNext.classList.add('hidden');
    btnConfirm.classList.remove('hidden');
    if (ans.selectedIdx === null) {
      btnConfirm.disabled = true;
      btnConfirm.textContent = 'Toque em uma figura acima';
    } else {
      btnConfirm.disabled = false;
      btnConfirm.textContent = `Confirmar alternativa ${q.options[ans.selectedIdx].letter}`;
    }
    return;
  }

  // Confirmada em modo treino: exibe feedback acolhedor + explicação visual / Raio-X
  const isCorrect = ans.selectedIdx === q.correctIndex;
  feedbackBox.className = `r1-feedback-box ${isCorrect ? 'ok' : 'review'}`;
  const headText = isCorrect
    ? `✅ Muito bem! Alternativa ${q.correctLetter} correta!`
    : `💛 Quase lá! A resposta certa era a ${q.correctLetter}. Veja o porquê:`;

  const stepsHtml = Array.isArray(q.explanation.steps) && q.explanation.steps.length
    ? `<ul class="r1-feedback-steps">${q.explanation.steps.map((s) => `<li>${s}</li>`).join('')}</ul>`
    : '';

  const xrayHtml = q.explanation.xray
    ? renderXrayStripHtml(q.explanation.xray, 'Raio-X da última linha')
    : '';

  feedbackBox.innerHTML = `
    <div class="r1-feedback-head">${headText}</div>
    <p class="r1-feedback-summary"><strong>${q.explanation.title}:</strong> ${q.explanation.summary}</p>
    ${stepsHtml}
    ${xrayHtml}
  `;
  feedbackBox.classList.remove('hidden');

  btnConfirm.classList.add('hidden');
  btnNext.classList.remove('hidden');
  const isLast = sess.currentIdx === sess.items.length - 1;
  btnNext.textContent = isLast ? '🎉 Ver resumo do treino' : 'Próxima questão →';
}

function handleHintClick() {
  const sess = state.session;
  if (!sess || sess.isSimulado) return;
  const q = sess.items[sess.currentIdx].question;
  const ans = sess.answers[sess.currentIdx];
  if (ans.confirmed || ans.hintLevel >= 3) return;

  ans.hintLevel += 1;

  // Dica 1: acende destaque de direção de leitura na matriz
  if (ans.hintLevel === 1) {
    const boardWrap = document.getElementById('quizBoardWrap');
    boardWrap.classList.add('highlight-active');
    if (q.readingDirection === 'row') boardWrap.classList.add('highlight-row');
    if (q.readingDirection === 'col') boardWrap.classList.add('highlight-col');
  }

  // Dica 3: risca automaticamente 2 alternativas erradas ainda não riscadas
  if (ans.hintLevel === 3) {
    const wrongIndices = q.options
      .map((_, i) => i)
      .filter((i) => i !== q.correctIndex && !ans.eliminated.has(i));
    let added = 0;
    for (const wi of wrongIndices) {
      if (added >= 2) break;
      ans.eliminated.add(wi);
      if (ans.selectedIdx === wi) ans.selectedIdx = null;
      added += 1;
    }
    renderOptionsUi();
    renderFeedbackAndFooterUi();
  }

  renderHintsUi();
}

function handleConfirmAnswer() {
  const sess = state.session;
  if (!sess || sess.isSimulado) return;
  const item = sess.items[sess.currentIdx];
  const q = item.question;
  const ans = sess.answers[sess.currentIdx];
  if (ans.confirmed || ans.selectedIdx === null) return;

  ans.confirmed = true;
  ans.timeSec = Math.max(1, Math.round((Date.now() - sess.questionStartedAt) / 1000));
  const isCorrect = ans.selectedIdx === q.correctIndex;

  recordAttempt({
    moduleId: item.moduleId,
    mode: sess.mode,
    correct: isCorrect,
    hintLevel: ans.hintLevel,
    timeSec: ans.timeSec
  });

  renderHintsUi();
  renderOptionsUi();
  renderFeedbackAndFooterUi();

  // Rola suavemente até o Raio-X / explicação no celular
  const fb = document.getElementById('feedbackBox');
  if (fb) fb.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function handleNextQuestion() {
  const sess = state.session;
  if (!sess) return;
  if (sess.currentIdx < sess.items.length - 1) {
    sess.currentIdx += 1;
    sess.questionStartedAt = Date.now();
    renderCurrentQuestion();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } else {
    finishSession();
  }
}

function finishSession() {
  const sess = state.session;
  if (!sess) return;
  clearSessionTimer();

  const durationSec = Math.max(1, Math.round((Date.now() - sess.startedAt) / 1000));
  const byModule = {};
  let correctCount = 0;

  sess.items.forEach((item, i) => {
    const ans = sess.answers[i];
    const isCorrect = ans.selectedIdx === item.question.correctIndex;
    if (isCorrect) correctCount += 1;
    if (!byModule[item.moduleId]) byModule[item.moduleId] = { answered: 0, correct: 0 };
    byModule[item.moduleId].answered += 1;
    if (isCorrect) byModule[item.moduleId].correct += 1;

    // No simulado, grava cada tentativa no encerramento
    if (sess.isSimulado) {
      recordAttempt({
        moduleId: item.moduleId,
        mode: 'simulado',
        correct: isCorrect,
        hintLevel: 0,
        timeSec: Math.round(durationSec / sess.items.length)
      });
    }
  });

  if (sess.isSimulado) {
    recordSimulation({
      total: sess.items.length,
      correct: correctCount,
      durationSec,
      byModule
    });
  }

  const total = sess.items.length;
  const pct = Math.round((correctCount / Math.max(1, total)) * 100);
  const mins = Math.floor(durationSec / 60);
  const secs = durationSec % 60;

  let emoji = '🌟';
  let msg = 'Excelente! Seu olho já está reconhecendo os padrões com muita facilidade.';
  if (pct < 50) {
    emoji = '💪';
    msg = 'Ótimo treino! Cada prancha feita ajuda o cérebro a enxergar a lógica mais rápido. Vale repetir com calma usando as dicas!';
  } else if (pct < 80) {
    emoji = '👏';
    msg = 'Muito bom progresso! Veja abaixo quais padrões você já dominou e qual vale reforçar mais um pouquinho.';
  }

  const breakdownHtml = Object.entries(byModule)
    .sort((a, b) => (a[1].correct / a[1].answered) - (b[1].correct / b[1].answered))
    .map(([modId, st]) => {
      const m = R1_MODULES_BY_ID[modId];
      const mpct = Math.round((st.correct / st.answered) * 100);
      const cls = accClass(st.correct, st.answered);
      return `<div class="r1-prog-row">
        <div class="r1-prog-row-top">
          <strong>${m ? `${m.icon} ${m.title}` : modId}</strong>
          <span>${st.correct}/${st.answered} (${mpct}%)</span>
        </div>
        <div class="r1-mini-bar"><div class="r1-mini-bar-fill ${cls}" style="width: ${Math.max(8, mpct)}%"></div></div>
      </div>`;
    }).join('');

  const weakestMod = Object.entries(byModule)
    .sort((a, b) => (a[1].correct / a[1].answered) - (b[1].correct / b[1].answered))[0];

  const summaryCard = document.getElementById('summaryCard');
  summaryCard.innerHTML = `
    <div class="r1-summary-emoji">${emoji}</div>
    <h2>${sess.isSimulado ? 'Simulado R-1 Concluído!' : 'Treino Concluído!'}</h2>
    <div class="r1-summary-score">${correctCount} / ${total}</div>
    <p class="r1-summary-msg">${pct}% de acerto · Tempo: ${mins}min ${String(secs).padStart(2, '0')}s<br/>${msg}</p>
    <div class="r1-summary-breakdown">
      <h3>Desempenho por padrão</h3>
      ${breakdownHtml}
    </div>
    <div class="r1-summary-actions">
      ${weakestMod ? `<button id="btnSummaryPracticeWeak" class="r1-btn r1-btn-primary r1-btn-lg" type="button">🔁 Treinar mais: ${R1_MODULES_BY_ID[weakestMod[0]]?.shortTitle || 'Padrão'}</button>` : ''}
      <button id="btnSummaryHome" class="r1-btn r1-btn-outline r1-btn-lg" type="button">🏠 Voltar ao Início</button>
    </div>
  `;

  if (weakestMod) {
    document.getElementById('btnSummaryPracticeWeak').addEventListener('click', () => {
      startSession({ mode: 'modulo', moduleId: weakestMod[0], count: 8 });
    });
  }
  document.getElementById('btnSummaryHome').addEventListener('click', () => {
    state.session = null;
    renderHome();
    renderProgressView();
    showView('viewHome');
  });

  state.session = null;
  renderHome();
  renderProgressView();
  showView('viewSummary');
}

function openSimMapModal() {
  const sess = state.session;
  if (!sess || !sess.isSimulado) return;
  const grid = document.getElementById('simMapGrid');
  grid.innerHTML = sess.items.map((_, idx) => {
    const answered = sess.answers[idx].selectedIdx !== null;
    const cls = ['r1-sim-map-btn'];
    if (answered) cls.push('answered');
    if (idx === sess.currentIdx) cls.push('current');
    return `<button class="${cls.join(' ')}" data-jump="${idx}" type="button">${idx + 1}</button>`;
  }).join('');

  grid.querySelectorAll('.r1-sim-map-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      sess.currentIdx = Number(btn.dataset.jump);
      document.getElementById('simMapModal').classList.add('hidden');
      renderCurrentQuestion();
    });
  });

  document.getElementById('simMapModal').classList.remove('hidden');
}

// =========================================================================
// INICIALIZAÇÃO E EVENTOS
// =========================================================================
function bindEvents() {
  // Bottom nav
  document.querySelectorAll('.r1-nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      if (tab === 'home') {
        renderHome();
        showView('viewHome');
      } else if (tab === 'progress') {
        renderProgressView();
        showView('viewProgress');
      } else if (tab === 'guide') {
        showView('viewGuide');
      }
    });
  });

  // Home CTA buttons
  document.getElementById('btnStartSobreposicao').addEventListener('click', () => {
    startSession({ mode: 'sobreposicao', count: 10 });
  });
  document.getElementById('btnStartDaily').addEventListener('click', () => {
    startSession({ mode: 'diario', count: 10 });
  });
  document.getElementById('btnStartSimulado').addEventListener('click', () => {
    startSession({ mode: 'simulado', count: 40 });
  });
  document.getElementById('btnOpenGuideCard').addEventListener('click', () => {
    showView('viewGuide');
  });
  document.getElementById('btnGuideGoPractice').addEventListener('click', () => {
    startSession({ mode: 'sobreposicao', count: 10 });
  });

  // Progress view buttons
  document.getElementById('btnTrainWeakest').addEventListener('click', () => {
    startSession({ mode: 'diario', count: 10 });
  });
  document.getElementById('btnManualSync').addEventListener('click', () => {
    syncWithServer({ pushLocal: true });
  });

  // Quiz buttons
  document.getElementById('btnExitQuiz').addEventListener('click', () => {
    const sess = state.session;
    if (sess && sess.isSimulado) {
      const ok = window.confirm('Deseja sair do simulado sem finalizar?');
      if (!ok) return;
    }
    clearSessionTimer();
    state.session = null;
    renderHome();
    renderProgressView();
    showView('viewHome');
  });

  document.getElementById('btnHint').addEventListener('click', handleHintClick);
  document.getElementById('btnConfirmAnswer').addEventListener('click', handleConfirmAnswer);
  document.getElementById('btnNextQuestion').addEventListener('click', handleNextQuestion);

  document.getElementById('btnToggleTimerVis').addEventListener('click', () => {
    if (!state.session) return;
    state.session.hideTimer = !state.session.hideTimer;
    state.progress.profile.hideTimerInSim = state.session.hideTimer;
    scheduleSync();
    updateTimerDisplay();
  });

  document.getElementById('btnSimPrev').addEventListener('click', () => {
    if (!state.session || state.session.currentIdx === 0) return;
    state.session.currentIdx -= 1;
    renderCurrentQuestion();
  });
  document.getElementById('btnSimMap').addEventListener('click', openSimMapModal);
  document.getElementById('btnSimFinish').addEventListener('click', () => {
    if (!state.session) return;
    const unanswered = state.session.answers.filter((a) => a.selectedIdx === null).length;
    if (unanswered > 0) {
      const ok = window.confirm(`Ainda faltam ${unanswered} questão(ões) sem resposta. Deseja finalizar mesmo assim?`);
      if (!ok) return;
    }
    finishSession();
  });
  document.getElementById('btnCloseSimMap').addEventListener('click', () => {
    document.getElementById('simMapModal').classList.add('hidden');
  });

  // Quick guide modal
  document.getElementById('btnQuickGuideInQuiz').addEventListener('click', () => {
    document.getElementById('quickGuideModal').classList.remove('hidden');
  });
  document.getElementById('btnCloseQuickGuide').addEventListener('click', () => {
    document.getElementById('quickGuideModal').classList.add('hidden');
  });

  // Fechar modais tocando no fundo
  ['simMapModal', 'quickGuideModal'].forEach((id) => {
    const el = document.getElementById(id);
    el.addEventListener('click', (ev) => {
      if (ev.target === el) el.classList.add('hidden');
    });
  });

  // Optional PIN form
  document.getElementById('pinForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const pinInput = document.getElementById('pinInput');
    const pinErr = document.getElementById('pinError');
    pinErr.classList.add('hidden');
    try {
      const res = await fetch('/api/r1/auth/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: pinInput.value })
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        pinErr.textContent = data.error || 'PIN incorreto.';
        pinErr.classList.remove('hidden');
        return;
      }
      pinInput.value = '';
      document.getElementById('pinModal').classList.add('hidden');
      syncWithServer({ pushLocal: true });
    } catch {
      pinErr.textContent = 'Sem conexão com o servidor.';
      pinErr.classList.remove('hidden');
    }
  });

  // Sincroniza quando volta a ficar online
  window.addEventListener('online', () => {
    syncWithServer({ pushLocal: true });
  });
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/r1/sw.js', { scope: '/r1/' }).catch(() => {});
  }
}

function init() {
  bindEvents();
  renderHome();
  renderProgressView();
  renderGuideExamples();
  registerServiceWorker();
  syncWithServer({ pushLocal: true });
}

init();
