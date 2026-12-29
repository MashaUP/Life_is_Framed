// «Collegati»: in ogni scheda, le altre cose dell'app che parlano della stessa. Una foto in comune basta a unirle.
import { useMemo, type ReactElement } from 'react';
import { indice, legami, type Genere, type Legame } from '../dati/legami.ts';
import { dataLunga } from '../dati/ricordi.ts';
import type { Id } from '../nucleo/tipi.ts';
import { Foto } from './comuni.tsx';
import { Disegno } from './disegno.tsx';
import { useTavole } from './libreria/tavole.ts';
import { usePersonaggi } from './personaggi.ts';
import { useDelDiario, useTabella } from './usa.ts';

const NOMI: Record<Genere, string> = { progetto: 'Progetto', diario: 'Pagina di diario', ricordo: 'Ricordo', 'ricordo-gioco': 'Ricordo di gioco', gioco: 'Gioco', luogo: 'Luogo', moodboard: 'Moodboard', personaggio: 'Personaggio' };
const SEGNI: Record<Genere, string> = { progetto: 'istantanea', diario: 'quaderno', ricordo: 'cuore', 'ricordo-gioco': 'joypad', gioco: 'joypad', luogo: 'segnaposto', moodboard: 'graffetta', personaggio: 'persona' };
const PERCHE: Record<Legame['perche'], string> = { scelto: '', foto: 'stessa foto', luogo: 'stesso luogo' };

/** I collegamenti di una scheda, sempre aggiornati. */
export function useLegami(genere: Genere, id: Id): Legame[] | undefined {
  const progetti = useTabella('progetti'), diario = useDelDiario('diario'), ricordi = useDelDiario('ricordi'), ricordiGioco = useDelDiario('ricordiGioco'), giochi = useTabella('giochi'), luoghi = useDelDiario('luoghi'), tavole = useTavole(), personaggi = usePersonaggi();
  const m = useMemo(() => (progetti && diario && ricordi && ricordiGioco && giochi && luoghi && tavole && personaggi ? indice({ progetti, diario, ricordi, ricordiGioco, giochi, luoghi, tavole, personaggi }) : undefined), [progetti, diario, ricordi, ricordiGioco, giochi, luoghi, tavole, personaggi]);
  return useMemo(() => (m ? legami(m, genere, id) : undefined), [m, genere, id]);
}

export function Collegati({ genere, id, titolo = 'Collegati', senza = [], vuoto, esci }: { genere: Genere; id: Id; titolo?: string; /** Generi che la scheda mostra già per conto suo. */ senza?: readonly Genere[]; vuoto?: string; /** Nelle finestre: chiude prima di andare via, così non si perde ciò che si stava scrivendo. */ esci?: (vai: () => void) => void }): ReactElement | null {
  const l = (useLegami(genere, id) ?? []).filter((x) => !senza.includes(x.genere)); if (!l.length) return vuoto ? <section className="collegati"><h2>{titolo}</h2><p className="tenue">{vuoto}</p></section> : null;
  return (
    <section className="collegati"><h2>{titolo}</h2><ul>{l.slice(0, 24).map((x) => (
      <li key={`${x.genere}:${x.id}`}><a href={`#${x.vai}`} onClick={esci ? (e) => { e.preventDefault(); esci(() => { location.hash = x.vai; }); } : undefined}>{x.foto ? <Foto id={x.foto} alt="" /> : <span className="segno"><Disegno chiave={SEGNI[x.genere]} lato={26} /></span>}<span><strong>{x.titolo}</strong><span className="minuto">{[NOMI[x.genere], x.quando && x.genere !== 'gioco' && x.genere !== 'moodboard' && x.genere !== 'personaggio' ? dataLunga(x.quando) : '', PERCHE[x.perche]].filter(Boolean).join(', ')}</span></span></a></li>))}</ul></section>
  );
}
