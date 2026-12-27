// Geometria di base: riquadri, linee spezzate, distanze. Funzioni pure, provate in tests/unita.
import { applica, type Matrice } from './matrice.ts';
import type { Punto, Rett } from './tipi.ts';

export const limita = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const tra = (a: number, b: number, t: number): number => a + (b - a) * t;
export const distanza = (a: Punto, b: Punto): number => Math.hypot(a.x - b.x, a.y - b.y);
export const arrotonda = (v: number, cifre = 2): number => { const k = 10 ** cifre; return Math.round(v * k) / k; };

/** Gradi riportati tra -180 e 180. */
export function angolo(g: number): number {
  const a = ((((g + 180) % 360) + 360) % 360) - 180;
  return a === -180 ? 180 : a;
}

export function riquadroDi(punti: readonly Punto[]): Rett {
  if (!punti.length) return { x: 0, y: 0, w: 0, h: 0 };
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of punti) {
    if (p.x < x0) x0 = p.x;
    if (p.y < y0) y0 = p.y;
    if (p.x > x1) x1 = p.x;
    if (p.y > y1) y1 = p.y;
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export const angoliDi = (r: Rett): Punto[] => [{ x: r.x, y: r.y }, { x: r.x + r.w, y: r.y }, { x: r.x + r.w, y: r.y + r.h }, { x: r.x, y: r.y + r.h }];
export const trasformato = (r: Rett, m: Matrice): Rett => riquadroDi(angoliDi(r).map((p) => applica(m, p)));

export function unisci(rs: readonly Rett[]): Rett {
  return riquadroDi(rs.flatMap((r) => [{ x: r.x, y: r.y }, { x: r.x + r.w, y: r.y + r.h }]));
}

export const siToccano = (a: Rett, b: Rett, aria = 0): boolean => a.x < b.x + b.w + aria && b.x < a.x + a.w + aria && a.y < b.y + b.h + aria && b.y < a.y + a.h + aria;
export const contiene = (r: Rett, p: Punto): boolean => p.x >= r.x && p.y >= r.y && p.x <= r.x + r.w && p.y <= r.y + r.h;

/** Area comune a due riquadri. */
export function comune(a: Rett, b: Rett): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

export function lunghezza(p: readonly Punto[], chiusa = false): number {
  let l = 0;
  for (let i = 1; i < p.length; i++) l += distanza(p[i - 1]!, p[i]!);
  if (chiusa && p.length > 1) l += distanza(p[p.length - 1]!, p[0]!);
  return l;
}

/** Punti equidistanti lungo la linea. */
export function ricampiona(p: readonly Punto[], passo: number, chiusa = false): Punto[] {
  if (p.length < 2) return p.slice();
  const tot = lunghezza(p, chiusa);
  const n = Math.max(chiusa ? 8 : 1, Math.round(tot / Math.max(0.01, passo)));
  const s = tot / n, giro = chiusa ? [...p, p[0]!] : p;
  const fuori: Punto[] = [{ ...giro[0]! }];
  let resto = s;
  for (let i = 1; i < giro.length; i++) {
    let a = giro[i - 1]!;
    const b = giro[i]!;
    let d = distanza(a, b);
    while (d >= resto && fuori.length < n + (chiusa ? 0 : 1)) {
      const t = resto / d;
      a = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      fuori.push(a);
      d = distanza(a, b);
      resto = s;
    }
    resto -= d;
  }
  if (!chiusa && fuori.length < n + 1) fuori.push({ ...p[p.length - 1]! });
  return fuori;
}

/** Media mobile pesata: toglie i gradini della maschera senza accorciare troppo le punte. */
export function ammorbidisci(p: readonly Punto[], raggio: number, chiusa = false): Punto[] {
  const r = Math.round(raggio), n = p.length;
  if (r < 1 || n < 4) return p.slice();
  const pesi: number[] = [];
  let tot = 0;
  for (let i = -r; i <= r; i++) { const w = Math.exp((-i * i) / (r * r * 0.72)); pesi.push(w); tot += w; }
  const fuori: Punto[] = new Array<Punto>(n);
  for (let i = 0; i < n; i++) {
    if (!chiusa && (i === 0 || i === n - 1)) { fuori[i] = { ...p[i]! }; continue; }
    let x = 0, y = 0;
    for (let j = -r; j <= r; j++) {
      const k = chiusa ? (((i + j) % n) + n) % n : limita(i + j, 0, n - 1), w = pesi[j + r]!;
      x += p[k]!.x * w; y += p[k]!.y * w;
    }
    fuori[i] = { x: x / tot, y: y / tot };
  }
  return fuori;
}

/** Riduce i punti tenendo la forma (Douglas-Peucker). */
export function semplifica(p: readonly Punto[], tolleranza: number): Punto[] {
  if (p.length < 3) return p.slice();
  const tieni = new Uint8Array(p.length);
  tieni[0] = tieni[p.length - 1] = 1;
  const pila: [number, number][] = [[0, p.length - 1]];
  while (pila.length) {
    const [a, b] = pila.pop()!;
    const pa = p[a]!, pb = p[b]!, dx = pb.x - pa.x, dy = pb.y - pa.y, l = Math.hypot(dx, dy);
    let max = 0, dove = -1;
    for (let i = a + 1; i < b; i++) {
      const q = p[i]!;
      const d = l < 1e-9 ? distanza(q, pa) : Math.abs(dy * q.x - dx * q.y + pb.x * pa.y - pb.y * pa.x) / l;
      if (d > max) { max = d; dove = i; }
    }
    if (max > tolleranza && dove > 0) { tieni[dove] = 1; pila.push([a, dove], [dove, b]); }
  }
  return p.filter((_, i) => tieni[i]);
}

/** Come semplifica, ma per un anello: parte dai due punti più lontani così l'inizio non resta uno spigolo finto. */
export function semplificaAnello(p: readonly Punto[], tolleranza: number): Punto[] {
  if (p.length < 6) return p.slice();
  let k = 0, max = -1;
  for (let i = 1; i < p.length; i++) { const d = distanza(p[0]!, p[i]!); if (d > max) { max = d; k = i; } }
  const a = semplifica(p.slice(0, k + 1), tolleranza), b = semplifica([...p.slice(k), p[0]!], tolleranza);
  return [...a.slice(0, -1), ...b.slice(0, -1)];
}

/** Area con segno: positiva se i punti girano in senso orario sullo schermo. */
export function area(p: readonly Punto[]): number {
  let s = 0;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) s += p[j]!.x * p[i]!.y - p[i]!.x * p[j]!.y;
  return s / 2;
}

export function dentroPoligono(p: Punto, poli: readonly Punto[]): boolean {
  let dentro = false;
  for (let i = 0, j = poli.length - 1; i < poli.length; j = i++) {
    const a = poli[i]!, b = poli[j]!;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) dentro = !dentro;
  }
  return dentro;
}

export function distanzaSegmento(p: Punto, a: Punto, b: Punto): number {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  const t = l2 ? limita(((p.x - a.x) * dx + (p.y - a.y) * dy) / l2, 0, 1) : 0;
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

/** Curva di Catmull-Rom campionata: passa per tutti i punti dati. */
export function curva(p: readonly Punto[], passi = 12, chiusa = false): Punto[] {
  const n = p.length;
  if (n < 3) return p.slice();
  const fuori: Punto[] = [], ultimi = chiusa ? n : n - 1;
  const q = (i: number): Punto => (chiusa ? p[((i % n) + n) % n]! : p[limita(i, 0, n - 1)]!);
  for (let i = 0; i < ultimi; i++) {
    const a = q(i - 1), b = q(i), c = q(i + 1), d = q(i + 2);
    for (let s = 0; s < passi; s++) {
      const t = s / passi, t2 = t * t, t3 = t2 * t;
      fuori.push({
        x: 0.5 * (2 * b.x + (c.x - a.x) * t + (2 * a.x - 5 * b.x + 4 * c.x - d.x) * t2 + (3 * b.x - a.x - 3 * c.x + d.x) * t3),
        y: 0.5 * (2 * b.y + (c.y - a.y) * t + (2 * a.y - 5 * b.y + 4 * c.y - d.y) * t2 + (3 * b.y - a.y - 3 * c.y + d.y) * t3),
      });
    }
  }
  if (!chiusa) fuori.push({ ...p[n - 1]! });
  return fuori;
}

export function bezier(a: Punto, b: Punto, c: Punto, d: Punto, passi = 24): Punto[] {
  const fuori: Punto[] = [];
  for (let i = 0; i <= passi; i++) {
    const t = i / passi, u = 1 - t, x = u * u * u, y = 3 * u * u * t, z = 3 * u * t * t, w = t * t * t;
    fuori.push({ x: a.x * x + b.x * y + c.x * z + d.x * w, y: a.y * x + b.y * y + c.y * z + d.y * w });
  }
  return fuori;
}

export function ellisse(cx: number, cy: number, rx: number, ry: number, passi = 64, da = 0, quanto = Math.PI * 2): Punto[] {
  const fuori: Punto[] = [];
  for (let i = 0; i <= passi; i++) { const a = da + (quanto * i) / passi; fuori.push({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry }); }
  return fuori;
}

/** Riquadro massimo con le proporzioni date, centrato dentro un altro. */
export function contieni(w: number, h: number, inW: number, inH: number): Rett {
  const k = Math.min(inW / w, inH / h);
  return { x: (inW - w * k) / 2, y: (inH - h * k) / 2, w: w * k, h: h * k };
}

/** Ritaglio centrato (normalizzato) che riempie le proporzioni date. */
export function riempi(w: number, h: number, inW: number, inH: number): Rett {
  const r = w / h, v = inW / inH;
  return r > v ? { x: (1 - v / r) / 2, y: 0, w: v / r, h: 1 } : { x: 0, y: (1 - r / v) / 2, w: 1, h: r / v };
}
