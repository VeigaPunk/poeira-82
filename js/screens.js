// HUD e telas de estado — fonte de blocos sólidos, relógio e pontos bem grandes.

import { P } from './palette.js';
import { drawDots, drawPlaque, drawHeroDots, dotWidth, PRESETS } from './font.js';
import { drawWindSand } from './weather.js';
import { getPatterns } from './crt.js';
import { SPR } from './sprites.js';
import { t } from './i18n.js';
import { clamp, fmtTime } from './util.js';

export function makeGateBanner(text) {
  if (typeof document === 'undefined' || !document.createElement) return null;
  const c = document.createElement('canvas');
  c.width = 104; c.height = 14;
  const g = c.getContext('2d');
  g.fillStyle = P.gold;
  g.fillRect(0, 0, 104, 14);
  drawDots(g, text, 52, 3, P.ink, PRESETS.sm, { align: 'center', maxW: 96 });
  return c;
}

function drawPumpIcon(ctx, x, y) {
  ctx.fillStyle = P.cream;
  ctx.fillRect(x, y, 6, 6);
  ctx.fillStyle = P.ink;
  ctx.fillRect(x + 1, y + 1, 4, 2);
  ctx.fillStyle = P.cream;
  ctx.fillRect(x + 6, y + 1, 1, 5);
  ctx.fillRect(x - 1, y + 5, 8, 1);
}

function drawCloudIcon(ctx, x, y) {
  ctx.fillStyle = P.sand;
  ctx.fillRect(x + 2, y, 4, 2);
  ctx.fillRect(x, y + 2, 7, 3);
  ctx.fillStyle = P.rust;
  ctx.fillRect(x + 1, y + 5, 5, 1);
}

/** Barra de 5 blocos grandes (h=7). */
function segBar5(ctx, x, y, frac, kind, blink, clock) {
  const lit = Math.round(clamp(frac, 0, 1) * 5);
  for (let i = 0; i < 5; i++) {
    let col = P.plum;
    if (i < lit) {
      col = kind === 'dust' ? (i < 2 ? P.sand : i < 4 ? P.orange : P.red) : (i === 0 ? P.red : P.gold);
      if (blink && i >= 3 && (clock * 7 | 0) % 2 === 0) col = kind === 'dust' ? P.gold : P.orange;
    }
    ctx.fillStyle = col;
    ctx.fillRect(x + i * 7, y, 6, 7);
  }
}

function drawClockIcon(ctx, x, y) {
  ctx.fillStyle = P.sand;
  ctx.fillRect(x + 2, y - 1, 4, 1); // sino
  ctx.fillRect(x, y + 1, 8, 6);      // corpo
  ctx.fillRect(x - 1, y + 2, 10, 4);
  ctx.fillStyle = P.ink;
  ctx.fillRect(x + 1, y + 2, 6, 4);
  ctx.fillRect(x + 1, y + 1, 6, 1);
  ctx.fillStyle = P.sand;
  ctx.fillRect(x + 3, y + 2, 2, 2);
  ctx.fillRect(x + 4, y + 3, 2, 1);
}

function fmtHudScore(score) {
  const s = Math.floor(score);
  if (s >= 100000) return Math.floor(s / 1000) + 'K';
  return String(s);
}

export function drawHUD(ctx, G) {
  ctx.fillStyle = P.ink;
  ctx.fillRect(0, 0, 160, 46);
  ctx.fillStyle = P.gold;
  ctx.fillRect(0, 45, 160, 1);

  // ícone de relógio + etapa (cabe até etapa 999 sem encostar) e TEMPO grande
  drawClockIcon(ctx, 2, 4);
  drawDots(ctx, String(G.stage + 1), 45, 3, P.gold, PRESETS.sm, { align: 'right', tracking: 0 });
  const tCol = G.timeLeft < 10
    ? ((G.clock * 6 | 0) % 2 === 0 ? P.red : P.orange)
    : G.timeLeft < 20 ? P.gold : P.white;
  drawDots(ctx, fmtTime(G.timeLeft), 2, 13, tCol, PRESETS.md, { tracking: 1 });

  drawPumpIcon(ctx, 2, 32);
  segBar5(ctx, 11, 32, G.fuel, 'fuel', G.fuel < 0.2, G.clock);

  const kmh = String(Math.round((G.speed / 15000) * 120));
  drawDots(ctx, kmh, 76, 29, P.gold, PRESETS.md, { align: 'center', tracking: 1 });

  drawDots(ctx, t('pontos'), 158, 3, P.sand, PRESETS.sm, { align: 'right' });
  const sStr = fmtHudScore(G.score);
  drawDots(ctx, sStr, 158, 13, G.scoreFlash > 0 ? P.gold : P.cream, PRESETS.md, {
    align: 'right',
    tracking: sStr.length >= 5 ? 0 : 1,
  });

  segBar5(ctx, 114, 32, 1 - G.storm, 'dust', G.storm < 0.25, G.clock);
  drawCloudIcon(ctx, 151, 32);

  // Faixa de informação fica SEMPRE na faixa do céu (acima do horizonte y=78: não cobre a pista)
  if (G.stageT < 2.5 && G.mode === 'PLAY') {
    // faixa compacta da cidade na largada: inteira acima do horizonte, com respiro nas bordas
    const y = 47; // placa vai de y=47 até y=76 (horizonte em y=78)
    ctx.fillStyle = P.ink;
    ctx.fillRect(14, y, 132, 30);
    ctx.fillStyle = P.red;
    ctx.fillRect(14, y, 132, 1);
    ctx.fillStyle = P.gold;
    ctx.fillRect(14, y + 29, 132, 1); // borda inferior em y=76
    drawDots(ctx, t('etapa') + ' ' + (G.stage + 1), 80, y + 2, P.gold, PRESETS.sm, { align: 'center' }); // y=49..55
    drawDots(ctx, G.track.name, 80, y + 12, P.white, PRESETS.md, { align: 'center', tracking: 0, maxW: 124 }); // md: y=59..72 (3px livres até a borda)
  } else if (G.newBestT > 0 && G.mode === 'PLAY') {
    drawPlaque(ctx, t('novoRecord'), 80, 52, P.gold, PRESETS.sm, P.ink, { padX: 5, padY: 2, border: P.gold });
  } else if (G.lookTagT > 0 && G.mode === 'PLAY' && G.stageT > 2.5) {
    drawPlaque(ctx, t('w' + G.lookIdx), 80, 52, P.gold, PRESETS.sm, P.ink, { padX: 5, padY: 1, border: P.rust });
  }
}

export function drawPopups(ctx, G) {
  // Desenhados DEPOIS do painel, sempre abaixo da faixa do céu (caixa nunca sobe de y=78).
  // Cartaz RASPOU! fica em y=82..120; pontos pequenos +120 ficam em y=126..145 (nunca se cruzam).
  if (G.stageT < 2.5 && G.mode === 'PLAY') {
    // não desenha avisos por cima da faixa inicial da cidade
  } else {
    for (let i = 0; i < G.popups.length; i++) {
      const p = G.popups[i];
      if (p.big && p.t < p.max && p.txt) {
        const k = p.t / p.max;
        const y = Math.round(86 - k * 4); // y varia de 86 a 82 -> caixa sempre entre 78 e 120
        ctx.globalAlpha = k > 0.8 ? (1 - k) / 0.2 : 1;
        const w = Math.max(dotWidth(p.txt, PRESETS.md, 1), dotWidth(p.sub, PRESETS.md, 1)) + 12;
        const x0 = Math.round(p.x - w / 2);
        ctx.fillStyle = P.ink;
        ctx.fillRect(x0, y - 4, Math.round(w), 38);
        ctx.fillStyle = P.gold;
        ctx.fillRect(x0, y - 4, Math.round(w), 2);
        ctx.fillRect(x0, y + 32, Math.round(w), 2);
        drawDots(ctx, p.txt, p.x, y, p.col, PRESETS.md, { align: 'center', tracking: 1 });
        drawDots(ctx, p.sub, p.x, y + 17, P.white, PRESETS.md, { align: 'center', tracking: 1 });
        ctx.globalAlpha = 1;
      }
    }
  }

  // avisos pequenos +120 separados (faixa y=124..144, acima do buggy que começa em y=147)
  for (let i = 0; i < G.popups.length; i++) {
    const p = G.popups[i];
    if (p.big || p.t >= p.max || !p.txt) continue;
    const k = p.t / p.max;
    const y = Math.round(139 - k * 12); // 139 a 127 -> nunca abaixo de 145 nem acima de 139
    ctx.globalAlpha = k > 0.6 ? (1 - k) / 0.4 : 1;
    drawDots(ctx, p.txt, p.x, y, p.col, PRESETS.sm, { align: 'center', shadow: P.ink, shadowOff: 1 });
    ctx.globalAlpha = 1;
  }
}

function drawWingStripes(ctx, cx, cy, dir) {
  for (let i = 0; i < 3; i++) {
    const w = 28 - i * 5;
    const x = dir < 0 ? cx - w : cx;
    ctx.fillStyle = P.ink;
    ctx.fillRect(x - 1, cy + i * 6 - 1, w + 2, 5);
    ctx.fillStyle = i === 0 ? P.gold : i === 1 ? P.cream : P.orange;
    ctx.fillRect(x, cy + i * 6, w, 3);
  }
}

function drawPostmark(ctx, cx, cy) {
  const R = 15;
  // fundo leve do carimbo para separar das faixas da TV
  ctx.fillStyle = P.cream;
  for (let y = -R + 1; y <= R - 1; y++) {
    const w = Math.floor(Math.sqrt(Math.max(0, (R - 1) * (R - 1) - y * y)));
    ctx.fillRect(cx - w, cy + y, w * 2 + 1, 1);
  }
  ctx.fillStyle = P.red;
  for (let y = -R; y <= R; y++) {
    const wo = Math.floor(Math.sqrt(Math.max(0, R * R - y * y)));
    const wi = Math.floor(Math.sqrt(Math.max(0, (R - 2) * (R - 2) - y * y)));
    if (wo > wi) {
      ctx.fillRect(cx - wo, cy + y, wo - wi + 1, 1);
      ctx.fillRect(cx + wi, cy + y, wo - wi + 1, 1);
    }
    const w2 = Math.floor(Math.sqrt(Math.max(0, 100 - y * y)));
    const w2i = Math.floor(Math.sqrt(Math.max(0, 81 - y * y)));
    if (w2 > w2i) {
      ctx.fillRect(cx - w2, cy + y, w2 - w2i + 1, 1);
      ctx.fillRect(cx + w2i, cy + y, w2 - w2i + 1, 1);
    }
  }
  drawDots(ctx, '1982', cx, cy - 3, P.red, PRESETS.sm, { align: 'center', tracking: 0 });
}

function drawGlintSolid(ctx, str, cx, y, st, shineX) {
  const gw = 5 * st.dw, stepX = gw + st.tr;
  const w = (str.length - 1) * stepX + gw;
  let x0 = Math.round(cx - w / 2);
  for (let i = 0; i < str.length; i++) {
    if (Math.abs(x0 + gw / 2 - shineX) < 10) drawDots(ctx, str[i], x0, y, P.white, st);
    x0 += stepX;
  }
}

export function drawTitle(ctx, G) {
  const tt = G.titleT;

  // Letreiro POEIRA despenca e bate na tela
  if (tt > 0.02) {
    const dropT = clamp(tt / 0.46, 0, 1);
    const ease = 1 - Math.pow(1 - dropT, 3);
    const yB = Math.round(-50 + (4 + 50) * ease + (dropT >= 1 && tt < 0.62 ? Math.sin((tt - 0.46) * 40) * 1.4 : 0));
    ctx.fillStyle = P.ink;
    ctx.fillRect(8, yB, 144, 42);
    ctx.fillRect(4, yB + 4, 152, 34);
    ctx.fillStyle = P.rust;
    ctx.fillRect(8, yB, 144, 2);
    ctx.fillRect(8, yB + 40, 144, 2);
    ctx.fillRect(4, yB + 4, 2, 34);
    ctx.fillRect(154, yB + 4, 2, 34);
    ctx.fillStyle = P.gold;
    ctx.fillRect(10, yB + 4, 2, 2); ctx.fillRect(148, yB + 4, 2, 2);
    ctx.fillRect(10, yB + 36, 2, 2); ctx.fillRect(148, yB + 36, 2, 2);

    drawHeroDots(ctx, 'POEIRA', 78, yB + 6, PRESETS.title, P.cream, P.white, P.rust, P.ink);
    const cyc = tt % 4.2;
    if (cyc < 0.85 && dropT >= 1) drawGlintSolid(ctx, 'POEIRA', 78, yB + 6, PRESETS.title, -12 + (cyc / 0.85) * 184);
  }

  // Brasão vermelho com 82 grande em ouro
  if (tt > 0.3) {
    const pop = clamp((tt - 0.3) / 0.2, 0, 1);
    const yB = Math.round(48 + (1 - pop) * 10);
    drawWingStripes(ctx, 40, yB + 13, -1);
    drawWingStripes(ctx, 120, yB + 13, 1);

    ctx.fillStyle = P.ink;
    ctx.fillRect(46, yB - 2, 68, 48);
    ctx.fillRect(42, yB + 2, 76, 40);
    ctx.fillStyle = P.red;
    ctx.fillRect(47, yB - 1, 66, 46);
    ctx.fillRect(43, yB + 3, 74, 38);
    ctx.fillStyle = P.gold;
    ctx.fillRect(46, yB + 1, 68, 1);
    ctx.fillRect(46, yB + 43, 68, 1);

    drawHeroDots(ctx, '82', 78, yB + 4, PRESETS.num, P.gold, P.cream, P.rust, P.ink);
  }

  // faixa com envelope à esquerda e CORREIO DO SERTÃO centralizado à esquerda do carimbo
  ctx.fillStyle = P.ink;
  ctx.fillRect(0, 98, 160, 18);
  ctx.fillStyle = P.red;
  ctx.fillRect(0, 98, 160, 2);
  ctx.fillStyle = P.gold;
  ctx.fillRect(0, 115, 160, 1);
  ctx.drawImage(SPR.envelope.c, 4, 102, 14, 10);
  drawDots(ctx, t('sub'), 73, 104, P.cream, PRESETS.sm, { align: 'center', maxW: 108 });

  if (tt >= 0.82) drawPostmark(ctx, 142, 107);

  // recorde legível
  drawPlaque(ctx, t('record') + ' ' + String(G.best), 80, 121, P.gold, PRESETS.sm, P.ink, { padX: 5, padY: 2, border: P.brown, maxW: 144 });

  // prompt grande em blocos — nunca desaparece de vez (pisca entre branco e ouro)
  if (tt > 1.0) {
    const col = (G.clock * 2.4 | 0) % 2 === 0 ? P.white : P.gold;
    drawPlaque(ctx, t('press'), 80, 134, col, PRESETS.md, P.ink, { padX: 5, padY: 1, border: P.red, tracking: 1, maxW: 138 });
  }

  ctx.fillStyle = P.gold;
  ctx.fillRect(2, 2, 4, 2); ctx.fillRect(2, 2, 2, 4);
  ctx.fillRect(154, 2, 4, 2); ctx.fillRect(156, 2, 2, 4);
}

export function drawPause(ctx, G) {
  ctx.fillStyle = getPatterns(ctx).shade;
  ctx.fillRect(0, 0, 160, 192);
  ctx.fillStyle = P.ink;
  ctx.fillRect(10, 52, 140, 86);
  ctx.fillStyle = P.gold;
  ctx.fillRect(10, 52, 140, 2);
  ctx.fillRect(10, 136, 140, 2);
  drawDots(ctx, t('pausa'), 80, 58, P.cream, PRESETS.lg, { align: 'center', tracking: 1, maxW: 126 });
  drawDots(ctx, t('pontos') + ' ' + Math.floor(G.score), 80, 86, P.cream, PRESETS.sm, { align: 'center', maxW: 126 });
  drawDots(ctx, t('voltar'), 80, 100, P.gold, PRESETS.md, { align: 'center', tracking: 0, maxW: 126 });
  drawDots(ctx, t('pauseMenu'), 80, 121, P.sand, PRESETS.sm, { align: 'center', maxW: 126 });
}

export function drawOver(ctx, G) {
  if (G.reason === 'poeira') {
    ctx.fillStyle = P.brown;
    ctx.fillRect(0, 0, 160, 192);
    ctx.fillStyle = P.sand;
    for (let y = 0; y < 192; y += 7) {
      const x = ((y * 13 + ((G.clock * 40) | 0) * 3) % 170) - 10;
      ctx.fillRect(x, y, 28, 3);
    }
    drawWindSand(ctx, G.clock * 3, 1.5, 2);
  } else {
    ctx.fillStyle = getPatterns(ctx).shadeHard;
    ctx.fillRect(0, 0, 160, 192);
  }

  ctx.fillStyle = P.ink;
  ctx.fillRect(8, 36, 144, 150);
  ctx.fillStyle = P.red;
  ctx.fillRect(8, 36, 144, 3);
  ctx.fillRect(8, 183, 144, 3);

  drawDots(ctx, t('fim'), 80, 44, P.red, PRESETS.md, { align: 'center', tracking: 1, maxW: 130 });
  const msg = G.reason === 'gas' ? t('semGas') : G.reason === 'tempo' ? t('semTempo') : t('poeira');
  drawDots(ctx, msg, 80, 63, P.cream, PRESETS.sm, { align: 'center', maxW: 130 });

  drawDots(ctx, t('pontos'), 80, 77, P.sand, PRESETS.sm, { align: 'center' });
  drawDots(ctx, String(Math.floor(G.score)), 80, 86, P.white, PRESETS.lg, { align: 'center', tracking: 1, maxW: 132 });
  drawDots(ctx, t('record') + ' ' + Math.floor(G.best), 80, 112, P.gold, PRESETS.sm, { align: 'center', maxW: 130 });

  if (G.newRecord || G.score >= G.best) {
    const c = (G.clock * 4 | 0) % 2 === 0 ? P.orange : P.gold;
    drawDots(ctx, t('novoRecord'), 80, 124, c, PRESETS.sm, { align: 'center', maxW: 130 });
  }

  drawPlaque(ctx, t('retry'), 80, 141, P.white, PRESETS.sm, P.red, { padX: 6, padY: 3, maxW: 130 });
  drawDots(ctx, t('menuOpt'), 80, 165, P.sand, PRESETS.sm, { align: 'center', maxW: 130 });
}

function drawBandeirinhas(ctx, x0, y0, x1, y1, sag) {
  const cols = [P.red, P.gold, P.teal, P.orange, P.cream];
  const steps = 32;
  ctx.fillStyle = P.ink;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const x = Math.round(x0 + (x1 - x0) * u);
    const y = Math.round(y0 + (y1 - y0) * u + sag * 4 * u * (1 - u));
    ctx.fillRect(x, y, 1, 1);
    if (i % 2 === 1) {
      ctx.fillStyle = cols[(i >> 1) % cols.length];
      ctx.fillRect(x - 2, y + 1, 4, 3);
      ctx.fillRect(x - 1, y + 4, 2, 2);
      ctx.fillRect(x, y + 6, 1, 1);
      ctx.fillStyle = P.ink;
    }
  }
}

function drawCrispEnvelope(ctx, cx, y) {
  const x = Math.round(cx - 22), w = 44, h = 26;
  ctx.fillStyle = P.ink;
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = P.white;
  ctx.fillRect(x, y, w, h);
  // aba em V vermelha sólida
  ctx.fillStyle = P.red;
  for (let i = 0; i < 19; i++) {
    const yy = y + 1 + Math.floor(i * 0.72);
    ctx.fillRect(x + 1 + i, yy, 3, 2);
    ctx.fillRect(x + w - 4 - i, yy, 3, 2);
  }
  // selo e carimbo
  ctx.fillStyle = P.gold;
  ctx.fillRect(x + w - 11, y + 3, 8, 8);
  ctx.fillStyle = P.rust;
  ctx.fillRect(x + w - 10, y + 4, 6, 6);
  ctx.fillStyle = P.sand;
  ctx.fillRect(x + 4, y + h - 6, 14, 2);
}

export function drawClear(ctx, G) {
  // bandeirinhas de festa junina nos cantos sobre a cidade em festa
  drawBandeirinhas(ctx, 0, 46, 80, 48, 12);
  drawBandeirinhas(ctx, 80, 48, 160, 46, 12);

  // cartão-postal com borda de correio aéreo
  ctx.fillStyle = P.ink;
  ctx.fillRect(15, 50, 130, 132);
  ctx.fillStyle = P.cream;
  ctx.fillRect(16, 51, 128, 130);
  // bordas listradas correio (vermelho e azul)
  for (let x = 18; x < 142; x += 8) {
    ctx.fillStyle = P.red; ctx.fillRect(x, 51, 4, 3);
    ctx.fillStyle = P.sky; ctx.fillRect(x + 4, 51, 4, 3);
    ctx.fillStyle = P.sky; ctx.fillRect(x, 178, 4, 3);
    ctx.fillStyle = P.red; ctx.fillRect(x + 4, 178, 4, 3);
  }
  ctx.fillStyle = P.white;
  ctx.fillRect(20, 56, 120, 119);

  drawDots(ctx, t('entrega'), 80, 61, P.red, PRESETS.md, { align: 'center', tracking: 1, maxW: 114 });
  drawCrispEnvelope(ctx, 80, 80);

  drawDots(ctx, G.track.name, 80, 110, P.ink, PRESETS.sm, { align: 'center', maxW: 114 });
  drawDots(ctx, t('bonus') + ' ' + G.bonusShown, 80, 121, P.brown, PRESETS.sm, { align: 'center', maxW: 114 });
  // pontuação total grande em blocos
  drawDots(ctx, String(Math.floor(G.score)), 80, 130, P.ink, PRESETS.md, { align: 'center', tracking: 0, maxW: 114 });
  drawDots(ctx, t('raspadas') + ' ' + G.closeCount, 80, 147, P.rust, PRESETS.sm, { align: 'center', maxW: 114 });

  if (G.clearT > 0.45) {
    const pCol = (G.clock * 3 | 0) % 2 === 0 ? P.gold : P.cream;
    drawPlaque(ctx, t('proxima'), 80, 166, pCol, PRESETS.sm, P.ink, { padX: 6, padY: 3, border: P.gold, maxW: 118 });
  }
}
