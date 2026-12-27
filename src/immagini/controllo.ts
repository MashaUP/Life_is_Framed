// Controllo dei file immagine in arrivo: scopre quelli rovinati o a metà, e toglie la posizione GPS prima che la foto entri nell'archivio.

const testo = (b: Uint8Array, da: number, t: string): boolean => { for (let i = 0; i < t.length; i++) if (b[da + i] !== t.charCodeAt(i)) return false; return true; };

/** «rotta» se non contiene nemmeno un pixel, «tagliata» se il file finisce prima del previsto (un download interrotto, per esempio). */
export function integrita(b: Uint8Array): 'intera' | 'tagliata' | 'rotta' {
  if (b[0] === 0xff && b[1] === 0xd8) {
    let p = 2;
    for (;;) { while (b[p] === 0xff && b[p + 1] === 0xff) p++; if (p + 4 > b.length || b[p] !== 0xff) return 'rotta'; if (b[p + 1] === 0xda) break; p += 2 + ((b[p + 2]! << 8) | b[p + 3]!); }
    for (let i = p + 4; i < b.length - 1; i++) if (b[i] === 0xff && b[i + 1] === 0xd9) return 'intera';
    return b.length - p < 1024 ? 'rotta' : 'tagliata'; // meno di un KB di pixel: non c’è niente da salvare
  }
  if (b[0] === 0x89 && testo(b, 1, 'PNG')) {
    let p = 8, dati = false;
    while (p + 8 <= b.length) { const n = ((b[p]! << 24) | (b[p + 1]! << 16) | (b[p + 2]! << 8) | b[p + 3]!) >>> 0; if (testo(b, p + 4, 'IEND')) return dati ? 'intera' : 'rotta'; if (testo(b, p + 4, 'IDAT')) dati = true; p += 12 + n; }
    return dati ? 'tagliata' : 'rotta';
  }
  if (testo(b, 0, 'RIFF') && testo(b, 8, 'WEBP')) return ((b[4]! | (b[5]! << 8) | (b[6]! << 16) | (b[7]! << 24)) >>> 0) + 8 > b.length ? 'tagliata' : 'intera';
  return 'intera'; // altri formati: decide il browser
}

/** Azzera le coordinate in un blocco TIFF (il formato usato dai metadati Exif). Le misure restano uguali: il resto del file non si sposta. */
function azzera(b: Uint8Array, t: number, fine: number): boolean {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength); if (t + 8 > fine) return false;
  const le = v.getUint16(t) === 0x4949, u16 = (o: number): number => v.getUint16(o, le), u32 = (o: number): number => v.getUint32(o, le), PESI = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8];
  const c = t + u32(t + 4); if (c + 2 > fine) return false;
  for (let i = 0, n = u16(c); i < n; i++) {
    const e = c + 2 + i * 12; if (e + 12 > fine) return false;
    if (u16(e) !== 0x8825) continue;
    const g = t + u32(e + 8); if (g + 2 > fine) return false;
    for (let j = 0, m = u16(g); j < m && g + 14 + j * 12 <= fine; j++) { const x = g + 2 + j * 12, peso = (PESI[u16(x + 2)] ?? 1) * u32(x + 4); if (peso > 4) { const o = t + u32(x + 8); if (o < fine) b.fill(0, o, Math.min(fine, o + peso)); } b.fill(0, x, x + 12); }
    v.setUint16(g, 0, le);
    return true;
  }
  return false;
}

/** Toglie le coordinate GPS dai metadati (Exif e XMP) di JPEG, PNG e WebP, senza toccare i pixel. Modifica i byte ricevuti. */
export function togliPosizione(b: Uint8Array): boolean {
  let tolta = false;
  const xmp = (da: number, a: number): void => { let gps = false; for (let i = da; i < a - 3 && !gps; i++) gps = b[i] === 0x47 && b[i + 1] === 0x50 && b[i + 2] === 0x53; if (gps) { b.fill(0x20, da, a); tolta = true; } };
  if (b[0] === 0xff && b[1] === 0xd8) {
    let p = 2;
    while (p + 4 < b.length && b[p] === 0xff && b[p + 1] !== 0xda) {
      if (b[p + 1] === 0xff) { p++; continue; }
      const fine = Math.min(b.length, p + 2 + ((b[p + 2]! << 8) | b[p + 3]!));
      if (b[p + 1] === 0xe1) { if (testo(b, p + 4, 'Exif')) tolta = azzera(b, p + 10, fine) || tolta; else if (testo(b, p + 4, 'http://ns.adobe.com/x')) xmp(p + 33, fine); }
      p = fine;
    }
  } else if (testo(b, 0, 'RIFF') && testo(b, 8, 'WEBP')) {
    for (let p = 12; p + 8 <= b.length;) { const n = (b[p + 4]! | (b[p + 5]! << 8) | (b[p + 6]! << 16) | (b[p + 7]! << 24)) >>> 0, fine = Math.min(b.length, p + 8 + n); if (testo(b, p, 'EXIF')) tolta = azzera(b, testo(b, p + 8, 'Exif') ? p + 14 : p + 8, fine) || tolta; else if (testo(b, p, 'XMP ')) xmp(p + 8, fine); p += 8 + n + (n & 1); }
  }
  return tolta;
}
