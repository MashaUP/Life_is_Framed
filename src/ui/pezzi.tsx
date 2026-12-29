// Pezzi condivisi dalle aree: stampe dei progetti, sostegno, piè di pagina, aggiornamenti.
import { segnala } from './assistente/eventi.ts';
import { useState, type ReactElement } from 'react';
import { Archive, ArchiveRestore, Check, CircleCheck, Coffee, Copy, Download, Folder, Heart, Image as Copertina, MoreHorizontal, Pencil, RotateCcw, Star, Trash2, X } from 'lucide-react';
import { apriProgetto, duplicaProgetto, eliminaInsieme, notificaProgetti } from '../dati/progetti.ts';
import { metti } from '../dati/db.ts';
import { backupProgetto, nomeFile } from '../dati/backup.ts';
import type { Progetto } from '../nucleo/tipi.ts';
import { NOMI_TIPO } from '../nucleo/valori.ts';
import { cercaAggiornamento, confronta, installaAggiornamento, VERSIONE, type Novita } from '../servizi/aggiornamenti.ts';
import { apriLink, nativo } from '../servizi/piattaforma.ts';
import { salvaFile } from '../servizi/salva.ts';
import { avvisa, chiediTesto, conferma, eliminaPerOra, segnalaErrore } from './avvisi.tsx';
import { fa, Finestra, Foto, Menu, type VoceMenu } from './comuni.tsx';
import { AnteprimaPagina } from './editor/anteprime.tsx';
import type { Scelta } from './scelta.tsx';
import { LinguaInFondo } from './lingua.tsx';
import { RigaScorre } from './RigaScorre.tsx';
import { cambiaPreferenze, preferenze, useIndirizzo, useLink, usePreferenze } from './usa.ts';
import { t, tn } from '../nucleo/lingue.ts';

// ── Progetti ────────────────────────────────────────────────────────────────────────────────────────────────

export async function rinomina(p: Progetto): Promise<void> { const t = await chiediTesto('Rinomina il progetto', p.titolo, { nome: 'Titolo' }); if (t) { await metti('progetti', { ...p, titolo: t, revisione: p.revisione + 1, modificato: Date.now() }); notificaProgetti(); } }
/** Elimina uno o più progetti. Non lo chiede: l'avviso offre «Annulla», e per trenta giorni restano tra gli eliminati di recente. «prima» si fa appena prima di eliminare. */
export async function elimina(l: readonly Pick<Progetto, 'id' | 'titolo'>[], prima?: () => Promise<void>): Promise<boolean> {
  if (!l.length) return false;
  await prima?.(); return eliminaPerOra(l.length === 1 ? `«${l[0]!.titolo}» eliminato` : `${l.length} progetti eliminati`, () => eliminaInsieme(l.map((p) => ({ t: 'progetti' as const, id: p.id }))), 'progetto', l.length);
}
/** Cambia qualche dato di uno o più progetti senza aprirli. */
export async function ritocca(l: readonly Progetto[], x: Partial<Progetto>): Promise<void> { for (const p of l) await metti('progetti', { ...p, ...x, revisione: p.revisione + 1 }); notificaProgetti(); }
export async function archivia(l: readonly Progetto[], si: boolean): Promise<void> { await ritocca(l, { archiviato: si }); avvisa(`${l.length === 1 ? `«${l[0]!.titolo}»` : `${l.length} progetti`} ${si ? 'in archivio' : 'di nuovo tra i progetti'}`, { azione: { nome: t('Annulla¦passo'), fai: () => void ritocca(l.map((p) => ({ ...p, revisione: p.revisione + 1 })), { archiviato: !si }).catch((e: unknown) => segnalaErrore(e)) } }); }
export async function esportaProgetto(p: Progetto): Promise<void> { try { const x = await apriProgetto(p.id); if (!x) return; const b = await backupProgetto(x, VERSIONE), r = await salvaFile(b, `${nomeFile(p.titolo)}.lifeframed`); avvisa(`Salvato in ${r.dove}`); } catch (e) { segnalaErrore(e, 'Non sono riuscito a esportare il progetto.'); } }

/** Mette dei progetti in una cartella; vuoto li toglie. Si annulla. */
export async function inCartella(l: readonly Progetto[], nome: string): Promise<void> {
  const prima = l.map((p) => ({ p, c: p.cartella ?? '' })); await ritocca(l, { cartella: nome });
  avvisa(nome ? (l.length === 1 ? t('«{1}» è in «{2}»', l[0]!.titolo, nome) : t('{1} progetti sono in «{2}»', l.length, nome)) : t('Fuori dalle cartelle'), { azione: { nome: t('Annulla¦passo'), fai: () => void (async () => { for (const x of prima) await ritocca([{ ...x.p, revisione: x.p.revisione + 1 }], { cartella: x.c }); })().catch((e: unknown) => segnalaErrore(e)) } });
}
/** Un solo elenco di azioni per la scheda grande e per la riga. */
function vociProgetto(p: Progetto, sposta?: (p: Progetto) => void): (VoceMenu | null)[] {
  const prova = (f: () => Promise<unknown>) => (): void => { void f().catch((e: unknown) => segnalaErrore(e)); };
  return [{ nome: 'Rinomina', icona: <Pencil size={16} />, fai: prova(() => rinomina(p)) }, { nome: 'Duplica', icona: <Copy size={16} />, fai: prova(() => duplicaProgetto(p.id)) }, { nome: p.preferito ? 'Togli dai preferiti' : 'Metti nei preferiti', icona: <Heart size={16} />, fai: prova(async () => { await metti('progetti', { ...p, preferito: !p.preferito, revisione: p.revisione + 1 }); notificaProgetti(); }) }, { nome: p.stato === 'finito' ? 'Riaprilo: non è finito' : 'Segna come finito', icona: p.stato === 'finito' ? <RotateCcw size={16} /> : <CircleCheck size={16} />, fai: prova(async () => { await ritocca([p], { stato: p.stato === 'finito' ? '' : 'finito' }); if (p.stato !== 'finito') segnala('finito', { progettoId: p.id }); }) },
    ...(sposta ? [{ nome: 'Mettilo in una cartella…', icona: <Folder size={16} />, fai: () => sposta(p) }] : []), ...(p.cartella ? [{ nome: 'Usalo come copertina della cartella', icona: <Copertina size={16} />, fai: () => { cambiaPreferenze({ copertineCartelle: { ...preferenze().copertineCartelle, [p.cartella!]: p.id } }); avvisa('Copertina cambiata'); } }] : []),
    { nome: 'Salva come file', icona: <Download size={16} />, fai: prova(() => esportaProgetto(p)) }, null, { nome: p.archiviato ? 'Togli dall’archivio' : 'Metti in archivio', icona: p.archiviato ? <ArchiveRestore size={16} /> : <Archive size={16} />, fai: prova(() => archivia([p], !p.archiviato)) }, { nome: 'Elimina', icona: <Trash2 size={16} />, pericolo: true, fai: prova(() => elimina([p])) }];
}

/** La miniatura salvata o, se non c'è, la prima scena disegnata sul momento. */
export function Miniatura({ p }: { p: Progetto }): ReactElement { const manca = useIndirizzo(p.miniatura) === null; return manca ? <AnteprimaPagina p={p.pagine[0]!} lato={280} alt="" /> : <Foto id={p.miniatura} alt="" />; }

export function StampaProgetto({ p, inclina = 0, scelta, sposta }: { p: Progetto; inclina?: number; scelta?: Scelta; /** Apre la scelta della cartella. */ sposta?: (p: Progetto) => void }): ReactElement {
  const prova = (f: () => Promise<unknown>) => (): void => { void f().catch((e: unknown) => segnalaErrore(e)); }, preso = !!scelta?.attiva && scelta.ids.has(p.id), foglio = <><Miniatura p={p} />{p.pagine.length > 1 && <span className="quante">{p.pagine.length}</span>}</>;
  return (
    <article className={`stampa${preso ? ' presa' : ''}`} data-scelta={scelta ? p.id : undefined} style={{ rotate: `${inclina}deg` }}>
      {scelta?.attiva ? <button type="button" className="foglio" aria-pressed={preso} aria-label={`Scegli «${p.titolo}»`} onClick={() => scelta.tocca(p.id)}>{foglio}<span className="spunta">{preso && <Check size={16} />}</span></button> : <a className="foglio" href={`#/progetto/${p.id}`} aria-label={`Apri «${p.titolo}»`}>{foglio}</a>}
      <div className="sotto"><div className="testi"><strong className="taglia">{p.titolo}</strong><span className="minuto">{NOMI_TIPO[p.tipo]}, {fa(p.modificato)}</span></div>
        {p.stato === 'finito' && <CircleCheck size={15} color="var(--menta)" aria-label="Finito" />}
        {p.preferito && <Star size={15} fill="var(--tramonto)" color="var(--tramonto)" aria-label="Preferito" />}
        {!scelta?.attiva && <button type="button" className="pi mini via" aria-label={`Elimina «${p.titolo}»`} title="Elimina" onClick={prova(() => elimina([p]))}><Trash2 size={17} /></button>}
        {!scelta?.attiva && <Menu etichetta={`Azioni su «${p.titolo}»`} voci={vociProgetto(p, sposta)}><MoreHorizontal size={18} /></Menu>}</div>
    </article>
  );
}

/** Lo stesso progetto in una riga: ne stanno molti di più in uno schermo. Scorrendo di lato si scoprono «Elimina» e «Archivia». */
export function RigaProgetto({ p, scelta, sposta }: { p: Progetto; scelta: Scelta; sposta?: (p: Progetto) => void }): ReactElement {
  const preso = scelta.attiva && scelta.ids.has(p.id), prova = (f: () => Promise<unknown>) => (): void => { void f().catch((e: unknown) => segnalaErrore(e)); }, dentro = <><span className="mini-riga"><Miniatura p={p} /></span><span className="testi"><strong className="taglia">{p.titolo}</strong><span className="minuto taglia">{[NOMI_TIPO[p.tipo], p.pagine.length > 1 ? tn(p.pagine.length, '{1} pagina', '{1} pagine') : '', fa(p.modificato)].filter(Boolean).join(' · ')}</span></span>{p.stato === 'finito' && <CircleCheck size={15} color="var(--menta)" aria-label="Finito" />}{p.preferito && <Star size={15} fill="var(--tramonto)" color="var(--tramonto)" aria-label="Preferito" />}</>;
  return (
    <li className={preso ? 'presa' : undefined} data-scelta={p.id}><RigaScorre sinistra={scelta.attiva ? [] : [{ nome: 'Elimina', icona: <Trash2 size={19} />, pericolo: true, fai: prova(() => elimina([p])) }]} destra={scelta.attiva ? [] : [{ nome: p.archiviato ? 'Riprendi' : 'Archivia', icona: p.archiviato ? <ArchiveRestore size={19} /> : <Archive size={19} />, fai: prova(() => archivia([p], !p.archiviato)) }]}><div className="riga-progetto">
      {scelta.attiva ? <button type="button" className="apre" aria-pressed={preso} aria-label={`Scegli «${p.titolo}»`} onClick={() => scelta.tocca(p.id)}><span className="spunta">{preso && <Check size={15} />}</span>{dentro}</button> : <a className="apre" href={`#/progetto/${p.id}`} aria-label={`Apri «${p.titolo}»`}>{dentro}</a>}
      {!scelta.attiva && <Menu etichetta={`Azioni su «${p.titolo}»`} voci={vociProgetto(p, sposta)}><MoreHorizontal size={18} /></Menu>}
    </div></RigaScorre></li>
  );
}

// ── Sostegno e piè di pagina ────────────────────────────────────────────────────────────────────────────────

export function Sostegno({ nascondibile }: { nascondibile?: boolean }): ReactElement | null {
  const { links } = useLink(), { mostraSostegno } = usePreferenze();
  if (!links.kofi.enabled || (nascondibile && !mostraSostegno)) return null;
  return (
    <aside className="sostegno" aria-label="Sostieni Life is Framed">
      <div><h3>Sostieni Life is Framed</h3><p>Ti piace il progetto? Con una piccola donazione su <span className="intero">Ko-fi</span> aiuti a migliorarlo e ad aggiungere cose nuove. Usarlo resta gratuito, sempre.</p></div>
      <button type="button" className="p caldo" onClick={() => apriLink(links.kofi.url)}><Coffee size={18} />Sostieni su Ko-fi</button>
      {nascondibile && <button type="button" className="pi mini chiudi" aria-label="Nascondi questo riquadro" title="Nascondi (lo ritrovi nelle Impostazioni)" onClick={() => cambiaPreferenze({ mostraSostegno: false })}><X size={16} /></button>}
    </aside>
  );
}

export function Piede(): ReactElement {
  const { links } = useLink();
  return (
    <footer className="piede">
      <span>Life is Framed {VERSIONE}</span><LinguaInFondo />{!nativo && <Aggiornamento />}
      {links.kofi.enabled && <a href={links.kofi.url} target="_blank" rel="noopener noreferrer">Ko-fi</a>}
      {links.discord.enabled && <a href={links.discord.url} target="_blank" rel="noopener noreferrer">Discord</a>}
      {links.github.enabled && <a href={links.github.url} target="_blank" rel="noopener noreferrer">GitHub</a>}
      {nativo ? <a href="#/impostazioni/aggiornamenti">Aggiornamenti</a> : <a href="#/scarica">App per Android</a>}
      <a href="#/impostazioni/informazioni">Informazioni</a>
      <p>Un progetto di appassionati, non affiliato a Square Enix, Dontnod o Deck Nine. Tutta la grafica è originale.</p>
    </footer>
  );
}

/** Nell'app Android: è uscita una versione che qui non c'è ancora. Se ne accorge il controllo di ogni giorno. */
export const useVersioneNuova = (): boolean => { const { aggiornamenti: a } = usePreferenze(); return nativo && !!a.trovata && confronta(VERSIONE, a.trovata) < 0; };
/** Un pallino accanto alle Impostazioni: niente di più, e solo finché non la si installa. */
export const PallinoVersione = (): ReactElement | null => (useVersioneNuova() ? <i className="pallino" role="status" aria-label="C’è una versione nuova" /> : null);

/** «Cerca aggiornamento», sul sito: controlla la versione pubblicata, mostra le novità e la installa. */
export function Aggiornamento({ className = 'link' }: { className?: string }): ReactElement {
  const [cerca, setCerca] = useState(false), [n, set] = useState<{ novita: Novita; nuova: boolean } | null>(null), { rete } = usePreferenze();
  const vai = async (): Promise<void> => { setCerca(true); try { set(await cercaAggiornamento()); } catch (e) { segnalaErrore(e); } finally { setCerca(false); } };
  return (
    <>
      <button type="button" className={className} disabled={cerca} onClick={() => { if (!rete) { void conferma({ titolo: 'Controllo la versione su GitHub?', testo: 'Nelle Impostazioni hai scelto di non usare la rete. Per questo controllo l’app legge un piccolo file pubblico: non invia niente di tuo.', si: 'Controlla' }).then((s) => { if (s) void vai(); }); } else void vai(); }}>{cerca ? 'Controllo…' : 'Cerca aggiornamento'}</button>
      {n && <Finestra titolo={n.nuova ? 'C’è una versione nuova' : 'Hai già l’ultima versione'} chiudi={() => set(null)} piede={<><button type="button" className="p vuoto" onClick={() => set(null)}>Chiudi</button>{n.nuova && <button type="button" className="p primo" onClick={() => void installaAggiornamento()}>Ricarica e aggiorna</button>}</>}>
        <div className="colonna"><p>{n.nuova ? <>Stai usando la {VERSIONE}, è uscita la <strong>{n.novita.versione}</strong>.</> : <>Life is Framed {VERSIONE}.</>}</p>{n.novita.note.length > 0 && <><h3 className="titoletto">Novità della {n.novita.versione}</h3><ul className="note-versione">{n.novita.note.map((x) => <li key={x}>{x}</li>)}</ul></>}{n.nuova && <p className="tenue">La pagina si ricarica con la versione nuova. Progetti e collezione restano al loro posto.</p>}</div>
      </Finestra>}
    </>
  );
}
