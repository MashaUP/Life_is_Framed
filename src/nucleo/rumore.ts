// Numeri casuali ripetibili e rumore morbido: danno al tratto l'incertezza della mano, sempre uguale a parità di seme.

export function casuale(seme: number): () => number {
  let a = (seme * 2654435761) >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function valore(seme: number, i: number): number {
  let h = (Math.imul(i, 374761393) ^ Math.imul(seme | 0, 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Rumore continuo in una dimensione, tra -1 e 1. */
export function rumore1(seme: number, x: number): number {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return (valore(seme, i) * (1 - u) + valore(seme, i + 1) * u) * 2 - 1;
}

/** Come rumore1, ma si richiude su sé stesso dopo «periodo» passi: serve per i contorni chiusi. */
export function rumoreChiuso(seme: number, x: number, periodo: number): number {
  const p = Math.max(1, Math.round(periodo));
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  const a = ((i % p) + p) % p, b = (a + 1) % p;
  return (valore(seme, a) * (1 - u) + valore(seme, b) * u) * 2 - 1;
}

/** Rumore in due dimensioni, tra 0 e 1. */
export function rumore2(seme: number, x: number, y: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const h = (a: number, b: number): number => valore(seme + Math.imul(b, 7919), a);
  return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v;
}

/** Somma di ottave di rumore2: nuvole, fibre della carta, macchie. */
export function nuvole(seme: number, x: number, y: number, ottave = 4): number {
  let s = 0, a = 0.5, n = 0, f = 1;
  for (let o = 0; o < ottave; o++) { s += a * rumore2(seme + o * 131, x * f, y * f); n += a; a *= 0.5; f *= 2; }
  return s / n;
}

/** Rumore che si ripete ogni «px» × «py» passi: tessere senza giunture e senza simmetrie. */
export function rumoreTorico(seme: number, x: number, y: number, px: number, py: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const h = (a: number, b: number): number => valore(seme + Math.imul(((b % py) + py) % py, 7919), ((a % px) + px) % px);
  return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v;
}

/** Ottave di rumore torico. «passi» è quante volte il rumore cambia lungo la tessera. */
export function nuvoleToriche(seme: number, u: number, v: number, passiX: number, passiY: number, ottave = 4): number {
  let s = 0, a = 0.5, n = 0, k = 1;
  for (let o = 0; o < ottave; o++) { s += a * rumoreTorico(seme + o * 131, u * passiX * k, v * passiY * k, passiX * k, passiY * k); n += a; a *= 0.5; k *= 2; }
  return s / n;
}
