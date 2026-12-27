// Le moodboard: si raccoglie, si guarda insieme, e quando l'idea c'è si parte da lì. I consigli nascono dai colori, dalle parole e dalle foto della tavola, senza rete.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, ChevronLeft, ExternalLink, Images, ImagePlus, Link2, MoreHorizontal, Palette, Pencil, Pipette, Plus, Quote, Rows3, Sparkles, StickyNote, Sticker, Trash2, X } from 'lucide-react';
import { immagini } from '../../ai/archivio.ts';
import { consigli, paginaDaTavola } from '../../ai/ispira.ts';
import { colori as coloriDi, pixelDi } from '../../ai/mosse.ts';
import { cambiaTavole, eColore, linkValido, nuovaTavola, salvaTavola, type Tavola, type VoceTavola } from '../../dati/moodboard.ts';
import { attivi } from '../../dati/progetti.ts';
import { DISEGNI, disegno } from '../../modelli/disegni.ts';
import { PRESET } from '../../modelli/preset.ts';
import { nuovoId } from '../../nucleo/id.ts';
import { t, tn } from '../../nucleo/lingue.ts';
import type { Id } from '../../nucleo/tipi.ts';
import { creaFoto, temaDi } from '../../nucleo/valori.ts';
import { avvisa, chiediTesto, eliminaPerOra, segnalaErrore } from '../avvisi.tsx';
import { Area, Attesa, Campo, Cerca, fa, Finestra, Foto, Invito, Menu, ScegliFoto, Testo, type FotoLetta } from '../comuni.tsx';
import { Disegno } from '../disegno.tsx';
import { Anteprima, paginaPreset } from '../editor/anteprime.tsx';
import { crea, daModello } from '../nuovi.ts';
import { vai } from '../percorso.ts';
import { preferenze, segnaColore, temi, useTabella, useTrattieniFoto } from '../usa.ts';
import { DallaGalleria } from './Galleria.tsx';
import { useTavole } from './tavole.ts';
import { fotoEsempio } from './voci.tsx';
import './moodboard.css';

const prova = (p: Promise<unknown>): void => void p.catch((e: unknown) => segnalaErrore(e));

export function Moodboard({ id }: { id: string | undefined }): ReactElement {
  const l = useTavole(); if (!l) return <Attesa />; const una = l.find((x) => x.id === id);
  if (id) return una ? <Aperta key={una.id} salvata={una} /> : <Invito disegno="lente" titolo="Questa moodboard non c’è più" azioni={<a className="p" href="#/libreria/moodboard">Torna alle moodboard</a>} />;
  const nuova = async (): Promise<void> => { const nome = await chiediTesto('Una moodboard nuova', '', { segnaposto: t('Per esempio: Estate al faro'), testo: 'Raccogli foto, colori e frasi: poi la colleghi ai progetti che ne nascono.' }); if (!nome) return; const x = nuovaTavola(nome); await salvaTavola(x); vai(`/libreria/moodboard/${x.id}`); };
  return l.length ? <><p><button type="button" className="p primo" onClick={() => prova(nuova())}><Plus size={17} />Nuova moodboard</button></p><ul className="tavole">{l.map((x) => <li key={x.id}><a href={`#/libreria/moodboard/${x.id}`}><Assaggio x={x} /><strong className="taglia">{x.nome}</strong><span className="minuto">{tn(x.voci.length, '{1} cosa', '{1} cose')}, {fa(x.modificato)}</span></a><Menu etichetta={t('Azioni su «{1}»', x.nome)} voci={[{ nome: 'Rinomina', icona: <Pencil size={16} />, fai: () => prova(chiediTesto('Come si chiama?', x.nome).then((nome) => (nome ? salvaTavola({ ...x, nome }) : undefined))) }, { nome: 'Duplica', icona: <Rows3 size={16} />, fai: () => prova(salvaTavola({ ...x, id: nuovoId('tavola'), nome: t('{1} (copia)', x.nome), progetti: [] })) }, null, { nome: 'Elimina', icona: <Trash2 size={16} />, pericolo: true, fai: () => elimina(x) }]}><MoreHorizontal size={18} /></Menu></li>)}</ul></>
    : <Invito disegno="graffetta" titolo="Prima di fare, raccogli" azioni={<button type="button" className="p primo" onClick={() => prova(nuova())}>Crea una moodboard</button>}>Una tavola dove attaccare foto, colori, frasi e disegni. Quando comincia a somigliare a qualcosa, diventa una pagina o una scena.</Invito>;
}
const elimina = (x: Tavola): void => prova(eliminaPerOra(t('«{1}» eliminata', x.nome), async () => { await cambiaTavole((l) => l.filter((y) => y.id !== x.id)); return () => salvaTavola(x); }));

function Assaggio({ x }: { x: Tavola }): ReactElement { const foto = x.voci.flatMap((v) => (v.tipo === 'foto' ? [v.foto] : [])).slice(0, 4), colori = x.voci.flatMap((v) => (v.tipo === 'colori' ? v.colori : [])).slice(0, 6), primo = x.voci.find((v) => v.tipo === 'adesivo'); return <span className={`assaggio-tavola n${foto.length}`}>{foto.map((f) => <Foto key={f} id={f} alt="" />)}{!foto.length && <span className="vuota">{primo?.tipo === 'adesivo' ? <Disegno chiave={primo.disegno} lato={70} spessore={4} /> : <Disegno chiave="graffetta" lato={54} spessore={4} />}</span>}{colori.length > 0 && <span className="strisce">{colori.map((c, i) => <i key={i} style={{ background: c }} />)}</span>}</span>; }

// ── Una tavola ──────────────────────────────────────────────────────────────────────────────────────────────

type Aggiunta = 'colori' | 'frase' | 'nota' | 'adesivo' | 'link' | null;
/** Ciò che si può scrivere di una voce, prima di darle un identificativo. */
type Nuova = VoceTavola extends infer V ? (V extends VoceTavola ? Omit<V, 'id' | 'largo'> : never) : never;
function Aperta({ salvata }: { salvata: Tavola }): ReactElement {
  useTrattieniFoto();
  const [x, set] = useState(salvata), ora = useRef(salvata), [mostra, setMostra] = useState<Aggiunta>(null), [galleria, apriGalleria] = useState(false), [modifica, setModifica] = useState<VoceTavola | null>(null), [nome, setNome] = useState(salvata.nome), [presa, setPresa] = useState<number | null>(null), progetti = useTabella('progetti'), [mie, setMie] = useState<FotoLetta[]>([]), segno = x.voci.flatMap((v) => (v.tipo === 'foto' ? [v.foto] : [])).join();
  useEffect(() => { let vivo = true; void immagini(segno ? segno.split(',') : []).then((l) => { if (vivo) setMie(l.map((f) => ({ id: f.id, w: f.w, h: f.h, nome: f.nome ?? '', scatto: f.scatto ?? '' }))); }).catch((e: unknown) => segnalaErrore(e)); return () => { vivo = false; }; }, [segno]);
  useEffect(() => { if (salvata.modificato > ora.current.modificato) { ora.current = salvata; set(salvata); setNome(salvata.nome); } }, [salvata]);
  const su = (y: Partial<Tavola>): void => { ora.current = { ...ora.current, ...y, modificato: Date.now() }; set(ora.current); prova(salvaTavola(ora.current)); }, aggiungi = (...v: Nuova[]): void => su({ voci: [...ora.current.voci, ...v.map((q) => ({ ...q, id: nuovoId(), largo: false }) as VoceTavola)] }), una = (id: Id, y: Partial<VoceTavola>): void => su({ voci: ora.current.voci.map((v) => (v.id === id ? ({ ...v, ...y } as VoceTavola) : v)) });
  const via = (v: VoceTavola): void => { const prima = ora.current.voci; su({ voci: prima.filter((y) => y.id !== v.id) }); avvisa('Tolta dalla tavola', { azione: { nome: t('Annulla¦passo'), fai: () => su({ voci: prima }) } }); }, muovi = (da: number, a: number): void => { if (da === a || a < 0 || a >= ora.current.voci.length) return; const l = [...ora.current.voci], [v] = l.splice(da, 1); l.splice(a, 0, v!); su({ voci: l }); };
  const conFoto = (l: FotoLetta[]): void => aggiungi(...l.map((f): Nuova => ({ tipo: 'foto', foto: f.id, testo: '' })));
  const prendiColori = async (id: Id): Promise<void> => { const f = mie.find((q) => q.id === id); if (!f) return; aggiungi({ tipo: 'colori', colori: coloriDi(await pixelDi({ ...creaFoto(), risorsa: f.id, origine: { w: f.w, h: f.h } }), 5), testo: f.nome.slice(0, 60) }); };
  // Incollare: un'immagine diventa una foto, un indirizzo un link, il resto una nota
  useEffect(() => { const incolla = (e: ClipboardEvent): void => { if ((e.target as HTMLElement).closest?.('input, textarea, dialog')) return; const s = e.clipboardData?.getData('text/plain').trim(); if ([...(e.clipboardData?.files ?? [])].length || !s) return; e.preventDefault(); const u = !/\s/.test(s) && /^https?:|\.[a-z]{2,}(\/|$)/i.test(s) ? linkValido(s) : null; aggiungi(u ? { tipo: 'link', indirizzo: u, testo: '' } : { tipo: 'nota', testo: s.slice(0, 2000) }); }; document.addEventListener('paste', incolla); return () => document.removeEventListener('paste', incolla); });
  const legati = x.progetti.flatMap((id) => (progetti ?? []).find((p) => p.id === id) ?? []), altri = attivi(progetti).filter((p) => !x.progetti.includes(p.id)).sort((a, b) => b.modificato - a.modificato).slice(0, 12), tema = useMemo(() => temaDi(preferenze().tema, temi()), []);
  const creaPagina = async (): Promise<void> => { const p = await crea('collage', [paginaDaTavola(x, mie, tema)], { titolo: x.nome }); await salvaTavola({ ...ora.current, progetti: [...ora.current.progetti, p.id] }); };
  return (
    <div className="moodboard">
      <a className="torna" href="#/libreria/moodboard"><ChevronLeft size={18} />Moodboard</a>
      <header><input className="titolo-tavola" aria-label="Nome della moodboard" value={nome} maxLength={120} onChange={(e) => setNome(e.target.value)} onBlur={() => { if (nome.trim() && nome.trim() !== x.nome) su({ nome: nome.trim() }); else setNome(x.nome); }} /><Menu etichetta="Azioni sulla moodboard" className="pi" voci={[{ nome: 'Elimina', icona: <Trash2 size={16} />, pericolo: true, fai: () => { elimina(ora.current); vai('/libreria/moodboard'); } }]}><MoreHorizontal size={20} /></Menu></header>
      <div className="attrezzi aggiungi-tavola"><ScegliFoto piu className="p" dopo={conFoto}><ImagePlus size={17} />Foto</ScegliFoto><button type="button" className="p" onClick={() => apriGalleria(true)}><Images size={17} />Dalle tue foto</button><button type="button" className="p" onClick={() => setMostra('colori')}><Palette size={17} />Colori</button><button type="button" className="p" onClick={() => setMostra('frase')}><Quote size={17} />Frase</button><button type="button" className="p" onClick={() => setMostra('nota')}><StickyNote size={17} />Nota</button><button type="button" className="p" onClick={() => setMostra('adesivo')}><Sticker size={17} />Disegno</button><button type="button" className="p" onClick={() => setMostra('link')}><Link2 size={17} />Link</button></div>
      <div className="legati"><span className="minuto">{legati.length ? 'Progetti collegati' : 'Nessun progetto collegato'}</span>{legati.map((p) => <span key={p.id} className="gettone" style={{ cursor: 'default' }}><a href={`#/progetto/${p.id}`}>{p.titolo}</a><button type="button" className="pi" aria-label={t('Scollega «{1}»', p.titolo)} onClick={() => su({ progetti: x.progetti.filter((q) => q !== p.id) })}><X size={13} /></button></span>)}{altri.length > 0 && <Menu etichetta="Collega un progetto" className="p piccolo vuoto" voci={altri.map((p) => ({ nome: p.titolo, fai: () => su({ progetti: [...x.progetti, p.id] }) }))}><Plus size={15} />Collega</Menu>}</div>
      {x.voci.length ? <ul className="tavola">{x.voci.map((v, i) => <Voce key={v.id} largo={v.largo} mossa={presa === i} trascina={{ draggable: true, onDragStart: (e) => { setPresa(i); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ''); }, onDragOver: (e) => { if (presa !== null) e.preventDefault(); }, onDrop: (e) => { if (presa === null) return; e.preventDefault(); muovi(presa, i); setPresa(null); }, onDragEnd: () => setPresa(null) }}>
        <Contenuto v={v} />
        <Menu etichetta={t('Azioni sulla cosa {1} di {2}', i + 1, x.voci.length)} className="pi mini azioni-voce" voci={[...(v.tipo === 'foto' ? [{ nome: 'Prendi i colori', icona: <Pipette size={16} />, fai: () => prova(prendiColori(v.foto)) }] : v.tipo === 'colori' ? [{ nome: 'Usali nell’editor', icona: <Pipette size={16} />, fai: () => { for (const c of [...v.colori].reverse()) segnaColore(c); avvisa('Li trovi accanto agli altri colori, ovunque si scelga un colore.'); } }] : []), ...(v.tipo !== 'adesivo' ? [{ nome: v.tipo === 'foto' ? 'Scrivi una didascalia' : 'Modifica', icona: <Pencil size={16} />, fai: () => setModifica(v) }] : []), { nome: v.largo ? 'Più piccola' : 'Più grande', icona: <Rows3 size={16} />, fai: () => una(v.id, { largo: !v.largo }) }, { nome: 'Sposta prima', icona: <ArrowLeft size={16} />, spento: !i, fai: () => muovi(i, i - 1) }, { nome: 'Sposta dopo', icona: <ArrowRight size={16} />, spento: i === x.voci.length - 1, fai: () => muovi(i, i + 1) }, null, { nome: 'Togli', icona: <Trash2 size={16} />, pericolo: true, fai: () => via(v) }]}><MoreHorizontal size={17} /></Menu>
      </Voce>)}</ul> : <Invito disegno="istantanea" titolo="Comincia da quello che ti piace">Aggiungi una foto, un colore, una frase. Puoi anche incollare qui un testo o un indirizzo.</Invito>}
      {x.voci.length > 1 && <Esce x={x} foto={mie} aggiungi={(k) => aggiungi({ tipo: 'adesivo', disegno: k })} pagina={() => prova(creaPagina())} />}
      {galleria && <DallaGalleria chiudi={() => apriGalleria(false)} dopo={conFoto} />}
      {mostra && <ModuloVoce che={mostra} chiudi={() => setMostra(null)} fatto={(v) => { aggiungi(v); setMostra(null); }} />}
      {modifica && <ModuloVoce che={modifica.tipo === 'foto' ? 'didascalia' : (modifica.tipo as Exclude<Aggiunta, null>)} iniziale={modifica} chiudi={() => setModifica(null)} fatto={(v) => { una(modifica.id, v as Partial<VoceTavola>); setModifica(null); }} />}
    </div>
  );
}

/** Ogni cosa occupa le righe che le servono: la tavola resta fitta, e l'ordine è quello di lettura. */
function Voce({ largo, mossa, trascina, children }: { largo: boolean; mossa: boolean; trascina: React.HTMLAttributes<HTMLLIElement> & { draggable: boolean }; children: ReactNode }): ReactElement {
  const r = useRef<HTMLLIElement>(null), [righe, set] = useState(20); useLayoutEffect(() => { const e = r.current?.firstElementChild; if (!e) return; const f = (): void => set(Math.max(6, Math.ceil((e.getBoundingClientRect().height + 14) / 8))); f(); const o = new ResizeObserver(f); o.observe(e); return () => o.disconnect(); }, []);
  return <li ref={r} className={`${largo ? 'largo ' : ''}${mossa ? 'presa' : ''}`} style={{ gridRowEnd: `span ${righe}` }} {...trascina}>{children}</li>;
}
function Contenuto({ v }: { v: VoceTavola }): ReactElement {
  switch (v.tipo) {
    case 'foto': return <figure className="v-foto"><Foto id={v.foto} alt={v.testo} />{v.testo && <figcaption>{v.testo}</figcaption>}</figure>;
    case 'colori': return <div className="v-colori"><span>{v.colori.map((c, i) => <button key={i} type="button" style={{ background: c }} title={c} aria-label={t('Copia {1}', c)} onClick={() => void navigator.clipboard.writeText(c).then(() => avvisa(t('{1} copiato', c))).catch(() => {})} />)}</span>{v.testo && <p className="minuto">{v.testo}</p>}</div>;
    case 'frase': return <blockquote className="v-frase">{v.testo}</blockquote>;
    case 'nota': return <p className="v-nota">{v.testo}</p>;
    case 'adesivo': return <span className="v-adesivo"><Disegno chiave={v.disegno} lato={112} spessore={4} /><span className="nascosto">{disegno(v.disegno)?.nome}</span></span>;
    case 'link': return <a className="v-link" href={v.indirizzo} target="_blank" rel="noopener noreferrer"><ExternalLink size={17} /><span><strong>{v.testo || new URL(v.indirizzo).hostname.replace(/^www\./, '')}</strong><span className="minuto taglia">{v.indirizzo.replace(/^https?:\/\/(www\.)?/, '')}</span></span></a>;
  }
}

function Esce({ x, foto, aggiungi, pagina }: { x: Tavola; foto: FotoLetta[]; aggiungi: (k: string) => void; pagina: () => void }): ReactElement {
  const c = useMemo(() => consigli(x, foto), [x, foto]);
  return <section className="sezione esce"><header><h2>Che cosa ne può uscire</h2><button type="button" className="p primo spinge" onClick={pagina}><Sparkles size={17} />Fanne una pagina</button></header><div className="tre-consigli">
    <div><h3 className="titoletto">Un’atmosfera</h3><Anteprima chiave={`atm|${c.atmosfera}`} pagina={() => paginaPreset(fotoEsempio(), PRESET.find((q) => q.id === c.atmosfera)!.valori)} lato={360} alt="" /><p>{t('«{1}» va vicino a questi colori.', c.nomeAtmosfera)}</p></div>
    <div><h3 className="titoletto">Disegni che c’entrano</h3><div className="disegni-consigliati">{c.adesivi.map((k) => <button key={k} type="button" title={disegno(k)?.nome} aria-label={t('Attacca alla tavola: {1}', disegno(k)?.nome ?? k)} onClick={() => aggiungi(k)}><Disegno chiave={k} lato={52} spessore={5} /></button>)}</div></div>
    <div><h3 className="titoletto">Da dove partire</h3><ul className="usi">{c.modelli.map((m) => <li key={m.chiave}><button type="button" className="link" onClick={() => prova(daModello(m.chiave, foto).then((p) => salvaTavola({ ...x, progetti: [...x.progetti, p.id] })))}>{m.nome}</button> <span className="minuto">{m.descrizione}</span></li>)}</ul></div>
  </div></section>;
}

function ModuloVoce({ che, iniziale, chiudi, fatto }: { che: Exclude<Aggiunta, null> | 'didascalia'; iniziale?: VoceTavola; chiudi: () => void; fatto: (v: Nuova) => void }): ReactElement {
  const [testo, setTesto] = useState(iniziale && 'testo' in iniziale ? iniziale.testo : ''), [indirizzo, setI] = useState(iniziale?.tipo === 'link' ? iniziale.indirizzo : ''), [colori, setC] = useState<string[]>(iniziale?.tipo === 'colori' ? iniziale.colori : ['#8fb7e8', '#ffb98a', '#2b3353']), [q, setQ] = useState(''), link = linkValido(indirizzo);
  if (che === 'adesivo') { const l = DISEGNI.filter((d) => !q.trim() || `${d.nome} ${d.tag ?? ''}`.toLocaleLowerCase().includes(q.trim().toLocaleLowerCase())); return <Finestra titolo="Scegli un disegno" ampia chiudi={chiudi}><div className="colonna"><Cerca valore={q} cambia={setQ} segnaposto="Cerca: mare, notte, gatto…" /><div className="disegni-consigliati tanti">{l.map((d) => <button key={d.chiave} type="button" title={d.nome} aria-label={d.nome} onClick={() => fatto({ tipo: 'adesivo', disegno: d.chiave })}><Disegno chiave={d.chiave} lato={52} spessore={5} /></button>)}</div></div></Finestra>; }
  const valido = che === 'link' ? !!link : che === 'colori' ? colori.length > 0 && colori.every(eColore) : che === 'didascalia' || !!testo.trim(), manda = (): void => { if (!valido) return; fatto(che === 'link' ? { tipo: 'link', indirizzo: link!, testo: testo.trim() } : che === 'colori' ? { tipo: 'colori', colori, testo: testo.trim() } : che === 'didascalia' ? { tipo: 'foto', foto: (iniziale as { foto: Id }).foto, testo: testo.trim() } : { tipo: che, testo: testo.trim() }); };
  return <Finestra titolo={{ colori: 'Una palette', frase: 'Una frase', nota: 'Una nota', link: 'Un link', didascalia: 'La didascalia' }[che]} chiudi={chiudi} piede={<><button type="button" className="p vuoto" onClick={chiudi}>Annulla</button><button type="button" className="p primo spinge" disabled={!valido} onClick={manda}>{iniziale ? 'Salva' : 'Aggiungi'}</button></>}><form className="colonna" onSubmit={(e) => { e.preventDefault(); manda(); }}>
    {che === 'colori' && <div className="campo"><span className="nome">Colori</span><div className="scegli-colori">{colori.map((c, i) => <span key={i}><input type="color" value={c} aria-label={t('Colore {1}', i + 1)} onChange={(e) => setC(colori.map((y, j) => (j === i ? e.target.value : y)))} />{colori.length > 1 && <button type="button" className="pi" aria-label={t('Togli il colore {1}', i + 1)} onClick={() => setC(colori.filter((_, j) => j !== i))}><X size={13} /></button>}</span>)}{colori.length < 8 && <button type="button" className="pi" aria-label="Aggiungi un colore" onClick={() => setC([...colori, '#a5a8ff'])}><Plus size={18} /></button>}</div></div>}
    {che === 'link' && <Campo nome="Indirizzo" errore={indirizzo.trim() && !link ? 'Questo indirizzo non mi sembra giusto.' : undefined}><Testo autoFocus inputMode="url" value={indirizzo} placeholder="https://…" maxLength={600} onChange={(e) => setI(e.target.value)} /></Campo>}
    {che === 'frase' || che === 'nota' ? <Campo nome={che === 'frase' ? 'La frase' : 'La nota'}><Area data-primo value={testo} maxLength={2000} onChange={(e) => setTesto(e.target.value)} /></Campo> : <Campo nome={che === 'link' ? 'Che cos’è' : 'Una parola per ricordarsela'}><Testo autoFocus={che !== 'link'} value={testo} maxLength={200} onChange={(e) => setTesto(e.target.value)} /></Campo>}
  </form></Finestra>;
}
