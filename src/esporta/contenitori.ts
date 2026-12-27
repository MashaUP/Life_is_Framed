// I contenitori dei video, scritti qui: MP4 (ISO 14496-12) e WebM (Matroska). Ricevono fotogrammi e suoni già compressi dal browser e li mettono in fila in un file solo.
// L'indice sta all'inizio: il video parte subito anche mentre si scarica, e la barra del tempo funziona dappertutto.

export interface Campione { dati: Uint8Array; /** Inizio e durata, in microsecondi. */ t: number; durata: number; chiave: boolean }
export interface PistaVideo { codec: 'avc' | 'vp8' | 'vp9'; w: number; h: number; fps: number; /** «avcC», solo per H.264. */ descrizione: Uint8Array | null; colori: VideoColorSpaceInit | null }
export interface PistaAudio { codec: 'aac' | 'opus'; canali: number; frequenza: number; /** AudioSpecificConfig per AAC, OpusHead per Opus. */ descrizione: Uint8Array | null }
export type Contenitore = 'mp4' | 'webm';

type Byte = Uint8Array;
const unisci = (l: readonly Byte[]): Byte => { let n = 0; for (const x of l) n += x.length; const r = new Uint8Array(n); n = 0; for (const x of l) { r.set(x, n); n += x.length; } return r; };
const lettere = (s: string): Byte => Uint8Array.from(s, (c) => c.charCodeAt(0));
/** Un numero su «n» byte, dal più pesante. */
const num = (v: number, n: number): Byte => { const r = new Uint8Array(n); for (let i = n - 1; i >= 0; i--) { r[i] = v % 256; v = Math.floor(v / 256); } return r; };
const u8 = (...v: number[]): Byte => Uint8Array.from(v), u16 = (v: number): Byte => num(v & 0xffff, 2), u32 = (v: number): Byte => num(v, 4);

const PRIMARI: Record<string, number> = { bt709: 1, bt470bg: 5, smpte170m: 6, bt2020: 9, smpte432: 12 }, TRASFERIMENTO: Record<string, number> = { bt709: 1, smpte170m: 6, linear: 8, 'iec61966-2-1': 13, pq: 16, hlg: 18 }, MATRICE: Record<string, number> = { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6, 'bt2020-ncl': 9 };
const colori = (c: VideoColorSpaceInit | null): { p: number; t: number; m: number; pieni: boolean } | null => (c?.primaries && c.transfer && c.matrix ? { p: PRIMARI[c.primaries] ?? 2, t: TRASFERIMENTO[c.transfer] ?? 2, m: MATRICE[c.matrix] ?? 2, pieni: !!c.fullRange } : null);

/** I byte già scritti: ogni tanto passano al browser come Blob, che li può tenere fuori dalla memoria. */
class Corpo {
  private readonly fatti: Blob[] = [];
  private vivi: Byte[] = [];
  private pesoVivi = 0;
  lungo = 0;
  metti(b: Byte): void { this.vivi.push(b); this.pesoVivi += b.length; this.lungo += b.length; if (this.pesoVivi > 8e6) this.posa(); }
  private posa(): void { if (this.vivi.length) this.fatti.push(new Blob(this.vivi as BlobPart[])); this.vivi = []; this.pesoVivi = 0; }
  pezzi(): Blob[] { this.posa(); return this.fatti; }
}

export interface Scrittore { video(c: Campione): void; audio(c: Campione): void; fine(): Blob }

/** Mette in ordine di tempo ciò che arriva dai due codificatori, che lavorano ognuno per conto suo. */
abstract class InFila implements Scrittore {
  private readonly v: Campione[] = [];
  private readonly a: Campione[] = [];
  protected readonly pv: PistaVideo | null;
  protected readonly pa: PistaAudio | null;
  constructor(pv: PistaVideo | null, pa: PistaAudio | null) { this.pv = pv; this.pa = pa; }
  protected abstract scrivi(c: Campione, video: boolean): void;
  protected abstract chiudi(): Blob;
  private avanti(tutto: boolean): void {
    while (this.v.length || this.a.length) {
      if (!tutto && ((this.pv && !this.v.length) || (this.pa && !this.a.length))) return;
      const video = !this.a.length || (!!this.v.length && this.v[0]!.t <= this.a[0]!.t); this.scrivi((video ? this.v : this.a).shift()!, video);
    }
  }
  video(c: Campione): void { this.v.push(c); this.avanti(false); }
  audio(c: Campione): void { this.a.push(c); this.avanti(false); }
  fine(): Blob { this.avanti(true); return this.chiudi(); }
}

// ── MP4 ─────────────────────────────────────────────────────────────────────────────────────────────────────

const box = (tipo: string, ...dentro: Byte[]): Byte => { const d = unisci(dentro); return unisci([u32(d.length + 8), lettere(tipo), d]); };
const intero = (tipo: string, versione: number, segni: number, ...dentro: Byte[]): Byte => box(tipo, u8(versione), num(segni, 3), ...dentro);
const TEMPO = 90_000, UNITA = unisci([u32(0x10000), u32(0), u32(0), u32(0), u32(0x10000), u32(0), u32(0), u32(0), u32(0x40000000)]);
interface PistaMp4 { scala: number; misure: number[]; inizi: number[]; durate: number[]; chiavi: number[]; /** Gruppi di campioni di fila nel file. */ gruppi: { da: number; quanti: number }[] }
/** Lunghezze uguali di fila si scrivono una volta sola. */
const corse = (l: readonly number[]): [number, number][] => { const r: [number, number][] = []; for (const x of l) { const u = r.at(-1); if (u?.[1] === x) u[0]++; else r.push([1, x]); } return r; };

export class ScrittoreMp4 extends InFila {
  private readonly corpo = new Corpo();
  private readonly tv: PistaMp4 = { scala: TEMPO, misure: [], inizi: [], durate: [], chiavi: [], gruppi: [] };
  private readonly ta: PistaMp4;
  private ultima: PistaMp4 | null = null;
  constructor(pv: PistaVideo | null, pa: PistaAudio | null) { super(pv, pa); this.ta = { scala: pa?.frequenza ?? 48_000, misure: [], inizi: [], durate: [], chiavi: [], gruppi: [] }; }

  protected scrivi(c: Campione, video: boolean): void {
    const p = video ? this.tv : this.ta, u = p.gruppi.at(-1);
    if (this.ultima === p && u && u.quanti < 30) u.quanti++; else p.gruppi.push({ da: this.corpo.lungo, quanti: 1 });
    this.ultima = p; p.misure.push(c.dati.length); p.inizi.push(Math.round((c.t * p.scala) / 1e6)); p.durate.push(Math.max(1, Math.round((c.durata * p.scala) / 1e6))); if (c.chiave) p.chiavi.push(p.misure.length); this.corpo.metti(c.dati);
  }

  private pista(p: PistaMp4, id: number, dove: number, video: boolean): { traccia: Byte; durata: number } {
    // I tempi di decodifica sono quelli di uscita messi in ordine; se un fotogramma si mostra in un altro momento, la differenza va in «ctts»
    const dts = [...p.inizi].sort((a, b) => a - b), passi = dts.map((t, i) => (i + 1 < dts.length ? Math.max(1, dts[i + 1]! - t) : p.durate[i]!)), scarto = p.inizi.map((t, i) => t - dts[i]!), lunga = dts.length ? dts.at(-1)! + p.durate.at(-1)! - dts[0]! : 0, durata = Math.round((lunga / p.scala) * TEMPO), grandi = dove + this.corpo.lungo > 0xffffffff;
    const tempi = corse(passi), gruppi = p.gruppi.flatMap((g, i, l) => (i && l[i - 1]!.quanti === g.quanti ? [] : [[i + 1, g.quanti] as const]));
    const tabelle = box('stbl', intero('stsd', 0, 0, u32(1), video ? this.voceVideo() : this.voceAudio()), intero('stts', 0, 0, u32(tempi.length), ...tempi.flatMap(([n, d]) => [u32(n), u32(d)])), ...(scarto.some(Boolean) ? [intero('ctts', 1, 0, u32(scarto.length), ...scarto.flatMap((x) => [u32(1), u32(x >>> 0)]))] : []), ...(video ? [intero('stss', 0, 0, u32(p.chiavi.length), ...p.chiavi.map(u32))] : []), intero('stsc', 0, 0, u32(gruppi.length), ...gruppi.flatMap(([i, n]) => [u32(i), u32(n), u32(1)])), intero('stsz', 0, 0, u32(0), u32(p.misure.length), ...p.misure.map(u32)), intero(grandi ? 'co64' : 'stco', 0, 0, u32(p.gruppi.length), ...p.gruppi.map((g) => num(dove + g.da, grandi ? 8 : 4))));
    const { w, h } = this.pv ?? { w: 0, h: 0 };
    const traccia = box('trak', intero('tkhd', 0, 3, u32(0), u32(0), u32(id), u32(0), u32(durata), u32(0), u32(0), u16(0), u16(0), u16(video ? 0 : 0x100), u16(0), UNITA, u32(video ? w * 65536 : 0), u32(video ? h * 65536 : 0)),
      box('mdia', intero('mdhd', 0, 0, u32(0), u32(0), u32(p.scala), u32(lunga), u16(0x55c4), u16(0)), intero('hdlr', 0, 0, u32(0), lettere(video ? 'vide' : 'soun'), u32(0), u32(0), u32(0), lettere(video ? 'Video\0' : 'Audio\0')), box('minf', video ? intero('vmhd', 0, 1, new Uint8Array(8)) : intero('smhd', 0, 0, u32(0)), box('dinf', intero('dref', 0, 0, u32(1), intero('url ', 0, 1))), tabelle)));
    return { traccia, durata };
  }
  private voceVideo(): Byte {
    const p = this.pv!, c = colori(p.colori); return box('avc1', new Uint8Array(6), u16(1), new Uint8Array(16), u16(p.w), u16(p.h), u32(0x480000), u32(0x480000), u32(0), u16(1), new Uint8Array(32), u16(0x18), u16(0xffff), box('avcC', p.descrizione ?? new Uint8Array()), ...(c ? [box('colr', lettere('nclx'), u16(c.p), u16(c.t), u16(c.m), u8(c.pieni ? 0x80 : 0))] : []));
  }
  private voceAudio(): Byte {
    const p = this.pa!, d = p.descrizione ?? new Uint8Array(), testa = [new Uint8Array(6), u16(1), new Uint8Array(8), u16(p.canali), u16(16), u32(0), u32(p.frequenza * 65536)];
    if (p.codec === 'opus') { const v = new DataView(d.buffer, d.byteOffset, d.byteLength), ok = d.length >= 19; return box('Opus', ...testa, box('dOps', u8(0, p.canali), u16(ok ? v.getUint16(10, true) : 312), u32(ok ? v.getUint32(12, true) : p.frequenza), u16(ok ? v.getUint16(16, true) : 0), u8(0))); }
    const descr = (tag: number, ...x: Byte[]): Byte => { const b = unisci(x); return unisci([u8(tag, 0x80, 0x80, 0x80, b.length), b]); };
    return box('mp4a', ...testa, intero('esds', 0, 0, descr(3, u16(0), u8(0), descr(4, u8(0x40, 0x15), num(0, 3), u32(0), u32(0), descr(5, d)), descr(6, u8(2)))));
  }

  protected chiudi(): Blob {
    const ftyp = box('ftyp', lettere('isom'), u32(0x200), lettere('isomiso2avc1mp41')), testa = this.corpo.lungo + 8 > 0xffffffff ? unisci([u32(1), lettere('mdat'), num(this.corpo.lungo + 16, 8)]) : unisci([u32(this.corpo.lungo + 8), lettere('mdat')]);
    const moov = (dove: number): Byte => { const l = [...(this.pv && this.tv.misure.length ? [this.pista(this.tv, 1, dove, true)] : []), ...(this.pa && this.ta.misure.length ? [this.pista(this.ta, this.pv ? 2 : 1, dove, false)] : [])]; return box('moov', intero('mvhd', 0, 0, u32(0), u32(0), u32(TEMPO), u32(Math.max(0, ...l.map((x) => x.durata))), u32(0x10000), u16(0x100), new Uint8Array(10), UNITA, new Uint8Array(24), u32(l.length + 1)), ...l.map((x) => x.traccia)); };
    const m = moov(ftyp.length + moov(0).length + testa.length); return new Blob([ftyp, m, testa, ...this.corpo.pezzi()] as BlobPart[], { type: this.pv ? 'video/mp4' : 'audio/mp4' }); // l'indice è lungo uguale qualunque indirizzo contenga: la prima volta si fa solo per misurarlo
  }
}

// ── WebM ────────────────────────────────────────────────────────────────────────────────────────────────────

const lunghezza = (n: number): Byte => { let q = 1; while (n >= 2 ** (7 * q) - 1) q++; const b = num(n, q); b[0]! |= 1 << (8 - q); return b; };
const el = (id: number, ...dentro: Byte[]): Byte => { const d = unisci(dentro), nome = num(id, id > 0xffffff ? 4 : id > 0xffff ? 3 : id > 0xff ? 2 : 1); return unisci([nome, lunghezza(d.length), d]); };
const senzaSegno = (v: number): Byte => { let n = 1; while (v >= 256 ** n) n++; return num(v, n); }, virgola = (v: number): Byte => { const b = new Uint8Array(8); new DataView(b.buffer).setFloat64(0, v); return b; };

export class ScrittoreWebm extends InFila {
  private readonly corpo = new Corpo();
  private gruppo: { t: number; pezzi: Byte[] } | null = null;
  private readonly tappe: { t: number; dove: number }[] = [];
  private fino = 0;

  protected scrivi(c: Campione, video: boolean): void {
    const t = Math.round(c.t / 1000), g = this.gruppo; this.fino = Math.max(this.fino, (c.t + c.durata) / 1000);
    if (!g || t - g.t > 30_000 || (video ? c.chiave && t > g.t : !this.pv && t - g.t >= 4000)) { this.posa(); this.gruppo = { t, pezzi: [] }; }
    const q = this.gruppo!; q.pezzi.push(el(0xa3, u8(0x80 | (video || !this.pv ? 1 : 2)), u16(t - q.t), u8(c.chiave || !video ? 0x80 : 0), c.dati));
  }
  private posa(): void { const g = this.gruppo; if (!g?.pezzi.length) return; this.tappe.push({ t: g.t, dove: this.corpo.lungo }); this.corpo.metti(el(0x1f43b675, el(0xe7, senzaSegno(g.t)), ...g.pezzi)); this.gruppo = null; }

  protected chiudi(): Blob {
    this.posa(); const { pv, pa } = this, c = pv && colori(pv.colori), d = pa?.descrizione, salto = d && d.length >= 12 ? d[10]! + d[11]! * 256 : 312;
    const info = el(0x1549a966, el(0x2ad7b1, senzaSegno(1_000_000)), el(0x4d80, lettere('Life is Framed')), el(0x5741, lettere('Life is Framed')), el(0x4489, virgola(this.fino)));
    const piste = el(0x1654ae6b,
      ...(pv ? [el(0xae, el(0xd7, u8(1)), el(0x73c5, u8(1)), el(0x83, u8(1)), el(0x9c, u8(0)), el(0x86, lettere(pv.codec === 'vp8' ? 'V_VP8' : pv.codec === 'vp9' ? 'V_VP9' : 'V_MPEG4/ISO/AVC')), ...(pv.codec === 'avc' && pv.descrizione ? [el(0x63a2, pv.descrizione)] : []), el(0x23e383, senzaSegno(Math.round(1e9 / pv.fps))), el(0xe0, el(0xb0, senzaSegno(pv.w)), el(0xba, senzaSegno(pv.h)), ...(c ? [el(0x55b0, el(0x55b1, u8(c.m)), el(0x55b9, u8(c.pieni ? 2 : 1)), el(0x55ba, u8(c.t)), el(0x55bb, u8(c.p)))] : [])))] : []),
      ...(pa ? [el(0xae, el(0xd7, u8(pv ? 2 : 1)), el(0x73c5, u8(2)), el(0x83, u8(2)), el(0x9c, u8(0)), el(0x86, lettere('A_OPUS')), ...(d ? [el(0x63a2, d)] : []), el(0x56aa, senzaSegno(Math.round((salto / 48_000) * 1e9))), el(0x56bb, senzaSegno(80_000_000)), el(0xe1, el(0xb5, virgola(pa.frequenza)), el(0x9f, u8(pa.canali))))] : []));
    // L'elenco iniziale dice dove stanno gli altri: gli indirizzi si scrivono sempre su otto byte, così la sua misura è nota prima
    const cerca = (dove: readonly [number, number][]): Byte => el(0x114d9b74, ...dove.map(([id, x]) => el(0x4dbb, el(0x53ab, num(id, 4)), el(0x53ac, num(x, 8))))), L = cerca([[0x1549a966, 0], [0x1654ae6b, 0], [0x1c53bb6b, 0]]).length, testa = L + info.length + piste.length;
    const indice = el(0x1c53bb6b, ...this.tappe.map((x) => el(0xbb, el(0xb3, senzaSegno(x.t)), el(0xb7, el(0xf7, u8(1)), el(0xf1, senzaSegno(testa + x.dove)))))), inizio = unisci([cerca([[0x1549a966, L], [0x1654ae6b, L + info.length], [0x1c53bb6b, testa + this.corpo.lungo]]), info, piste]);
    const ebml = el(0x1a45dfa3, el(0x4286, u8(1)), el(0x42f7, u8(1)), el(0x42f2, u8(4)), el(0x42f3, u8(8)), el(0x4282, lettere('webm')), el(0x4287, u8(4)), el(0x4285, u8(2)));
    return new Blob([ebml, num(0x18538067, 4), lunghezza(testa + this.corpo.lungo + indice.length), inizio, ...this.corpo.pezzi(), indice] as BlobPart[], { type: pv ? 'video/webm' : 'audio/webm' });
  }
}
export const scrittore = (c: Contenitore, pv: PistaVideo | null, pa: PistaAudio | null): Scrittore => (c === 'mp4' ? new ScrittoreMp4(pv, pa) : new ScrittoreWebm(pv, pa));
