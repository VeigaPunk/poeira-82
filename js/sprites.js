// Sprites originais pintados em código. Cada célula lógica vira um bloco cw x ch
// de pixels do canvas (num tubo 4:3, um bloco 2x3 aparece como pixel quadrado).
// Silhuetas fortes: contorno escuro (k) e poucas cores por objeto.

import { P, CHAR_MAP, C, PAL } from './palette.js';

function mk(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  const r = (x, y, ww, hh, col) => {
    if (ww <= 0 || hh <= 0) return;
    g.fillStyle = col;
    g.fillRect(Math.round(x), Math.round(y), Math.round(ww), Math.round(hh));
  };
  paint(r, g, w, h);
  return { c, w, h };
}

const resolve = (col) => {
  if (typeof col === 'number') return PAL[col] || PAL[0];
  return typeof col === 'string' && col[0] === '#' ? col : null;
};

/** Converte matriz de strings em sprite. Linhas podem ter tamanhos diferentes. */
function art(rows, cw, ch, map = {}) {
  const h = rows.length;
  let w = 0;
  for (const row of rows) if (row.length > w) w = row.length;
  const full = Object.assign({}, CHAR_MAP, map);
  return mk(w * cw, h * ch, (r) => {
    for (let y = 0; y < h; y++) {
      const line = rows[y];
      let x = 0;
      while (x < line.length) {
        const c0 = line[x];
        const col = c0 === '.' || c0 === ' ' ? null : resolve(full[c0]);
        if (!col) { x++; continue; }
        let x1 = x + 1;
        while (x1 < line.length && line[x1] === c0) x1++;
        r(x * cw, y * ch, (x1 - x) * cw, ch, col);
        x = x1;
      }
    }
  });
}

function mirrorX(spr) {
  return mk(spr.w, spr.h, (r, g) => {
    for (let x = 0; x < spr.w; x += 2) {
      g.drawImage(spr.c, spr.w - 2 - x, 0, 2, spr.h, x, 0, 2, spr.h);
    }
  });
}

// Mini fonte 3x5 sólida para letreiros pintados em prédios.
const MICRO = {
  A: [2, 5, 7, 5, 5], C: [3, 4, 4, 4, 3], E: [7, 4, 6, 4, 7], O: [2, 5, 5, 5, 2],
  R: [6, 5, 6, 5, 5], I: [7, 2, 2, 2, 7], '8': [2, 5, 2, 5, 2], '2': [6, 1, 2, 4, 7],
};
function microText(g, str, x, y, col, s = 1) {
  g.fillStyle = col;
  let cx = x;
  for (const ch of str) {
    const b = MICRO[ch];
    if (b) {
      for (let r0 = 0; r0 < 5; r0++) {
        for (let c = 0; c < 3; c++) if (b[r0] & (4 >> c)) g.fillRect(cx + c * s, y + r0 * s, s, s);
      }
    }
    cx += 4 * s;
  }
}

export const SPR = {};
export const LIVERIES = {
  red:   { B: C.RED,   D: C.RUST,  H: C.ORANGE },
  teal:  { B: C.TEAL,  D: C.NIGHT, H: C.SKYLT },
  cream: { B: C.CREAM, D: C.SAND,  H: C.WHITE },
  blue:  { B: C.SKY,   D: C.TEAL,  H: C.SKYLT },
  ochre: { B: C.GOLD,  D: C.RUST,  H: C.CREAM },
};

function withLight(s, pts) { s.lights = pts; return s; }

// ------------------------------------------------------------------
// Seis tipos de tráfego
// ------------------------------------------------------------------

function buildTraffic() {
  // 1. popular arredondado
  const carA = [
    '.....kkkk.....',
    '...kkHHHHkk...',
    '..kHHBBBBHHk..',
    '.kBBnnnnnnBBk.',
    '.kBnnkkkknnBk.',
    'kBBnnnnnnnnBBk',
    'kBBBBBBBBBBBBk',
    'kDkRRkBBkRRkDk',
    'kDkRRkBBkRRkDk',
    'kkkkkkkkkkkkkk',
    'kkllkkkyykkllk',
    '.kkkkkkkkkkkk.',
    '.kkkk....kkkk.',
  ];
  // 2. sedã quadrado
  const carB = [
    '..kkkkkkkkkkk..',
    '.kHHHHHHHHHHHk.',
    'kBBkkkkkkkkkBBk',
    'kBknnuuuuunkBBk',
    'kBknnuuuuunkBBk',
    'kBBkkkkkkkkkBBk',
    'kBBBBBBBBBBBBBk',
    'kRRRRkBBBkRRRRk',
    'kDDDDDDDDDDDDDk',
    'klllllkkyyklllk',
    'kkkkkkkkkkkkkkk',
    '.kkkk.....kkkk.',
  ];
  // 3. picape com cerca de madeira e carga de sacas
  const pickup = [
    '....kkkkkkkk....',
    '...kHHHHHHHHk...',
    '..kBBkkkkkkBBk..',
    '..kBknnuunnBBk..',
    '.kkkkkkkkkkkkkk.',
    '.kbsbsbsbsbsbk..',
    '.kssccssccssbk..',
    'ksscscsccsccsbk.',
    'kBbsbsbsbsbsBbk.',
    'kBBkRRkBBkRRBBk.',
    'kDDDDDDDDDDDDDDk',
    'kllllkkkkkkllllk',
    'kkkkkkkkkkkkkkkk',
    '.kkkk......kkkk.',
  ];
  // 4. caminhão de lona com cordas e estepe
  const truck = [
    '.....kkkkkkk.....',
    '...kkccccccck....',
    '..kccwwwwwwsck...',
    '.kccscccccsccsk..',
    'kcckccccccckccsk.',
    'kcskccccccckscsk.',
    'kcckccccccckccsk.',
    'kcskccccccckscsk.',
    'kcckccccccckccsk.',
    'kcskccccccckscsk.',
    'kcckccccccckccsk.',
    'kbbkkkkkkkkkbbbk.',
    'kDDDDDDDDDDDDDpk.',
    'kkkRRRkkkkRRRkkk.',
    'kRRRRRRkkRRRRRRk.',
    'kDDDDDDkkDDDDDDk.',
    'klllkkkkkkkklllk.',
    '.kkkkkkkkkkkkkk..',
    '.kkkkk....kkkkk..',
  ];
  // 5. ônibus do sertão com bagageiro, malas e faixa
  const bus = [
    '.....ksskkbbk.....',
    '...kkssskkbbbk....',
    '..kRRRRRRRRRRRRk..',
    '.kHHHHHHHHHHHHHHk.',
    'kBBkkkkkkkkkkkkBBk',
    'kBBkuuuunnnuuuBBk.',
    'kBBkuuuunnnuuuBBk.',
    'kBBkkkkkkkkkkkBBk.',
    'kBByyRyByyRyByBBk.',
    'kBBBBBBBBBBBBBBBk.',
    'kBBBBBBBBBBBBBBBk.',
    'kBBBBBBBBBBBBBBBk.',
    'kBkkRRkBBBBkRRkBk.',
    'kBkkRRkBBBBkRRkBk.',
    'kDDDDDDDDDDDDDDDDk',
    'klllllllkklllllllk',
    'kkkkkkkkkkkkkkkkk.',
    'kkkkkk......kkkkk.',
  ];
  // 6. carreta com baú nervurado, luzes de teto e faixa refletiva
  const semiRows = [
    'koykkkkkkkkkkkkok',
    'kDDDDDDDDDDDDDDk',
    'kcDcDcDcDcDcDck.',
    'kcDcDcDcDcDcDck.',
    'kcDcDcDcDcDcDck.',
    'kcDcDcDcDcDcDck.',
    'kcDcDcDcDcDcDck.',
    'kcDcDcDcDcDcDck.',
    'kcDcDcDcDcDcDck.',
    'kcDcDcDcDcDcDck.',
    'kcDcDcDcDcDcDck.',
    'kcDcDcDcDcDcDck.',
    'kcDcDcDcDcDcDck.',
    'kDDDDDDDDDDDDDDk',
    'kRkRkRkRkRkRkRk',
    'kwkwkwkwkwkwkwk',
    'kbbbbbbbbbbbbbk',
    'kkRRRRkkkkRRRRk',
    'knnnnnnnnnnnnnk',
    'klllkkkkkkklllk',
    '.kkkkkk..kkkkkk',
  ];
  const mkSemi = (main, shade) => withLight(
    art(semiRows, 2, 3, { c: main, D: shade, y: P.GOLD, o: P.ORANGE }),
    [[0.14, 0.88], [0.86, 0.88]]
  );

  SPR.carA_r = withLight(art(carA, 2, 3, LIVERIES.red), [[0.22, 0.62], [0.78, 0.62]]);
  SPR.carA_t = withLight(art(carA, 2, 3, LIVERIES.teal), [[0.22, 0.62], [0.78, 0.62]]);
  SPR.carA_c = withLight(art(carA, 2, 3, LIVERIES.cream), [[0.22, 0.62], [0.78, 0.62]]);
  SPR.carB_b = withLight(art(carB, 2, 3, LIVERIES.blue), [[0.18, 0.63], [0.82, 0.63]]);
  SPR.carB_o = withLight(art(carB, 2, 3, LIVERIES.ochre), [[0.18, 0.63], [0.82, 0.63]]);
  SPR.carB_c = withLight(art(carB, 2, 3, LIVERIES.cream), [[0.18, 0.63], [0.82, 0.63]]);
  SPR.pickup_r = withLight(art(pickup, 2, 3, LIVERIES.red), [[0.2, 0.7], [0.8, 0.7]]);
  SPR.pickup_t = withLight(art(pickup, 2, 3, LIVERIES.teal), [[0.2, 0.7], [0.8, 0.7]]);
  SPR.truck_t = withLight(art(truck, 2, 3, { B: C.TEAL, D: C.NIGHT, H: C.SKYLT }), [[0.2, 0.78], [0.8, 0.78]]);
  SPR.truck_r = withLight(art(truck, 2, 3, { B: C.RUST, D: C.BROWN, H: C.SAND }), [[0.2, 0.78], [0.8, 0.78]]);
  SPR.bus_o = withLight(art(bus, 2, 3, LIVERIES.ochre), [[0.2, 0.68], [0.8, 0.68]]);
  SPR.bus_t = withLight(art(bus, 2, 3, LIVERIES.teal), [[0.2, 0.68], [0.8, 0.68]]);
  SPR.semi_c = mkSemi(P.CREAM, P.SAND);
  SPR.semi_u = mkSemi(P.SKYLT, P.SKY);
}

// ------------------------------------------------------------------
// Buggy do Correio: carroceria em 7 inclinações + rodas com 4 fases
// ------------------------------------------------------------------

function buildBuggy() {
  const bodyRows = [
    '......kkkkkkkkkkkk......',
    '....kkwwwwwwwwwwwwkk....',
    '...kwccccccccccccccwk...',
    '...kcccccccccccccccck...',
    '..kkrrrrrrrrrrrrrrrrkk..',
    '..krk.kkkkkkkkkk..krk...',
    '.kkkkkssssssssssskkkkkk.',
    '.kBBBkkwwwwwwwwkkBBBBk..',
    'kBBBBBkwwrrrrwwkBBBBBBk.',
    'kBHBBBBkwrwwrwwkBBBBHBk.',
    'kBBRRBBBkwwwwwwkBBBRRBk.',
    'kBBRRBBBBkkkkkkBBBBRRBk.',
    'kDDBBBBBByyyyBBkBBBBDDk.',
    'kDDDDDDDDDDkkDDDDDDDDDDk',
    '.kllllllllkcckllllllllk.',
    '..kkkkkkkkkkkkkkkkkkkk..',
  ];
  const base = art(bodyRows, 2, 2, { B: C.GOLD, D: C.RUST, H: C.CREAM });

  // Posição exata das lanternas traseiras na arte original (para luz de freio alinhada)
  const bg2 = base.c.getContext('2d');
  const bdata = bg2.getImageData(0, 0, base.w, base.h).data;
  let lx0 = 99, lx1 = -1, rx0 = 99, rx1 = -1, lampTop = 99, lampBot = -1;
  for (let y = 0; y < base.h; y++) {
    for (let x = 0; x < base.w; x++) {
      const di = (y * base.w + x) * 4;
      if (bdata[di] === 216 && bdata[di + 1] === 60 && bdata[di + 2] === 34) {
        if (x < base.w / 2) { lx0 = Math.min(lx0, x); lx1 = Math.max(lx1, x); }
        else { rx0 = Math.min(rx0, x); rx1 = Math.max(rx1, x); }
        lampTop = Math.min(lampTop, y); lampBot = Math.max(lampBot, y);
      }
    }
  }
  SPR.buggyLamps = lx1 > 0 ? { lx: lx0, rx: rx0, w: lx1 - lx0 + 2, y: lampTop - 2, h: lampBot - lampTop + 6 } : { lx: 6, rx: 38, w: 8, y: 20, h: 8 };

  SPR.buggyBody = [];
  for (let lean = -3; lean <= 3; lean++) {
    const w = base.w + 10, h = base.h + 10;
    const item = mk(w, h, (r, g) => {
      const mid = base.w / 2;
      const topShift = Math.round(-lean * 1.3);
      for (let x = 0; x < base.w; x += 2) {
        const rel = (x - mid) / mid;
        const dy = Math.round(lean * 2.2 * rel);
        g.drawImage(base.c, x, 0, 2, 10, 5 + x + topShift, 4 + dy, 2, 10);
        g.drawImage(base.c, x, 10, 2, base.h - 10, 5 + x, 4 + dy, 2, base.h - 10);
      }
      if (lean <= -2) {
        r(1, 22 - lean, 5, 12, P.INK);
        r(2, 24 - lean, 2, 8, P.NIGHT);
      } else if (lean >= 2) {
        r(w - 6, 22 + lean, 5, 12, P.INK);
        r(w - 4, 24 + lean, 2, 8, P.NIGHT);
      }
    });
    item.tail = [[0.27, 0.62], [0.73, 0.62]];
    SPR.buggyBody.push(item);
  }
  SPR.buggy = SPR.buggyBody[3];

  SPR.wheel = [];
  for (let ph = 0; ph < 4; ph++) {
    SPR.wheel.push(mk(10, 18, (r) => {
      r(1, 0, 8, 18, P.INK);
      r(0, 2, 10, 14, P.INK);
      r(2, 1, 6, 16, P.NIGHT);
      for (let k = 0; k < 4; k++) {
        const yy = ((k * 4 + ph * 2) % 14) + 1;
        r(1, yy, 2, 2, P.INK);
        r(7, Math.min(15, yy + (k % 2)), 2, 2, P.INK);
        r(3, (yy + 1) % 15, 4, 1, P.BROWN);
      }
      const hx = ph % 2 === 0 ? 3 : 5;
      r(hx, 6, 2, 6, P.GOLD);
      r(hx - 1, 8 + (ph === 3 ? 1 : 0), 4, 2, P.CREAM);
    }));
  }

  SPR.envelope = mk(30, 20, (r) => {
    r(1, 1, 28, 18, P.INK);
    r(3, 3, 24, 14, P.WHITE);
    for (let i = 0; i < 10; i++) {
      r(3 + i, 3 + i, 2, 2, P.RED);
      r(25 - i, 3 + i, 2, 2, P.RED);
    }
    r(20, 4, 6, 5, P.GOLD);
    r(21, 5, 4, 1, P.RUST);
  });
}

// ------------------------------------------------------------------
// Cenário do sertão
// ------------------------------------------------------------------

function buildScenery() {
  SPR.mand1 = art([
    '....kk.....',
    '...kggk....',
    '...kgmk.kk.',
    'kk.kgmk.kgk',
    'kgkkgmk.kgk',
    'kgmkgmk.kmk',
    'kgmkgmk.kgk',
    'kgmkkkkkmgk',
    'kgmkgmmmgk.',
    'kgmkgmkkk..',
    '.kkkgmk....',
    '....kgmk...',
    '...kgmmgk..',
    '...kgmmgk..',
    '...kgmmgk..',
    '...kgmmgk..',
    '...kgmmgk..',
    '...kgmmgk..',
    '...kgmmgk..',
    '...kgmmgk..',
    '...kgmmgk..',
    '..kggmmgkk.',
    '..kkkkkkkk.',
  ], 2, 3, { g: P.OLIVE, m: P.MOSS, k: P.INK });

  SPR.mand2 = art([
    '.kk....kk....',
    'kgmk..kgmk.kk',
    'kgmk..kgmkkgk',
    'kgmk..kgmkgmk',
    'kgmk..kgmkgmk',
    'kgmkkkgmkgmmk',
    'kgmggggmgkgmk',
    '.kkkgmmgkkgmk',
    '...kgmmkgmkk.',
    '..kgmmggmgk..',
    '..kgmmggmgk..',
    '..kgmmggmgk..',
    '..kgmmggmgk..',
    '..kgmmggmgk..',
    '..kgmmggmgk..',
    '..kgmmggmgk..',
    '..kgmmggmgk..',
    '.kggmmggmgkk.',
    '.kkkkkkkkkkk.',
  ], 2, 3, { g: P.OLIVE, m: P.MOSS, k: P.INK });

  SPR.mand3 = art([
    '..kk...',
    '.kgmk..',
    '.kgmgk.',
    '.kmggk.',
    '.kgmgk.',
    '.kmggk.',
    '.kgmgk.',
    '.kmggk.',
    '.kgmgk.',
    '.kmggk.',
    '.kgmgk.',
    '.kmggk.',
    '.kgmgk.',
    '.kmggk.',
    '.kgmgk.',
    'kggmgkk',
    'kkkkkkk',
  ], 2, 3, { g: P.OLIVE, m: P.MOSS, k: P.INK });

  SPR.tree = art([
    '.......kk..kk..',
    '..kk..kckk.kck.',
    '.kckk.kbsk.kbk.',
    '.kbskkbsk..kbk.',
    '..kbsbck..kck..',
    '...kbcsk.kbk...',
    'kk..kbskkbsk...',
    'kckkkbsk.kbsk..',
    'kbsssbk..kkbsk.',
    '..kkbbk....kbk.',
    '....kbbk..kbbk.',
    '....kbsskkbsk..',
    '.....kkbbbsk...',
    '.......kbsk....',
    '......kkbbkk...',
  ], 2, 3, { k: P.INK, b: P.BROWN, s: P.SAND, c: P.CREAM });

  SPR.bush = art([
    '...kkkk..',
    '.kkmgmkmk',
    'kmgmgmggk',
    'kmmgggmmk',
    '.kkkkkkk.',
  ], 2, 3);

  SPR.rock = art([
    '....kkkk...',
    '..kksccskk.',
    '.ksscbbbbbk',
    'kssbbbbbbpk',
    'kbbbbpppbbbk',
    '.kkkkkkkkkk',
  ], 2, 3);

  // Baliza de beira de estrada (postezinho branco com tarja vermelha)
  SPR.guarda = art([
    'kkkkk',
    'kwwwk',
    'kRRRk',
    'kwwwk',
    'kwwwk',
    'ksssk',
    'kkkkk',
  ], 2, 2);

  SPR.pole = mk(8, 80, (r) => {
    r(2, 0, 4, 80, P.INK);
    r(3, 0, 2, 80, P.BROWN);
    r(0, 8, 8, 4, P.INK);
    r(0, 9, 8, 2, P.RUST);
    r(0, 5, 2, 3, P.WHITE);
    r(6, 5, 2, 3, P.WHITE);
    r(3, 24, 1, 28, P.SAND);
  });

  // Placa de cidade (placa branca com tarja vermelha e faixas de texto)
  SPR.sign = art([
    'kkkkkkkkkkkkkkkk',
    'kwwwwwwwwwwwwwwk',
    'kwRRRRRRRRRRRRwk',
    'kwkkkkkkkkkkkkwk',
    'kwkkwwwwkkwwkkwk',
    'kwkkwwwwkkkkkkwk',
    'kwwwwwwwwwwwwwwk',
    'kkkkkkkkkkkkkkkk',
    '.......kbk......',
    '.......kbk......',
    '.......kbk......',
    '.......kbk......',
  ], 2, 3);

  const chevR = [
    'kkkkkkkkkkkk',
    'kyyyyyyyyyyk',
    'kyyykkyyyyyk',
    'kyyyyykkyyyk',
    'kyyyyyyykkyk',
    'kyyyyykkyyyk',
    'kyyykkyyyyyk',
    'kyyyyyyyyyyk',
    'kkkkkkkkkkkk',
    '.....kbk....',
    '.....kbk....',
    '.....kbk....',
    '.....kbk....',
    '.....kbk....',
  ];
  SPR.chevR = art(chevR, 2, 2);
  SPR.chevL = mirrorX(SPR.chevR);

  SPR.km = art([
    'kkkkk',
    'kRRRk',
    'kwwwk',
    'kwkwk',
    'kwwwk',
    'kwwwk',
    'kwwwk',
    'kkkkk',
  ], 2, 3);

  // Casas do sertão (3 modelos)
  SPR.house1 = art([
    '........kkkkkkkk........',
    '......kkrrrrrrrrkk......',
    '....kkrrRRRRRRRRrrkk....',
    '..kkrrRRrrrrrrrrRRrrkk..',
    'kkkkrrrrrrrrrrrrrrrrkkkk',
    'kbbbbbbbbbbbbbbbbbbbbbbk',
    'kwwwwwwwwwwwwwwwwwwwwwwk',
    'kwwkkkkwwwkkkkkwwwkkkkkk',
    'kwwkuutwkwwknwkwwknnnwkk',
    'kwwkuutwkwwknwkwwknnnwkk',
    'kwwkkkkwwwwkkkkwwknnnwkk',
    'kwwwwwwwwwwwwwwwwknnnwkk',
    'kcccccccccccccccckkkkkkk',
    'kbbbbbbbbbbbbbbbbbbbbbbk',
    'kkkkkkkkkkkkkkkkkkkkkkkk',
  ], 2, 3);

  SPR.house2 = art([
    '..kkkkkkkkkkkkkkkkkk..',
    '.krrrrrrrrrrrrrrrrrrk.',
    'krorororororororororok',
    'kkkkkkkkkkkkkkkkkkkkkk',
    'kttttttttttttttttttttk',
    'ktkkkkkttkkkkttkkkkktk',
    'ktknnnkttkbbktknnnkttk',
    'ktknnnkttkbbktknnnkttk',
    'ktkkkkkttkbbktkkkkkttk',
    'kttttttttkbbkttttttttk',
    'kttttttttkkkkttttttttk',
    'kssssssssssssssssssssk',
    'kkkkkkkkkkkkkkkkkkkkkk',
  ], 2, 3, { t: P.TEAL, s: P.SAND });

  SPR.house3 = art([
    '.kkkkkkkkkkkkkkkkkkkkkk.',
    'kbbbbbbbbbbbbbbbbbbbbbbk',
    'krRRRRRRRRRRRRRRRRRRRRrk',
    'kkkkkkkkkkkkkkkkkkkkkkkk',
    'kbk.kssssssssssssk.kbk..',
    'kbk.kkkkksssskkksk.kbk..',
    'kbk.kbnkssssbkkksk.kbk..',
    'kbk.kbnkssssbkkksk.kbk..',
    'kbk.kbnkssssbkkksk.kbk..',
    'kkkkkkkkkkkkkkkkkkkkkkkk',
  ], 2, 3);

  // Igrejinha do sertão — fachada com duas torres sineiras, trim azul e cruzes
  SPR.church = buildChurch();

  SPR.correio = mk(64, 58, (r, g) => {
    r(2, 12, 60, 44, P.INK);
    r(4, 14, 56, 40, P.CREAM);
    r(4, 14, 56, 5, P.RUST);
    r(2, 6, 60, 10, P.INK);
    r(4, 8, 56, 6, P.WHITE);
    microText(g, 'CORREIO', 18, 9, P.RED, 1);
    r(4, 22, 56, 3, P.GOLD);
    r(26, 30, 12, 24, P.INK);
    r(28, 32, 8, 22, P.BROWN);
    r(34, 42, 1, 2, P.GOLD);
    r(8, 30, 12, 10, P.INK);
    r(10, 32, 8, 6, P.SKY);
    r(44, 30, 12, 10, P.INK);
    r(46, 32, 8, 6, P.SKY);
    r(54, 0, 2, 14, P.INK);
    r(56, 0, 8, 6, P.RED);
    r(56, 6, 6, 2, P.GOLD);
    r(14, 42, 8, 14, P.INK);
    r(15, 42, 6, 9, P.RED);
    r(17, 51, 2, 5, P.INK);
  });

  const cloudShapes = [
    ['......kkkkk.......', '....kkwwwwwkk.....', '..kkwwwwwwwwwkkk..', '.kwwwwwwwwwwwwwwkk', 'kccccccccccccccckk', '.kkkkkkkkkkkkkkk..'],
    ['...kkkk....', '.kkwwwwkk..', 'kwwwwwwwwkk', 'kcccccccckk', '.kkkkkkkkk.'],
  ];
  const cpals = [
    { w: P.WHITE, c: P.CREAM, k: P.SKYLT },
    { w: P.ORANGE, c: P.RUST, k: P.PLUM },
    { w: P.SKY, c: P.TEAL, k: P.NIGHT },
    { w: P.GOLD, c: P.SAND, k: P.BROWN },
  ];
  SPR.clouds = cloudShapes.map((rows) => cpals.map((pal) => art(rows, 2, 3, pal)));
}

function buildChurch() {
  const W = 54, H = 88;
  return mk(W, H, (r) => {
    // lado esquerdo e direito simétricos desenhados por retângulos
    // base e escadaria
    r(0, H - 6, W, 6, P.INK);
    r(2, H - 8, W - 4, 3, P.BROWN);
    // corpo central (nave)
    r(13, 32, 28, H - 38, P.INK);
    r(15, 34, 24, H - 40, P.WHITE);
    r(15, 34, 3, H - 40, P.CREAM);
    // frontão triangular da nave (degraus em pixel)
    for (let i = 0; i < 9; i++) {
      const w = 34 - i * 4;
      r(27 - Math.floor(w / 2), 26 + i, w, 1, P.INK);
      r(27 - Math.floor(w / 2) + 1, 27 + i, Math.max(1, w - 2), 1, P.WHITE);
    }
    // cruz no frontão
    r(26, 14, 3, 12, P.INK);
    r(22, 18, 11, 3, P.INK);
    r(27, 15, 1, 10, P.GOLD);
    r(23, 19, 9, 1, P.GOLD);
    // telhado lateral da nave (ladeado por trás das torres)
    r(11, 34, 32, 3, P.RUST);
    // duas torres sineiras
    for (const tx of [2, 36]) {
      r(tx, 18, 16, H - 24, P.INK);
      r(tx + 2, 20, 12, H - 26, P.WHITE);
      r(tx + 2, 20, 3, H - 26, P.CREAM);
      // telhado piramidal de telha
      r(tx - 1, 16, 18, 4, P.INK);
      r(tx + 1, 12, 14, 5, P.RUST);
      r(tx + 4, 8, 8, 5, P.RUST);
      r(tx + 7, 4, 2, 5, P.RUST);
      r(tx + 5, 5, 3, 3, P.RED);
      // cruzinha na ponta
      r(tx + 7, 0, 2, 5, P.INK);
      r(tx + 5, 1, 6, 2, P.INK);
      // sineira com arco e sino de ouro
      r(tx + 4, 24, 8, 11, P.SKY);
      r(tx + 5, 25, 6, 10, P.INK);
      r(tx + 6, 29, 4, 4, P.GOLD);
      r(tx + 7, 28, 2, 2, P.CREAM);
      // janelinha inferior
      r(tx + 5, 48, 6, 8, P.SKY);
      r(tx + 6, 49, 4, 7, P.NIGHT);
      // faixa azul no topo e base
      r(tx + 2, 38, 12, 2, P.SKY);
      r(tx + 2, H - 13, 12, 2, P.SKY);
    }
    // porta arqueada principal
    r(22, 48, 10, 3, P.SKY);
    r(20, 51, 14, 27, P.INK);
    r(22, 50, 10, 28, P.INK);
    r(23, 53, 8, 25, P.NIGHT);
    r(26, 56, 2, 20, P.BROWN);
    // vitral acima da porta
    r(24, 40, 6, 6, P.SKY);
    r(25, 41, 4, 4, P.GOLD);
  });
}

export function buildSprites() {
  buildTraffic();
  buildBuggy();
  buildScenery();
}

export function drawSprite(ctx, s, cx, baseY, destW) {
  const destH = destW * (s.h / s.w);
  if (destW < 0.8 || destH < 0.8) return;
  ctx.drawImage(s.c, Math.round(cx - destW / 2), Math.round(baseY - destH), Math.max(1, Math.round(destW)), Math.max(1, Math.round(destH)));
}
