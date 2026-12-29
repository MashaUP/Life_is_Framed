// Fare un backup, da qualunque punto dell'app: tutto, oppure solo una parte.
import { backupCompleto, backupParziale, type Parte } from '../dati/backup.ts';
import { oggi } from '../dati/ricordi.ts';
import { t } from '../nucleo/lingue.ts';
import { VERSIONE } from '../servizi/aggiornamenti.ts';
import { salvaFile } from '../servizi/salva.ts';
import { avvisa, segnalaErrore } from './avvisi.tsx';
import { peso } from './comuni.tsx';
import { cambiaPreferenze } from './usa.ts';

const SETTIMANE = 4 * 7 * 86_400_000;
export type StatoBackup = 'mai' | 'vecchio' | 'recente' | 'inutile';
/** Si consiglia una copia solo quando c'è qualcosa da perdere: qualche progetto, e nessun backup da un mese. */
export const statoBackup = (ultimo: number, cose: number, adesso = Date.now()): StatoBackup => (!ultimo ? (cose >= 3 ? 'mai' : 'inutile') : adesso - ultimo > SETTIMANE ? 'vecchio' : 'recente');

export async function faiBackup(avanti: (s: string) => void, parti: readonly Parte[] | null = null): Promise<boolean> {
  avanti('Preparo il backup…');
  try {
    const passo = (n: number, tot: number): void => avanti(`Preparo il backup: ${n} di ${tot} immagini`), b = parti ? await backupParziale(parti, VERSIONE, passo) : await backupCompleto(VERSIONE, passo), r = await salvaFile(b, `Life_is_Framed_${parti ? `${parti.join('_')}_` : ''}${oggi()}.lifeframed`);
    if (!parti) cambiaPreferenze({ ultimoBackup: Date.now() }); avvisa(t('Backup di {1} salvato in {2}', peso(b.size), r.dove)); return true;
  } catch (e) { segnalaErrore(e, 'Non sono riuscito a fare il backup.', () => void faiBackup(avanti, parti)); return false; } finally { avanti(''); }
}
