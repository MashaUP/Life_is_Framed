// Striscia delle pagine: scene di una storia, fogli di un album, tavole. Si aggiungono, si spostano, si duplicano; la vista d'insieme mostra tutto il racconto.
import { Fragment, useMemo, useRef, useState, type ReactElement } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bookmark, BookmarkMinus, Copy, Film, LayoutGrid, MoreHorizontal, Plus, Trash2 } from 'lucide-react';
import { rinnova } from '../../dati/progetti.ts';
import { programma } from '../../esporta/sequenza.ts';
import { capitoli, copertina, spostaCapitolo, type Capitolo } from '../../modelli/capitoli.ts';
import { cambiaModo } from '../../modelli/modi.ts';
import { NOMI_PAGINE_ALBUM, PAGINE_ALBUM } from '../../modelli/modelli.ts';
import { fotoPrincipale } from '../../modelli/operazioni.ts';
import { paginaDaFoto, senzaScene } from '../../modelli/pagine.ts';
import type { ElFoto, Pagina, Progetto, Transizione } from '../../nucleo/tipi.ts';
import { creaFoto, creaPagina, sfondoBase } from '../../nucleo/valori.ts';
import { useTrasporto } from '../gesti.ts';
import { vibra } from '../tatto.ts';
import { Area, Campo, Cursore, Finestra, Menu, ScegliFoto, Tendina, Testo } from '../comuni.tsx';
import { AnteprimaPagina } from './anteprime.tsx';
import { useEditore, useStato, type Editore } from './stato.ts';
import { tn } from '../../nucleo/lingue.ts';

export const TRANSIZIONI: Record<Transizione, string> = { dissolvenza: 'Dissolvenza', taglio: 'Taglio netto', nero: 'Passa dal nero', bianco: 'Passa dal bianco', scorri: 'Scorri', riavvolgi: 'Riavvolgimento' };
export const nomePagina = (t: Progetto['tipo']): { una: string; tante: (n: number) => string; nuova: string } => (t === 'storia' || t === 'scena' ? { una: 'Scena', tante: (n) => tn(n, '{1} scena', '{1} scene'), nuova: 'Aggiungi una scena' } : t === 'tavola' ? { una: 'Tavola', tante: (n) => tn(n, '{1} tavola', '{1} tavole'), nuova: 'Aggiungi una tavola' } : { una: 'Pagina', tante: (n) => tn(n, '{1} pagina', '{1} pagine'), nuova: 'Aggiungi una pagina' });

/** Pagina vuota coerente con quelle che ci sono già. */
function vuotaCome(ed: Editore): Pagina {
  const p = ed.pagina, n = ed.stato.progetto.pagine.length + 1, nome = `${nomePagina(ed.stato.progetto.tipo).una} ${n}`;
  if (p.modo === 'diario' || ed.stato.progetto.tipo === 'tavola') return creaPagina({ nome, w: p.w, h: p.h, modo: p.modo, sfondo: { ...p.sfondo } });
  const f = creaFoto({ nome: 'Foto', x: p.w / 2, y: p.h / 2, w: p.w, h: p.h, principale: true, bloccato: true, regolazioni: { ...(fotoPrincipale(p)?.regolazioni ?? creaFoto().regolazioni), fuocoSoggetti: [] } });
  return creaPagina({ nome, w: p.w, h: p.h, modo: p.modo, sfondo: sfondoBase(), elementi: [f] });
}
/** Sul telefono il foglio aperto copre la fila delle scene: si chiude, così quella nuova si vede. */
const mostraFila = (ed: Editore): void => { if (ed.telefono) ed.imposta({ foglio: null }); };
export function inserisci(ed: Editore, nuove: Pagina[], nome: string): void { const i = ed.stato.indice; ed.modificaProgetto(nome, (q) => ({ ...q, ...(q.tipo === 'scena' ? { tipo: 'storia' as const } : {}), pagine: [...q.pagine.slice(0, i + 1), ...nuove, ...q.pagine.slice(i + 1)] }), i + 1); mostraFila(ed); }
export const duplicaPagina = (ed: Editore, i = ed.stato.indice): void => { ed.modificaProgetto('Duplica la pagina', (q) => { const c = rinnova([q.pagine[i]!])[0]!; return { ...q, ...(q.tipo === 'scena' ? { tipo: 'storia' as const } : {}), pagine: [...q.pagine.slice(0, i + 1), { ...c, nome: `${c.nome} (copia)` }, ...q.pagine.slice(i + 1)] }; }, i + 1); mostraFila(ed); };
export function eliminaPagina(ed: Editore, i: number): void { const q = ed.stato.progetto, da = ed.passoOra; if (q.pagine.length < 2) return; ed.modificaProgetto('Elimina la pagina', (x) => senzaScene(x, new Set([x.pagine[i]!.id])), Math.max(0, Math.min(q.pagine.length - 2, ed.stato.indice - (i <= ed.stato.indice && ed.stato.indice > 0 ? 1 : 0)))); vibra('via'); ed.annullabile(`«${q.pagine[i]!.nome}» eliminata`, da); }
export const spostaPagina = (ed: Editore, da: number, a: number): void => { if (a >= 0 && a < ed.stato.progetto.pagine.length && da !== a) ed.modificaProgetto('Sposta la pagina', (q) => { const p = [...q.pagine], [x] = p.splice(da, 1); p.splice(a, 0, x!); return { ...q, pagine: p }; }, a); };

/** Nuove scene da più foto, con l'atmosfera e la modalità della scena corrente. */
export function scenaDaFoto(ed: Editore, f: { id: string; w: number; h: number }, nome: string): Pagina { const p = paginaDaFoto(f, { nome }), r = fotoPrincipale(ed.pagina)?.regolazioni, q = r ? { ...p, elementi: p.elementi.map((e) => (e.tipo === 'foto' ? { ...(e as ElFoto), regolazioni: { ...r, fuocoSoggetti: [] } } : e)) } : p; return ed.pagina.modo === 'gioco' ? q : cambiaModo(q, ed.pagina.modo, ed.tema); }

/** Una scena in più per ogni foto, dopo quella aperta. */
export function scenePerFoto(ed: Editore, v: readonly { id: string; w: number; h: number }[]): void { const pr = ed.stato.progetto, n = nomePagina(pr.tipo); inserisci(ed, v.map((f, i) => scenaDaFoto(ed, f, `${n.una} ${pr.pagine.length + 1 + i}`)), v.length > 1 ? `Aggiungi ${v.length} scene` : n.nuova); }

export function Aggiungi({ children, className = 'p' }: { children: ReactElement | string; className?: string }): ReactElement {
  const ed = useEditore(), pr = useStato((s) => s.progetto), n = nomePagina(pr.tipo), album = pr.tipo === 'album';
  const daFoto = (v: { id: string; w: number; h: number }[]): void => scenePerFoto(ed, v);
  const apri = useRef<HTMLDivElement>(null);
  return <><Menu className={className} etichetta={n.nuova} voci={album ? Object.entries(NOMI_PAGINE_ALBUM).map(([k, nome]) => ({ nome, fai: () => inserisci(ed, [{ ...PAGINE_ALBUM[k]!(ed.tema), nome: `Pagina ${pr.pagine.length}` }], n.nuova) })) : [{ nome: pr.tipo === 'tavola' ? 'Tavola vuota' : 'Vuota, come questa', fai: () => inserisci(ed, [vuotaCome(ed)], n.nuova) }, ...(pr.tipo !== 'tavola' ? [{ nome: 'Da una o più foto…', fai: () => apri.current?.querySelector('button')?.click() }] : []), { nome: 'Copia di questa', fai: () => duplicaPagina(ed) }]}>{children}</Menu><div ref={apri} hidden><ScegliFoto piu dopo={daFoto}>foto</ScegliFoto></div></>;
}

export function Striscia(): ReactElement {
  const ed = useEditore(), pr = useStato((s) => s.progetto), i = useStato((s) => s.indice), n = nomePagina(pr.tipo), [insieme, setInsieme] = useState(false), [porta, setPorta] = useState<{ da: number; a: number } | null>(null), ul = useRef<HTMLOListElement>(null);
  // Con le dita si tiene premuta la scena finché si solleva: prima, lo stesso gesto fa scorrere la fila. Vicino ai bordi la fila scorre da sola. Vale tutta la scheda, anche il punto in cui c'è il pulsante delle azioni
  const presa = useRef<{ da: number; a: number; dito: number; corre: number } | null>(null), conta = (x: number): void => { const q = presa.current; if (!q) return; const c = [...(ul.current?.children ?? [])].map((e) => e.getBoundingClientRect()); let n = c.findIndex((r) => x < r.left + r.width / 2); if (n < 0) n = c.length; if (n > q.da) n--; q.a = Math.min(n, c.length - 1); setPorta({ da: q.da, a: q.a }); }, basta = (): void => { cancelAnimationFrame(presa.current?.corre ?? 0); presa.current = null; setPorta(null); };
  const corri = (): void => { const q = presa.current, e = ul.current; if (!q || !e) return; const r = e.getBoundingClientRect(), v = q.dito < r.left + 44 ? -7 : q.dito > r.right - 44 ? 7 : 0; if (v) { e.scrollLeft += v; conta(q.dito); } q.corre = requestAnimationFrame(corri); };
  useTrasporto(ul, 'li', {
    prendi: (el, x) => { const da = Number(el.dataset['pagina']); if (pr.pagine.length < 2) return false; presa.current = { da, a: da, dito: x, corre: 0 }; presa.current.corre = requestAnimationFrame(corri); return true; },
    porta: (x) => { if (presa.current) presa.current.dito = x; conta(x); }, lascia: () => { const q = presa.current; basta(); if (q && q.a !== q.da) { vibra('aggancio'); spostaPagina(ed, q.da, q.a); } }, annulla: basta,
  });
  return (
    <div className="striscia">
      <ol ref={ul} aria-label={n.tante(pr.pagine.length)}>{pr.pagine.map((p, j) => <li key={p.id} data-pagina={j} className={porta ? (porta.da === j ? 'in-mano' : porta.a === j ? (porta.a > porta.da ? 'dopo' : 'prima') : '') : ''}><button type="button" aria-current={i === j ? 'page' : undefined} aria-label={`${p.nome}, ${j + 1} di ${pr.pagine.length}`} onClick={() => ed.vaiPagina(j)}><AnteprimaPagina p={p} lato={128} alt="" /><span className="taglia">{j + 1}. {p.nome}</span></button>
        {i === j && <Menu etichetta={`Azioni su «${p.nome}»`} className="pi mini menu-pagina" voci={[{ nome: 'Duplica', icona: <Copy size={16} />, fai: () => duplicaPagina(ed, j) }, { nome: 'Sposta prima', icona: <ArrowLeft size={16} />, spento: !j, fai: () => spostaPagina(ed, j, j - 1) }, { nome: 'Sposta dopo', icona: <ArrowRight size={16} />, spento: j === pr.pagine.length - 1, fai: () => spostaPagina(ed, j, j + 1) }, ...(pr.tipo === 'storia' ? [p.capitolo ? { nome: 'Togli il capitolo', icona: <BookmarkMinus size={16} />, fai: () => senzaCapitolo(ed, j) } : { nome: 'Comincia un capitolo qui', icona: <Bookmark size={16} />, fai: () => cominciaCapitolo(ed, j) }] : []), null, { nome: 'Elimina', icona: <Trash2 size={16} />, pericolo: true, spento: pr.pagine.length < 2, fai: () => eliminaPagina(ed, j) }]}><MoreHorizontal size={16} /></Menu>}</li>)}</ol>
      <Aggiungi className="pi"><Plus size={20} /></Aggiungi>
      {pr.pagine.length > 1 && <button type="button" className="pi" data-guida="insieme" aria-label="Vista d’insieme" title="Vista d’insieme" onClick={() => setInsieme(true)}><LayoutGrid size={19} /></button>}
      {pr.tipo !== 'album' && <button type="button" className="p piccolo monta" data-guida="montaggio" aria-label="Montaggio" title="Tempi, camera, comparse e suoni" onClick={() => document.dispatchEvent(new Event('lif:montaggio'))}><Film size={17} /><span>Montaggio</span></button>}
      {insieme && <Insieme chiudi={() => setInsieme(false)} />}
    </div>
  );
}

const cominciaCapitolo = (ed: Editore, i: number): void => ed.modificaProgetto('Capitolo', (q) => ({ ...q, pagine: q.pagine.map((p, j) => (j === i ? { ...p, capitolo: { titolo: `Capitolo ${1 + q.pagine.slice(0, i).filter((x) => x.capitolo).length}`, descrizione: '' } } : p)) }));
const senzaCapitolo = (ed: Editore, i: number): void => ed.modificaProgetto('Togli il capitolo', (q) => ({ ...q, pagine: q.pagine.map((p, j) => { if (j !== i) return p; const { capitolo: _via, ...resto } = p; return resto; }) }));

/** Il titolo di un capitolo sopra le sue scene: si scrive qui, si sposta tutto insieme, si crea la scena che lo apre. */
function TestaCapitolo({ c, i, numero, tutti }: { c: Capitolo; i: number; numero: number; tutti: readonly Capitolo[] }): ReactElement {
  const ed = useEditore(), scrivi = (x: Partial<NonNullable<Pagina['capitolo']>>, g: string): void => ed.modificaProgetto('Capitolo', (q) => ({ ...q, pagine: q.pagine.map((p, j) => (j === c.da ? { ...p, capitolo: { ...p.capitolo!, ...x } } : p)) }), ed.stato.indice, `${g}-${c.id}`);
  const apre = ed.stato.progetto.pagine[c.da]!.elementi.some((e) => e.tipo === 'capitolo');
  return (
    <li className="testa-capitolo">
      <div className="riga"><Bookmark size={19} aria-hidden="true" /><Testo value={c.titolo} maxLength={120} aria-label="Titolo del capitolo" onChange={(e) => scrivi({ titolo: e.target.value }, 'cap-t')} /><button type="button" className="pi mini" aria-label="Sposta prima tutto il capitolo" title="Sposta prima tutto il capitolo" disabled={!tutti[i - 1]?.id} onClick={() => ed.modificaProgetto('Sposta il capitolo', (q) => ({ ...q, pagine: spostaCapitolo(q.pagine, i, -1) }), 0)}><ArrowUp size={16} /></button><button type="button" className="pi mini" aria-label="Sposta dopo tutto il capitolo" title="Sposta dopo tutto il capitolo" disabled={!tutti[i + 1]?.id} onClick={() => ed.modificaProgetto('Sposta il capitolo', (q) => ({ ...q, pagine: spostaCapitolo(q.pagine, i, 1) }), 0)}><ArrowDown size={16} /></button><button type="button" className="pi mini" aria-label="Togli il capitolo, le scene restano" title="Togli il capitolo, le scene restano" onClick={() => senzaCapitolo(ed, c.da)}><BookmarkMinus size={16} /></button></div>
      <Area value={c.descrizione} maxLength={800} placeholder="Che cosa succede in questo capitolo" aria-label="Descrizione del capitolo" onChange={(e) => scrivi({ descrizione: e.target.value }, 'cap-d')} />
      <div className="riga capo"><span className="minuto">{tn(c.a - c.da, '{1} scena', '{1} scene')}{c.personaggi.length > 0 && `, con ${c.personaggi.slice(0, 6).join(', ')}`}</span>{!apre && <button type="button" className="p piccolo" onClick={() => ed.modificaProgetto('Scena del titolo', (q) => { const x = copertina(q.pagine[c.da]!, numero, ed.tema); return { ...q, pagine: [...q.pagine.slice(0, c.da), x.titolo, x.resto, ...q.pagine.slice(c.da + 1)] }; }, c.da)}>Crea la scena del titolo</button>}</div>
    </li>
  );
}

/** Tutte le scene in fila, con note, durata e passaggi: lo storyboard di lavoro. */
function Insieme({ chiudi }: { chiudi: () => void }): ReactElement {
  const ed = useEditore(), pr = useStato((s) => s.progetto), cap = useMemo(() => capitoli(pr.pagine), [pr.pagine]), n = nomePagina(pr.tipo), t = Math.round(programma(pr.pagine).durata), una = (j: number, x: Partial<Pagina>, nome: string, g: string): void => ed.modificaProgetto(nome, (q) => ({ ...q, pagine: q.pagine.map((p, i) => (i === j ? { ...p, ...x } : p)) }), ed.stato.indice, `${g}-${j}`);
  return (
    <Finestra titolo={`${n.tante(pr.pagine.length)}, circa ${t < 60 ? `${t} secondi` : `${Math.floor(t / 60)} min ${t % 60} s`}`} ampia chiudi={chiudi} piede={<><Aggiungi>{n.nuova}</Aggiungi><button type="button" className="p primo" onClick={chiudi}>Fatto</button></>}>
      <ol className="insieme">{pr.pagine.map((p, j) => { const i = cap.findIndex((c) => c.da === j && c.id); return (<Fragment key={p.id}>
        {i >= 0 && <TestaCapitolo c={cap[i]!} i={i} numero={cap.slice(0, i + 1).filter((c) => c.id).length} tutti={cap} />}
        <li>
          <button type="button" className="quadro" aria-label={`Apri «${p.nome}»`} onClick={() => { ed.vaiPagina(j); chiudi(); }}><AnteprimaPagina p={p} lato={300} alt="" /></button>
          <div className="colonna"><div className="riga"><strong>{j + 1}</strong><Testo value={p.nome} aria-label="Nome" maxLength={80} onChange={(e) => una(j, { nome: e.target.value }, 'Nome della pagina', 'nome')} /><button type="button" className="pi mini" aria-label="Sposta prima" disabled={!j} onClick={() => spostaPagina(ed, j, j - 1)}><ArrowLeft size={16} /></button><button type="button" className="pi mini" aria-label="Sposta dopo" disabled={j === pr.pagine.length - 1} onClick={() => spostaPagina(ed, j, j + 1)}><ArrowRight size={16} /></button><button type="button" className="pi mini" aria-label="Duplica" onClick={() => duplicaPagina(ed, j)}><Copy size={16} /></button><button type="button" className="pi mini" aria-label="Elimina" disabled={pr.pagine.length < 2} onClick={() => eliminaPagina(ed, j)}><Trash2 size={16} /></button>{pr.tipo === 'storia' && !p.capitolo && <button type="button" className="pi mini" aria-label="Comincia un capitolo qui" title="Comincia un capitolo qui" onClick={() => cominciaCapitolo(ed, j)}><Bookmark size={16} /></button>}</div>
            <Area value={p.note} placeholder="Note: cosa succede, cosa si sente…" aria-label="Note" onChange={(e) => una(j, { note: e.target.value }, 'Note', 'note')} />
            <div className="due"><Cursore nome="Durata" valore={p.durata} min={1} max={20} passo={0.5} unita=" s" cambia={(durata) => una(j, { durata }, 'Durata', 'durata')} />{j < pr.pagine.length - 1 && <Campo nome="Poi"><Tendina valore={p.transizione} voci={TRANSIZIONI} cambia={(transizione) => una(j, { transizione }, 'Transizione', 'tr')} /></Campo>}</div></div>
        </li></Fragment>); })}</ol>
    </Finestra>
  );
}
