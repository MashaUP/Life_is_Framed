// La vista a scaffale: le scatole in fila sui ripiani, girate di tre quarti. Chi manca lascia il posto vuoto, chi è desiderato ha il cuore.
import type { ReactElement } from 'react';
import { Check, Heart } from 'lucide-react';
import { eCompletato } from '../../dati/collezione.ts';
import type { Gioco } from '../../dati/tipi-dati.ts';
import { frontespizio } from '../frontespizio.ts';
import { anno, Copertina, inBreve, type Dati } from './comuni.tsx';

export function Scaffale({ l, d }: { l: readonly Gioco[]; d: Dati }): ReactElement {
  return (
    <ul className="mensole">{l.map((g) => {
      const copie = d.per.get(g.id) ?? [], ho = copie.length > 0, digitale = ho && copie.every((c) => c.formato === 'digitale');
      return <li key={g.id} className={ho ? (digitale ? 'digitale-solo' : '') : 'manca'}><a href={`#/collezione/gioco/${g.id}`} title={g.titolo} aria-label={`${g.titolo}, ${anno(g)}. ${inBreve(g, copie)}`}><span className="costola" style={{ background: frontespizio(g).sfondo }} aria-hidden="true"><b>{g.titolo.replace(/^Life is Strange: /, '')}</b></span><Copertina g={g} />{eCompletato(g.progresso.stato) && <span className="timbro"><Check size={14} strokeWidth={3} /></span>}{g.desiderato && !ho && <span className="timbro cuore"><Heart size={13} fill="currentColor" /></span>}</a></li>;
    })}</ul>
  );
}
