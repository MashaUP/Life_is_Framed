// Identificatori brevi e unici, senza dipendenze.
const LETTERE = 'abcdefghijkmnopqrstuvwxyz23456789';

export function nuovoId(prefisso = ''): string {
  const b = new Uint8Array(14);
  globalThis.crypto.getRandomValues(b);
  let s = '';
  for (const x of b) s += LETTERE[x % LETTERE.length];
  return prefisso ? `${prefisso}-${s}` : s;
}

export function nuovoSeme(): number {
  return globalThis.crypto.getRandomValues(new Uint32Array(1))[0]! % 100000;
}
