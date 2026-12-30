// Fonte de blocos cheios estilo cartucho de 1982: pixels sólidos, sem vãos entre eles.
// Grade 5x7 por caractere, escalonada inteira (1x, 2x, 3x, 4x) com atlas em cache.

const RAW = {
  ' ': [0, 0, 0, 0, 0, 0, 0],
  'A': [14, 17, 17, 31, 17, 17, 17],
  'B': [30, 17, 17, 30, 17, 17, 30],
  'C': [14, 17, 16, 16, 16, 17, 14],
  'D': [30, 17, 17, 17, 17, 17, 30],
  'E': [31, 16, 16, 30, 16, 16, 31],
  'F': [31, 16, 16, 30, 16, 16, 16],
  'G': [14, 17, 16, 23, 17, 17, 15],
  'H': [17, 17, 17, 31, 17, 17, 17],
  'I': [14, 4, 4, 4, 4, 4, 14],
  'J': [7, 2, 2, 2, 2, 18, 12],
  'K': [17, 18, 20, 24, 20, 18, 17],
  'L': [16, 16, 16, 16, 16, 16, 31],
  'M': [17, 27, 21, 17, 17, 17, 17],
  'N': [17, 25, 21, 19, 17, 17, 17],
  'O': [14, 17, 17, 17, 17, 17, 14],
  'P': [30, 17, 17, 30, 16, 16, 16],
  'Q': [14, 17, 17, 17, 21, 18, 13],
  'R': [30, 17, 17, 30, 20, 18, 17],
  'S': [15, 16, 16, 14, 1, 1, 30],
  'T': [31, 4, 4, 4, 4, 4, 4],
  'U': [17, 17, 17, 17, 17, 17, 14],
  'V': [17, 17, 17, 17, 17, 10, 4],
  'W': [17, 17, 17, 17, 21, 27, 17],
  'X': [17, 17, 10, 4, 10, 17, 17],
  'Y': [17, 17, 10, 4, 4, 4, 4],
  'Z': [31, 1, 2, 4, 8, 16, 31],
  '0': [14, 17, 19, 21, 25, 17, 14],
  '1': [4, 12, 4, 4, 4, 4, 14],
  '2': [14, 17, 1, 6, 8, 16, 31],
  '3': [30, 1, 1, 14, 1, 1, 30],
  '4': [2, 6, 10, 18, 31, 2, 2],
  '5': [31, 16, 30, 1, 1, 17, 14],
  '6': [6, 8, 16, 30, 17, 17, 14],
  '7': [31, 1, 2, 4, 8, 8, 8],
  '8': [14, 17, 17, 14, 17, 17, 14],
  '9': [14, 17, 17, 15, 1, 2, 12],
  '.': [0, 0, 0, 0, 0, 0, 4],
  ',': [0, 0, 0, 0, 0, 4, 8],
  ':': [0, 4, 4, 0, 4, 4, 0],
  '-': [0, 0, 0, 14, 0, 0, 0],
  '+': [0, 4, 4, 31, 4, 4, 0],
  '!': [4, 4, 4, 4, 4, 0, 4],
  '?': [14, 17, 1, 2, 4, 0, 4],
  '/': [1, 1, 2, 4, 8, 16, 16],
  "'": [4, 4, 8, 0, 0, 0, 0],
  '%': [25, 25, 2, 4, 8, 19, 19],
  '(': [2, 4, 8, 8, 8, 4, 2],
  ')': [8, 4, 2, 2, 2, 4, 8],
  '>': [16, 8, 4, 2, 4, 8, 16],
  '<': [1, 2, 4, 8, 4, 2, 1],
  '=': [0, 0, 31, 0, 31, 0, 0],
  '_': [0, 0, 0, 0, 0, 0, 31],
  '*': [0, 21, 14, 31, 14, 21, 0],
  '·': [0, 0, 0, 4, 0, 0, 0],
  // Acentos dentro da grade 5x7 sólida
  'Á': [6, 14, 17, 31, 17, 17, 17],
  'À': [12, 6, 14, 17, 31, 17, 17],
  'Â': [4, 10, 14, 17, 31, 17, 17],
  'Ã': [11, 20, 14, 17, 31, 17, 17],
  'É': [6, 31, 16, 30, 16, 16, 31],
  'Ê': [4, 10, 31, 16, 30, 16, 31],
  'Í': [2, 4, 14, 4, 4, 4, 14],
  'Ó': [6, 14, 17, 17, 17, 17, 14],
  'Ô': [4, 10, 14, 17, 17, 17, 14],
  'Õ': [11, 20, 14, 17, 17, 17, 14],
  'Ú': [4, 8, 17, 17, 17, 17, 14],
  'Ç': [14, 17, 16, 16, 17, 14, 6],
  // ícones: envelope
  '~': [31, 17, 27, 17, 17, 17, 31],
};

export const PRESETS = {
  sm:    { dw: 1, dh: 1, gx: 0, gy: 0, tr: 1 },  // glifo 5x7, avanço 6
  md:    { dw: 2, dh: 2, gx: 0, gy: 0, tr: 2 },  // glifo 10x14 (blocos grandes)
  lg:    { dw: 3, dh: 3, gx: 0, gy: 0, tr: 2 },  // glifo 15x21
  title: { dw: 4, dh: 4, gx: 0, gy: 0, tr: 2 },  // glifo 20x28
  num:   { dw: 5, dh: 5, gx: 0, gy: 0, tr: 4 },  // algarismo 25x35
};

const atlas = new Map();

function glyphCanvas(ch, color, st) {
  const key = ch + '|' + color + '|' + st.dw + ',' + st.dh;
  let c = atlas.get(key);
  if (c) return c;
  if (atlas.size > 2000) atlas.clear();
  const bits = RAW[ch] || RAW[ch.toUpperCase()] || RAW['?'];
  const w = 5 * st.dw, h = 7 * st.dh;
  c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = color;
  for (let row = 0; row < 7; row++) {
    const b = bits[row];
    if (!b) continue;
    // mescla colunas contíguas em um único fillRect por linha
    let col = 0;
    while (col < 5) {
      if (!(b & (16 >> col))) { col++; continue; }
      let c1 = col + 1;
      while (c1 < 5 && (b & (16 >> c1))) c1++;
      g.fillRect(col * st.dw, row * st.dh, (c1 - col) * st.dw, st.dh);
      col = c1;
    }
  }
  atlas.set(key, c);
  return c;
}

export function dotHeight(st = PRESETS.sm) {
  return 7 * st.dh;
}

/** Calcula preset e avanço efetivos respeitando maxW sem sobrepor letras. */
function fitStyle(s, st, opts) {
  const order = [st];
  if (st !== PRESETS.sm) order.push(PRESETS.md, PRESETS.sm);
  let useSt = st;
  let tracking = opts.tracking !== undefined ? opts.tracking : st.tr;
  let stepX = 5 * useSt.dw + tracking;

  if (opts.maxW) {
    for (const cand of order) {
      const gw = 5 * cand.dw;
      const trk = opts.tracking !== undefined ? opts.tracking : cand.tr;
      const sp = gw + trk;
      const w = s.length > 0 ? (s.length - 1) * sp + gw : 0;
      useSt = cand; tracking = trk; stepX = sp;
      if (w <= opts.maxW) break;
    }
    const gw = 5 * useSt.dw;
    // garante no mínimo 0 de espaço extra entre grades (margens do bitmap ainda separam)
    const minStep = gw;
    const fitStep = s.length > 1 ? Math.floor((opts.maxW - gw) / (s.length - 1)) : gw + tracking;
    if ((s.length - 1) * stepX + gw > opts.maxW) {
      stepX = Math.max(minStep, fitStep);
      tracking = stepX - gw;
    }
  }
  if (opts.stepX) stepX = Math.max(5 * useSt.dw, opts.stepX);
  const gw = 5 * useSt.dw;
  const width = s.length > 0 ? (s.length - 1) * stepX + gw : 0;
  return { useSt, stepX, width, tracking };
}

export function dotWidth(str, st = PRESETS.sm, tracking) {
  const { width } = fitStyle(String(str).toUpperCase(), st, { tracking });
  return width;
}

/**
 * Desenha texto em blocos sólidos.
 * opts: { align: 'left'|'center'|'right', maxW, tracking, shadow, shadowOff }
 */
export function drawDots(ctx, str, x, y, color, st = PRESETS.sm, opts = {}) {
  const s = String(str).toUpperCase();
  if (!s.length) return 0;
  const { useSt, stepX, width } = fitStyle(s, st, opts);
  const align = opts.align || 'left';
  const ox = align === 'center' ? Math.round(x - width / 2) : align === 'right' ? Math.round(x - width) : Math.round(x);
  const oy = Math.round(y);

  const pass = (dx, dy, col) => {
    let cx = ox + dx;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (ch !== ' ') ctx.drawImage(glyphCanvas(ch, col, useSt), cx, oy + dy);
      cx += stepX;
    }
  };
  if (opts.shadow) {
    const so = opts.shadowOff !== undefined ? opts.shadowOff : st.dw;
    pass(so, so, opts.shadow);
  }
  pass(0, 0, color);
  return width;
}

export const drawText = drawDots;
export const textWidth = dotWidth;

export function drawPlaque(ctx, str, cx, y, color, st = PRESETS.sm, bg = '#101018', opts = {}) {
  const { width, useSt } = fitStyle(String(str).toUpperCase(), st, opts);
  const padX = opts.padX !== undefined ? opts.padX : 4;
  const padY = opts.padY !== undefined ? opts.padY : 3;
  const x0 = Math.round(cx - width / 2 - padX);
  const w = Math.round(width + padX * 2), h = dotHeight(useSt) + padY * 2;
  const yy = Math.round(y - padY);
  ctx.fillStyle = bg;
  ctx.fillRect(x0, yy, w, h);
  if (opts.border) {
    ctx.fillStyle = opts.border;
    ctx.fillRect(x0, yy, w, 1);
    ctx.fillRect(x0, yy + h - 1, w, 1);
    ctx.fillRect(x0, yy, 1, h);
    ctx.fillRect(x0 + w - 1, yy, 1, h);
  }
  drawDots(ctx, str, cx, y, color, st, { align: 'center', ...opts });
  return h;
}

/** Logotipo em blocos sólidos com chanfro e extrusão (face, topo, sombra média, sombra escura). */
export function drawHeroDots(ctx, str, cx, y, st, face, topCol, midCol, darkCol) {
  const tracking = st.tr;
  const gw = 5 * st.dw;
  const stepX = gw + tracking;
  const w = (str.length - 1) * stepX + gw;
  const ox = Math.round(cx - w / 2);
  const oy = Math.round(y);

  const layer = (dx, dy, col) => {
    let x0 = ox + dx;
    for (let i = 0; i < str.length; i++) {
      ctx.drawImage(glyphCanvas(str[i], col, st), x0, oy + dy);
      x0 += stepX;
    }
  };

  layer(st.dw, st.dh, darkCol);           // extrusão preta profunda
  layer(st.dw >> 1, st.dh >> 1, midCol);   // chanfro intermediário
  layer(0, 0, topCol);                    // filete de brilho no topo
  layer(0, Math.max(1, st.dh >> 2), face); // corpo da letra cobrindo até 1px do topo
  return w;
}
