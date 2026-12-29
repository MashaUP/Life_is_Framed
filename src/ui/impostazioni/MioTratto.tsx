// Tre linee disegnate qui, e contorni e frecce nuovi tremano come la mano di chi le ha fatte.
import { useEffect, useRef, useState, type PointerEvent as Punta, type ReactElement } from 'react';
import { PencilLine, RotateCcw } from 'lucide-react';
import { conTratto, misuraTratto } from '../../modelli/mio-tratto.ts';
import type { Punto } from '../../nucleo/tipi.ts';
import { temaDi } from '../../nucleo/valori.ts';
import { t, tn } from '../../nucleo/lingue.ts';
import { avvisa } from '../avvisi.tsx';
import { Anteprima, paginaContorno } from '../editor/anteprime.tsx';
import { cambiaPreferenze, usePreferenze, useTemi } from '../usa.ts';

const QUANTE = 3;
export function MioTratto(): ReactElement {
  const { tratto, tema } = usePreferenze(), miei = useTemi(), [disegna, setDisegna] = useState(false), mio = conTratto(temaDi(tema, miei), tratto);
  return (
    <section><h2>Il tuo tratto</h2><p className="tenue">Disegna tre linee: i contorni e le frecce nuovi tremeranno come la tua mano. Quelli che hai già non cambiano.</p>
      {tratto && !disegna && <div className="mio-tratto"><Anteprima chiave={`mio-tratto|${JSON.stringify(tratto)}|${mio.id}`} pagina={() => paginaContorno(mio, mio.contorno)} lato={260} alt={t('Come vengono i tuoi contorni')} /></div>}
      {disegna ? <Foglio fatto={() => setDisegna(false)} /> : <div className="riga capo"><button type="button" className="p" onClick={() => setDisegna(true)}><PencilLine size={17} />{tratto ? 'Rifallo' : 'Disegna tre linee'}</button>{tratto && <button type="button" className="p vuoto" onClick={() => { cambiaPreferenze({ tratto: null }); avvisa('Torna il tratto del tema', { azione: { nome: t('Annulla¦passo'), fai: () => cambiaPreferenze({ tratto }) } }); }}>Usa quello del tema</button>}</div>}</section>
  );
}

function Foglio({ fatto }: { fatto: () => void }): ReactElement {
  const tela = useRef<HTMLCanvasElement>(null), linee = useRef<Punto[][]>([]), giu = useRef<number | null>(null), [n, setN] = useState(0), [dice, setDice] = useState('');
  const ridisegna = (): void => { const c = tela.current; if (!c) return; const q = Math.min(2, devicePixelRatio || 1), r = c.getBoundingClientRect(); if (c.width !== Math.round(r.width * q)) { c.width = Math.round(r.width * q); c.height = Math.round(r.height * q); } const g = c.getContext('2d')!; g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, r.width, r.height); g.lineWidth = 3; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = getComputedStyle(c).color; for (const l of linee.current) { g.beginPath(); l.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke(); } };
  useEffect(() => { ridisegna(); addEventListener('resize', ridisegna); return () => removeEventListener('resize', ridisegna); }, []);
  const punto = (e: Punta<HTMLCanvasElement>): Punto => { const r = e.currentTarget.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const alza = (): void => {
    if (giu.current === null) return; giu.current = null; const l = linee.current, larga = tela.current!.getBoundingClientRect().width;
    if (l.at(-1)!.length < 2 || Math.hypot(l.at(-1)!.at(-1)!.x - l.at(-1)![0]!.x, l.at(-1)!.at(-1)!.y - l.at(-1)![0]!.y) < larga * 0.35) { l.pop(); ridisegna(); setDice(t('Troppo corta: falla lunga almeno metà del foglio.')); return; }
    setN(l.length); setDice(''); if (l.length < QUANTE) return;
    const x = misuraTratto(l, larga); if (!x) { l.length = 0; setN(0); ridisegna(); setDice(t('Non sono riuscito a leggerle: riprova con calma.')); return; }
    cambiaPreferenze({ tratto: x }); avvisa('È il tuo tratto: vale da adesso in poi'); fatto();
  };
  return (
    <div className="foglio-tratto"><canvas ref={tela} role="img" aria-label={t('Foglio per disegnare tre linee')} onPointerDown={(e) => { if (giu.current !== null || e.button) return; e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); giu.current = e.pointerId; linee.current.push([punto(e)]); }} onPointerMove={(e) => { if (giu.current !== e.pointerId) return; const r = e.currentTarget.getBoundingClientRect(), mossi = e.nativeEvent.getCoalescedEvents?.() ?? []; for (const q of mossi.length ? mossi : [e.nativeEvent]) linee.current.at(-1)!.push({ x: q.clientX - r.left, y: q.clientY - r.top }); ridisegna(); }} onPointerUp={alza} onPointerCancel={() => { if (giu.current !== null) { giu.current = null; linee.current.pop(); ridisegna(); } }} />
      <p role="status">{dice || (n ? tn(QUANTE - n, 'Ne manca una.', 'Ne mancano {1}.') : t('Tre linee, da un lato all’altro, come ti vengono.'))}</p><div className="riga capo"><button type="button" className="p piccolo" disabled={!n} onClick={() => { linee.current.length = 0; setN(0); setDice(''); ridisegna(); }}><RotateCcw size={15} />Da capo</button><button type="button" className="p piccolo vuoto" onClick={fatto}>Lascia stare</button></div></div>
  );
}
