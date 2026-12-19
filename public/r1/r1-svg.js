// Renderizador SVG vetorial de alto contraste para o Treino R-1
// Funciona tanto no navegador (mobile-first) quanto em Node.js (testes automatizados).

let svgIdSeq = 0;
function nextUid(prefix = 'r1p') {
  svgIdSeq += 1;
  return `${prefix}_${svgIdSeq}`;
}

export const STROKE_TEMPLATES = {
  box: {
    label: 'Quadrado e Cruz',
    guidePoints: [
      [18, 18], [50, 18], [82, 18],
      [18, 50], [50, 50], [82, 50],
      [18, 82], [50, 82], [82, 82]
    ],
    elements: {
      top:    { type: 'line', x1: 18, y1: 18, x2: 82, y2: 18, name: 'traço de cima' },
      right:  { type: 'line', x1: 82, y1: 18, x2: 82, y2: 82, name: 'traço da direita' },
      bottom: { type: 'line', x1: 18, y1: 82, x2: 82, y2: 82, name: 'traço de baixo' },
      left:   { type: 'line', x1: 18, y1: 18, x2: 18, y2: 82, name: 'traço da esquerda' },
      hMid:   { type: 'line', x1: 18, y1: 50, x2: 82, y2: 50, name: 'traço horizontal do meio' },
      vMid:   { type: 'line', x1: 50, y1: 18, x2: 50, y2: 82, name: 'traço vertical do meio' },
      diag1:  { type: 'line', x1: 18, y1: 18, x2: 82, y2: 82, name: 'diagonal (\\)' },
      diag2:  { type: 'line', x1: 82, y1: 18, x2: 18, y2: 82, name: 'diagonal (/)' },
      dotTL:  { type: 'dot', cx: 34, cy: 34, r: 5.5, name: 'bolinha superior esquerda' },
      dotTR:  { type: 'dot', cx: 66, cy: 34, r: 5.5, name: 'bolinha superior direita' },
      dotBL:  { type: 'dot', cx: 34, cy: 66, r: 5.5, name: 'bolinha inferior esquerda' },
      dotBR:  { type: 'dot', cx: 66, cy: 66, r: 5.5, name: 'bolinha inferior direita' }
    }
  },
  diamond: {
    label: 'Quadrado e Losango',
    guidePoints: [
      [18, 18], [50, 18], [82, 18],
      [18, 50], [50, 50], [82, 50],
      [18, 82], [50, 82], [82, 82]
    ],
    elements: {
      sqT:  { type: 'line', x1: 18, y1: 18, x2: 82, y2: 18, name: 'borda superior' },
      sqR:  { type: 'line', x1: 82, y1: 18, x2: 82, y2: 82, name: 'borda direita' },
      sqB:  { type: 'line', x1: 18, y1: 82, x2: 82, y2: 82, name: 'borda inferior' },
      sqL:  { type: 'line', x1: 18, y1: 18, x2: 18, y2: 82, name: 'borda esquerda' },
      dmTR: { type: 'line', x1: 50, y1: 18, x2: 82, y2: 50, name: 'diagonal superior direita' },
      dmBR: { type: 'line', x1: 82, y1: 50, x2: 50, y2: 82, name: 'diagonal inferior direita' },
      dmBL: { type: 'line', x1: 50, y1: 82, x2: 18, y2: 50, name: 'diagonal inferior esquerda' },
      dmTL: { type: 'line', x1: 18, y1: 50, x2: 50, y2: 18, name: 'diagonal superior esquerda' },
      axH:  { type: 'line', x1: 18, y1: 50, x2: 82, y2: 50, name: 'eixo horizontal' },
      axV:  { type: 'line', x1: 50, y1: 18, x2: 50, y2: 82, name: 'eixo vertical' }
    }
  },
  star: {
    label: 'Raios do Centro',
    guidePoints: [
      [50, 16], [74, 26], [84, 50], [74, 74],
      [50, 84], [26, 74], [16, 50], [26, 26],
      [50, 50]
    ],
    elements: {
      rN:  { type: 'line', x1: 50, y1: 50, x2: 50, y2: 16, name: 'raio para cima' },
      rNE: { type: 'line', x1: 50, y1: 50, x2: 74, y2: 26, name: 'raio superior direito' },
      rE:  { type: 'line', x1: 50, y1: 50, x2: 84, y2: 50, name: 'raio para direita' },
      rSE: { type: 'line', x1: 50, y1: 50, x2: 74, y2: 74, name: 'raio inferior direito' },
      rS:  { type: 'line', x1: 50, y1: 50, x2: 50, y2: 84, name: 'raio para baixo' },
      rSW: { type: 'line', x1: 50, y1: 50, x2: 26, y2: 74, name: 'raio inferior esquerdo' },
      rW:  { type: 'line', x1: 50, y1: 50, x2: 16, y2: 50, name: 'raio para esquerda' },
      rNW: { type: 'line', x1: 50, y1: 50, x2: 26, y2: 26, name: 'raio superior esquerdo' },
      ring: { type: 'circle', cx: 50, cy: 50, r: 34, name: 'círculo externo' },
      core: { type: 'dot', cx: 50, cy: 50, r: 6.5, name: 'ponto central' }
    }
  }
};

function renderStrokeElement(el, { color = '#0f172a', strokeWidth = 5.5, dashed = false, opacity = 1, showCancelCross = false } = {}) {
  const dashAttr = dashed ? ' stroke-dasharray="5 4"' : '';
  const opAttr = opacity < 1 ? ` opacity="${opacity}"` : '';
  let out = '';

  if (el.type === 'line') {
    out += `<line x1="${el.x1}" y1="${el.y1}" x2="${el.x2}" y2="${el.y2}" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round"${dashAttr}${opAttr} />`;
    if (showCancelCross) {
      const mx = (el.x1 + el.x2) / 2;
      const my = (el.y1 + el.y2) / 2;
      out += `<g opacity="0.95"><circle cx="${mx}" cy="${my}" r="6.5" fill="#ffffff" stroke="#dc2626" stroke-width="1.8" />` +
        `<line x1="${mx - 3}" y1="${my - 3}" x2="${mx + 3}" y2="${my + 3}" stroke="#dc2626" stroke-width="2" stroke-linecap="round" />` +
        `<line x1="${mx + 3}" y1="${my - 3}" x2="${mx - 3}" y2="${my + 3}" stroke="#dc2626" stroke-width="2" stroke-linecap="round" /></g>`;
    }
  } else if (el.type === 'circle') {
    out += `<circle cx="${el.cx}" cy="${el.cy}" r="${el.r}" fill="none" stroke="${color}" stroke-width="${strokeWidth}"${dashAttr}${opAttr} />`;
  } else if (el.type === 'dot') {
    if (dashed) {
      out += `<circle cx="${el.cx}" cy="${el.cy}" r="${el.r + 1}" fill="#ffffff" stroke="${color}" stroke-width="2.4" stroke-dasharray="3 2"${opAttr} />`;
    } else {
      out += `<circle cx="${el.cx}" cy="${el.cy}" r="${el.r}" fill="${color}"${opAttr} />`;
    }
  }
  return out;
}

function renderStrokesCell(cell, options = {}) {
  const tpl = STROKE_TEMPLATES[cell.template] || STROKE_TEMPLATES.box;
  const strokeColor = options.strokeColor || '#0f172a';
  const showGuides = cell.showGuides !== false;

  let body = '';
  if (showGuides && Array.isArray(tpl.guidePoints)) {
    body += '<g class="r1-guides">';
    for (const [gx, gy] of tpl.guidePoints) {
      body += `<circle cx="${gx}" cy="${gy}" r="2" fill="#cbd5e1" />`;
    }
    body += '</g>';
  }

  // Modo Raio-X colorido para explicação de sobreposição
  if (cell.xray) {
    const { onlyA = [], onlyB = [], bothKeep = [], bothCancel = [], dropped = [] } = cell.xray;
    for (const id of dropped) {
      if (tpl.elements[id]) body += renderStrokeElement(tpl.elements[id], { color: '#cbd5e1', strokeWidth: 4, dashed: true, opacity: 0.75 });
    }
    for (const id of onlyA) {
      if (tpl.elements[id]) body += renderStrokeElement(tpl.elements[id], { color: '#2563eb', strokeWidth: 5.5 });
    }
    for (const id of onlyB) {
      if (tpl.elements[id]) body += renderStrokeElement(tpl.elements[id], { color: '#ea580c', strokeWidth: 5.5 });
    }
    for (const id of bothKeep) {
      if (tpl.elements[id]) body += renderStrokeElement(tpl.elements[id], { color: '#059669', strokeWidth: 6.2 });
    }
    for (const id of bothCancel) {
      if (tpl.elements[id]) body += renderStrokeElement(tpl.elements[id], { color: '#dc2626', strokeWidth: 4.5, dashed: true, showCancelCross: true });
    }
    return body;
  }

  const keys = Array.isArray(cell.strokes) ? cell.strokes : [];
  for (const id of keys) {
    if (tpl.elements[id]) {
      body += renderStrokeElement(tpl.elements[id], { color: strokeColor, strokeWidth: 5.5 });
    }
  }
  return body;
}

function buildFillDefs(uid) {
  return `<defs>
    <pattern id="${uid}_stripe" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="8" height="8" fill="#ffffff" />
      <line x1="0" y1="0" x2="0" y2="8" stroke="#0f172a" stroke-width="3.2" />
    </pattern>
    <pattern id="${uid}_dots" width="9" height="9" patternUnits="userSpaceOnUse">
      <rect width="9" height="9" fill="#ffffff" />
      <circle cx="4.5" cy="4.5" r="2.1" fill="#0f172a" />
    </pattern>
  </defs>`;
}

function resolveFill(fill, uid) {
  if (fill === 'black') return '#0f172a';
  if (fill === 'striped') return `url(#${uid}_stripe)`;
  if (fill === 'dots') return `url(#${uid}_dots)`;
  if (fill === 'gray') return '#94a3b8';
  return '#ffffff';
}

function renderSingleShapePath(shape, size, fillAttr, strokeColor = '#0f172a', strokeWidth = 4) {
  const s = size;
  const h = s / 2;
  switch (shape) {
    case 'circle':
      return `<circle cx="50" cy="50" r="${h}" fill="${fillAttr}" stroke="${strokeColor}" stroke-width="${strokeWidth}" />`;
    case 'square':
      return `<rect x="${50 - h}" y="${50 - h}" width="${s}" height="${s}" rx="3" fill="${fillAttr}" stroke="${strokeColor}" stroke-width="${strokeWidth}" />`;
    case 'triangle': {
      const topY = 50 - h * 0.98;
      const botY = 50 + h * 0.86;
      const dx = h * 1.05;
      return `<polygon points="50,${topY.toFixed(1)} ${(50 + dx).toFixed(1)},${botY.toFixed(1)} ${(50 - dx).toFixed(1)},${botY.toFixed(1)}" fill="${fillAttr}" stroke="${strokeColor}" stroke-width="${strokeWidth}" stroke-linejoin="round" />`;
    }
    case 'diamond':
      return `<polygon points="50,${50 - h} ${50 + h},50 50,${50 + h} ${50 - h},50" fill="${fillAttr}" stroke="${strokeColor}" stroke-width="${strokeWidth}" stroke-linejoin="round" />`;
    case 'pentagon': {
      const pts = [];
      for (let i = 0; i < 5; i++) {
        const a = (-90 + i * 72) * (Math.PI / 180);
        pts.push(`${(50 + h * Math.cos(a)).toFixed(1)},${(50 + h * Math.sin(a)).toFixed(1)}`);
      }
      return `<polygon points="${pts.join(' ')}" fill="${fillAttr}" stroke="${strokeColor}" stroke-width="${strokeWidth}" stroke-linejoin="round" />`;
    }
    case 'hexagon': {
      const pts = [];
      for (let i = 0; i < 6; i++) {
        const a = (-90 + i * 60) * (Math.PI / 180);
        pts.push(`${(50 + h * Math.cos(a)).toFixed(1)},${(50 + h * Math.sin(a)).toFixed(1)}`);
      }
      return `<polygon points="${pts.join(' ')}" fill="${fillAttr}" stroke="${strokeColor}" stroke-width="${strokeWidth}" stroke-linejoin="round" />`;
    }
    case 'cross': {
      const t = s * 0.28;
      const ht = t / 2;
      const d = `M ${50 - ht} ${50 - h} H ${50 + ht} V ${50 - ht} H ${50 + h} V ${50 + ht} H ${50 + ht} V ${50 + h} H ${50 - ht} V ${50 + ht} H ${50 - h} V ${50 - ht} H ${50 - ht} Z`;
      return `<path d="${d}" fill="${fillAttr}" stroke="${strokeColor}" stroke-width="${strokeWidth}" stroke-linejoin="round" />`;
    }
    case 'arrow': {
      // Seta apontando para CIMA (rotacionável em 45°/90°)
      const d = `M 50 ${50 - h} L ${50 + h * 0.72} ${50 - h * 0.1} H ${50 + h * 0.26} V ${50 + h} H ${50 - h * 0.26} V ${50 - h * 0.1} H ${50 - h * 0.72} Z`;
      return `<path d="${d}" fill="${fillAttr}" stroke="${strokeColor}" stroke-width="${strokeWidth}" stroke-linejoin="round" />`;
    }
    case 'flag': {
      // Forma em L / bandeira assimétrica — excelente para rotação e espelho
      const x0 = 50 - h * 0.65;
      const x1 = 50 + h * 0.75;
      const y0 = 50 - h;
      const y1 = 50 + h;
      const d = `M ${x0} ${y1} V ${y0} H ${x1} V ${50 - h * 0.15} H ${x0 + s * 0.28} V ${y1} Z`;
      return `<path d="${d}" fill="${fillAttr}" stroke="${strokeColor}" stroke-width="${strokeWidth}" stroke-linejoin="round" />`;
    }
    case 'semicircle': {
      // Semicírculo com a parte arredondada para cima
      const r = h;
      const d = `M ${50 - r} ${50 + r * 0.35} A ${r} ${r} 0 0 1 ${50 + r} ${50 + r * 0.35} Z`;
      return `<path d="${d}" fill="${fillAttr}" stroke="${strokeColor}" stroke-width="${strokeWidth}" stroke-linejoin="round" />`;
    }
    case 'pac': {
      // Círculo com fatia faltando apontando para cima-direita (muito visível em giros!)
      const r = h;
      const d = `M 50 50 L ${50 + r} 50 A ${r} ${r} 0 1 1 50 ${50 - r} Z`;
      return `<path d="${d}" fill="${fillAttr}" stroke="${strokeColor}" stroke-width="${strokeWidth}" stroke-linejoin="round" />`;
    }
    case 'pointer': {
      // Relógio com ponteiro apontando para cima + círculo guia
      return `<circle cx="50" cy="50" r="${h}" fill="#ffffff" stroke="${strokeColor}" stroke-width="${strokeWidth}" />` +
        `<line x1="50" y1="50" x2="50" y2="${50 - h + 7}" stroke="${strokeColor}" stroke-width="5.5" stroke-linecap="round" />` +
        `<polygon points="50,${50 - h + 2} 44,${50 - h + 14} 56,${50 - h + 14}" fill="${strokeColor}" />` +
        `<circle cx="50" cy="50" r="4.5" fill="${strokeColor}" />`;
    }
    default:
      return `<circle cx="50" cy="50" r="${h}" fill="${fillAttr}" stroke="${strokeColor}" stroke-width="${strokeWidth}" />`;
  }
}

function renderShapeCell(cell, uid) {
  const sizeMap = { sm: 34, md: 52, lg: 68 };
  const outerSize = sizeMap[cell.size] || 58;
  const rot = Number(cell.rotation) || 0;
  const flipX = Boolean(cell.flipX);
  const flipY = Boolean(cell.flipY);

  const transforms = [];
  if (rot) transforms.push(`rotate(${rot} 50 50)`);
  if (flipX || flipY) {
    const sx = flipX ? -1 : 1;
    const sy = flipY ? -1 : 1;
    transforms.push(`translate(50 50) scale(${sx} ${sy}) translate(-50 -50)`);
  }
  const tfAttr = transforms.length ? ` transform="${transforms.join(' ')}"` : '';

  const outerFill = resolveFill(cell.fill || 'white', uid);
  let inner = '';
  if (cell.innerShape) {
    const innerFill = resolveFill(cell.innerFill || (cell.fill === 'black' ? 'white' : 'black'), uid);
    const innerStroke = cell.fill === 'black' ? '#ffffff' : '#0f172a';
    inner = renderSingleShapePath(cell.innerShape, outerSize * 0.44, innerFill, innerStroke, 3);
  }

  let badge = '';
  if (cell.cornerDot) {
    const pos = {
      TL: [22, 22], TR: [78, 22], BL: [22, 78], BR: [78, 78],
      T: [50, 15], R: [85, 50], B: [50, 85], L: [15, 50]
    }[cell.cornerDot];
    if (pos) {
      badge = `<circle cx="${pos[0]}" cy="${pos[1]}" r="6" fill="#0f172a" />`;
    }
  }

  return `<g${tfAttr}>${renderSingleShapePath(cell.shape, outerSize, outerFill)}${inner}</g>${badge}`;
}

function renderCountCell(cell, uid) {
  const count = Math.max(1, Math.min(9, Number(cell.count) || 1));
  const shape = cell.shape || 'circle';
  const fillAttr = resolveFill(cell.fill || 'black', uid);
  const layout = cell.layout || 'dice';

  if (layout === 'bars') {
    const totalW = 68;
    const gap = count > 1 ? Math.min(14, totalW / count) : 0;
    const barW = Math.max(5, Math.min(10, (totalW - gap * (count - 1)) / Math.max(1, count)));
    const usedW = count * barW + (count - 1) * gap;
    const startX = 50 - usedW / 2;
    const horiz = cell.orientation === 'horizontal';
    let out = '';
    for (let i = 0; i < count; i++) {
      const pos = startX + i * (barW + gap);
      if (horiz) {
        out += `<rect x="18" y="${pos.toFixed(1)}" width="64" height="${barW.toFixed(1)}" rx="3" fill="${fillAttr}" stroke="#0f172a" stroke-width="2.5" />`;
      } else {
        out += `<rect x="${pos.toFixed(1)}" y="18" width="${barW.toFixed(1)}" height="64" rx="3" fill="${fillAttr}" stroke="#0f172a" stroke-width="2.5" />`;
      }
    }
    return out;
  }

  const coordsByCount = {
    1: [[50, 50]],
    2: [[32, 50], [68, 50]],
    3: [[24, 50], [50, 50], [76, 50]],
    4: [[32, 32], [68, 32], [32, 68], [68, 68]],
    5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]],
    6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
    7: [[24, 24], [50, 24], [76, 24], [50, 50], [24, 76], [50, 76], [76, 76]],
    8: [[24, 24], [50, 24], [76, 24], [24, 50], [76, 50], [24, 76], [50, 76], [76, 76]],
    9: [[24, 24], [50, 24], [76, 24], [24, 50], [50, 50], [76, 50], [24, 76], [50, 76], [76, 76]]
  };
  const pts = coordsByCount[count] || coordsByCount[1];
  const r = count <= 3 ? 11.5 : (count <= 6 ? 9.5 : 8);

  let out = '';
  for (const [cx, cy] of pts) {
    if (shape === 'square') {
      out += `<rect x="${(cx - r).toFixed(1)}" y="${(cy - r).toFixed(1)}" width="${(r * 2).toFixed(1)}" height="${(r * 2).toFixed(1)}" rx="2" fill="${fillAttr}" stroke="#0f172a" stroke-width="2.5" />`;
    } else if (shape === 'triangle') {
      out += `<polygon points="${cx},${(cy - r).toFixed(1)} ${(cx + r * 1.05).toFixed(1)},${(cy + r * 0.9).toFixed(1)} ${(cx - r * 1.05).toFixed(1)},${(cy + r * 0.9).toFixed(1)}" fill="${fillAttr}" stroke="#0f172a" stroke-width="2.5" stroke-linejoin="round" />`;
    } else if (shape === 'diamond') {
      out += `<polygon points="${cx},${(cy - r).toFixed(1)} ${(cx + r).toFixed(1)},${cy} ${cx},${(cy + r).toFixed(1)} ${(cx - r).toFixed(1)},${cy}" fill="${fillAttr}" stroke="#0f172a" stroke-width="2.5" stroke-linejoin="round" />`;
    } else {
      out += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fillAttr}" stroke="#0f172a" stroke-width="2.5" />`;
    }
  }
  return out;
}

// Peça de quadrante para completar desenhos simétricos (Módulo 1 — clássico início do R-1)
function renderSymTileCell(cell, uid) {
  const { pattern, corner = 'BR', flipH = false, flipV = false, variant = 0, invertFill = false } = cell;
  // Desenhamos sempre a peça base assumindo que o CENTRO do desenho grande está no canto superior esquerdo (0, 0) da peça BR.
  // Depois aplicamos espelhamento para TL, TR, BL (ou distrações).
  let sx = corner === 'TL' || corner === 'BL' ? -1 : 1;
  let sy = corner === 'TL' || corner === 'TR' ? -1 : 1;
  if (flipH) sx *= -1;
  if (flipV) sy *= -1;

  const tx = sx === -1 ? 100 : 0;
  const ty = sy === -1 ? 100 : 0;
  const fillMain = invertFill ? '#ffffff' : '#0f172a';
  const fillAlt = invertFill ? '#0f172a' : `url(#${uid}_stripe)`;

  let art = '';
  if (pattern === 'concentric') {
    // Arcos concêntricos partindo do centro (0,0)
    const radii = variant === 1 ? [28, 56, 84] : [34, 68];
    for (const r of radii) {
      art += `<path d="M ${r} 0 A ${r} ${r} 0 0 1 0 ${r}" fill="none" stroke="#0f172a" stroke-width="6" />`;
    }
    if (variant === 0) {
      art += `<path d="M 0 0 L 22 0 A 22 22 0 0 1 0 22 Z" fill="${fillMain}" />`;
    } else {
      art += `<circle cx="72" cy="72" r="9" fill="${fillMain}" stroke="#0f172a" stroke-width="3" />`;
    }
  } else if (pattern === 'diamond_frame') {
    // Losango central + moldura de canto + diagonal
    art += `<line x1="0" y1="68" x2="68" y2="0" stroke="#0f172a" stroke-width="6" stroke-linecap="round" />`;
    art += `<line x1="0" y1="36" x2="36" y2="0" stroke="#0f172a" stroke-width="5" stroke-linecap="round" />`;
    if (variant === 0) {
      art += `<polygon points="0,0 36,0 0,36" fill="${fillMain}" />`;
    } else {
      art += `<rect x="64" y="64" width="22" height="22" fill="${fillMain}" stroke="#0f172a" stroke-width="3" />`;
    }
    art += `<line x1="0" y1="0" x2="88" y2="88" stroke="#0f172a" stroke-width="4.5" stroke-linecap="round" />`;
  } else if (pattern === 'stripes_corner') {
    // Listras paralelas formando um V / losango + bloco no canto externo
    art += `<path d="M 0 24 L 24 0 M 0 50 L 50 0 M 0 76 L 76 0" stroke="#0f172a" stroke-width="5.5" stroke-linecap="round" />`;
    art += `<polygon points="56,92 92,56 92,92" fill="${fillMain}" stroke="#0f172a" stroke-width="3" />`;
  } else if (pattern === 'cross_frame') {
    // Cruz central + moldura interna quadrada + bolinha externa
    art += `<rect x="0" y="0" width="44" height="44" fill="${variant === 1 ? fillAlt : 'none'}" stroke="#0f172a" stroke-width="6" />`;
    art += `<line x1="0" y1="74" x2="74" y2="74" stroke="#0f172a" stroke-width="5.5" stroke-linecap="round" />`;
    art += `<line x1="74" y1="0" x2="74" y2="74" stroke="#0f172a" stroke-width="5.5" stroke-linecap="round" />`;
    art += `<circle cx="22" cy="22" r="8" fill="${fillMain}" stroke="#0f172a" stroke-width="2.5" />`;
  } else {
    // 'petals': pétala/folha apontando para o canto externo
    art += `<path d="M 0 0 Q 75 10 82 82 Q 10 75 0 0 Z" fill="${variant === 1 ? fillAlt : '#ffffff'}" stroke="#0f172a" stroke-width="5.5" />`;
    art += `<line x1="0" y1="0" x2="82" y2="82" stroke="#0f172a" stroke-width="4.5" />`;
    art += `<circle cx="30" cy="30" r="9" fill="${fillMain}" />`;
  }

  return `<g transform="translate(${tx} ${ty}) scale(${sx} ${sy})">${art}</g>`;
}

export function renderCellSvg(cell, { className = 'r1-cell-svg', ariaLabel = 'Figura geométrica', strokeColor } = {}) {
  if (!cell || cell.missing) {
    return `<svg viewBox="0 0 100 100" class="${className} r1-cell-missing-svg" role="img" aria-label="Peça faltando">
      <rect x="8" y="8" width="84" height="84" rx="12" fill="#eff6ff" stroke="#3b82f6" stroke-width="3.5" stroke-dasharray="7 5" />
      <text x="50" y="64" text-anchor="middle" font-size="44" font-weight="800" fill="#2563eb" font-family="system-ui, -apple-system, sans-serif">?</text>
    </svg>`;
  }

  const uid = nextUid();
  let inner = '';
  if (cell.kind === 'strokes') {
    inner = renderStrokesCell(cell, { strokeColor });
  } else if (cell.kind === 'shape') {
    inner = renderShapeCell(cell, uid);
  } else if (cell.kind === 'count') {
    inner = renderCountCell(cell, uid);
  } else if (cell.kind === 'symtile') {
    inner = renderSymTileCell(cell, uid);
  }

  return `<svg viewBox="0 0 100 100" class="${className}" role="img" aria-label="${ariaLabel}">
    ${buildFillDefs(uid)}
    <rect x="0" y="0" width="100" height="100" fill="#ffffff" />
    ${inner}
  </svg>`;
}

// Assinatura visual canônica para garantir que nenhuma alternativa seja visualmente igual a outra
export function getCellVisualSignature(cell) {
  if (!cell) return 'null';
  if (cell.missing) return 'missing';
  if (cell.kind === 'strokes') {
    const sorted = Array.from(new Set(cell.strokes || [])).sort().join(',');
    return `strokes:${cell.template}:${sorted}`;
  }
  if (cell.kind === 'count') {
    return `count:${cell.count}:${cell.shape}:${cell.fill}:${cell.layout || 'dice'}:${cell.orientation || ''}`;
  }
  if (cell.kind === 'symtile') {
    let sx = cell.corner === 'TL' || cell.corner === 'BL' ? -1 : 1;
    let sy = cell.corner === 'TL' || cell.corner === 'TR' ? -1 : 1;
    if (cell.flipH) sx *= -1;
    if (cell.flipV) sy *= -1;
    return `symtile:${cell.pattern}:${cell.variant || 0}:${sx}:${sy}:${cell.invertFill ? 1 : 0}`;
  }
  if (cell.kind === 'shape') {
    // Normaliza rotação de acordo com a simetria rotacional da forma
    let rot = ((Number(cell.rotation) || 0) % 360 + 360) % 360;
    const symPeriod = {
      circle: 1,
      square: 90,
      diamond: 90,
      cross: 90,
      hexagon: 60,
      pentagon: 72,
      triangle: 120
    }[cell.shape] || 360;
    if (!cell.cornerDot) {
      rot = symPeriod === 1 ? 0 : rot % symPeriod;
    }
    const flipKey = (cell.shape === 'flag' || cell.shape === 'pac')
      ? `${cell.flipX ? 1 : 0}:${cell.flipY ? 1 : 0}`
      : '0:0';
    return `shape:${cell.shape}:${cell.fill}:${cell.size || 'md'}:${rot}:${flipKey}:${cell.innerShape || ''}:${cell.innerFill || ''}:${cell.cornerDot || ''}`;
  }
  return JSON.stringify(cell);
}
