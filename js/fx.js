// Pools pré-alocados de partículas (poeira, fumaça, faíscas, confete) e avisos de pontos.

import { P } from './palette.js';

export const CONFETTI = [P.red, P.gold, P.teal, P.orange, P.cream, P.skyt];

export function makePool(n) {
  const arr = [];
  for (let i = 0; i < n; i++) {
    arr.push({ x: 0, y: 0, vx: 0, vy: 0, grav: -14, life: 0, max: 1, size: 2, col: P.sand });
  }
  return arr;
}

let cursor = 0;
export function spawnIn(parts, x, y, vx, vy, life, size, col, grav = -14) {
  const p = parts[cursor];
  cursor = (cursor + 1) % parts.length;
  p.x = x; p.y = y; p.vx = vx; p.vy = vy;
  p.grav = grav;
  p.life = life; p.max = life; p.size = size; p.col = col;
}

export function burstIn(parts, x, y, n, cols, spread = 80, grav = -14) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + x * 0.13 + y;
    const sp = (0.4 + (i % 5) * 0.2) * spread;
    spawnIn(parts, x, y, Math.cos(a) * sp, Math.sin(a) * sp - 25, 0.4 + (i % 4) * 0.12, 3, cols[i % cols.length], grav);
  }
}

export function confettiIn(parts, n) {
  for (let i = 0; i < n; i++) {
    const x = 16 + Math.random() * 128;
    spawnIn(parts, x, 42 + Math.random() * 24, (Math.random() - 0.5) * 70, -30 - Math.random() * 60,
      1.8 + Math.random() * 1.2, i % 3 === 0 ? 3 : 2, CONFETTI[(Math.random() * CONFETTI.length) | 0], 105);
  }
}

export function stepParticles(parts, dt, clock) {
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (p.life <= 0) continue;
    p.life -= dt;
    p.vy += p.grav * dt;
    p.x += p.vx * dt + (p.grav > 0 ? Math.sin(clock * 9 + i) * 22 * dt : 0);
    p.y += p.vy * dt;
  }
}

export function drawParticleList(ctx, parts, onlyConfetti = false) {
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (p.life <= 0) continue;
    if (onlyConfetti !== (p.grav > 0)) continue;
    const a = p.life / p.max;
    const sz = Math.max(1, Math.round(p.size * (p.grav > 0 ? 1 : (1.4 - a * 0.4))));
    ctx.fillStyle = p.col;
    if (a <= 0.4 && p.grav < 0) ctx.globalAlpha = 0.5;
    ctx.fillRect(Math.round(p.x - sz / 2), Math.round(p.y - sz / 2), sz, sz);
  }
  ctx.globalAlpha = 1;
}

export function pushPopupIn(list, txt, sub, col, x = 80, y = 86, big = true) {
  let slot = null;
  if (big) {
    // só existe um cartaz grande de RASPOU!: novas raspadas atualizam o mesmo cartaz
    for (let i = 0; i < list.length; i++) if (list[i].big) { slot = list[i]; break; }
    if (!slot) {
      slot = { txt: '', sub: '', col, x, y, t: 0, max: 1, big: true };
      list.unshift(slot);
    }
  } else {
    // pequenos +120 têm slots próprios, no máximo 3 na lista inteira
    const smalls = [];
    for (let i = 0; i < list.length; i++) if (!list[i].big) smalls.push(list[i]);
    for (const s of smalls) if (!slot || s.t > slot.t) slot = s;
    if (!slot || smalls.length === 0) {
      if (list.length < 4) {
        slot = { txt: '', sub: '', col, x, y, t: 0, max: 1, big: false };
        list.push(slot);
      } else {
        slot = smalls[0] || list[list.length - 1];
      }
    } else if (smalls.length >= 3) {
      slot = smalls[0];
      for (const s of smalls) if (s.t > slot.t) slot = s;
    }
  }
  if (!slot) {
    slot = { txt: '', sub: '', col, x, y, t: 0, max: 1, big };
    list.push(slot);
  }
  slot.txt = txt; slot.sub = sub || ''; slot.col = col;
  slot.x = x; slot.y = y; slot.t = 0; slot.max = big ? 1.2 : 0.75; slot.big = big;
}

export function stepPopups(list, dt) {
  for (let i = 0; i < list.length; i++) {
    if (list[i].t < list[i].max) list[i].t += dt;
  }
}
