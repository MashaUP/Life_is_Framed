// Le cartelle dei progetti. Una cartella è solo un nome scritto nei progetti che ci stanno dentro: nasce mettendoci il primo e sparisce togliendo l'ultimo. Viaggia con il backup e con la cartella condivisa.
import { useState, type ReactElement } from 'react';
import { ChevronLeft, FolderOpen, FolderPlus, MoreHorizontal, Pencil, Folder } from 'lucide-react';
import { tn, t } from '../nucleo/lingue.ts';
import type { Progetto } from '../nucleo/tipi.ts';
import { avvisa, chiediTesto, segnalaErrore } from './avvisi.tsx';
import { Finestra, Menu } from './comuni.tsx';
import { inCartella, Miniatura, ritocca } from './pezzi.tsx';
import { cambiaPreferenze, preferenze, usePreferenze } from './usa.ts';
import { linguaApp } from '../nucleo/lingue.ts';

export interface Cartella { nome: string; l: Progetto[] }
export function cartelleDi(tutti: readonly Progetto[]): Cartella[] { const m = new Map<string, Progetto[]>(); for (const p of tutti) if (p.cartella && !p.archiviato) m.set(p.cartella, [...(m.get(p.cartella) ?? []), p]); return [...m].map(([nome, l]) => ({ nome, l: l.sort((a, b) => b.modificato - a.modificato) })).sort((a, b) => a.nome.localeCompare(b.nome, linguaApp())); }

export function FilaCartelle({ cartelle, apri }: { cartelle: readonly Cartella[]; apri: (nome: string) => void }): ReactElement {
  const { copertineCartelle } = usePreferenze();
  return <ul className="cartelle">{cartelle.map((c) => { const p = c.l.find((x) => x.id === copertineCartelle[c.nome]) ?? c.l[0]!; return <li key={c.nome}><button type="button" aria-label={t('Apri la cartella «{1}»', c.nome)} onClick={() => apri(c.nome)}><span className="copertina-cartella"><Miniatura p={p} /></span><strong className="taglia">{c.nome}</strong><span className="minuto">{tn(c.l.length, '{1} progetto', '{1} progetti')}</span></button></li>; })}</ul>;
}

/** Dentro una cartella: il nome, come tornare, e che cosa farne. */
export function TestaCartella({ c, esci, rinominata }: { c: Cartella; esci: () => void; rinominata: (nome: string) => void }): ReactElement {
  const rinomina = async (): Promise<void> => { const n = (await chiediTesto('Rinomina la cartella', c.nome, { nome: 'Nome' }))?.trim().slice(0, 60); if (!n || n === c.nome) return; try { await ritocca(c.l, { cartella: n }); const { [c.nome]: sua, ...altre } = preferenze().copertineCartelle; cambiaPreferenze({ copertineCartelle: sua ? { ...altre, [n]: sua } : altre }); rinominata(n); } catch (e) { segnalaErrore(e); } };
  const sciogli = async (): Promise<void> => { try { await ritocca(c.l, { cartella: '' }); esci(); avvisa(t('«{1}» non c’è più. I progetti sono tutti al loro posto.', c.nome), { azione: { nome: t('Annulla¦passo'), fai: () => void ritocca(c.l.map((p) => ({ ...p, revisione: p.revisione + 1 })), { cartella: c.nome }).catch((e: unknown) => segnalaErrore(e)) } }); } catch (e) { segnalaErrore(e); } };
  return <div className="testa-cartella"><button type="button" className="p vuoto" onClick={esci}><ChevronLeft size={18} />Tutti i progetti</button><h2 className="taglia"><FolderOpen size={20} />{c.nome}</h2><Menu etichetta={t('Azioni sulla cartella «{1}»', c.nome)} voci={[{ nome: 'Rinomina', icona: <Pencil size={16} />, fai: () => void rinomina() }, { nome: 'Sciogli la cartella', icona: <Folder size={16} />, fai: () => void sciogli() }]}><MoreHorizontal size={19} /></Menu></div>;
}

export function ScegliCartella({ l, cartelle, chiudi, dopo }: { l: readonly Progetto[]; cartelle: readonly Cartella[]; chiudi: () => void; dopo?: () => void }): ReactElement {
  const [va, setVa] = useState(false), metti = async (nome: string): Promise<void> => { setVa(true); try { await inCartella(l, nome); chiudi(); dopo?.(); } catch (e) { segnalaErrore(e); setVa(false); } }, nuova = async (): Promise<void> => { const n = (await chiediTesto('Una cartella nuova', '', { nome: 'Nome', testo: 'Per esempio «Estate», «Regali», «Da finire».' }))?.trim().slice(0, 60); if (n) await metti(n); };
  return (
    <Finestra titolo={l.length === 1 ? 'In quale cartella?' : `In quale cartella metto ${l.length} progetti?`} nome="cartella" chiudi={chiudi} stretta>
      <ul className="lista-semplice scegli-cartella">
        <li><button type="button" className="p" disabled={va} onClick={() => void nuova()}><FolderPlus size={18} />Una cartella nuova…</button></li>
        {cartelle.map((c) => <li key={c.nome}><button type="button" className="p" disabled={va || l.every((p) => p.cartella === c.nome)} onClick={() => void metti(c.nome)}><Folder size={18} /><span className="taglia">{c.nome}</span><span className="minuto spinge">{c.l.length}</span></button></li>)}
        {l.some((p) => p.cartella) && <li><button type="button" className="p vuoto" disabled={va} onClick={() => void metti('')}>Fuori dalle cartelle</button></li>}
      </ul>
    </Finestra>
  );
}
