// Linea del tempo: progetti, pagine di diario, ricordi e momenti di gioco in ordine di data. Le date si correggono a mano.
import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { CalendarDays, Check, List, Pencil, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { metti } from '../../dati/db.ts';
import { eliminaInsieme, notificaProgetti } from '../../dati/progetti.ts';
import { cercaLinea, componiLinea, dataLunga, FILTRI_LINEA, nuovoRicordo, quantiFiltri, raggruppa, titoliGiochi, type FiltriLinea, type OrigineRicordo, type VoceLinea } from '../../dati/ricordi.ts';
import type { Ricordo, RicordoGioco } from '../../dati/tipi-dati.ts';
import { eliminaPerOra, segnalaErrore } from '../avvisi.tsx';
import { Attesa, Campo, Cerca, Finestra, Foto, Invito, Levetta, Scelte, Tendina } from '../comuni.tsx';
import { useRicordato, vai } from '../percorso.ts';
import { RigaScorre } from '../RigaScorre.tsx';
import { BarraScelta, Seleziona, useScelta } from '../scelta.tsx';
import { useTabella, useTelefono } from '../usa.ts';
import { Attrezzi } from '../vista.tsx';
import { Calendario } from './Calendario.tsx';
import { ModuloRicordo, ModuloRicordoGioco } from './moduli.tsx';
import { linguaApp, mesi, t as tt, tn } from '../../nucleo/lingue.ts';

const NOMI: Record<OrigineRicordo, string> = { progetto: 'Progetti', diario: 'Diario', ricordo: 'Ricordi', gioco: 'Giochi' }, UNO: Record<OrigineRicordo, string> = { progetto: 'Progetto', diario: 'Diario', ricordo: 'Ricordo', gioco: 'Ricordo di gioco' };
const TABELLE = { progetto: 'progetti', diario: 'diario', ricordo: 'ricordi', gioco: 'ricordiGioco' } as const;
/** Togliere dalla linea del tempo vuol dire eliminare davvero: l'avviso lo dice, offre «Annulla», e per trenta giorni resta tra gli eliminati di recente. */
async function elimina(l: readonly VoceLinea[]): Promise<boolean> {
  const uno = l.length === 1 ? l[0]! : null, progetti = l.filter((x) => x.origine === 'progetto').length; if (!l.length) return false;
  return eliminaPerOra(uno ? (uno.origine === 'progetto' ? `Progetto «${uno.titolo}» eliminato, anche dall’Editor` : `«${uno.titolo}» eliminato`) : progetti ? tn(progetti, '{2} cose eliminate, tra cui un progetto', '{2} cose eliminate, tra cui {1} progetti', l.length) : `${l.length} ricordi eliminati`, () => eliminaInsieme(l.map((x) => ({ t: TABELLE[x.origine], id: x.id }))), uno?.origine === 'progetto' ? 'progetto' : 'ricordo', l.length);
}

export function Linea({ id }: { /** Ricordo da aprire subito: ci si arriva dai collegamenti. */ id?: string | undefined }): ReactElement {
  const progetti = useTabella('progetti'), diario = useTabella('diario'), ricordi = useTabella('ricordi'), rg = useTabella('ricordiGioco'), giochi = useTabella('giochi'), [f, setF] = useRicordato<FiltriLinea>('linea-filtri', FILTRI_LINEA), [altri, setAltri] = useRicordato('linea-altri', false), [vista, setVista] = useRicordato<'elenco' | 'mese'>('linea-vista', 'elenco', true), telefono = useTelefono(), su = (x: Partial<FiltriLinea>): void => setF((q) => ({ ...q, ...x })), [modulo, setModulo] = useState<{ v: Ricordo; nuovo: boolean } | null>(null), [gioco, setGioco] = useState<RicordoGioco | null>(null), [data, setData] = useState<VoceLinea | null>(null), scelta = useScelta(), chiave = (x: VoceLinea): string => `${x.origine}:${x.id}`;
  const tutto = useMemo(() => componiLinea({ progetti: progetti ?? [], diario: diario ?? [], ricordi: ricordi ?? [], giochi: rg ?? [], titoli: titoliGiochi(giochi ?? []) }), [progetti, diario, ricordi, rg, giochi]), trovate = useMemo(() => cercaLinea(tutto, f), [tutto, f]), filtrato = useMemo(() => raggruppa(trovate), [trovate]), quanti = quantiFiltri(f), origini = f.origini;
  const voci = (l: readonly string[]): string[] => [...new Set(l.filter(Boolean))].sort((a, b) => a.localeCompare(b, linguaApp())), tags = voci(tutto.flatMap((x) => x.tag)), luoghi = voci(tutto.map((x) => x.luogo)), umori = voci(tutto.map((x) => x.umore)), anni = voci(tutto.map((x) => x.data.slice(0, 4))).reverse(), conGioco = (giochi ?? []).filter((g) => tutto.some((x) => x.giocoId === g.id)), conProgetto = (progetti ?? []).filter((p) => tutto.some((x) => x.origine !== 'progetto' && x.progettoId === p.id));
  // Arrivando da un collegamento si apre quel ricordo; chiudendolo si resta sulla linea del tempo
  useEffect(() => { const r = id ? ricordi?.find((x) => x.id === id) : undefined; if (r) setModulo((m) => m ?? { v: r, nuovo: false }); }, [id, ricordi]);
  if (!progetti || !diario || !ricordi || !rg) return <Attesa />;
  const apri = (x: VoceLinea): void => { if (x.origine === 'progetto') location.hash = `/progetto/${x.id}`; else if (x.origine === 'diario') location.hash = `/diario/pagine/${x.id}`; else if (x.origine === 'ricordo') { const r = ricordi.find((y) => y.id === x.id); if (r) setModulo({ v: r, nuovo: false }); } else { const r = rg.find((y) => y.id === x.id); if (r) setGioco(r); } };
  const aggiungi = <button type="button" className="p primo" onClick={() => setModulo({ v: nuovoRicordo(), nuovo: true })}><Plus size={17} />Aggiungi un ricordo</button>;
  const campi = (
        <div className="filtri" role="group" aria-label="Altri filtri">
          <Campo nome="Anno"><Tendina valore={f.anno ?? ''} voci={[{ v: '', nome: 'Tutti' }, ...anni.map((x) => ({ v: x, nome: x }))]} cambia={(anno) => su({ anno })} /></Campo>
          <Campo nome="Mese"><Tendina valore={String(f.mese ?? 0)} voci={[{ v: '0', nome: 'Tutti' }, ...mesi().map((x, i) => ({ v: String(i + 1), nome: x }))]} cambia={(m) => su({ mese: Number(m) })} /></Campo>
          {luoghi.length > 0 && <Campo nome="Luogo"><Tendina valore={f.luogo ?? ''} voci={[{ v: '', nome: 'Tutti' }, ...luoghi.map((x) => ({ v: x, nome: x }))]} cambia={(luogo) => su({ luogo })} /></Campo>}
          {conGioco.length > 0 && <Campo nome="Gioco"><Tendina valore={f.giocoId ?? ''} voci={[{ v: '', nome: 'Tutti' }, ...conGioco.map((x) => ({ v: x.id, nome: x.titolo }))]} cambia={(giocoId) => su({ giocoId })} /></Campo>}
          {conProgetto.length > 0 && <Campo nome="Progetto"><Tendina valore={f.progettoId ?? ''} voci={[{ v: '', nome: 'Tutti' }, ...conProgetto.map((x) => ({ v: x.id, nome: x.titolo }))]} cambia={(progettoId) => su({ progettoId })} /></Campo>}
          {tags.length > 0 && <Campo nome="Etichetta"><Tendina valore={f.tag} voci={[{ v: '', nome: 'Tutte' }, ...tags.map((x) => ({ v: x, nome: x }))]} cambia={(tag) => su({ tag })} /></Campo>}
          {umori.length > 0 && <Campo nome="Umore"><Tendina valore={f.umore ?? ''} voci={[{ v: '', nome: 'Tutti' }, ...umori.map((x) => ({ v: x, nome: x }))]} cambia={(umore) => su({ umore })} /></Campo>}
          <Levetta nome="Solo con foto" attiva={f.conFoto} cambia={(conFoto) => su({ conFoto })} />
        </div>
  );
  return (
    <>
      {!tutto.length ? <Invito disegno="orologio" titolo="Il tempo comincia da qui" azioni={aggiungi}>Progetti, pagine di diario e ricordi compaiono in fila, un anno dopo l’altro.</Invito> : <>
        <Attrezzi cerca={<Cerca valore={f.testo} cambia={(testo) => su({ testo })} segnaposto="Cerca nei ricordi" />} accesi={quanti + origini.length} azzera={() => setF({ ...FILTRI_LINEA, testo: f.testo })} fine={<><Scelte etichetta="Come si guarda" valore={vista} cambia={(v) => { scelta.spegni(); setVista(v); }} voci={[{ v: 'elenco', nome: <List size={18} aria-label="Elenco" />, titolo: 'Elenco' }, { v: 'mese', nome: <CalendarDays size={18} aria-label="Calendario" />, titolo: 'Calendario' }]} />{!telefono && <>{vista === 'elenco' && filtrato.length > 0 && <Seleziona s={scelta} />}{aggiungi}</>}</>}>
          {!telefono && <button type="button" className="p" aria-expanded={altri} onClick={() => setAltri(!altri)}><SlidersHorizontal size={17} />Filtri{quanti > 0 && <b className="conta">{quanti}</b>}</button>}
          <div className="gettoni">{(Object.keys(NOMI) as OrigineRicordo[]).filter((o) => tutto.some((x) => x.origine === o)).map((o) => <button key={o} type="button" className="gettone" aria-pressed={origini.includes(o)} onClick={() => su({ origini: origini.includes(o) ? origini.filter((x) => x !== o) : [...origini, o] })}>{NOMI[o]}</button>)}</div>
          {!telefono && quanti > 0 && <button type="button" className="link" onClick={() => setF({ ...FILTRI_LINEA, testo: f.testo, origini })}>Togli i filtri</button>}{telefono && campi}
        </Attrezzi>
        {altri && !telefono && campi}
        {telefono && <div className="riga capo" style={{ marginBottom: 18 }}>{aggiungi}{vista === 'elenco' && filtrato.length > 0 && <Seleziona s={scelta} />}</div>}
        {!filtrato.length && vista === 'elenco' && <Invito disegno="lente" titolo="Nessun ricordo così" azioni={<button type="button" className="p" onClick={() => setF(FILTRI_LINEA)}>Mostrali tutti</button>} />}
        {vista === 'mese' ? <Calendario voci={trovate} apri={apri} aggiungi={(data) => setModulo({ v: nuovoRicordo({ data }), nuovo: true })} /> : <ol className="linea" {...scelta.premi}>{filtrato.map((a) => <li key={a.anno}><h2>{a.anno}<span className="minuto"> {tn(a.quante, '{1} ricordo', '{1} ricordi')}</span></h2>{a.mesi.map((m) => <section key={m.mese}><h3>{m.mese ? mesi()[m.mese - 1] : 'senza mese'}</h3><ul className="voci-linea">{m.voci.map((x) => (
          <li key={x.origine + x.id} className={`voce-linea${scelta.ids.has(chiave(x)) ? ' presa' : ''}`} data-scelta={chiave(x)}><RigaScorre sinistra={scelta.attiva ? [] : [{ nome: 'Elimina', icona: <Trash2 size={19} />, pericolo: true, fai: () => void elimina([x]) }]} destra={scelta.attiva ? [] : [{ nome: 'Data', icona: <CalendarDays size={19} />, fai: () => setData(x) }]}><div className="corpo-voce">
            {scelta.attiva && <span className="spunta">{scelta.ids.has(chiave(x)) && <Check size={14} />}</span>}
            <button type="button" className="apri" aria-pressed={scelta.attiva ? scelta.ids.has(chiave(x)) : undefined} onClick={() => { if (scelta.attiva) scelta.tocca(chiave(x)); else apri(x); }}>{x.foto[0] ? <span className="polaroid"><Foto id={x.foto[0]} alt="" /></span> : null}<span className="testi"><strong>{x.titolo}</strong><span className="minuto">{[UNO[x.origine], x.luogo, x.umore].filter(Boolean).join(', ')}</span>{x.testo && <span className="tenue estratto">{x.testo}</span>}</span></button>
            <div className="riga"><button type="button" className="data-voce" title="Correggi la data" onClick={() => setData(x)}><CalendarDays size={14} />{dataLunga(x.data)}{x.stimata && <em> {tt('circa')}</em>}</button>{!scelta.attiva && <button type="button" className="pi mini via spinge" aria-label={`Elimina «${x.titolo}»`} title="Elimina" onClick={() => void elimina([x])}><Trash2 size={16} /></button>}</div>
          </div></RigaScorre></li>))}</ul></section>)}</li>)}</ol>}
        <BarraScelta s={scelta} tutti={filtrato.flatMap((a) => a.mesi.flatMap((m) => m.voci.map(chiave)))}><button type="button" className="p piccolo pericolo" disabled={!scelta.ids.size} onClick={() => void elimina(tutto.filter((x) => scelta.ids.has(chiave(x)))).then((si) => { if (si) scelta.spegni(); })}><Trash2 size={15} />Elimina</button></BarraScelta></>}
      {modulo && <ModuloRicordo iniziale={modulo.v} nuovo={modulo.nuovo} chiudi={() => { setModulo(null); if (id) vai('/diario/linea', true); }} />}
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
