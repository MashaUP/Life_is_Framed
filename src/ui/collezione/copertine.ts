// Mettere le proprie copertine: scegliendole, trascinandole o incollandole. L'app non ne porta nessuna con sé e non ne scarica.
import { prendi, scrivi, type Modifica } from '../../dati/db.ts';
import { trattieniFoto } from '../../dati/progetti.ts';
import { importaImmagine } from '../../dati/risorse.ts';
import type { Gioco } from '../../dati/tipi-dati.ts';
import { t, tn } from '../../nucleo/lingue.ts';
import type { Id } from '../../nucleo/tipi.ts';
import { avvisa, segnalaErrore } from '../avvisi.tsx';
import { FORMATI_FOTO, immaginiTra } from '../comuni.tsx';

/** Cambia soltanto la copertina, rileggendo la scheda: quello che nel frattempo è cambiato resta. */
async function vesti(l: readonly { id: Id; copertina: Id | null }[]): Promise<void> {
  const ora = Date.now(), m: Modifica[] = []; for (const x of l) { const g = await prendi('giochi', x.id); if (g) m.push({ t: 'giochi', metti: { ...g, copertina: x.copertina, modificato: ora } }); } await scrivi(m);
}
const detto = (g: Pick<Gioco, 'titolo'>): string => `«${g.titolo}» ha la sua copertina`;
/** Importa le immagini e veste i giochi. Se una non si apre lo dice, e le altre entrano lo stesso. Restituisce quante ce l'hanno fatta. */
export async function mettiCopertine(coppie: readonly { g: Gioco; f: File }[], avanti?: (fatte: number) => void): Promise<number> {
  const messe: { prima: Gioco; copertina: Id }[] = [], lascia = await trattieniFoto();
  try {
    for (const [i, { g, f }] of coppie.entries()) { try { messe.push({ prima: g, copertina: (await importaImmagine(f, f.name || g.titolo, 'copertina')).risorsa.id }); } catch (e) { segnalaErrore(e, coppie.length > 1 ? `«${f.name}»:` : ''); } avanti?.(i + 1); }
    if (!messe.length) return 0;
    await vesti(messe.map((x) => ({ id: x.prima.id, copertina: x.copertina })));
  } finally { lascia(); }
  // Annullando torna la copertina di prima, o quella disegnata dall'app
  avvisa(messe.length > 1 ? tn(messe.length, '{1} copertina messa', '{1} copertine messe') : detto(messe[0]!.prima), { azione: { nome: t('Annulla¦passo'), fai: () => void vesti(messe.map((x) => ({ id: x.prima.id, copertina: x.prima.copertina }))).catch((e: unknown) => segnalaErrore(e)) } });
  return messe.length;
}
/** Come sopra, ma per la scheda aperta: la copertina passa dalla bozza che si sta scrivendo, così le due cose non si coprono. */
export async function copertinaInBozza(g: Pick<Gioco, 'titolo' | 'copertina'>, f: File, su: (x: { copertina: Id | null }) => void): Promise<void> {
  try { const { risorsa } = await importaImmagine(f, f.name || g.titolo, 'copertina'); su({ copertina: risorsa.id }); avvisa(detto(g), { azione: { nome: t('Annulla¦passo'), fai: () => su({ copertina: g.copertina }) } }); } catch (e) { segnalaErrore(e); }
}
export const mettiCopertina = (g: Gioco, f: File): Promise<number> => mettiCopertine([{ g, f }]).catch((e: unknown) => { segnalaErrore(e); return 0; });
/** Vero se ciò che si sta trascinando può essere una copertina: un file, oppure un'immagine presa da un'altra pagina web. */
export const portaCopertina = (d: DataTransfer): boolean => d.types.includes('Files') || d.types.includes('text/uri-list');
/** Le immagini lasciate cadere. Da un'altra pagina web a volte arriva solo l'indirizzo: da lì l'app non scarica niente, ma dice come fare. */
export function copertineCadute(d: DataTransfer): File[] {
  const f = immaginiTra(d.files); if (!f.length) { if (d.types.includes('Files')) avvisa('Qui si possono trascinare solo immagini.', { errore: true }); else avvisa('Da quella pagina arriva solo l’indirizzo. Tasto destro, «Copia immagine», poi Ctrl+V sopra il gioco.', { dura: 9000 }); } return f;
}
/** Apre la scelta dei file. Il campo nasce solo quando serve: con mille giochi ce ne sarebbero mille nascosti nella pagina. */
export function scegliImmagini(dopo: (f: File[]) => void, tante = false): void {
  const i = document.createElement('input'); i.type = 'file'; i.accept = FORMATI_FOTO; i.multiple = tante; i.hidden = true; i.addEventListener('change', () => { const f = [...(i.files ?? [])]; i.remove(); if (f.length) dopo(f); }); i.addEventListener('cancel', () => i.remove()); document.body.append(i); i.click();
}
export const scegliCopertina = (g: Gioco): void => scegliImmagini((f) => void mettiCopertina(g, f[0]!));
