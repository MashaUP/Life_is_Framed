// Solo nell'app Android: una seconda copia dei dati nei file privati dell'app, fuori dalla WebView.
// Con la memoria quasi piena Android può svuotare l'archivio di una WebView: se all'avvio l'archivio è vuoto e la copia no, si propone di riprendere da lì.
// Le foto non cambiano mai e si scrivono una volta sola. I dati si scrivono interi in un file nuovo, e il vecchio si toglie solo quando il nuovo è al sicuro.
import { Capacitor } from '@capacitor/core';
import { anteprima, manifesto, raccogli, type DatiArchivio, type Manifesto } from '../dati/backup.ts';
import { ascolta, chiavi, prendi, tutti, type NomeTabella } from '../dati/db.ts';
import type { Risorsa } from '../nucleo/tipi.ts';
import { VERSIONE } from './aggiornamenti.ts';
import { annota, nelReport } from './diagnostica.ts';
import { nativo } from './piattaforma.ts';
import { scriviNativo } from './salva.ts';

const CARTELLA = 'copia', IMMAGINI = `${CARTELLA}/risorse`, QUIETE = 20_000, RIPOSO = 60_000;
/** Ciò che ha fatto chi usa l'app: il catalogo dei giochi e le preferenze da soli non contano. */
const MIE: readonly NomeTabella[] = ['progetti', 'diario', 'ricordi', 'luoghi', 'copie', 'ricordiGioco', 'libreria'];

interface Scritto { manifesto: Manifesto; dati: DatiArchivio }
type Posto = 0 | 1;
const file = (n: Posto): string => `dati-${n}.json`;
let attuale: Posto | null = null, rifiutata = false, accesa = (): boolean => false;

// ── Stato, per le Impostazioni ──────────────────────────────────────────────────────────────────────────────

export interface StatoCopia { quando: number; byte: number; errore: string }
let stato: StatoCopia = { quando: 0, byte: 0, errore: '' };
const sentono = new Set<() => void>();
const segna = (x: Partial<StatoCopia>): void => { stato = { ...stato, ...x }; for (const f of sentono) f(); };
export const statoCopia = (): StatoCopia => stato;
export const quandoCambiaCopia = (f: () => void): (() => void) => { sentono.add(f); return () => { sentono.delete(f); }; };

// ── File ────────────────────────────────────────────────────────────────────────────────────────────────────

const fs = async (): Promise<{ F: typeof import('@capacitor/filesystem').Filesystem; directory: import('@capacitor/filesystem').Directory }> => { const { Filesystem, Directory } = await import('@capacitor/filesystem'); return { F: Filesystem, directory: Directory.Data }; };
async function elenco(path: string): Promise<Map<string, { size: number; mtime: number }>> { const { F, directory } = await fs(); try { return new Map((await F.readdir({ path, directory })).files.filter((x) => x.type === 'file').map((x) => [x.name, x])); } catch { return new Map(); /* la cartella non c'è ancora */ } }
async function via(path: string): Promise<void> { const { F, directory } = await fs(); await F.deleteFile({ path, directory }).catch(() => { /* non c'è più: va bene lo stesso */ }); }
async function apri(path: string): Promise<Response | null> { const { F, directory } = await fs(); try { const r = await fetch(Capacitor.convertFileSrc((await F.getUri({ path, directory })).uri)); return r.ok ? r : null; } catch { return null; } }

async function leggi(n: Posto): Promise<Scritto | null> { try { const x = (await (await apri(`${CARTELLA}/${file(n)}`))?.json()) as Scritto | undefined; return x?.manifesto?.creato && x.dati ? x : null; } catch { return null; /* scritto a metà */ } }
/** Se l'app è stata chiusa durante una copia i file sono due: vale il più recente che si legge per intero, l'altro si toglie. */
async function ultima(posti: readonly Posto[]): Promise<Scritto | null> {
  const letti = (await Promise.all(posti.map(async (n) => ({ n, x: await leggi(n) })))).filter((y): y is { n: Posto; x: Scritto } => !!y.x).sort((a, b) => b.x.manifesto.creato.localeCompare(a.x.manifesto.creato)), buono = letti[0];
  attuale = buono?.n ?? null;
  for (const n of posti) if (buono && n !== buono.n) await via(`${CARTELLA}/${file(n)}`);
  return buono?.x ?? null;
}

const vuota = (d: DatiArchivio): boolean => MIE.every((t) => !d[t]?.length) && !d.giochi?.some((g) => g.modificato > g.creato);
async function archivioVuoto(): Promise<boolean> { for (const t of MIE) if ((await chiavi(t)).length) return false; return !(await tutti('giochi')).some((g) => g.modificato > g.creato); }

async function copia(): Promise<void> {
  const { dati, ids } = await raccogli(['versioni']); if (rifiutata && vuota(dati)) return; // finché non c'è niente di nuovo, la copia rifiutata resta dov'è
  const gia = await elenco(IMMAGINI), risorse: Risorsa[] = [], tieni = new Set<string>(); let byte = 0;
  for (const id of ids) {
    const r = await prendi('risorse', id); if (!r) continue;
    risorse.push(r);
    for (const [nome, b] of [[id, r.blob], [`${id}.mini`, r.mini]] as const) { if (!b) continue; tieni.add(nome); byte += b.size; if (gia.get(nome)?.size !== b.size) await scriviNativo(b, `${IMMAGINI}/${nome}`, 'Data'); }
  }
  const corpo = new Blob([JSON.stringify({ manifesto: manifesto('completo', VERSIONE, dati, risorse), dati })]), nuovo: Posto = attuale === 0 ? 1 : 0, { F, directory } = await fs();
  await scriviNativo(corpo, `${CARTELLA}/${file(nuovo)}`, 'Data');
  if ((await F.stat({ path: `${CARTELLA}/${file(nuovo)}`, directory })).size !== corpo.size) throw new Error('La seconda copia non è stata scritta per intero.');
  if (attuale !== null) await via(`${CARTELLA}/${file(attuale)}`);
  attuale = nuovo; rifiutata = false;
  for (const nome of gia.keys()) if (!tieni.has(nome)) await via(`${IMMAGINI}/${nome}`); // ciò che è stato eliminato nell'app sparisce anche da qui
  segna({ quando: Date.now(), byte: byte + corpo.size, errore: '' });
}

// ── Quando ──────────────────────────────────────────────────────────────────────────────────────────────────

let coda: Promise<unknown> = Promise.resolve(), timer: ReturnType<typeof setTimeout> | undefined, sporca = false, finita = 0;
const inCoda = (f: () => Promise<void>): Promise<void> => { const p = coda.then(f); coda = p.catch(() => {}); return p; };

const aggiorna = (): Promise<void> => inCoda(async () => {
  if (!sporca || !accesa()) return;
  sporca = false;
  try { await copia(); } catch (e) { sporca = true; annota(e); segna({ errore: (e as Error).message }); } finally { finita = Date.now(); }
});
/** Dopo le modifiche aspetta che la mano si fermi, e non più di una volta al minuto. */
export function programmaCopia(): void { sporca = true; clearTimeout(timer); timer = setTimeout(() => void aggiorna(), Math.max(QUIETE, finita + RIPOSO - Date.now())); }

export const togliSecondaCopia = (): Promise<void> => inCoda(async () => { clearTimeout(timer); const { F, directory } = await fs(); if ((await elenco(CARTELLA)).size) await F.rmdir({ path: CARTELLA, directory, recursive: true }); attuale = null; segna({ quando: 0, byte: 0, errore: '' }); });

interface Opzioni { accesa: () => boolean; /** Mostra che cosa c'è nella copia e chiede se riprendere da lì. */ chiedi: (m: Manifesto) => Promise<boolean>; ripresa: () => Promise<void> }
export async function avviaSecondaCopia(o: Opzioni): Promise<void> {
  if (!nativo) return;
  accesa = o.accesa;
  nelReport(() => `Seconda copia: ${!accesa() ? 'spenta' : stato.errore ? `non riuscita (${stato.errore})` : stato.quando ? `${new Date(stato.quando).toISOString()}, ${(stato.byte / 1e6).toFixed(1)} MB` : 'non ancora fatta'}`);
  const l = await elenco(CARTELLA), posti = ([0, 1] as const).filter((n) => l.has(file(n)));
  if (posti.length) {
    const vuoto = await archivioVuoto();
    if (vuoto || posti.length === 2) {
      const x = await ultima(posti);
      if (vuoto && x && !vuota(x.dati)) {
        if (await o.chiedi(x.manifesto)) { await (await anteprima(x.manifesto, x.dati, async (nome) => (await apri(`${CARTELLA}/${nome}`))?.blob())).applica('sostituisci'); await o.ripresa(); } else rifiutata = true;
      }
    } else attuale = posti[0]!;
    if (attuale !== null) segna({ quando: l.get(file(attuale))?.mtime ?? 0, byte: [...l.values(), ...(await elenco(IMMAGINI)).values()].reduce((s, x) => s + x.size, 0) });
  }
  ascolta((e) => { if (e !== 'chiuso' && e !== 'bloccato' && e !== 'versioni') programmaCopia(); });
  const { App } = await import('@capacitor/app'); void App.addListener('pause', () => void aggiorna());
  if (!posti.length) programmaCopia();
}
