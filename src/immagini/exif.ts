// Dai metadati di un JPEG legge soltanto la data di scatto. Posizione, modello del telefono e tutto il resto vengono ignorati di proposito.

export function dataScatto(b: Uint8Array): string {
  if (b.length < 20 || b[0] !== 0xff || b[1] !== 0xd8) return '';
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let p = 2;
  while (p + 4 < b.length) {
    if (b[p] !== 0xff) return '';
    const segno = b[p + 1]!, lungo = v.getUint16(p + 2);
    if (segno === 0xe1 && b[p + 4] === 0x45 && b[p + 5] === 0x78 && b[p + 6] === 0x69 && b[p + 7] === 0x66) return cerca(v, p + 10, Math.min(b.length, p + 2 + lungo));
    if (segno === 0xda) return '';
    p += 2 + lungo;
  }
  return '';
}

function cerca(v: DataView, t: number, fine: number): string {
  if (t + 8 > fine) return '';
  const le = v.getUint16(t) === 0x4949, u16 = (o: number): number => v.getUint16(o, le), u32 = (o: number): number => v.getUint32(o, le);
  const cartella = (o: number): Map<number, number> => {
    const m = new Map<number, number>();
    if (o + 2 > fine) return m;
    const n = u16(o);
    for (let i = 0; i < n && o + 14 + i * 12 <= fine; i++) m.set(u16(o + 2 + i * 12), o + 2 + i * 12);
    return m;
  };
  const testo = (e: number | undefined): string => {
    if (e === undefined) return '';
    const n = u32(e + 4), o = n > 4 ? t + u32(e + 8) : e + 8;
    let s = '';
    for (let i = 0; i < n && o + i < fine; i++) { const c = v.getUint8(o + i); if (!c) break; s += String.fromCharCode(c); }
    return s;
  };
  try {
    const prima = cartella(t + u32(t + 4)), dentro = prima.get(0x8769), sotto = dentro === undefined ? new Map<number, number>() : cartella(t + u32(dentro + 8));
    const m = /^(\d{4}):(\d{2}):(\d{2})/.exec(testo(sotto.get(0x9003)) || testo(sotto.get(0x9004)) || testo(prima.get(0x0132)));
    return m && Number(m[1]) > 1900 && Number(m[2]) >= 1 && Number(m[2]) <= 12 && Number(m[3]) >= 1 && Number(m[3]) <= 31 ? `${m[1]}-${m[2]}-${m[3]}` : '';
  } catch { return ''; }
}
