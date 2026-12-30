// Chip de som original: osciladores quadrados, serra, triângulo e ruído filtrado.
// Inclui motor com caixa de 4 marchas, uivo de vento da tempestade, chiado de chuva,
// efeitos para todas as ações e um sequenciador musical (abertura e entrega).

// Melodia original de baião ("Poeira de São João" — 64 colcheias de 16 tempos, 4 compassos)
const BAILAO_MEL = [
  // compassos em G mixolídio (sertão)
  67, 0, 67, 71, 74, 0, 71, 69, 67, 0, 69, 67, 64, 0, 62, 0,
  64, 0, 64, 67, 69, 0, 72, 71, 69, 0, 67, 69, 67, 0, 0, 0,
  74, 0, 74, 76, 79, 0, 76, 74, 72, 0, 74, 71, 69, 0, 71, 67,
  64, 0, 67, 69, 67, 0, 64, 62, 64, 67, 62, 0, 59, 0, 0, 0,
];
const BAILAO_BASS = [55, 60, 62, 55]; // G3, C4, D4, G3 por compasso (semitom deslocado abaixo)
const BASS_PAT = [0, -9, 7, -9, 0, -9, -9, -9, 7, -9, 12, -9, 0, -9, 7, -9];
const CHORD_STABS = [
  [67, 71], [64, 67], [67, 74], [62, 67],
  [67, 71], [64, 67], [69, 72], [67, 71],
  [67, 71], [64, 67], [67, 74], [62, 67],
  [67, 71], [62, 67], [59, 62], [62, 67],
];

function midiFreq(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

export class Chip {
  constructor() {
    this.ctx = null;
    this.on = true;
    this.volume = 0.85;
    this.engine = null;
    this.noiseBuf = null;
    this.gearPrev = 1;
    this.activePrev = false;
    this.musTrack = null;
    this.musStep = 0;
    this.musNext = 0;
    this.jingleNodes = [];
    this.brakeCd = 0;
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    this.on = this.volume > 0.01;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(0.55 * this.volume, this.ctx.currentTime, 0.04);
    }
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    if (typeof window === 'undefined') return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.55 * this.volume;
    this.on = this.volume > 0.01;
    this.master.connect(this.ctx.destination);

    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = 0.85;
    this.musicBus.connect(this.master);

    // buffer de ruído reaproveitado
    const len = Math.floor(this.ctx.sampleRate * 0.7);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;

    this._buildEngine();
    this._buildWindAndRain();
  }

  _buildEngine() {
    const c = this.ctx;
    const osc = c.createOscillator();
    osc.type = 'square';
    osc.frequency.value = 65;
    const osc2 = c.createOscillator();
    osc2.type = 'sawtooth';
    osc2.frequency.value = 32;
    const osc3 = c.createOscillator();
    osc3.type = 'square';
    osc3.frequency.value = 130;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 700;
    lp.Q.value = 1.5;
    const g3 = c.createGain();
    g3.gain.value = 0.22;
    const g = c.createGain();
    g.gain.value = 0;
    osc.connect(lp); osc2.connect(lp); osc3.connect(g3); g3.connect(lp);
    lp.connect(g); g.connect(this.master);
    osc.start(); osc2.start(); osc3.start();
    this.engine = { osc, osc2, osc3, g, lp };
  }

  _buildWindAndRain() {
    const c = this.ctx;
    // uivo de vento (bandpass ressonante varrendo)
    const src = c.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 380;
    bp.Q.value = 2.6;
    const wg = c.createGain();
    wg.gain.value = 0;
    src.connect(bp); bp.connect(wg); wg.connect(this.master);

    // chiado da chuva (filtro passa-altas)
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3400;
    const rg = c.createGain();
    rg.gain.value = 0;
    src.connect(hp); hp.connect(rg); rg.connect(this.master);

    src.start();
    this.wind = { bp, wg, rg };
  }

  /**
   * Motor com 4 marchas: dentro de cada marcha o giro sobe e ao trocar cai,
   * mudando o tom como nos jogos de fliperama.
   */
  setEngine(pct, active, gas = false, offroad = false, sputter = false) {
    if (!this.ctx || !this.engine) return;
    const t = this.ctx.currentTime;
    const e = this.engine;

    const p = Math.max(0, Math.min(1, pct));
    // limites de marcha em fração da velocidade máxima
    const cuts = [0, 0.22, 0.46, 0.72, 1.02];
    let gear = 0;
    while (gear < 3 && p >= cuts[gear + 1]) gear++;
    const lo = cuts[gear], hi = cuts[gear + 1];
    const inG = Math.max(0, Math.min(1, (p - lo) / (hi - lo)));

    const baseHz = [64, 78, 96, 118][gear];
    const topHz = [126, 158, 196, 252][gear];
    let freq = baseHz + (topHz - baseHz) * inG;
    if (offroad) freq += Math.sin(t * 87) * 9; // motor tossindo na areia
    if (sputter) freq *= (Math.sin(t * 55) > 0 ? 1 : 0.72);

    e.osc.frequency.setTargetAtTime(freq, t, 0.035);
    e.osc2.frequency.setTargetAtTime(freq * 0.5, t, 0.035);
    e.osc3.frequency.setTargetAtTime(freq * 2.01, t, 0.035);
    e.lp.frequency.setTargetAtTime((gas ? 1300 : 820) + inG * 1900 + gear * 240, t, 0.06);

    const vol = active && this.on ? (0.032 + (gas ? 0.022 : 0) + p * 0.032) : 0;
    e.g.gain.setTargetAtTime(vol, t, 0.05);

    if (active && this.activePrev && gear > this.gearPrev) {
      this.tone(freq * 1.4, freq * 0.8, 0.05, 'square', 0.05);
    }
    this.gearPrev = gear;
    this.activePrev = active;
  }

  /** Uivo da tempestade e som da chuva (contínuos, suaves nas transições). */
  setWind(stormProx, speedPct, rainAmt, active) {
    if (!this.ctx || !this.wind) return;
    const t = this.ctx.currentTime;
    const w = this.wind;
    const howl = active ? Math.max(0, stormProx - 0.18) * 0.14 + speedPct * 0.016 : 0;
    w.wg.gain.setTargetAtTime(howl, t, 0.18);
    w.bp.frequency.setTargetAtTime(250 + stormProx * 520 + Math.sin(t * 1.6) * 55, t, 0.2);
    w.rg.gain.setTargetAtTime(active && this.on ? rainAmt * 0.028 : 0, t, 0.2);
  }

  // ---------------- primitivas de síntese ----------------

  tone(f0, f1, dur, type = 'square', vol = 0.16, delay = 0) {
    if (!this.ctx || !this.on) return;
    const c = this.ctx;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.001, vol), t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.03);
  }

  noise(dur, vol = 0.22, freq = 1200, delay = 0) {
    if (!this.ctx || !this.on || !this.noiseBuf) return;
    const c = this.ctx;
    const t = c.currentTime + delay;
    const s = c.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(freq, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(120, freq * 0.25), t + dur);
    f.Q.value = 0.9;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(t); s.stop(t + dur + 0.03);
  }

  arp(notes, step = 0.075, type = 'square', vol = 0.15) {
    notes.forEach((n, i) => this.tone(n, n, step * 1.6, type, vol, i * step));
  }

  _schedNote(freq, t, dur, type, vol) {
    const c = this.ctx;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.setValueAtTime(vol * 0.85, Math.max(t + 0.009, t + dur * 0.7));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.musicBus || this.master);
    const nodeRef = { o, g };
    o.onended = () => {
      const idx = this.jingleNodes.indexOf(nodeRef);
      if (idx >= 0) this.jingleNodes.splice(idx, 1);
    };
    o.start(t); o.stop(t + dur + 0.02);
    this.jingleNodes.push(nodeRef);
    if (this.jingleNodes.length > 160) this.jingleNodes.splice(0, 40);
  }

  _schedHat(t, vol) {
    if (!this.noiseBuf) return;
    const c = this.ctx;
    const s = c.createBufferSource();
    s.buffer = this.noiseBuf;
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 5200;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
    s.connect(hp); hp.connect(g); g.connect(this.musicBus || this.master);
    s.start(t); s.stop(t + 0.035);
  }

  /** Chamado a cada quadro pelo loop principal para tocar a música da abertura. */
  updateMusic(track) {
    if (!this.ctx || !this.on) return;
    if (track !== this.musTrack) {
      this.musTrack = track;
      this.musStep = 0;
      this.musNext = this.ctx.currentTime + 0.08;
    }
    if (track !== 'title') return;
    const stepDur = 60 / 132 / 4; // 16avos a 132 BPM
    const now = this.ctx.currentTime;
    if (this.musNext < now - 0.15) this.musNext = now + 0.02;
    let guard = 0;
    while (this.musNext < now + 0.18 && guard++ < 12) {
      const st = this.musStep % 64;
      const t = this.musNext;
      const bar = Math.floor(st / 16);
      const m = BAILAO_MEL[st];
      if (m) this._schedNote(midiFreq(m), t, stepDur * 1.5, 'square', 0.055);

      // baixo baião em triângulo
      const bOff = BASS_PAT[st % 16];
      if (bOff >= 0) {
        const rootM = BAILAO_BASS[bar] - 12 + bOff;
        this._schedNote(midiFreq(rootM), t, stepDur * 1.6, 'triangle', 0.13);
      }
      // acordes curtos de sanfona (2a voz quadrada)
      if (st % 8 === 0 || st % 16 === 11) {
        const ch = CHORD_STABS[(st >> 3) % 16];
        this._schedNote(midiFreq(ch[0] - 12), t, stepDur * 1.2, 'square', 0.028);
        this._schedNote(midiFreq(ch[1] - 12), t, stepDur * 1.2, 'square', 0.022);
      }
      // percussão: chapinha nos contratempos e bumbo leve
      if (st % 4 === 2) this._schedHat(t, 0.028);
      if (st % 8 === 0) this._schedNote(110, t, 0.06, 'triangle', 0.09);

      this.musNext += stepDur;
      this.musStep++;
    }
  }

  stopJingle() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const n of this.jingleNodes) {
      try {
        n.g.gain.cancelScheduledValues(now);
        n.g.gain.setTargetAtTime(0.0001, now, 0.015);
        n.o.stop(now + 0.08);
      } catch (e) { /* já parou */ }
    }
    this.jingleNodes = [];
    this.musTrack = null;
  }

  // ---------------- efeitos do jogo ----------------

  blip() { this.tone(660, 660, 0.06, 'square', 0.11); }
  select() { this.arp([523, 784], 0.05, 'square', 0.13); }
  start() {
    // vinheta curta de largada: baião subindo em G
    const seq = [67, 71, 74, 79, 76, 79, 83, 79];
    seq.forEach((m, i) => {
      this.tone(midiFreq(m), midiFreq(m), i === 6 ? 0.28 : 0.1, 'square', 0.13, i * 0.085);
    });
    const bass = [55, 55, 62, 55];
    bass.forEach((m, i) => this.tone(midiFreq(m), midiFreq(m), 0.18, 'triangle', 0.13, i * 0.17));
  }

  crash() {
    this.noise(0.32, 0.32, 1900);
    this.tone(230, 40, 0.28, 'square', 0.2);
    this.tone(115, 38, 0.3, 'sawtooth', 0.15);
  }

  pass() { this.arp([784, 1046], 0.05, 'square', 0.11); }

  nearMiss(combo = 1) {
    // assobio de ar passando raspando + arpejo que sobe com o combo
    this.noise(0.22, 0.22, 2400);
    const base = [784, 988, 1175, 1568];
    const mult = Math.pow(2, Math.min(6, combo - 1) / 12);
    this.arp(base.map((f) => f * mult), 0.042, 'square', 0.12);
  }

  brake() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.brakeUntil && now < this.brakeUntil) return;
    this.brakeUntil = now + 0.38;
    this.tone(1180, 820, 0.14, 'sawtooth', 0.035);
  }

  recover() {
    this.tone(220, 880, 0.2, 'square', 0.1);
    this.tone(440, 1320, 0.18, 'triangle', 0.08, 0.06);
  }

  stormWarn() {
    this.tone(196, 165, 0.13, 'square', 0.13);
    this.tone(196, 165, 0.13, 'square', 0.11, 0.17);
  }

  lowFuel() { this.tone(300, 260, 0.08, 'square', 0.1); }

  stamp() {
    this.noise(0.14, 0.32, 420);
    this.tone(150, 52, 0.16, 'square', 0.2);
    this.arp([523, 784], 0.06, 'triangle', 0.12);
  }

  thunder() {
    this.noise(1.0, 0.22, 240);
    this.noise(0.8, 0.14, 130, 0.32);
  }

  over() {
    this.stopJingle();
    this.arp([392, 330, 262, 196, 147], 0.14, 'square', 0.17);
    this.noise(0.6, 0.12, 400);
  }

  uiClick() { this.noise(0.025, 0.12, 2600); this.tone(900, 520, 0.035, 'square', 0.06); }
  uiKnob() { this.tone(1350, 1050, 0.018, 'square', 0.045); }
  powerOff() { this.tone(880, 42, 0.28, 'sawtooth', 0.12); this.noise(0.14, 0.12, 900); }
  powerOn() {
    this.tone(95, 1250, 0.22, 'sine', 0.12);
    this.arp([523, 659, 784], 0.05, 'square', 0.09);
  }

  partyPop() {
    this.noise(0.12, 0.2, 950);
    this.tone(320, 85, 0.11, 'square', 0.1);
  }

  /** Fanfarra curta de entrega com festa (~3,2s) — cortável ao avançar de etapa. */
  deliver() {
    if (!this.ctx || !this.on) return;
    this.stopJingle();
    const t0 = this.ctx.currentTime + 0.02;
    // fanfarra G -> C -> D -> G com brilho de chip
    const mel = [
      [0.00, 67, 0.11], [0.11, 67, 0.11], [0.22, 67, 0.11], [0.33, 71, 0.24],
      [0.60, 72, 0.14], [0.76, 74, 0.14], [0.92, 76, 0.32],
      [1.26, 74, 0.12], [1.38, 76, 0.12], [1.50, 79, 0.42],
      [1.98, 76, 0.13], [2.11, 77, 0.13], [2.24, 79, 0.13], [2.37, 81, 0.13], [2.50, 83, 0.5],
    ];
    const bass = [
      [0.00, 55, 0.22], [0.33, 55, 0.22], [0.60, 60, 0.28], [0.92, 60, 0.28],
      [1.26, 62, 0.22], [1.50, 55, 0.4], [1.98, 60, 0.2], [2.24, 62, 0.22], [2.50, 55, 0.6],
    ];
    for (const [dt, m, dur] of mel) {
      this._schedNote(midiFreq(m), t0 + dt, dur * 1.1, 'square', 0.09);
      this._schedNote(midiFreq(m - 5), t0 + dt, dur * 1.05, 'square', 0.045);
    }
    for (const [dt, m, dur] of bass) {
      this._schedNote(midiFreq(m - 12), t0 + dt, dur, 'triangle', 0.13);
    }
    for (const dt of [0, 0.22, 0.6, 0.92, 1.26, 1.5, 2.0, 2.5]) {
      this._schedHat(t0 + dt, 0.04);
    }
    this.partyPop();
    this.partyPopDelayed();
  }

  partyPopDelayed() {
    this.noise(0.12, 0.18, 1100, 0.6);
    this.tone(420, 100, 0.1, 'square', 0.09, 0.6);
    this.noise(0.12, 0.18, 1300, 1.5);
    this.tone(460, 110, 0.1, 'square', 0.09, 1.5);
  }
}

export const chip = new Chip();
