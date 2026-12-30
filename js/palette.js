// Paleta mestra de 16 cores — NENHUM pixel final sai fora dela (garantido por js/crt.js).
// Índices 0..15. Inspirada nos chips de vídeo NTSC de 1982, afinada para o sertão.

export const PAL = [
  '#101018', // 0  INK    preto-tinta (contorno, noite funda)
  '#24223c', // 1  NIGHT  azul-noite (asfalto sombra, céu noturno)
  '#4d3050', // 2  PLUM   roxo-crepúsculo (sombra de serra, asfalto claro)
  '#5e3a20', // 3  BROWN  barro escuro, madeira, sombra de cacto
  '#983f20', // 4  RUST   telha, terra vermelha, ferrugem
  '#d83c22', // 5  RED    vermelho-sinal (lanterna, faixa, botão)
  '#f07828', // 6  ORANGE laranja de poente
  '#f8b838', // 7  GOLD   amarelo-ouro (sol, placa de curva)
  '#e2a858', // 8  SAND   areia, poeira, palha
  '#f8e0a8', // 9  CREAM  creme (tinta do buggy, parede caiada, faixa)
  '#fff8e8', // 10 WHITE  branco quente (brilho, igreja)
  '#3c5424', // 11 MOSS   verde caatinga escuro
  '#7e8c34', // 12 OLIVE  verde mandacaru claro, capim seco
  '#287878', // 13 TEAL   verde-azulado (caminhão, casa pintada)
  '#4898c8', // 14 SKY    azul de dia, vidro
  '#9cd6ec', // 15 SKYLT  azul-claro, cromado frio, chuva
];

// Atalhos nomeados (hex) para textos, barras e sprites (minúsculas e MAIÚSCULAS).
export const P = {
  ink: PAL[0], night: PAL[1], plum: PAL[2], brown: PAL[3],
  rust: PAL[4], red: PAL[5], orange: PAL[6], gold: PAL[7],
  sand: PAL[8], cream: PAL[9], white: PAL[10], moss: PAL[11],
  olive: PAL[12], teal: PAL[13], sky: PAL[14], skyt: PAL[15],
  INK: PAL[0], NIGHT: PAL[1], PLUM: PAL[2], BROWN: PAL[3],
  RUST: PAL[4], RED: PAL[5], ORANGE: PAL[6], GOLD: PAL[7],
  SAND: PAL[8], CREAM: PAL[9], WHITE: PAL[10], MOSS: PAL[11],
  OLIVE: PAL[12], TEAL: PAL[13], SKY: PAL[14], SKYLT: PAL[15], SKYT: PAL[15],
};

export const C = {
  INK: 0, NIGHT: 1, PLUM: 2, BROWN: 3, RUST: 4, RED: 5, ORANGE: 6, GOLD: 7,
  SAND: 8, CREAM: 9, WHITE: 10, MOSS: 11, OLIVE: 12, TEAL: 13, SKY: 14, SKYLT: 15,
};

// Mapa de caracteres para pixel-art em strings (cada letra = 1 cor mestra).
export const CHAR_MAP = {
  k: C.INK, n: C.NIGHT, p: C.PLUM, b: C.BROWN, r: C.RUST, R: C.RED, o: C.ORANGE,
  y: C.GOLD, s: C.SAND, c: C.CREAM, w: C.WHITE, m: C.MOSS, g: C.OLIVE, t: C.TEAL,
  u: C.SKY, l: C.SKYLT,
};

// Seis climas/horas por etapa. Cores de bands em hex (podem ser misturadas e
// depois viram dither de 16 cores no pós-processamento).
export const LOOKS = [
  { // 0 — MANHÃ: nascente rosada e ouro sobre faixas azuis
    id: 0,
    bands: [PAL[14], PAL[14], PAL[15], PAL[15], PAL[9], PAL[7]],
    serra: [PAL[2], PAL[3], PAL[11], PAL[6]],
    ground: [PAL[12], PAL[12]], groundAlt: [PAL[11], PAL[12]],
    roadL: PAL[2], roadD: PAL[1],
    rumbleL: PAL[10], rumbleD: PAL[5],
    lane: PAL[7], shoulder: PAL[3],
    orb: { x: 122, y: 54, r: 8, col: PAL[10], col2: PAL[7] },
    stars: false, rain: 0, dust: 0, dark: 0, fogAmt: 0.24, fogCol: PAL[9],
  },
  { // 1 — SOL FORTE: azul chapado de meio-dia, pouca sombra
    id: 1,
    bands: [PAL[13], PAL[14], PAL[14], PAL[15], PAL[15], PAL[15]],
    serra: [PAL[13], PAL[12], PAL[11], PAL[8]],
    ground: [PAL[12], PAL[8]], groundAlt: [PAL[12], PAL[12]],
    roadL: PAL[2], roadD: PAL[2],
    rumbleL: PAL[10], rumbleD: PAL[5],
    lane: PAL[9], shoulder: PAL[8],
    orb: { x: 122, y: 52, r: 8, col: PAL[10], col2: PAL[9] },
    stars: false, rain: 0, dust: 0, dark: 0, fogAmt: 0.16, fogCol: PAL[15],
  },
  { // 2 — POEIRA: mundo amarelo-barrento, sol apagado
    id: 2,
    bands: [PAL[4], PAL[3], PAL[4], PAL[8], PAL[8], PAL[7]],
    serra: [PAL[7], PAL[8], PAL[3], PAL[9]],
    ground: [PAL[8], PAL[7]], groundAlt: [PAL[8], PAL[8]],
    roadL: PAL[3], roadD: PAL[4],
    rumbleL: PAL[10], rumbleD: PAL[4],
    lane: PAL[10], shoulder: PAL[4],
    orb: null,
    stars: false, rain: 0, dust: 1, dark: 0, fogAmt: 0.78, fogCol: PAL[8],
  },
  { // 3 — PÔR DO SOL: faixas de roxo, fogo e ouro, sol listrado
    id: 3,
    bands: [PAL[1], PAL[2], PAL[4], PAL[5], PAL[6], PAL[7]],
    serra: [PAL[4], PAL[2], PAL[0], PAL[6]],
    ground: [PAL[3], PAL[4]], groundAlt: [PAL[3], PAL[3]],
    roadL: PAL[1], roadD: PAL[0],
    rumbleL: PAL[7], rumbleD: PAL[4],
    lane: PAL[7], shoulder: PAL[3],
    orb: { x: 84, y: 58, r: 13, col: PAL[7], col2: PAL[6] },
    stars: false, rain: 0, dust: 0, dark: 0, fogAmt: 0.22, fogCol: PAL[6],
  },
  { // 4 — NOITE: só faróis, estrelas e lua
    id: 4,
    bands: [PAL[0], PAL[0], PAL[0], PAL[1], PAL[1], PAL[2]],
    serra: [PAL[1], PAL[1], PAL[0], PAL[2]],
    ground: [PAL[0], PAL[1]], groundAlt: [PAL[0], PAL[0]],
    roadL: PAL[1], roadD: PAL[0],
    rumbleL: PAL[9], rumbleD: PAL[3],
    lane: PAL[9], shoulder: PAL[0],
    orb: { x: 118, y: 54, r: 7, col: PAL[10], col2: PAL[9] },
    stars: true, rain: 0, dust: 0, dark: 1, fogAmt: 0.55, fogCol: PAL[0],
  },
  { // 5 — CHUVA: céu de chumbo verdoso, estrada molhada
    id: 5,
    bands: [PAL[1], PAL[13], PAL[13], PAL[13], PAL[14], PAL[14]],
    serra: [PAL[13], PAL[1], PAL[11], PAL[14]],
    ground: [PAL[11], PAL[11]], groundAlt: [PAL[11], PAL[11]],
    roadL: PAL[1], roadD: PAL[0],
    rumbleL: PAL[15], rumbleD: PAL[13],
    lane: PAL[15], shoulder: PAL[1],
    orb: null,
    stars: false, rain: 1, dust: 0, dark: 0.55, fogAmt: 0.5, fogCol: PAL[14],
  },
];

export const N_LOOKS = LOOKS.length;

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbStr(c) {
  return 'rgb(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ')';
}
function mixArr(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/** Mistura duas fases de luz. O pós-processador converte o resultado em dither de 16 cores. */
export function mixLook(a, b, t) {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const m = (x, y) => rgbStr(mixArr(hexToRgb(x), hexToRgb(y), t));
  const bands = [];
  for (let i = 0; i < a.bands.length; i++) bands.push(m(a.bands[i], b.bands[i]));
  const serra = [];
  for (let i = 0; i < a.serra.length; i++) serra.push(m(a.serra[i], b.serra[i]));
  return {
    id: t < 0.5 ? a.id : b.id,
    bands,
    serra,
    ground: [m(a.ground[0], b.ground[0]), m(a.ground[1], b.ground[1])],
    groundAlt: [m(a.groundAlt[0], b.groundAlt[0]), m(a.groundAlt[1], b.groundAlt[1])],
    roadL: m(a.roadL, b.roadL), roadD: m(a.roadD, b.roadD),
    rumbleL: m(a.rumbleL, b.rumbleL), rumbleD: m(a.rumbleD, b.rumbleD),
    lane: m(a.lane, b.lane), shoulder: m(a.shoulder, b.shoulder),
    orb: (() => {
      // sol/lua se põem e nascem suavemente no horizonte (nunca trocam no meio do céu)
      const mk = (o, dy) => ({ x: o.x, y: o.y + dy, r: o.r, col: o.col, col2: o.col2 });
      if (t < 0.5) return a.orb ? mk(a.orb, (t * 2) * 34) : null;
      return b.orb ? mk(b.orb, (1 - (t - 0.5) * 2) * 34) : null;
    })(),
    stars: false,
    starAlpha: a.stars && b.stars ? 1 : a.stars ? Math.max(0, 1 - t * 2) : b.stars ? Math.max(0, (t - 0.5) * 2) : 0,
    cloudFade: 1 - Math.sin(t * Math.PI) * 0.9,
    rain: a.rain + (b.rain - a.rain) * t,
    dust: a.dust + (b.dust - a.dust) * t,
    dark: a.dark + (b.dark - a.dark) * t,
    fogAmt: a.fogAmt + (b.fogAmt - a.fogAmt) * t,
    fogCol: m(a.fogCol, b.fogCol),
  };
}
