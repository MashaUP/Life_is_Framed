// Pezzi condivisi dalle aree: stampe dei progetti, sostegno, piè di pagina, aggiornamenti.
import { useState, type ReactElement } from 'react';
import { Coffee, Copy, Download, Heart, MoreHorizontal, Pencil, Star, Trash2, X } from 'lucide-react';
import { apriProgetto, duplicaProgetto, eliminaProgetto, notificaProgetti } from '../dati/progetti.ts';
import { metti } from '../dati/db.ts';
import { backupProgetto, nomeFile } from '../dati/backup.ts';
import type { Progetto } from '../nucleo/tipi.ts';
import { NOMI_TIPO } from '../nucleo/valori.ts';
import { cercaAggiornamento, installaAggiornamento, VERSIONE, type Novita } from '../servizi/aggiornamenti.ts';
import { apriLink, nativo } from '../servizi/piattaforma.ts';
import { salvaFile } from '../servizi/salva.ts';
import { avvisa, chiediTesto, conferma, eliminaPerOra, segnalaErrore } from './avvisi.tsx';
import { fa, Finestra, Foto, Menu } from './comuni.tsx';
import { AnteprimaPagina } from './editor/anteprime.tsx';
import { cambiaPreferenze, useIndirizzo, useLink, usePreferenze } from './usa.ts';

// ── Progetti ────────────────────────────────────────────────────────────────────────────────────────────────

export async function rinomina(p: Progetto): Promise<void> { const t = await chiediTesto('Rinomina il progetto', p.titolo, { nome: 'Titolo' }); if (t) { await metti('progetti', { ...p, titolo: t, revisione: p.revisione + 1, modificato: Date.now() }); notificaProgetti(); } }
export async function elimina(p: Progetto): Promise<void> {
  if (!(await conferma({ titolo: `Eliminare «${p.titolo}»?`, testo: 'Spariscono il progetto e le sue versioni precedenti. Le foto originali restano solo se le usi altrove.', si: 'Elimina', pericolo: true }))) return;
  await eliminaPerOra(`«${p.titolo}» eliminato`, () => eliminaProgetto(p.id));
}
export async function esportaProgetto(p: Progetto): Promise<void> { try { const x = await apriProgetto(p.id); if (!x) return; const b = await backupProgetto(x, VERSIONE), r = await salvaFile(b, `${nomeFile(p.titolo)}.lifeframed`); avvisa(`Salvato in ${r.dove}`); } catch (e) { segnalaErrore(e, 'Non sono riuscito a esportare il progetto.'); } }

/** La miniatura salvata o, se non c'è, la prima scena disegnata sul momento. */
export function Miniatura({ p }: { p: Progetto }): ReactElement { const manca = useIndirizzo(p.miniatura) === null; return manca ? <AnteprimaPagina p={p.pagine[0]!} lato={280} alt="" /> : <Foto id={p.miniatura} alt="" />; }

export function StampaProgetto({ p, inclina = 0 }: { p: Progetto; inclina?: number }): ReactElement {
  const prova = (f: () => Promise<unknown>) => (): void => { void f().catch((e: unknown) => segnalaErrore(e)); };
  return (
    <article className="stampa" style={{ rotate: `${inclina}deg` }}>
      <a className="foglio" href={`#/progetto/${p.id}`} aria-label={`Apri «${p.titolo}»`}><Miniatura p={p} />{p.pagine.length > 1 && <span className="quante">{p.pagine.length}</span>}</a>
      <div className="sotto"><div className="testi"><strong className="taglia">{p.titolo}</strong><span className="minuto">{NOMI_TIPO[p.tipo]}, {fa(p.modificato)}</span></div>
        {p.preferito && <Star size={15} fill="var(--tramonto)" color="var(--tramonto)" aria-label="Preferito" />}
        <Menu etichetta={`Azioni su «${p.titolo}»`} voci={[{ nome: 'Rinomina', icona: <Pencil size={16} />, fai: prova(() => rinomina(p)) }, { nome: 'Duplica', icona: <Copy size={16} />, fai: prova(() => duplicaProgetto(p.id)) }, { nome: p.preferito ? 'Togli dai preferiti' : 'Metti nei preferiti', icona: <Heart size={16} />, fai: prova(async () => { await metti('progetti', { ...p, preferito: !p.preferito, revisione: p.revisione + 1 }); notificaProgetti(); }) }, { nome: 'Salva come file', icona: <Download size={16} />, fai: prova(() => esportaProgetto(p)) }, null, { nome: 'Elimina', icona: <Trash2 size={16} />, pericolo: true, fai: prova(() => elimina(p)) }]}><MoreHorizontal size={18} /></Menu></div>
    </article>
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
      <span>Life is Framed {VERSIONE}</span><Aggiornamento />
      {links.kofi.enabled && <a href={links.kofi.url} target="_blank" rel="noopener noreferrer">Ko-fi</a>}
      {links.discord.enabled && <a href={links.discord.url} target="_blank" rel="noopener noreferrer">Discord</a>}
      {links.github.enabled && <a href={links.github.url} target="_blank" rel="noopener noreferrer">GitHub</a>}
      <a href="#/impostazioni/informazioni">Informazioni</a>
      <p>Un progetto di appassionati, non affiliato a Square Enix, Dontnod o Deck Nine. Tutta la grafica è originale.</p>
    </footer>
  );
}

/** «Cerca aggiornamento»: controlla la versione pubblicata, mostra le novità e la installa. */
export function Aggiornamento({ className = 'link' }: { className?: string }): ReactElement {
  const [cerca, setCerca] = useState(false), [n, set] = useState<{ novita: Novita; nuova: boolean } | null>(null), { rete } = usePreferenze();
  const vai = async (): Promise<void> => { setCerca(true); try { set(await cercaAggiornamento()); } catch (e) { segnalaErrore(e); } finally { setCerca(false); } };
  return (
    <>
      <button type="button" className={className} disabled={cerca} onClick={() => { if (!rete) { void conferma({ titolo: 'Controllo la versione su GitHub?', testo: 'Nelle Impostazioni hai scelto di non usare la rete. Per questo controllo l’app legge un piccolo file pubblico: non invia niente di tuo.', si: 'Controlla' }).then((s) => { if (s) void vai(); }); } else void vai(); }}>{cerca ? 'Controllo…' : 'Cerca aggiornamento'}</button>
      {n && <Finestra titolo={n.nuova ? 'C’è una versione nuova' : 'Hai già l’ultima versione'} chiudi={() => set(null)} piede={<><button type="button" className="p vuoto" onClick={() => set(null)}>Chiudi</button>{n.nuova && <button type="button" className="p primo" onClick={() => void installaAggiornamento()}>{nativo ? 'Scarica l’APK' : 'Ricarica e aggiorna'}</button>}</>}>
        <div className="colonna"><p>{n.nuova ? <>Stai usando la {VERSIONE}, è uscita la <strong>{n.novita.versione}</strong>.</> : <>Life is Framed {VERSIONE}.</>}</p>{n.novita.note.length > 0 && <><h3 className="titoletto">Novità della {n.novita.versione}</h3><ul className="note-versione">{n.novita.note.map((x) => <li key={x}>{x}</li>)}</ul></>}{n.nuova && <p className="tenue">{nativo ? 'Si apre la pagina della release: scarica l’APK e aprilo, si installa sopra a questo. Progetti e collezione restano al loro posto.' : 'La pagina si ricarica con la versione nuova. Progetti e collezione restano al loro posto.'}</p>}</div>
      </Finestra>}
    </>
  );
}
