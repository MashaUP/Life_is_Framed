// Esportazioni: immagini singole, sequenze, PDF, foglio riassuntivo della storia, pannelli, video.
import { ingombro } from '../disegno/elementi.ts';
import { matriceDi } from '../disegno/contorno.ts';
import { componi, scrivi } from '../disegno/testo.ts';
import { creaTela, type Contesto, type Tela } from '../disegno/tela.ts';
import { ErroreImmagine, inBlob, perEsportare } from '../dati/risorse.ts';
import { risorseDi } from '../dati/progetti.ts';
import { trasformato } from '../nucleo/geometria.ts';
import type { ElFoto, Pagina, ProfiloEsportazione } from '../nucleo/tipi.ts';
import { creaPagina, stileTesto } from '../nucleo/valori.ts';
import { creaPdf } from './pdf.ts';
import { assicuraFont, rendiPagina, type Resa } from './rendi.ts';
import { disegnaSequenza, programma } from './sequenza.ts';

export type Avanti = (fatto: number, tot: number) => void;

/** Ciò che non è andato come chiesto: chi esporta lo deve sapere, qualunque sia il formato. */
export interface Note { ridotta: boolean; mancano: number }
const segna = (n: Note | undefined, r: Pick<Resa, 'ridotta' | 'mancano'>): void => { if (n) { n.ridotta ||= r.ridotta; n.mancano += r.mancano.length; } };

const mimeDi = (f: 'png' | 'jpeg'): string => (f === 'png' ? 'image/png' : 'image/jpeg');

export async function esportaImmagine(p: Pagina, prof: ProfiloEsportazione, trasparente = false): Promise<{ blob: Blob; resa: Omit<Resa, 'tela'>; w: number; h: number }> {
  const f = prof.formato === 'png' ? 'png' : 'jpeg', { tela, ...resa } = await rendiPagina(p, prof, { trasparente: trasparente && f === 'png' }), w = tela.width, h = tela.height;
  try { return { blob: await inBlob(tela, mimeDi(f), prof.qualita / 100), resa, w, h }; } finally { tela.width = 0; }
}

export async function esportaPdf(pagine: readonly Pagina[], prof: ProfiloEsportazione, titolo: string, avanti?: Avanti, note?: Note): Promise<Blob> {
  const fogli: { jpeg: Uint8Array; w: number; h: number }[] = [];
  for (const [i, p] of pagine.entries()) {
    const k = Math.min(1, 2600 / Math.max(p.w, p.h)) * Math.max(1, 2200 / Math.max(p.w, p.h)); // circa 270 punti per pollice su un A4
    const { tela, ...resa } = await rendiPagina(p, { w: Math.round(p.w * k), h: Math.round(p.h * k), adatta: 'contieni', colore: prof.colore || '#ffffff' }), b = await inBlob(tela, 'image/jpeg', Math.max(0.6, prof.qualita / 100));
    segna(note, resa); fogli.push({ jpeg: new Uint8Array(await b.arrayBuffer()), w: tela.width, h: tela.height }); tela.width = 0;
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

// ── Video ───────────────────────────────────────────────────────────────────────────────────────────────────

const TIPI_VIDEO = ['video/mp4;codecs=avc1.42E01F', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
/** Primo formato video che il browser sa registrare, o null se non può farlo. */
export function tipoVideo(): string | null { return typeof MediaRecorder === 'undefined' || !('captureStream' in HTMLCanvasElement.prototype) ? null : TIPI_VIDEO.find((t) => MediaRecorder.isTypeSupported(t)) ?? null; }

/** Registra l'anteprima animata in tempo reale: un video di dieci secondi richiede dieci secondi. */
export async function esportaVideo(pagine: readonly Pagina[], o: { lato: number; secondi?: number; fps?: number; avanti?: Avanti; ferma?: AbortSignal; note?: Note }): Promise<{ blob: Blob; estensione: 'mp4' | 'webm' }> {
  const mime = tipoVideo();
  if (!mime) throw new ErroreImmagine('Questo browser non sa registrare video. Prova con Chrome o Edge.');
  await assicuraFont(pagine);
  const una = pagine.length === 1 && o.secondi ? [{ ...pagine[0]!, durata: o.secondi }] : pagine, { scene, durata } = programma(una), p = pagine[0]!, k = o.lato / Math.max(p.w, p.h), w = Math.round((p.w * k) / 2) * 2, h = Math.round((p.h * k) / 2) * 2, fps = o.fps ?? 30;
  const ids = risorseDi(pagine), risorse = await perEsportare(ids.immagini, ids.maschere), { tela, g } = creaTela(w, h); segna(o.note, { ridotta: false, mancano: risorse.mancano });
  try {
    disegnaSequenza(g, w, h, scene, 0, risorse, { animato: true, finale: true });
    const flusso = (tela as HTMLCanvasElement & { captureStream(f?: number): MediaStream }).captureStream(fps), r = new MediaRecorder(flusso, { mimeType: mime, videoBitsPerSecond: Math.min(16e6, w * h * fps * 0.16) }), pezzi: Blob[] = [];
    r.ondataavailable = (e) => { if (e.data.size) pezzi.push(e.data); };
    const finito = new Promise<void>((si, no) => { r.onstop = () => si(); r.onerror = () => no(new ErroreImmagine('La registrazione del video si è interrotta.')); });
    r.start(500);
    const t0 = performance.now();
    await new Promise<void>((si) => {
      const passo = (): void => { const t = (performance.now() - t0) / 1000; if (t >= durata || o.ferma?.aborted) { si(); return; } disegnaSequenza(g, w, h, scene, t, risorse, { animato: true, finale: true }); o.avanti?.(Math.min(t, durata), durata); setTimeout(passo, Math.max(0, 1000 / fps - 4)); };
      passo();
    });
    r.stop(); await finito; for (const x of flusso.getTracks()) x.stop();
    if (o.ferma?.aborted) throw new DOMException('Annullato', 'AbortError');
    return { blob: new Blob(pezzi, { type: mime.split(';')[0]! }), estensione: mime.startsWith('video/mp4') ? 'mp4' : 'webm' };
  } finally { risorse.libera(); tela.width = 0; }
}

export type { Tela };
