// Cenário principal: céu em faixas com dither, sol listrado, nuvens, serras em
// camadas, pista pseudo-3D, sprites com recorte de lombada e o buggy do correio.

import { P, PAL } from './palette.js';
import { SEG, ROAD_W, CAM_H, FOCAL, VP_Y, DRAW_DIST, RUMBLE, heightAt } from './track.js';
import { SPR } from './sprites.js';
import { parseColor, mix, clamp } from './util.js';

export const W = 160, H = 192;

const PX1 = new Float32Array(DRAW_DIST), PY1 = new Float32Array(DRAW_DIST), PW1 = new Float32Array(DRAW_DIST);
const PX2 = new Float32Array(DRAW_DIST), PY2 = new Float32Array(DRAW_DIST), PW2 = new Float32Array(DRAW_DIST);
const SC = new Float32Array(DRAW_DIST), XO = new Float32Array(DRAW_DIST);
const CLIP = new Float32Array(DRAW_DIST);
const BUCKET = [];
for (let i = 0; i < DRAW_DIST; i++) BUCKET.push([]);

const SC_W = {
  mand1: 340, mand2: 370, mand3: 210, tree: 540, bush: 200, rock: 300,
  pole: 90, sign: 210, chevL: 165, chevR: 165, km: 70, guarda: 85,
  house1: 820, house2: 760, house3: 820, church: 1020, correio: 920,
};

const STARS = [];
(function () {
  let s = 987654321;
  const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  for (let i = 0; i < 48; i++) STARS.push([Math.floor(rnd() * W), Math.floor(34 + rnd() * 26), rnd()]);
})();

// Perfis periódicos de serra e chapada (3 camadas)
const RIDGES = [];
(function buildRidges() {
  for (let layer = 0; layer < 3; layer++) {
    const arr = new Float32Array(512);
    for (let i = 0; i < 512; i++) {
      const t = (i / 512) * Math.PI * 2;
      let h;
      if (layer === 0) {
        const sines = 16 * Math.sin(t * 3 + 0.7) + 10 * Math.sin(t * 7 + 1.9) + 5 * Math.sin(t * 13);
        const mesa = Math.round(Math.sin(t * 5 + 0.3) * 3) * 2.2;
        h = sines * 0.65 + mesa;
      } else if (layer === 1) {
        const raw = Math.sin(t * 4 + 2.1) * 9 + Math.sin(t * 9 + 0.4) * 4 + Math.sin(t * 15) * 2;
        h = Math.round(raw / 3.2) * 2.6 + 12;
      } else {
        h = 7 * Math.sin(t * 5 + 3.2) + 4 * Math.sin(t * 11 + 1.1) + 2 * Math.sin(t * 23);
      }
      arr[i] = Math.max(2, h);
    }
    RIDGES.push(arr);
  }
})();

// Céu em faixas com linhas de dither nas fronteiras (pré-renderizado por faixa)
const skyCache = new Map();
function skyStrip(look, yStart) {
  const key = yStart + '|' + look.bands.map((b) => {
    const c = parseColor(b);
    return ((c[0] >> 3) << 10) | ((c[1] >> 3) << 5) | (c[2] >> 3);
  }).join(',');
  let cnv = skyCache.get(key);
  if (cnv) return cnv;
  if (skyCache.size > 40) skyCache.clear();

  const h = VP_Y + 2;
  cnv = document.createElement('canvas');
  cnv.width = W; cnv.height = h;
  const g = cnv.getContext('2d');
  const n = look.bands.length;
  // faixas distribuídas só na área visível abaixo do painel
  const avail = h - yStart;
  g.fillStyle = look.bands[0];
  g.fillRect(0, 0, W, yStart + 1);
  let y = yStart;
  for (let i = 0; i < n; i++) {
    const bh = Math.max(3, Math.round(avail / n));
    g.fillStyle = look.bands[i];
    g.fillRect(0, y, W, bh);
    if (i < n - 1 && y + bh < h) {
      g.fillStyle = look.bands[i + 1];
      for (let xx = 0; xx < W; xx++) {
        if ((xx & 1) === 0) g.fillRect(xx, y + bh - 1, 1, 1);
        else g.fillRect(xx, y + bh - 2, 1, 1);
      }
    }
    y += bh;
  }
  g.fillStyle = look.bands[n - 1];
  g.fillRect(0, y, W, Math.max(0, h - y));
  skyCache.set(key, cnv);
  return cnv;
}

export function drawSky(ctx, look, t, yStart = 0) {
  ctx.drawImage(skyStrip(look, yStart), 0, 0);

  const starA = look.starAlpha !== undefined ? look.starAlpha : (look.stars ? 1 : 0);
  if (starA > 0.05) {
    ctx.globalAlpha = starA;
    ctx.fillStyle = P.cream;
    for (let i = 0; i < STARS.length; i++) {
      const s = STARS[i];
      if (s[2] > 0.78 && ((t * 2 + i) | 0) % 3 === 0) continue;
      const big = s[2] > 0.92;
      ctx.fillRect(s[0], s[1], big ? 2 : 1, big ? 2 : 1);
    }
    ctx.globalAlpha = 1;
  }

  if (look.orb) {
    const { x, y, r, col, col2 } = look.orb;
    for (let yy = -r; yy <= r; yy++) {
      if (yy > 0) {
        const gap = yy > r * 0.65 ? 2 : yy > r * 0.3 ? 3 : 5;
        if (yy % gap === 0) continue;
      }
      const w = Math.floor(Math.sqrt(Math.max(0, r * r - yy * yy)));
      ctx.fillStyle = yy < -r * 0.25 ? col : col2;
      ctx.fillRect(x - w, y + yy, w * 2 + 1, 1);
    }
    ctx.fillStyle = col2;
    for (let a = 0; a < 32; a++) {
      const ang = (a / 32) * Math.PI * 2;
      ctx.fillRect(Math.round(x + Math.cos(ang) * (r + 3)), Math.round(y + Math.sin(ang) * (r + 3)), 1, 1);
    }
  }

  const cFade = look.cloudFade !== undefined ? look.cloudFade : 1;
  if (cFade > 0.08) {
    ctx.globalAlpha = cFade;
    if (look.id === 5 || look.rain > 0.5) {
      for (let i = 0; i < 5; i++) {
        const x = ((i * 46 - t * 9) % 210 + 210) % 210 - 45;
        ctx.drawImage(SPR.clouds[i % 2][2].c, Math.round(x), 38 + (i % 3) * 4);
        ctx.drawImage(SPR.clouds[(i + 1) % 2][2].c, Math.round(x + 26), 43 + (i % 2) * 4);
      }
    } else if (look.dust < 0.6) {
      const setIdx = look.id === 3 ? 1 : 0;
      for (let i = 0; i < 4; i++) {
        const x = ((i * 57 + 12 - t * (2.2 + i * 0.4)) % 224 + 224) % 224 - 52;
        const spr = SPR.clouds[i % 2][setIdx];
        ctx.drawImage(spr.c, Math.round(x), 42 + ((i * 9) % 14));
      }
    }
    ctx.globalAlpha = 1;
  }

  // pássaros em V
  if (!look.stars && look.rain === 0 && look.dust === 0) {
    ctx.fillStyle = look.id === 3 ? P.ink : P.plum;
    for (let b = 0; b < 4; b++) {
      const bx = Math.round(((t * 11 + b * 19) % (W + 40)) - 20);
      const by = Math.round(24 + b * 4 + Math.sin(t * 2 + b) * 3);
      const up = ((t * 7 + b) | 0) % 2 === 0;
      ctx.fillRect(bx - 2, up ? by - 1 : by + 1, 2, 1);
      ctx.fillRect(bx, by, 1, 1);
      ctx.fillRect(bx + 1, up ? by - 1 : by + 1, 2, 1);
    }
  }
}

function drawSerraLayer(ctx, layer, scroll, topBase, hScale, bottomY, colMain, colRim) {
  const ridge = RIDGES[layer];
  const off = scroll * (0.35 + layer * 0.45);
  ctx.fillStyle = colMain;
  const spanW = 2;
  for (let x = 0; x < W; x += spanW) {
    const idx = Math.floor(x + off) & 511;
    const yTop = Math.round(topBase - ridge[idx] * hScale);
    ctx.fillRect(x, yTop, spanW, Math.max(1, bottomY - yTop));
  }
  if (colRim) {
    ctx.fillStyle = colRim;
    for (let x = 0; x < W; x += spanW) {
      const idx = Math.floor(x + off) & 511;
      const yTop = Math.round(topBase - ridge[idx] * hScale);
      ctx.fillRect(x, yTop, spanW, 1);
    }
  }
}

function quad(ctx, x1, y1, w1, x2, y2, w2) {
  ctx.beginPath();
  ctx.moveTo(x1 - w1, y1);
  ctx.lineTo(x1 + w1, y1);
  ctx.lineTo(x2 + w2, y2);
  ctx.lineTo(x2 - w2, y2);
  ctx.closePath();
  ctx.fill();
}

const rampCache = new Map();
function ramp(base, fog, amt) {
  const a = parseColor(base), b = parseColor(fog);
  const q = (v) => Math.round(v / 16);
  const key = q(a[0]) + ',' + q(a[1]) + ',' + q(a[2]) + ':' + q(b[0]) + ',' + q(b[1]) + ',' + q(b[2]) + ':' + Math.round(amt * 16);
  let out = rampCache.get(key);
  if (out) return out;
  if (rampCache.size > 1200) rampCache.clear();
  out = new Array(8);
  for (let i = 0; i < 8; i++) {
    const t = (i / 7) * amt;
    out[i] = 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * t) + ',' +
      Math.round(a[1] + (b[1] - a[1]) * t) + ',' +
      Math.round(a[2] + (b[2] - a[2]) * t) + ')';
  }
  rampCache.set(key, out);
  return out;
}

function drawSpriteClipped(ctx, s, cx, baseY, destW, clipY) {
  const destH = destW * (s.h / s.w);
  if (destW < 1 || destH < 1) return;
  const topY = Math.round(baseY - destH);
  const botY = Math.round(baseY);
  const visBot = Math.min(botY, Math.round(clipY));
  if (visBot <= topY) return;
  const srcH = s.h * ((visBot - topY) / (botY - topY));
  ctx.drawImage(s.c, 0, 0, s.w, srcH, Math.round(cx - destW / 2), topY, Math.max(1, Math.round(destW)), Math.max(1, visBot - topY));
}

export function drawRoad(ctx, view, look) {
  const segs = view.segs;
  const camZ = view.camZ;
  const camX = view.playerX * ROAD_W;
  const camY = view.playerY + CAM_H;
  const focal = view.focal || FOCAL;

  const baseIndex = Math.min(segs.length - 2, Math.max(0, Math.floor(camZ / SEG)));
  const basePercent = (camZ - baseIndex * SEG) / SEG;

  const amt = look.fogAmt;
  // Névoa no chão pode ser densa; no asfalto, zebras e faixa é limitada para a pista nunca sumir.
  const roadAmt = Math.min(0.48, amt);
  const rumAmt = Math.min(0.42, amt);
  const laneAmt = Math.min(0.34, amt);
  const cRoadL = ramp(look.roadL, look.fogCol, roadAmt);
  const cRoadD = ramp(look.roadD, look.fogCol, roadAmt);
  const cRumL = ramp(look.rumbleL, look.fogCol, rumAmt);
  const cRumD = ramp(look.rumbleD, look.fogCol, rumAmt);
  const cLane = ramp(look.lane, look.fogCol, laneAmt);
  const cGr0 = ramp(look.ground[0], look.fogCol, amt);
  const cGr1 = ramp(look.groundAlt[0], look.fogCol, amt);
  const cShd = ramp(look.shoulder, look.fogCol, roadAmt);
  const cWet = ramp(PAL[15], look.fogCol, roadAmt * 0.7);

  // níveis de iluminação dos faróis: cores puras da paleta (zero xadrez de dither)
  const NL_L = [PAL[1], PAL[1], PAL[2], PAL[2], PAL[3], PAL[8]];
  const NL_D = [PAL[1], PAL[1], PAL[2], PAL[3], PAL[3], PAL[8]];
  const NL_RML = [PAL[3], PAL[3], PAL[2], PAL[9], PAL[9], PAL[10]];
  const NL_RMD = [PAL[1], PAL[1], PAL[4], PAL[4], PAL[4], PAL[4]];
  const NL_LN = [PAL[1], PAL[3], PAL[7], PAL[7], PAL[9], PAL[10]];
  const useNightRoad = look.dark > 0.6;

  for (let i = 0; i < DRAW_DIST; i++) BUCKET[i].length = 0;

  let x = 0, dx = -(segs[baseIndex].curve * basePercent);
  let count = 0;
  let minRoadY = VP_Y;

  for (let n = 0; n < DRAW_DIST; n++) {
    const si = baseIndex + n;
    if (si >= segs.length - 1) break;
    const seg = segs[si];
    const z1 = si * SEG - camZ;
    const z2 = z1 + SEG;
    count = n + 1;
    if (z2 > 8) {
      const zz1 = z1 < 8 ? 8 : z1;
      const s1 = focal / zz1;
      const s2 = focal / z2;
      PX1[n] = W / 2 + s1 * (x - camX);
      PX2[n] = W / 2 + s2 * (x + dx - camX);
      PY1[n] = VP_Y + s1 * (camY - seg.y);
      PY2[n] = VP_Y + s2 * (camY - segs[si + 1].y);
      PW1[n] = s1 * ROAD_W;
      PW2[n] = s2 * ROAD_W;
      SC[n] = s1;
      XO[n] = x;
      if (PY2[n] < minRoadY) minRoadY = PY2[n];
    } else {
      PY1[n] = 1e6; PY2[n] = 1e6;
    }
    x += dx;
    dx += seg.curve;
  }

  const groundTop = Math.min(VP_Y + 10, Math.max(VP_Y - 34, Math.floor(minRoadY)));
  const sr = look.serra;
  drawSerraLayer(ctx, 0, view.scroll || 0, VP_Y - 3, 0.68, groundTop, sr[0], null);
  drawSerraLayer(ctx, 1, view.scroll || 0, VP_Y, 0.58, groundTop, sr[1], sr[3]);
  drawSerraLayer(ctx, 2, view.scroll || 0, VP_Y + 2, 0.5, groundTop, sr[2], null);

  ctx.fillStyle = cGr0[7];
  ctx.fillRect(0, groundTop, W, H - groundTop);

  // PASSADA 1 — pista de perto para longe (guarda a linha de horizonte de cada lombada)
  let maxy = H + 2;
  for (let n = 0; n < count; n++) {
    CLIP[n] = maxy;
    const y1 = PY1[n], y2 = PY2[n];
    const z1 = (baseIndex + n) * SEG - camZ;
    if (z1 < 8 || y2 >= y1 || y2 >= maxy || y1 < 0 || y2 > H + 60) continue;

    const si = baseIndex + n;
    const seg = segs[si];
    const fi = Math.min(7, ((n / DRAW_DIST) * 8) | 0);
    const light = ((si / RUMBLE) | 0) % 2 === 0;

    // chão cobre de y2 até o limite do segmento mais próximo (maxy)
    const gy0 = Math.max(0, y2);
    const gy1 = Math.min(H, maxy);
    if (gy1 > gy0) {
      ctx.fillStyle = ((si / 6) | 0) % 2 === 0 ? cGr0[fi] : cGr1[fi];
      ctx.fillRect(0, gy0, W, gy1 - gy0);
    }
    maxy = y2;

    const w1 = PW1[n], w2 = PW2[n];
    if (w1 < 0.35 && w2 < 0.35) continue;
    const x1 = PX1[n], x2 = PX2[n];
    const rw1 = Math.max(0.6, w1 * 0.16), rw2 = Math.max(0.6, w2 * 0.16);

    let rdL = cRoadL[fi], rdD = cRoadD[fi], rmL = cRumL[fi], rmD = cRumD[fi], ln = cLane[fi];
    if (useNightRoad) {
      const hl = Math.max(0, Math.min(1, 1 - (188 - y2) / 100));
      const lv = Math.round(hl * 5);
      rdL = NL_L[lv]; rdD = NL_D[lv];
      rmL = NL_RML[lv]; rmD = NL_RMD[lv];
      ln = NL_LN[lv];
    }

    ctx.fillStyle = cShd[fi];
    quad(ctx, x1, y1, w1 + rw1 * 1.5, x2, y2, w2 + rw2 * 1.5);

    ctx.fillStyle = light ? rmL : rmD;
    quad(ctx, x1, y1, w1 + rw1, x2, y2, w2 + rw2);

    ctx.fillStyle = light ? rdL : rdD;
    quad(ctx, x1, y1, w1, x2, y2, w2);

    if ((si % 12) < 5 && w1 > 2) {
      ctx.fillStyle = ln;
      quad(ctx, x1, y1, Math.max(0.5, w1 * 0.03), x2, y2, Math.max(0.5, w2 * 0.03));
    }

    if (seg.finish && w1 > 3) {
      ctx.fillStyle = P.cream;
      for (let c = 0; c < 8; c++) {
        if (((c + (si % 2)) & 1) === 0) continue;
        const f0 = -1 + (2 * c) / 8, f1 = -1 + (2 * (c + 1)) / 8;
        ctx.beginPath();
        ctx.moveTo(x1 + f0 * w1, y1);
        ctx.lineTo(x1 + f1 * w1, y1);
        ctx.lineTo(x2 + f1 * w2, y2);
        ctx.lineTo(x2 + f0 * w2, y2);
        ctx.closePath();
        ctx.fill();
      }
    }

    if (look.rain > 0.15 && w1 > 6 && (si % 3 === 0)) {
      ctx.fillStyle = cWet[fi];
      const off = ((si * 37) % 60) / 100 - 0.3;
      ctx.fillRect(Math.round(x1 + off * w1), Math.round(y2), Math.max(1, Math.round(w1 * 0.24)), Math.max(1, Math.round(y1 - y2)));
    }
  }

  // fator de névoa e entrada suave no horizonte (nada nasce de estalo na borda do desenho)
  const maxZ = DRAW_DIST * SEG;
  const distFade = (zRel, fogK) => {
    const dt0 = clamp(zRel / maxZ, 0, 1);
    const edge = clamp((1 - dt0) * 8, 0, 1); // desvanece até sumir no último trecho
    return clamp((1 - look.fogAmt * fogK * Math.pow(dt0, 0.7)) * edge, 0, 1);
  };

  // PASSADA 2 — cenário, tráfego e portal de longe para perto
  // Tráfego usa posição exata interpolada em z (não pula de segmento em segmento) e ordem por z real.
  const vehicles = view.vehicles;
  visCars.length = 0;
  for (let i = 0; i < vehicles.length; i++) {
    const v = vehicles[i];
    const zRel = v.z - camZ;
    if (zRel < 25 || zRel > maxZ) continue;
    const segF = v.z / SEG;
    const n = Math.floor(segF) - baseIndex;
    if (n < 0 || n >= count - 1) continue;
    const fr = segF - Math.floor(segF);
    const xRoad = XO[n] + (XO[n + 1] - XO[n]) * fr;
    const s = focal / zRel;
    const yBase = VP_Y + s * (camY - heightAt(segs, v.z));
    const dw = v.w * s;
    const sx = W / 2 + s * (xRoad + (v.x !== undefined ? v.x : v.off) * ROAD_W - camX);
    if (sx < -dw - 12 || sx > W + dw + 12) continue;
    v._sx = sx; v._dw = dw; v._by = yBase; v._n = n;
    visCars.push(v);
  }
  visCars.sort(byZDesc);

  let vi = 0;
  for (let n = count - 1; n >= 0; n--) {
    const y1 = PY1[n];
    if (y1 < -10 || PY1[n] > H + 90) continue;
    const clipY = CLIP[n];
    const si = baseIndex + n;
    const seg = segs[si];

    if (seg.sprites) {
      const aSpr = distFade(n * SEG, 0.95);
      if (aSpr > 0.02) {
        ctx.globalAlpha = aSpr;
        for (let k = 0; k < seg.sprites.length; k++) {
          const sp = seg.sprites[k];
          const spr = SPR[sp.s];
          if (!spr) continue;
          const dw = SC[n] * (SC_W[sp.s] || 300);
          if (dw < 0.8) continue;
          const sx = W / 2 + SC[n] * (XO[n] + sp.off * ROAD_W - camX);
          if (sx < -dw || sx > W + dw) continue;
          drawSpriteClipped(ctx, spr, sx, y1, dw, clipY);
        }
        ctx.globalAlpha = 1;
        if (look.dark > 0.5) {
          for (let k = 0; k < seg.sprites.length; k++) {
            const sp = seg.sprites[k];
            if (sp.s !== 'sign' && sp.s !== 'chevR' && sp.s !== 'chevL') continue;
            const dw = SC[n] * (SC_W[sp.s] || 300);
            if (dw <= 5) continue;
            const sx = W / 2 + SC[n] * (XO[n] + sp.off * ROAD_W - camX);
            ctx.fillStyle = P.gold;
            ctx.fillRect(Math.round(sx - dw * 0.2), Math.round(y1 - dw * 0.9), 2, 1);
            ctx.fillRect(Math.round(sx + dw * 0.1), Math.round(y1 - dw * 0.9), 2, 1);
          }
        }
      }
    }

    // desenha os carros deste segmento (visCars está em ordem decrescente de z)
    while (vi < visCars.length && visCars[vi]._n <= n) {
      const v = visCars[vi++];
      drawOneCar(ctx, v, clipY, look, distFade(v.z - camZ, 0.75));
    }

    if (seg.gate && y1 < clipY + 4) {
      ctx.globalAlpha = distFade((baseIndex + n) * SEG - camZ, 0.2);
      drawGate(ctx, view, PX1[n], y1, PW1[n], SC[n]);
      ctx.globalAlpha = 1;
    }
  }
  while (vi < visCars.length) {
    const v = visCars[vi++];
    drawOneCar(ctx, v, CLIP[clamp(v._n, 0, count - 1)], look, distFade(v.z - camZ, 0.75));
  }
  ctx.globalAlpha = 1;
}

const visCars = [];
function byZDesc(a, b) { return b.z - a.z; }

function drawOneCar(ctx, v, clipY, look, alpha) {
  const spr = SPR[v.s];
  if (!spr) return;
  const dw = v._dw;
  const y1 = v._by;
  const sx = v._sx;
  if (y1 - dw * (spr.h / spr.w) > clipY || y1 < -4) return;
  ctx.globalAlpha = alpha;
  drawSpriteClipped(ctx, spr, sx, y1, dw, clipY);
  ctx.globalAlpha = 1;

  if ((look.dark > 0.2 || look.rain > 0.3 || look.fogAmt > 0.5) && dw > 4 && y1 < clipY + 2 && spr.lights) {
    const s = Math.max(1, Math.round(dw * 0.09));
    ctx.globalAlpha = Math.min(1, alpha + 0.3);
    ctx.fillStyle = P.red;
    for (let li = 0; li < spr.lights.length; li++) {
      const lx = sx - dw / 2 + spr.lights[li][0] * dw;
      const ly = y1 - dw * (spr.h / spr.w) + spr.lights[li][1] * dw * (spr.h / spr.w);
      ctx.fillRect(Math.round(lx - s / 2), Math.round(ly - s / 2), s, s);
    }
    if (look.rain > 0.3 && dw > 10) {
      ctx.fillStyle = P.rust;
      ctx.fillRect(Math.round(sx - dw * 0.34), Math.round(y1 + 1), 2, Math.max(1, Math.round(dw * 0.12)));
      ctx.fillRect(Math.round(sx + dw * 0.3), Math.round(y1 + 1), 2, Math.max(1, Math.round(dw * 0.12)));
    }
    ctx.globalAlpha = 1;
  }
}

function drawGate(ctx, view, x1, y1, w1, s) {
  const postW = Math.max(1, Math.round(s * 90));
  const topY = y1 - s * 2500;
  const lx = x1 - w1 * 1.25, rx = x1 + w1 * 1.25;
  if (topY < -20 || y1 > H || rx - lx < 4) return;
  ctx.fillStyle = P.ink;
  ctx.fillRect(Math.round(lx - postW / 2), Math.round(topY), postW + 1, Math.round(y1 - topY));
  ctx.fillRect(Math.round(rx - postW / 2), Math.round(topY), postW + 1, Math.round(y1 - topY));
  ctx.fillStyle = P.cream;
  ctx.fillRect(Math.round(lx - postW / 2), Math.round(topY), Math.max(1, Math.floor(postW / 2)), Math.round(y1 - topY));
  ctx.fillRect(Math.round(rx - postW / 2), Math.round(topY), Math.max(1, Math.floor(postW / 2)), Math.round(y1 - topY));

  const bw = (rx - lx) + w1 * 0.4;
  const bh = Math.max(2, s * 480);
  const bx = x1 - bw / 2;
  const by = topY + bh * 0.3;
  ctx.fillStyle = P.ink;
  ctx.fillRect(Math.round(bx - 1), Math.round(by - 1), Math.round(bw + 2), Math.round(bh + 2));
  ctx.fillStyle = P.gold;
  ctx.fillRect(Math.round(bx), Math.round(by), Math.round(bw), Math.round(bh));
  if (view.gateBanner && bw > 22 && bh > 5) {
    const pad = Math.max(1, bh * 0.14);
    ctx.drawImage(view.gateBanner, Math.round(bx + pad), Math.round(by + pad), Math.round(bw - pad * 2), Math.round(bh - pad * 2));
  }
  // bandeirinhas de festa penduradas na travessa do portal
  const flagCols = [P.red, P.gold, P.teal, P.cream, P.orange];
  const nF = Math.max(3, Math.round(bw / 14));
  for (let i = 0; i < nF; i++) {
    const fx = bx + (bw * (i + 0.5)) / nF;
    const fy = by + bh + 2;
    const fh = Math.max(2, Math.round(bh * 0.38));
    ctx.fillStyle = flagCols[i % flagCols.length];
    ctx.fillRect(Math.round(fx - 1), Math.round(fy), 2, Math.max(1, fh - 1));
    ctx.fillRect(Math.round(fx - 1), Math.round(fy + fh - 1), 2, 1);
    if (fh > 3) ctx.fillRect(Math.round(fx - 1), Math.round(fy + Math.floor(fh / 2)), 1, 1);
  }
}

export function drawBuggyPlayer(ctx, view) {
  const leanIdx = Math.max(-3, Math.min(3, Math.round(view.roll || 0)));
  const frame = SPR.buggyBody[leanIdx + 3];
  const bounce = view.bounce || 0;
  const groundY = 192 - bounce;
  const px = view.px !== undefined ? view.px : W / 2;

  // sombra no chão
  ctx.fillStyle = P.ink;
  ctx.fillRect(Math.round(px - 22), 189, 44, 2);

  const ph = Math.floor(view.wheelPhase || 0) & 3;
  const wheelTop = Math.round(groundY - 20); // pneus de groundY-20 até groundY-2

  // assoalho e eixo escuros entre os pneus (sem estrada aparecendo por baixo)
  ctx.fillStyle = P.ink;
  ctx.fillRect(Math.round(px - 20), wheelTop + 4, 40, 14);

  // pneus girando (a parte interna de 8px fica sob a carroceria)
  ctx.drawImage(SPR.wheel[ph].c, Math.round(px - 28), wheelTop);
  ctx.drawImage(SPR.wheel[(ph + 3) & 3].c, Math.round(px + 18), wheelTop);

  // carroceria assentada por cima dos pneus (base do corpo em groundY-9, 11px de sobreposição)
  const frameX = Math.round(px - frame.w / 2);
  const frameY = Math.round(groundY - 45);
  ctx.drawImage(frame.c, frameX, frameY);

  // luz de freio exatamente sobre as lanternas da arte
  if (view.brake && SPR.buggyLamps) {
    const L = SPR.buggyLamps;
    ctx.fillStyle = P.red;
    ctx.fillRect(frameX + 5 + L.lx, frameY + L.y + 4, L.w, L.h);
    ctx.fillRect(frameX + 5 + L.rx, frameY + L.y + 4, L.w, L.h);
    ctx.fillStyle = P.orange;
    ctx.fillRect(frameX + 6 + L.lx, frameY + L.y + 5, Math.max(2, L.w - 3), Math.max(2, L.h - 4));
    ctx.fillRect(frameX + 6 + L.rx, frameY + L.y + 5, Math.max(2, L.w - 3), Math.max(2, L.h - 4));
  }
}
