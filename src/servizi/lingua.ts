// Quale lingua usare: quella scelta, se no la prima del dispositivo che l'app conosce, se no l'inglese. La scelta sta fuori dall'archivio perché serve prima di tutto il resto.
import { eLingua, impostaLingua, linguaApp, type LinguaApp } from '../nucleo/lingue.ts';

const CHIAVE = 'lif-lingua';
const scelta = (): LinguaApp | null => { try { const x = localStorage.getItem(CHIAVE); return eLingua(x) ? x : null; } catch { return null; } };
export const delDispositivo = (l: readonly string[] = navigator.languages ?? [navigator.language]): LinguaApp => l.map((x) => x.slice(0, 2).toLowerCase()).find(eLingua) ?? 'en';
/** Vero se la lingua l'ha scelta la persona, falso se viene dal dispositivo. */
export const linguaScelta = (): boolean => scelta() !== null;

const DIZIONARI = import.meta.glob<{ default: Record<string, string> }>('../lingue/*.json');
export async function avviaLingua(): Promise<void> {
  const l = scelta() ?? delDispositivo(); document.documentElement.lang = l; if (l === 'it') { impostaLingua('it', null); return; }
  try { impostaLingua(l, (await DIZIONARI[`../lingue/${l}.json`]!()).default); } catch { document.documentElement.lang = 'it'; impostaLingua('it', null); } // senza dizionario l'app resta in italiano, ma parte
}
/** Cambia lingua e ricarica: i lavori aperti si salvano da soli prima di lasciare la pagina. */
export function cambiaLingua(l: LinguaApp): void { if (l === linguaApp()) return; try { localStorage.setItem(CHIAVE, l); } catch { /* memoria non disponibile: la scelta vale per questa volta */ } location.reload(); }
