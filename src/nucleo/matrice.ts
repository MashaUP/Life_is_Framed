// Trasformazioni affini: [a, b, c, d, e, f] come in Canvas 2D.
import type { Punto } from './tipi.ts';

export type Matrice = readonly [number, number, number, number, number, number];

export const IDENTITA: Matrice = [1, 0, 0, 1, 0, 0];

/** m · n: prima si applica n, poi m. */
export function per(m: Matrice, n: Matrice): Matrice {
  return [
    m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

export const sposta = (x: number, y: number): Matrice => [1, 0, 0, 1, x, y];
export const scala = (sx: number, sy = sx): Matrice => [sx, 0, 0, sy, 0, 0];
export function ruota(gradi: number): Matrice {
  const r = (gradi * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
  return [c, s, -s, c, 0, 0];
}

export function inversa(m: Matrice): Matrice {
  const det = m[0] * m[3] - m[1] * m[2];
  if (!det) return IDENTITA;
  const i = 1 / det;
  return [
    m[3] * i, -m[1] * i, -m[2] * i, m[0] * i,
    (m[2] * m[5] - m[3] * m[4]) * i, (m[1] * m[4] - m[0] * m[5]) * i,
  ];
}

export function applica(m: Matrice, p: Punto): Punto {
  return { x: m[0] * p.x + m[2] * p.y + m[4], y: m[1] * p.x + m[3] * p.y + m[5] };
}

/** Fattore di scala medio della matrice. */
export function fattore(m: Matrice): number {
  return Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
}
