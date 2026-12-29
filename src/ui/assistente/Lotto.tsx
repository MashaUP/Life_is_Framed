// Lavorare su tante foto insieme: si guardano una per una, si raggruppano, si correggono i gruppi, si vede l'anteprima e solo alla fine si crea. Tutto si interrompe e si riprende.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { CircleAlert, ExternalLink, FolderInput, GalleryHorizontalEnd, ImagePlus, Images, LoaderCircle, RotateCcw, Trash2, Undo2, X } from 'lucide-react';
import { componi, type Genere } from '../../ai/componi.ts';
import { titoli, seme } from '../../ai/frasi.ts';
import { raggruppa, sposta, type Come, type Gruppo, type Guardata } from '../../ai/gruppi.ts';
import { valore } from '../../ai/guarda.ts';
import { conCose, guarda, nomeVisto } from '../../ai/scena.ts';
import { GENERI } from '../../ai/strumenti.ts';
import { metti, togli } from '../../dati/db.ts';
import { aggiungiEtichette } from '../../dati/foto.ts';
import { lasciaEditore } from '../aperto.ts';
import { eliminaInsieme } from '../../dati/progetti.ts';
import { nuovaVoce, nuovoRicordo } from '../../dati/ricordi.ts';
import { nuovoId } from '../../nucleo/id.ts';
import { linguaApp, t, tn } from '../../nucleo/lingue.ts';
import type { ElFoto, Id, Pagina } from '../../nucleo/tipi.ts';
import { creaFoto, temaDi } from '../../nucleo/valori.ts';
import { avvisa, segnalaErrore } from '../avvisi.tsx';
import { Campo, CampoEtichette, Foto, Invito, Levetta, Menu, ScegliFoto, Scelte, Tendina, Testo, type FotoLetta } from '../comuni.tsx';
import { AnteprimaPagina } from '../editor/anteprime.tsx';
import { DallaGalleria } from '../libreria/Galleria.tsx';
import { motore, permessoAi } from '../occhi.ts';
import { salvaNuovo } from '../nuovi.ts';
import { preferenze, usePreferenze, useTemi, useTrattieniFoto } from '../usa.ts';
import { Carte } from './Carte.tsx';
import { inSilenzio } from './eventi.ts';
import { ritiraDalLotto } from './porta.ts';

interface Una { f: FotoLetta; stato: 'attesa' | 'guarda' | 'vista' | 'errore'; errore: string; cose: Guardata['cose'] }
type Che = Genere | 'ricordo' | 'diario' | 'niente';
interface Mio extends Gruppo { titolo: string; che: Che }
const CHE: Record<Che, string> = { ...GENERI, ricordo: 'Ricordo nella linea del tempo', diario: 'Pagina di diario', niente: 'Niente, per ora' };
const diPartenza = (n: number): Che => (n === 1 ? 'ricordo' : n <= 3 ? 'scrapbook' : 'album');

export default function Lotto(): ReactElement {
  useTrattieniFoto();
  const { ai, tema } = usePreferenze(), [l, set] = useState<readonly Una[]>(() => ritiraDalLotto().map((f) => ({ f, stato: 'attesa', errore: '', cose: [] }))), [come, setCome] = useState<Come>('cosa'), [gruppi, setGruppi] = useState<readonly Mio[]>([]), [lavora, setLavora] = useState(false), [galleria, apriGalleria] = useState(false), [carte, apriCarte] = useState(false), [scrivi, setScrivi] = useState(true), [fatte, setFatte] = useState<readonly { titolo: string; che: Che; vai: string }[]>([]), [crea, setCrea] = useState<{ fatti: number; tot: number } | null>(null), indietro = useRef<(() => Promise<void>) | null>(null), ferma = useRef<AbortController | null>(null), ora = useRef(l);
  useEffect(() => { ora.current = l; }, [l]); useEffect(() => () => ferma.current?.abort(), []);
  const miei = useTemi(), mioTema = useMemo(() => temaDi(tema, miei), [tema, miei]), uno = (id: Id, x: Partial<Una>): void => set((v) => v.map((y) => (y.f.id === id ? { ...y, ...x } : y)));
  const guardate = useCallback((v: readonly Una[]): Guardata[] => v.map((x) => ({ id: x.f.id, w: x.f.w, h: x.f.h, scatto: x.f.scatto, cose: x.cose })), []);
  /** I gruppi si rifanno quando cambia il criterio o finisce lo sguardo: i titoli partono da ciò che si sa. */
  const rifai = useCallback((v: readonly Una[], c: Come): void => setGruppi(raggruppa(guardate(v), c).map((g) => { const prima = v.find((x) => x.f.id === g.foto[0])!, q = titoli({ cose: prima.cose.map((x) => ({ nome: x.nome, categoria: x.categoria })), luogo: '', giorno: prima.f.scatto.slice(0, 10), ora: null, foto: g.foto.length, tag: g.tag }, seme(g.foto[0]!), 1)[0]!; return { ...g, titolo: g.chiave.startsWith('fam-') || ['altro', 'tutte', 'senza-data'].includes(g.chiave) || !g.nome ? q.testo : g.nome, che: diPartenza(g.foto.length) }; })), [guardate]);
  const vedi = async (quali: readonly Una[], poi: Come): Promise<void> => {
    if (!quali.length) { rifai(ora.current, poi); return; } if (!preferenze().ai && !(await permessoAi())) { setCome('periodo'); rifai(ora.current, 'periodo'); return; } const chi = motore(); if (!chi) return;
    const c = new AbortController(); ferma.current = c; setLavora(true);
    try { for (const x of quali) { if (c.signal.aborted) break; uno(x.f.id, { stato: 'guarda', errore: '' }); const e: ElFoto = { ...creaFoto({ w: x.f.w, h: x.f.h }), risorsa: x.f.id, origine: { w: x.f.w, h: x.f.h } }; try { const a = await guarda(e, chi, () => {}, c.signal), viste = conCose(a).filter((q) => q.punti > 0.4).sort((q, r) => valore(r) - valore(q)); uno(x.f.id, { stato: 'vista', cose: [...new Map(viste.map((q) => [q.cosa.chiave, { chiave: q.cosa.chiave, nome: nomeVisto(q, linguaApp()), categoria: q.cosa.categoria }])).values()].slice(0, 5) }); } catch (err) { if (c.signal.aborted) { uno(x.f.id, { stato: 'attesa' }); break; } uno(x.f.id, { stato: 'errore', errore: (err as Error).message }); } } } finally { setLavora(false); ferma.current = null; requestAnimationFrame(() => rifai(ora.current, poi)); }
  };
  const aggiungi = (v: readonly FotoLetta[]): void => { const nuove = v.filter((f) => !ora.current.some((x) => x.f.id === f.id)).map((f): Una => ({ f, stato: 'attesa', errore: '', cose: [] })); if (!nuove.length) return; const n = [...ora.current, ...nuove]; ora.current = n; set(n); setFatte([]); if (come === 'cosa') void vedi(nuove, 'cosa'); else rifai(n, come); };
  // Le foto portate dalla Libreria si guardano appena si arriva, una volta sola
  const portate = useRef(l.length > 0); useEffect(() => { if (!portate.current) return; portate.current = false; void vedi(ora.current, 'cosa'); });
  const criterio = (c: Come): void => { setCome(c); if (c === 'cosa') void vedi(l.filter((x) => x.stato === 'attesa' || x.stato === 'errore'), c); else rifai(l, c); }, gruppo = (k: string, x: Partial<Mio>): void => setGruppi((v) => v.map((g) => (g.chiave === k ? { ...g, ...x } : g)));
  const muovi = (id: Id, dove: string): void => setGruppi((v) => sposta(v, id, dove) as Mio[]), via = (id: Id): void => { set((v) => v.filter((x) => x.f.id !== id)); setGruppi((v) => v.map((g) => ({ ...g, foto: g.foto.filter((x) => x !== id) })).filter((g) => g.foto.length)); };
  /** Dalle carte: restano solo le foto tenute. «Annulla» rimette le altre dov'erano. */
  const soloQueste = (tenute: ReadonlySet<Id>): void => { const prima = { l: ora.current, gruppi }, n = prima.l.filter((x) => tenute.has(x.f.id)), fuori = prima.l.length - n.length; if (!fuori) return; ora.current = n; set(n); if (come === 'cosa') setGruppi((v) => v.map((g) => ({ ...g, foto: g.foto.filter((x) => tenute.has(x)) })).filter((g) => g.foto.length)); else rifai(n, come); avvisa(tn(fuori, 'Una foto lasciata fuori', '{1} foto lasciate fuori'), { azione: { nome: t('Annulla¦passo'), fai: () => { ora.current = prima.l; set(prima.l); setGruppi(prima.gruppi); } } }); };
  // Aprendo le carte lo sguardo si ferma: riprende dopo, e solo sulle foto rimaste
  const dopoCarte = (): void => { apriCarte(false); const resto = ora.current.filter((x) => x.stato !== 'vista'); if (come === 'cosa' && resto.length && preferenze().ai) void vedi(resto, 'cosa'); };
  const diGruppo = (g: Mio): FotoLetta[] => g.foto.flatMap((id) => l.find((x) => x.f.id === id)?.f ?? []), daFare = gruppi.filter((g) => g.che !== 'niente');

  const creaTutto = async (): Promise<void> => {
    const c = new AbortController(), annulla: (() => Promise<void>)[] = [], r: { titolo: string; che: Che; vai: string }[] = []; ferma.current = c; setCrea({ fatti: 0, tot: daFare.length });
    try {
      await inSilenzio(async () => {
        for (const [i, g] of daFare.entries()) {
          if (c.signal.aborted) break; setCrea({ fatti: i, tot: daFare.length }); const f = diGruppo(g), giorno = f.find((x) => x.scatto)?.scatto.slice(0, 10) ?? '', titolo = g.titolo.trim() || t('Senza titolo');
          try {
            if (g.che === 'ricordo') { const x = nuovoRicordo({ titolo, foto: f.map((y) => y.id), tag: g.tag, ...(giorno ? { data: giorno } : {}) }); await metti('ricordi', x); annulla.push(() => togli('ricordi', x.id)); r.push({ titolo, che: g.che, vai: '/diario/linea' }); }
            else if (g.che === 'diario') { const x = nuovaVoce({ titolo, tag: g.tag, ...(giorno ? { data: giorno } : {}), fogli: Array.from({ length: Math.ceil(f.length / 3) }, (_, j) => ({ id: nuovoId(), testo: '', foto: f.slice(j * 3, j * 3 + 3).map((y) => y.id) })) }); await metti('diario', x); annulla.push(() => togli('diario', x.id)); r.push({ titolo, che: g.che, vai: `/diario/pagine/${x.id}` }); }
            else { const k = componi(g.che as Genere, f, mioTema, { titolo, testi: [], inventati: false, luogo: '', nomi: [] }), p = await salvaNuovo(k.tipo, k.pagine, { ...k.dati, titolo, tag: g.tag }); annulla.push(async () => { await lasciaEditore(p.id, '/assistente/foto'); await eliminaInsieme([{ t: 'progetti', id: p.id }], false); }); r.push({ titolo, che: g.che, vai: `/progetto/${p.id}` }); }
            // Un'etichetta nata da ciò che si vede va solo sulle foto in cui si vede; quelle scritte a mano, su tutte
            if (scrivi) for (const y of f) { const sue = new Set((l.find((x) => x.f.id === y.id)?.cose ?? []).map((q) => q.nome.toLocaleLowerCase())), nate = new Set(l.flatMap((x) => x.cose.map((q) => q.nome.toLocaleLowerCase()))), tag = g.tag.filter((q) => !nate.has(q) || sue.has(q)); if (tag.length) annulla.push(await aggiungiEtichette(y.id, tag)); }
            gruppo(g.chiave, { che: 'niente' });
          } catch (e) { segnalaErrore(e, `«${titolo}»:`); }
        }
      });
    } finally { ferma.current = null; setCrea(null); }
    setFatte(r); indietro.current = async () => { for (const f of annulla.reverse()) await f(); }; if (r.length) avvisa(tn(r.length, 'Una cosa creata', '{1} cose create'));
  };

  const viste = l.filter((x) => x.stato === 'vista' || x.stato === 'errore').length, sbagliate = l.filter((x) => x.stato === 'errore'), scelte = <>
    <ScegliFoto piu className="p primo" dopo={aggiungi}><ImagePlus size={17} />Importa foto</ScegliFoto><button type="button" className="p" onClick={() => apriGalleria(true)}><Images size={17} />Prendile dalle tue</button></>;
  return (
    <>
      {galleria && <DallaGalleria chiudi={() => apriGalleria(false)} dopo={aggiungi} />}
      {carte && <Carte foto={l.map((x) => x.f)} chiudi={dopoCarte} dopo={soloQueste} />}
      {!l.length ? <Invito disegno="pellicola" titolo="Tante foto, un lavoro solo" azioni={scelte}>Sceglile, e l’assistente le mette in gruppi per ciò che si vede o per giorno. Tu correggi i gruppi, guardi l’anteprima e decidi che cosa farne.</Invito> : <>
        <div className="attrezzi">{scelte}{l.length > 1 && <button type="button" className="p" disabled={!!crea} title="Una foto alla volta, a tutto schermo: a destra la tieni, a sinistra la salti" onClick={() => { ferma.current?.abort(); apriCarte(true); }}><GalleryHorizontalEnd size={17} />Scegli a carte</button>}<Scelte etichetta="Come raggruppare" valore={come} voci={[{ v: 'cosa', nome: 'Per ciò che si vede' }, { v: 'giorno', nome: 'Per giorno' }, { v: 'periodo', nome: 'Per periodo' }, { v: 'insieme', nome: 'Tutte insieme' }]} cambia={criterio} /><button type="button" className="p vuoto spinge" disabled={lavora || !!crea} onClick={() => { set([]); setGruppi([]); setFatte([]); }}><Trash2 size={16} />Ricomincia</button></div>
        {lavora && <div className="al-lavoro" role="status"><LoaderCircle size={18} className="gira" /><span>{t('Guardo la foto {1} di {2}', Math.min(l.length, viste + 1), l.length)}</span><button type="button" className="p piccolo" onClick={() => ferma.current?.abort()}>Interrompi</button></div>}
        {!lavora && come === 'cosa' && !ai && <p className="nota-info"><CircleAlert size={16} /><span>Il riconoscimento è spento: i gruppi si possono fare per giorno. <button type="button" className="link" onClick={() => void vedi(l.filter((x) => x.stato !== 'vista'), 'cosa')}>Attivalo</button></span></p>}
        {!lavora && sbagliate.length > 0 && <p className="nota-info"><CircleAlert size={16} /><span>{tn(sbagliate.length, 'Una foto non si è lasciata guardare: {2}', '{1} foto non si sono lasciate guardare: {2}', sbagliate[0]!.errore)} <button type="button" className="link" onClick={() => void vedi(sbagliate, come)}><RotateCcw size={14} /> Riprova</button></span></p>}
        {fatte.length > 0 && <section className="fatte"><header><h2>{tn(fatte.length, 'Una cosa creata', '{1} cose create')}</h2><button type="button" className="p piccolo spinge" onClick={() => void indietro.current?.().then(() => { setFatte([]); avvisa('Annullato: è tutto com’era'); }).catch((e: unknown) => segnalaErrore(e))}><Undo2 size={15} />Annulla tutto</button></header><ul className="usi">{fatte.map((x, i) => <li key={i}><a href={`#${x.vai}`}><span><strong className="taglia">{x.titolo}</strong><span className="minuto">{t(CHE[x.che])}</span></span><ExternalLink size={15} /></a></li>)}</ul></section>}
        <div className="gruppi-foto">{(lavora && !gruppi.length ? [{ chiave: '', nome: '', titolo: '', che: 'niente' as Che, tag: [], foto: l.map((x) => x.f.id) }] : gruppi).map((g) => (
          <article key={g.chiave}>
            <ul className="galleria piccola">{g.foto.map((id) => { const x = l.find((y) => y.f.id === id); if (!x) return null; return <li key={id} className={`foto-${x.stato}`}><Foto id={id} alt={x.f.nome} />{x.stato === 'guarda' && <LoaderCircle size={22} className="gira" />}{x.stato === 'errore' && <CircleAlert size={18} className="segno-foto" aria-label={x.errore} />}{x.cose[0] && <span className="libera">{x.cose[0].nome}</span>}{!lavora && g.chiave && <Menu etichetta={t('Sposta o togli «{1}»', x.f.nome)} className="pi mini" voci={[...gruppi.filter((y) => y.chiave !== g.chiave).map((y) => ({ nome: t('In «{1}»', y.titolo || y.nome), icona: <FolderInput size={16} />, fai: () => muovi(id, y.chiave) })), ...(gruppi.length > 1 ? [null] : []), { nome: t('Toglila da qui'), icona: <X size={16} />, fai: () => via(id) }]}><FolderInput size={15} /></Menu>}</li>; })}</ul>
            {g.chiave && <div className="che-farne"><Campo nome="Titolo"><Testo value={g.titolo} maxLength={120} onChange={(e) => gruppo(g.chiave, { titolo: e.target.value })} /></Campo><Campo nome="Che cosa ne faccio"><Tendina valore={g.che} voci={(Object.keys(CHE) as Che[]).map((v) => ({ v, nome: t(CHE[v]) }))} cambia={(che) => gruppo(g.chiave, { che })} /></Campo><CampoEtichette nome="Etichette" valori={g.tag} cambia={(tag) => gruppo(g.chiave, { tag })} /></div>}
            {g.chiave && g.che !== 'niente' && g.che !== 'ricordo' && g.che !== 'diario' && <Anteprima che={g.che} foto={diGruppo(g)} titolo={g.titolo} tema={mioTema} />}
          </article>))}</div>
        {!lavora && daFare.length > 0 && <footer className="chiude-lotto">{crea ? <><LoaderCircle size={18} className="gira" /><span role="status">{t('Creo {1} di {2}', crea.fatti + 1, crea.tot)}</span><button type="button" className="p" onClick={() => ferma.current?.abort()}>Interrompi</button></> : <><Levetta nome="Scrivi le etichette anche sulle foto" attiva={scrivi} cambia={setScrivi} /><button type="button" className="p primo spinge" onClick={() => void creaTutto()}>{tn(daFare.length, 'Crea {1} cosa', 'Crea {1} cose')}</button></>}</footer>}
      </>}
    </>
  );
}

function Anteprima({ che, foto, titolo, tema }: { che: Genere; foto: FotoLetta[]; titolo: string; tema: ReturnType<typeof temaDi> }): ReactElement {
  const segno = `${che}|${foto.map((f) => f.id).join()}|${titolo}|${tema.id}`, [p, set] = useState<{ segno: string; pagine: Pagina[] } | null>(null);
  useEffect(() => { const a = setTimeout(() => set({ segno, pagine: componi(che, foto, tema, { titolo, testi: [], inventati: false, luogo: '', nomi: [] }).pagine }), 250); return () => clearTimeout(a); }, [segno]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="pagine-ai">{(p?.pagine ?? []).slice(0, 8).map((x, i) => <figure key={x.id}><AnteprimaPagina p={x} lato={260} alt={t('Pagina {1}', i + 1)} /></figure>)}{(p?.pagine.length ?? 0) > 8 && <p className="minuto">{t('e altre {1}', p!.pagine.length - 8)}</p>}</div>;
}
