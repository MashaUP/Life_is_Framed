// Un file aperto in un punto dell'app e guardato in un altro: chi lo apre lo lascia qui, la pagina giusta lo prende appena compare.
import { useEffect } from 'react';
import { leggiBackup, type Anteprima } from '../dati/backup.ts';
import { prendi } from '../dati/db.ts';
import { notificaProgetti } from '../dati/progetti.ts';
import type { Id } from '../nucleo/tipi.ts';
import { avvisa, segnalaErrore } from './avvisi.tsx';
import type { FotoLetta } from './comuni.tsx';
import { vai } from './percorso.ts';
import { useStabile } from './usa.ts';

let arrivo: Anteprima | null = null;
const aspettano = new Set<() => void>();
export function lasciaArrivo(a: Anteprima): void { arrivo = a; for (const f of aspettano) f(); }
export function useArrivo(mio: (a: Anteprima) => boolean, apri: (a: Anteprima) => void): void {
  const prendi = useStabile(() => { if (arrivo && mio(arrivo)) { const a = arrivo; arrivo = null; apri(a); } });
  useEffect(() => { prendi(); aspettano.add(prendi); return () => { aspettano.delete(prendi); }; }, [prendi]);
}

/** Foto mandate a un progetto che si sta per aprire: l'editor le prende appena è pronto. */
let perProgetto: { id: Id; foto: readonly FotoLetta[] } | null = null;
export const mandaAlProgetto = (id: Id, foto: readonly FotoLetta[]): void => { perProgetto = { id, foto }; };
export function ritiraFoto(id: Id): readonly FotoLetta[] { if (perProgetto?.id !== id) return []; const l = perProgetto.foto; perProgetto = null; return l; }

/** Se il progetto appena arrivato è una sfida se ne occupa la sua finestra: chi sfida, che cosa fare, o le due scene accanto. */
export async function seSfida(id: Id | null | undefined): Promise<boolean> { const p = id ? await prendi('progetti', id) : undefined; if (!p?.sfida) return false; await (await import('./Sfida.tsx')).arrivaSfida(p); return true; }

/** Apre un file .lifeframed. Un progetto si aggiunge subito agli altri; una libreria o un backup vanno alla loro pagina, che dice che cosa contengono prima di toccare qualcosa. «subito» apre il progetto appena importato: succede quando si è toccato proprio quel file. */
export async function apriArchivio(f: Blob, subito = false): Promise<void> {
  try {
    const a = await leggiBackup(f); if (a.tipo !== 'progetto') { lasciaArrivo(a); vai(a.tipo === 'libreria' ? '/libreria/pacchetti' : '/impostazioni/dati'); return; }
    const n = await a.applica('unisci'); notificaProgetti(); if (!n.progettoId) return;
    if (await seSfida(n.progettoId)) return;
    if (subito) vai(`/progetto/${n.progettoId}`); else avvisa('Progetto importato', { azione: { nome: 'Aprilo', fai: () => vai(`/progetto/${n.progettoId}`) } });
  } catch (e) { segnalaErrore(e, 'Non riesco ad aprire questo file.', () => void apriArchivio(f, subito)); }
}
