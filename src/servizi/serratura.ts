// Il diario chiuso. Una porta davanti a pagine, ricordi, luoghi e linea del tempo: si apre con un codice o con lo sblocco del telefono e si richiude da sola.
// Non è una cifratura, e l'app lo dice: ferma chi dà un'occhiata, non chi sa dove cercare. Del codice si tiene solo l'impronta, e non esce mai dal dispositivo.
import type { DiarioChiuso } from '../dati/tipi-dati.ts';

const GIRI = 210_000, /** Quanto resta aperto dopo aver lasciato l'app. */ RESTA = 60_000, PROVE = 5;
let porta: DiarioChiuso | null = null, aperta = false, sbagli = 0, fermoFino = 0, lasciata = 0; const sentono = new Set<() => void>();
const dillo = (): void => { for (const f of sentono) f(); };
export const ascoltaPorta = (f: () => void): (() => void) => { sentono.add(f); return () => { sentono.delete(f); }; };
/** Vero quando il Diario non si può guardare. */
export const serrato = (): boolean => !!porta && !aperta;
export const cePorta = (): boolean => !!porta;
/** Dalle preferenze: c'è una porta, e di che tipo. */
export function mettiPorta(p: DiarioChiuso | null): void { if (p === porta) return; porta = p; if (!p) aperta = false; dillo(); }
export function apriPorta(): void { aperta = true; sbagli = 0; fermoFino = 0; dillo(); }
export function chiudiPorta(): void { if (!aperta) return; aperta = false; dillo(); }

const esa = (b: Uint8Array): string => [...b].map((x) => x.toString(16).padStart(2, '0')).join(''), byte = (s: string): Uint8Array<ArrayBuffer> => new Uint8Array((s.match(/../g) ?? []).map((x) => parseInt(x, 16)));
export const saleNuovo = (): string => esa(crypto.getRandomValues(new Uint8Array(16)));
/** PBKDF2: indovinare un codice dalla sua impronta costa tempo, uno per uno. */
export async function impronta(codice: string, sale: string): Promise<string> {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(codice.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  return esa(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: byte(sale), iterations: GIRI }, k, 256)));
}
/** Fuori da una pagina sicura (https) il browser non dà gli strumenti per farlo. */
export const siPuoChiudere = (): boolean => typeof crypto !== 'undefined' && !!crypto.subtle;
/** Secondi da aspettare prima di riprovare; 0 = si può provare. */
export const attesaCodice = (ora = Date.now()): number => Math.max(0, Math.ceil((fermoFino - ora) / 1000));
export async function provaCodice(codice: string): Promise<boolean> {
  if (!porta || porta.modo !== 'codice' || attesaCodice()) return false;
  if ((await impronta(codice, porta.sale)) === porta.impronta) { apriPorta(); return true; }
  sbagli++; if (sbagli >= PROVE) { fermoFino = Date.now() + 30_000 * 2 ** Math.min(5, sbagli - PROVE); dillo(); } return false;
}
/** Chi dimentica il codice lo può togliere, ma solo dopo un giorno intero: chi ha preso in mano il telefono un momento non aspetta. */
export const ATTESA_DIMENTICATO = 86_400_000;
export const siPuoTogliere = (p: DiarioChiuso | null, ora = Date.now()): boolean => !!p?.dimenticato && ora - p.dimenticato >= ATTESA_DIMENTICATO;

if (typeof document !== 'undefined' && 'visibilityState' in document) document.addEventListener('visibilitychange', () => {
  const via = document.visibilityState === 'hidden'; if (!porta) return;
  // Mentre l'app è via la pagina si copre: nell'elenco delle app aperte non si legge niente
  if (via) { lasciata = Date.now(); document.documentElement.dataset['coperto'] = ''; return; }
  if (lasciata && Date.now() - lasciata > RESTA) chiudiPorta(); lasciata = 0; delete document.documentElement.dataset['coperto'];
});
