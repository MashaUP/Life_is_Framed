// «Provo un'altra strada»: due versioni della stessa scena restano aperte, si passa dall'una all'altra e poi si sceglie, come nel gioco. Quella lasciata indietro resta tra le versioni precedenti.
import { useEffect, useRef, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeftRight, GitFork, Split } from 'lucide-react';
import { avvisa, segnalaErrore } from '../avvisi.tsx';
import { useModale } from '../usa.ts';
import { AnteprimaPagina } from './anteprime.tsx';
import { useEditore, useStato } from './stato.ts';

export function PillolaBivio({ scegli }: { scegli: () => void }): ReactElement | null {
  const ed = useEditore(), b = useStato((s) => s.bivio); if (!b) return null;
  return <div className="sopra-palco pillola bivio"><Split size={16} /><span>{b.nomi[b.qui]}</span><button type="button" className="p piccolo" onClick={() => ed.cambiaStrada()}><ArrowLeftRight size={15} />Vedi l’altra</button><button type="button" className="p piccolo primo" onClick={scegli}>Scegli</button></div>;
}

export function SceltaBivio({ chiudi }: { chiudi: () => void }): ReactElement | null {
  const ed = useEditore(), b = useStato((s) => s.bivio), pr = useStato((s) => s.progetto), indice = useStato((s) => s.indice), r = useRef<HTMLDialogElement>(null); useModale(r); useEffect(() => { if (!b) chiudi(); }, [b, chiudi]); if (!b) return null;
  const qui = pr.pagine[indice]!, la = b.altra.progetto.pagine[Math.min(b.altra.indice, b.altra.progetto.pagine.length - 1)]!, scene = b.qui ? [la, qui] : [qui, la], prendi = (i: 0 | 1): void => { void ed.scegliStrada(i).then(() => { chiudi(); avvisa('L’altra strada è tra le versioni precedenti.'); }).catch((e: unknown) => segnalaErrore(e)); };
  return createPortal(
    <dialog ref={r} className="scelta-bivio" aria-label="Quale strada tieni?" onCancel={(e) => { e.preventDefault(); chiudi(); }}>
      <h2 className="mano"><GitFork size={24} />Quale strada tieni?</h2>
      <div className="due-strade">{scene.map((p, i) => <button key={i} type="button" onClick={() => prendi(i as 0 | 1)}><AnteprimaPagina p={p} lato={420} alt="" /><span className="mano">{b.nomi[i]}</span></button>)}</div>
      <button type="button" className="p vuoto" onClick={chiudi}>Non adesso</button>
    </dialog>, document.body);
}
