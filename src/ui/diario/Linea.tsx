// Linea del tempo: progetti, pagine di diario, ricordi e momenti di gioco in ordine di data. Le date si correggono a mano.
import { useMemo, useState, type ReactElement } from 'react';
import { CalendarDays, Pencil, Plus } from 'lucide-react';
import { metti } from '../../dati/db.ts';
import { notificaProgetti } from '../../dati/progetti.ts';
import { cercaLinea, componiLinea, dataLunga, MESI, nuovoRicordo, raggruppa, titoliGiochi, type OrigineRicordo, type VoceLinea } from '../../dati/ricordi.ts';
import type { Ricordo, RicordoGioco } from '../../dati/tipi-dati.ts';
import { segnalaErrore } from '../avvisi.tsx';
import { Attesa, Campo, Cerca, Finestra, Foto, Invito, Levetta } from '../comuni.tsx';
import { useTabella } from '../usa.ts';
import { ModuloRicordo, ModuloRicordoGioco } from './moduli.tsx';

const NOMI: Record<OrigineRicordo, string> = { progetto: 'Progetti', diario: 'Diario', ricordo: 'Ricordi', gioco: 'Giochi' }, UNO: Record<OrigineRicordo, string> = { progetto: 'Progetto', diario: 'Diario', ricordo: 'Ricordo', gioco: 'Ricordo di gioco' };
export function Linea(): ReactElement {
  const progetti = useTabella('progetti'), diario = useTabella('diario'), ricordi = useTabella('ricordi'), rg = useTabella('ricordiGioco'), giochi = useTabella('giochi'), [t, setT] = useState(''), [origini, setO] = useState<OrigineRicordo[]>([]), [tag, setTag] = useState(''), [conFoto, setCF] = useState(false), [modulo, setModulo] = useState<{ v: Ricordo; nuovo: boolean } | null>(null), [gioco, setGioco] = useState<RicordoGioco | null>(null), [data, setData] = useState<VoceLinea | null>(null);
  const tutto = useMemo(() => componiLinea({ progetti: progetti ?? [], diario: diario ?? [], ricordi: ricordi ?? [], giochi: rg ?? [], titoli: titoliGiochi(giochi ?? []) }), [progetti, diario, ricordi, rg, giochi]), filtrato = useMemo(() => raggruppa(cercaLinea(tutto, { testo: t, origini, tag, conFoto })), [tutto, t, origini, tag, conFoto]), tags = [...new Set(tutto.flatMap((x) => x.tag))].sort((a, b) => a.localeCompare(b, 'it'));
  if (!progetti || !diario || !ricordi || !rg) return <Attesa />;
  const apri = (x: VoceLinea): void => { if (x.origine === 'progetto') location.hash = `/progetto/${x.id}`; else if (x.origine === 'diario') location.hash = `/diario/pagine/${x.id}`; else if (x.origine === 'ricordo') { const r = ricordi.find((y) => y.id === x.id); if (r) setModulo({ v: r, nuovo: false }); } else { const r = rg.find((y) => y.id === x.id); if (r) setGioco(r); } };
  const aggiungi = <button type="button" className="p primo" onClick={() => setModulo({ v: nuovoRicordo(), nuovo: true })}><Plus size={17} />Aggiungi un ricordo</button>;
  return (
    <>
      {!tutto.length ? <Invito disegno="orologio" titolo="Il tempo comincia da qui" azioni={aggiungi}>Progetti, pagine di diario e ricordi compaiono in fila, un anno dopo l’altro.</Invito> : <>
        <div className="attrezzi"><Cerca valore={t} cambia={setT} segnaposto="Cerca nei ricordi" /><div className="gettoni">{(Object.keys(NOMI) as OrigineRicordo[]).filter((o) => tutto.some((x) => x.origine === o)).map((o) => <button key={o} type="button" className="gettone" aria-pressed={origini.includes(o)} onClick={() => setO(origini.includes(o) ? origini.filter((x) => x !== o) : [...origini, o])}>{NOMI[o]}</button>)}</div>{tags.length > 0 && <select className="testo ordine" aria-label="Etichetta" value={tag} onChange={(e) => setTag(e.target.value)}><option value="">Tutte le etichette</option>{tags.map((x) => <option key={x} value={x}>{x}</option>)}</select>}<Levetta nome="Solo con foto" attiva={conFoto} cambia={setCF} /><span className="spinge">{aggiungi}</span></div>
        {!filtrato.length && <Invito disegno="lente" titolo="Nessun ricordo così" />}
        <ol className="linea">{filtrato.map((a) => <li key={a.anno}><h2>{a.anno}<span className="minuto"> {a.quante} {a.quante === 1 ? 'ricordo' : 'ricordi'}</span></h2>{a.mesi.map((m) => <section key={m.mese}><h3>{m.mese ? MESI[m.mese - 1] : 'senza mese'}</h3><ul>{m.voci.map((x) => (
          <li key={x.origine + x.id} className="voce-linea">
            <button type="button" className="apri" onClick={() => apri(x)}>{x.foto[0] ? <span className="polaroid"><Foto id={x.foto[0]} alt="" /></span> : null}<span className="testi"><strong>{x.titolo}</strong><span className="minuto">{UNO[x.origine]}{x.luogo ? `, ${x.luogo}` : ''}</span>{x.testo && <span className="tenue estratto">{x.testo}</span>}</span></button>
            <button type="button" className="data-voce" title="Correggi la data" onClick={() => setData(x)}><CalendarDays size={14} />{dataLunga(x.data)}{x.stimata && <em> circa</em>}</button>
          </li>))}</ul></section>)}</li>)}</ol></>}
      {modulo && <ModuloRicordo iniziale={modulo.v} nuovo={modulo.nuovo} chiudi={() => setModulo(null)} />}
      {gioco && <ModuloRicordoGioco iniziale={gioco} nuovo={false} chiudi={() => setGioco(null)} />}
      {data && <CorreggiData x={data} chiudi={() => setData(null)} salva={async (d) => {
        const ora = Date.now();
        try {
          if (data.origine === 'progetto') { const p = progetti.find((y) => y.id === data.id); if (p) { await metti('progetti', { ...p, data: d, revisione: p.revisione + 1 }); notificaProgetti(); } } else if (data.origine === 'diario') { const v = diario.find((y) => y.id === data.id); if (v) await metti('diario', { ...v, data: d || v.data, modificato: ora }); } else if (data.origine === 'ricordo') { const r = ricordi.find((y) => y.id === data.id); if (r) await metti('ricordi', { ...r, data: d, modificato: ora }); } else { const r = rg.find((y) => y.id === data.id); if (r) await metti('ricordiGioco', { ...r, data: d, modificato: ora }); }
          setData(null);
        } catch (e) { segnalaErrore(e); }
      }} />}
    </>
  );
}

function CorreggiData({ x, chiudi, salva }: { x: VoceLinea; chiudi: () => void; salva: (d: string) => Promise<void> }): ReactElement {
  const [d, set] = useState(x.stimata ? '' : x.data);
  return <Finestra titolo={`Quando è successo «${x.titolo}»?`} chiudi={chiudi} piede={<><button type="button" className="p vuoto" onClick={chiudi}>Annulla</button><button type="button" className="p primo" onClick={() => void salva(d)}><Pencil size={16} />Salva la data</button></>}><div className="colonna">{x.stimata && <p className="tenue">Per ora sta al {dataLunga(x.data)}, il giorno in cui l’hai creato.</p>}<Campo nome="Data"><input type="date" className="testo" value={d} data-primo onChange={(e) => set(e.target.value)} /></Campo></div></Finestra>;
}
