// Esportazioni: immagini singole, sequenze, PDF, foglio riassuntivo della storia, pannelli, video.
import { ingombro } from '../disegno/elementi.ts';
import { matriceDi } from '../disegno/contorno.ts';
import { preparaQuadri } from '../disegno/foto.ts';
import { componi, scrivi } from '../disegno/testo.ts';
import { creaTela, type Contesto, type Tela } from '../disegno/tela.ts';
import { ErroreImmagine, inBlob, perEsportare } from '../dati/risorse.ts';
import { risorseDi } from '../dati/progetti.ts';
import { trasformato } from '../nucleo/geometria.ts';
import type { ElFoto, Pagina, ProfiloEsportazione, TracciaAudio } from '../nucleo/tipi.ts';
import { creaPagina, stileTesto } from '../nucleo/valori.ts';
import { apriSuoni, orario, Suonatore } from './audio.ts';
import type { Contenitore } from './contenitori.ts';
import { componiFilmato, piani } from './filmato.ts';
import { ScrittoreGif } from './gif.ts';
import { creaPdf, type PaginaPdf } from './pdf.ts';
import { assicuraFont, rendiPagina, type Resa } from './rendi.ts';
import { disegnaSequenza, programma, type Scena } from './sequenza.ts';
import { foglioPer, scriviPunti } from './stampa.ts';
import { conDurata } from './webm.ts';

export type Avanti = (fatto: number, tot: number) => void;

/** Ciò che non è andato come chiesto: chi esporta lo deve sapere, qualunque sia il formato. */
export interface Note { ridotta: boolean; mancano: number }
const segna = (n: Note | undefined, r: Pick<Resa, 'ridotta' | 'mancano'>): void => { if (n) { n.ridotta ||= r.ridotta; n.mancano += r.mancano.length; } };

const mimeDi = (f: 'png' | 'jpeg'): string => (f === 'png' ? 'image/png' : 'image/jpeg');

export async function esportaImmagine(p: Pagina, prof: ProfiloEsportazione, trasparente = false): Promise<{ blob: Blob; resa: Omit<Resa, 'tela'>; w: number; h: number }> {
  const f = prof.formato === 'png' ? 'png' : 'jpeg', { tela, ...resa } = await rendiPagina(p, prof, { trasparente: trasparente && f === 'png' }), w = tela.width, h = tela.height;
  try { const b = await inBlob(tela, mimeDi(f), prof.qualita / 100); return { blob: prof.stampa ? await scriviPunti(b, Math.round((prof.stampa.punti * w) / resa.piena)) : b, resa, w, h }; } finally { tela.width = 0; }
}

export async function esportaPdf(pagine: readonly Pagina[], prof: ProfiloEsportazione, titolo: string, avanti?: Avanti, note?: Note): Promise<Blob> {
  const fogli: PaginaPdf[] = [];
  for (const [i, p] of pagine.entries()) {
    const k = Math.min(1, 2600 / Math.max(p.w, p.h)) * Math.max(1, 2200 / Math.max(p.w, p.h)); // circa 270 punti per pollice su un A4
    const { tela, ...resa } = await rendiPagina(p, prof.stampa ? { ...prof, adatta: prof.adatta === 'riempi' ? 'riempi' : 'contieni' } : { w: Math.round(p.w * k), h: Math.round(p.h * k), adatta: 'contieni', colore: prof.colore || '#ffffff' }), b = await inBlob(tela, 'image/jpeg', Math.max(0.6, prof.qualita / 100));
    segna(note, resa); fogli.push({ jpeg: new Uint8Array(await b.arrayBuffer()), w: tela.width, h: tela.height, ...(prof.stampa ? { foglio: foglioPer(prof.stampa.foglio, p) } : {}) }); tela.width = 0;
    avanti?.(i + 1, pagine.length);
  }
  return new Blob(creaPdf(fogli, titolo) as BlobPart[], { type: 'application/pdf' });
}

/** Tutte le scene di una storia in un'unica immagine, con numero, titolo e, se richiesto, le note. */
export async function foglioStoria(pagine: readonly Pagina[], titolo: string, conNote: boolean, avanti?: Avanti, note?: Note): Promise<Blob> {
  await assicuraFont(pagine);
  const n = pagine.length, col = n <= 2 ? n : n <= 6 ? 3 : 4, righe = Math.ceil(n / col), W = 640, H = Math.round(Math.max(...pagine.map((p) => (W * p.h) / p.w))), hh = Math.min(H, 860), nota = 108, bordo = 60, testa = 130;
  const { tela, g } = creaTela(bordo * 2 + col * W + (col - 1) * 36, testa + righe * (hh + nota) + bordo);
  g.fillStyle = '#efe7d8'; g.fillRect(0, 0, tela.width, tela.height);
  const c: Contesto = { g, k: 1, pagina: creaPagina(), risorse: { immagine: () => null, maschera: () => null }, tempo: 0, animato: false, finale: true }, st = stileTesto('permanent-marker-400', 52, '#2b3353'), sn = stileTesto('patrick-hand-400', 28, '#2b3353', { interlinea: 1.15 });
  scrivi(c, componi(titolo, st, tela.width - bordo * 2), st, bordo, 34, tela.width - bordo * 2, 'sinistra');
  for (const [i, p] of pagine.entries()) {
    const x = bordo + (i % col) * (W + 36), y = testa + Math.floor(i / col) * (hh + nota), r = await rendiPagina(p, { w: W, h: hh, adatta: 'contieni', colore: '#1b2238' });
    g.save(); g.shadowColor = 'rgba(20,24,44,.35)'; g.shadowBlur = 16; g.shadowOffsetY = 5; g.drawImage(r.tela, x, y, W, hh); g.restore(); r.tela.width = 0; segna(note, r);
    const t = componi(`${i + 1}. ${p.nome}${conNote && p.note ? ` — ${p.note}` : ''}`, sn, W), righeMax = 2; t.righe.length = Math.min(t.righe.length, righeMax);
    scrivi(c, t, sn, x, y + hh + 14, W, 'sinistra');
    avanti?.(i + 1, n);
  }
  try { return await inBlob(tela, 'image/png'); } finally { tela.width = 0; }
}

/** Ogni pannello di una tavola come immagine a sé, con tutto ciò che gli sta sopra. */
export async function esportaPannelli(p: Pagina, prof: ProfiloEsportazione, note?: Note): Promise<{ nome: string; blob: Blob }[]> {
  const foto = p.elementi.filter((e): e is ElFoto => e.tipo === 'foto' && e.visibile).sort((a, b) => (Math.abs(a.y - b.y) > Math.min(a.h, b.h) * 0.5 ? a.y - b.y : a.x - b.x)), resa = await rendiPagina(p, { ...prof, adatta: 'originale', w: 0, h: 0 }), { tela, disposizione: d } = resa, fuori: { nome: string; blob: Blob }[] = [];
  segna(note, resa);
  for (const [i, f] of foto.entries()) {
    const r = trasformato(ingombro(f, p), matriceDi(f)), x = Math.max(0, Math.round(r.x * d.k)), y = Math.max(0, Math.round(r.y * d.k)), w = Math.min(tela.width - x, Math.round(r.w * d.k)), h = Math.min(tela.height - y, Math.round(r.h * d.k));
    if (w < 2 || h < 2) continue;
    const t = creaTela(w, h); t.g.drawImage(tela, x, y, w, h, 0, 0, w, h);
    fuori.push({ nome: `pannello_${String(i + 1).padStart(2, '0')}`, blob: await inBlob(t.tela, mimeDi(prof.formato === 'png' ? 'png' : 'jpeg'), prof.qualita / 100) }); t.tela.width = 0;
  }
  tela.width = 0;
  return fuori;
}

// ── Video, GIF e fotogrammi ─────────────────────────────────────────────────────────────────────────────────

const TIPI_VIDEO = ['video/mp4;codecs=avc1.42E01F', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'], CON_SUONI = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/mp4;codecs=avc1.42E01F,opus', 'video/webm'];
/** Primo formato video che il browser sa registrare, o null se non può farlo. */
export function tipoVideo(suoni = false): string | null { return typeof MediaRecorder === 'undefined' || !('captureStream' in HTMLCanvasElement.prototype) ? null : (suoni ? CON_SUONI : TIPI_VIDEO).find((t) => MediaRecorder.isTypeSupported(t)) ?? null; }

export interface OpzioniFilmato { lato: number; /** Quanto dura una scena sola. */ secondi?: number; fps?: number; avanti?: Avanti; ferma?: AbortSignal; note?: Note }
/** Le scene da riprendere e la misura del filmato, con i lati pari che i formati video vogliono. */
function filmato(pagine: readonly Pagina[], o: OpzioniFilmato): { scene: Scena[]; durata: number; w: number; h: number } {
  const una = pagine.length === 1 && o.secondi ? [{ ...pagine[0]!, durata: o.secondi }] : pagine, p = pagine[0]!, k = o.lato / Math.max(p.w, p.h); return { ...programma(una), w: Math.round((p.w * k) / 2) * 2, h: Math.round((p.h * k) / 2) * 2 };
}
const flusso = (w: number, h: number, fps: number): number => Math.min(16e6, w * h * fps * 0.16);
/** Quanto può pesare al massimo, in byte: serve a dirlo prima di cominciare. */
export function pesoVideo(pagine: readonly Pagina[], o: { lato: number; secondi?: number; fps?: number; suoni?: boolean }): number { const f = filmato(pagine, o); return ((flusso(f.w, f.h, o.fps ?? 30) + (o.suoni ? 128_000 : 0)) / 8) * f.durata; }

export interface FormatoVideo { in: Contenitore; /** Vero se il browser sa solo registrare: dieci secondi di video ne richiedono dieci, con l'app davanti. */ dalVivo: boolean; /** MP4 con i suoni in Opus: i browser e VLC lo aprono, molti altri lettori no. */ raro: boolean }
/** I tipi di file video che si possono fare qui, dal più adatto a girare ovunque. */
export async function formatiVideo(pagine: readonly Pagina[], o: { lato: number; secondi?: number; suoni: boolean }): Promise<FormatoVideo[]> {
  const f = filmato(pagine, o), l: FormatoVideo[] = (await piani(f.w, f.h, 30, flusso(f.w, f.h, 30), o.suoni)).map((p) => ({ in: p.in, dalVivo: false, raro: p.in === 'mp4' && p.audio?.codec === 'opus' })), vivo = tipoVideo(o.suoni) ?? tipoVideo(), quale = vivo?.startsWith('video/mp4') ? 'mp4' : 'webm';
  if (vivo && !l.some((x) => x.in === quale)) l.push({ in: quale, dalVivo: true, raro: false }); return l;
}

type FilmatoSonoro = OpzioniFilmato & { audio?: readonly TracciaAudio[] | undefined; /** Il tipo di file scelto; se non si può fare, il primo che si può. */ tipo?: Contenitore | undefined; /** Riceve gli intoppi superati da soli, per il report. */ intoppo?: (e: unknown) => void };
/** Il progetto come video, suoni compresi: si disegna fotogramma per fotogramma su una tela nascosta. Se il browser non sa comprimere da sé, si registra in tempo reale. */
export async function esportaVideo(pagine: readonly Pagina[], o: FilmatoSonoro): Promise<{ blob: Blob; estensione: Contenitore }> {
  const { scene, durata, w, h } = filmato(pagine, o), posti = orario(o.audio ?? [], scene, durata), fps = o.fps ?? 30, tutti = await piani(w, h, fps, flusso(w, h, fps), posti.length > 0), l = [...tutti.filter((p) => p.in === o.tipo), ...tutti.filter((p) => p.in !== o.tipo)], vivo = tipoVideo(posti.length > 0);
  if (!l.length || (o.tipo && l[0]!.in !== o.tipo && vivo?.startsWith(`video/${o.tipo}`))) return registra(pagine, o);
  await assicuraFont(pagine); const ids = risorseDi(pagine), risorse = await perEsportare(ids.immagini, ids.maschere), { tela, g } = creaTela(w, h);
  try {
    await preparaQuadri(pagine, risorse); const { suoni, mancano } = await apriSuoni(posti); segna(o.note, { ridotta: false, mancano });
    const parte = async (da: number, quanto: number): Promise<AudioBuffer> => { const c = new OfflineAudioContext(2, Math.max(1, Math.round(quanto * 48_000)), 48_000); new Suonatore(c, c.destination, posti, suoni).parti(da, 0); return c.startRendering(); };
    for (const [i, piano] of l.entries()) {
      try { return { blob: await componiFilmato({ tela, durata, fps, piano, disegna: (t) => disegnaSequenza(g, w, h, scene, t, risorse, { animato: true, finale: true, esatto: true }), suoni: piano.audio ? parte : undefined, avanti: o.avanti, ferma: o.ferma }), estensione: piano.in }; } catch (e) { if (o.ferma?.aborted) throw new DOMException('Annullato', 'AbortError'); o.intoppo?.(e); if (i === l.length - 1 && !vivo) throw new ErroreImmagine('Il video non si è formato. Prova con una misura più piccola.'); }
    }
  } finally { segna(o.note, { ridotta: false, mancano: [...risorse.mancano] }); risorse.libera(); tela.width = 0; }
  return registra(pagine, o); // i codificatori hanno detto di sì e poi si sono fermati: resta la registrazione
}

/** La strada di riserva: registra la tela mentre la storia scorre. In tempo reale, e con l'app davanti. */
async function registra(pagine: readonly Pagina[], o: FilmatoSonoro): Promise<{ blob: Blob; estensione: Contenitore }> {
  const { scene, durata, w, h } = filmato(pagine, o), posti = orario(o.audio ?? [], scene, durata), mime = tipoVideo(posti.length > 0) ?? (posti.length ? tipoVideo() : null), fps = o.fps ?? 30;
  if (!mime) throw new ErroreImmagine('Questo browser non sa registrare video. Prova con Chrome o Edge.');
  await assicuraFont(pagine);
  const ids = risorseDi(pagine), risorse = await perEsportare(ids.immagini, ids.maschere), { tela, g } = creaTela(w, h), ctx = posti.length ? new AudioContext() : null;
  try {
    await preparaQuadri(pagine, risorse);
    disegnaSequenza(g, w, h, scene, 0, risorse, { animato: true, finale: true, esatto: true });
    const ripresa = (tela as HTMLCanvasElement & { captureStream(f?: number): MediaStream }).captureStream(fps); let suonatore: Suonatore | null = null;
    if (ctx) { const { suoni, mancano } = await apriSuoni(posti), via = ctx.createMediaStreamDestination(); segna(o.note, { ridotta: false, mancano }); suonatore = new Suonatore(ctx, via, posti, suoni); for (const x of via.stream.getAudioTracks()) ripresa.addTrack(x); await ctx.resume(); }
    const r = new MediaRecorder(ripresa, { mimeType: mime, videoBitsPerSecond: flusso(w, h, fps), ...(ctx ? { audioBitsPerSecond: 128_000 } : {}) }), pezzi: Blob[] = []; let guasto = false;
    r.ondataavailable = (e) => { if (e.data.size) pezzi.push(e.data); };
    const finito = new Promise<void>((si, no) => { r.onstop = () => si(); r.onerror = () => { guasto = true; no(new ErroreImmagine('La registrazione del video si è interrotta. Prova con una misura più piccola.')); }; }); finito.catch(() => { /* si legge sotto */ });
    r.start(500); suonatore?.parti(0, ctx!.currentTime);
    const t0 = performance.now();
    await new Promise<void>((si) => {
      const passo = (): void => { const t = (performance.now() - t0) / 1000; if (t >= durata || o.ferma?.aborted || guasto) { si(); return; } disegnaSequenza(g, w, h, scene, t, risorse, { animato: true, finale: true, esatto: true }); o.avanti?.(Math.min(t, durata), durata); setTimeout(passo, Math.max(0, 1000 / fps - 4)); };
      passo();
    });
    suonatore?.ferma(); if (r.state !== 'inactive') r.stop(); await finito; for (const x of ripresa.getTracks()) x.stop();
    if (o.ferma?.aborted) throw new DOMException('Annullato', 'AbortError');
    const film = new Blob(pezzi, { type: mime.split(';')[0]! }), mp4 = mime.startsWith('video/mp4'); return { blob: mp4 ? film : await conDurata(film, durata * 1000), estensione: mp4 ? 'mp4' : 'webm' };
  } finally { segna(o.note, { ridotta: false, mancano: [...risorse.mancano] }); risorse.libera(); tela.width = 0; void ctx?.close().catch(() => {}); }
}

/** Disegna i fotogrammi uno per uno, senza fretta: qui il tempo lo decide il conto, non l'orologio. */
async function fotogrammi(pagine: readonly Pagina[], o: OpzioniFilmato & { fps: number }, uno: (tela: Tela, g: CanvasRenderingContext2D, i: number, tot: number) => void | Promise<void>): Promise<{ w: number; h: number }> {
  await assicuraFont(pagine); const { scene, durata, w, h } = filmato(pagine, o), ids = risorseDi(pagine), risorse = await perEsportare(ids.immagini, ids.maschere), { tela, g } = creaTela(w, h), tot = Math.max(1, Math.round(durata * o.fps));
  try { await preparaQuadri(pagine, risorse); for (let i = 0; i < tot; i++) { o.ferma?.throwIfAborted(); disegnaSequenza(g, w, h, scene, i / o.fps, risorse, { animato: true, finale: true, esatto: true }); await uno(tela, g as CanvasRenderingContext2D, i, tot); o.avanti?.(i + 1, tot); await new Promise((si) => setTimeout(si)); } return { w, h }; } finally { segna(o.note, { ridotta: false, mancano: [...risorse.mancano] }); risorse.libera(); tela.width = 0; }
}

/** GIF animata, senza suoni. Il formato conta il tempo in centesimi di secondo. */
export async function esportaGif(pagine: readonly Pagina[], o: OpzioniFilmato & { fps: number }): Promise<Blob> {
  let s: ScrittoreGif | null = null; const cento = 100 / o.fps; let resto = 0;
  await fotogrammi(pagine, o, (tela, g) => { s ??= new ScrittoreGif(tela.width, tela.height); const v = cento + resto, c = Math.max(2, Math.round(v)); resto = v - c; s.aggiungi(g.getImageData(0, 0, tela.width, tela.height).data, c); });
  return new Blob(s!.fine() as BlobPart[], { type: 'image/gif' });
}

/** Ogni fotogramma come immagine a sé, per chi monta il video con un altro programma. */
export async function esportaFotogrammi(pagine: readonly Pagina[], o: OpzioniFilmato & { fps: number; formato: 'png' | 'jpeg' }): Promise<{ nome: string; blob: Blob }[]> {
  const l: { nome: string; blob: Blob }[] = [];
  await fotogrammi(pagine, o, async (tela, _, i, tot) => { l.push({ nome: String(i + 1).padStart(Math.max(4, String(tot).length), '0'), blob: await inBlob(tela, mimeDi(o.formato), 0.92) }); });
  return l;
}

export type { Tela };
