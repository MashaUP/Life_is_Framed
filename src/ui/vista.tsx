// Come si guarda un elenco: ricerca, filtri e ordine in un posto solo, e quanto sono grandi le schede. Sul telefono filtri e ordine stanno dietro un pulsante che dice quanti sono accesi, così il primo elemento si vede subito.
import { useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Grid2x2, Grid3x3, LayoutGrid, Rows3, SlidersHorizontal } from 'lucide-react';
import { Finestra, Scelte } from './comuni.tsx';
import { usePizzico } from './gesti.ts';
import { cambiaPreferenze, preferenze, usePreferenze, useTelefono } from './usa.ts';

export function Attrezzi({ cerca, accesi, azzera, children, fine }: { cerca?: ReactNode; /** Quanti filtri sono accesi. */ accesi: number; azzera?: () => void; /** Filtri, ordine, vista. */ children: ReactNode; /** Ciò che resta sempre in vista, in fondo alla riga. */ fine?: ReactNode }): ReactElement {
  const telefono = useTelefono(), [apre, set] = useState(false), [alto, setAlto] = useState<Element | null>(null); useEffect(() => { setAlto(telefono ? document.querySelector('.barra-alta .posto-filtri') : null); }, [telefono]);
  if (!telefono) return <div className="attrezzi">{cerca}{children}{fine && <span className="spinge riga">{fine}</span>}</div>;
  const bottone = (className: string): ReactElement => <button type="button" className={className} aria-haspopup="dialog" onClick={() => set(true)}><SlidersHorizontal size={17} />Filtri{accesi > 0 && <b className="conta">{accesi}</b>}</button>;
  return <div className="attrezzi">{cerca}{bottone('p')}{fine}{alto && createPortal(bottone('p piccolo'), alto)}{apre && <Finestra titolo="Filtri e ordine" nome="filtri" chiudi={() => set(false)} piede={<>{azzera && <button type="button" className="p vuoto" disabled={!accesi} onClick={azzera}>Togli i filtri</button>}<button type="button" className="p primo spinge" onClick={() => set(false)}>Fatto</button></>}><div className="colonna attrezzi-aperti">{children}</div></Finestra>}</div>;
}

/** Quante colonne sul telefono: due, tre o cinque. Sul computer sono schede grandi, normali o piccole. */
const PASSI = [2, 3, 5] as const;
export interface VistaElenco { /** Da mettere sulla griglia. */ griglia: { ref: (e: HTMLElement | null) => void; 'data-colonne': number | undefined }; compatto: boolean; /** Il comando che fa la stessa cosa delle due dita. */ comando: ReactElement }
export function useVistaElenco(nome: string, righe = true): VistaElenco {
  const { elenchi } = usePreferenze(), telefono = useTelefono(), [e, setE] = useState<HTMLElement | null>(null), ora = elenchi[nome] ?? {}, colonne = ora.colonne ?? (telefono ? 2 : 3), compatto = righe && !!ora.compatto;
  const imposta = (x: { colonne?: number; compatto?: boolean }): void => cambiaPreferenze({ elenchi: { ...preferenze().elenchi, [nome]: { ...preferenze().elenchi[nome], ...x } } });
  usePizzico(e, compatto ? null : (verso) => { const i = PASSI.indexOf(colonne as (typeof PASSI)[number]), n = PASSI[Math.max(0, Math.min(2, (i < 0 ? 1 : i) - verso))]!; if (n !== colonne) imposta({ colonne: n }); });
  const comando = <Scelte etichetta="Grandezza delle schede" valore={compatto ? 'righe' : String(colonne)} cambia={(v) => (v === 'righe' ? imposta({ compatto: true }) : imposta({ compatto: false, colonne: Number(v) }))} voci={[{ v: '2', nome: <><Grid2x2 size={17} /><span className="nome-vista">Grandi</span></>, titolo: 'Schede grandi' }, { v: '3', nome: <><Grid3x3 size={17} /><span className="nome-vista">Medie</span></>, titolo: 'Schede medie' }, { v: '5', nome: <><LayoutGrid size={17} /><span className="nome-vista">Piccole</span></>, titolo: 'Schede piccole' }, ...(righe ? [{ v: 'righe', nome: <><Rows3 size={17} /><span className="nome-vista">Righe</span></>, titolo: 'Una riga per ognuno' }] : [])]} />;
  return { griglia: { ref: setE, 'data-colonne': compatto ? undefined : ora.colonne }, compatto, comando };
}
