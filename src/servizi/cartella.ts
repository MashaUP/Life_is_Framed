// Una cartella scelta da chi usa l'app, dove i suoi dispositivi si danno appuntamento: niente account e niente server. Se è una cartella di Drive, Dropbox o OneDrive,
// a portarla da un computer all'altro ci pensa quel programma. Ogni dispositivo scrive un file solo, il suo, e legge quelli degli altri: nessuno può sovrascrivere nessuno.
// Le foto non cambiano mai e si scrivono una volta sola. Di ogni cosa vince la versione più recente; ciò che è stato eliminato altrove si propone, non si elimina da solo.
import { anteprima, cambiata, FORMATO, manifesto, raccogli, type DatiArchivio, type Manifesto } from '../dati/backup.ts';
import { ascolta, chiavi, leggiValore, prendi, scriviValore, togli, type NomeTabella } from '../dati/db.ts';
import { citate, conservaVersione } from '../dati/progetti.ts';
import { nuovoId } from '../nucleo/id.ts';
import { t } from '../nucleo/lingue.ts';
import type { Risorsa } from '../nucleo/tipi.ts';
import { VERSIONE } from './aggiornamenti.ts';
import { annota, nelReport, rigaCartella } from './diagnostica.ts';

interface Maniglia extends FileSystemDirectoryHandle { queryPermission(o: { mode: 'readwrite' }): Promise<PermissionState>; requestPermission(o: { mode: 'readwrite' }): Promise<PermissionState> }
declare global { interface Window { showDirectoryPicker?: (o: { id?: string; mode?: 'readwrite'; startIn?: string }) => Promise<FileSystemDirectoryHandle> } }

const CASSETTO = 'cartella', MEMORIA = 'cartella-stato', NOME = 'Life is Framed', QUIETE = 15_000, RIPOSO = 60_000, GIRO = 5 * 60_000, SETTIMANA = 7 * 86_400_000;
interface Collegata { maniglia: Maniglia; id: string; nome: string }
interface Memoria { /** Quando si è scritto l'ultima volta, e che cosa. */ quando: number; impronta: string; righe: string[]; /** Eliminate su questo dispositivo: «tabella:id» e quando. */ tolti: Record<string, number>; /** Dei file degli altri, l'ultima versione letta. */ visti: Record<string, string>; /** Eliminate altrove e tenute qui apposta. */ tenute: string[]; pulita: number }
const VUOTA: Memoria = { quando: 0, impronta: '', righe: [], tolti: {}, visti: {}, tenute: [], pulita: 0 };
interface FileDispositivo { format: string; schema: number; id: string; nome: string; quando: number; manifesto: Manifesto; dati: DatiArchivio; tolti: Record<string, number> }
const DEL_FILE = `${FORMATO}-cartella`;

export interface Eliminata { chiave: string; tabella: NomeTabella; id: string; titolo: string; da: string; quando: number }
export interface StatoCartella { /** «chiede»: il browser vuole di nuovo il permesso. */ collegata: 'no' | 'si' | 'chiede'; cartella: string; nome: string; lavora: boolean; quando: number; errore: string; altri: { id: string; nome: string; quando: number }[]; via: Eliminata[]; /** Arrivate con l'ultimo giro. */ arrivate: number }
let stato: StatoCartella = { collegata: 'no', cartella: '', nome: '', lavora: false, quando: 0, errore: '', altri: [], via: [], arrivate: 0 };
const sentono = new Set<() => void>(), segna = (x: Partial<StatoCartella>): void => { stato = { ...stato, ...x }; for (const f of sentono) f(); };
export const statoCartella = (): StatoCartella => stato;
export const quandoCambiaCartella = (f: () => void): (() => void) => { sentono.add(f); return () => { sentono.delete(f); }; };
export const cartellaPossibile = (): boolean => typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';

const RIGHE: readonly NomeTabella[] = ['progetti', 'diario', 'ricordi', 'luoghi', 'franchise', 'giochi', 'copie', 'ricordiGioco', 'sfide', 'sfideFatte', 'libreria'];
const righeDi = (d: DatiArchivio): string[] => RIGHE.flatMap((q) => (d[q] ?? []).map((x) => `${q}:${(x as { id: string }).id}`));

// ── File ────────────────────────────────────────────────────────────────────────────────────────────────────

async function scriviFile(d: FileSystemDirectoryHandle, nome: string, b: Blob): Promise<void> { const w = await (await d.getFileHandle(nome, { create: true })).createWritable(); try { await w.write(b); await w.close(); } catch (e) { await w.abort().catch(() => {}); throw e; } }
const leggiFile = async (d: FileSystemDirectoryHandle, nome: string): Promise<File | undefined> => { try { return await (await d.getFileHandle(nome)).getFile(); } catch { return undefined; } };
async function nomi(d: FileSystemDirectoryHandle): Promise<string[]> { const l: string[] = []; for await (const [n, h] of d.entries()) if (h.kind === 'file') l.push(n); return l; }
const ceDentro = async (d: FileSystemDirectoryHandle, nome: string): Promise<FileSystemDirectoryHandle | null> => d.getDirectoryHandle(nome).catch(() => null);
const impronta = async (s: string): Promise<string> => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].slice(0, 12).map((x) => x.toString(16).padStart(2, '0')).join('');

// ── Il giro ─────────────────────────────────────────────────────────────────────────────────────────────────

let aperti = (): readonly string[] => [], arrivato = async (): Promise<void> => {};
/** Prende da un altro dispositivo ciò che qui manca o è più vecchio. Falso se qualcosa deve ancora arrivare: si riproverà. */
async function prendiDa(x: FileDispositivo, m: Memoria, foto: FileSystemDirectoryHandle): Promise<{ tutto: boolean; scritte: number }> {
  const ci = new Set(await chiavi('risorse')), pronte = new Map<string, boolean>(), prese: DatiArchivio = {}, servono = new Set<string>(); let tutto = true;
  const arrivata = async (id: string): Promise<boolean> => { if (ci.has(id)) return true; let v = pronte.get(id); if (v === undefined) { v = !!(await leggiFile(foto, id)) || !x.manifesto.risorse.some((r) => r.id === id); pronte.set(id, v); } return v; };
  for (const [q, righe] of Object.entries(x.dati) as [NomeTabella, { id: string }[]][]) {
    if (!Array.isArray(righe)) continue; const buone: unknown[] = [];
    for (const r of righe) {
      const k = `${q}:${r?.id}`, suo = cambiata(r); if (!r?.id || (m.tolti[k] ?? 0) >= Math.max(1, suo)) continue;
      if (q !== 'valori') { const mio = await prendi(q, r.id); if (mio && cambiata(mio) >= suo) continue; if (q === 'progetti' && aperti().includes(r.id)) { tutto = false; continue; } /* è aperto nell'editor: si aspetta che si chiuda */ if (mio && q === 'progetti' && cambiata(mio) > m.quando) await conservaVersione(mio as Parameters<typeof conservaVersione>[0]); /* cambiato di qua e di là: quella di qui resta tra le versioni precedenti */ }
      const sue = new Set<string>(); citate(r, sue); let pronta = true; for (const id of sue) if (!(await arrivata(id))) pronta = false; if (!pronta) { tutto = false; continue; } // le sue foto sono ancora in viaggio
      buone.push(r); for (const id of sue) servono.add(id);
    }
    if (buone.length) (prese as Record<string, unknown>)[q] = buone;
  }
  if (!Object.keys(prese).length) return { tutto, scritte: 0 };
  const risorse = x.manifesto.risorse.filter((r) => servono.has(r.id) && !ci.has(r.id)), { scritti } = await (await anteprima({ ...x.manifesto, tipo: 'parziale', risorse }, prese, (n) => leggiFile(foto, n.replace(/^risorse\//, '')))).applica('unisci'); return { tutto, scritte: scritti };
}

/** Tutto tranne le versioni precedenti e le preferenze: quelle valgono per il dispositivo, non per la persona. */
const miei = async (): ReturnType<typeof raccogli> => { const { dati, ids } = await raccogli(['versioni']); return { dati: { ...dati, valori: (dati.valori ?? []).filter((x) => x.id !== 'preferenze') }, ids }; };

async function giro(): Promise<void> {
  const c = await leggiValore<Collegata | null>(CASSETTO, null); if (!c) { segna({ collegata: 'no' }); return; }
  if ((await c.maniglia.queryPermission({ mode: 'readwrite' })) !== 'granted') { segna({ collegata: 'chiede', cartella: c.maniglia.name, nome: c.nome }); return; }
  segna({ collegata: 'si', cartella: c.maniglia.name, nome: c.nome, lavora: true, errore: '' });
  const m: Memoria = { ...VUOTA, ...(await leggiValore<Partial<Memoria>>(MEMORIA, {})) }, prima = JSON.stringify(m), dove = await c.maniglia.getDirectoryHandle('dispositivi', { create: true }), foto = await c.maniglia.getDirectoryHandle('risorse', { create: true }), mio = `${c.id}.json`, ora = Date.now();
  let { dati, ids } = await miei(); const mie = new Set(righeDi(dati)), citateDaTutti = new Set<string>(), altri: StatoCartella['altri'] = [], via = new Map<string, Eliminata>(); let arrivate = 0, lettiTutti = true;
  for (const k of m.righe) if (!mie.has(k)) m.tolti[k] ??= ora; for (const k of mie) delete m.tolti[k]; // ciò che è tornato con «Annulla» non è più eliminato
  for (const n of await nomi(dove)) {
    if (n === mio || !/^[\w-]{4,60}\.json$/.test(n)) continue; const f = await leggiFile(dove, n); if (!f) continue; let x: FileDispositivo; try { x = JSON.parse(await f.text()) as FileDispositivo; } catch { lettiTutti = false; continue; /* lo stanno ancora scrivendo */ }
    if (x?.format !== DEL_FILE || x.schema !== 1 || !x.dati || !Array.isArray(x.manifesto?.risorse)) { lettiTutti = false; continue; }
    altri.push({ id: x.id, nome: String(x.nome).slice(0, 60), quando: Number(x.quando) || 0 }); for (const r of x.manifesto.risorse) citateDaTutti.add(r.id);
    const questa = `${f.lastModified}/${f.size}`; if (m.visti[n] !== questa) { const { tutto, scritte } = await prendiDa(x, m, foto); arrivate += scritte; if (tutto) m.visti[n] = questa; }
    for (const [k, quando] of Object.entries(x.tolti ?? {})) { const [q, id] = k.split(':') as [NomeTabella, string]; if (!RIGHE.includes(q) || !mie.has(k) || m.tenute.includes(k)) continue; const r = (await prendi(q, id)) as { titolo?: string; nome?: string } | undefined; if (r && cambiata(r) <= quando) via.set(k, { chiave: k, tabella: q, id, titolo: r.titolo || r.nome || t('Senza titolo'), da: x.nome, quando }); }
  }
  if (arrivate) ({ dati, ids } = await miei());
  const gia = new Set(await nomi(foto)), risorse: Risorsa[] = [];
  for (const id of ids) { const r = await prendi('risorse', id); if (!r?.blob?.size) continue; risorse.push(r); if (!gia.has(id)) await scriviFile(foto, id, r.blob); if (r.mini && !gia.has(`${id}.mini`)) await scriviFile(foto, `${id}.mini`, r.mini); citateDaTutti.add(id); }
  const corpo = { format: DEL_FILE, schema: 1, id: c.id, nome: c.nome, manifesto: { ...manifesto('completo', VERSIONE, dati, risorse), creato: '' }, dati, tolti: m.tolti }, segno = await impronta(JSON.stringify(corpo));
  if (segno !== m.impronta || !(await leggiFile(dove, mio))) { await scriviFile(dove, mio, new Blob([JSON.stringify({ ...corpo, manifesto: { ...corpo.manifesto, creato: new Date(ora).toISOString() }, quando: ora })], { type: 'application/json' })); m.impronta = segno; m.quando = ora; }
  m.righe = righeDi(dati); for (const [k, q] of Object.entries(m.tolti)) if (ora - q > 180 * 86_400_000) delete m.tolti[k];
  if (lettiTutti && ora - m.pulita > SETTIMANA) { for (const n of await nomi(foto)) if (!citateDaTutti.has(n.replace(/\.mini$/, ''))) { const f = await leggiFile(foto, n); if (f && ora - f.lastModified > 30 * 86_400_000) await foto.removeEntry(n).catch(() => {}); } m.pulita = ora; } // foto che nessun dispositivo cita più da un mese
  if (JSON.stringify(m) !== prima) await scriviValore(MEMORIA, m);
  segna({ quando: ora, altri, via: [...via.values()], arrivate }); if (arrivate) await arrivato();
}

// ── Quando ──────────────────────────────────────────────────────────────────────────────────────────────────

let coda: Promise<void> = Promise.resolve(), timer: ReturnType<typeof setTimeout> | undefined, finito = 0, mieScritture = false;
/** Un giro per volta, anche con più schede aperte. */
export function sincronizza(): Promise<void> {
  clearTimeout(timer);
  coda = coda.then(async () => {
    const fai = async (): Promise<void> => { mieScritture = true; try { await giro(); } catch (e) { annota(e); segna({ errore: (e as Error).name === 'NotFoundError' ? t('La cartella non c’è più, o è stata spostata.') : (e as Error).message }); } finally { segna({ lavora: false }); finito = Date.now(); setTimeout(() => { mieScritture = false; }, 400); } };
    if (navigator.locks) await navigator.locks.request('life-is-framed-cartella', { ifAvailable: true }, async (l) => { if (l) await fai(); }); else await fai();
  });
  return coda;
}
const programma = (): void => { if (stato.collegata !== 'si') return; clearTimeout(timer); timer = setTimeout(() => void sincronizza(), Math.max(QUIETE, finito + RIPOSO - Date.now())); };

export interface OpzioniCartella { /** I progetti aperti nell'editor in questo momento. */ aperti: () => readonly string[]; /** Qualcosa è arrivato da un altro dispositivo. */ arrivato: () => Promise<void> }
export async function avviaCartella(o: OpzioniCartella): Promise<void> {
  aperti = o.aperti; arrivato = o.arrivato; if (!cartellaPossibile()) return;
  nelReport(() => rigaCartella(stato));
  ascolta((e) => { if (!mieScritture && e !== 'chiuso' && e !== 'bloccato' && e !== 'versioni') programma(); });
  document.addEventListener('visibilitychange', () => { if (stato.collegata === 'si' && document.visibilityState === 'visible' && Date.now() - finito > RIPOSO) void sincronizza(); });
  setInterval(() => { if (stato.collegata === 'si' && document.visibilityState === 'visible') void sincronizza(); }, GIRO);
  if (await leggiValore<Collegata | null>(CASSETTO, null)) await sincronizza();
}

// ── Comandi ─────────────────────────────────────────────────────────────────────────────────────────────────

const nomeQui = (): string => { const u = navigator.userAgent, b = /Edg\//.test(u) ? 'Edge' : /OPR\//.test(u) ? 'Opera' : 'Chrome', s = /Windows/.test(u) ? 'Windows' : /Android/.test(u) ? 'Android' : /Mac/.test(u) ? 'Mac' : /CrOS/.test(u) ? 'Chromebook' : 'Linux'; return `${b}, ${s}`; };
/** La cartella giusta dentro quella scelta: la nostra se c'è già, altrimenti se ne crea una con il nome dell'app. */
async function nostra(d: FileSystemDirectoryHandle): Promise<FileSystemDirectoryHandle> { return (await ceDentro(d, 'dispositivi')) ? d : d.name === NOME ? d : (await ceDentro(d, NOME)) ?? d.getDirectoryHandle(NOME, { create: true }); }
/** Apre la scelta della cartella e dice chi c'è già. Null se si è cambiata idea. */
export async function scegliCartella(): Promise<{ cartella: FileSystemDirectoryHandle; altri: string[] } | null> {
  let d: FileSystemDirectoryHandle; try { d = await window.showDirectoryPicker!({ id: 'life-is-framed', mode: 'readwrite', startIn: 'documents' }); } catch (e) { if ((e as Error).name === 'AbortError') return null; throw e; }
  const cartella = await nostra(d), dove = await ceDentro(cartella, 'dispositivi'), altri: string[] = []; if (dove) for (const n of await nomi(dove)) { try { const x = JSON.parse(await (await leggiFile(dove, n))!.text()) as FileDispositivo; if (x.format === DEL_FILE) altri.push(x.nome); } catch { /* non è nostro, o non è finito */ } } return { cartella, altri };
}
export async function collega(cartella: FileSystemDirectoryHandle): Promise<void> {
  await scriviValore(MEMORIA, VUOTA); await scriviValore(CASSETTO, { maniglia: cartella, id: nuovoId('disp').replace(/[^\w-]/g, ''), nome: nomeQui() }); segna({ collegata: 'si', cartella: cartella.name });
  await scriviFile(cartella, 'LEGGIMI.txt', new Blob([`${t('Questa cartella la usa Life is Framed per tenere insieme i tuoi dispositivi: foto, testi e collezione, come sono nell’app. Non rinominare e non spostare i file. Per smettere: Impostazioni › Dati e backup › Scollega.')}\n`], { type: 'text/plain' })); await sincronizza();
}
/** Il browser vuole un gesto per ridare il permesso: si chiama da un pulsante. */
export async function riprendi(): Promise<boolean> { const c = await leggiValore<Collegata | null>(CASSETTO, null); if (!c || (await c.maniglia.requestPermission({ mode: 'readwrite' })) !== 'granted') return false; segna({ collegata: 'si' }); await sincronizza(); return true; }
/** Smette di usare la cartella. I dati restano qui e i file restano lì. */
export async function scollega(): Promise<void> { clearTimeout(timer); await togli('valori', CASSETTO); await togli('valori', MEMORIA); segna({ collegata: 'no', cartella: '', altri: [], via: [], errore: '', quando: 0 }); }
export async function chiamaDispositivo(nome: string): Promise<void> { const c = await leggiValore<Collegata | null>(CASSETTO, null); if (!c || !nome.trim()) return; await scriviValore(CASSETTO, { ...c, nome: nome.trim().slice(0, 40) }); segna({ nome: nome.trim().slice(0, 40) }); await sincronizza(); }
/** Un dispositivo che non si usa più: il suo file se ne va dalla cartella. */
export async function togliDispositivo(id: string): Promise<void> { const c = await leggiValore<Collegata | null>(CASSETTO, null); if (!c || !/^[\w-]+$/.test(id)) return; await (await c.maniglia.getDirectoryHandle('dispositivi')).removeEntry(`${id}.json`).catch(() => {}); segna({ altri: stato.altri.filter((x) => x.id !== id) }); }
/** Ciò che è stato eliminato altrove e qui si vuole tenere: non lo si chiede più. */
export async function tieniLo(l: readonly Eliminata[]): Promise<void> { const m = { ...VUOTA, ...(await leggiValore<Partial<Memoria>>(MEMORIA, {})) }; await scriviValore(MEMORIA, { ...m, tenute: [...new Set([...m.tenute, ...l.map((x) => x.chiave)])] }); segna({ via: stato.via.filter((x) => !l.some((y) => y.chiave === x.chiave)) }); }
export const nonPiu = (l: readonly Eliminata[]): void => segna({ via: stato.via.filter((x) => !l.some((y) => y.chiave === x.chiave)) });
