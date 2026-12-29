// Lo scaffale del collezionista: in alto la vetrina con i pezzi speciali, poi un ripiano per piattaforma con le scatole in fila, girate di tre quarti.
// I giochi in digitale stanno su un ripiano loro; chi manca lascia il posto vuoto, chi è desiderato ha il cuore.
import type { ReactElement } from 'react';
import { Check, Heart } from 'lucide-react';
import { eCompletato } from '../../dati/collezione.ts';
import type { Copia, Gioco } from '../../dati/tipi-dati.ts';
import { eNomeDato, t } from '../../nucleo/lingue.ts';
import { frontespizio } from '../frontespizio.ts';
import { useApre } from '../scelta.tsx';
import { anno, Copertina, inBreve, sigla, type Dati } from './comuni.tsx';

/** La fascia in cima alla scatola: un colore per famiglia di console, senza marchi. */
const FASCE: readonly (readonly [RegExp, string])[] = [[/playstation/i, '#2456a8'], [/xbox/i, '#3a7d33'], [/switch|nintendo/i, '#b9383c'], [/pc|mac|linux|steam/i, '#4a5266']];
const fascia = (p: string): string => FASCE.find(([r]) => r.test(p))?.[1] ?? '#6a5a7c';
const speciale = (c: Copia): boolean => c.formato === 'fisico' && !!c.edizione.trim() && !eNomeDato(c.edizione, 'Standard');

interface Pezzo { chiave: string; g: Gioco; c?: Copia | undefined }
interface Mensola { nome: string; l: readonly Pezzo[]; classe?: string }
function Ripiano({ nome, l, d, classe = '', meta }: Mensola & { d: Dati; /** Due ripiani corti stanno sulla stessa riga. */ meta: boolean }): ReactElement {
  return <section className={`ripiano${meta ? ' meta' : ''}`}><h3 className="targhetta">{nome}<span>{l.length}</span></h3><ul className="mensole">{l.map(({ chiave, g, c }) => <Scatola key={chiave} g={g} c={c} d={d} classe={classe} />)}</ul></section>;
}
function Scatola({ g, c, d, classe }: { g: Gioco; c?: Copia | undefined; d: Dati; classe: string }): ReactElement {
  const copie = d.per.get(g.id) ?? [], corto = g.titolo.replace(/^Life is Strange: /, ''), apre = useApre(g.id);
  return (
    <li className={`${classe}${apre.preso ? ' presa' : ''}`} data-gioco={g.id} data-scelta={g.id}><a href={`#/collezione/gioco/${g.id}`} title={g.titolo} aria-label={`${g.titolo}, ${anno(g)}. ${inBreve(g, copie)}`} {...apre.props}>{apre.segno}<span className="costola" style={{ background: frontespizio(g).sfondo }} aria-hidden="true">{c && <i style={{ background: fascia(c.piattaforma) }} />}<b>{corto}</b></span><Copertina g={g} />{c && !g.copertina && <span className="fascia" style={{ background: fascia(c.piattaforma) }} aria-hidden="true">{sigla(c.piattaforma)}</span>}{eCompletato(g.progresso.stato) && <span className="timbro"><Check size={14} strokeWidth={3} /></span>}{g.desiderato && !copie.length && <span className="timbro cuore"><Heart size={13} fill="currentColor" /></span>}</a></li>
  );
}

/** Quante scatole stanno comode su mezzo ripiano. */
const CORTO = 5;
/** Quali ripiani dividono la riga con quello accanto: solo se sono corti tutti e due, così non resta mai un vuoto a lato. */
function aMeta(quante: readonly number[]): boolean[] {
  const m = quante.map(() => false); for (let i = 0; i + 1 < quante.length; i++) if (quante[i]! <= CORTO && quante[i + 1]! <= CORTO) { m[i] = m[i + 1] = true; i++; } return m;
}

export function Scaffale({ l, d }: { l: readonly Gioco[]; d: Dati }): ReactElement {
  const di = (g: Gioco): readonly Copia[] => d.per.get(g.id) ?? [], scatole = l.flatMap((g) => di(g).filter((c) => c.formato === 'fisico').map((c): Pezzo => ({ chiave: c.id, g, c }))), piattaforme = [...new Set(scatole.map((x) => x.c!.piattaforma))].sort((a, b) => scatole.filter((x) => x.c!.piattaforma === b).length - scatole.filter((x) => x.c!.piattaforma === a).length || a.localeCompare(b));
  // In vetrina va ciò che ha un'edizione speciale o cinque stelle: poche cose, viste di fronte
  const vetrina = l.flatMap((g): (Pezzo & { targa: string })[] => { const c = di(g).find(speciale); return c ? [{ chiave: g.id, g, c, targa: c.edizione }] : g.voto === 5 && di(g).length ? [{ chiave: g.id, g, targa: t('Cinque stelle') }] : []; }).slice(0, 8);
  const digitali = l.filter((g) => di(g).length > 0 && di(g).every((c) => c.formato === 'digitale')), mancano = l.filter((g) => !di(g).length);
  const ripiani: Mensola[] = [...piattaforme.map((p) => ({ nome: p || 'Altro', l: scatole.filter((x) => x.c!.piattaforma === p) })), { nome: 'In digitale', l: digitali.map((g) => ({ chiave: g.id, g, c: di(g)[0] })), classe: 'digitale-solo' }, { nome: scatole.length || digitali.length ? 'Posti ancora vuoti' : 'Da riempire', l: mancano.map((g) => ({ chiave: g.id, g })), classe: 'manca' }].filter((x) => x.l.length > 0), meta = aMeta(ripiani.map((x) => x.l.length));
  return (
    <div className="scaffalatura">
      {vetrina.length > 0 && <section className="teca" aria-label="In vetrina"><h3 className="targhetta">In vetrina</h3><ul>{vetrina.map((x) => <li key={x.chiave}><a href={`#/collezione/gioco/${x.g.id}`} aria-label={`${x.g.titolo}: ${x.targa}`}><Copertina g={x.g} grande /></a><span className="targa">{x.targa}</span></li>)}</ul></section>}
      {ripiani.map((x, i) => <Ripiano key={x.nome} {...x} d={d} meta={meta[i]!} />)}
    </div>
  );
}
