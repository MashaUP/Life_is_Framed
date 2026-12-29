// Quello che solo il telefono sa fare: sbloccare con l'impronta, nascondere la schermata tra le app recenti, tenere un ricordo sulla schermata principale. Lato Android: TelefonoPlugin.java.
import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { nativo } from './piattaforma.ts';

/** Che cosa ha chiesto chi ha toccato una scorciatoia, il widget o la notifica. */
export type AzioneTelefono = 'nuovo' | 'riprendi' | 'diario' | 'collezione' | 'ricordo' | 'impostazioni';
/** Un giorno da ricordare: mese e giorno, che cosa scrivere, quale foto mostrare (già rimpicciolita, in base64). */
export interface GiornoDaRicordare { giorno: string; titolo: string; testo: string; foto: string; avvisa: boolean }
interface Telefono {
  sblocca(x: { titolo: string; testo: string }): Promise<{ si: boolean; /** Il telefono non ha un blocco schermo. */ manca?: boolean }>;
  nascondi(x: { si: boolean }): Promise<void>;
  ricordi(x: { widget: boolean; promemoria: boolean; vuoto: string; canale: string; giorni: GiornoDaRicordare[] }): Promise<{ widget: number }>;
  avvisi(): Promise<{ si: boolean }>;
  azione(): Promise<{ azione: string }>;
  file(): Promise<{ percorso: string; nome: string }>;
  liberaFile(): Promise<void>;
  addListener(evento: 'arrivo', f: () => void): Promise<PluginListenerHandle>;
}
export const telefono = nativo ? registerPlugin<Telefono>('Telefono') : null;

export async function sbloccaTelefono(titolo: string, testo: string): Promise<'si' | 'no' | 'manca'> { if (!telefono) return 'no'; const r = await telefono.sblocca({ titolo, testo }); return r.manca ? 'manca' : r.si ? 'si' : 'no'; }
export function nascondiSchermo(si: boolean): void { if (telefono) void telefono.nascondi({ si }).catch(() => { /* resta visibile: non è un guasto da mostrare */ }); }
