// Utilidades pequenas: RNG determinístico, matemática e cor.

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;

const rgbCache = new Map();

/** Aceita '#rrggbb' ou 'rgb(r,g,b)'. */
export function parseColor(c) {
  let v = rgbCache.get(c);
  if (v) return v;
  if (rgbCache.size > 900) rgbCache.clear();
  if (c.charCodeAt(0) === 35) {
    const n = parseInt(c.slice(1), 16);
    v = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  } else {
    const m = c.match(/-?\d+/g) || [0, 0, 0];
    v = [+m[0], +m[1], +m[2]];
  }
  rgbCache.set(c, v);
  return v;
}

export const hexToRgb = parseColor;

const mixCache = new Map();

/** Mistura duas cores hex. Resultado guardado em cache (poucas combinações). */
export function mix(a, b, t) {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const key = a + b + (t * 32 | 0);
  let out = mixCache.get(key);
  if (out) return out;
  if (mixCache.size > 600) mixCache.clear();
  const A = parseColor(a), B = parseColor(b);
  const r = Math.round(lerp(A[0], B[0], t));
  const g = Math.round(lerp(A[1], B[1], t));
  const bl = Math.round(lerp(A[2], B[2], t));
  out = 'rgb(' + r + ',' + g + ',' + bl + ')';
  mixCache.set(key, out);
  return out;
}

export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(clamp(((n >> 16) & 255) * amt, 0, 255));
  const g = Math.round(clamp(((n >> 8) & 255) * amt, 0, 255));
  const b = Math.round(clamp((n & 255) * amt, 0, 255));
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}

export function fmtTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
