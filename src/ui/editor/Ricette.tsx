// Le automazioni che si avviano a mano, in cima ad «Atmosfera»: un tocco e lavorano sulla scena aperta. Al massimo quattro; le altre restano nell'assistente.
import { useState, type ReactElement } from 'react';
import { LoaderCircle, Wand } from 'lucide-react';
import { segnalaErrore } from '../avvisi.tsx';
import { avvia, useAutomazioni } from '../assistente/flussi.ts';
import { useEditore, useStato } from './stato.ts';

const QUANTE = 4;
export default function Ricette(): ReactElement | null {
  const ed = useEditore(), mie = (useAutomazioni() ?? []).filter((a) => a.accesa && a.evento === 'mano' && a.azioni.length), [va, setVa] = useState<string | null>(null), pr = useStato((s) => s.progetto.id); if (!mie.length) return null;
  const fai = async (i: number): Promise<void> => { const a = mie[i]!; setVa(a.id); try { await ed.salva(); await avvia(a, { foto: [], progettoId: pr, giocoId: ed.stato.progetto.giocoId ?? null }, a.livello !== 3); } catch (e) { segnalaErrore(e); } finally { setVa(null); } };
  return <section className="ricette" aria-label="Le tue ricette"><div className="riga capo">{mie.slice(0, QUANTE).map((a, i) => <button key={a.id} type="button" className="p piccolo" disabled={!!va} title={a.descrizione || a.nome} onClick={() => void fai(i)}>{va === a.id ? <LoaderCircle size={15} className="gira" /> : <Wand size={15} />}{a.nome}</button>)}{mie.length > QUANTE && <a className="link" href="#/assistente/automazioni">Tutte</a>}</div></section>;
}
