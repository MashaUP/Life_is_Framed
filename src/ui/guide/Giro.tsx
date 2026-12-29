// Chi accompagna: un anello intorno al comando giusto e una nuvoletta con due righe. L'app resta tutta utilizzabile, la lezione guarda soltanto.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { Check, X } from 'lucide-react';
import { eliminaInsieme } from '../../dati/progetti.ts';
import { limita } from '../../nucleo/geometria.ts';
import { t } from '../../nucleo/lingue.ts';
import { lasciaEditore } from '../aperto.ts';
import { avvisa, segnalaErrore } from '../avvisi.tsx';
import { leggi, vai } from '../percorso.ts';
import { GUIDE, guida } from './elenco.ts';
import { corsoOra, fermaCorso, iniziaCorso, passoA, segnaFatta, useCorso } from './stato.ts';
import './guide.css';

export async function avviaGuida(k: string): Promise<void> {
  const g = guida(k); if (!g) return; fermaCorso(); if (g.prova) await g.prova();
  const id = /^\/progetto\/([^/?]+)/.exec(leggi())?.[1] ?? null; iniziaCorso(k, g.prova ? id : null); const dove = g.passi[0]!.vai; if (dove && leggi() !== dove) vai(dove);
}
const visibile = (sel: string): HTMLElement | null => { for (const e of document.querySelectorAll<HTMLElement>(sel)) { const r = e.getBoundingClientRect(); if (r.width > 4 && r.height > 4 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth && getComputedStyle(e).visibility !== 'hidden') return e; } return null; };

export default function Giro(): ReactElement | null {
  const c = useCorso(), g = c ? guida(c.chiave) : undefined, p = g?.passi[c!.passo], fine = !!g && !p, [posto, setPosto] = useState<{ r: { x: number; y: number; w: number; h: number } | null; in_: Element }>({ r: null, in_: document.body }), nuvola = useRef<HTMLDivElement>(null), portato = useRef('');
  useEffect(() => {
    if (!c || !g) return; const segno = `${c.chiave}${c.passo}`; let scorri = true;
    if (p?.vai && portato.current !== segno) { portato.current = segno; if (leggi() !== p.vai) vai(p.vai); }
    // Si guarda ogni tanto dov'è il comando e se il passo è fatto: la pagina intorno può cambiare in qualunque modo
    const guarda = (): void => {
      const ora = corsoOra(); if (!ora || ora.chiave !== c.chiave || ora.passo !== c.passo) return; if (p?.quando?.()) { passoA(c.passo + 1); return; }
      const e = p?.dove ? visibile(p.dove) ?? (scorri ? document.querySelector<HTMLElement>(p.dove) : null) : null; if (e && scorri) { scorri = false; const q = e.getBoundingClientRect(); if (q.top < 60 || q.bottom > innerHeight - 40) e.scrollIntoView({ block: 'center', behavior: 'auto' }); }
      const q = e?.getBoundingClientRect(), in_ = document.querySelector('dialog[open]:last-of-type') ?? document.body, r = q && q.width ? { x: Math.round(q.x), y: Math.round(q.y), w: Math.round(q.width), h: Math.round(q.height) } : null;
      setPosto((v) => (v.in_ === in_ && JSON.stringify(v.r) === JSON.stringify(r) ? v : { r, in_ }));
    };
    guarda(); const timer = setInterval(guarda, 220); return () => clearInterval(timer);
  }, [c, g, p]);
  useEffect(() => { const e = nuvola.current; if (!e) return; try { e.showPopover(); } catch { /* senza popover resta un riquadro normale */ } const w = e.offsetWidth, h = e.offsetHeight, r = posto.r; let x = (innerWidth - w) / 2, y = innerHeight - h - 24; if (r) { const sotto = r.y + r.h + 14, sopra = r.y - h - 14; x = limita(r.x + r.w / 2 - w / 2, 10, innerWidth - w - 10); if (sotto + h < innerHeight - 8) y = sotto; else if (sopra > 8) y = sopra; else { y = limita(r.y + 18, 10, innerHeight - h - 10); x = r.x + r.w + 14 + w < innerWidth ? r.x + r.w + 14 : r.x - w - 14 > 0 ? r.x - w - 14 : innerWidth - w - 14; } } e.style.transform = `translate(${Math.round(x)}px, ${Math.round(Math.max(8, y))}px)`; e.style.opacity = '1'; }, [posto, c]);
  useEffect(() => { if (fine) segnaFatta(c!.chiave); }, [fine, c]);
  useEffect(() => { if (!c) return; const giu = (e: KeyboardEvent): void => { if (e.key === 'Escape' && !document.querySelector('dialog[open], .menu')) fermaCorso(); }; document.addEventListener('keydown', giu); return () => document.removeEventListener('keydown', giu); }, [c]);
  if (!c || !g) return null;
  const n = g.passi.length, prossima = GUIDE[(GUIDE.indexOf(g) + 1) % GUIDE.length]!;
  const butta = async (): Promise<void> => { try { if (c.prova) { await lasciaEditore(c.prova, '/impara'); await eliminaInsieme([{ t: 'progetti', id: c.prova }], false); avvisa('Prova eliminata'); } fermaCorso(); } catch (e) { segnalaErrore(e); } };
  return createPortal(
    <>
      {posto.r && !fine && <div className="guida-anello" style={{ transform: `translate(${posto.r.x - 6}px, ${posto.r.y - 6}px)`, width: posto.r.w + 12, height: posto.r.h + 12 }} aria-hidden="true" />}
      <div key={`${c.chiave}${c.passo}`} ref={nuvola} className="guida-nuvola" popover="manual" role="dialog" aria-label={t(g.titolo)}>
        <button type="button" className="pi mini esci" aria-label="Esci dalla lezione" title="Esci dalla lezione" onClick={fermaCorso}><X size={16} /></button>
        {fine ? <><p className="mano">Fatto!</p><p>{c.prova ? 'Questa era una scena di prova: tienila per giocarci, oppure buttala.' : 'Tutto qui. Quando vuoi la rifai.'}</p><div className="riga capo"><button type="button" className="p piccolo primo" onClick={() => void avviaGuida(prossima.chiave).catch((e: unknown) => segnalaErrore(e))}>{t('Poi: {1}', t(prossima.titolo))}</button>{c.prova ? <button type="button" className="p piccolo" onClick={() => void butta()}>Butta la prova</button> : null}<button type="button" className="p piccolo vuoto" onClick={fermaCorso}>Chiudi</button></div></>
          : <><p aria-live="polite">{t(p!.testo)}</p><div className="riga"><span className="minuto">{t('{1} di {2}', c.passo + 1, n)}</span><span className="punti" aria-hidden="true">{g.passi.map((_, i) => <i key={i} className={i <= c.passo ? 'si' : ''} />)}</span><button type="button" className={`p piccolo spinge${p!.quando ? ' vuoto' : ' primo'}`} onClick={() => passoA(c.passo + 1)}>{p!.quando ? 'Salta' : c.passo === n - 1 ? <><Check size={15} />Fine</> : 'Avanti'}</button></div></>}
      </div>
    </>, posto.in_);
}
