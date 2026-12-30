// Amarra tudo: canvas, loop, painel físico do console, idioma, TV e volume.

import { G, initGame, update, render, gasPressed, togglePause, setPower, pressPause, pressMenu, backToTitle, saveBest } from './game.js';
import { readInput, initInput, syncControlsVisual } from './input.js';
import { buildSprites } from './sprites.js';
import { chip } from './audio.js';
import { setLang, getLang, t } from './i18n.js';

const canvas = document.getElementById('tela');
const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
const tv = document.getElementById('tv');
const btnTv = document.getElementById('btn-tv');
const btnIdioma = document.getElementById('btn-idioma');
const btnPower = document.getElementById('btn-power');
const btnPausa = document.getElementById('btn-pausa');
const knob = document.getElementById('knob-som');
const marcaKnob = knob.querySelector('.knob-marca');

let tvFiltro = true;
let volume = 0.85;
try {
  const sv = parseFloat(localStorage.getItem('poeira82.vol'));
  if (!isNaN(sv) && sv >= 0 && sv <= 1) volume = sv;
} catch (e) { /* privado */ }

// ---------------- filtro de TV ----------------
function aplicarTV() {
  tv.classList.toggle('tv-ligada', tvFiltro && !G.poweredOff);
  btnTv.setAttribute('aria-pressed', String(tvFiltro));
}

btnTv.addEventListener('click', () => {
  tvFiltro = !tvFiltro;
  aplicarTV();
  chip.unlock(); chip.uiClick();
});

// ---------------- idioma ----------------
function aplicarIdioma(l) {
  setLang(l);
  document.documentElement.lang = l === 'pt' ? 'pt-BR' : 'en';
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  btnIdioma.querySelector('.metade.pt').classList.toggle('ativa', l === 'pt');
  btnIdioma.querySelector('.metade.en').classList.toggle('ativa', l === 'en');
  document.getElementById('gas').setAttribute('aria-label', l === 'pt' ? 'Acelerar' : 'Accelerate');
  document.getElementById('btn-freio').setAttribute('aria-label', l === 'pt' ? 'Freio' : 'Brake');
  btnIdioma.setAttribute('aria-label', l === 'pt' ? 'Mudar idioma para inglês' : 'Switch language to Portuguese');
  btnTv.setAttribute('aria-label', l === 'pt' ? 'Filtro de TV antiga' : 'Retro TV filter');
  btnPower.setAttribute('aria-label', l === 'pt' ? 'Ligar ou desligar a TV' : 'Turn TV on or off');
  btnPausa.setAttribute('aria-label', l === 'pt' ? 'Pausar ou continuar' : 'Pause or resume');
  knob.setAttribute('aria-label', l === 'pt' ? 'Volume do som' : 'Sound volume');
  canvas.setAttribute('aria-label', l === 'pt'
    ? 'Poeira 82: buggy do correio cruzando o sertão fugindo de uma tempestade de areia.'
    : 'Poeira 82: a postal buggy crossing the backlands fleeing a sandstorm.');
}

btnIdioma.addEventListener('click', () => {
  chip.unlock();
  aplicarIdioma(getLang() === 'pt' ? 'en' : 'pt');
  chip.uiClick();
});

// ---------------- energia e pausa ----------------
btnPower.addEventListener('click', () => {
  setPower(!G.poweredOff);
  aplicarTV();
});

btnPausa.addEventListener('click', () => {
  pressPause();
});

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === 'l' || k === 't' || k === 'm') chip.uiClick();
  const tg = e.target;
  if (tg && tg.getAttribute && tg.getAttribute('role') === 'slider') return;
  if (k === 'l') btnIdioma.click();
  if (k === 't') btnTv.click();
  if (k === 'm') { chip.unlock(); aplicarVolume(volume > 0.05 ? 0 : 0.85); }
});

// ---------------- volume giratório ----------------
let lastDetent = Math.round(volume * 20);
function aplicarVolume(v, salvar = true) {
  volume = Math.max(0, Math.min(1, Math.round(v * 100) / 100));
  const det = Math.round(volume * 20);
  if (det !== lastDetent) {
    lastDetent = det;
    chip.uiKnob();
  }
  chip.setVolume(volume);
  marcaKnob.style.transform = 'rotate(' + (-135 + volume * 270).toFixed(1) + 'deg)';
  knob.setAttribute('aria-valuenow', String(Math.round(volume * 100)));
  if (salvar) {
    try { localStorage.setItem('poeira82.vol', String(volume)); } catch (e) { /* ok */ }
  }
}

let kPid = null, kStartY = 0, kStartX = 0, kStartVol = 0, kMoved = false;
knob.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  chip.unlock();
  kPid = e.pointerId;
  kStartY = e.clientY; kStartX = e.clientX; kStartVol = volume; kMoved = false;
  try { knob.setPointerCapture(kPid); } catch (err) { /* ok */ }
});
knob.addEventListener('pointermove', (e) => {
  if (e.pointerId !== kPid) return;
  const d = (kStartY - e.clientY) + (e.clientX - kStartX);
  if (Math.abs(d) > 3) kMoved = true;
  aplicarVolume(kStartVol + d * 0.006);
});
function fimKnob(e) {
  if (kPid === null || (e && e.pointerId !== kPid)) return;
  if (!kMoved) {
    // toque simples gira pelos degraus
    const prox = volume < 0.2 ? 0.45 : volume < 0.65 ? 0.85 : volume < 0.95 ? 1 : 0;
    aplicarVolume(prox);
    chip.uiClick();
  }
  kPid = null;
}
knob.addEventListener('pointerup', fimKnob);
knob.addEventListener('pointercancel', fimKnob);

knob.addEventListener('keydown', (e) => {
  const k = e.key;
  if (k === 'ArrowUp' || k === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); aplicarVolume(volume + 0.1); }
  else if (k === 'ArrowDown' || k === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); aplicarVolume(volume - 0.1); }
  else if (k === 'Home') { e.preventDefault(); aplicarVolume(0); }
  else if (k === 'End') { e.preventDefault(); aplicarVolume(1); }
});
knob.addEventListener('wheel', (e) => {
  e.preventDefault();
  aplicarVolume(volume - Math.sign(e.deltaY) * 0.08);
}, { passive: false });

// ---------------- arranque ----------------
function acordar() { chip.unlock(); }
window.addEventListener('pointerdown', acordar, { once: true });
window.addEventListener('keydown', acordar, { once: true });

// Tocar na tela: na abertura liga a música da TV; na pausa volta ao menu
canvas.addEventListener('pointerdown', () => {
  chip.unlock();
  if (G.mode === 'TITLE') chip.select();
  else if (G.mode === 'PAUSE') backToTitle();
});

initInput({
  onGasDown: () => { gasPressed(); },
  onPause: () => { pressPause(); },
  onMenu: () => { pressMenu(); },
});
buildSprites();
initGame();
aplicarVolume(volume, false);
aplicarTV();
aplicarIdioma('pt');

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    saveBest();
    if (G.mode === 'PLAY') togglePause();
  }
});
window.addEventListener('pagehide', saveBest);
window.addEventListener('blur', () => {
  if (G.mode === 'PLAY') togglePause();
});

// ---------------- luzes do painel e luz ambiente ----------------
const ledGas = document.getElementById('led-gas');
const ledStorm = document.getElementById('led-storm');
const ledPause = document.getElementById('led-pause');
const ledPower = document.getElementById('led-power');
let estadoLuzes = '';
let lastSpill = '';

const SPILL_LOOKS = ['#e2a858', '#4898c8', '#e2a858', '#f07828', '#3b3c6e', '#4898c8'];

function atualizarLuzes() {
  const pausado = G.mode === 'PAUSE';
  const stormBlink = G.mode === 'PLAY' && G.storm < 0.35 && ((G.clock * 6 | 0) % 2 === 0);
  const gasOn = G.mode === 'PLAY' && G.input.gas;
  const key = [pausado, stormBlink, gasOn, G.poweredOff, tvFiltro].join('|');
  if (key !== estadoLuzes) {
    estadoLuzes = key;
    ledGas.classList.toggle('acessa', gasOn);
    ledStorm.classList.toggle('acessa', stormBlink || (G.mode === 'PLAY' && G.storm < 0.2));
    ledPause.classList.toggle('acessa', pausado);
    ledPower.classList.toggle('acessa', !G.poweredOff);
    btnPausa.setAttribute('aria-pressed', String(pausado));
    btnPower.setAttribute('aria-pressed', String(!G.poweredOff));
    btnPower.classList.toggle('desligado', G.poweredOff);
    aplicarTV();
  }

  let spill = '#f07828';
  if (G.poweredOff) spill = '#241812';
  else if (G.mode === 'PLAY' || G.mode === 'PAUSE' || G.mode === 'CLEAR') spill = SPILL_LOOKS[G.lookIdx] || '#f07828';
  else if (G.mode === 'OVER') spill = '#d83c22';
  if (spill !== lastSpill) {
    lastSpill = spill;
    document.body.style.setProperty('--spill', spill);
  }
}

let last = performance.now();

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;

  const inp = readInput();
  G.input.steer = inp.steer;
  G.input.gas = inp.gas;
  G.input.brake = inp.brake;

  update(dt);
  render(ctx);
  syncControlsVisual(inp);
  atualizarLuzes();

  const playing = G.mode === 'PLAY' && !G.poweredOff;
  const spPct = Math.min(1, G.speed / 15000);
  chip.setEngine(spPct, playing, G.input.gas, G.offroad, G.fuel < 0.12);
  const stormWindActive = !G.poweredOff && (playing || (G.mode === 'OVER' && G.reason === 'poeira'));
  chip.setWind(1 - G.storm, spPct, G.lookIdx === 5 && G.mode !== 'TITLE' ? 1 : 0, stormWindActive);
  chip.updateMusic(G.mode === 'TITLE' && !G.poweredOff ? 'title' : null);

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
