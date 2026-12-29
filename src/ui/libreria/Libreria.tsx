// Libreria: tutti i pezzi da mettere nelle scene, di serie e propri, con ricerca, preferiti, raccolte ed esportazione.
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { Check, Download, FileUp, FolderPlus, Heart, ImagePlus, Music, Plus, Scissors, Trash2, X } from 'lucide-react';
import { metti } from '../../dati/db.ts';
import { inBlob } from '../../dati/risorse.ts';
import type { VoceLibreria } from '../../dati/tipi-dati.ts';
import { disegnaPagina } from '../../disegno/pagina.ts';
import { creaTela } from '../../disegno/tela.ts';
import { assicuraFont } from '../../esporta/rendi.ts';
import { perEditor } from '../../dati/risorse.ts';
import { cercaComponenti, componente, NOMI_COMPONENTI, type Componente, type GruppoComponente } from '../../modelli/componenti.ts';
import { NOMI_GRUPPI_MODELLI, type GruppoModello } from '../../modelli/modelli.ts';
import { PRESET } from '../../modelli/preset.ts';
import { attivi } from '../../dati/progetti.ts';
import { nuovoId } from '../../nucleo/id.ts';
import type { Tema } from '../../nucleo/tipi.ts';
import { creaPagina, temaDi } from '../../nucleo/valori.ts';
import { nomeFile, type Anteprima as Aperto } from '../../dati/backup.ts';
import { useArrivo } from '../arrivi.ts';
import { salvaFile } from '../../servizi/salva.ts';
import { avvisa, chiediTesto, chiudiModulo, segnalaErrore } from '../avvisi.tsx';
import { importaAdesivi } from '../tuoiPng.ts';
import { Assaggio, Attesa, Cerca, Finestra, Invito, Menu, ScegliFoto, Schede, Tendina } from '../comuni.tsx';
import { Anteprima, AnteprimaComponente, paginaComponente, paginaContorno, paginaPer, paginaPreset } from '../editor/anteprime.tsx';
import { conPronto, CONTORNI_PRONTI } from '../../modelli/contorni.ts';
import { ContornoEditor } from '../editor/controlli.tsx';
import { chiudiParametri, parametro, useParametro, usePercorso, useRicordato, vai } from '../percorso.ts';
import { BarraScelta, CtxScelta, Seleziona, useScelta } from '../scelta.tsx';
import { eliminaVoci } from '../elimina.ts';
import { daVoci, FoglioAdesivi, type PezzoAdesivo } from '../FoglioAdesivi.tsx';
import { Attrezzi } from '../vista.tsx';
import { crea } from '../nuovi.ts';
import { GrigliaModelli } from '../ScegliModello.tsx';
import { alternaPreferito, useLibreria, usePreferenze, useTabella, useTemi } from '../usa.ts';
import { CaratteriLibreria } from './Font.tsx';
import { Esportazioni } from './Esportazioni.tsx';
import { Galleria } from './Galleria.tsx';
import { Moodboard } from './Moodboard.tsx';
import { PrimaVolta } from '../guide/PrimaVolta.tsx';
import { Temi } from './Temi.tsx';
import { apriPacchetto, Esamina, Pacchetti } from './Pacchetti.tsx';
import { Suoni } from './Suoni.tsx';
import { AnteprimaVoce, esportaVoci, fotoEsempio, MenuVoce, NOMI_VOCI, TesseraVoce } from './voci.tsx';
import './libreria.css';
import { eNomeDato, linguaApp, tn } from '../../nucleo/lingue.ts';

const SCHEDE = [['', 'Pezzi'], ['foto', 'Le tue foto'], ['suoni', 'Suoni'], ['moodboard', 'Moodboard'], ['contorni', 'Contorni'], ['atmosfere', 'Atmosfere'], ['modelli', 'Modelli'], ['temi', 'Temi'], ['font', 'Font'], ['raccolte', 'Raccolte'], ['tuoi', 'I tuoi'], ['pacchetti', 'Pacchetti'], ['esportazioni', 'Esportazioni']] as const;
const useTema = (): Tema => { const { tema } = usePreferenze(), miei = useTemi(); return useMemo(() => temaDi(tema, miei), [tema, miei]); };

export function Libreria(): ReactElement {
  const p = usePercorso(), s = p[1] ?? '', r = useRef<HTMLInputElement>(null), adesivi = useRef<HTMLSpanElement>(null), tema = useTema(), [esame, esamina] = useState<Aperto | null>(null);
  useArrivo((a) => a.tipo === 'libreria', esamina);
  return (
    <div className="pagina-area libreria">
      <header className="testata"><div><h1>Libreria</h1><p>Adesivi, tasti, dialoghi, cornici e caratteri da mettere nelle tue scene. Disegnati per questa app.</p></div>
        <div className="azioni"><Menu etichetta="Importa" className="p" voci={[{ nome: 'Immagini come adesivi', icona: <ImagePlus size={16} />, fai: () => adesivi.current?.querySelector('button')?.click() }, { nome: 'Un font', icona: <Plus size={16} />, fai: () => vai('/libreria/font') }, { nome: 'Suoni', icona: <Music size={16} />, fai: () => vai('/libreria/suoni') }, { nome: 'Un pacchetto', icona: <FileUp size={16} />, fai: () => r.current?.click() }]}><FileUp size={17} />Importa</Menu></div></header>
      <input ref={r} type="file" accept=".lifeframed,application/zip" hidden aria-label="File della Libreria" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void apriPacchetto(f).then((a) => { if (a) esamina(a); }); }} />
      <span ref={adesivi} hidden><ScegliFoto piu tipo="adesivo" dopo={async (v) => { await importaAdesivi(v); vai('/libreria/tuoi'); }}>Importa</ScegliFoto></span>
      <Schede etichetta="Sezioni della libreria" base="libreria" voci={SCHEDE} attiva={s} />
      {s === 'moodboard' ? <><PrimaVolta chiave="moodboard" /><Moodboard id={p[2]} /></> : s === 'foto' ? <><PrimaVolta chiave="galleria" /><Galleria id={p[2]} /></> : s === 'suoni' ? <Suoni /> : s === 'esportazioni' ? <Esportazioni /> : s === 'pacchetti' ? <Pacchetti tema={tema} apri={() => r.current?.click()} /> : s === 'contorni' ? <Contorni /> : s === 'atmosfere' ? <Atmosfere /> : s === 'modelli' ? <Modelli /> : s === 'temi' ? <Temi /> : s === 'font' ? <CaratteriLibreria /> : s === 'raccolte' ? <Raccolte /> : s === 'tuoi' ? <Tuoi /> : <Pezzi />}
      {esame && <Esamina a={esame} tema={tema} chiudi={() => esamina(null)} />}
    </div>
  );
}

// ── Pezzi di serie ──────────────────────────────────────────────────────────────────────────────────────────

const GRUPPI = Object.keys(NOMI_COMPONENTI) as GruppoComponente[], LARGHI = new Set<GruppoComponente>(['dialoghi', 'scelte', 'hud', 'capitoli', 'effetti', 'cornici']);
function Pezzi(): ReactElement {
  const t = useTema(), { preferiti, recenti, lingua } = usePreferenze(), [q, setQ] = useRicordato('pezzi-cerca', ''), [g, setG] = useRicordato<GruppoComponente | 'preferiti' | 'recenti' | ''>('pezzi-gruppo', ''), [apri, set] = useState<Componente | null>(null), trovati = useMemo(() => cercaComponenti(q, GRUPPI), [q]), noti = (l: readonly string[]): Componente[] => l.map((k) => componente(k)).filter((x): x is Componente => !!x);
  const cerca = useParametro('pezzo'); useEffect(() => { if (!cerca) return; const x = componente(parametro('pezzo') ?? ''); chiudiParametri(); if (x) set(x); }, [cerca]);
  const mostra = g === 'preferiti' ? noti(preferiti).filter((x) => trovati.includes(x)) : g === 'recenti' ? noti(recenti).filter((x) => trovati.includes(x)) : g ? trovati.filter((x) => x.gruppo === g) : trovati, sezioni = g === 'preferiti' || g === 'recenti' ? [null] : GRUPPI.filter((x) => mostra.some((y) => y.gruppo === x));
  return (
    <>
      <div className="attrezzi"><Cerca valore={q} cambia={setQ} segnaposto="Cerca: cuore, freccia, polaroid…" /></div>
      <div className="gettoni gruppi">{([['', 'Tutto'], ['preferiti', 'Preferiti'], ['recenti', 'Recenti']] as const).map(([v, n]) => <button key={v} type="button" className="gettone" aria-pressed={g === v} onClick={() => setG(v)}>{v === 'preferiti' && <Heart size={13} />}{n}</button>)}{GRUPPI.map((x) => <button key={x} type="button" className="gettone" aria-pressed={g === x} onClick={() => setG(g === x ? '' : x)}>{NOMI_COMPONENTI[x]}</button>)}</div>
      {sezioni.map((s) => { const l = s ? mostra.filter((x) => x.gruppo === s) : mostra, taglio = !g && !q && l.length > 12; return l.length ? <section key={s ?? 'tutti'} className="sezione pezzi-sezione">{s && !g && <header><h2>{NOMI_COMPONENTI[s]}</h2>{taglio && <button type="button" className="link spinge" onClick={() => { setG(s); document.getElementById('contenuto')?.scrollTo({ top: 0 }); }}>Vedi tutto ({l.length})</button>}</header>}<Assaggio className={`pezzi grandi${s && LARGHI.has(s) ? ' larghi' : ''}`} almeno={!taglio ? l.length : s && LARGHI.has(s) ? 8 : 12}>{l.map((x) => <div key={x.chiave} className="pezzo"><button type="button" aria-label={x.nome} title={x.nome} onClick={() => set(x)}><AnteprimaComponente x={x} t={t} lingua={lingua} lato={LARGHI.has(x.gruppo) ? 260 : 170} /></button><button type="button" className="cuore" aria-pressed={preferiti.includes(x.chiave)} aria-label={preferiti.includes(x.chiave) ? `Togli «${x.nome}» dai preferiti` : `Metti «${x.nome}» nei preferiti`} onClick={() => alternaPreferito(x.chiave)}><Heart size={15} fill={preferiti.includes(x.chiave) ? 'currentColor' : 'none'} /></button><span className="nome-pezzo">{x.nome}</span></div>)}</Assaggio></section> : null; })}
      {!mostra.length && <Invito disegno={g === 'preferiti' ? 'cuore' : 'lente'} titolo={g === 'preferiti' && !q ? 'Ancora nessun preferito' : g === 'recenti' && !q ? 'Qui compare quello che usi di più' : `Niente con «${q}»`}>{g === 'preferiti' && !q ? 'Tocca il cuore su un pezzo: lo ritrovi anche nell’editor.' : g === 'recenti' && !q ? 'Aggiungi qualcosa a una scena.' : 'Prova con una parola più semplice.'}</Invito>}
      {apri && <Dettaglio x={apri} t={t} chiudi={() => set(null)} />}
    </>
  );
}

/** Pulsanti per portare una cosa della Libreria dentro una scena, nuova o già iniziata. */
function UsaIn({ chiave }: { chiave: string }): ReactElement {
  const progetti = attivi(useTabella('progetti')).sort((a, b) => b.modificato - a.modificato).slice(0, 6), nuova = (): void => void crea('scena', [creaPagina()], {}, undefined, chiave).catch((e: unknown) => segnalaErrore(e));
  return progetti.length ? <Menu etichetta="Usa in una scena" className="p primo" voci={[...progetti.map((p) => ({ nome: p.titolo, fai: () => vai(`/progetto/${p.id}?metti=${encodeURIComponent(chiave)}`) })), null, { nome: 'In una scena nuova', icona: <Plus size={16} />, fai: nuova }]}>Usa in una scena</Menu> : <button type="button" className="p primo" onClick={nuova}>Usa in una scena nuova</button>;
}
/** Mette una o più cose in una raccolta. Se ci sono già tutte, le toglie. */
function MenuRaccolte({ chiavi, piccolo, fatto }: { chiavi: readonly string[]; piccolo?: boolean; fatto?: () => void }): ReactElement | null {
  const l = useLibreria('raccolta'), tutte = (v: (typeof l)[number]): boolean => chiavi.every((k) => v.dati.voci.includes(k)); if (!chiavi.length) return null;
  const alterna = (v: (typeof l)[number]): void => { const via = tutte(v); void metti('libreria', { ...v, modificato: Date.now(), dati: { voci: via ? v.dati.voci.filter((k) => !chiavi.includes(k)) : [...v.dati.voci, ...chiavi.filter((k) => !v.dati.voci.includes(k))] } }).then(() => { avvisa(via ? `Tolto da «${v.nome}»` : `Aggiunto a «${v.nome}»`); fatto?.(); }).catch((e: unknown) => segnalaErrore(e)); };
  return <Menu etichetta="Aggiungi a una raccolta" className={piccolo ? 'p piccolo' : 'p'} voci={[...l.map((v) => ({ nome: v.nome, icona: <Check size={16} style={{ opacity: tutte(v) ? 1 : 0.2 }} />, fai: () => alterna(v) })), ...(l.length ? [null] : []), { nome: 'Nuova raccolta…', icona: <FolderPlus size={16} />, fai: () => void nuovaRaccolta([...chiavi]).then(() => fatto?.()) }]}><FolderPlus size={piccolo ? 15 : 17} />Raccolta</Menu>;
}
async function nuovaRaccolta(voci: string[] = []): Promise<void> { const nome = await chiediTesto('Una raccolta nuova', '', { segnaposto: 'Per esempio: Mare', testo: 'Le raccolte tengono insieme i pezzi che usi per un certo tipo di scene.' }); if (!nome) return; const ora = Date.now(); try { await metti('libreria', { id: nuovoId('voce'), tipo: 'raccolta', nome, creato: ora, modificato: ora, dati: { voci } }); avvisa(`Raccolta «${nome}» creata`); } catch (e) { segnalaErrore(e); } }

function Dettaglio({ x, t, chiudi }: { x: Componente; t: Tema; chiudi: () => void }): ReactElement {
  const { preferiti, lingua } = usePreferenze(), on = preferiti.includes(x.chiave), staccabile = !x.cornice && x.gruppo !== 'effetti';
  const png = async (): Promise<void> => { try { const p = paginaPer(x.crea(t, lingua), '#000000', 0.05, 60); await assicuraFont([p]); const k = 1400 / Math.max(p.w, p.h), q = creaTela(p.w * k, p.h * k); disegnaPagina(q.g, p, { k, risorse: perEditor, finale: true, senzaSfondo: true }); const r = await salvaFile(await inBlob(q.tela, 'image/png'), `${nomeFile(x.nome)}.png`); avvisa(`Salvato in ${r.dove}`); } catch (e) { segnalaErrore(e); } };
  return <Finestra titolo={x.nome} nome="pezzo" chiudi={chiudi} piede={<><button type="button" className="pi" aria-pressed={on} aria-label={on ? 'Togli dai preferiti' : 'Metti nei preferiti'} style={{ marginRight: 'auto' }} onClick={() => alternaPreferito(x.chiave)}><Heart size={20} fill={on ? 'currentColor' : 'none'} /></button>{staccabile && <button type="button" className="p vuoto" onClick={() => void png()}><Download size={17} />PNG</button>}<MenuRaccolte chiavi={[x.chiave]} /><UsaIn chiave={x.chiave} /></>}><div className="dettaglio-pezzo"><Anteprima chiave={`gr|${x.chiave}|${t.id}|${lingua}`} pagina={() => paginaComponente(x, t, lingua)} lato={560} alt={x.nome} /><p className="tenue">{NOMI_COMPONENTI[x.gruppo]}{x.sezione ? `, ${x.sezione.toLowerCase()}` : ''}. {x.cornice ? 'Nell’editor si applica alla foto scelta.' : 'Nell’editor cambi testo, colori, carattere e dimensioni.'}</p></div></Finestra>;
}

// ── Contorni, atmosfere, modelli ────────────────────────────────────────────────────────────────────────────

function Contorni(): ReactElement {
  const t = useTema(), miei = useLibreria('stile').filter((v) => v.dati.contorno), [k, set] = useState<{ nome: string; x: Tema['contorno']; da: Tema['contorno'] } | null>(null), esci = (): void => void chiudiModulo(k?.da, k?.x, () => set(null));
  const salva = async (): Promise<void> => { const nome = await chiediTesto('Salva questo contorno', eNomeDato(k!.nome, 'Nuovo') ? '' : `${k!.nome} mio`); if (!nome) return; const ora = Date.now(); try { await metti('libreria', { id: nuovoId('voce'), tipo: 'stile', nome, creato: ora, modificato: ora, dati: { contorno: k!.x } }); set(null); avvisa('Contorno salvato: lo trovi in «Incolla stile» nell’editor'); } catch (e) { segnalaErrore(e); } };
  return <>
    {miei.length > 0 && <><header className="testatina"><h2>I tuoi contorni</h2></header><ul className="griglia-voci" style={{ marginBottom: 40 }}>{miei.map((v) => <TesseraVoce key={v.id} v={v} t={t} apri={() => set({ nome: v.nome, x: v.dati.contorno!, da: v.dati.contorno! })} />)}</ul></>}
    <ul className="griglia-voci">{CONTORNI_PRONTI.map((c) => <li key={c.chiave} className="tessera-voce"><button type="button" className="quadro" aria-label={`Prova il contorno «${c.nome}»`} onClick={() => { const x = conPronto(t.contorno, c.x); set({ nome: c.nome, x, da: x }); }}><Anteprima chiave={`contorno-l|${c.chiave}|${t.id}`} pagina={() => paginaContorno(t, conPronto(t.contorno, c.x))} lato={240} alt="" /></button><div className="sotto"><strong>{c.nome}</strong></div></li>)}</ul>
    {k && <Finestra ampia titolo={k.nome} nome="contorno" chiudi={esci} piede={<><button type="button" className="p vuoto" onClick={esci}>Annulla</button><button type="button" className="p primo" onClick={() => void salva()}>Salva tra i tuoi</button></>}><div className="modulo-tema"><div className="prova-tema"><Anteprima chiave={`kk|${JSON.stringify(k.x)}`} pagina={() => paginaContorno(t, k.x)} lato={420} alt="Come viene il contorno" /></div><div className="colonna"><ContornoEditor k={k.x} cambia={(x) => set({ ...k, x: { ...k.x, ...x } })} /></div></div></Finestra>}
  </>;
}

function Atmosfere(): ReactElement {
  const t = useTema(), miei = useLibreria('preset'), [a, set] = useState<{ nome: string; testo: string; chiave: string; valori: object } | null>(null);
  return <>
    <ul className="griglia-voci larghe">{PRESET.map((x) => <li key={x.id} className="tessera-voce larga"><button type="button" className="quadro piena" aria-label={`Guarda l’atmosfera «${x.nome}»`} onClick={() => set({ nome: x.nome, testo: x.descrizione, chiave: `preset:${x.id}`, valori: x.valori })}><Anteprima chiave={`atm|${x.id}`} pagina={() => paginaPreset(fotoEsempio(), x.valori)} lato={360} alt="" /></button><div className="sotto"><span><strong>{x.nome}</strong><span className="minuto">{x.descrizione}</span></span></div></li>)}</ul>
    <header className="testatina" style={{ marginTop: 40 }}><h2>Le tue atmosfere</h2></header>
    {miei.length ? <ul className="griglia-voci larghe">{miei.map((v) => <TesseraVoce key={v.id} v={v} t={t} larga apri={() => set({ nome: v.nome, testo: '', chiave: `mio:${v.id}`, valori: v.dati })} />)}</ul> : <p className="tenue">Regola una foto nell’editor, poi premi «Salva» nel cassetto Atmosfera.</p>}
    {a && <Finestra titolo={a.nome} chiudi={() => set(null)} piede={<UsaIn chiave={a.chiave} />}><div className="dettaglio-pezzo"><Anteprima chiave={`atmg|${a.chiave}|${JSON.stringify(a.valori).length}`} pagina={() => paginaPreset(fotoEsempio(), a.valori)} lato={620} alt={a.nome} />{a.testo && <p className="tenue">{a.testo}</p>}</div></Finestra>}
  </>;
}

function Modelli(): ReactElement { const [g, set] = useState<GruppoModello | ''>(''), tutti = Object.keys(NOMI_GRUPPI_MODELLI) as GruppoModello[]; return <><div className="gettoni gruppi"><button type="button" className="gettone" aria-pressed={!g} onClick={() => set('')}>Tutti</button>{tutti.map((x) => <button key={x} type="button" className="gettone" aria-pressed={g === x} onClick={() => set(g === x ? '' : x)}>{NOMI_GRUPPI_MODELLI[x]}</button>)}</div><GrigliaModelli key={g} gruppi={g ? [g] : tutti} titoli={!g} /></>; }

// ── Raccolte e cose proprie ─────────────────────────────────────────────────────────────────────────────────

function Raccolte(): ReactElement {
  const t = useTema(), l = useLibreria('raccolta'), tutte = useTabella('libreria') ?? [], { lingua } = usePreferenze();
  const togli = (v: (typeof l)[number], k: string): void => void metti('libreria', { ...v, modificato: Date.now(), dati: { voci: v.dati.voci.filter((x) => x !== k) } }).catch((e: unknown) => segnalaErrore(e));
  if (!l.length) return <Invito disegno="stella" titolo="Tieni insieme quello che usi insieme" azioni={<button type="button" className="p primo" onClick={() => void nuovaRaccolta()}>Crea una raccolta</button>}>Una raccolta per il mare, una per i compleanni, una per le storie tristi. Poi le ritrovi nell’editor, sotto «I miei».</Invito>;
  return <><p><button type="button" className="p primo" onClick={() => void nuovaRaccolta()}><FolderPlus size={17} />Nuova raccolta</button></p>{l.map((v) => <section key={v.id} className="sezione"><header><h2>{v.nome}</h2><span className="minuto">{tn(v.dati.voci.length, '{1} pezzo', '{1} pezzi')}</span><span className="spinge"><MenuVoce v={v} /></span></header>{v.dati.voci.length ? <div className="pezzi grandi">{v.dati.voci.map((k) => { const c = k.startsWith('mio:') ? null : componente(k), m = k.startsWith('mio:') ? tutte.find((x) => x.id === k.slice(4)) : undefined; if (!c && !m) return null; const nome = c?.nome ?? m!.nome; return <div key={k} className="pezzo"><span className="quadro">{c ? <AnteprimaComponente x={c} t={t} lingua={lingua} lato={170} /> : <AnteprimaVoce v={m!} t={t} />}</span><button type="button" className="cuore" aria-label={`Togli «${nome}» dalla raccolta`} onClick={() => togli(v, k)}><X size={15} /></button><span className="nome-pezzo">{nome}</span></div>; })}</div> : <p className="tenue">È vuota. Apri un pezzo dalla scheda «Pezzi» e scegli «Raccolta».</p>}</section>)}</>;
}

type OrdineTuoi = 'recenti' | 'nome';
function Tuoi(): ReactElement {
  const t = useTema(), tutte = useTabella('libreria'), l = useMemo(() => (tutte ?? []).filter((v) => v.tipo !== 'raccolta'), [tutte]), [q, setQ] = useRicordato('tuoi-cerca', ''), [tipo, setTipo] = useRicordato<VoceLibreria['tipo'] | 'preferite' | ''>('tuoi-tipo', ''), [tag, setTag] = useRicordato('tuoi-tag', ''), [ordine, setOrdine] = useRicordato<OrdineTuoi>('tuoi-ordine', 'recenti', true), insieme = useScelta(), [scelta, set] = useState<{ v: VoceLibreria } | null>(null), [foglio, setFoglio] = useState<readonly PezzoAdesivo[] | null>(null);
  const tipi = (Object.keys(NOMI_VOCI) as VoceLibreria['tipo'][]).filter((x) => l.some((v) => v.tipo === x)), etichette = [...new Set(l.flatMap((v) => v.tag ?? []))].sort(), parole = q.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  if (!tutte) return <Attesa />;
  if (!tipi.length) return <Invito disegno="forbici" titolo="Qui finisce quello che crei tu" azioni={<><button type="button" className="p primo" onClick={() => vai('/libreria/temi')}>Personalizza un tema</button><button type="button" className="p" onClick={() => vai('/libreria/pacchetti')}>Apri un pacchetto</button></>}>Importa le tue immagini come adesivi, ritaglia un soggetto da una foto, salva uno stile o una scena intera come modello.</Invito>;
  const mostra = l.filter((v) => (!tipo || (tipo === 'preferite' ? v.preferita : v.tipo === tipo)) && (!tag || v.tag?.includes(tag)) && parole.every((p) => `${v.nome} ${NOMI_VOCI[v.tipo].join(' ')} ${(v.tag ?? []).join(' ')}`.toLocaleLowerCase().includes(p))).sort((a, b) => (ordine === 'nome' ? a.nome.localeCompare(b.nome, linguaApp()) : b.creato - a.creato)), gruppi = tipi.filter((x) => mostra.some((v) => v.tipo === x));
  const presi = mostra.filter((v) => insieme.ids.has(v.id)), fine = (p: Promise<unknown>): void => void p.then((x) => { if (x !== false) insieme.spegni(); }).catch((e: unknown) => segnalaErrore(e));
  return <CtxScelta value={insieme}>
    <Attrezzi cerca={<Cerca valore={q} cambia={setQ} segnaposto="Cerca tra i tuoi pezzi" />} accesi={(tipo ? 1 : 0) + (tag ? 1 : 0)} azzera={() => { setTipo(''); setTag(''); }} fine={<><Seleziona s={insieme} /><button type="button" className="p" onClick={() => void esportaVoci(tutte, 'La mia Libreria')}><Download size={17} />Salva tutto in un file</button></>}>
      {(tipi.length > 1 || l.some((v) => v.preferita)) && <div className="gettoni"><button type="button" className="gettone" aria-pressed={!tipo} onClick={() => setTipo('')}>Tutto</button>{l.some((v) => v.preferita) && <button type="button" className="gettone" aria-pressed={tipo === 'preferite'} onClick={() => setTipo(tipo === 'preferite' ? '' : 'preferite')}><Heart size={13} />Preferiti</button>}{tipi.map((x) => <button key={x} type="button" className="gettone" aria-pressed={tipo === x} onClick={() => setTipo(tipo === x ? '' : x)}>{NOMI_VOCI[x][0]}</button>)}</div>}
      {etichette.length > 0 && <Tendina etichetta="Etichetta" valore={tag} voci={[{ v: '', nome: 'Ogni etichetta' }, ...etichette.map((x) => ({ v: x, nome: `#${x}` }))]} cambia={setTag} />}<Tendina etichetta="Ordine" valore={ordine} voci={{ recenti: 'Dal più recente', nome: 'Per nome' }} cambia={setOrdine} />
    </Attrezzi>
    <div {...insieme.premi}>{gruppi.map((x) => <section key={x} className="sezione"><header><h2>{NOMI_VOCI[x][0]}</h2>{x === 'adesivo' && !insieme.attiva && <button type="button" className="p piccolo spinge" onClick={() => setFoglio(daVoci(mostra.filter((v) => v.tipo === 'adesivo')))}><Scissors size={15} />Foglio da ritagliare</button>}</header><ul className={`griglia-voci${['modello', 'tema', 'preset'].includes(x) ? ' larghe' : ''}`}>{mostra.filter((v) => v.tipo === x).map((v) => <TesseraVoce key={v.id} v={v} t={t} {...(v.tipo === 'adesivo' || v.tipo === 'componente' || v.tipo === 'preset' ? { apri: () => set({ v }) } : {})} />)}</ul></section>)}</div>
    {!mostra.length && <Invito disegno="lente" titolo="Niente così">Prova con un’altra parola, o togli un filtro.</Invito>}
    <BarraScelta s={insieme} tutti={mostra.map((v) => v.id)}>
      {presi.length > 0 && <MenuRaccolte chiavi={presi.filter((v) => v.tipo !== 'preset').map((v) => `mio:${v.id}`)} piccolo fatto={insieme.spegni} />}
      {presi.some((v) => v.tipo === 'adesivo' || v.tipo === 'componente') && <button type="button" className="p piccolo" onClick={() => setFoglio(daVoci(presi))}><Scissors size={15} />Foglio da ritagliare</button>}
      <button type="button" className="p piccolo" disabled={!presi.length} onClick={() => fine(esportaVoci(presi, presi.length === 1 ? presi[0]!.nome : 'Dalla mia Libreria'))}><Download size={15} />Salva in un file</button>
      <button type="button" className="p piccolo pericolo" disabled={!presi.length} onClick={() => fine(eliminaVoci(presi))}><Trash2 size={15} />Elimina</button>
    </BarraScelta>
    {foglio && <FoglioAdesivi pezzi={foglio} titolo="Adesivi" chiudi={() => setFoglio(null)} />}
    {scelta && <Finestra titolo={scelta.v.nome} chiudi={() => set(null)} piede={<>{scelta.v.tipo !== 'preset' && <MenuRaccolte chiavi={[`mio:${scelta.v.id}`]} />}<UsaIn chiave={`mio:${scelta.v.id}`} /></>}><div className="dettaglio-pezzo"><AnteprimaVoce v={scelta.v} t={t} lato={560} /></div></Finestra>}
  </CtxScelta>;
}
