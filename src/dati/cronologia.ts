// «Annulla» anche dopo aver chiuso l'app: gli ultimi passi di ogni progetto restano nell'archivio, finché il progetto è quello che si era lasciato.
// I passi condividono tra loro tutto ciò che non cambia, e l'archivio conserva anche questo: quaranta pesano poco più di uno. Fuori da backup e copie.
import type { Passo } from '../nucleo/storia.ts';
import type { Id, Progetto } from '../nucleo/tipi.ts';
import { chiavi, leggiValore, scrivi, type Modifica } from './db.ts';

export const CRONOLOGIA = 'cronologia-';
const PASSI = 40, PROGETTI = 8, MESE = 30 * 86_400_000;
export interface Istante { progetto: Progetto; indice: number }
interface Riga { revisione: number; modificato: number; quando: number; indice: number; passi: Passo<Istante>[] }

export async function conservaCronologia(p: Progetto, passi: readonly Passo<Istante>[], posizione: number): Promise<void> {
  const da = Math.max(0, Math.min(posizione, passi.length - PASSI)), riga: Riga = { revisione: p.revisione, modificato: p.modificato, quando: Date.now(), indice: posizione - da, passi: passi.slice(da, da + PASSI) };
  await scrivi([{ t: 'valori', metti: { id: CRONOLOGIA + p.id, valore: riga } }]);
}

/** I passi di prima, se da allora il progetto non è cambiato altrove: in un'altra scheda, con un ripristino, da un altro dispositivo. */
export async function leggiCronologia(p: Progetto): Promise<{ passi: Passo<Istante>[]; indice: number } | null> {
  const r = await leggiValore<Riga | null>(CRONOLOGIA + p.id, null); if (!r || !Array.isArray(r.passi) || r.passi.length < 2 || r.revisione !== p.revisione || r.modificato !== p.modificato || !r.passi[r.indice]) return null;
  // Preferiti e archivio si cambiano anche fuori dall'editor: «Annulla» non deve toccarli
  const { preferito, miniatura, revisione } = p, fuori = { preferito, miniatura, revisione, ...(p.archiviato === undefined ? {} : { archiviato: p.archiviato }) };
  return { indice: r.indice, passi: r.passi.map((x) => ({ ...x, gruppo: null, stato: { ...x.stato, progetto: { ...x.stato.progetto, ...fuori } } })) };
}

/** Tiene quelle dei progetti aperti per ultimi. */
export async function sfoltisciCronologie(): Promise<void> {
  const l = (await Promise.all((await chiavi('valori')).filter((k) => k.startsWith(CRONOLOGIA)).map(async (id) => ({ id, quando: (await leggiValore<Riga | null>(id, null))?.quando ?? 0 })))).sort((a, b) => b.quando - a.quando), ora = Date.now();
  await scrivi(l.filter((x, i) => i >= PROGETTI || ora - x.quando > MESE).map(({ id }): Modifica => ({ t: 'valori', togli: id })));
}
export const chiaveCronologia = (id: Id): string => CRONOLOGIA + id;
