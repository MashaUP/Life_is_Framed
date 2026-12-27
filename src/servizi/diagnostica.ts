// Report tecnico da copiare nelle segnalazioni. Mai titoli, testi, foto, luoghi o altri contenuti personali.
import { TABELLE, spazio, tutti, type NomeTabella } from '../dati/db.ts';
import { VERSIONE } from './aggiornamenti.ts';
import { installata, nativo } from './piattaforma.ts';

interface Errore { quando: string; testo: string }
const errori: Errore[] = [];

/** Toglie dagli errori tutto ciò che potrebbe contenere dati di chi usa l'app. */
export function oscura(t: string): string {
  return t.replace(/blob:[^\s)'"]+/g, 'blob:…').replace(/data:[^\s)'"]+/g, 'data:…').replace(/«[^»]*»/g, '«…»').replace(/“[^”]*”/g, '“…”').replace(/https?:\/\/[^\s)'"]+/g, (u) => { try { const x = new URL(u); return `${x.host}${x.pathname.split('/').slice(-1)[0] ? `/…/${x.pathname.split('/').slice(-1)[0]}` : ''}`; } catch { return 'indirizzo'; } }).replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, 'email').slice(0, 400);
}
export function annota(e: unknown): void { const x = e as { message?: string; stack?: string } | null; errori.push({ quando: new Date().toISOString(), testo: oscura(`${x?.message ?? String(e)} ${(x?.stack ?? '').split('\n').slice(1, 3).join(' ').trim()}`) }); if (errori.length > 50) errori.shift(); }

export function ascoltaErrori(): void {
  addEventListener('error', (e) => annota(e.error ?? e.message));
  addEventListener('unhandledrejection', (e) => annota(e.reason));
}

const altre: (() => string)[] = [];
/** Una riga in più nel report, scritta da chi conosce il proprio pezzo. */
export const nelReport = (f: () => string): void => { altre.push(f); };
/** Le righe di cartella condivisa e seconda copia: mai nomi. Stanno qui perché il report resta in italiano in tutte le lingue. */
export const rigaCopia = (accesa: boolean, x: { errore: string; quando: number; byte: number }): string => `Seconda copia: ${!accesa ? 'spenta' : x.errore ? `non riuscita (${x.errore})` : x.quando ? `${new Date(x.quando).toISOString()}, ${(x.byte / 1e6).toFixed(1)} MB` : 'non ancora fatta'}`;
export const rigaCartella = (x: { collegata: 'no' | 'si' | 'chiede'; errore: string; altri: readonly unknown[] }): string => `Cartella condivisa: ${x.collegata === 'no' ? 'nessuna' : x.collegata === 'chiede' ? 'aspetta il permesso' : x.errore ? `intoppo (${x.errore})` : `${x.altri.length} altri dispositivi`}`;
/** Del motore si scrive solo quale: mai l'indirizzo, il codice o ciò che si è chiesto. */
export const rigaApp = (lingua: string, acceso: boolean, motore: string): string => `Lingua dell'app: ${lingua} · Assistente: ${acceso ? `acceso, motore ${/^[a-z-]{1,20}$/.test(motore) ? motore : 'interno'}` : 'spento'}`;

export async function report(): Promise<string> {
  const righe: string[] = [`Life is Framed ${VERSIONE}`, `Data: ${new Date().toISOString()}`, `Dove: ${nativo ? 'app Android' : installata() ? 'PWA installata' : 'browser'}`, `Browser: ${navigator.userAgent}`, `Schermo: ${innerWidth}×${innerHeight} @${devicePixelRatio}`, `Lingua: ${navigator.language} · In rete: ${navigator.onLine ? 'sì' : 'no'}`];
  const s = await spazio();
  if (s) righe.push(`Spazio: ${(s.usato / 1e6).toFixed(1)} MB di ${(s.totale / 1e6).toFixed(0)} MB · protetto: ${s.persistente ? 'sì' : 'no'}`);
  const conta: string[] = [];
  for (const t of TABELLE) { try { conta.push(`${t} ${(await tutti(t as NomeTabella)).length}`); } catch { conta.push(`${t} non leggibile`); } }
  righe.push(`Archivio: ${conta.join(', ')}`);
  const sw = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration().catch(() => undefined) : undefined;
  righe.push(`Service worker: ${sw ? (sw.waiting ? 'aggiornamento in attesa' : sw.active ? 'attivo' : 'in installazione') : 'assente'}`, `Funzioni: ${['OffscreenCanvas', 'MediaRecorder', 'BroadcastChannel', 'DecompressionStream'].map((k) => `${k} ${k in globalThis ? 'sì' : 'no'}`).join(', ')}`);
  righe.push(...altre.map((f) => oscura(f())));
  righe.push(errori.length ? `Ultimi errori (${errori.length}):\n${errori.map((e) => `  ${e.quando} ${e.testo}`).join('\n')}` : 'Nessun errore registrato.');
  return righe.join('\n');
}
