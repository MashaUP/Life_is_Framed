// Zone sicure per le storie verticali: una velatura dove le app dei social mettono nomi e pulsanti. Si vede solo qui, non finisce mai nell'immagine. Le misure si regolano, perché cambiano da un'app all'altra.
import type { ReactElement } from 'react';
import { Cursore, Levetta } from '../comuni.tsx';
import { cambiaPreferenze, usePreferenze } from '../usa.ts';
import { usePagina, useStato } from './stato.ts';

/** Vero per le pagine alte e strette come lo schermo di un telefono. */
export const eVerticale = (p: { w: number; h: number }): boolean => p.w / p.h < 0.62;
export function Zone(): ReactElement | null {
  const { zone: z } = usePreferenze(), p = usePagina(), v = useStato((s) => s.vista), confronto = useStato((s) => s.confronto), strumento = useStato((s) => s.strumento); if (!z.accese || !eVerticale(p) || confronto || strumento === 'ritaglia') return null;
  return <div className="zone-coperte" aria-hidden="true" style={{ left: v.x, top: v.y, width: p.w * v.zoom, height: p.h * v.zoom, ['--su' as string]: `${z.su}%`, ['--giu' as string]: `${z.giu}%`, ['--sx' as string]: `${z.sx}%`, ['--dx' as string]: `${z.dx}%` }}><i className="su" /><i className="giu" /><i className="sx" /><i className="dx" /></div>;
}
export function RegolaZone(): ReactElement {
  const { zone: z } = usePreferenze(), p = usePagina(), su = (x: Partial<typeof z>): void => cambiaPreferenze({ zone: { ...z, ...x } });
  return <><Levetta nome="Zone sicure per le storie" spiega={eVerticale(p) ? 'Una velatura dove le app coprono la foto con nomi e pulsanti. Non si esporta' : 'Si vede sulle pagine verticali, come 9:16. Non si esporta'} attiva={z.accese} cambia={(accese) => su({ accese })} />
    {z.accese && <><div className="due"><Cursore nome="Coperto in alto" valore={z.su} min={0} max={40} base={14} unita="%" cambia={(v) => su({ su: v })} /><Cursore nome="Coperto in basso" valore={z.giu} min={0} max={45} base={20} unita="%" cambia={(v) => su({ giu: v })} /></div><div className="due"><Cursore nome="A sinistra" valore={z.sx} min={0} max={30} base={4} unita="%" cambia={(v) => su({ sx: v })} /><Cursore nome="A destra" valore={z.dx} min={0} max={30} base={12} unita="%" cambia={(v) => su({ dx: v })} /></div></>}</>;
}
