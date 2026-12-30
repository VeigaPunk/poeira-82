// Teclado e controle físico virtual: alavanca com inclinação 3D, botão GÁS e FREIO.

const keys = new Set();
let stickX = 0;
let stickY = 0;
let btnGas = false;
let btnBrake = false;

export function readInput() {
  let steer = 0;
  if (keys.has('arrowleft') || keys.has('a')) steer -= 1;
  if (keys.has('arrowright') || keys.has('d')) steer += 1;
  if (stickX !== 0) steer = stickX;

  // Vertical da alavanca só vira pedal quando NENHUM botão de pedal está pressionado.
  // Assim deslizar um pouco para cima/baixo ao virar nunca tira o gás nem freia no susto.
  const usandoBotoes = btnGas || btnBrake;
  const gas = btnGas || (!usandoBotoes && stickY < -0.62) ||
    keys.has('arrowup') || keys.has('w') || keys.has(' ');
  const brake = btnBrake || (!usandoBotoes && stickY > 0.68) || keys.has('arrowdown') || keys.has('s');
  return { steer, gas, brake };
}

function norm(e) {
  return e.key.length === 1 ? e.key.toLowerCase() : e.key.toLowerCase();
}

export function initInput({ onGasDown, onPause, onMenu }) {
  // ---------- teclado ----------
  window.addEventListener('keydown', (e) => {
    const k = norm(e);
    const tg = e.target;
    if (tg && tg.getAttribute && tg.getAttribute('role') === 'slider') return;
    const onBtn = tg && tg.tagName === 'BUTTON';
    if (onBtn && (k === ' ' || k === 'enter')) return; // deixa o botão receber seu próprio clique
    if (k === 'arrowup' || k === 'arrowdown' || k === 'arrowleft' || k === 'arrowright' || k === ' ') {
      e.preventDefault();
    }
    keys.add(k);
    if (e.repeat) return;
    if (k === ' ' || k === 'arrowup' || k === 'w' || k === 'enter') onGasDown();
    if (k === 'p') onPause();
    if (k === 'escape' && onMenu) onMenu();
  });
  window.addEventListener('keyup', (e) => keys.delete(norm(e)));
  window.addEventListener('blur', () => { keys.clear(); stickX = 0; stickY = 0; btnGas = false; btnBrake = false; });

  // ---------- alavanca ----------
  const base = document.getElementById('base');
  let pid = null, cx = 0, cy = 0, maxR = 40;

  function move(e) {
    if (e.pointerId !== pid) return;
    let dx = e.clientX - cx;
    let dy = e.clientY - cy;
    const d = Math.hypot(dx, dy);
    if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
    stickX = dx / maxR;
    stickY = dy / maxR;
    if (Math.abs(stickX) < 0.12) stickX = 0;
    if (Math.abs(stickY) < 0.2) stickY = 0;
  }

  base.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (pid !== null) return;
    pid = e.pointerId;
    try { base.setPointerCapture(pid); } catch (err) { /* ok */ }
    const r = base.getBoundingClientRect();
    cx = r.left + r.width / 2;
    cy = r.top + r.height / 2;
    maxR = r.width * 0.34;
    base.classList.add('segurando');
    move(e);
  });
  base.addEventListener('pointermove', move);

  function upStick(e) {
    if (pid === null || (e && e.pointerId !== pid)) return;
    pid = null;
    stickX = 0; stickY = 0;
    base.classList.remove('segurando');
  }
  base.addEventListener('pointerup', upStick);
  base.addEventListener('pointercancel', upStick);
  window.addEventListener('pointerup', upStick);
  window.addEventListener('pointercancel', upStick);

  // ---------- botões GÁS e FREIO ----------
  const btn = document.getElementById('gas');
  let gasPid = null;
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (gasPid !== null) return;
    gasPid = e.pointerId;
    try { btn.setPointerCapture(gasPid); } catch (err) { /* ok */ }
    btnGas = true;
    onGasDown();
  });
  function upGas(e) {
    if (gasPid === null || (e && e.pointerId !== gasPid)) return;
    gasPid = null;
    btnGas = false;
  }
  btn.addEventListener('pointerup', upGas);
  btn.addEventListener('pointercancel', upGas);
  window.addEventListener('pointerup', upGas);
  window.addEventListener('pointercancel', upGas);
  // clique por teclado (Enter/Espaço com foco no botão) tem detail === 0
  btn.addEventListener('click', (e) => { if (e.detail === 0) onGasDown(); });

  const bbtn = document.getElementById('btn-freio');
  let brkPid = null;
  bbtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (brkPid !== null) return;
    brkPid = e.pointerId;
    try { bbtn.setPointerCapture(brkPid); } catch (err) { /* ok */ }
    btnBrake = true;
  });
  bbtn.addEventListener('keydown', (e) => {
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); btnBrake = true; }
  });
  bbtn.addEventListener('keyup', (e) => {
    if (e.key === ' ' || e.key === 'Enter') { btnBrake = false; }
  });
  bbtn.addEventListener('blur', () => { btnBrake = false; });
  function upBrake(e) {
    if (brkPid === null || (e && e.pointerId !== brkPid)) return;
    brkPid = null;
    btnBrake = false;
  }
  bbtn.addEventListener('pointerup', upBrake);
  bbtn.addEventListener('pointercancel', upBrake);
  window.addEventListener('pointerup', upBrake);
  window.addEventListener('pointercancel', upBrake);
}

// Atualiza o visual físico da alavanca e botões (só escreve no DOM quando muda).
let lastKey = '';
export function syncControlsVisual(inp) {
  const nx = Math.max(-1, Math.min(1, inp.steer));
  const ny = (inp.gas ? -1 : 0) + (inp.brake ? 1 : 0);
  const key = nx.toFixed(2) + '|' + ny.toFixed(2) + '|' + (inp.gas ? 1 : 0) + (inp.brake ? 1 : 0);
  if (key === lastKey) return;
  lastKey = key;

  const arm = document.getElementById('alavanca');
  const sanfona = document.getElementById('sanfona');
  const sh = document.getElementById('stick-shadow');
  const gasBtn = document.getElementById('gas');
  const brkBtn = document.getElementById('btn-freio');

  // inclina a haste em 3D a partir da base
  const rx = (ny * 26).toFixed(1);
  const rz = (-nx * 26).toFixed(1);
  arm.style.transform = 'rotateX(' + rx + 'deg) rotateZ(' + rz + 'deg)';
  sanfona.style.transform = 'translate(' + (nx * 5).toFixed(1) + 'px,' + (ny * 4).toFixed(1) + 'px) scale(' + (1 - Math.abs(ny) * 0.06).toFixed(3) + ')';
  sh.style.transform = 'translate(' + (nx * 30).toFixed(1) + 'px,' + (ny * 20).toFixed(1) + 'px)';
  gasBtn.classList.toggle('fim', !!inp.gas);
  brkBtn.classList.toggle('fim', !!inp.brake);
}
