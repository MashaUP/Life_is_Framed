// Un mese alla volta, con la foto di ogni giorno. Un giorno con una cosa sola la apre; con più cose, o nessuna, dice che cosa c'è e che cosa si può aggiungere.
import { useMemo, useRef, useState, type PointerEvent as PuntatoreReact, type ReactElement } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { dataLunga, giorno, type VoceLinea } from '../../dati/ricordi.ts';
import { mese as componi, mesePieno, nomiGiorni, primoGiorno, spostaMese } from '../../modelli/calendario.ts';
import { linguaApp, mesi, t, tn } from '../../nucleo/lingue.ts';
import { Foto } from '../comuni.tsx';
import { FERMO, sulBordo, VELOCE, VIA } from '../gesti.ts';
import { useRicordato } from '../percorso.ts';
import { preferenze } from '../usa.ts';

export function Calendario({ voci, apri, aggiungi }: { voci: readonly VoceLinea[]; apri: (x: VoceLinea) => void; aggiungi: (giorno: string) => void }): ReactElement {
  const oggi = giorno(Date.now()), ora = { anno: Number(oggi.slice(0, 4)), mese: Number(oggi.slice(5, 7)) }, [m, setM] = useRicordato('diario-mese', ora, true), [scelto, setScelto] = useState<string | null>(null), primo = useMemo(() => primoGiorno(), []), nomi = useMemo(() => nomiGiorni(linguaApp(), primo), [primo]);
  const c = useMemo(() => componi(voci, m.anno, m.mese, primo), [voci, m, primo]), passa = (di: number): void => { setScelto(null); setM(spostaMese(m, di)); }, titolo = `${mesi()[m.mese - 1]} ${m.anno}`, delGiorno = scelto ? c.settimane.flat().find((x) => x.data === scelto)?.voci ?? [] : [], prima = mesePieno(voci, m, -1), dopo = mesePieno(voci, m, 1);
  // Scorrere di lato cambia mese, come le pagine di un calendario. I pulsanti ai lati del nome fanno la stessa cosa
  const dito = useRef<{ x: number; y: number; t: number } | null>(null), giu = (e: PuntatoreReact): void => { dito.current = e.pointerType !== 'mouse' && e.isPrimary && preferenze().gesti.scorri && !sulBordo(e.clientX) ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null; }, su = (e: PuntatoreReact): void => { const d = dito.current; dito.current = null; if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (Math.abs(dx) < FERMO * 2 || Math.abs(dx) < Math.abs(dy) * 1.4) return; if (Math.abs(dx) > VIA || Math.abs(dx) / Math.max(1, e.timeStamp - d.t) > VELOCE) passa(dx < 0 ? 1 : -1); };
  const vaiA = (x: { anno: number; mese: number }): ReactElement => <button type="button" className="p piccolo" onClick={() => { setScelto(null); setM(x); }}>{t('Vai a {1}', `${mesi()[x.mese - 1]} ${x.anno}`)}</button>;
  return (
    <section className="calendario" aria-label={t('Calendario, {1}', titolo)}>
      <header><button type="button" className="pi" aria-label="Mese precedente" onClick={() => passa(-1)}><ChevronLeft size={21} /></button><h2 aria-live="polite">{titolo}</h2><button type="button" className="pi" aria-label="Mese successivo" onClick={() => passa(1)}><ChevronRight size={21} /></button>{(m.anno !== ora.anno || m.mese !== ora.mese) && <button type="button" className="p piccolo spinge" onClick={() => { setScelto(null); setM(ora); }}>Oggi</button>}</header>
      <table onPointerDown={giu} onPointerUp={su} onPointerCancel={() => { dito.current = null; }}>
        <thead><tr>{nomi.map((g) => <th key={g.lungo} scope="col" abbr={g.lungo}>{g.corto}</th>)}</tr></thead>
        <tbody>{c.settimane.map((s, i) => <tr key={i}>{s.map((x, j) => { if (!x.data) return <td key={j} />; const foto = x.voci.find((v) => v.foto[0])?.foto[0], n = x.voci.length; return (
          <td key={j}><button type="button" className={`${foto ? 'con-foto' : n ? 'con-voci' : ''}${x.data === oggi ? ' oggi' : ''}`} aria-pressed={x.data === scelto} aria-label={n ? t('{1}: {2}', dataLunga(x.data), n === 1 ? x.voci[0]!.titolo : tn(n, '{1} ricordo', '{1} ricordi')) : dataLunga(x.data)} onClick={() => { if (n === 1) apri(x.voci[0]!); else setScelto(x.data === scelto ? null : x.data); }}>{foto && <Foto id={foto} alt="" />}<b>{x.giorno}</b>{!foto && n > 0 && <span className="titolino" aria-hidden="true">{x.voci[0]!.titolo}</span>}{n > 1 && <i aria-hidden="true">{n}</i>}</button></td>); })}</tr>)}</tbody>
      </table>
      {scelto && <div className="del-giorno"><h3>{dataLunga(scelto)}</h3>{delGiorno.length > 0 && <Elenchino l={delGiorno} apri={apri} />}<button type="button" className="p piccolo" onClick={() => aggiungi(scelto)}><Plus size={16} />Aggiungi un ricordo di questo giorno</button></div>}
      {c.senzaGiorno.length > 0 && <div className="del-giorno"><h3>Senza un giorno preciso</h3><Elenchino l={c.senzaGiorno} apri={apri} /></div>}
      {!c.quante && !scelto && <div className="del-giorno"><p className="tenue">In questo mese non c’è ancora niente.</p><div className="riga capo">{prima && vaiA(prima)}{dopo && vaiA(dopo)}</div></div>}
    </section>
  );
}
const Elenchino = ({ l, apri }: { l: readonly VoceLinea[]; apri: (x: VoceLinea) => void }): ReactElement => <ul>{l.map((v) => <li key={v.origine + v.id}><button type="button" onClick={() => apri(v)}>{v.foto[0] && <Foto id={v.foto[0]} alt="" />}<span className="taglia">{v.titolo}</span></button></li>)}</ul>;
