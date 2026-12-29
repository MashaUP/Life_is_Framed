// I gesti disegnati: un cerchio è un dito, le linee dicono dove va. Un disegno solo per tutti, in poche righe.
import type { ReactElement } from 'react';
import type { SegnoGesto as Segno } from '../../modelli/gesti.ts';

const freccia = (x1: number, y1: number, x2: number, y2: number): string => { const a = Math.atan2(y2 - y1, x2 - x1), l = 7, p = (d: number): string => `${(x2 - l * Math.cos(a + d)).toFixed(1)} ${(y2 - l * Math.sin(a + d)).toFixed(1)}`; return `M${x1} ${y1}L${x2} ${y2}M${p(0.6)}L${x2} ${y2}L${p(-0.6)}`; };
const DISEGNI: Record<Segno, { dita: readonly (readonly [number, number])[]; onde?: boolean; linee?: readonly string[] }> = {
  tocco: { dita: [[32, 32]] }, doppio: { dita: [[32, 32]], linee: ['M32 14V9M32 55V50M14 32H9M55 32H50'] }, lungo: { dita: [[32, 32]], onde: true },
  due: { dita: [[23, 34], [41, 28]] }, tre: { dita: [[16, 37], [32, 27], [48, 33]] }, pizzico: { dita: [[24, 40], [40, 24]], linee: [freccia(17, 47, 8, 56), freccia(47, 17, 56, 8)] }, gira: { dita: [[24, 40], [40, 24]], linee: ['M12 30A21 21 0 0 1 30 12'] },
  lati: { dita: [[32, 32]], linee: [freccia(20, 32, 6, 32), freccia(44, 32, 58, 32)] }, sinistra: { dita: [[42, 32]], linee: [freccia(30, 32, 8, 32)] }, su: { dita: [[32, 32]], linee: [freccia(32, 20, 32, 6), freccia(32, 44, 32, 58)] }, porta: { dita: [[20, 24]], linee: [freccia(29, 32, 50, 50), 'M44 58H58V44'] },
};
export const SegnoGesto = ({ che, lato = 56 }: { che: Segno; lato?: number }): ReactElement => { const d = DISEGNI[che]; return <svg className="segno-gesto" width={lato} height={lato} viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d.onde && <><circle cx={32} cy={32} r={17} opacity={0.55} /><circle cx={32} cy={32} r={24} opacity={0.28} /></>}{d.dita.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={8.5} className="dito" />)}{d.linee?.map((l, i) => <path key={i} d={l} />)}</svg>; };
