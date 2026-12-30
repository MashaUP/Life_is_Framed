// Progetti: salvataggio sicuro, versioni precedenti, copie, migrazioni e pulizia delle risorse che nessuno usa più.
import { nuovoId } from '../nucleo/id.ts';
import { SCHEMA_PROGETTO, type Elemento, type Id, type Pagina, type Progetto, type TracciaAudio } from '../nucleo/tipi.ts';
import { apri, metti, prendi, scorri, scrivi, traduciErrore, tutti, type Modifica, type VersioneProgetto } from './db.ts';
import { chiaveCronologia } from './cronologia.ts';
import { attendiScritture, dimentica } from './risorse.ts';
import { butta, CESTINO, eliminati, sfoltisciCestino, type DaButtare } from './cestino.ts';
import { t as testo } from '../nucleo/lingue.ts';

export class ConflittoProgetto extends Error { constructor() { super('Questo progetto è stato modificato in un’altra scheda.'); } }

/** Porta un progetto salvato da una versione precedente allo schema attuale, senza perdere niente. */
export function migra(p: Progetto): Progetto {
  if (typeof p.schema !== 'number' || p.schema > SCHEMA_PROGETTO) throw new Error('Questo progetto è stato creato con una versione più recente di Life is Framed: aggiorna l’app per aprirlo.');
  // Schema 1: prima versione pubblicata. Le conversioni future si aggiungono qui, una per numero, in ordine.
  return p;
}

/** Salva solo se nessun altro ha scritto nel frattempo. Restituisce il progetto con la nuova revisione. */
export async function salvaProgetto(p: Progetto): Promise<Progetto> {
  await attendiScritture();
  const db = await apri(), nuovo: Progetto = { ...p, revisione: p.revisione + 1, modificato: Date.now(), schema: SCHEMA_PROGETTO };
  await new Promise<void>((si, no) => {
    const t = db.transaction('progetti', 'readwrite'), s = t.objectStore('progetti'), r = s.get(p.id) as IDBRequest<Progetto | undefined>;
    let conflitto = false;
    r.onsuccess = () => { if (r.result && r.result.revisione > p.revisione) { conflitto = true; t.abort(); return; } s.put(nuovo); t.commit(); /* perché: db.ts, «Operazioni» */ };
    t.oncomplete = () => si();
    t.onabort = () => no(conflitto ? new ConflittoProgetto() : traduciErrore(t.error));
  });
  // La notifica alle altre schede passa da una scrittura vuota sui valori: basta l'evento.
  notificaProgetti();
  return nuovo;
}

const ascoltatori = new Set<() => void>();
export const quandoCambiano = (f: () => void): (() => void) => { ascoltatori.add(f); return () => { ascoltatori.delete(f); }; };
export const notificaProgetti = (): void => { for (const f of ascoltatori) f(); };

export async function apriProgetto(id: Id): Promise<Progetto | null> { const p = await prendi('progetti', id); return p ? migra(p) : null; }

const VERSIONI = 10;
/** Mette da parte una copia del progetto; tiene le ultime dieci. */
export async function conservaVersione(p: Progetto): Promise<void> {
  const v = (await tutti('versioni')).filter((x) => x.progettoId === p.id).sort((a, b) => b.quando - a.quando), m: Modifica[] = [{ t: 'versioni', metti: { id: nuovoId('versione'), progettoId: p.id, quando: Date.now(), progetto: p } }];
  for (const x of v.slice(VERSIONI - 1)) m.push({ t: 'versioni', togli: x.id });
  await scrivi(m);
}
export const versioniDi = async (id: Id): Promise<VersioneProgetto[]> => (await tutti('versioni')).filter((x) => x.progettoId === id).sort((a, b) => b.quando - a.quando);

/** Nuovi identificativi per pagine ed elementi, tenendo i collegamenti interni. */
export const rinnova = (pagine: readonly Pagina[]): Pagina[] => rinnovaTutto({ pagine }).pagine;
/** Come sopra, ma seguono anche i suoni legati alle scene. Le scelte che portano a una scena copiata portano alla copia. */
export function rinnovaTutto<T extends { pagine: readonly Pagina[]; audio?: readonly TracciaAudio[] | undefined }>(x: T): { pagine: Pagina[]; audio?: TracciaAudio[] } {
  const nuove = new Map(x.pagine.map((p) => [p.id, nuovoId()])), dove = (id: Id | null | undefined): Id | null => (id ? nuove.get(id) ?? id : null);
  const pagine = x.pagine.map((p) => ({ ...p, id: nuove.get(p.id)!, ...(p.poi && p.poi !== 'fine' ? { poi: dove(p.poi)! } : {}), elementi: rinnovaElementi(p.elementi).map((e) => (e.tipo === 'scelta' && e.opzioni.some((o) => o.vai) ? { ...e, opzioni: e.opzioni.map((o) => (o.vai ? { ...o, vai: dove(o.vai) } : o)) } : e)) }));
  return { pagine, ...(x.audio ? { audio: x.audio.map((a) => ({ ...a, id: nuovoId(), scena: dove(a.scena) })) } : {}) };
}
export function rinnovaElementi(el: readonly Elemento[]): Elemento[] {
  const m = new Map(el.map((e) => [e.id, nuovoId()])), gr = new Map<string, string>(), n = (id: Id | null): Id | null => (id ? m.get(id) ?? id : null);
  const g = (id: Id | null): Id | null => { if (!id) return null; if (!gr.has(id)) gr.set(id, nuovoId('gruppo')); return gr.get(id)!; };
  return el.map((e) => { const c = { ...e, id: m.get(e.id)!, soggetto: n(e.soggetto), dietro: n(e.dietro), gruppo: g(e.gruppo) }; if (c.tipo === 'soggetto') c.foto = n(c.foto)!; if (c.tipo === 'foto' && c.regolazioni.fuocoSoggetti.length) c.regolazioni = { ...c.regolazioni, fuocoSoggetti: c.regolazioni.fuocoSoggetti.map((x) => n(x)!) }; return c; });
}

export async function duplicaProgetto(id: Id): Promise<Progetto | null> {
  const p = await apriProgetto(id);
  if (!p) return null;
  const ora = Date.now(), c: Progetto = { ...p, id: nuovoId(), titolo: `${p.titolo} (copia)`, creato: ora, modificato: ora, revisione: 0, ...rinnovaTutto(p), miniatura: p.miniatura };
  await metti('progetti', c); notificaProgetti();
  return c;
}

/** Elimina un progetto con le sue versioni precedenti. Restituisce come rimettere tutto al suo posto. */
export const eliminaProgetto = (id: Id): Promise<() => Promise<void>> => eliminaInsieme([{ t: 'progetti', id }]);
const GENERI = { progetti: 'progetto', diario: 'diario', ricordi: 'ricordo', ricordiGioco: 'ricordo' } as const;
/** Elimina più cose in un passo solo: progetti (con le loro versioni), pagine di diario, ricordi. Finiscono tra gli eliminati di recente, una voce ciascuna. Restituisce come rimetterle.
 *  Con «cestino» falso spariscono e basta: serve a chi disfa una cosa appena nata, come una bozza dell'assistente. */
export async function eliminaInsieme(l: readonly { t: 'progetti' | 'diario' | 'ricordi' | 'ricordiGioco'; id: Id }[], cestino = true): Promise<() => Promise<void>> {
  const via: DaButtare[] = [];
  for (const { t, id } of l) {
    const x = await prendi(t, id); if (!x) continue; const togli: Modifica[] = [{ t, togli: id } as Modifica], righe: Modifica[] = [{ t, metti: x } as Modifica], foto = 'miniatura' in x ? x.miniatura : 'fogli' in x ? x.fogli.flatMap((f) => f.foto)[0] : 'foto' in x ? x.foto[0] : null;
    if (t === 'progetti') togli.push({ t: 'valori', togli: chiaveCronologia(id) });
    if (t === 'progetti') for (const v of await versioniDi(id)) { togli.push({ t: 'versioni', togli: v.id }); righe.push({ t: 'versioni', metti: v }); }
    via.push({ genere: GENERI[t], titolo: x.titolo || testo('Senza titolo'), via: togli, righe, foto: foto ?? null });
  }
  const annulla = cestino ? await butta(via) : await scrivi(via.flatMap((x) => x.via)).then(() => () => scrivi(via.flatMap((x) => x.righe)));
  notificaProgetti();
  return async () => { await annulla(); notificaProgetti(); };
}
/** Quanto occupano le foto e i suoni tenuti solo per gli eliminati di recente. */
export async function pesoCestino(): Promise<number> {
  const dentro = new Set<string>(), altrove = new Set<string>(); for (const x of await eliminati()) citate(x.righe, dentro); if (!dentro.size) return 0;
  for (const t of USANO) await scorri(t, (v) => { if (!(t === 'valori' && String((v as { id: string }).id).startsWith(CESTINO))) citate(v, altrove); });
  let byte = 0; await scorri('risorse', (r) => { if (dentro.has(r.id) && !altrove.has(r.id) && !r.tieni) byte += r.byte; }); return byte;
}
/** I progetti sul tavolo: quelli archiviati si vedono solo chiedendoli. */
export const attivi = (l: readonly Progetto[] | undefined): Progetto[] => (l ?? []).filter((p) => !p.archiviato);

// ── Risorse usate ───────────────────────────────────────────────────────────────────────────────────────────

/** Raccoglie ogni identificativo di risorsa citato in un dato, ovunque sia. Le immagini d'esempio («demo:…») viaggiano con l'app e non stanno nell'archivio:
 *  copie, pulizie e controlli non le devono contare, chi disegna la pagina sì («esempi»). */
export function citate(v: unknown, dentro: Set<string>, esempi = false): void {
  if (typeof v === 'string') { if (/^(?:foto|audio|maschera|adesivo|miniatura|font|copertina|istantanea)-[a-z0-9-]{6,}$/.test(v) || (esempi && /^demo:[a-z0-9-]+$/.test(v))) dentro.add(v); return; }
  if (Array.isArray(v)) { for (const x of v) citate(x, dentro, esempi); return; }
  if (v && typeof v === 'object' && !(v instanceof Blob)) for (const x of Object.values(v)) citate(x, dentro, esempi);
}

/** Tutto ciò che serve per disegnare queste pagine: foto e maschere importate, e quelle degli esempi. */
export function risorseDi(pagine: readonly Pagina[]): { immagini: Id[]; maschere: Id[] } {
  const s = new Set<string>();
  citate(pagine.map((p) => p.elementi), s, true);
  const t = [...s], maschera = (x: string): boolean => /^(?:demo:)?maschera-/.test(x);
  return { immagini: t.filter((x) => !maschera(x) && !/^(font|audio)-/.test(x)), maschere: t.filter(maschera) };
}

// ── Foto che nessuno usa più ────────────────────────────────────────────────────────────────────────────────

const SERRATURA = 'life-is-framed-foto', GIORNO = 24 * 3600_000;
/** Cose tenute solo in memoria che citano foto, come gli elementi copiati nell'editor. */
export const inMano = new Set<() => unknown>();

/** Finché non si chiama la funzione restituita, nessuna scheda butta foto. Serve a chi può ancora richiamarne una che l'archivio non cita più:
 *  la cronologia di una scena aperta, un avviso con «Annulla», una bozza, un ripristino a metà. Se la pagina si chiude, il blocco cade da solo. */
export function trattieniFoto(): Promise<() => void> {
  return new Promise((si) => { if (!navigator.locks) si(() => {}); else navigator.locks.request(SERRATURA, { mode: 'shared' }, () => new Promise<void>((lascia) => { si(lascia); })).catch(() => si(() => {})); });
}

/** Elimina foto e maschere che nessun progetto, ricordo o gioco cita più. Quelle appena importate si lasciano stare. Restituisce null se qualcuno potrebbe averne ancora bisogno. */
export async function pulisciRisorse(eta = GIORNO): Promise<{ tolte: number; byte: number } | null> {
  if (!navigator.locks) return pulisci(Math.max(eta, GIORNO));
  return navigator.locks.request(SERRATURA, { ifAvailable: true }, (l) => (l ? pulisci(eta) : null));
}
let attesa: ReturnType<typeof setTimeout> | undefined;
/** Pulizia in sottofondo: prima se ne vanno gli eliminati da più di trenta giorni, poi le foto rimaste sole. Se le foto servono ancora a qualcuno, riprova più tardi. */
export function programmaPulizia(fra: number, errore: (e: unknown) => void): void { clearTimeout(attesa); attesa = setTimeout(() => { sfoltisciCestino().then(() => pulisciRisorse()).then((r) => { if (!r) programmaPulizia(60_000, errore); }).catch(errore); }, fra); }

/** Le tabelle che possono citare una foto. */
const USANO = ['progetti', 'versioni', 'diario', 'ricordi', 'luoghi', 'giochi', 'ricordiGioco', 'libreria', 'valori'] as const;
async function pulisci(eta: number): Promise<{ tolte: number; byte: number }> {
  const usate = new Set<string>();
  for (const f of inMano) citate(f(), usate);
  for (const t of USANO) await scorri(t, (v) => citate(v, usate));
  const via: string[] = [], ora = Date.now();
  let byte = 0;
  await scorri('risorse', (r) => { if (!usate.has(r.id) && !r.tieni && ora - r.creato > eta) { via.push(r.id); byte += r.byte; } });
  for (let i = 0; i < via.length; i += 200) await scrivi(via.slice(i, i + 200).map((id): Modifica => ({ t: 'risorse', togli: id })));
  via.forEach(dimentica);
  return { tolte: via.length, byte };
}
