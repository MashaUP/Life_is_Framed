// Foto, maschere e immagini: importazione, memoria e anteprime. L'originale resta sempre intatto nell'archivio;
// l'editor lavora su una copia ridotta e l'esportazione torna all'originale.
import { comprimi, espandi, misuraMaschera, type Maschera } from '../maschere/maschera.ts';
import type { Pixel } from '../maschere/guidata.ts';
import { blocchiExif, integrita, togliPosizione } from '../immagini/controllo.ts';
import { dataDa, dataScatto } from '../immagini/exif.ts';
import { daHeic, eHeic } from '../immagini/heic.ts';
import { quandoDipinta } from '../immagini/quadri.ts';
import { nuovoId } from '../nucleo/id.ts';
import type { Id, Risorsa, TipoRisorsa } from '../nucleo/tipi.ts';
import { creaTela, type Fornitore, type Immagine, type Tela } from '../disegno/tela.ts';
import { metti, prendi, traduciErrore } from './db.ts';

const pocaMemoria = typeof navigator !== 'undefined' && ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4;
/** Lato lungo delle anteprime usate nell'editor. */
export const LATO_ANTEPRIMA = pocaMemoria ? 1600 : 2048;
const LATO_MINI = 480;

export class ErroreImmagine extends Error {}

const prestate = new Map<Id, Risorsa>();
/** Immagini di un pacchetto che si guarda prima di importarlo: si leggono da qui, senza scrivere niente nell'archivio. Restituisce come smettere. */
export function presta(l: readonly Risorsa[]): () => void {
  for (const r of l) { prestate.set(r.id, r); mancanti.delete(r.id); }
  return () => { for (const r of l) if (prestate.delete(r.id)) void prendi('risorse', r.id).then((x) => { if (!x) dimentica(r.id); }).catch(() => {}); };
}

/** Le immagini d'esempio viaggiano con l'app: si citano come «demo:nome» e non occupano posto nell'archivio. */
async function leggi(id: Id): Promise<Risorsa | undefined> {
  const d = /^demo:([a-z0-9-]+)$/.exec(id)?.[1];
  if (!d) return (await prendi('risorse', id)) ?? prestate.get(id);
  const m = d.startsWith('maschera'), r = await fetch(new URL(`demo/${d}.${m ? 'lfm' : 'jpg'}`, document.baseURI)).catch(() => null);
  if (!r?.ok) return undefined;
  const blob = await r.blob();
  return { id, tipo: m ? 'maschera' : 'foto', nome: d, mime: blob.type, w: 0, h: 0, byte: blob.size, creato: 0, scatto: '', blob };
}

/** Apre un'immagine rispettando l'orientamento scritto dalla fotocamera. */
export async function apriImmagine(b: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if (!/svg/.test(b.type)) { try { return await createImageBitmap(b, { imageOrientation: 'from-image' }); } catch { /* si prova con <img>, che legge qualche formato in più */ } }
  const url = URL.createObjectURL(b);
  try {
    const i = new Image();
    i.decoding = 'async'; i.src = url;
    await i.decode();
    return i;
  } catch { throw new ErroreImmagine('Questo file non è un’immagine leggibile. Usa JPEG, PNG, WebP o HEIC.'); } finally { setTimeout(() => URL.revokeObjectURL(url), 4000); }
}

export function riduciTela(img: Immagine, lato: number): Tela {
  const w0 = img.width || 1024, h0 = img.height || 1024, k = Math.min(1, lato / Math.max(w0, h0));
  let w = Math.max(1, Math.round(w0 * k)), h = Math.max(1, Math.round(h0 * k)), da: Immagine = img, dw = w0, dh = h0;
  // Si dimezza un passo alla volta: riducendo troppo in un colpo solo i dettagli fini sfarfallano.
  while (dw > w * 2.2) { const t = creaTela(Math.round(dw / 2), Math.round(dh / 2)); t.g.imageSmoothingQuality = 'high'; t.g.drawImage(da, 0, 0, t.tela.width, t.tela.height); da = t.tela; dw = t.tela.width; dh = t.tela.height; }
  w = Math.max(1, w); h = Math.max(1, h);
  const { tela, g } = creaTela(w, h);
  g.imageSmoothingQuality = 'high'; g.drawImage(da, 0, 0, w, h);
  return tela;
}

export const inBlob = (t: Tela, tipo = 'image/jpeg', q = 0.86): Promise<Blob> => new Promise((si, no) => { t.toBlob((b) => (b ? si(b) : no(new ErroreImmagine('Memoria insufficiente per creare l’immagine.'))), tipo, q); });

/** Vero per la famiglia di file a cui appartengono HEIC e AVIF. */
const testaFtyp = (b: Uint8Array): boolean => b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70;

export interface Importata { risorsa: Risorsa; w: number; h: number; /** Vero se il file finisce prima del previsto: una parte della foto può mancare. */ incompleta: boolean }

/** Importa un'immagine scelta dall'utente. Controlla che si apra davvero, conserva l'originale e prepara la copia piccola. */
export async function importaImmagine(file: Blob, nome: string, tipo: TipoRisorsa = 'foto'): Promise<Importata> {
  if (!file.size) throw new ErroreImmagine('Il file è vuoto.');
  if (file.size > 150 * 1024 * 1024) throw new ErroreImmagine('Il file supera i 150 MB.');
  const byte = new Uint8Array(await file.arrayBuffer()), stato = integrita(byte), heic = eHeic(byte), scattoFuori = testaFtyp(byte) ? dataDa(byte, blocchiExif(byte)) : '';
  if (stato === 'rotta') throw new ErroreImmagine('Il file è rovinato: dentro non c’è nessuna immagine.');
  // La posizione scritta dal telefono si toglie subito: così non può finire per sbaglio in un backup o in un progetto condiviso.
  if (heic) file = await daHeic(byte).catch((e: unknown) => { const m = (e as Error).message; throw new ErroreImmagine(m === 'rete' ? 'Per aprire le foto HEIC serve un lettore da 1,5 MB che si scarica una volta sola: controlla la connessione e riprova.' : m === 'memoria' ? 'Questa foto HEIC è troppo grande per la memoria di questo dispositivo.' : 'Questa foto HEIC non si apre: potrebbe essere rovinata.'); });
  else if (togliPosizione(byte)) file = new Blob([byte], { type: file.type });
  const img = await apriImmagine(file);
  let w = img.width, h = img.height, blob: Blob = file;
  if (/svg/.test(file.type)) { // i disegni SVG si trasformano in PNG: niente script e misure certe
    const k = 1200 / Math.max(w || 1, h || 1), t = creaTela((w || 300) * k, (h || 300) * k);
    t.g.drawImage(img, 0, 0, t.tela.width, t.tela.height); blob = await inBlob(t.tela, 'image/png'); w = t.tela.width; h = t.tela.height;
  }
  if (w < 2 || h < 2) throw new ErroreImmagine('L’immagine è troppo piccola.');
  if (w * h > 200e6) throw new ErroreImmagine(`L’immagine è troppo grande (${Math.round((w * h) / 1e6)} megapixel): riducila sotto i 200.`);
  const ante = riduciTela(img, LATO_ANTEPRIMA), conAlfa = blob.type === 'image/png' || blob.type === 'image/webp';
  const mini = Math.max(w, h) > LATO_MINI ? await inBlob(riduciTela(ante, LATO_MINI), conAlfa ? 'image/png' : 'image/jpeg', 0.8) : undefined; // se è già piccola basta l'originale
  const scatto = scattoFuori || (file.type === 'image/jpeg' || file.type === 'image/jpg' ? dataScatto(byte) : '');
  const risorsa: Risorsa = { id: nuovoId(tipo), tipo, nome: nome.replace(/\.[a-z0-9]{2,5}$/i, '').slice(0, 120), mime: blob.type || 'image/png', w, h, byte: blob.size, creato: Date.now(), scatto, blob, ...(mini ? { mini } : {}) };
  await metti('risorse', risorsa);
  if ('close' in img) img.close();
  anteprime.set(risorsa.id, ante);
  return { risorsa, w, h, incompleta: stato === 'tagliata' };
}

/** Salva un'immagine prodotta dall'app (ritagli, istantanee, miniature). */
export async function salvaTela(t: Tela, tipo: TipoRisorsa, nome: string, mime = 'image/png', id = nuovoId(tipo)): Promise<Risorsa> {
  const blob = await inBlob(t, mime, 0.9), mini = tipo === 'miniatura' || Math.max(t.width, t.height) <= LATO_MINI ? undefined : await inBlob(riduciTela(t, LATO_MINI), mime, 0.82);
  const r: Risorsa = { id, tipo, nome, mime, w: t.width, h: t.height, byte: blob.size, creato: Date.now(), scatto: '', blob, ...(mini ? { mini } : {}) };
  await metti('risorse', r);
  if (tipo !== 'miniatura') anteprime.set(id, riduciTela(t, LATO_ANTEPRIMA));
  indirizzi.delete(id); mancanti.delete(id);
  return r;
}

// ── Memoria per l'editor ────────────────────────────────────────────────────────────────────────────────────

const anteprime = new Map<Id, Tela>(), maschere = new Map<Id, Maschera>(), inArrivo = new Set<Id>(), mancanti = new Set<Id>(), inScrittura = new Set<Promise<void>>();
const pronti = new Set<() => void>();
/** Avvisa quando arriva un'immagine o una maschera che il disegnatore aspettava. */
export const quandoPronta = (f: () => void): (() => void) => { pronti.add(f); return () => { pronti.delete(f); }; };
const annuncia = (): void => { for (const f of pronti) f(); };
quandoDipinta(annuncia); // anche un quadro finito è qualcosa che il disegnatore aspettava

async function carica(id: Id): Promise<void> {
  inArrivo.add(id);
  try {
    const r = await leggi(id);
    if (!r) mancanti.add(id);
    else if (r.tipo === 'maschera') { maschere.set(id, espandi(new Uint8Array(await r.blob.arrayBuffer()))); limita(maschere, 40); } else { const i = await apriImmagine(r.blob); anteprime.set(id, riduciTela(i, LATO_ANTEPRIMA)); if ('close' in i) i.close(); limita(anteprime, pocaMemoria ? 8 : 22); }
  } catch { mancanti.add(id); } finally { inArrivo.delete(id); annuncia(); }
}

function limita<T>(m: Map<Id, T>, max: number): void { while (m.size > max) { const k = m.keys().next().value; if (k === undefined) break; const v = m.get(k); m.delete(k); if (v && typeof HTMLCanvasElement !== 'undefined' && v instanceof HTMLCanvasElement) v.width = 0; } }

function chiedi<T>(m: Map<Id, T>, id: Id | null): T | null {
  if (!id) return null;
  const v = m.get(id);
  if (v) { m.delete(id); m.set(id, v); return v; } // l'uso recente lo tiene in memoria
  if (!inArrivo.has(id) && !mancanti.has(id)) void carica(id);
  return null;
}

export const perEditor: Fornitore = { immagine: (id) => chiedi(anteprime, id), maschera: (id) => chiedi(maschere, id) };
// Guardando da vicino la copia da 2048 pixel non basta: si aprono gli originali, solo quelli che si vedono e solo finché ci stanno.
const vicine = new Map<Id, { img: Immagine; usata: number }>(), apro = new Set<Id>(), lasciate = new Set<Id>(), TETTO_VICINE = pocaMemoria ? 16e6 : 64e6; let giro = 0;
const chiudiImmagine = (i: Immagine): void => { if ('close' in i) i.close(); };
/** Da chiamare prima di ogni disegno da vicino: chi non è servito nell'ultimo può lasciare il posto. */
export const guardaVicino = (): void => { giro++; };
export const lasciaVicine = (): void => { for (const x of vicine.values()) chiudiImmagine(x.img); vicine.clear(); lasciate.clear(); };
async function apriVicina(id: Id): Promise<void> {
  apro.add(id);
  try {
    const r = await leggi(id), punti = (r?.w ?? 0) * (r?.h ?? 0); if (!r || !punti || punti > TETTO_VICINE) { lasciate.add(id); return; }
    let presi = [...vicine.values()].reduce((s, x) => s + x.img.width * x.img.height, 0);
    for (const [k, x] of [...vicine].sort((a, b) => a[1].usata - b[1].usata)) { if (presi + punti <= TETTO_VICINE) break; if (x.usata >= giro) continue; vicine.delete(k); presi -= x.img.width * x.img.height; chiudiImmagine(x.img); }
    if (presi + punti > TETTO_VICINE) { lasciate.add(id); return; } // non ci sta insieme alle altre che si vedono: per lei resta la copia
    vicine.set(id, { img: await apriImmagine(r.blob), usata: giro }); annuncia();
  } catch { lasciate.add(id); } finally { apro.delete(id); }
}
/** Come «perEditor», ma con le foto originali appena sono pronte. */
export const perVicino: Fornitore = {
  immagine: (id) => { const v = id ? vicine.get(id) : undefined; if (v) { v.usata = giro; return v.img; } const p = perEditor.immagine(id); if (id && p && Math.max(p.width, p.height) >= LATO_ANTEPRIMA && !apro.has(id) && !lasciate.has(id)) void apriVicina(id); return p; },
  maschera: (id) => chiedi(maschere, id),
};
/** Vero se una risorsa citata da un progetto non c'è più nell'archivio. */
export const eMancante = (id: Id | null): boolean => !!id && mancanti.has(id);

/** Registra una maschera nuova: l'identificativo è subito utilizzabile, la scrittura avviene in sottofondo. */
export function registraMaschera(m: Maschera): Id {
  const id = nuovoId('maschera'), d = comprimi(m), blob = new Blob([d as BlobPart], { type: 'application/x-lfm' });
  maschere.set(id, m); limita(maschere, 40);
  const p = metti('risorse', { id, tipo: 'maschera', nome: '', mime: blob.type, w: m.w, h: m.h, byte: blob.size, creato: Date.now(), scatto: '', blob }).finally(() => { inScrittura.delete(p); });
  inScrittura.add(p); p.catch(() => { /* l'errore emerge da attendiScritture */ });
  return id;
}

/** Aspetta che le maschere siano al sicuro: va chiamata prima di salvare il progetto che le cita. */
export async function attendiScritture(): Promise<void> { try { await Promise.all([...inScrittura]); } catch (e) { throw traduciErrore(e); } }

export async function prendiMaschera(id: Id): Promise<Maschera | null> {
  const m = maschere.get(id);
  if (m) return m;
  await carica(id);
  return maschere.get(id) ?? null;
}

const pixel = new Map<Id, Pixel>();
/** Pixel della foto alla risoluzione delle maschere, per bacchetta, lazo magnetico e ritaglio guidato. */
export async function pixelFoto(id: Id, w: number, h: number): Promise<Pixel> {
  const c = pixel.get(id);
  if (c) return c;
  const r = await leggi(id);
  if (!r) throw new ErroreImmagine('La foto non c’è più nell’archivio.');
  const img = await apriImmagine(r.blob), m = misuraMaschera(w, h), { tela, g } = creaTela(m.w, m.h);
  g.imageSmoothingQuality = 'high'; g.drawImage(riduciTela(img, Math.max(m.w, m.h)), 0, 0, m.w, m.h);
  const p = { w: m.w, h: m.h, dati: g.getImageData(0, 0, m.w, m.h).data };
  tela.width = 0; if ('close' in img) img.close();
  pixel.clear(); pixel.set(id, p); // una foto per volta: sono 7 MB
  return p;
}

// ── Risorse a piena risoluzione, per esportare ──────────────────────────────────────────────────────────────

export interface FornitorePieno extends Fornitore { libera(): void; /** Ciò che il disegno ha chiesto e non ha avuto: si legge dopo aver disegnato. Conta anche quello che nessuno aveva messo in elenco. */ mancano: ReadonlySet<Id> }

export async function perEsportare(immagini: readonly Id[], masch: readonly Id[]): Promise<FornitorePieno> {
  const i = new Map<Id, Immagine>(), m = new Map<Id, Maschera>(), mancano = new Set<Id>(), da = <T>(l: Map<Id, T>, id: Id | null): T | null => { if (!id) return null; const x = l.get(id); if (!x) mancano.add(id); return x ?? null; };
  for (const id of new Set(immagini)) { const r = await leggi(id); if (r) try { i.set(id, await apriImmagine(r.blob)); } catch { /* se il disegno la chiede risulta mancante */ } }
  for (const id of new Set(masch)) { const x = await prendiMaschera(id); if (x) m.set(id, x); }
  return { mancano, immagine: (id) => da(i, id), maschera: (id) => da(m, id), libera: () => { for (const x of i.values()) if ('close' in x) x.close(); i.clear(); m.clear(); } };
}

// ── Indirizzi per <img> ─────────────────────────────────────────────────────────────────────────────────────

const indirizzi = new Map<Id, Promise<string>>();
/** Indirizzo temporaneo della copia piccola (o dell'originale) di un'immagine. */
export function indirizzo(id: Id, intera = false): Promise<string> {
  const k = intera ? `${id}#` : id;
  let p = indirizzi.get(k);
  if (!p) {
    p = leggi(id).then((r) => { if (!r) throw new ErroreImmagine('Immagine mancante'); return URL.createObjectURL(intera ? r.blob : r.mini ?? r.blob); });
    p.catch(() => indirizzi.delete(k));
    indirizzi.set(k, p);
  }
  return p;
}
export function dimentica(id: Id): void { for (const k of [id, `${id}#`]) { const p = indirizzi.get(k); if (p) { void p.then((u) => URL.revokeObjectURL(u)).catch(() => {}); indirizzi.delete(k); } } anteprime.delete(id); maschere.delete(id); mancanti.delete(id); pixel.delete(id); }
