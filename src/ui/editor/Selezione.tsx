// Cassetto della selezione: scegliere il soggetto nella foto, a mano o con un aiuto, e rifinire il bordo.
import type { ReactElement } from 'react';
import { BoxSelect, Brush, CircleDashed, Cpu, Eraser, Lasso, Magnet, Pentagon, Plus, Spline, WandSparkles } from 'lucide-react';
import { fornitori } from '../../ai/fornitori.ts';
import { azioniDi, nomeDi, soggetti } from '../../modelli/operazioni.ts';
import { Cursore, Levetta, Scelte } from '../comuni.tsx';
import { useTelefono } from '../usa.ts';
import { Automatica } from './Automatica.tsx';
import { Cerchia } from './Cerchia.tsx';
import { permessoAi } from '../occhi.ts';
import { Sezione } from './controlli.tsx';
import type { Rifinitura } from './selettore.ts';
import { DI_MASCHERA, useEditore, usePagina, useStato, type Stato, type Strumento } from './stato.ts';

const STRUMENTI: readonly { v: Strumento; nome: string; icona: ReactElement; aiuto: string }[] = [
  { v: 'guidata', nome: 'Guidata', icona: <BoxSelect size={20} />, aiuto: 'Trascina un riquadro intorno al soggetto: il bordo si trova da solo. Poi correggi con «Sì» e «No».' },
  { v: 'pennello', nome: 'Pennello', icona: <Brush size={20} />, aiuto: 'Dipingi sul soggetto. Con Alt cancelli.' },
  { v: 'gomma', nome: 'Gomma', icona: <Eraser size={20} />, aiuto: 'Togli dalla selezione ciò che non c’entra.' },
  { v: 'lazo', nome: 'Lazo', icona: <Lasso size={20} />, aiuto: 'Disegna il contorno a mano libera, tutto d’un fiato.' },
  { v: 'magnetico', nome: 'Magnetico', icona: <Magnet size={20} />, aiuto: 'Tocca lungo il bordo: la linea si attacca ai contorni della foto. Doppio tocco per chiudere.' },
  { v: 'poligono', nome: 'Poligono', icona: <Pentagon size={20} />, aiuto: 'Un tocco per ogni angolo. Doppio tocco, o il primo punto, per chiudere.' },
  { v: 'punti', nome: 'Punti', icona: <Spline size={20} />, aiuto: 'Trascina i punti del bordo. Tocca la linea per aggiungerne uno, due volte su un punto per toglierlo.' },
  { v: 'bacchetta', nome: 'Bacchetta', icona: <WandSparkles size={20} />, aiuto: 'Un tocco sceglie i colori simili: comodo per cieli e muri.' },
];
const CERCHIA = { v: 'cerchia' as const, nome: 'Cerchia', icona: <CircleDashed size={20} />, aiuto: 'Trascina intorno alla cosa. Poi le dai un nome e delle azioni.' };
/** Nell'ordine in cui stanno in fila sul telefono: «Cerchia» tra i primi, così si vede quando è in uso. */
export const NOMI_STRUMENTI = new Map([STRUMENTI[0]!, CERCHIA, ...STRUMENTI.slice(1)].map((s) => [s.v, s]));

export function SoggettiDaScegliere(): ReactElement {
  const ed = useEditore(), p = usePagina(), attivo = ed.soggettoAttivo; useStato((s) => s.scelti);
  return <div className="gettoni" role="group" aria-label="Soggetto da selezionare"><button type="button" className="gettone" aria-pressed={!attivo} onClick={() => ed.scegli([])}><Plus size={13} />Nuovo</button>{soggetti(p).map((s) => <button key={s.id} type="button" className="gettone" aria-pressed={attivo?.id === s.id} onClick={() => ed.scegli([s.id])}>{s.nome}</button>)}</div>;
}

export function OpzioniStrumento(): ReactElement | null {
  const ed = useEditore(), s = useStato((x) => x.strumento), m = useStato((x) => x.maschera), pe = useStato((x) => x.pennello);
  const ma = (x: Partial<Stato['maschera']>): void => ed.imposta({ maschera: { ...m, ...x } }), pen = (x: Partial<Stato['pennello']>): void => ed.imposta({ pennello: { ...pe, ...x } });
  if (!DI_MASCHERA.has(s)) return null;
  const unione = <Scelte etichetta="Come si unisce alla selezione" valore={m.unione === 'sostituisci' ? 'aggiungi' : m.unione} cambia={(v) => ma({ unione: v })} voci={[{ v: 'aggiungi', nome: 'Aggiungi' }, { v: 'togli', nome: 'Togli' }, { v: 'incrocia', nome: 'Incrocia' }]} />;
  return (
    <div className="colonna">
      {s === 'cerchia' && <Scelte etichetta="Quanti giri" valore={m.giri} cambia={(giri) => ma({ giri })} voci={[{ v: 'tanti', nome: 'Più giri' }, { v: 'uno', nome: 'Un giro' }]} />}
      {s === 'guidata' && <Scelte etichetta="Cosa indichi" valore={m.guida} cambia={(guida) => ma({ guida })} voci={[{ v: 'riquadro', nome: 'Riquadro' }, { v: 'si', nome: 'Sì, questo' }, { v: 'no', nome: 'No, questo' }]} />}
      {(s === 'pennello' || s === 'gomma' || (s === 'guidata' && m.guida !== 'riquadro')) && <Cursore nome="Dimensione" valore={pe.dimensione} min={4} max={260} base={60} cambia={(dimensione) => pen({ dimensione })} />}
      {(s === 'pennello' || s === 'gomma') && <><Cursore nome="Durezza" valore={pe.durezza} min={0} max={100} base={70} unita="%" cambia={(durezza) => pen({ durezza })} /><Levetta nome="Segui la pressione della penna" attiva={pe.pressione} cambia={(pressione) => pen({ pressione })} /></>}
      {(s === 'lazo' || s === 'magnetico' || s === 'poligono' || s === 'bacchetta') && unione}
      {s === 'bacchetta' && <><Cursore nome="Tolleranza" valore={m.tolleranza} min={2} max={90} base={24} cambia={(tolleranza) => ma({ tolleranza })} /><Levetta nome="Solo la zona toccata" spiega="Altrimenti sceglie quel colore in tutta la foto" attiva={m.contigua} cambia={(contigua) => ma({ contigua })} /></>}
      {s === 'punti' && <Cursore nome="Quantità di punti" valore={m.dettaglio} min={0} max={100} base={50} cambia={(dettaglio) => ma({ dettaglio })} />}
    </div>
  );
}

export function PanSelezione(): ReactElement {
  const ed = useEditore(), p = usePagina(), s = useStato((x) => x.strumento), m = useStato((x) => x.maschera), occupato = useStato((x) => x.occupato), attivo = ed.soggettoAttivo, st = NOMI_STRUMENTI.get(s); useStato((x) => x.scelti);
  const rif = (quale: Rifinitura, nome: string, forza = 1): ReactElement => <button type="button" className="gettone" disabled={!attivo?.maschera || !!occupato} onClick={() => { if (!DI_MASCHERA.has(ed.stato.strumento)) ed.usa('pennello'); void ed.tavolo?.selettore.rifinisci(quale, forza); }}>{nome}</button>, ai = fornitori()[0];
  const telefono = useTelefono(), pronto = telefono && attivo?.maschera && !azioniDi(p, attivo) && !nomeDi(p, attivo); // sul computer lo stesso invito è già a destra, tra le proprietà
  return (
    <div className="colonna">
      <Automatica />
      <Cerchia />
      <SoggettiDaScegliere />
      <div className="strumenti" role="group" aria-label="Strumenti di selezione">{STRUMENTI.map((x) => <button key={x.v} type="button" aria-pressed={s === x.v} title={x.aiuto} onClick={() => ed.usa(s === x.v ? 'seleziona' : x.v)}>{x.icona}<span>{x.nome}</span></button>)}</div>
      <p className="tenue aiuto">{st ? st.aiuto : 'Scegli uno strumento e indica il soggetto nella foto.'}</p>
      {s !== 'cerchia' && <OpzioniStrumento />}
      {pronto && <button type="button" className="p primo" onClick={() => { ed.usa('seleziona'); ed.scegli([attivo.id]); ed.imposta({ foglio: 'proprieta' }); }}>Aggiungi nome e azioni</button>}
      <Sezione titolo="Rifinisci il bordo" chiusa={!attivo?.maschera}>
        <div className="gettoni">{rif('aderisci', 'Fai aderire al bordo')}{rif('leviga', 'Leviga')}{rif('allarga', 'Allarga')}{rif('stringi', 'Stringi')}{rif('sfuma', 'Sfuma')}{rif('pulisci', 'Togli isole e buchi')}{rif('inverti', 'Inverti')}{rif('svuota', 'Svuota')}</div>
        <Scelte etichetta="Come si vede la selezione" valore={m.vista} cambia={(vista) => ed.imposta({ maschera: { ...m, vista } })} voci={[{ v: 'velo', nome: 'Velo' }, { v: 'nero', nome: 'Su nero' }, { v: 'nessuna', nome: 'Nascosta' }]} />
        {attivo && <button type="button" className="p piccolo" onClick={() => ed.duplica()}>Duplica soggetto e selezione</button>}
      </Sezione>
      <Sezione titolo="Solo il ritaglio" chiusa>
        <p className="tenue aiuto">Trova da solo il bordo del soggetto, senza scrivere nomi e azioni.</p>
        {ai && <button type="button" className="p" disabled={!!occupato || !ed.fotoAttiva} onClick={() => void (async () => { if (!(await permessoAi())) return; if (!DI_MASCHERA.has(ed.stato.strumento)) ed.usa('pennello'); void ed.tavolo?.selettore.automatica(ai); })()}><Cpu size={17} />{attivo?.riquadro ? `Rifai «${attivo.nome}»` : 'Trova il soggetto'}</button>}
      </Sezione>
    </div>
  );
}
