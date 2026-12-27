// La firma di una cosa: come la vede la rete neurale, ridotta a mille numeri piccoli. Funzioni pure, usate anche nel filo del riconoscimento.

/** Dalle probabilità della rete alla firma: conta il profilo intero, non solo la voce più alta. */
export function firmaDi(p: ArrayLike<number>): Int8Array {
  const n = p.length, v = new Float32Array(n); let media = 0, max = 1e-9; for (let i = 0; i < n; i++) { v[i] = Math.log(p[i]! + 1e-7); media += v[i]!; } media /= n;
  for (let i = 0; i < n; i++) { v[i]! -= media; max = Math.max(max, Math.abs(v[i]!)); } const f = new Int8Array(n); for (let i = 0; i < n; i++) f[i] = Math.round((v[i]! / max) * 127); return f;
}
/** 1 = la stessa cosa; due cose diverse stanno intorno a 0. */
export function somiglia(a: Int8Array, b: Int8Array): number { if (a.length !== b.length) return 0; let s = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { s += a[i]! * b[i]!; x += a[i]! * a[i]!; y += b[i]! * b[i]!; } return x && y ? s / Math.sqrt(x * y) : 0; }
export const inTesto = (f: Int8Array): string => { let s = ''; for (const v of new Uint8Array(f.buffer, f.byteOffset, f.length)) s += String.fromCharCode(v); return btoa(s); };
export const daTesto = (s: string): Int8Array => Int8Array.from(atob(s), (c) => (c.charCodeAt(0) << 24) >> 24);
