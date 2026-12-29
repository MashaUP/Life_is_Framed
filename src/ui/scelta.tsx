// Scegliere più cose insieme: si preme «Seleziona», o si tiene premuta una scheda; poi si toccano le altre e in basso compaiono le azioni.
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentPropsWithoutRef, type ReactElement, type ReactNode } from 'react';
import { Check, ListChecks } from 'lucide-react';
import { tn } from '../nucleo/lingue.ts';
import { segnaScelte } from './aperto.ts';
import { usePressione, type Pressione } from './gesti.ts';

export interface Scelta { attiva: boolean; ids: ReadonlySet<string>; accendi: () => void; spegni: () => void; tocca: (id: string) => void; imposta: (l: readonly string[]) => void; /** Da mettere sul contenitore: tenendo premuta una scheda con «data-scelta» si comincia da quella. */ premi: Pressione }
export function useScelta(): Scelta {
  const [ids, set] = useState<ReadonlySet<string> | null>(null), premi = usePressione('[data-scelta]', (p) => { const id = p.el.dataset['scelta']; if (p.dita && id) set((s) => { const n = new Set(s ?? []); if (n.has(id)) n.delete(id); else n.add(id); return n; }); }, undefined, false);
  useEffect(() => { if (!ids) return; const tasto = (e: KeyboardEvent): void => { if (e.key === 'Escape' && !document.querySelector('dialog[open], .menu')) set(null); }, indietro = (e: Event): void => { if (document.querySelector('dialog[open], .menu')) return; e.preventDefault(); e.stopImmediatePropagation(); set(null); }; document.addEventListener('keydown', tasto); document.addEventListener('indietro', indietro); return () => { document.removeEventListener('keydown', tasto); document.removeEventListener('indietro', indietro); }; }, [ids]);
  useEffect(() => { segnaScelte(ids ? [...ids] : []); return () => segnaScelte([]); }, [ids]); // chi sta fuori dall'elenco, come l'assistente, sa che cosa è scelto
  return useMemo(() => ({ attiva: !!ids, ids: ids ?? new Set<string>(), accendi: () => set(new Set()), spegni: () => set(null), imposta: (l) => set(new Set(l)), tocca: (id) => set((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; }), premi }), [ids, premi]);
}

export const Seleziona = ({ s }: { s: Scelta }): ReactElement => <button type="button" className="p sceglie" aria-pressed={s.attiva} title="Sceglie più cose insieme. Sul telefono basta tenere premuta una scheda" onClick={s.attiva ? s.spegni : s.accendi}><ListChecks size={17} /><span>Seleziona</span></button>;

/** La barra con quanti ne hai scelti e che cosa farne. Resta in vista mentre si scorre, e gli avvisi le stanno sopra: per questo dice quanto è alta. */
export function BarraScelta({ s, tutti, children }: { s: Scelta; tutti: readonly string[]; children: ReactNode }): ReactElement | null {
  const r = useRef<HTMLDivElement>(null), { attiva } = s;
  useLayoutEffect(() => { const e = r.current, d = document.documentElement.style; if (!attiva || !e) return; const o = new ResizeObserver(() => d.setProperty('--barra-scelta', `${e.offsetHeight + 16}px`)); o.observe(e); return () => { o.disconnect(); d.removeProperty('--barra-scelta'); }; }, [attiva]);
  if (!attiva) return null;
  const n = s.ids.size, pieni = n > 0 && tutti.every((x) => s.ids.has(x));
  return <div ref={r} className="barra-scelta" role="toolbar" aria-label="Azioni su ciò che hai scelto"><strong role="status">{!n ? 'Tocca ciò che vuoi scegliere' : tn(n, '{1} scelto', '{1} scelti')}</strong><button type="button" className="p piccolo vuoto" onClick={() => s.imposta(pieni ? [] : tutti)}>{pieni ? 'Nessuno' : 'Tutti'}</button>{children}<button type="button" className="p piccolo" onClick={s.spegni}><Check size={15} />Fatto</button></div>;
}

/** Le liste profonde (la Collezione ha quattro viste) ricevono la scelta da qui, invece di farsela passare di mano in mano. */
export const CtxScelta = createContext<Scelta | null>(null);
/** Per un collegamento che, mentre si sceglie, diventa una casella: stesso posto, stesso tocco, ma non apre niente. */
export function useApre(id: string): { props: ComponentPropsWithoutRef<'a'>; preso: boolean; attiva: boolean; segno: ReactElement | null } {
  const s = useContext(CtxScelta), attiva = !!s?.attiva, preso = attiva && s.ids.has(id);
  return { attiva, preso, segno: attiva ? <span className="spunta" aria-hidden="true">{preso && <Check size={16} />}</span> : null, props: attiva ? { role: 'checkbox', 'aria-checked': preso, onClick: (e) => { e.preventDefault(); s.tocca(id); }, onKeyDown: (e) => { if (e.key === ' ') { e.preventDefault(); s.tocca(id); } } } : {} };
}
