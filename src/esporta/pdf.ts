// PDF minimo: una pagina per immagine JPEG, senza librerie. Struttura PDF 1.4 con indice degli oggetti.

export interface PaginaPdf { jpeg: Uint8Array; /** Pixel dell'immagine. */ w: number; h: number; /** Il foglio in millimetri; senza, il lato lungo è quello di un A4. */ foglio?: { w: number; h: number } }

const enc = new TextEncoder();
/** Testo dei metadati in UTF-16, così accenti e apostrofi arrivano interi. */
const stringa = (s: string): string => `<FEFF${[...s].flatMap((c) => { const n = c.codePointAt(0)!; return n > 0xffff ? [0xd800 + ((n - 0x10000) >> 10), 0xdc00 + ((n - 0x10000) & 0x3ff)] : [n]; }).map((n) => n.toString(16).padStart(4, '0')).join('').toUpperCase()}>`;

/** «lato» è il lato lungo del foglio in punti: 842 è l'altezza di un A4. */
export function creaPdf(pagine: readonly PaginaPdf[], titolo: string, lato = 842): Uint8Array[] {
  const pezzi: Uint8Array[] = [], inizi: number[] = [];
  let pos = 0;
  const metti = (x: string | Uint8Array): void => { const b = typeof x === 'string' ? enc.encode(x) : x; pezzi.push(b); pos += b.length; };
  const oggetto = (n: number, corpo: () => void): void => { inizi[n] = pos; metti(`${n} 0 obj\n`); corpo(); metti('\nendobj\n'); };
  metti('%PDF-1.4\n'); metti(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
  const n = pagine.length, primo = 4, foglio = (i: number): number => primo + i * 3;
  oggetto(1, () => metti('<< /Type /Catalog /Pages 2 0 R >>'));
  oggetto(2, () => metti(`<< /Type /Pages /Count ${n} /Kids [${pagine.map((_, i) => `${foglio(i)} 0 R`).join(' ')}] >>`));
  oggetto(3, () => metti(`<< /Title ${stringa(titolo)} /Creator ${stringa('Life is Framed')} /Producer ${stringa('Life is Framed')} >>`));
  pagine.forEach((p, i) => {
    const k = lato / Math.max(p.w, p.h), mm = 72 / 25.4, w = (p.foglio ? p.foglio.w * mm : p.w * k).toFixed(2), h = (p.foglio ? p.foglio.h * mm : p.h * k).toFixed(2), f = foglio(i), disegno = `q ${w} 0 0 ${h} 0 0 cm /Im0 Do Q`;
    oggetto(f, () => metti(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Contents ${f + 1} 0 R /Resources << /XObject << /Im0 ${f + 2} 0 R >> >> >>`));
    oggetto(f + 1, () => metti(`<< /Length ${disegno.length} >>\nstream\n${disegno}\nendstream`));
    oggetto(f + 2, () => { metti(`<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`); metti(p.jpeg); metti('\nendstream'); });
  });
  const x = pos, tot = primo + n * 3;
  metti(`xref\n0 ${tot}\n0000000000 65535 f \n${Array.from({ length: tot - 1 }, (_, i) => `${String(inizi[i + 1] ?? 0).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${tot} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${x}\n%%EOF\n`);
  return pezzi;
}
