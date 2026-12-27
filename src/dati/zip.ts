// Lettura e scrittura di file ZIP, quanto basta per i backup: scrive senza compressione (le foto sono già compresse),
// legge anche file ricompressi da altri programmi.

export interface FileZip { nome: string; dati: Uint8Array }

const TAVOLA = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
export function crc32(d: Uint8Array, da = 0): number { let c = ~da >>> 0; for (let i = 0; i < d.length; i++) c = TAVOLA[(c ^ d[i]!) & 255]! ^ (c >>> 8); return ~c >>> 0; }

const testo = new TextEncoder();

/** Compone lo ZIP come elenco di pezzi, da passare a Blob: le foto non vengono copiate in memoria una seconda volta. */
export function creaZip(file: readonly FileZip[], quando = new Date()): Uint8Array[] {
  const pezzi: Uint8Array[] = [], indice: Uint8Array[] = [];
  const ora = (quando.getHours() << 11) | (quando.getMinutes() << 5) | (quando.getSeconds() >> 1), data = (Math.max(0, quando.getFullYear() - 1980) << 9) | ((quando.getMonth() + 1) << 5) | quando.getDate();
  let pos = 0, lungo = 0;
  for (const f of file) {
    const nome = testo.encode(f.nome), crc = crc32(f.dati), n = f.dati.length;
    const t = new Uint8Array(30 + nome.length), v = new DataView(t.buffer);
    v.setUint32(0, 0x04034b50, true); v.setUint16(4, 20, true); v.setUint16(6, 0x0800, true); v.setUint16(8, 0, true); v.setUint16(10, ora, true); v.setUint16(12, data, true); v.setUint32(14, crc, true); v.setUint32(18, n, true); v.setUint32(22, n, true); v.setUint16(26, nome.length, true); t.set(nome, 30);
    const c = new Uint8Array(46 + nome.length), w = new DataView(c.buffer);
    w.setUint32(0, 0x02014b50, true); w.setUint16(4, 20, true); w.setUint16(6, 20, true); w.setUint16(8, 0x0800, true); w.setUint16(12, ora, true); w.setUint16(14, data, true); w.setUint32(16, crc, true); w.setUint32(20, n, true); w.setUint32(24, n, true); w.setUint16(28, nome.length, true); w.setUint32(42, pos, true); c.set(nome, 46);
    pezzi.push(t, f.dati); indice.push(c); pos += t.length + n; lungo += c.length;
  }
  if (pos + lungo > 0xffffffff || file.length > 65535) throw new Error('Il backup supera i 4 GB: esporta i progetti a gruppi.');
  const e = new Uint8Array(22), v = new DataView(e.buffer);
  v.setUint32(0, 0x06054b50, true); v.setUint16(8, file.length, true); v.setUint16(10, file.length, true); v.setUint32(12, lungo, true); v.setUint32(16, pos, true);
  return [...pezzi, ...indice, e];
}

async function gonfia(d: Uint8Array, atteso: number): Promise<Uint8Array> {
  // Si legge un pezzo alla volta: un file che si gonfia più di quanto dichiara si ferma subito, prima di riempire la memoria
  const l = new Blob([d as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), r = new Uint8Array(atteso); let n = 0;
  for (;;) { const { done, value } = await l.read(); if (done) break; if (n + value.length > atteso) { void l.cancel(); throw new Error('File ZIP danneggiato'); } r.set(value, n); n += value.length; }
  if (n !== atteso) throw new Error('File ZIP danneggiato');
  return r;
}

/** Legge uno ZIP e controlla l'integrità di ogni file. Con dei limiti, si ferma prima di aprire qualcosa di troppo grande. */
export async function leggiZip(d: Uint8Array, limiti?: { aperto: number; quanti: number }): Promise<Map<string, Uint8Array>> {
  const v = new DataView(d.buffer, d.byteOffset, d.byteLength), leggi = new TextDecoder();
  let e = d.length - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) { e--; if (d.length - e > 66000) break; }
  if (e < 0 || v.getUint32(e, true) !== 0x06054b50) throw new Error('Non è un file ZIP valido, oppure il download si è interrotto.');
  const quanti = v.getUint16(e + 10, true), fuori = new Map<string, Uint8Array>();
  let p = v.getUint32(e + 16, true), tot = 0;
  if (limiti && quanti > limiti.quanti) throw new Error('Dentro ci sono troppi file.');
  for (let i = 0; i < quanti; i++) {
    if (p + 46 > d.length || v.getUint32(p, true) !== 0x02014b50) throw new Error('Indice dello ZIP danneggiato');
    const come = v.getUint16(p + 10, true), crc = v.getUint32(p + 16, true), c = v.getUint32(p + 20, true), n = v.getUint32(p + 24, true), ln = v.getUint16(p + 28, true), extra = v.getUint16(p + 30, true), nota = v.getUint16(p + 32, true), da = v.getUint32(p + 42, true);
    const nome = leggi.decode(d.subarray(p + 46, p + 46 + ln));
    p += 46 + ln + extra + nota;
    if (nome.endsWith('/')) continue;
    tot += n; if (n > 0x7fffffff || (limiti && tot > limiti.aperto)) throw new Error('Il contenuto del file è troppo grande.');
    const inizio = da + 30 + v.getUint16(da + 26, true) + v.getUint16(da + 28, true), grezzo = d.subarray(inizio, inizio + c);
    if (come !== 0 && come !== 8) throw new Error(`Compressione non supportata in «${nome}»`);
    const dati = come === 0 ? grezzo : await gonfia(grezzo, n);
    if (dati.length !== n || crc32(dati) !== crc) throw new Error(`«${nome}» è danneggiato`);
    fuori.set(nome, dati);
  }
  return fuori;
}
