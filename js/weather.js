// Clima, vento, chuva, riscos de velocidade, destroços da tempestade e espelho
// retrovisor onde a parede de poeira persegue o jogador.

import { P, PAL } from './palette.js';
import { clamp } from './util.js';

export function drawParticles(ctx, parts) {
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (p.life <= 0) continue;
    const a = p.life / p.max;
    const sz = Math.max(1, Math.round(p.size * (1.4 - a * 0.4)));
    ctx.fillStyle = p.col;
    ctx.globalAlpha = a > 0.4 ? 1 : 0.5;
    ctx.fillRect(Math.round(p.x - sz / 2), Math.round(p.y - sz / 2), sz, sz);
  }
  ctx.globalAlpha = 1;
}

export function drawRain(ctx, t, strength = 1) {
  if (strength <= 0.02) return;
  const nFar = Math.round(44 * strength);
  const nNear = Math.round(26 * strength);

  ctx.fillStyle = PAL[15];
  for (let i = 0; i < nFar; i++) {
    const sx = ((i * 37) % 180) - 10;
    const ph = (t * (1.9 + (i % 4) * 0.3) + i * 0.173) % 1;
    const y = Math.floor(ph * 216) - 10;
    const x = Math.floor(sx - ph * 26);
    ctx.fillRect(x, y, 1, 3);
    ctx.fillRect(x - 1, y + 3, 1, 3);
  }
  for (let i = 0; i < nNear; i++) {
    const sx = ((i * 53 + 17) % 190) - 10;
    const ph = (t * (2.7 + (i % 3) * 0.35) + i * 0.31) % 1;
    const y = Math.floor(ph * 226) - 15;
    const x = Math.floor(sx - ph * 34);
    ctx.fillRect(x, y, 1, 4);
    ctx.fillRect(x - 1, y + 4, 1, 3);
  }
  for (let i = 0; i < 14; i++) {
    const cyc = (t * 9 + i * 0.37) % 1;
    if (cyc > 0.25) continue;
    const x = ((i * 29 + ((t * 3) | 0) * 7) % 140) + 10;
    const y = 138 + ((i * 19) % 50);
    ctx.fillRect(x, y, 3, 1);
  }
}

export function drawWindSand(ctx, t, strength, speedPct = 1) {
  if (strength <= 0.02) return;
  const n = Math.round(30 * strength);
  for (let i = 0; i < n; i++) {
    const ph = (t * (0.9 + (i % 5) * 0.22) * (0.5 + speedPct) + i * 0.29) % 1;
    const x = Math.floor((1 - ph) * 210) - 25;
    const y = 46 + ((i * 43) % 146);
    const len = 4 + (i % 6);
    ctx.fillStyle = i % 3 === 0 ? P.cream : i % 3 === 1 ? P.gold : P.sand;
    ctx.fillRect(x, y, len, 1);
  }
}

/** Riscos de vento/velocidade nas bordas quando o buggy está a toda. */
export function drawSpeedLines(ctx, t, sp, col) {
  if (sp <= 0.66) return;
  const k = (sp - 0.66) / 0.34;
  const n = Math.round(10 + k * 14);
  ctx.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const ph = (t * (3.4 + (i % 4) * 0.7) + i * 0.37) % 1;
    const dist = 14 + ph * 62;
    const x = 80 + side * dist;
    const y = 182 - ph * 34 - ((i * 7) % 16);
    const len = 3 + Math.round(k * 5);
    ctx.fillRect(Math.round(x), Math.round(y), len, 1);
    ctx.fillRect(Math.round(x + side * 2), Math.round(y + 2), Math.max(2, len - 2), 1);
  }
}

/** Destroços escuros (galhos, folhas secas) voando na ventania da tempestade. */
export function drawDebris(ctx, t, strength) {
  if (strength <= 0.05) return;
  const n = Math.round(2 + strength * 7);
  for (let i = 0; i < n; i++) {
    const ph = (t * (0.75 + (i % 4) * 0.22) + i * 0.41) % 1;
    const x = Math.round(172 - ph * 196);
    const y = Math.round(62 + ((i * 37) % 104) + Math.sin(t * 6 + i * 2) * 6);
    const spin = ((t * 9 + i) | 0) % 3;
    ctx.fillStyle = i % 2 === 0 ? P.brown : P.ink;
    if (spin === 0) ctx.fillRect(x, y, 4, 2);
    else if (spin === 1) ctx.fillRect(x, y, 2, 4);
    else { ctx.fillRect(x, y, 3, 1); ctx.fillRect(x + 1, y + 1, 2, 1); }
    if (i % 3 === 0) { ctx.fillStyle = P.rust; ctx.fillRect(x + 1, y, 1, 1); }
  }
}

// Poeira da tempestade cercando a tela: paredões sólidos em 3 camadas
// (borda escura de ferrugem, corpo de ouro, pufes claros de areia).
export function drawStormEdges(ctx, storm, t) {
  if (storm >= 0.68) return;
  const a = clamp((0.68 - storm) / 0.68, 0, 1);
  const reach = 6 + a * a * 118;

  const drawPass = (col, shrink, seedOff) => {
    ctx.fillStyle = col;
    for (let y = 44; y < 192; y += 2) {
      const w1 = Math.sin(y * 0.13 + t * 6.5 + seedOff) * 7 + Math.cos(y * 0.06 - t * 4 + seedOff) * 6;
      const w2 = Math.cos(y * 0.11 + t * 5.8 + seedOff) * 7 + Math.sin(y * 0.05 + t * 3.4) * 6;
      const wl = Math.max(0, Math.round(reach * 0.6 * shrink + w1 * a));
      const wr = Math.max(0, Math.round(reach * 0.6 * shrink + w2 * a));
      if (wl > 0) ctx.fillRect(0, y, wl, 2);
      if (wr > 0) ctx.fillRect(160 - wr, y, wr, 2);
    }
    for (let x = 0; x < 160; x += 2) {
      const wv = Math.sin(x * 0.11 + t * 7 + seedOff) * 5 + Math.cos(x * 0.07 - t * 5) * 4;
      const bh = Math.max(0, Math.round(a * a * 26 * shrink + wv * a));
      if (bh > 0) ctx.fillRect(x, 192 - bh, 2, bh);
    }
  };

  // banco escuro de fundo nas bordas da tela (clima fechando)
  if (a > 0.55) {
    ctx.fillStyle = P.ink;
    const dark = Math.round((a - 0.55) * 130);
    for (let y = 44; y < 192; y += 4) {
      const w1 = Math.round(Math.sin(y * 0.09 + t * 5) * 8 + dark * 0.42);
      const w2 = Math.round(Math.cos(y * 0.08 + t * 4.4) * 8 + dark * 0.42);
      if (w1 > 0) ctx.fillRect(0, y, w1, 4);
      if (w2 > 0) ctx.fillRect(160 - w2, y, w2, 4);
    }
  }

  drawPass(P.rust, 1.18, 1.7);
  drawPass(P.gold, 1.0, 0.0);
  drawPass(P.sand, 0.8, 3.1);

  if (a > 0.25) drawDebris(ctx, t, a);
  if (a > 0.35) drawWindSand(ctx, t * 2.4, a * 0.9, 1.7);
}

export function drawMirror(ctx, G, look) {
  const x = 48, y = 2, w = 56, h = 25;
  const gx = x + 3, gy = y + 3, gw = w - 6, gh = h - 6;
  const prox = clamp(1 - G.storm, 0, 1);
  const alerta = G.storm < 0.28 && ((G.clock * 5 | 0) % 2 === 0);

  // carcaça e haste
  ctx.fillStyle = P.ink;
  ctx.fillRect(x + Math.floor(w / 2) - 3, 0, 6, 2);
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = alerta ? P.red : P.plum;
  ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = P.skyt;
  ctx.fillRect(x + 2, y + 1, w - 4, 1);

  // o vidro treme quando a tempestade está em cima
  const shake = prox > 0.62 ? (((G.clock * 31) | 0) % 2 === 0 ? 1 : -1) : 0;
  const sx = gx + shake;

  ctx.fillStyle = look.bands[3];
  ctx.fillRect(sx, gy, gw, gh);
  ctx.fillStyle = look.bands[5];
  ctx.fillRect(sx, gy + 5, gw, gh - 5);

  const hor = gy + 8;
  ctx.fillStyle = look.ground[0];
  ctx.fillRect(sx, hor, gw, gy + gh - hor);
  ctx.fillStyle = look.roadD;
  ctx.beginPath();
  ctx.moveTo(sx + gw / 2 - 2, hor);
  ctx.lineTo(sx + gw / 2 + 2, hor);
  ctx.lineTo(sx + gw - 4, gy + gh);
  ctx.lineTo(sx + 4, gy + gh);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = look.lane;
  ctx.fillRect(sx + (gw >> 1), hor + 3, 1, 2);
  ctx.fillRect(sx + (gw >> 1), hor + 8, 1, 3);

  if (G.mirrorCars) {
    for (let i = 0; i < G.mirrorCars.length; i++) {
      const mc = G.mirrorCars[i];
      if (mc.t >= 1) continue;
      const k = 1 - mc.t * 0.85;
      const mx = Math.round(sx + gw / 2 + mc.off * gw * 0.34 * k);
      const my = Math.round(gy + gh - 1 - mc.t * (gh - 9));
      const mw = Math.max(1, Math.round(7 * k));
      ctx.fillStyle = P.ink;
      ctx.fillRect(mx - (mw >> 1) - 1, my - mw, mw + 2, mw + 1);
      ctx.fillStyle = mc.col || P.red;
      ctx.fillRect(mx - (mw >> 1), my - mw + 1, mw, Math.max(1, mw - 1));
    }
  }

  // PAREDE DE POEIRA: cresce rápido e engole o espelho
  const skyWallH = 3 + Math.round(Math.pow(prox, 0.72) * 15);
  const roadLine = Math.round(hor + Math.pow(prox, 1.12) * (gh - 4));

  const topWall = Math.max(gy, hor - skyWallH + 4);
  ctx.fillStyle = P.ink;
  ctx.fillRect(sx, topWall - 1, gw, 2);
  ctx.fillStyle = P.brown;
  ctx.fillRect(sx, Math.max(gy, hor - skyWallH + 5), gw, Math.max(0, roadLine - Math.max(gy, hor - skyWallH + 5)));
  ctx.fillStyle = P.sand;
  ctx.fillRect(sx, Math.max(gy, hor - skyWallH + 7), gw, Math.max(0, roadLine - Math.max(gy, hor - skyWallH + 7) - 2));

  ctx.fillStyle = P.rust;
  for (let bx = 0; bx < gw; bx += 5) {
    const r = 2 + Math.round(Math.sin(bx * 0.9 + G.clock * 6) * 1.3 + Math.cos(bx * 0.5 - G.clock * 4));
    ctx.fillRect(sx + bx, Math.max(gy, topWall - r), 5, 3 + r);
  }
  ctx.fillStyle = P.gold;
  for (let bx = 2; bx < gw; bx += 7) {
    const yy = Math.max(gy, topWall + 2 + Math.round(Math.sin(bx + G.clock * 8) * 2));
    ctx.fillRect(sx + bx, yy, 3, 2);
  }

  if (prox > 0.2 && (G.clock * 2.2) % 1 < 0.12) {
    ctx.fillStyle = P.white;
    let lx = sx + 12 + ((G.clock * 31) | 0) % 24;
    for (let ly = gy + 1; ly < Math.min(gy + gh, topWall + 10); ly += 2) {
      ctx.fillRect(lx, ly, 1, 2);
      lx += (ly % 4 === 0) ? 2 : -1;
    }
  }

  // parafusos e base
  ctx.fillStyle = P.ink;
  ctx.fillRect(x, y + h - 2, w, 2);
  ctx.fillStyle = alerta ? P.red : P.skyt;
  ctx.fillRect(x + 1, y + h - 2, 2, 1);
  ctx.fillRect(x + w - 3, y + h - 2, 2, 1);
}
