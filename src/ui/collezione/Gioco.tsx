// La scheda di un gioco: partita, copie, recensione, preferiti, foto e ricordi. Quello che si scrive si salva da solo.
import { segnala } from '../assistente/eventi.ts';
import { useEffect, useRef, useState, type DragEvent as TrascinaDi, type ReactElement } from 'react';
import { ChevronLeft, Copy, Globe, ImageOff, ImagePlus, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react';
import { eCompletato, NOMI_STATO, NOMI_VOCE } from '../../dati/collezione.ts';
import { dataLunga, nuovoRicordoGioco } from '../../dati/ricordi.ts';
import type { Copia, Gioco, Progresso, RicordoGioco, StatoGioco } from '../../dati/tipi-dati.ts';
import { segnalaErrore } from '../avvisi.tsx';
import { Area, Campo, CampoEtichette, FilaFoto, immaginiTra, Invito, Levetta, Menu, Scelte, Stelle } from '../comuni.tsx';
import { Collegati } from '../collegati.tsx';
import { SchedaRicordo } from '../diario/Diario.tsx';
import { ModuloRicordoGioco } from '../diario/moduli.tsx';
import { chiudiParametri, useParametro, vai } from '../percorso.ts';
import { useBozza, useDelDiario, useSerrato, useStabile, useTrattieniFoto } from '../usa.ts';
import { anno, CampiLiberi, copiaPer, Copertina, descriviCopia, dettagliCopia, duplicaGioco, eliminaGioco, ModuloCopia, ModuloGioco, type Dati } from './comuni.tsx';
import { copertinaInBozza, copertineCadute, portaCopertina, scegliImmagini } from './copertine.ts';
import { Online } from './Online.tsx';
import { t } from '../../nucleo/lingue.ts';

export function PaginaGioco({ id, d }: { id: string; d: Dati }): ReactElement {
  const g = d.giochi.find((x) => x.id === id);
  return <div className="pagina-area collezione"><a className="torna" href="#/collezione"><ChevronLeft size={18} />Collezione</a>{g ? <Scheda g={g} d={d} /> : <Invito disegno="lente" titolo="Questo gioco non c’è più" azioni={<a className="p" href="#/collezione">Torna alla collezione</a>} />}</div>;
}

function Scheda({ g, d }: { g: Gioco; d: Dati }): ReactElement {
  // Un gioco appena completato: lo sanno le automazioni, una volta sola e a salvataggio fatto
  const finito = useRef(eCompletato(g.progresso.stato)), { v, su, ora, ferma } = useBozza('giochi', g, segnalaErrore, (x) => { const si = eCompletato(x.progresso.stato); if (si && !finito.current) segnala('gioco', { giocoId: x.id }); finito.current = si; }), copie = d.per.get(g.id) ?? [], chiuso = useSerrato(), ricordi = (useDelDiario('ricordiGioco') ?? []).filter((r) => r.giocoId === g.id).sort((a, b) => (b.data || '').localeCompare(a.data || '')), [copia, setCopia] = useState<{ v: Copia; nuovo: boolean } | null>(null), [scheda, setScheda] = useState(false), [cerca, setCerca] = useState(false), chiesta = useParametro('online'), [ricordo, setRicordo] = useState<{ v: RicordoGioco; nuovo: boolean } | null>(null);
  const p = v.progresso, prog = (x: Partial<Progresso>): void => su({ progresso: { ...ora.current.progresso, ...x } }), madre = d.giochi.find((x) => x.id === v.madreId), figli = d.giochi.filter((x) => x.madreId === g.id), altri = [...new Set(d.giochi.flatMap((x) => x.categorie))], serie = d.franchise.find((f) => f.id === v.franchiseId);
  const stato = (s: StatoGioco): void => { const oggi = new Date().toLocaleDateString('sv'); prog({ stato: s, ...(s === 'in-corso' && !p.inizio ? { inizio: oggi } : {}), ...((s === 'completato' || s === 'completato-100') && !p.fine ? { fine: oggi } : {}) }); };
  // Un'immagine trascinata sulla copertina, o incollata mentre si guarda la scheda, diventa la copertina
  const [sopra, setSopra] = useState(false), vesti = (f: File): void => void copertinaInBozza(ora.current, f, su), scegli = (): void => scegliImmagini((f) => vesti(f[0]!)), giu = (e: TrascinaDi): void => { setSopra(false); e.preventDefault(); const [f] = copertineCadute(e.dataTransfer); if (f) vesti(f); };
  const incolla = useStabile((e: ClipboardEvent): void => { const f = immaginiTra(e.clipboardData?.files); if (!f.length || (e.target as HTMLElement).closest?.('input, textarea') || document.querySelector('dialog[open]')) return; e.preventDefault(); vesti(f[0]!); }); useTrattieniFoto();
  useEffect(() => { document.addEventListener('paste', incolla); return () => document.removeEventListener('paste', incolla); }, [incolla]);
  const quando = v.uscita ? /^\d{4}$/.test(v.uscita) ? `Uscito nel ${v.uscita}` : /^\d{4}-\d{2}$/.test(v.uscita) ? `Uscito a ${dataLunga(v.uscita)}` : `Uscito il ${dataLunga(v.uscita)}` : 'Data di uscita non indicata', chi = [v.sviluppatore ? `sviluppato da ${v.sviluppatore}` : '', v.editore && v.editore !== v.sviluppatore ? `pubblicato da ${v.editore}` : ''].filter(Boolean).join(', ');
  return (
    <article className="scheda-gioco">
      <aside><div className={`quadro-gioco${sopra ? ' accoglie' : ''}`} onDragOver={(e) => { if (portaCopertina(e.dataTransfer)) { e.preventDefault(); setSopra(true); } }} onDragLeave={() => setSopra(false)} onDrop={giu}><Copertina g={v} grande /><button type="button" className="metti-copertina" aria-label={v.copertina ? 'Cambia la copertina' : 'Metti la tua copertina'} title={v.copertina ? 'Cambia la copertina' : 'Metti la tua copertina'} onClick={scegli}><ImagePlus size={17} /></button></div><div className="voto-gioco"><span className="nome">Il tuo voto</span><Stelle valore={v.voto} cambia={(voto) => su({ voto })} lato={27} /></div><Levetta nome="Voglio comprarlo" attiva={v.desiderato} cambia={(desiderato) => su({ desiderato })} /><Levetta nome="Voglio giocarci" attiva={v.vuoleGiocare} cambia={(vuoleGiocare) => su({ vuoleGiocare })} /></aside>
      <div className="corpo-scheda">
        <header><h1>{v.titolo}</h1><Menu etichetta="Azioni sul gioco" className="pi" voci={[{ nome: 'Modifica la scheda', icona: <Pencil size={16} />, fai: () => setScheda(true) }, { nome: v.copertina ? 'Cambia la copertina' : 'Metti la tua copertina', icona: <ImagePlus size={16} />, fai: scegli }, ...(v.copertina ? [{ nome: 'Togli la copertina', icona: <ImageOff size={16} />, fai: () => su({ copertina: null }) }] : []), { nome: 'Duplica', icona: <Copy size={16} />, fai: () => void duplicaGioco(ora.current).then((n) => vai(`/collezione/gioco/${n.id}`)).catch((e: unknown) => segnalaErrore(e)) }, null, { nome: 'Elimina', icona: <Trash2 size={16} />, pericolo: true, fai: () => void eliminaGioco(ora.current).then((si) => { if (si) { ferma(); vai('/collezione'); } }).catch((e: unknown) => segnalaErrore(e)) }]}><MoreHorizontal size={20} /></Menu></header>
        <p className="tenue">{quando}{chi ? `, ${chi}` : ''}.</p>
        {v.descrizione && <p className="descrizione">{t(v.descrizione)}</p>}
        <p className="tenue">{NOMI_VOCE[v.tipo]}{madre ? <> di <a href={`#/collezione/gioco/${madre.id}`}>{madre.titolo}</a></> : ''}{serie ? `, serie ${serie.nome}` : ''}{v.piattaforme.length ? `. Per ${v.piattaforme.join(', ')}` : ''}.</p>
        <div className="riga capo"><button type="button" className="p piccolo" onClick={() => setScheda(true)}><Pencil size={15} />Modifica la scheda</button><button type="button" className="p piccolo" onClick={() => setCerca(true)}><Globe size={15} />Cerca online</button></div>

        <div className="sezioni-scheda"><div>
        <section><h2>La tua partita</h2>
          <Scelte capo etichetta="A che punto sei" valore={p.stato} voci={(Object.keys(NOMI_STATO) as StatoGioco[]).map((s) => ({ v: s, nome: NOMI_STATO[s] }))} cambia={stato} />
          {p.stato !== 'non-iniziato' && <div className="tre"><Campo nome="Iniziato il"><input type="date" className="testo" value={p.inizio} onChange={(e) => prog({ inizio: e.target.value })} /></Campo><Campo nome="Finito il" errore={p.inizio && p.fine && p.fine < p.inizio ? 'È prima dell’inizio' : undefined}><input type="date" className="testo" value={p.fine} onChange={(e) => prog({ fine: e.target.value })} /></Campo><Campo nome="Ultima volta"><input type="date" className="testo" value={p.ultima} onChange={(e) => prog({ ultima: e.target.value })} /></Campo></div>}
          <Campo nome="Note sui progressi"><Area value={p.note} placeholder="Dove eri rimasto, che scelte hai fatto" onChange={(e) => prog({ note: e.target.value })} /></Campo>
        </section>

        <section><div className="riga"><h2>Le tue copie</h2><button type="button" className="p piccolo spinge" onClick={() => setCopia({ v: copiaPer(v), nuovo: true })}><Plus size={16} />Aggiungi una copia</button></div>
          {copie.length ? <ul className="copie">{copie.map((c) => <li key={c.id}><button type="button" onClick={() => setCopia({ v: c, nuovo: false })}><span><strong>{descriviCopia(c)}</strong><span className="minuto">{dettagliCopia(c) || 'Edizione Standard'}</span>{c.note && <span className="tenue">{c.note}</span>}</span><Pencil size={16} /></button></li>)}</ul> : <p className="tenue">Non hai segnato nessuna copia. La partita qui sopra vale lo stesso: magari l’hai giocato in prestito.</p>}
        </section>

        <section><h2>Recensione</h2><Area className="recensione" aria-label="Recensione" value={v.recensione} placeholder="Che cosa ti ha lasciato?" onChange={(e) => su({ recensione: e.target.value })} /></section>
        </div><div>
        <section><h2>Preferiti</h2><div className="tre alte"><CampoEtichette nome="Personaggi" valori={v.personaggi} cambia={(personaggi) => su({ personaggi })} /><CampoEtichette nome="Luoghi" valori={v.luoghi} cambia={(luoghi) => su({ luoghi })} /><CampoEtichette nome="Momenti" valori={v.momenti} cambia={(momenti) => su({ momenti })} /></div></section>
        <section><div className="riga"><h2>Ricordi</h2><button type="button" className="p piccolo spinge" onClick={() => setRicordo({ v: nuovoRicordoGioco({ giocoId: g.id }), nuovo: true })}><Plus size={16} />Aggiungi un ricordo</button></div>{ricordi.length ? <div className="ricordi-gioco">{ricordi.map((r) => <SchedaRicordo key={r.id} r={r} apri={() => setRicordo({ v: r, nuovo: false })} />)}</div> : <p className="tenue">{chiuso ? <>I ricordi stanno nel Diario, che è chiuso. <a href="#/diario/giochi">Aprilo</a></> : 'La prima volta, con chi eri, la scena che ti è rimasta: si ritrovano anche nel Diario.'}</p>}</section>
        <section><h2>Schermate e foto</h2><FilaFoto nome="Schermate" foto={v.schermate} cambia={(schermate) => su({ schermate })} /><FilaFoto nome="Foto" foto={v.foto} cambia={(foto) => su({ foto })} /></section>
        <section><h2>Note</h2><Area aria-label="Note" value={v.note} onChange={(e) => su({ note: e.target.value })} /><CampoEtichette nome="Categorie tue" valori={v.categorie} suggerite={altri} cambia={(categorie) => su({ categorie })} /><div className="campo"><span className="nome">Campi tuoi</span><CampiLiberi campi={v.campi} cambia={(campi) => su({ campi })} /></div></section>
        <Collegati genere="gioco" id={g.id} titolo="Fatti con questo gioco" senza={['ricordo-gioco']} />
        {figli.length > 0 && <section><h2>Espansioni ed edizioni</h2><ul className="figli">{figli.map((x) => <li key={x.id}><a href={`#/collezione/gioco/${x.id}`}><Copertina g={x} className="mini" /><span><strong>{x.titolo}</strong><span className="minuto">{NOMI_VOCE[x.tipo]}, {anno(x)}. {NOMI_STATO[x.progresso.stato]}</span></span></a></li>)}</ul></section>}
        </div></div>
      </div>
      {copia && <ModuloCopia iniziale={copia.v} nuovo={copia.nuovo} titolo={v.titolo} piattaforme={v.piattaforme} chiudi={() => setCopia(null)} />}
      {(cerca || chiesta) && <Online g={ora.current} applica={su} chiudi={() => { setCerca(false); chiudiParametri(); }} />}
      {scheda && <ModuloGioco iniziale={ora.current} nuovo={false} d={d} chiudi={() => setScheda(false)} />}
      {ricordo && <ModuloRicordoGioco iniziale={ricordo.v} nuovo={ricordo.nuovo} chiudi={() => setRicordo(null)} />}
    </article>
  );
}
