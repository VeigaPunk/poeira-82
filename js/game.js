// Máquina de estados e física de Poeira 82 — direção rápida com peso, curvas que puxam,
// raspadas que valem mais, tranco com recuperação rápida e tempestade assustadora.

import { P, N_LOOKS } from './palette.js';
import { SEG, buildStage, heightAt } from './track.js';
import { W } from './render.js';
import { renderFrame } from './view.js';
import {
  makePool, spawnIn, burstIn, confettiIn, stepParticles, pushPopupIn, stepPopups,
} from './fx.js';
import { chip } from './audio.js';
import { clamp, lerp, mulberry32 } from './util.js';
import { t } from './i18n.js';

const MAXSPEED = 15000;
const ACCEL = 5600;
const DECEL = 2400;
const BRAKE = 20000;
const OFFROAD_MAX = 6200;
const OFFROAD_DECEL = 6200;
const STEER = 3.15;
const CENTRIF = 0.56;
const P_HALF = 0.22; // meia-largura de colisão do buggy (justa e generosa)

export const G = {
  mode: 'TITLE',
  clock: 0,
  titleT: 0,
  stageT: 0,
  lookTagT: 0,
  lookIdx: 0,
  stamped: false,
  stage: 0,
  score: 0,
  best: 0,
  track: null,
  attract: null,
  gateBanner: null,
  camZ: 0,
  playerX: 0,
  playerY: 0,
  latVel: 0,
  knockX: 0,
  speed: 0,
  fuel: 1,
  storm: 1,
  timeLeft: 60,
  roll: 0,
  bounce: 0,
  joltT: 0,
  recoverT: 0,
  wheelPhase: 0,
  offroad: false,
  scroll: 0,
  shake: 0,
  flash: 0,
  crashCd: 0,
  combo: 0,
  comboT: 0,
  closeCount: 0,
  bestAtRunStart: 0,
  celebratedBest: false,
  newBestT: 0,
  dirtyBest: false,
  saveTimer: 0,
  scoreFlash: 0,
  popups: [],
  clearT: 0,
  lastBonus: 0,
  bonusShown: 0,
  tickT: 0,
  stormWarnT: 1,
  stormFlashT: 3,
  partyPopT: 0,
  reason: '',
  reasonT: 0,
  powerOn: 0.5,
  powerAnim: 0,
  poweredOff: false,
  wasPlaying: false,
  newRecord: false,
  mirrorCars: [],
  parts: makePool(180),
  input: { steer: 0, gas: false, brake: false },
  paused: false,
};

for (let i = 0; i < 6; i++) G.mirrorCars.push({ t: 2, off: 0, col: P.red });

let emitClock = 0;
let partyEmit = 0;

function seedFor(n) { return 2025082 + n * 7919; }

export function startStage(n) {
  chip.stopJingle();
  G.stage = n;
  G.track = buildStage(n, mulberry32(seedFor(n)));
  G.gateBanner = null;
  G.camZ = 0;
  G.playerX = 0;
  G.latVel = 0;
  G.knockX = 0;
  G.speed = 3000; // saída rolante
  G.playerY = heightAt(G.track.segs, 0);
  G.fuel = 1;
  G.storm = 1;
  G.timeLeft = G.track.deadline;
  G.crashCd = 0;
  G.recoverT = 0;
  G.joltT = 0;
  G.roll = 0;
  G.bounce = 0;
  G.flash = 0;
  G.shake = 0;
  G.stageT = 0;
  G.lookTagT = 0; // faixa da cidade cobre a largada; aviso de clima só na próxima mudança
  G.lookIdx = 0;
  G.combo = 0;
  G.comboT = 0;
  G.closeCount = 0;
  G.scoreFlash = 0;
  G.stormWarnT = 1.5;
  G.stormFlashT = 4;
  for (let i = 0; i < G.popups.length; i++) G.popups[i].t = 99;
  for (let i = 0; i < G.mirrorCars.length; i++) G.mirrorCars[i].t = 2;
  for (let i = 0; i < G.parts.length; i++) G.parts[i].life = 0;
  G.mode = 'PLAY';
  G.paused = false;
}

export function startGame() {
  G.score = 0;
  G.bestAtRunStart = G.best;
  G.celebratedBest = false;
  G.newBestT = 0;
  chip.unlock();
  chip.stopJingle();
  chip.start();
  startStage(0);
}

export function saveBest() {
  try { localStorage.setItem('poeira82.best', String(Math.floor(G.best))); } catch (e) { /* privado */ }
}

export function backToTitle() {
  resetTitle(true);
  chip.uiClick();
}

export function pressPause() {
  if (G.poweredOff) return;
  if (G.mode === 'PLAY' || G.mode === 'PAUSE') togglePause();
  else if (G.mode === 'OVER' && G.reasonT > 0.4) backToTitle();
}

export function pressMenu() {
  if (G.poweredOff) return;
  if (G.mode === 'PLAY') { togglePause(); return; }
  if (G.mode === 'PAUSE' || (G.mode === 'OVER' && G.reasonT > 0.4)) backToTitle();
}

function resetTitle(replayAnim = true) {
  chip.stopJingle();
  G.mode = 'TITLE';
  G.track = G.attract;
  G.gateBanner = null;
  G.camZ = 2600;
  G.playerX = 0;
  G.speed = 8200;
  G.stamped = false;
  G.poweredOff = false;
  for (let i = 0; i < G.parts.length; i++) G.parts[i].life = 0;
  if (replayAnim) G.titleT = 0;
}

export function gasPressed() {
  if (G.poweredOff) return false;
  chip.unlock();
  if (G.mode === 'TITLE') { startGame(); return true; }
  if (G.mode === 'PAUSE') { togglePause(); return true; }
  if (G.mode === 'OVER') {
    // GÁS no fim de jogo joga de novo na hora (sem passar pelo menu)
    if (G.reasonT > 0.6) { startGame(); return true; }
    return false;
  }
  if (G.mode === 'CLEAR') {
    if (G.clearT > 0.85) { chip.select(); startStage(G.stage + 1); return true; }
    return false;
  }
  return false;
}

export function togglePause() {
  if (G.poweredOff) return;
  if (G.mode === 'PLAY') { G.mode = 'PAUSE'; G.paused = true; chip.blip(); }
  else if (G.mode === 'PAUSE') { G.mode = 'PLAY'; G.paused = false; chip.blip(); }
}

export function setPower(on) {
  if (!on) {
    if (!G.poweredOff) {
      chip.unlock();
      chip.powerOff();
      G.poweredOff = true;
      G.powerAnim = 0.5;
      G.wasPlaying = G.mode === 'PLAY';
      if (G.wasPlaying) { G.mode = 'PAUSE'; G.paused = true; }
    }
  } else if (G.poweredOff) {
    G.poweredOff = false;
    G.powerOn = 0.5;
    chip.unlock();
    chip.powerOn();
  }
}

function gameOver(reason) {
  G.mode = 'OVER';
  G.reason = reason;
  G.reasonT = 0;
  G.newRecord = G.best > G.bestAtRunStart || G.score > G.best;
  if (G.score > G.best) G.best = Math.floor(G.score);
  saveBest();
  chip.over();
  if (reason !== 'poeira') G.speed = 0;
  G.shake = reason === 'poeira' ? 4 : 6;
  G.combo = 0;
}

// ------------------------------------------------------------------ update

export function update(dt) {
  G.clock += dt;
  if (G.poweredOff) {
    if (G.powerAnim > 0) G.powerAnim = Math.max(0, G.powerAnim - dt);
    return;
  }
  if (G.powerOn > 0) G.powerOn = Math.max(0, G.powerOn - dt);
  if (G.flash > 0) G.flash = Math.max(0, G.flash - dt * 2.4);
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 32);
  if (G.crashCd > 0) G.crashCd -= dt;
  if (G.lookTagT > 0) G.lookTagT -= dt;
  if (G.scoreFlash > 0) G.scoreFlash -= dt;
  if (G.newBestT > 0 && G.mode === 'PLAY') G.newBestT = Math.max(0, G.newBestT - dt);
  if (G.reasonT !== undefined) G.reasonT += dt;

  if (G.mode === 'TITLE') { updateAttract(dt); stepParticles(G.parts, dt, G.clock); return; }
  if (G.mode === 'CLEAR') { updateClear(dt); return; }
  if (G.mode === 'OVER') {
    if (G.reason === 'poeira') stepParticles(G.parts, dt, G.clock);
    G.speed = lerp(G.speed, 0, Math.min(1, dt * 6));
    return;
  }
  if (G.mode === 'PAUSE') return;

  updatePlay(dt);
  stepParticles(G.parts, dt, G.clock);
  stepPopups(G.popups, dt);
  for (let i = 0; i < G.mirrorCars.length; i++) G.mirrorCars[i].t += dt * 0.55;
}

function updateAttract(dt) {
  const tr = G.attract;
  G.track = tr;
  G.titleT += dt;
  G.camZ += 8600 * dt;
  if (G.camZ > tr.length - 12000) G.camZ = 1000;
  const prevX = G.playerX;
  G.playerX = Math.sin(G.titleT * 0.58) * 0.52;
  const vx = (G.playerX - prevX) / Math.max(dt, 0.001);
  G.playerY = heightAt(tr.segs, G.camZ);
  G.roll = lerp(G.roll, clamp(-vx * 2.8, -3, 3), Math.min(1, dt * 9));
  G.wheelPhase += dt * 20;
  G.scroll += Math.sin(G.titleT * 0.3) * dt * 26;

  emitClock -= dt;
  if (emitClock <= 0) {
    emitClock = 0.055;
    const px = 80 + Math.sin(G.titleT * 0.58) * 12;
    spawnIn(G.parts, px - 20, 187, -28 - Math.random() * 22, -10 - Math.random() * 14, 0.5, 3, P.sand, -14);
    spawnIn(G.parts, px + 20, 187, 28 + Math.random() * 22, -10 - Math.random() * 14, 0.5, 3, P.gold, -14);
  }

  for (let i = 0; i < tr.vehicles.length; i++) {
    const v = tr.vehicles[i];
    v.z += v.speed * dt;
    if (v.z > tr.length - 4000 || v.z < G.camZ - 2000) v.z = G.camZ + 18000 + ((i * 3300) % 19000);
    v.x = v.off;
  }

  if (!G.stamped && G.titleT >= 0.82) {
    G.stamped = true;
    G.shake = 4;
    chip.unlock();
    chip.stamp();
    burstIn(G.parts, 142, 107, 18, [P.rust, P.sand, P.cream, P.red], 55);
  }
}

function updateClear(dt) {
  G.clearT += dt;
  // passeio de vitória pela cidade decorada, com chuva de confete
  G.speed = lerp(G.speed, 4200, Math.min(1, dt * 1.6));
  G.camZ = Math.min(G.track.length - 400, G.camZ + G.speed * dt);
  G.playerY = heightAt(G.track.segs, G.camZ);
  G.roll = lerp(G.roll, 0, Math.min(1, dt * 8));
  G.wheelPhase += (G.speed / 520) * dt;
  G.bounce = G.clearT < 3 ? Math.abs(Math.sin(G.clock * 12)) * 1.6 : 0;
  G.storm = Math.min(1, G.storm + dt * 0.15); // alívio: a tempestade perde a força

  partyEmit -= dt;
  if (partyEmit <= 0 && G.clearT < 4.5) {
    partyEmit = 0.06;
    for (let k = 0; k < 3; k++) {
      spawnIn(G.parts, 10 + Math.random() * 140, 40, (Math.random() - 0.5) * 36, -15 - Math.random() * 25, 2.2, 2, [P.red, P.gold, P.teal, P.orange, P.cream, P.skyt][(Math.random() * 6) | 0], 88);
    }
  }
  G.partyPopT -= dt;
  if (G.partyPopT <= 0 && G.clearT < 3.2) {
    G.partyPopT = 0.85;
    confettiIn(G.parts, 22);
    if (G.clearT > 0.4) chip.partyPop();
  }

  // bônus contando até o valor final com tique de chip
  const k = clamp((G.clearT - 0.25) / 1.2, 0, 1);
  G.bonusShown = Math.round(G.lastBonus * k);
  if (k > 0 && k < 1) {
    G.tickT -= dt;
    if (G.tickT <= 0) { G.tickT = 0.08; chip.uiKnob(); }
  }

  for (let i = 0; i < G.track.vehicles.length; i++) {
    const v = G.track.vehicles[i];
    v.z += v.speed * 0.5 * dt;
    v.x = v.off;
  }

  stepParticles(G.parts, dt, G.clock);
  stepPopups(G.popups, dt);
}

function crash(hitScreenX, dir) {
  if (G.crashCd > 0) return;
  G.crashCd = 0.5; // invencibilidade curta: não prende em serial de batidas
  G.recoverT = 1.25; // turbo de recuperação rápida
  G.speed = Math.max(G.speed * 0.6, 3400); // tranco forte, sem zerar a velocidade
  G.knockX = dir * 1.8; // empurrão de volta na direção do asfalto
  G.joltT = 0.34; // solavanco da suspensão
  G.storm = Math.max(0, G.storm - 0.065);
  G.combo = 0;
  G.comboT = 0;
  G.flash = 0.18;
  G.shake = 7.5;
  burstIn(G.parts, hitScreenX, 164, 24, [P.red, P.gold, P.white, P.orange], 105);
  chip.crash();
  chip.recover();
}

function updatePlay(dt) {
  const tr = G.track;
  G.stageT += dt;
  const segI = clamp(Math.floor(G.camZ / SEG), 0, tr.segs.length - 2);
  const seg = tr.segs[segI];

  const steer = clamp(G.input.steer, -1, 1);
  const gas = G.input.gas;
  const brake = G.input.brake;

  if (G.recoverT > 0) G.recoverT -= dt;
  if (G.comboT > 0) {
    G.comboT -= dt;
    if (G.comboT <= 0) G.combo = 0;
  }

  // motor e freio (com turbo de recuperação após batida)
  const accelNow = G.recoverT > 0 ? ACCEL * 2.65 : ACCEL;
  if (gas || (G.recoverT > 0.85 && !brake)) G.speed += accelNow * dt;
  else G.speed -= DECEL * dt;
  if (brake) G.speed -= BRAKE * dt;
  if (G.speed < 0) G.speed = 0;
  if (brake && G.speed > 4800) chip.brake();

  const offRoad = Math.abs(G.playerX) > 1.04;
  G.offroad = offRoad;
  if (offRoad) {
    const cap = G.recoverT > 0 ? OFFROAD_MAX * 1.65 : OFFROAD_MAX;
    if (G.speed > cap) G.speed = Math.max(cap, G.speed - OFFROAD_DECEL * 2 * dt);
    G.speed -= OFFROAD_DECEL * (G.recoverT > 0 ? 0.35 : 1) * dt;
    if (G.speed < 0) G.speed = 0;
  }
  if (G.speed > MAXSPEED) G.speed = MAXSPEED;

  const sp = G.speed / MAXSPEED;

  // direção rápida com peso: entrada imediata, inércia curta e transferência de peso
  const targetLat = steer * STEER * (0.34 + 0.66 * sp);
  G.latVel = lerp(G.latVel, targetLat, Math.min(1, dt * (steer !== 0 ? 16 : 22)));
  G.knockX = lerp(G.knockX, 0, Math.min(1, dt * 9));
  G.playerX += (G.latVel + G.knockX) * dt;

  // curva puxa para fora (força centrífuga forte)
  G.playerX -= seg.curve * sp * sp * CENTRIF * dt;
  G.playerX = clamp(G.playerX, -2.6, 2.6);

  G.roll = lerp(G.roll, clamp(steer * 2.2 + seg.curve * sp * 1.45, -3, 3), Math.min(1, dt * 11));
  G.wheelPhase += (G.speed / 470) * dt;

  let bump = offRoad && sp > 0.12 ? Math.abs(Math.sin(G.clock * 40)) * 2.4 : Math.sin(G.clock * 24) * 0.5 * sp;
  if (sp > 0.85) bump += Math.sin(G.clock * 95) * 0.45 * (sp - 0.85) / 0.15;
  if (G.joltT > 0) {
    G.joltT = Math.max(0, G.joltT - dt);
    bump += Math.sin(G.joltT * 48) * G.joltT * 20;
  }
  G.bounce = Math.max(0, bump);
  G.scroll += seg.curve * G.speed * dt * 0.011;

  G.camZ += G.speed * dt;
  G.playerY = heightAt(tr.segs, G.camZ);

  // tanque e tempestade
  G.fuel -= (0.016 + sp * 0.017) * dt;
  const stormRate = (0.008 + (1 - sp) * 0.026) * (1 + G.stage * 0.04);
  G.storm -= stormRate * dt;

  if (G.fuel < 0.2 && G.fuel > 0) {
    G.fuelBlip = (G.fuelBlip || 0) - dt;
    if (G.fuelBlip <= 0) { chip.lowFuel(); G.fuelBlip = 0.55; }
  }

  // terror da tempestade quando encosta
  if (G.storm < 0.35) {
    G.stormWarnT -= dt;
    if (G.stormWarnT <= 0) {
      G.stormWarnT = G.storm < 0.2 ? 1.05 : 1.65;
      chip.stormWarn();
    }
  }
  if (G.storm < 0.5) {
    G.stormFlashT -= dt;
    if (G.stormFlashT <= 0) {
      G.stormFlashT = 2.6 + Math.random() * 3.2;
      G.flash = 0.11;
      chip.thunder();
    }
  }
  if (G.storm < 0.2) G.shake = Math.max(G.shake, 1.1);

  // rastro de poeira e escape
  emitClock -= dt;
  if (emitClock <= 0 && sp > 0.2) {
    emitClock = offRoad ? 0.035 : 0.075;
    const cols = offRoad ? [P.sand, P.gold, P.rust] : [P.sand, P.cream];
    spawnIn(G.parts, W / 2 - 20, 187, -30 - Math.random() * 26, -12 - Math.random() * 14, 0.42, offRoad ? 4 : 2, cols[(Math.random() * cols.length) | 0], -14);
    spawnIn(G.parts, W / 2 + 20, 187, 30 + Math.random() * 26, -12 - Math.random() * 14, 0.42, offRoad ? 4 : 2, cols[(Math.random() * cols.length) | 0], -14);
    if (gas) spawnIn(G.parts, W / 2 - 6, 182, -8, 16, 0.3, 2, P.plum, -10);
  }

  // tráfego: colisão com tranco, raspada vale mais
  const vehicles = tr.vehicles;
  for (let i = 0; i < vehicles.length; i++) {
    const v = vehicles[i];
    v.z += v.speed * dt;
    const dz = v.z - G.camZ;
    if (dz < -6000 || dz > 90000) { if (!v.passed) v.nearMin = 99; continue; }

    v.off = v.baseOff + Math.sin(G.clock * 0.8 + v.phase) * v.wob;
    v.x = v.x === undefined ? v.off : lerp(v.x, v.off, Math.min(1, dt * 3));

    const d = Math.abs(G.playerX - v.x);
    const hitDist = v.hit + P_HALF;

    if (dz > -300 && dz < 900) v.nearMin = Math.min(v.nearMin, d);

    if (!v.crashed && dz > -300 && dz < 360 && d < hitDist) {
      v.crashed = true;
      // tranco empurra para dentro da pista (nunca te joga nos cactos da beira)
      const toAsphalt = Math.abs(G.playerX) > 0.22 ? (G.playerX > 0 ? -1 : 1) : (G.playerX < v.x ? 1 : -1);
      crash(W / 2 + (G.playerX < v.x ? -1 : 1) * 14, toAsphalt);
    }

    if (!v.passed && dz < -320) {
      v.passed = true;
      if (!v.crashed) {
        const dMin = Math.min(v.nearMin, d);
        const close = dMin < hitDist + 0.24;
        let slot = G.mirrorCars[0];
        for (let m = 0; m < G.mirrorCars.length; m++) if (G.mirrorCars[m].t > slot.t) slot = G.mirrorCars[m];
        slot.t = 0; slot.off = v.x;
        slot.col = v.s.includes('_r') ? P.red : v.s.includes('_t') ? P.teal : v.s.includes('_c') ? P.cream : v.s.includes('_b') ? P.sky : P.gold;

        if (close) {
          G.combo = Math.min(8, G.combo + 1);
          G.comboT = 4.5;
          const pts = 250 * G.combo;
          G.score += pts;
          G.scoreFlash = 0.4;
          G.closeCount++;
          G.fuel = Math.min(1, G.fuel + 0.11);
          G.storm = Math.min(1, G.storm + 0.03);
          G.speed = Math.min(MAXSPEED, G.speed + 700);
          pushPopupIn(G.popups, t('raspo') + (G.combo > 1 ? ' x' + G.combo : ''), '+' + pts, P.gold, 80, 52, true);
          chip.nearMiss(G.combo);
        } else {
          G.score += 120;
          G.fuel = Math.min(1, G.fuel + 0.08);
          pushPopupIn(G.popups, '+120', '', P.cream, 80 + (v.x > 0 ? -26 : 26), 128, false);
          chip.pass();
        }
      }
    }
  }

  // cenário sólido fora da pista: empurra de volta para o asfalto
  if (Math.abs(G.playerX) > 1.1) {
    for (let k = 0; k < 2; k++) {
      const s = tr.segs[segI + k];
      if (!s || !s.sprites) continue;
      for (let j = 0; j < s.sprites.length; j++) {
        const spObj = s.sprites[j];
        if (!spObj.solid) continue;
        if (Math.abs(G.playerX - spObj.off) < (spObj.hit || 0.2) * 0.85) {
          const toRoad = G.playerX >= 0 ? -1 : 1;
          crash(W / 2 + (toRoad > 0 ? 14 : -14), toRoad);
          break;
        }
      }
    }
  }

  const progL = clamp(G.camZ / tr.length, 0, 0.999);
  const curPhase = Math.min(N_LOOKS - 1, Math.floor(progL * N_LOOKS));
  if (curPhase !== G.lookIdx) { G.lookIdx = curPhase; G.lookTagT = 2.0; }

  G.timeLeft -= dt;
  G.score += sp * 24 * dt;

  // recorde vivo: atualiza na hora e grava no aparelho de forma periódica
  if (G.score > G.best) {
    G.best = Math.floor(G.score);
    G.dirtyBest = true;
    if (!G.celebratedBest && G.score > G.bestAtRunStart && G.bestAtRunStart > 0) {
      G.celebratedBest = true;
      G.newBestT = 3.0;
      chip.arp([659, 784, 1046, 1318], 0.07, 'square', 0.1);
    }
  }
  if (G.dirtyBest) {
    G.saveTimer -= dt;
    if (G.saveTimer <= 0) { saveBest(); G.dirtyBest = false; G.saveTimer = 1.5; }
  }

  if (G.lookIdx === 5) {
    G.thunderT = (G.thunderT || 4) - dt;
    if (G.thunderT <= 0) { G.thunderT = 5 + Math.random() * 6; chip.thunder(); G.flash = 0.07; }
  }

  if (G.fuel <= 0) { gameOver('gas'); return; }
  if (G.storm <= 0) { gameOver('poeira'); return; }
  if (G.timeLeft <= 0) { gameOver('tempo'); return; }

  if (G.camZ >= tr.length - 200) {
    G.camZ = tr.length - 200;
    const bonus = Math.floor(G.timeLeft) * 25 + 500;
    G.lastBonus = bonus;
    G.bonusShown = 0;
    G.score += bonus;
    G.clearT = 0;
    G.partyPopT = 0.05;
    G.mode = 'CLEAR';
    G.combo = 0;
    confettiIn(G.parts, 50);
    chip.deliver();
  }
}

// ------------------------------------------------------------------ render

export function render(ctx) {
  return renderFrame(ctx, G, MAXSPEED);
}

export function initGame() {
  G.score = 0;
  try { G.best = parseInt(localStorage.getItem('poeira82.best') || '0', 10) || 0; } catch (e) { G.best = 0; }
  G.attract = buildStage(3, mulberry32(777001));
  G.track = G.attract;
  G.gateBanner = null;
  G.camZ = 2600;
  G.powerOn = 0.5;
}
