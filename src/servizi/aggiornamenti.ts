// «Cerca aggiornamento»: confronta la versione in uso con quella pubblicata. Il sito si ricarica da solo, l'app Android si scarica e si installa sopra.
import { aggiornaLink, prendiJson, REPO } from './link.ts';
import { nativo } from './piattaforma.ts';
import { linguaApp } from '../nucleo/lingue.ts';

export const VERSIONE: string = __VERSIONE__;
/** La pagina dell'ultima release: lì c'è l'APK, con il suo SHA-256 e le novità. Esiste sempre, qualunque nome abbia il file. */
export const APK = `https://github.com/${REPO}/releases/latest`;
/** Il file dell'ultima release e la sua impronta: i nomi li decide .github/workflows/release.yml. */
export const FILE_APK = `${APK}/download/Life_is_Framed.apk`, IMPRONTA_APK = `${FILE_APK}.sha256`;

export interface Novita { versione: string; data: string; note: string[] }

/** Negativo se a è più vecchia di b. */
export function confronta(a: string, b: string): number {
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; }
  return 0;
}

export function leggiVersione(x: unknown): Novita {
  const o = x as { version?: unknown; date?: unknown; notes?: unknown; translations?: Record<string, unknown> } | null, mie = o?.translations?.[linguaApp()], novita = Array.isArray(mie) && mie.length ? mie : o?.notes;
  if (!o || typeof o.version !== 'string' || !/^\d+\.\d+\.\d+$/.test(o.version)) throw new Error('Il file della versione non è valido.');
  return { versione: o.version, data: typeof o.date === 'string' ? o.date : '', note: Array.isArray(novita) ? novita.filter((n): n is string => typeof n === 'string').slice(0, 12).map((n) => n.slice(0, 300)) : [] };
}

let ultimo = 0;
export async function cercaAggiornamento(/** Il controllo di ogni giorno: non conta come una richiesta fatta a mano. */ daSola = false): Promise<{ novita: Novita; nuova: boolean }> {
  if (!navigator.onLine) throw new Error('Sei senza rete: l’app funziona, ma per cercare un aggiornamento serve la connessione.');
  if (!daSola && Date.now() - ultimo < 10_000) throw new Error('Hai appena controllato: riprova tra qualche secondo.');
  if (!daSola) ultimo = Date.now();
  void aggiornaLink(true);
  const novita = leggiVersione(await prendiJson('version.json'));
  return { novita, nuova: confronta(VERSIONE, novita.versione) < 0 };
}

/** Attiva la versione nuova del sito e ricarica. Nell'app Android porta alla sezione che scarica e installa l'APK. */
export async function installaAggiornamento(): Promise<void> {
  if (nativo) { location.hash = '/impostazioni/aggiornamenti'; return; }
  const r = await navigator.serviceWorker?.getRegistration();
  if (r) {
    await r.update().catch(() => {});
    const w = r.waiting ?? r.installing;
    if (w) { await new Promise<void>((si) => { const f = (): void => { navigator.serviceWorker.removeEventListener('controllerchange', f); si(); }; navigator.serviceWorker.addEventListener('controllerchange', f); w.postMessage('attiva'); setTimeout(si, 8000); }); }
  }
  location.reload();
}

export type StatoSw = 'pronto' | 'aggiornato' | 'assente';
/** Registra il service worker e avvisa quando una versione nuova è già scaricata. */
export function avviaServiceWorker(avvisa: (s: StatoSw) => void): void {
  if (nativo || !('serviceWorker' in navigator) || import.meta.env.DEV) return;
  navigator.serviceWorker.register(new URL('sw.js', document.baseURI)).then((r) => {
    const guarda = (w: ServiceWorker | null): void => { w?.addEventListener('statechange', () => { if (w.state === 'installed') avvisa(navigator.serviceWorker.controller ? 'aggiornato' : 'pronto'); }); };
    if (r.waiting && navigator.serviceWorker.controller) avvisa('aggiornato');
    guarda(r.installing);
    r.addEventListener('updatefound', () => guarda(r.installing));
  }).catch(() => avvisa('assente'));
}
