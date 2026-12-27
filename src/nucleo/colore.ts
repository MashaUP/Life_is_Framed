// Colori: solo esadecimali nel modello, conversioni al momento di disegnare.

export interface Rgb { r: number; g: number; b: number }

export function rgb(hex: string): Rgb {
  let h = hex.trim().replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = Number.parseInt(h.slice(0, 6), 16);
  return Number.isNaN(n) ? { r: 255, g: 255, b: 255 } : { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export const esa = ({ r, g, b }: Rgb): string => `#${[r, g, b].map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('')}`;

export function conAlfa(hex: string, a: number): string {
  const { r, g, b } = rgb(hex);
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a))})`;
}

export function mescola(a: string, b: string, t: number): string {
  const x = rgb(a), y = rgb(b);
  return esa({ r: x.r + (y.r - x.r) * t, g: x.g + (y.g - x.g) * t, b: x.b + (y.b - x.b) * t });
}

/** Luminosità percepita, 0–1. */
export function luce(hex: string): number {
  const f = (v: number): number => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  const { r, g, b } = rgb(hex);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

/** Bianco o blu notte, a seconda di cosa si legge meglio sopra il colore dato. */
export const leggibileSu = (hex: string): string => (luce(hex) > 0.35 ? '#141a2e' : '#ffffff');

export const eColore = (x: unknown): x is string => typeof x === 'string' && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(x);
