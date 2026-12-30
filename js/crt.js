// Pós-processador 1982: força cada pixel para a paleta mestra de 16 cores,
// usando dither ordenado (Bayer 4x4) entre as duas cores mais próximas, e limita
// o número de cores por linha de varredura (regra clássica de vídeo 8-bit).
// Também guarda os padrões (CanvasPattern) usados nos faróis e na poeira.

import { PAL } from './palette.js';

const W = 160, H = 192;
const MAX_PER_LINE = 6;

const PAL_RGB = PAL.map((h) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
});
const PAL_U32 = new Uint32Array(16);
for (let i = 0; i < 16; i++) {
  const [r, g, b] = PAL_RGB[i];
  PAL_U32[i] = (255 << 24) | (b << 16) | (g << 8) | r;
}

// Bayer 4x4 (0..15)
const BAYER = new Uint8Array([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]);

// LUT de 15 bits: [nível 0..16 no byte alto] | [segundo índice] | [primeiro índice]
const MAP = new Uint16Array(32768);
(function buildMap() {
  for (let i = 0; i < 32768; i++) {
    const r = ((i >> 10) & 31) * 8 + 4;
    const g = ((i >> 5) & 31) * 8 + 4;
    const b = (i & 31) * 8 + 4;
    let c1 = 0, d1 = 1e12, c2 = 1, d2 = 1e12;
    for (let k = 0; k < 16; k++) {
      const dr = r - PAL_RGB[k][0], dg = g - PAL_RGB[k][1], db = b - PAL_RGB[k][2];
      const d = dr * dr + dg * dg + db * db;
      if (d < d1) { d2 = d1; c2 = c1; d1 = d; c1 = k; }
      else if (d < d2) { d2 = d; c2 = k; }
    }
    const a = PAL_RGB[c1], bcol = PAL_RGB[c2];
    const vx = bcol[0] - a[0], vy = bcol[1] - a[1], vz = bcol[2] - a[2];
    const len2 = vx * vx + vy * vy + vz * vz || 1;
    let t = ((r - a[0]) * vx + (g - a[1]) * vy + (b - a[2]) * vz) / len2;
    if (t < 0) t = 0; else if (t > 1) t = 1;
    let lv = Math.round(t * 16);
    // Cores sólidas (ou muito próximas de uma cor mestra) nunca recebem salpicado.
    if (d1 < 340 || lv <= 1) lv = 0;
    else if (lv >= 15) lv = 16;
    MAP[i] = (lv << 8) | (c2 << 4) | c1;
  }
})();

// Para cada cor, ordem das outras 16 da mais próxima para a mais distante.
const NEAR = new Uint8Array(16 * 16);
for (let i = 0; i < 16; i++) {
  const order = [];
  for (let j = 0; j < 16; j++) {
    if (j === i) continue;
    const dr = PAL_RGB[i][0] - PAL_RGB[j][0];
    const dg = PAL_RGB[i][1] - PAL_RGB[j][1];
    const db = PAL_RGB[i][2] - PAL_RGB[j][2];
    order.push([dr * dr + dg * dg + db * db, j]);
  }
  order.sort((a, b) => a[0] - b[0]);
  for (let j = 0; j < 15; j++) NEAR[i * 16 + j] = order[j][1];
}

// Buffers reutilizáveis (zero alocação por quadro).
let imgData = null;
let out32 = null;
const rowIdx = new Uint8Array(W);
const hist = new Int32Array(16);
const hc = new Int32Array(16);

/**
 * Aplica paleta + dither + orçamento de cores por linha ao contexto 160x192.
 * Devolve o ImageData final (só cores de PAL).
 */
export function processFrame(ctx, maxPerLine = MAX_PER_LINE) {
  if (!imgData) {
    imgData = ctx.createImageData(W, H);
    out32 = new Uint32Array(imgData.data.buffer);
  }
  const src = ctx.getImageData(0, 0, W, H).data;

  let si = 0;
  for (let y = 0; y < H; y++) {
    const brow = (y & 3) << 2;
    hist.fill(0);
    for (let x = 0; x < W; x++) {
      const r = src[si], g = src[si + 1], b = src[si + 2];
      si += 4;
      const u = MAP[((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3)];
      const lv = (u >> 8) & 31;
      const idx = lv > BAYER[brow | (x & 3)] ? ((u >> 4) & 15) : (u & 15);
      rowIdx[x] = idx;
      hist[idx]++;
    }

    if (maxPerLine < 16) {
      // verifica se já está dentro do orçamento
      let distinct = 0;
      let mask = 0;
      for (let k = 0; k < 16; k++) if (hist[k] > 0) { distinct++; mask |= 1 << k; }
      if (distinct > maxPerLine) {
        // escolhe as maxPerLine cores mais frequentes da linha
        hc.set(hist);
        let keepMask = 0;
        for (let n = 0; n < maxPerLine; n++) {
          let best = -1, bestC = -1;
          for (let k = 0; k < 16; k++) {
            if (hc[k] > bestC) { bestC = hc[k]; best = k; }
          }
          keepMask |= 1 << best;
          hc[best] = -1;
        }
        for (let x = 0; x < W; x++) {
          let c = rowIdx[x];
          if ((keepMask & (1 << c)) === 0) {
            for (let j = 0; j < 15; j++) {
              const cand = NEAR[c * 16 + j];
              if (keepMask & (1 << cand)) { c = cand; break; }
            }
            rowIdx[x] = c;
          }
        }
      } else {
        // sem remapeamento necessário
      }
    }

    const rowStart = y * W;
    for (let x = 0; x < W; x++) out32[rowStart + x] = PAL_U32[rowIdx[x]];
  }
  ctx.putImageData(imgData, 0, 0);
  return imgData;
}

/** Índices de paleta do último quadro processado (para testes). */
export function currentIndices() {
  return imgData ? out32 : null;
}

// ------------------------------------------------------------------
// Padrões dither reutilizáveis (faróis, poeira, sombra) — criados uma vez.
// ------------------------------------------------------------------

let patterns = null;

export function getPatterns(ctx) {
  if (patterns) return patterns;
  patterns = {};
  const make = (key, w, h, draw) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    draw(g);
    patterns[key] = ctx.createPattern(c, 'repeat');
  };

  // Tons de luz amarelos pontilhados sobre transparente
  const dotTone = (key, col, level) => {
    make(key, 4, 4, (g) => {
      g.fillStyle = col;
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 4; x++) {
          if (BAYER[(y << 2) | x] < level) g.fillRect(x, y, 1, 1);
        }
      }
    });
  };
  dotTone('beamSoft', PAL[7], 3);
  dotTone('beam1', PAL[9], 3);
  dotTone('beam2', PAL[7], 6);
  dotTone('beam3', PAL[9], 11);
  dotTone('beam4', PAL[10], 14);

  dotTone('dustSoft', PAL[8], 5);
  dotTone('dustMid', PAL[8], 10);
  dotTone('dustHard', PAL[7], 12);
  dotTone('dustDark', PAL[3], 8);

  dotTone('shade', PAL[0], 9);
  dotTone('shadeHard', PAL[0], 13);
  return patterns;
}
