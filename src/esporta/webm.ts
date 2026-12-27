// I video WebM registrati dal browser non dicono quanto durano: molti lettori mostrano 0:00 e la barra non si sposta.
// Qui si scrive la durata nella testata. Se la testata non è fatta come ci si aspetta, il file resta com'è.

/** Un numero di lunghezza variabile, com'è nel formato: quanti byte occupa e quanto vale. Con «tutti» tiene anche il segno di lunghezza, come vogliono i nomi degli elementi. */
function numero(b: Uint8Array, i: number, tutti = false): { v: number; n: number; ignoto: boolean } | null {
  const p = b[i]; if (!p) return null; const n = Math.clz32(p) - 23; if (i + n > b.length) return null;
  let v = tutti ? p : p & ((1 << (8 - n)) - 1), pieno = v === (1 << (8 - n)) - 1; for (let k = 1; k < n; k++) { v = v * 256 + b[i + k]!; pieno &&= b[i + k] === 255; }
  return { v, n, ignoto: !tutti && pieno };
}
const EBML = 0x1a45dfa3, SEGMENTO = 0x18538067, INFO = 0x1549a966, DURATA = 0x4489, SCALA = 0x2ad7b1, INDICI = new Set([0x114d9b74, 0x1c53bb6b]);

/** Restituisce la testata con la durata scritta dentro, o null se non si può. «fino» è quanta testata di prima va sostituita. */
export function testataConDurata(b: Uint8Array, millisecondi: number): { testata: Uint8Array; fino: number } | null {
  const uno = numero(b, 0, true); if (uno?.v !== EBML) return null; const l0 = numero(b, uno.n); if (!l0 || l0.ignoto) return null;
  let i = uno.n + l0.n + l0.v; const seg = numero(b, i, true); if (seg?.v !== SEGMENTO) return null; const ls = numero(b, i + seg.n); if (!ls?.ignoto) return null; i += seg.n + ls.n;
  for (let giri = 0; giri < 12; giri++) {
    const id = numero(b, i, true), l = id && numero(b, i + id.n); if (!id || !l || l.ignoto || INDICI.has(id.v)) return null; // con un indice di posizioni, spostare i byte lo renderebbe falso
    const dentro = i + id.n + l.n, fine = dentro + l.v; if (id.v !== INFO) { i = fine; continue; } if (fine > b.length) return null;
    let scala = 1_000_000, gia = -1, lungo = 0; for (let q = dentro; q < fine; ) { const a = numero(b, q, true), m = a && numero(b, q + a.n); if (!a || !m) return null; const d = q + a.n + m.n; if (a.v === SCALA) { scala = 0; for (let k = 0; k < m.v; k++) scala = scala * 256 + b[d + k]!; } else if (a.v === DURATA) { gia = d; lungo = m.v; } q = d + m.v; }
    const valore = (millisecondi * 1_000_000) / (scala || 1_000_000);
    if (gia >= 0) { const t = b.slice(0, fine), v = new DataView(t.buffer); if (lungo === 8) v.setFloat64(gia, valore); else if (lungo === 4) v.setFloat32(gia, valore); else return null; return { testata: t, fino: fine }; }
    const nuova = l.v + 11; if (nuova > 126) return null; const t = new Uint8Array(i + id.n + 1 + nuova); t.set(b.subarray(0, i + id.n)); t[i + id.n] = 0x80 | nuova; t.set(b.subarray(dentro, fine), i + id.n + 1);
    const v = new DataView(t.buffer), d = t.length - 11; v.setUint16(d, DURATA); v.setUint8(d + 2, 0x88); v.setFloat64(d + 3, valore); return { testata: t, fino: fine };
  }
  return null;
}
export async function conDurata(b: Blob, millisecondi: number): Promise<Blob> { const r = testataConDurata(new Uint8Array(await b.slice(0, 4096).arrayBuffer()), millisecondi); return r ? new Blob([r.testata as BlobPart, b.slice(r.fino)], { type: b.type }) : b; }
