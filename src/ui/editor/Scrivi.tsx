// Scrivere al suo posto: due tocchi su un titolo e si scrive direttamente sulla scena, con lo stesso carattere e lo stesso colore. Vale per i testi dritti; gli altri si scrivono nelle proprietà.
import { useEffect, useLayoutEffect, useRef, type ReactElement } from 'react';
import { sullaPagina } from '../../disegno/misure.ts';
import { cambia, trova } from '../../modelli/operazioni.ts';
import { famigliaCss, font } from '../../nucleo/font.ts';
import { angolo } from '../../nucleo/geometria.ts';
import type { Elemento, ElEtichetta, ElFumetto, ElNota, ElTesto } from '../../nucleo/tipi.ts';
import { useEditore, usePagina, useStato } from './stato.ts';

type Scrivibile = ElTesto | ElEtichetta | ElNota | ElFumetto;
export const scrivibile = (e: Elemento | undefined): e is Scrivibile => !!e && !e.bloccato && (e.tipo === 'testo' || e.tipo === 'nota' || e.tipo === 'fumetto' || (e.tipo === 'etichetta' && !e.prospettiva.x && !e.prospettiva.y)) && Math.abs(angolo(e.rot)) < 1.5 && !(e.tipo === 'nota' && e.caselle);

export function ScriviQui(): ReactElement | null { const id = useStato((s) => s.scrive), p = usePagina(), e = id ? trova(p, id) : undefined; return scrivibile(e) ? <Campo key={e.id} e={e} /> : null; }
function Campo({ e }: { e: Scrivibile }): ReactElement {
  const ed = useEditore(), p = usePagina(), v = useStato((s) => s.vista), r = useRef<HTMLTextAreaElement>(null), z = v.zoom * e.scala, s = e.stile, q = sullaPagina(e, p), prima = useRef({ vista: v, adatta: ed.stato.adatta });
  useLayoutEffect(() => { const t = r.current!; t.focus({ preventScroll: true }); t.select(); const era = prima.current; ed.tavolo?.porta(q); return () => { if (era.adatta) ed.tavolo?.adatta(); }; }, [ed]); // eslint-disable-line react-hooks/exhaustive-deps -- si inquadra una volta, all'inizio
  // Quando sale la tastiera la scena si stringe: il testo resta nel mezzo di ciò che si vede
  useEffect(() => { let u = 0; const o = new ResizeObserver(() => { const h = ed.tavolo?.h ?? 0; if (Math.abs(h - u) > 60) { u = h; const x = trova(ed.pagina, e.id); if (x) ed.tavolo?.porta(sullaPagina(x, ed.pagina)); } }); const t = ed.tavolo?.palco; if (t) o.observe(t); return () => o.disconnect(); }, [ed, e.id]);
  useLayoutEffect(() => { const t = r.current!; t.style.height = 'auto'; t.style.height = `${t.scrollHeight}px`; }, [e.testo, z]);
  const scrivi = (testo: string): void => ed.modifica('Scrivi il testo', (x) => { const s = e.tipo === 'etichetta' && e.soggetto ? trova(x, e.soggetto) : undefined, y = cambia(x, [e.id], (w) => ({ ...w, testo, ...(e.tipo === 'etichetta' ? { nome: testo } : {}) }) as Elemento); return s?.tipo === 'soggetto' ? cambia(y, [s.id], (w) => ({ ...w, nome: testo })) : y; }, `scrivi:${e.id}`);
  const largo = e.tipo === 'nota' || e.tipo === 'fumetto' ? e.w * z * 0.86 : e.tipo === 'testo' && e.w ? e.w * z : Math.max(q.w * v.zoom + s.corpo * z, 120), cx = e.x * v.zoom + v.x, cy = e.y * v.zoom + v.y, corpo = s.corpo * z;
  return <textarea ref={r} className="sopra-palco scrivi-qui" aria-label="Scrivi sulla scena" rows={1} value={e.testo} maxLength={e.tipo === 'etichetta' ? 60 : undefined} spellCheck={false}
    style={{ left: cx, top: cy, width: largo, fontFamily: famigliaCss(s.font), fontWeight: font(s.font).peso, fontSize: corpo, lineHeight: s.interlinea, letterSpacing: `${s.spaziatura}em`, color: s.colore, caretColor: s.colore, textAlign: e.tipo === 'nota' || e.tipo === 'testo' || e.tipo === 'etichetta' ? ({ sinistra: 'left', centro: 'center', destra: 'right' } as const)[e.allinea] : 'center', textTransform: s.maiuscole ? 'uppercase' : 'none', fontStyle: s.corsivo ? 'italic' : 'normal', textShadow: s.ombra.attiva && e.tipo !== 'nota' && e.tipo !== 'fumetto' ? `0 0 ${Math.max(2, s.ombra.sfoca * z)}px #000a` : 'none' }}
    onChange={(x) => scrivi(e.tipo === 'etichetta' ? x.target.value.replace(/\s*\n\s*/g, ' ') : x.target.value)} onKeyDown={(x) => { if (x.key === 'Escape' || (x.key === 'Enter' && (e.tipo === 'etichetta' || x.ctrlKey || x.metaKey))) { x.preventDefault(); ed.imposta({ scrive: null }); } x.stopPropagation(); }} onBlur={() => { if (ed.stato.scrive === e.id) ed.imposta({ scrive: null }); }} />;
}
