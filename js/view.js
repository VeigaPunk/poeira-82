// Composição do quadro: céu, estrada em perspectiva, buggy, clima, HUD e telas.

import { P, PAL, LOOKS, N_LOOKS, mixLook } from './palette.js';
import { FOCAL } from './track.js';
import { W, H, drawSky, drawRoad, drawBuggyPlayer } from './render.js';
import {
  drawRain, drawWindSand, drawStormEdges, drawMirror, drawSpeedLines,
} from './weather.js';
import { processFrame } from './crt.js';
import {
  drawHUD, drawTitle, drawPause, drawOver, drawClear, makeGateBanner, drawPopups,
} from './screens.js';
import { drawParticleList } from './fx.js';
import { clamp, mix } from './util.js';

export function currentLook(G) {
  if (G.mode === 'TITLE') return LOOKS[3];
  const tr = G.track || G.attract;
  const prog = clamp(G.camZ / tr.length, 0, 1);
  const p = prog * N_LOOKS;
  let i = Math.floor(p);
  if (i >= N_LOOKS) i = N_LOOKS - 1;
  const frac = p - i;
  const prev = Math.max(0, i - 1);
  const blend = frac < 0.22 ? frac / 0.22 : 1;
  const base = mixLook(LOOKS[prev], LOOKS[i], blend);

  // aproximação da tempestade: o céu escurece e morre na areia antes de engolir a tela
  const prox = clamp((0.86 - G.storm) / 0.86, 0, 1);
  if (prox > 0.08 && G.mode !== 'TITLE') {
    const k = prox * prox * 0.55;
    const bands = base.bands.map((b, idx) => mix(b, idx < 2 ? PAL[3] : PAL[8], k));
    return Object.assign({}, base, {
      bands,
      serra: base.serra.map((s) => mix(s, PAL[3], k * 0.7)),
      fogAmt: Math.min(0.9, base.fogAmt + prox * prox * 0.3),
      fogCol: mix(base.fogCol, PAL[8], k),
    });
  }
  return base;
}

export function renderFrame(ctx, G, MAXSPEED) {
  ctx.imageSmoothingEnabled = false;

  const shake = G.shake > 0.2 ? G.shake : 0;
  const ox = shake ? Math.round((Math.random() - 0.5) * shake) : 0;
  const oy = shake ? Math.round((Math.random() - 0.5) * shake) : 0;

  if (G.poweredOff) {
    ctx.fillStyle = P.ink;
    ctx.fillRect(0, 0, W, H);
    if (G.powerAnim > 0) {
      const p = 1 - G.powerAnim / 0.5;
      const halfH = Math.max(1, Math.round((1 - p) * 36));
      ctx.fillStyle = P.skyt;
      ctx.fillRect(0, Math.floor(H / 2 - halfH), W, halfH * 2);
      ctx.fillStyle = P.white;
      ctx.fillRect(0, Math.floor(H / 2 - 1), W, 2);
    }
    return processFrame(ctx, 16);
  }

  ctx.save();
  ctx.translate(ox, oy);

  const look = currentLook(G);
  const tr = G.track || G.attract;
  const sp = clamp(G.speed / MAXSPEED, 0, 1);

  drawSky(ctx, look, G.clock, G.mode === 'TITLE' ? 0 : 46);

  if (!G.gateBanner && G.track) G.gateBanner = makeGateBanner(G.track.short);
  drawRoad(ctx, {
    segs: tr.segs,
    camZ: G.camZ,
    playerX: G.playerX,
    playerY: G.playerY,
    vehicles: tr.vehicles,
    scroll: G.scroll,
    gateBanner: G.gateBanner,
    focal: FOCAL * (1.08 - sp * 0.16), // FOV abre com a velocidade
  }, look);

  drawParticleList(ctx, G.parts, false);

  drawBuggyPlayer(ctx, {
    roll: G.roll,
    bounce: G.bounce,
    wheelPhase: G.wheelPhase,
    clock: G.clock,
    offroad: G.offroad,
    brake: (G.mode === 'PLAY' && G.input.brake) || G.joltT > 0.2,
    px: G.mode === 'TITLE' ? W / 2 + Math.sin(G.titleT * 0.58) * 12 : W / 2,
  });

  if (G.mode === 'PLAY') drawSpeedLines(ctx, G.clock, sp, look.rain > 0.3 ? PAL[15] : look.lane);
  if (look.dust > 0.05) drawWindSand(ctx, G.clock, look.dust, sp);
  if (look.rain > 0.02) drawRain(ctx, G.clock, look.rain);

  if (G.mode === 'PLAY' || G.mode === 'PAUSE') {
    drawStormEdges(ctx, G.storm, G.clock);
    drawHUD(ctx, G);
    drawMirror(ctx, G, look);
    drawPopups(ctx, G); // por último: nunca é cortado pelo painel
  }

  if (G.mode === 'TITLE') drawTitle(ctx, G);
  else if (G.mode === 'PAUSE') drawPause(ctx, G);
  else if (G.mode === 'OVER') drawOver(ctx, G);
  else if (G.mode === 'CLEAR') {
    drawClear(ctx, G);
    drawParticleList(ctx, G.parts, true); // confete passando na frente do cartão
  }

  if (G.flash > 0) {
    ctx.fillStyle = P.white;
    ctx.globalAlpha = clamp(G.flash * 3, 0, 1);
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }

  drawPowerOn(ctx, G);
  ctx.restore();

  return processFrame(ctx, 6);
}

function drawPowerOn(ctx, G) {
  if (G.powerOn <= 0 || G.poweredOff) return;
  const p = 1 - G.powerOn / 0.5;
  const open = Math.round(p * (H / 2 + 4));
  ctx.fillStyle = P.ink;
  ctx.fillRect(0, 0, W, Math.max(0, H / 2 - open));
  ctx.fillRect(0, H / 2 + open, W, Math.max(0, H / 2 - open));
  ctx.fillStyle = P.white;
  ctx.globalAlpha = Math.max(0, 1 - p * 1.6);
  ctx.fillRect(0, H / 2 - 1, W, 2);
  ctx.globalAlpha = 1;
}
