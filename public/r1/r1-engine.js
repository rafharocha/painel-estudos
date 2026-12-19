// Motor procedural determinístico de questões no estilo Teste R-1
// Gera pranchas inéditas com gabarito 100% verificado, 6 alternativas visualmente distintas,
// dicas progressivas em 3 níveis e dados de Raio-X visual para sobreposição de traços.

import { STROKE_TEMPLATES, getCellVisualSignature } from './r1-svg.js';

export const R1_MODULES = [
  {
    id: 'simetria',
    order: 1,
    title: 'Completar o Desenho',
    shortTitle: 'Simetria',
    subtitle: 'Espelho e continuidade de linhas — ótimo para aquecer!',
    tag: 'Aquecimento',
    focus: false,
    icon: '🧩'
  },
  {
    id: 'quantidade',
    order: 2,
    title: 'Contar e Avançar',
    shortTitle: 'Quantidade',
    subtitle: 'Bolinhas, barras e elementos que aumentam ou diminuem.',
    tag: 'Base',
    focus: false,
    icon: '🔢'
  },
  {
    id: 'rotacao',
    order: 3,
    title: 'Giro e Direção',
    shortTitle: 'Rotação',
    subtitle: 'Figuras que giram no sentido do relógio ou ao contrário.',
    tag: 'Base',
    focus: false,
    icon: '🔄'
  },
  {
    id: 'cores',
    order: 4,
    title: 'Cores e Listras',
    shortTitle: 'Cores',
    subtitle: 'Troca entre branco, preto e listrado sem se confundir.',
    tag: 'Base',
    focus: false,
    icon: '🎨'
  },
  {
    id: 'analogia',
    order: 5,
    title: 'Analogias (2×2)',
    shortTitle: 'Analogia',
    subtitle: '"O que mudou em cima precisa mudar igual embaixo."',
    tag: 'Clássico R-1',
    focus: false,
    icon: '⚖️'
  },
  {
    id: 'sobreposicao_soma',
    order: 6,
    title: 'Sobreposição 1: Papel Manteiga',
    shortTitle: 'Sobrep. Soma',
    subtitle: 'Juntar os traços da 1ª figura com os da 2ª figura.',
    tag: 'Foco Especial',
    focus: true,
    icon: '➕'
  },
  {
    id: 'sobreposicao_cancelar',
    order: 7,
    title: 'Sobreposição 2: Repetiu, Sumiu!',
    shortTitle: 'Sobrep. Cancela',
    subtitle: 'Traço repetido nas duas figuras se anula e desaparece.',
    tag: 'Foco Especial',
    focus: true,
    icon: '✨'
  },
  {
    id: 'sobreposicao_mista',
    order: 8,
    title: 'Sobreposição 3: Igual Fica & Mista',
    shortTitle: 'Sobrep. Mista',
    subtitle: 'Descubra na 1ª linha se somou, cancelou ou ficou só o igual.',
    tag: 'Foco Especial',
    focus: true,
    icon: '🔎'
  },
  {
    id: 'combinadas',
    order: 9,
    title: 'Desafio R-1 (2 Regras)',
    shortTitle: '2 Regras',
    subtitle: 'Resolva um detalhe de cada vez e risque as erradas.',
    tag: 'Nível Prova',
    focus: false,
    icon: '🏆'
  }
];

export const R1_MODULES_BY_ID = Object.fromEntries(R1_MODULES.map((m) => [m.id, m]));

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

// PRNG simples opcional (se seed for passada, torna geração reproduzível em testes)
function createRng(seed = null) {
  if (seed === null || seed === undefined) {
    return () => Math.random();
  }
  let s = (Number(seed) >>> 0) || 123456789;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function pick(arr, rng) {
  return arr[Math.floor(rng() * arr.length)];
}

function shuffle(arr, rng) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function sampleN(arr, n, rng) {
  return shuffle(arr, rng).slice(0, Math.min(n, arr.length));
}

function buildUniqueOptions(correctCell, candidateDistractors, rng, totalOptions = 6) {
  const seen = new Set([getCellVisualSignature(correctCell)]);
  const chosen = [];

  for (const cand of candidateDistractors) {
    if (!cand) continue;
    const sig = getCellVisualSignature(cand);
    if (seen.has(sig)) continue;
    seen.add(sig);
    chosen.push(cand);
    if (chosen.length >= totalOptions - 1) break;
  }

  const all = shuffle([
    { cell: correctCell, isCorrect: true },
    ...chosen.map((cell) => ({ cell, isCorrect: false }))
  ], rng);

  let correctIndex = 0;
  const options = all.map((entry, idx) => {
    if (entry.isCorrect) correctIndex = idx;
    return {
      letter: OPTION_LETTERS[idx] || String(idx + 1),
      cell: entry.cell
    };
  });

  return {
    options,
    correctIndex,
    correctLetter: options[correctIndex].letter
  };
}

// =========================================================================
// MÓDULO 1: SIMETRIA E CONTINUIDADE (COMPLETAR O DESENHO 2×2)
// =========================================================================
function generateSimetria(rng) {
  const patterns = ['concentric', 'diamond_frame', 'stripes_corner', 'cross_frame', 'petals'];
  const pattern = pick(patterns, rng);
  const variant = rng() < 0.5 ? 0 : 1;
  const invertFill = false;

  const tl = { kind: 'symtile', pattern, corner: 'TL', variant, invertFill };
  const tr = { kind: 'symtile', pattern, corner: 'TR', variant, invertFill };
  const bl = { kind: 'symtile', pattern, corner: 'BL', variant, invertFill };
  const answer = { kind: 'symtile', pattern, corner: 'BR', variant, invertFill };

  const otherPatterns = patterns.filter((p) => p !== pattern);
  const distractors = [
    { kind: 'symtile', pattern, corner: 'TL', variant, invertFill },
    { kind: 'symtile', pattern, corner: 'TR', variant, invertFill },
    { kind: 'symtile', pattern, corner: 'BL', variant, invertFill },
    { kind: 'symtile', pattern, corner: 'BR', variant: variant === 0 ? 1 : 0, invertFill },
    { kind: 'symtile', pattern, corner: 'BR', variant, invertFill: true },
    { kind: 'symtile', pattern, corner: 'TL', variant, invertFill: true },
    { kind: 'symtile', pattern: pick(otherPatterns, rng), corner: 'BR', variant, invertFill }
  ];

  const { options, correctIndex, correctLetter } = buildUniqueOptions(answer, distractors, rng, 6);

  return {
    moduleId: 'simetria',
    layout: 'quadrant',
    readingDirection: 'quadrant',
    prompt: 'Qual peça completa o desenho grande formando um padrão simétrico?',
    grid: [
      [tl, tr],
      [bl, { missing: true }]
    ],
    options,
    correctIndex,
    correctLetter,
    hints: [
      'Olhe para o centro do desenho grande: as linhas que saem da peça de cima e da peça da esquerda precisam continuar encaixando certinho no canto que falta.',
      'A peça que falta (canto inferior direito) é o espelho exato da peça de cima à direita — virada de cabeça para baixo!',
      'Já riscamos 2 peças que apontam para o lado errado. Compare o encaixe das linhas no canto superior esquerdo da peça.'
    ],
    explanation: {
      title: 'Espelho nos 4 cantos',
      summary: 'O desenho inteiro é simétrico a partir do centro. As linhas da peça de cima e da peça da esquerda precisam continuar sem quebrar na peça do canto inferior direito.',
      steps: [
        'Observe onde as linhas encostam na borda esquerda e na borda de cima do espaço com "?".',
        'Só a alternativa correta continua essas linhas apontando para o centro do quadrado grande e com o mesmo preenchimento.'
      ]
    }
  };
}

// =========================================================================
// MÓDULO 2: QUANTIDADE E PROGRESSÃO
// =========================================================================
function generateQuantidade(rng) {
  const mode = pick(['inc_row', 'dec_row', 'bars_row', 'inc_col'], rng);
  const shapes = ['circle', 'square', 'triangle', 'diamond'];
  const fills = ['black', 'white', 'striped'];

  let grid;
  let answer;
  let distractors = [];
  let readingDirection = 'row';
  let stepDesc = '';
  let hint1 = '';
  let hint2 = '';

  if (mode === 'bars_row') {
    const startCounts = shuffle([1, 2, 3], rng);
    const step = pick([1, 2], rng);
    const orientation = pick(['vertical', 'horizontal'], rng);
    const fill = pick(['black', 'striped'], rng);
    grid = startCounts.map((s, r) => [
      { kind: 'count', layout: 'bars', orientation, fill, count: s },
      { kind: 'count', layout: 'bars', orientation, fill, count: s + step },
      r === 2 ? { missing: true } : { kind: 'count', layout: 'bars', orientation, fill, count: s + step * 2 }
    ]);
    const targetCount = startCounts[2] + step * 2;
    answer = { kind: 'count', layout: 'bars', orientation, fill, count: targetCount };
    const altOri = orientation === 'vertical' ? 'horizontal' : 'vertical';
    const altFill = fill === 'black' ? 'white' : 'black';
    distractors = [
      { kind: 'count', layout: 'bars', orientation, fill, count: Math.max(1, targetCount - 1) },
      { kind: 'count', layout: 'bars', orientation, fill, count: Math.min(9, targetCount + 1) },
      { kind: 'count', layout: 'bars', orientation, fill, count: Math.max(1, targetCount - 2) },
      { kind: 'count', layout: 'bars', orientation: altOri, fill, count: targetCount },
      { kind: 'count', layout: 'bars', orientation, fill: altFill, count: targetCount },
      { kind: 'count', layout: 'bars', orientation, fill, count: startCounts[2] + 1 },
      { kind: 'count', layout: 'bars', orientation: altOri, fill, count: Math.max(1, targetCount - 1) }
    ];
    stepDesc = `Em cada linha (da esquerda para a direita), aumentam sempre +${step} barra${step > 1 ? 's' : ''}. Na última linha: ${startCounts[2]} → ${startCounts[2] + step} → ${targetCount}.`;
    hint1 = 'Olhe cada linha da esquerda para a direita (→) e conte quantas barras aparecem em cada quadro.';
    hint2 = `De um quadro para o seguinte, sempre entram +${step} barra${step > 1 ? 's' : ''} na mesma direção (${orientation === 'vertical' ? 'em pé' : 'deitadas'}).`;
  } else if (mode === 'dec_row') {
    const rowShapes = sampleN(shapes, 3, rng);
    const fill = pick(fills, rng);
    const starts = shuffle([4, 5, 6], rng);
    const step = pick([1, 2], rng);
    grid = [0, 1, 2].map((r) => {
      const s = Math.max(step * 2 + 1, starts[r]);
      return [
        { kind: 'count', shape: rowShapes[r], fill, count: s },
        { kind: 'count', shape: rowShapes[r], fill, count: s - step },
        r === 2 ? { missing: true } : { kind: 'count', shape: rowShapes[r], fill, count: s - step * 2 }
      ];
    });
    const lastStart = Math.max(step * 2 + 1, starts[2]);
    const targetCount = lastStart - step * 2;
    answer = { kind: 'count', shape: rowShapes[2], fill, count: targetCount };
    const altFill = fills.find((f) => f !== fill);
    distractors = [
      { kind: 'count', shape: rowShapes[2], fill, count: Math.min(9, targetCount + 1) },
      { kind: 'count', shape: rowShapes[2], fill, count: Math.min(9, targetCount + 2) },
      { kind: 'count', shape: rowShapes[2], fill, count: Math.max(1, targetCount - 1) },
      { kind: 'count', shape: rowShapes[0], fill, count: targetCount },
      { kind: 'count', shape: rowShapes[1], fill, count: targetCount },
      { kind: 'count', shape: rowShapes[2], fill: altFill, count: targetCount },
      { kind: 'count', shape: rowShapes[0], fill, count: targetCount + 1 }
    ];
    stepDesc = `Em cada linha (→), a quantidade diminui ${step} a cada passo. Na última linha: ${lastStart} → ${lastStart - step} → ${targetCount}.`;
    hint1 = 'Conte quantas figuras existem em cada quadro, lendo da esquerda para a direita (→).';
    hint2 = `Cada linha mantém o mesmo formato, mas vai tirando ${step} figura${step > 1 ? 's' : ''} a cada quadro.`;
  } else if (mode === 'inc_col') {
    readingDirection = 'col';
    const colShapes = sampleN(shapes, 3, rng);
    const fill = pick(fills, rng);
    const starts = shuffle([1, 2, 3], rng);
    const step = pick([1, 2], rng);
    grid = [0, 1, 2].map((r) => [0, 1, 2].map((c) => {
      if (r === 2 && c === 2) return { missing: true };
      return { kind: 'count', shape: colShapes[c], fill, count: starts[c] + r * step };
    }));
    const targetCount = starts[2] + 2 * step;
    answer = { kind: 'count', shape: colShapes[2], fill, count: targetCount };
    const altFill = fills.find((f) => f !== fill);
    distractors = [
      { kind: 'count', shape: colShapes[2], fill, count: Math.max(1, targetCount - 1) },
      { kind: 'count', shape: colShapes[2], fill, count: Math.min(9, targetCount + 1) },
      { kind: 'count', shape: colShapes[2], fill, count: Math.max(1, targetCount - 2) },
      { kind: 'count', shape: colShapes[0], fill, count: targetCount },
      { kind: 'count', shape: colShapes[1], fill, count: targetCount },
      { kind: 'count', shape: colShapes[2], fill: altFill, count: targetCount },
      { kind: 'count', shape: colShapes[0], fill, count: Math.min(9, targetCount + 1) }
    ];
    stepDesc = `Olhando de cima para baixo (↓) em cada coluna, aumentam +${step} figuras por quadro. Na 3ª coluna: ${starts[2]} → ${starts[2] + step} → ${targetCount}.`;
    hint1 = 'Desta vez, olhe de cima para baixo (↓) em cada coluna! Repare que cada coluna usa um formato próprio.';
    hint2 = `Descendo na 3ª coluna, some +${step} figura${step > 1 ? 's' : ''} ao quadro do meio.`;
  } else {
    // inc_row
    const rowShapes = sampleN(shapes, 3, rng);
    const fill = pick(fills, rng);
    const starts = shuffle([1, 2, 3], rng);
    const step = pick([1, 2], rng);
    grid = [0, 1, 2].map((r) => [
      { kind: 'count', shape: rowShapes[r], fill, count: starts[r] },
      { kind: 'count', shape: rowShapes[r], fill, count: starts[r] + step },
      r === 2 ? { missing: true } : { kind: 'count', shape: rowShapes[r], fill, count: starts[r] + step * 2 }
    ]);
    const targetCount = starts[2] + step * 2;
    answer = { kind: 'count', shape: rowShapes[2], fill, count: targetCount };
    const altFill = fills.find((f) => f !== fill);
    distractors = [
      { kind: 'count', shape: rowShapes[2], fill, count: Math.max(1, targetCount - 1) },
      { kind: 'count', shape: rowShapes[2], fill, count: Math.min(9, targetCount + 1) },
      { kind: 'count', shape: rowShapes[2], fill, count: Math.max(1, targetCount - 2) },
      { kind: 'count', shape: rowShapes[0], fill, count: targetCount },
      { kind: 'count', shape: rowShapes[1], fill, count: targetCount },
      { kind: 'count', shape: rowShapes[2], fill: altFill, count: targetCount },
      { kind: 'count', shape: rowShapes[1], fill, count: Math.max(1, targetCount - 1) }
    ];
    stepDesc = `Em cada linha (→), aumentam sempre +${step} elemento${step > 1 ? 's' : ''} do mesmo formato. Na última linha: ${starts[2]} → ${starts[2] + step} → ${targetCount}.`;
    hint1 = 'Olhe linha por linha (→) e conte quantos elementos existem em cada quadradinho.';
    hint2 = `Cada linha mantém o mesmo desenho e soma +${step} elemento${step > 1 ? 's' : ''} ao passar para a direita.`;
  }

  const { options, correctIndex, correctLetter } = buildUniqueOptions(answer, distractors, rng, 6);

  return {
    moduleId: 'quantidade',
    layout: 'matrix3x3',
    readingDirection,
    prompt: 'Qual figura completa o quadro seguindo a lógica de quantidade?',
    grid,
    options,
    correctIndex,
    correctLetter,
    hints: [
      hint1,
      hint2,
      'Eliminamos 2 alternativas erradas! Conte com calma e confira se o formato e a cor batem.'
    ],
    explanation: {
      title: 'Regra de contagem',
      summary: stepDesc,
      steps: [
        readingDirection === 'col' ? '1º: Leia de cima para baixo (↓) em cada coluna.' : '1º: Leia da esquerda para a direita (→) em cada linha.',
        '2º: Conte a diferença entre o 1º e o 2º quadro e aplique o mesmo salto para achar o 3º.'
      ]
    }
  };
}

// =========================================================================
// MÓDULO 3: ROTAÇÃO E ORIENTAÇÃO
// =========================================================================
function generateRotacao(rng) {
  const dirShapes = ['arrow', 'flag', 'semicircle', 'pac', 'pointer'];
  const shape = pick(dirShapes, rng);
  const fill = shape === 'pointer' ? 'white' : pick(['black', 'white', 'striped'], rng);
  const stepDeg = pick([90, -90, 45, -45], rng);
  const readingDirection = rng() < 0.72 ? 'row' : 'col';

  const baseAngles = stepDeg % 90 === 0
    ? shuffle([0, 90, 180, 270], rng).slice(0, 3)
    : shuffle([0, 45, 90, 135, 180, 225, 270], rng).slice(0, 3);

  const normAngle = (a) => ((a % 360) + 360) % 360;

  const grid = [0, 1, 2].map((r) => [0, 1, 2].map((c) => {
    if (r === 2 && c === 2) return { missing: true };
    const idx = readingDirection === 'row' ? c : r;
    const lineIdx = readingDirection === 'row' ? r : c;
    return {
      kind: 'shape',
      shape,
      fill,
      size: 'lg',
      rotation: normAngle(baseAngles[lineIdx] + idx * stepDeg)
    };
  }));

  const targetRot = normAngle(baseAngles[2] + 2 * stepDeg);
  const answer = { kind: 'shape', shape, fill, size: 'lg', rotation: targetRot };

  const altFill = fill === 'black' ? 'white' : 'black';
  const angleCandidates = [90, 180, 270, 45, 135, 225, 315]
    .map((delta) => normAngle(targetRot + delta));

  const distractors = [
    ...angleCandidates.map((rot) => ({ kind: 'shape', shape, fill, size: 'lg', rotation: rot })),
    { kind: 'shape', shape, fill, size: 'lg', rotation: targetRot, flipX: true },
    { kind: 'shape', shape, fill: altFill, size: 'lg', rotation: targetRot }
  ];

  const { options, correctIndex, correctLetter } = buildUniqueOptions(answer, distractors, rng, 6);

  const dirText = stepDeg > 0 ? 'no sentido do relógio (horário)' : 'ao contrário do relógio (anti-horário)';
  const degLabel = Math.abs(stepDeg) === 90 ? 'um quarto de volta (90°)' : 'um oitavo de volta (45°)';
  const axisLabel = readingDirection === 'row' ? 'da esquerda para a direita (→)' : 'de cima para baixo (↓)';

  return {
    moduleId: 'rotacao',
    layout: 'matrix3x3',
    readingDirection,
    prompt: 'Observe para onde a figura está apontando e descubra a peça que falta:',
    grid,
    options,
    correctIndex,
    correctLetter,
    hints: [
      `Acompanhe ${axisLabel}: imagine um ponteiro de relógio girando devagar.`,
      `A cada passo ${axisLabel}, a figura gira ${degLabel} ${dirText}.`,
      'Riscamos 2 opções viradas para o lado errado! Olhe a posição da figura anterior e gire mais um passo.'
    ],
    explanation: {
      title: `Giro de ${Math.abs(stepDeg)}° ${stepDeg > 0 ? 'horário' : 'anti-horário'}`,
      summary: `Lendo ${axisLabel}, a figura gira sempre ${degLabel} ${dirText}.`,
      steps: [
        'Escolha uma "pontinha" da figura para acompanhar com o olho.',
        `Gire essa ponta mais ${degLabel} ${dirText} a partir da figura anterior.`
      ]
    }
  };
}

// =========================================================================
// MÓDULO 4: CORES E LISTRAS (ALTERNÂNCIA E INVERSÃO)
// =========================================================================
function generateCores(rng) {
  const subtype = rng() < 0.58 ? 'latin_fill' : 'invert_nested';
  const shapes = ['circle', 'square', 'triangle', 'diamond', 'hexagon'];
  const fills = ['white', 'striped', 'black'];

  if (subtype === 'latin_fill') {
    const rowShapes = sampleN(shapes, 3, rng);
    const perm = shuffle(fills, rng);
    const shift = rng() < 0.5 ? 1 : 2;
    const grid = [0, 1, 2].map((r) => [0, 1, 2].map((c) => {
      if (r === 2 && c === 2) return { missing: true };
      const fill = perm[(c + r * shift) % 3];
      return { kind: 'shape', shape: rowShapes[r], fill, size: 'lg' };
    }));
    const targetFill = perm[(2 + 2 * shift) % 3];
    const answer = { kind: 'shape', shape: rowShapes[2], fill: targetFill, size: 'lg' };

    const otherFills = fills.filter((f) => f !== targetFill);
    const distractors = [
      { kind: 'shape', shape: rowShapes[2], fill: otherFills[0], size: 'lg' },
      { kind: 'shape', shape: rowShapes[2], fill: otherFills[1], size: 'lg' },
      { kind: 'shape', shape: rowShapes[0], fill: targetFill, size: 'lg' },
      { kind: 'shape', shape: rowShapes[1], fill: targetFill, size: 'lg' },
      { kind: 'shape', shape: rowShapes[0], fill: otherFills[0], size: 'lg' },
      { kind: 'shape', shape: rowShapes[1], fill: otherFills[1], size: 'lg' }
    ];

    const { options, correctIndex, correctLetter } = buildUniqueOptions(answer, distractors, rng, 6);
    const fillNames = { white: 'branca', striped: 'listrada', black: 'preta' };

    return {
      moduleId: 'cores',
      layout: 'matrix3x3',
      readingDirection: 'row',
      prompt: 'Qual figura completa a última linha mantendo o padrão de cores e formatos?',
      grid,
      options,
      correctIndex,
      correctLetter,
      hints: [
        'Olhe cada linha da esquerda para a direita (→): repare quais preenchimentos aparecem em cada linha.',
        'Em TODA linha aparecem as 3 opções uma única vez: uma branca, uma listrada e uma preta! Veja qual está faltando na última linha.',
        `Riscamos 2 erradas! Mantenha o mesmo formato da 3ª linha e escolha o preenchimento que ainda não apareceu nela (${fillNames[targetFill]}).`
      ],
      explanation: {
        title: 'As 3 cores sem repetir na linha',
        summary: `Cada linha tem um formato fixo e usa os 3 preenchimentos (branco, listrado e preto) exatamente uma vez. Na última linha faltava a peça ${fillNames[targetFill]}.`,
        steps: [
          '1º: Confira o formato da última linha e risque alternativas de outros formatos.',
          '2º: Veja quais cores já apareceram na última linha — a que falta é a resposta!'
        ]
      }
    };
  }

  // subtype === 'invert_nested': matriz 2x2 de inversão figura <-> fundo (cor externa e interna)
  const [outerA, innerA, outerB, innerB] = sampleN(shapes, 4, rng);
  const startOuterFill = pick(['white', 'black'], rng);
  const startInnerFill = startOuterFill === 'white' ? 'black' : 'white';

  const cellA = { kind: 'shape', shape: outerA, fill: startOuterFill, innerShape: innerA, innerFill: startInnerFill, size: 'lg' };
  const cellB = { kind: 'shape', shape: outerA, fill: startInnerFill, innerShape: innerA, innerFill: startOuterFill, size: 'lg' };
  const cellC = { kind: 'shape', shape: outerB, fill: startOuterFill, innerShape: innerB, innerFill: startInnerFill, size: 'lg' };
  const answer = { kind: 'shape', shape: outerB, fill: startInnerFill, innerShape: innerB, innerFill: startOuterFill, size: 'lg' };

  const distractors = [
    { kind: 'shape', shape: outerB, fill: startOuterFill, innerShape: innerB, innerFill: startInnerFill, size: 'lg' },
    { kind: 'shape', shape: outerB, fill: 'striped', innerShape: innerB, innerFill: startOuterFill, size: 'lg' },
    { kind: 'shape', shape: innerB, fill: startInnerFill, innerShape: outerB, innerFill: startOuterFill, size: 'lg' },
    { kind: 'shape', shape: outerB, fill: startInnerFill, innerShape: innerA, innerFill: startOuterFill, size: 'lg' },
    { kind: 'shape', shape: outerA, fill: startInnerFill, innerShape: innerA, innerFill: startOuterFill, size: 'lg' },
    { kind: 'shape', shape: outerB, fill: startInnerFill, size: 'lg' }
  ];

  const { options, correctIndex, correctLetter } = buildUniqueOptions(answer, distractors, rng, 6);

  return {
    moduleId: 'cores',
    layout: 'pair2x2',
    readingDirection: 'pair',
    prompt: 'Observe a troca de cores na linha de cima e faça a mesma troca na linha de baixo:',
    grid: [
      [cellA, cellB],
      [cellC, { missing: true }]
    ],
    options,
    correctIndex,
    correctLetter,
    hints: [
      'Compare a 1ª figura de cima com a 2ª figura de cima: os formatos ficaram iguais, mas o que mudou?',
      'As cores trocaram de lugar! O que era branco ficou preto, e o que era preto ficou branco.',
      'Riscamos 2 erradas! Mantenha os mesmos desenhos de fora e de dentro da figura de baixo, só invertendo preto ↔ branco.'
    ],
    explanation: {
      title: 'Inversão de cor (fora ↔ dentro)',
      summary: 'Da esquerda para a direita, os formatos não mudam — apenas a cor de fora troca com a cor de dentro.',
      steps: [
        '1º: Mantenha o mesmo desenho por fora e o mesmo desenho por dentro.',
        '2º: Troque branco por preto e preto por branco.'
      ]
    }
  };
}

// =========================================================================
// MÓDULO 5: ANALOGIAS 2×2 ("O QUE MUDOU EM CIMA, MUDA EMBAIXO")
// =========================================================================
function generateAnalogia(rng) {
  const subtype = pick(['swap_nested', 'flip_180', 'size_and_fill', 'double_count'], rng);
  const shapes = ['circle', 'square', 'triangle', 'diamond', 'hexagon'];

  let cellA, cellB, cellC, answer, distractors, title, summary, hint1, hint2;

  if (subtype === 'swap_nested') {
    const [s1, s2, s3, s4] = sampleN(shapes, 4, rng);
    const fillOut = pick(['white', 'striped'], rng);
    const fillIn = 'black';
    cellA = { kind: 'shape', shape: s1, fill: fillOut, innerShape: s2, innerFill: fillIn, size: 'lg' };
    cellB = { kind: 'shape', shape: s2, fill: fillOut, innerShape: s1, innerFill: fillIn, size: 'lg' };
    cellC = { kind: 'shape', shape: s3, fill: fillOut, innerShape: s4, innerFill: fillIn, size: 'lg' };
    answer = { kind: 'shape', shape: s4, fill: fillOut, innerShape: s3, innerFill: fillIn, size: 'lg' };

    distractors = [
      { kind: 'shape', shape: s3, fill: fillOut, innerShape: s4, innerFill: fillIn, size: 'lg' },
      { kind: 'shape', shape: s4, fill: fillIn, innerShape: s3, innerFill: fillOut, size: 'lg' },
      { kind: 'shape', shape: s4, fill: fillOut, size: 'lg' },
      { kind: 'shape', shape: s3, fill: fillIn, innerShape: s4, innerFill: fillOut, size: 'lg' },
      { kind: 'shape', shape: s4, fill: fillOut, innerShape: s1, innerFill: fillIn, size: 'lg' },
      { kind: 'shape', shape: s2, fill: fillOut, innerShape: s3, innerFill: fillIn, size: 'lg' }
    ];
    title = 'Quem estava dentro foi para fora';
    summary = 'Na linha de cima, o desenho de dentro e o desenho de fora trocaram de posição (mantendo as cores). Fazemos a mesma troca na linha de baixo!';
    hint1 = 'Compare as duas figuras de cima: olhe para o desenho grande (fora) e para o desenho pequeno (dentro).';
    hint2 = 'Eles trocaram de lugar! Quem estava pequeno por dentro virou o desenho grande por fora, e vice-versa.';
  } else if (subtype === 'flip_180') {
    const [sh1, sh2] = sampleN(['arrow', 'flag', 'semicircle', 'pac'], 2, rng);
    const fill1 = pick(['black', 'white'], rng);
    const fill2 = pick(['black', 'striped'], rng);
    const rot1 = pick([0, 90], rng);
    const rot2 = pick([0, 90, 270], rng);
    const inv = rng() < 0.5;
    const altFill = (f) => (f === 'black' ? 'white' : 'black');

    cellA = { kind: 'shape', shape: sh1, fill: fill1, size: 'lg', rotation: rot1 };
    cellB = { kind: 'shape', shape: sh1, fill: inv ? altFill(fill1) : fill1, size: 'lg', rotation: (rot1 + 180) % 360 };
    cellC = { kind: 'shape', shape: sh2, fill: fill2, size: 'lg', rotation: rot2 };
    answer = { kind: 'shape', shape: sh2, fill: inv ? altFill(fill2) : fill2, size: 'lg', rotation: (rot2 + 180) % 360 };

    distractors = [
      { kind: 'shape', shape: sh2, fill: answer.fill, size: 'lg', rotation: rot2 },
      { kind: 'shape', shape: sh2, fill: answer.fill, size: 'lg', rotation: (rot2 + 90) % 360 },
      { kind: 'shape', shape: sh2, fill: answer.fill, size: 'lg', rotation: (rot2 + 270) % 360 },
      { kind: 'shape', shape: sh2, fill: inv ? fill2 : altFill(fill2), size: 'lg', rotation: (rot2 + 180) % 360 },
      { kind: 'shape', shape: sh1, fill: answer.fill, size: 'lg', rotation: (rot2 + 180) % 360 },
      { kind: 'shape', shape: sh2, fill: 'white', size: 'lg', rotation: (rot2 + 90) % 360 }
    ];
    title = inv ? 'Meia-volta (180°) + troca de cor' : 'Meia-volta (180° — lado oposto)';
    summary = inv
      ? 'A figura de cima virou para o lado exatamente oposto (meia-volta) E trocou de cor. Aplicamos os dois passos na figura de baixo.'
      : 'A figura de cima virou exatamente para o lado oposto (meia-volta de 180°). Viramos a figura de baixo da mesma maneira.';
    hint1 = 'Olhe a direção para onde a 1ª figura de cima aponta e compare com a 2ª figura de cima.';
    hint2 = inv
      ? 'Ela deu meia-volta (apontou para o lado contrário) e também mudou a cor!'
      : 'Ela deu meia-volta completa, apontando para o lado contrário.';
  } else if (subtype === 'size_and_fill') {
    const [sh1, sh2] = sampleN(shapes, 2, rng);
    const grow = rng() < 0.5;
    const szStart = grow ? 'sm' : 'lg';
    const szEnd = grow ? 'lg' : 'sm';
    const fStart = pick(['white', 'black'], rng);
    const fEnd = fStart === 'white' ? 'black' : 'white';

    cellA = { kind: 'shape', shape: sh1, fill: fStart, size: szStart };
    cellB = { kind: 'shape', shape: sh1, fill: fEnd, size: szEnd };
    cellC = { kind: 'shape', shape: sh2, fill: fStart, size: szStart };
    answer = { kind: 'shape', shape: sh2, fill: fEnd, size: szEnd };

    distractors = [
      { kind: 'shape', shape: sh2, fill: fStart, size: szEnd },
      { kind: 'shape', shape: sh2, fill: fEnd, size: szStart },
      { kind: 'shape', shape: sh2, fill: 'striped', size: szEnd },
      { kind: 'shape', shape: sh1, fill: fEnd, size: szEnd },
      { kind: 'shape', shape: sh2, fill: fEnd, size: 'md' },
      { kind: 'shape', shape: sh2, fill: fStart, size: szStart }
    ];
    title = grow ? 'Cresceu e trocou de cor' : 'Diminuiu e trocou de cor';
    summary = `Na linha de cima, o desenho ${grow ? 'ficou grande' : 'ficou pequeno'} e trocou a cor. Na linha de baixo, fazemos exatamente igual com o novo formato.`;
    hint1 = 'Compare a 1ª e a 2ª figura de cima: repare no tamanho e na cor.';
    hint2 = `A figura ${grow ? 'aumentou de tamanho' : 'diminuiu de tamanho'} e trocou ${fStart === 'white' ? 'branco para preto' : 'preto para branco'}.`;
  } else {
    // double_count
    const [sh1, sh2] = sampleN(['circle', 'square', 'triangle', 'diamond'], 2, rng);
    const fill = pick(['black', 'white'], rng);
    const n1 = pick([1, 2], rng);
    const n2 = n1 === 1 ? 2 : 3;
    const add = pick([1, 2], rng);

    cellA = { kind: 'count', shape: sh1, fill, count: n1 };
    cellB = { kind: 'count', shape: sh1, fill, count: n1 + add };
    cellC = { kind: 'count', shape: sh2, fill, count: n2 };
    answer = { kind: 'count', shape: sh2, fill, count: n2 + add };

    const altFill = fill === 'black' ? 'white' : 'black';
    distractors = [
      { kind: 'count', shape: sh2, fill, count: Math.max(1, n2 + add - 1) },
      { kind: 'count', shape: sh2, fill, count: Math.min(9, n2 + add + 1) },
      { kind: 'count', shape: sh2, fill, count: n2 },
      { kind: 'count', shape: sh1, fill, count: n2 + add },
      { kind: 'count', shape: sh2, fill: altFill, count: n2 + add },
      { kind: 'count', shape: sh2, fill, count: Math.min(9, n2 + add + 2) }
    ];
    title = `Somar +${add} elemento${add > 1 ? 's' : ''}`;
    summary = `Na linha de cima, aumentou +${add} (de ${n1} para ${n1 + add}). Na linha de baixo, ${n2} + ${add} = ${n2 + add}.`;
    hint1 = 'Conte quantos elementos existem na 1ª figura de cima e quantos existem na 2ª.';
    hint2 = `Entraram +${add} elemento${add > 1 ? 's' : ''}! Some +${add} na figura de baixo também.`;
  }

  const { options, correctIndex, correctLetter } = buildUniqueOptions(answer, distractors, rng, 6);

  return {
    moduleId: 'analogia',
    layout: 'pair2x2',
    readingDirection: 'pair',
    prompt: 'Descubra o que aconteceu na linha de cima e aplique a mesma transformação embaixo:',
    grid: [
      [cellA, cellB],
      [cellC, { missing: true }]
    ],
    options,
    correctIndex,
    correctLetter,
    hints: [
      hint1,
      hint2,
      'Riscamos 2 alternativas erradas! Verifique com calma se cada mudança da linha de cima aconteceu na de baixo.'
    ],
    explanation: {
      title,
      summary,
      steps: [
        '1º: Descubra o "antes → depois" na linha de cima.',
        '2º: Aplique exatamente o mesmo "antes → depois" na figura de baixo.'
      ]
    }
  };
}

// =========================================================================
// MÓDULOS 6, 7 e 8: SOBREPOSIÇÃO DE TRAÇOS (COM RAIO-X COLORIDO!)
// =========================================================================
function combineStrokes(setA, setB, op) {
  const a = new Set(setA);
  const b = new Set(setB);
  const result = [];
  const all = new Set([...a, ...b]);
  for (const k of all) {
    const inA = a.has(k);
    const inB = b.has(k);
    if (op === 'union' && (inA || inB)) result.push(k);
    if (op === 'xor' && (inA !== inB)) result.push(k);
    if (op === 'intersect' && (inA && inB)) result.push(k);
  }
  return result.sort();
}

function buildXrayData(template, strokesA, strokesB, op) {
  const a = new Set(strokesA);
  const b = new Set(strokesB);
  const all = Array.from(new Set([...a, ...b]));
  const onlyA = [];
  const onlyB = [];
  const bothKeep = [];
  const bothCancel = [];
  const dropped = [];

  for (const k of all) {
    const inA = a.has(k);
    const inB = b.has(k);
    if (op === 'union') {
      if (inA && inB) bothKeep.push(k);
      else if (inA) onlyA.push(k);
      else onlyB.push(k);
    } else if (op === 'xor') {
      if (inA && inB) bothCancel.push(k);
      else if (inA) onlyA.push(k);
      else onlyB.push(k);
    } else {
      // intersect
      if (inA && inB) bothKeep.push(k);
      else dropped.push(k);
    }
  }

  return {
    op,
    figA: { kind: 'strokes', template, strokes: [...strokesA] },
    figB: { kind: 'strokes', template, strokes: [...strokesB] },
    xrayCell: {
      kind: 'strokes',
      template,
      xray: { onlyA, onlyB, bothKeep, bothCancel, dropped }
    },
    resultCell: {
      kind: 'strokes',
      template,
      strokes: combineStrokes(strokesA, strokesB, op)
    }
  };
}

function makeStrokePairForOp(pool, op, rng) {
  // Garante pares visualmente limpos, claros no celular e sem degeneração (nunca vazio ou idêntico)
  for (let tries = 0; tries < 60; tries++) {
    let a, b;
    if (op === 'union') {
      const sizeA = pick([2, 3], rng);
      const sizeB = pick([2, 3], rng);
      a = sampleN(pool, sizeA, rng);
      b = sampleN(pool, sizeB, rng);
      const res = combineStrokes(a, b, 'union');
      const overlap = a.filter((x) => b.includes(x));
      if (res.length > a.length && res.length > b.length && res.length <= 6 && overlap.length <= 1) {
        return { a: a.sort(), b: b.sort(), res };
      }
    } else if (op === 'xor') {
      // Pelo menos 1 ou 2 traços em comum (que se cancelam!) e 2–4 traços que sobram
      const sharedCount = pick([1, 2], rng);
      const onlyACount = pick([1, 2], rng);
      const onlyBCount = pick([1, 2], rng);
      const picked = sampleN(pool, sharedCount + onlyACount + onlyBCount, rng);
      if (picked.length < sharedCount + onlyACount + onlyBCount) continue;
      const shared = picked.slice(0, sharedCount);
      const onlyA = picked.slice(sharedCount, sharedCount + onlyACount);
      const onlyB = picked.slice(sharedCount + onlyACount);
      a = [...shared, ...onlyA].sort();
      b = [...shared, ...onlyB].sort();
      const res = combineStrokes(a, b, 'xor');
      if (res.length >= 2 && res.length <= 5) {
        return { a, b, res };
      }
    } else {
      // intersect: 2 traços em comum que ficam + 1–2 exclusivos em cada que somem
      const sharedCount = pick([1, 2, 3], rng);
      const onlyACount = pick([1, 2], rng);
      const onlyBCount = pick([1, 2], rng);
      const picked = sampleN(pool, sharedCount + onlyACount + onlyBCount, rng);
      if (picked.length < sharedCount + onlyACount + onlyBCount) continue;
      const shared = picked.slice(0, sharedCount);
      const onlyA = picked.slice(sharedCount, sharedCount + onlyACount);
      const onlyB = picked.slice(sharedCount + onlyACount);
      a = [...shared, ...onlyA].sort();
      b = [...shared, ...onlyB].sort();
      const res = combineStrokes(a, b, 'intersect');
      if (res.length >= 1 && res.length <= 3 && a.length >= 2 && b.length >= 2) {
        return { a, b, res };
      }
    }
  }
  // Fallback garantido
  const p = pool.slice(0, 6);
  const a = [p[0], p[1], p[2]].sort();
  const b = [p[1], p[3], p[4]].sort();
  return { a, b, res: combineStrokes(a, b, op) };
}

function buildStrokeDistractors(template, pool, pair, op, rng) {
  const { a, b, res } = pair;
  const resSet = new Set(res);
  const unused = pool.filter((k) => !resSet.has(k));
  const candidates = [];

  // Distratores pedagógicos que imitam os erros clássicos da prova real:
  if (op === 'xor') {
    // Erro nº 1 do R-1: somar tudo esquecendo de cancelar o traço repetido!
    candidates.push(combineStrokes(a, b, 'union'));
    // Erro nº 2: guardar só o que repetiu (confundir com interseção)
    const inter = combineStrokes(a, b, 'intersect');
    if (inter.length) candidates.push(inter);
  } else if (op === 'union') {
    const xorRes = combineStrokes(a, b, 'xor');
    if (xorRes.length) candidates.push(xorRes);
    candidates.push(a);
    candidates.push(b);
  } else {
    // intersect
    candidates.push(combineStrokes(a, b, 'union'));
    const xorRes = combineStrokes(a, b, 'xor');
    if (xorRes.length) candidates.push(xorRes);
    candidates.push(a);
    candidates.push(b);
  }

  // Variações próximas: +1 traço, -1 traço, trocar 1 traço
  for (const extra of shuffle(unused, rng)) {
    candidates.push([...res, extra].sort());
  }
  if (res.length > 1) {
    for (let i = 0; i < res.length; i++) {
      candidates.push(res.filter((_, idx) => idx !== i));
    }
  }
  for (let i = 0; i < res.length; i++) {
    for (const extra of shuffle(unused, rng).slice(0, 2)) {
      candidates.push([...res.filter((_, idx) => idx !== i), extra].sort());
    }
  }

  return candidates
    .filter((arr) => arr.length > 0)
    .map((strokes) => ({ kind: 'strokes', template, strokes }));
}

function generateSobreposicao(moduleId, rng) {
  let op;
  if (moduleId === 'sobreposicao_soma') {
    op = 'union';
  } else if (moduleId === 'sobreposicao_cancelar') {
    op = 'xor';
  } else {
    // sobreposicao_mista: dá peso maior à interseção (55%) + mistura soma e cancelamento
    const roll = rng();
    op = roll < 0.55 ? 'intersect' : (roll < 0.8 ? 'xor' : 'union');
  }

  // Escolhe template limpo de traços (box sem bolinhas ou box completo, diamond ou star)
  const tplChoice = pick(['box_lines', 'diamond', 'star', 'box_dots'], rng);
  let template = 'box';
  let pool = ['top', 'right', 'bottom', 'left', 'hMid', 'vMid', 'diag1', 'diag2'];
  if (tplChoice === 'diamond') {
    template = 'diamond';
    pool = ['sqT', 'sqR', 'sqB', 'sqL', 'dmTR', 'dmBR', 'dmBL', 'dmTL', 'axH', 'axV'];
  } else if (tplChoice === 'star') {
    template = 'star';
    pool = ['rN', 'rNE', 'rE', 'rSE', 'rS', 'rSW', 'rW', 'rNW', 'ring'];
  } else if (tplChoice === 'box_dots') {
    template = 'box';
    pool = ['top', 'right', 'bottom', 'left', 'hMid', 'vMid', 'dotTL', 'dotTR', 'dotBL', 'dotBR'];
  }

  const rows = [
    makeStrokePairForOp(pool, op, rng),
    makeStrokePairForOp(pool, op, rng),
    makeStrokePairForOp(pool, op, rng)
  ];

  const grid = rows.map((row, idx) => [
    { kind: 'strokes', template, strokes: row.a },
    { kind: 'strokes', template, strokes: row.b },
    idx === 2 ? { missing: true } : { kind: 'strokes', template, strokes: row.res }
  ]);

  const targetRow = rows[2];
  const answer = { kind: 'strokes', template, strokes: targetRow.res };
  const distractors = buildStrokeDistractors(template, pool, targetRow, op, rng);
  const { options, correctIndex, correctLetter } = buildUniqueOptions(answer, distractors, rng, 6);

  const xray = buildXrayData(template, targetRow.a, targetRow.b, op);
  const exampleXray = buildXrayData(template, rows[0].a, rows[0].b, op);

  let prompt, hints, explanation;

  if (op === 'union') {
    prompt = 'Junte a 1ª figura com a 2ª figura em cada linha (→) e descubra a peça que falta:';
    hints = [
      'Olhe a 1ª linha da esquerda para a direita (→): imagine colocar a 1ª figura em cima da 2ª como se fossem folhas transparentes.',
      'Regra do Papel Manteiga (Soma): todos os traços da 1ª figura se juntam com todos os traços da 2ª figura para formar a 3ª!',
      'Riscamos 2 opções que perderam ou inventaram traços. Confira cada traço da última linha um por um!'
    ];
    explanation = {
      title: 'Sobreposição: Papel Manteiga (Soma)',
      summary: 'A 3ª figura nasce juntando TODOS os traços da 1ª figura com os traços da 2ª figura.',
      steps: [
        '1º: Pegue os traços da 1ª figura (em azul abaixo).',
        '2º: Coloque por cima os traços da 2ª figura (em laranja).',
        '3º: Tudo junto forma exatamente a alternativa correta!'
      ],
      xray,
      exampleXray
    };
  } else if (op === 'xor') {
    prompt = 'Observe o que acontece quando juntamos a 1ª com a 2ª figura em cada linha (→):';
    hints = [
      'Olhe a 1ª linha (→) com calma: procure algum traço que aparece TANTO na 1ª quanto na 2ª figura — o que aconteceu com ele na 3ª?',
      'Regra do "Repetiu, Sumiu!": junte a 1ª e a 2ª figura, mas APAGUE todo traço que aparece repetido nas duas!',
      'Riscamos 2 erradas (incluindo a pegadinha de esquecer de apagar o traço repetido). Confira na última linha qual traço se repete e apague ele!'
    ];
    explanation = {
      title: 'Sobreposição: Repetiu, Sumiu! (Cancelamento)',
      summary: 'Traços que aparecem em apenas UMA figura ficam. Traços que aparecem repetidos nas DUAS figuras se anulam e somem!',
      steps: [
        '1º: Compare a 1ª figura (azul) com a 2ª figura (laranja) na última linha.',
        '2º: Todo traço repetido nas duas (em vermelho tracejado com ×) é apagado.',
        '3º: Só sobram os traços exclusivos de cada uma!'
      ],
      xray,
      exampleXray
    };
  } else {
    prompt = 'Descubra na 1ª linha (→) qual regra de sobreposição está valendo e complete a última:';
    hints = [
      'Olhe a 1ª linha (→): a 3ª figura tem MENOS traços. Descubra de onde vieram esses poucos traços que sobraram!',
      'Regra do "Só o Igual Fica": na 3ª figura sobram APENAS os traços que estavam repetidos na 1ª E na 2ª figura ao mesmo tempo.',
      'Riscamos 2 erradas! Na última linha, aponte com o dedo apenas os traços que existem tanto no 1º quanto no 2º quadro.'
    ];
    explanation = {
      title: 'Sobreposição: Só o Igual Fica (Em Comum)',
      summary: 'Na 3ª figura ficam APENAS os traços que aparecem tanto na 1ª quanto na 2ª figura ao mesmo tempo. O resto some!',
      steps: [
        '1º: Olhe um traço da 1ª figura e pergunte: "ele também está na 2ª?"',
        '2º: Se SIM (em verde abaixo), ele fica na resposta. Se NÃO (em cinza claro), ele desaparece.'
      ],
      xray,
      exampleXray
    };
  }

  return {
    moduleId,
    subOp: op,
    layout: 'matrix3x3',
    readingDirection: 'row',
    prompt,
    grid,
    options,
    correctIndex,
    correctLetter,
    hints,
    explanation
  };
}

// =========================================================================
// MÓDULO 9: DESAFIO R-1 (2 REGRAS JUNTAS)
// =========================================================================
function generateCombinadas(rng) {
  const subtype = pick(['rot_and_fill', 'shape_and_size', 'count_and_fill'], rng);

  if (subtype === 'rot_and_fill') {
    const shape = pick(['arrow', 'flag', 'semicircle', 'pac'], rng);
    const stepDeg = pick([90, -90], rng);
    const fills = shuffle(['white', 'striped', 'black'], rng);
    const baseRots = shuffle([0, 90, 180, 270], rng).slice(0, 3);
    const normAngle = (a) => ((a % 360) + 360) % 360;

    const grid = [0, 1, 2].map((r) => [0, 1, 2].map((c) => {
      if (r === 2 && c === 2) return { missing: true };
      return {
        kind: 'shape',
        shape,
        fill: fills[(c + r) % 3],
        size: 'lg',
        rotation: normAngle(baseRots[r] + c * stepDeg)
      };
    }));

    const targetRot = normAngle(baseRots[2] + 2 * stepDeg);
    const targetFill = fills[(2 + 2) % 3];
    const answer = { kind: 'shape', shape, fill: targetFill, size: 'lg', rotation: targetRot };
    const otherFills = fills.filter((f) => f !== targetFill);

    const distractors = [
      { kind: 'shape', shape, fill: otherFills[0], size: 'lg', rotation: targetRot },
      { kind: 'shape', shape, fill: otherFills[1], size: 'lg', rotation: targetRot },
      { kind: 'shape', shape, fill: targetFill, size: 'lg', rotation: normAngle(targetRot + 90) },
      { kind: 'shape', shape, fill: targetFill, size: 'lg', rotation: normAngle(targetRot + 180) },
      { kind: 'shape', shape, fill: targetFill, size: 'lg', rotation: normAngle(targetRot + 270) },
      { kind: 'shape', shape, fill: otherFills[0], size: 'lg', rotation: normAngle(targetRot + 180) }
    ];

    const { options, correctIndex, correctLetter } = buildUniqueOptions(answer, distractors, rng, 6);
    const dirText = stepDeg > 0 ? 'horário (relógio)' : 'anti-horário';

    return {
      moduleId: 'combinadas',
      layout: 'matrix3x3',
      readingDirection: 'row',
      prompt: 'Aqui existem 2 regras ao mesmo tempo! Resolva uma de cada vez:',
      grid,
      options,
      correctIndex,
      correctLetter,
      hints: [
        'Não tente ver tudo junto! Primeiro olhe SÓ para a direção (giro) da figura em cada linha (→).',
        `Regra 1: gira 90° no sentido ${dirText} a cada passo. Regra 2: cada linha tem uma branca, uma listrada e uma preta!`,
        'Riscamos 2 erradas! Agora confira: direção certa + cor que falta na última linha.'
      ],
      explanation: {
        title: '2 regras: Giro + Cores sem repetir',
        summary: `A cada passo na linha (→), a figura gira 90° (${dirText}) E cada linha usa branco, listrado e preto sem repetir.`,
        steps: [
          `1º (Giro): gire a figura do meio da última linha 90° no sentido ${dirText}.`,
          '2º (Cor): escolha o preenchimento que ainda não apareceu na última linha.'
        ]
      }
    };
  }

  if (subtype === 'shape_and_size') {
    const shapes = sampleN(['circle', 'square', 'triangle', 'diamond', 'hexagon'], 3, rng);
    const sizes = rng() < 0.5 ? ['sm', 'md', 'lg'] : ['lg', 'md', 'sm'];
    const fill = pick(['black', 'white', 'striped'], rng);

    const grid = [0, 1, 2].map((r) => [0, 1, 2].map((c) => {
      if (r === 2 && c === 2) return { missing: true };
      return {
        kind: 'shape',
        shape: shapes[(c + r) % 3],
        fill,
        size: sizes[c]
      };
    }));

    const targetShape = shapes[(2 + 2) % 3];
    const targetSize = sizes[2];
    const answer = { kind: 'shape', shape: targetShape, fill, size: targetSize };
    const otherShapes = shapes.filter((s) => s !== targetShape);
    const otherSizes = sizes.filter((s) => s !== targetSize);

    const distractors = [
      { kind: 'shape', shape: targetShape, fill, size: otherSizes[0] },
      { kind: 'shape', shape: targetShape, fill, size: otherSizes[1] },
      { kind: 'shape', shape: otherShapes[0], fill, size: targetSize },
      { kind: 'shape', shape: otherShapes[1], fill, size: targetSize },
      { kind: 'shape', shape: otherShapes[0], fill, size: otherSizes[0] },
      { kind: 'shape', shape: targetShape, fill: fill === 'black' ? 'white' : 'black', size: targetSize }
    ];

    const { options, correctIndex, correctLetter } = buildUniqueOptions(answer, distractors, rng, 6);
    const sizeDesc = sizes[0] === 'sm' ? 'vai crescendo (pequeno → médio → grande)' : 'vai diminuindo (grande → médio → pequeno)';

    return {
      moduleId: 'combinadas',
      layout: 'matrix3x3',
      readingDirection: 'row',
      prompt: 'Descubra o formato E o tamanho da peça que falta:',
      grid,
      options,
      correctIndex,
      correctLetter,
      hints: [
        'Separe em 2 perguntas: primeiro olhe só o TAMANHO das figuras em cada linha (→).',
        `Regra 1 (Tamanho): ${sizeDesc}. Regra 2 (Formato): toda linha tem os mesmos 3 formatos sem repetir!`,
        'Riscamos 2 erradas! Pegue o formato que falta na 3ª linha no tamanho certo.'
      ],
      explanation: {
        title: '2 regras: Tamanho + Formato sem repetir',
        summary: `Na linha (→), o tamanho ${sizeDesc} e cada linha possui os 3 formatos sem repetir.`,
        steps: [
          `1º (Tamanho): na 3ª coluna o tamanho é sempre ${targetSize === 'lg' ? 'grande' : 'pequeno'}.`,
          '2º (Formato): veja qual dos 3 formatos ainda não apareceu na última linha.'
        ]
      }
    };
  }

  // count_and_fill: quantidade aumenta na linha (+1) E preenchimento cicla sem repetir
  const shape = pick(['circle', 'square', 'triangle', 'diamond'], rng);
  const fills = shuffle(['white', 'striped', 'black'], rng);
  const starts = shuffle([1, 2, 3], rng);

  const grid = [0, 1, 2].map((r) => [0, 1, 2].map((c) => {
    if (r === 2 && c === 2) return { missing: true };
    return {
      kind: 'count',
      shape,
      fill: fills[(c + r) % 3],
      count: starts[r] + c
    };
  }));

  const targetCount = starts[2] + 2;
  const targetFill = fills[(2 + 2) % 3];
  const answer = { kind: 'count', shape, fill: targetFill, count: targetCount };
  const otherFills = fills.filter((f) => f !== targetFill);

  const distractors = [
    { kind: 'count', shape, fill: otherFills[0], count: targetCount },
    { kind: 'count', shape, fill: otherFills[1], count: targetCount },
    { kind: 'count', shape, fill: targetFill, count: Math.max(1, targetCount - 1) },
    { kind: 'count', shape, fill: targetFill, count: Math.min(9, targetCount + 1) },
    { kind: 'count', shape, fill: otherFills[0], count: Math.max(1, targetCount - 1) },
    { kind: 'count', shape, fill: otherFills[1], count: Math.min(9, targetCount + 1) }
  ];

  const { options, correctIndex, correctLetter } = buildUniqueOptions(answer, distractors, rng, 6);

  return {
    moduleId: 'combinadas',
    layout: 'matrix3x3',
    readingDirection: 'row',
    prompt: 'Observe a quantidade E a cor/preenchimento em cada linha (→):',
    grid,
    options,
    correctIndex,
    correctLetter,
    hints: [
      'Resolva uma coisa de cada vez: primeiro conte quantos desenhos aparecem em cada quadro da linha (→).',
      'Regra 1: soma +1 elemento a cada quadro. Regra 2: cada linha tem um branco, um listrado e um preto sem repetir!',
      'Riscamos 2 erradas! Conte com calma e confirme o preenchimento que falta na última linha.'
    ],
    explanation: {
      title: '2 regras: Quantidade (+1) + Cores sem repetir',
      summary: `A cada quadro na linha (→), aumenta +1 elemento (${starts[2]} → ${starts[2] + 1} → ${targetCount}) e os 3 preenchimentos aparecem sem repetir.`,
      steps: [
        `1º (Quantidade): a última linha precisa terminar com ${targetCount} elementos.`,
        '2º (Cor): escolha o preenchimento que ainda não apareceu na última linha.'
      ]
    }
  };
}

// =========================================================================
// API PÚBLICA DO GERADOR
// =========================================================================
export function generateR1Question(moduleId, { seed = null } = {}) {
  const rng = createRng(seed);
  switch (moduleId) {
    case 'simetria':
      return generateSimetria(rng);
    case 'quantidade':
      return generateQuantidade(rng);
    case 'rotacao':
      return generateRotacao(rng);
    case 'cores':
      return generateCores(rng);
    case 'analogia':
      return generateAnalogia(rng);
    case 'sobreposicao_soma':
    case 'sobreposicao_cancelar':
    case 'sobreposicao_mista':
      return generateSobreposicao(moduleId, rng);
    case 'combinadas':
      return generateCombinadas(rng);
    default:
      return generateSobreposicao('sobreposicao_soma', rng);
  }
}

// Monta baterias planejadas conforme o modo escolhido
export function buildR1SessionPlan({ mode = 'modulo', moduleId = 'sobreposicao_soma', count = 10, progress = null, seed = null } = {}) {
  const rng = createRng(seed);

  if (mode === 'modulo') {
    const targetId = R1_MODULES_BY_ID[moduleId] ? moduleId : 'simetria';
    return Array.from({ length: count }, (_, i) => ({
      index: i,
      moduleId: targetId,
      question: generateR1Question(targetId, { seed: seed !== null ? seed + i * 97 : null })
    }));
  }

  if (mode === 'sobreposicao') {
    // Escada suave: 3 soma -> 4 cancelamento -> 3 mista/interseção
    const seq = [
      'sobreposicao_soma', 'sobreposicao_soma', 'sobreposicao_soma',
      'sobreposicao_cancelar', 'sobreposicao_cancelar', 'sobreposicao_cancelar', 'sobreposicao_cancelar',
      'sobreposicao_mista', 'sobreposicao_mista', 'sobreposicao_mista'
    ].slice(0, count);
    return seq.map((modId, i) => ({
      index: i,
      moduleId: modId,
      question: generateR1Question(modId, { seed: seed !== null ? seed + i * 97 : null })
    }));
  }

  if (mode === 'simulado') {
    // Simulado estilo prova real R-1: 40 questões em dificuldade progressiva!
    // Início mais amigável (simetria/quantidade/rotação/cores) -> analogias -> sobreposições -> regras combinadas
    const blueprint = [
      'simetria', 'simetria', 'simetria', 'simetria',
      'quantidade', 'quantidade', 'quantidade', 'quantidade',
      'rotacao', 'rotacao', 'rotacao', 'rotacao',
      'cores', 'cores', 'cores', 'cores',
      'analogia', 'analogia', 'analogia', 'analogia', 'analogia',
      'sobreposicao_soma', 'sobreposicao_soma', 'sobreposicao_soma', 'sobreposicao_soma', 'sobreposicao_soma',
      'sobreposicao_cancelar', 'sobreposicao_cancelar', 'sobreposicao_cancelar', 'sobreposicao_cancelar', 'sobreposicao_cancelar',
      'sobreposicao_mista', 'sobreposicao_mista', 'sobreposicao_mista', 'sobreposicao_mista',
      'combinadas', 'combinadas', 'combinadas', 'combinadas', 'combinadas'
    ].slice(0, count);

    return blueprint.map((modId, i) => ({
      index: i,
      moduleId: modId,
      question: generateR1Question(modId, { seed: seed !== null ? seed + i * 131 : null })
    }));
  }

  // mode === 'diario': 10 questões adaptativas priorizando pontos fracos + sobreposição
  const weights = R1_MODULES.map((m) => {
    const stats = progress && progress.modules && progress.modules[m.id];
    const answered = stats ? Number(stats.answered) || 0 : 0;
    const correct = stats ? Number(stats.correct) || 0 : 0;
    const acc = answered > 0 ? correct / answered : 0.55;
    let w = (1.15 - acc) * 10;
    if (m.focus) w *= 1.45; // reforço extra nos módulos de sobreposição
    if (answered === 0) w += 2;
    return { id: m.id, weight: Math.max(1, w) };
  });

  const picked = [];
  for (let i = 0; i < count; i++) {
    const totalW = weights.reduce((s, x) => s + x.weight, 0);
    let r = rng() * totalW;
    let chosen = weights[0].id;
    for (const item of weights) {
      r -= item.weight;
      if (r <= 0) {
        chosen = item.id;
        break;
      }
    }
    picked.push(chosen);
  }

  // Ordena do módulo mais acessível para o mais desafiador na bateria diária
  picked.sort((a, b) => (R1_MODULES_BY_ID[a]?.order || 0) - (R1_MODULES_BY_ID[b]?.order || 0));

  return picked.map((modId, i) => ({
    index: i,
    moduleId: modId,
    question: generateR1Question(modId, { seed: seed !== null ? seed + i * 113 : null })
  }));
}
