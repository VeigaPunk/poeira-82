// Geometria da estrada, cenário do sertão, trânsito em faixas sempre passáveis
// e dificuldade progressiva por etapa.

export const SEG = 200;      // profundidade de um segmento
export const ROAD_W = 850;   // meia-largura da pista em unidades de mundo
export const CAM_H = 1050;   // altura da câmera
export const FOCAL = 80;     // distância focal em pixels
export const VP_Y = 78;      // linha do horizonte (em 192 linhas de canvas)
export const DRAW_DIST = 115;
export const RUMBLE = 4;

// Três faixas: esquerda, centro, direita. Sempre cabe pelo menos uma aberta.
export const LANES = [-0.72, 0, 0.72];

const CIDADES = [
  'VARGEM ALTA', 'POÇO FUNDO', 'SERRA NOVA', 'BARRO BRANCO', 'RIACHO DOCE',
  'MONTE ALEGRE', 'VILA SECA', 'CABO DO CÉU', 'SANTA POEIRA', 'FIM DO MUNDO',
];
const CURTO = ['VARGEM', 'POÇO', 'SERRA', 'BARRO', 'RIACHO', 'MONTE', 'VILA', 'CABO', 'SANTA', 'FIM'];

export function stageName(level) {
  const volta = Math.floor(level / CIDADES.length);
  const base = CIDADES[level % CIDADES.length];
  return volta === 0 ? base : base + ' ' + (volta + 1);
}

export function stageShort(level) {
  const volta = Math.floor(level / CIDADES.length);
  return volta === 0 ? CURTO[level % CURTO.length] : CURTO[level % CURTO.length] + (volta + 1);
}

// Dificuldade crescente e legível: começa bem tranquila, aperta a cada etapa.
export function stageHard(level) {
  return Math.min(1.32, 0.76 + level * 0.055);
}
export function stageSpacing(level) {
  return Math.max(6400, 10600 - level * 360);
}
export function stagePairChance(level) {
  return Math.min(0.78, 0.16 + level * 0.068);
}
export function stageTrafficScale(level) {
  return 1 + Math.min(0.36, level * 0.033);
}
export function stageDeadline(level) {
  return Math.max(50, Math.round(72 - level * 1.9));
}

// Seis tipos de veículo: sprites, largura no mundo, hitbox (meia-largura em playerX), velocidade
const FROTA = [
  { pool: ['carA_r', 'carA_t', 'carA_c'], w: 420, v0: 3800, v1: 6000 },
  { pool: ['carB_b', 'carB_o', 'carB_c'], w: 440, v0: 3600, v1: 5600 },
  { pool: ['pickup_r', 'pickup_t'],       w: 450, v0: 3400, v1: 5200 },
  { pool: ['truck_t', 'truck_r'],         w: 520, v0: 2800, v1: 4200 },
  { pool: ['bus_o', 'bus_t'],             w: 520, v0: 3000, v1: 4400 },
  { pool: ['semi_c', 'semi_u'],           w: 560, v0: 2600, v1: 3800 },
];

function piece(segs, n, curve, targetY) {
  const y0 = segs.length ? segs[segs.length - 1].y : 0;
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 1;
    const e = t < 0.25 ? t * 4 : t > 0.75 ? (1 - t) * 4 : 1;
    const sm = t * t * (3 - 2 * t);
    segs.push({ curve: curve * e, y: y0 + (targetY - y0) * sm, sprites: null, gate: false, finish: false });
  }
}

export function buildStage(level, rng) {
  const segs = [];
  const target = 2450;
  const hard = stageHard(level);

  piece(segs, 80, 0, 0); // largada reta

  let firstCurves = 0;
  while (segs.length < target) {
    const r = rng();
    const y = segs[segs.length - 1].y;
    if (r < 0.30) {
      piece(segs, 40 + (rng() * 70 | 0), 0, y);
    } else if (r < 0.74) {
      const n = 70 + (rng() * 80 | 0);
      const dir = rng() < 0.5 ? -1 : 1;
      let mag = (0.65 + rng() * 1.25) * hard;
      // primeiras curvas da etapa 1 bem suaves
      if (level === 0 && firstCurves < 2) mag = Math.min(mag, 0.62);
      firstCurves++;
      piece(segs, n, dir * mag, y);
    } else {
      const n = 60 + (rng() * 70 | 0);
      const dir = rng() < 0.5 ? -1 : 1;
      piece(segs, n, dir * (0.42 + rng() * 0.78) * hard, y + (rng() * 1100 - 550));
    }
  }
  piece(segs, 90, 0, segs[segs.length - 1].y); // reta da cidade

  const N = segs.length;
  const townStart = N - 300;
  const finishIdx = N - 16;

  // ---- cenário da caatinga ----
  let patch = 0.5;
  let poleSide = -1;
  for (let i = 12; i < N - 8; i += 6) {
    const seg = segs[i];
    const sIdx = Math.floor(i / 6);
    patch += (rng() - 0.5) * 0.22;
    patch = Math.max(0, Math.min(1, patch));
    const side = rng() < 0.5 ? -1 : 1;
    const list = seg.sprites || (seg.sprites = []);

    // balizas de beira de estrada (dão sensação de velocidade, não colidem)
    if (sIdx % 2 === 0) {
      const gs = sIdx % 4 === 0 ? -1 : 1;
      list.push({ s: 'guarda', off: gs * 1.2, hit: 0, solid: false });
    }

    // postes formam linha contínua de um lado da estrada
    if (i % 16 === 0) {
      if ((i / 16 | 0) % 22 === 0) poleSide = -poleSide;
      list.push({ s: 'pole', off: poleSide * 1.45, hit: 0.14, solid: true });
    }

    // chevron nas curvas fortes (lado de fora)
    if (Math.abs(seg.curve) > 1.35 && i % 10 === 0) {
      const right = seg.curve > 0;
      list.push({ s: right ? 'chevR' : 'chevL', off: (right ? -1 : 1) * 1.28, hit: 0.16, solid: false });
      continue;
    }

    if (i % 50 === 0) list.push({ s: 'km', off: 1.24, hit: 0.1, solid: false });

    // mandacarus em moitas de caatinga
    if (patch > 0.45 && rng() < patch * 0.5) {
      const kinds = ['mand1', 'mand2', 'mand3', 'mand1'];
      const off = side * (1.6 + rng() * 2.2);
      list.push({ s: kinds[(rng() * 4) | 0], off, hit: 0.24, solid: true });
      if (rng() < 0.3) list.push({ s: 'bush', off: off + side * 0.35, hit: 0, solid: false });
    } else if (rng() < 0.14) {
      const kind = rng() < 0.45 ? 'tree' : rng() < 0.6 ? 'rock' : 'bush';
      list.push({ s: kind, off: side * (1.75 + rng() * 2.0), hit: kind === 'bush' ? 0 : 0.22, solid: kind !== 'bush' });
    }

    // placas ocasionais em retas
    if (i % 180 === 0 && Math.abs(seg.curve) < 0.4) {
      list.push({ s: 'sign', off: side * 1.45, hit: 0.14, solid: true });
    }

    // povoados pelo caminho: 2-4 casas e às vezes uma igrejinha
    if (i < townStart - 60 && i % 420 === 120) {
      const hside = rng() < 0.5 ? -1 : 1;
      const nH = 2 + ((rng() * 3) | 0);
      for (let h = 0; h < nH; h++) {
        const hk = 'house' + (1 + ((rng() * 3) | 0));
        const s2 = segs[Math.min(N - 30, i + h * 14)];
        (s2.sprites || (s2.sprites = [])).push({ s: hk, off: hside * (2.1 + rng() * 0.8), hit: 0.45, solid: true });
      }
      if (rng() < 0.55) {
        const sc = segs[Math.min(N - 30, i + nH * 14 + 10)];
        (sc.sprites || (sc.sprites = [])).push({ s: 'church', off: hside * 2.7, hit: 0.5, solid: true });
      }
    }
  }

  // ---- cidade de chegada ----
  const houses = ['house1', 'house2', 'house3'];
  for (let i = townStart; i < finishIdx - 14; i += 16) {
    const l = segs[i].sprites || (segs[i].sprites = []);
    const side = (i / 16 | 0) % 2 === 0 ? 1 : -1;
    const hk = houses[(rng() * 3) | 0];
    l.push({ s: hk, off: side * (2.0 + rng() * 0.5), hit: 0.45, solid: true });
    if (rng() < 0.35) {
      l.push({ s: rng() < 0.5 ? 'mand3' : 'pole', off: -side * 1.5, hit: 0.12, solid: true });
    }
  }
  segs[finishIdx - 170].sprites = segs[finishIdx - 170].sprites || [];
  segs[finishIdx - 170].sprites.push({ s: 'church', off: -2.6, hit: 0.5, solid: true });
  segs[finishIdx - 56].sprites = segs[finishIdx - 56].sprites || [];
  segs[finishIdx - 56].sprites.push({ s: 'correio', off: 2.15, hit: 0.55, solid: true });
  segs[finishIdx].gate = true;
  for (let i = finishIdx - 6; i < finishIdx; i++) segs[i].finish = true;

  // ---- trânsito em grupos por faixa: NUNCA fecha as 3 faixas ----
  const vehicles = [];
  const spacing = stageSpacing(level);
  const pairChance = stagePairChance(level);
  const vScale = stageTrafficScale(level);
  const startZ = level === 0 ? 15000 : 12000;
  const endZ = (finishIdx - 90) * SEG;

  let z = startZ;
  while (z < endZ) {
    const duas = rng() < pairChance;
    // padrões de faixa: 1 carro em qualquer faixa; 2 carros nunca ocupam as 3
    let lanesUsadas;
    if (!duas) {
      lanesUsadas = [rng() < 0.4 ? 0 : rng() < 0.5 ? 1 : 2];
    } else {
      const pick = rng();
      lanesUsadas = pick < 0.34 ? [0, 1] : pick < 0.67 ? [1, 2] : [0, 2];
    }
    // sorteia tipos uma vez e usa velocidade harmônica dentro do grupo
    const tipos = [];
    for (let k = 0; k < lanesUsadas.length; k++) {
      const roll = rng();
      let ti;
      if (level < 2) {
        if (roll < 0.34) ti = 0; else if (roll < 0.62) ti = 1; else if (roll < 0.84) ti = 2;
        else if (roll < 0.93) ti = 3; else if (roll < 0.97) ti = 4; else ti = 5;
      } else {
        if (roll < 0.20) ti = 0; else if (roll < 0.38) ti = 1; else if (roll < 0.54) ti = 2;
        else if (roll < 0.70) ti = 3; else if (roll < 0.84) ti = 4; else ti = 5;
      }
      tipos.push(ti);
    }
    const velMin = Math.min(...tipos.map((ti) => FROTA[ti].v0)) * vScale;
    const velAlvo = velMin + (80 + rng() * 420);

    for (let k = 0; k < lanesUsadas.length; k++) {
      const ti = tipos[k];
      const t = FROTA[ti];
      const laneIdx = lanesUsadas[k];
      // defasagem entre os dois carros do grupo (trânsito escalonado, nunca parede reta)
      const stagger = lanesUsadas.length > 1 ? (k === 0 ? -(400 + rng() * 450) : (400 + rng() * 450)) : 0;
      const laneOff = LANES[laneIdx];
      // faixas sorteadas; pequena oscilação lateral que não fecha as folgas
      vehicles.push({
        z: z + stagger,
        lane: laneIdx,
        off: laneOff,
        baseOff: laneOff,
        x: laneOff,
        wob: 0.035,
        phase: rng() * 6.28,
        speed: Math.max(t.v0 * 0.95, Math.min(t.v1 * 1.08, velAlvo + (rng() - 0.5) * 220)),
        type: ti,
        s: t.pool[(rng() * t.pool.length) | 0],
        w: t.w,
        hit: t.w / (2 * ROAD_W) * 0.86,
        passed: false,
        crashed: false,
        nearMin: 99,
      });
    }
    // espaçamento cresce levemente depois de pares para dar respiro
    z += spacing + (lanesUsadas.length > 1 ? 650 : 0) + rng() * 700;
  }

  return {
    segs,
    vehicles,
    length: segs.length * SEG,
    name: stageName(level),
    short: stageShort(level),
    deadline: stageDeadline(level),
    townStart: townStart * SEG,
    spacing,
    pairChance,
  };
}

export function heightAt(segs, z) {
  const i = Math.max(0, Math.min(segs.length - 2, Math.floor(z / SEG)));
  const t = (z - i * SEG) / SEG;
  return segs[i].y + (segs[i + 1].y - segs[i].y) * Math.max(0, Math.min(1, t));
}
