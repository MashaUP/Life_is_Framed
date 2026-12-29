// L'app Android che si aggiorna: scarica l'APK della versione nuova dalla release, controlla che sia quello vero e lo passa ad Android, che chiede conferma. Lato Android: AggiornaPlugin.java.
// Qui sta lo stato, fuori dalle schermate: uscendo dalla sezione lo scaricamento continua, e tornandoci lo si ritrova.
import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { t } from '../nucleo/lingue.ts';
import { cercaAggiornamento, confronta, VERSIONE, type Novita } from './aggiornamenti.ts';
import { nativo } from './piattaforma.ts';

interface Aggiorna {
  /** Scarica, confronta l'impronta SHA-256 pubblicata con la release e controlla nome, versione e firma. Il file resta nella memoria temporanea dell'app. */
  scarica(x: { versione: string }): Promise<{ byte: number }>;
  ferma(): Promise<void>;
  /** La versione già scaricata e controllata; vuoto se non c'è. */ pronta(): Promise<{ versione: string }>;
  installa(): Promise<{ esito: 'aperta' | 'permesso' }>;
  addListener(evento: 'avanza', f: (x: { fatti: number; totale: number }) => void): Promise<PluginListenerHandle>;
}
const plugin = nativo ? registerPlugin<Aggiorna>('Aggiorna') : null;

export interface StatoAggiorna { fase: 'fermo' | 'cerca' | 'scarica' | 'pronta'; novita: Novita | null; fatti: number; totale: number; guaio: string; /** Android non ha ancora il permesso di installare da qui. */ permesso: boolean }
let ora: StatoAggiorna = { fase: 'fermo', novita: null, fatti: 0, totale: 0, guaio: '', permesso: false }; const sentono = new Set<() => void>();
const su = (x: Partial<StatoAggiorna>): void => { ora = { ...ora, ...x }; for (const f of sentono) f(); };
export const statoAggiorna = (): StatoAggiorna => ora;
export const quandoAggiorna = (f: () => void): (() => void) => { sentono.add(f); return () => { sentono.delete(f); }; };

/** Che cosa non è andato, detto a parole. I codici arrivano dal lato Android. */
const GUAI: Readonly<Record<string, string>> = {
  manca: 'L’APK di questa versione non c’è ancora: GitHub lo prepara qualche minuto dopo l’uscita. Riprova più tardi.',
  rete: 'La connessione si è interrotta. Riprova quando torna.',
  impronta: 'Il file scaricato non è quello pubblicato: l’ho buttato. Riprova, o scaricalo dalla pagina della release.',
  firma: 'Questo file non è firmato come l’app che hai: non si può installare sopra. L’ho buttato.',
  spazio: 'Non c’è abbastanza spazio sul telefono. Liberane un po’ e riprova.',
  troppe: 'GitHub ha ricevuto troppe richieste da questa rete. Riprova tra qualche minuto.',
};
const guaio = (e: unknown): string => { const c = (e as { code?: string } | null)?.code ?? ''; return c === 'fermato' ? '' : t(GUAI[c] ?? 'Non sono riuscito a scaricarlo. C’è anche la pagina della release.'); };

/** Guarda se c'è una versione nuova. Restituisce vero se c'è. */
export async function cerca(daSola = false): Promise<boolean> {
  if (ora.fase === 'cerca' || ora.fase === 'scarica') return false; const prima = ora.fase; su({ fase: 'cerca', guaio: '' });
  try {
    const { novita, nuova } = await cercaAggiornamento(daSola), gia = nuova && plugin ? (await plugin.pronta().catch(() => ({ versione: '' }))).versione : '';
    su({ fase: gia && gia === novita.versione ? 'pronta' : 'fermo', novita }); return nuova;
  } catch (e) { su({ fase: prima, ...(daSola ? {} : { guaio: e instanceof Error ? e.message : String(e) }) }); if (daSola) throw e; return false; }
}
export async function scarica(): Promise<void> {
  const n = ora.novita; if (!plugin || !n || confronta(VERSIONE, n.versione) >= 0 || ora.fase === 'scarica') return; su({ fase: 'scarica', fatti: 0, totale: 0, guaio: '' }); let l: PluginListenerHandle | null = null;
  try { l = await plugin.addListener('avanza', (x) => su({ fatti: x.fatti, totale: x.totale })); await plugin.scarica({ versione: n.versione }); su({ fase: 'pronta' }); } catch (e) { su({ fase: 'fermo', guaio: guaio(e) }); } finally { void l?.remove(); }
  if (ora.fase === 'pronta') await installa();
}
export const ferma = (): void => { void plugin?.ferma().catch(() => { /* già finito */ }); };
/** Apre l'installatore di Android. La prima volta il sistema vuole che si permetta all'app di installare: si aprono le sue impostazioni, e si torna qui. */
export async function installa(): Promise<void> { if (!plugin) return; su({ guaio: '' }); try { su({ permesso: (await plugin.installa()).esito === 'permesso' }); } catch (e) { su({ fase: 'fermo', guaio: guaio(e) }); } }
