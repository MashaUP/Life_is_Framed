// Scegliere più cose insieme: si preme «Seleziona», si toccano le schede e in basso compaiono le azioni.
import { useEffect, useMemo, useState, type ReactElement, type ReactNode } from 'react';
import { Check, ListChecks } from 'lucide-react';
import { tn } from '../nucleo/lingue.ts';
import { segnaScelte } from './aperto.ts';

export interface Scelta { attiva: boolean; ids: ReadonlySet<string>; accendi: () => void; spegni: () => void; tocca: (id: string) => void; imposta: (l: readonly string[]) => void }
export function useScelta(): Scelta {
  const [ids, set] = useState<ReadonlySet<string> | null>(null);
  useEffect(() => { if (!ids) return; const tasto = (e: KeyboardEvent): void => { if (e.key === 'Escape' && !document.querySelector('dialog[open], .menu')) set(null); }; document.addEventListener('keydown', tasto); return () => document.removeEventListener('keydown', tasto); }, [ids]);
  useEffect(() => { segnaScelte(ids ? [...ids] : []); return () => segnaScelte([]); }, [ids]); // chi sta fuori dall'elenco, come l'assistente, sa che cosa è scelto
  return useMemo(() => ({ attiva: !!ids, ids: ids ?? new Set<string>(), accendi: () => set(new Set()), spegni: () => set(null), imposta: (l) => set(new Set(l)), tocca: (id) => set((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; }) }), [ids]);
}

export const Seleziona = ({ s }: { s: Scelta }): ReactElement => <button type="button" className="p" aria-pressed={s.attiva} onClick={s.attiva ? s.spegni : s.accendi}><ListChecks size={17} />Seleziona</button>;

/** La barra con quanti ne hai scelti e che cosa farne. Resta in vista mentre si scorre. */
export function BarraScelta({ s, tutti, children }: { s: Scelta; tutti: readonly string[]; children: ReactNode }): ReactElement | null {
  if (!s.attiva) return null;
  const n = s.ids.size, pieni = n > 0 && tutti.every((x) => s.ids.has(x));
  return <div className="barra-scelta" role="toolbar" aria-label="Azioni su ciò che hai scelto"><strong role="status">{!n ? 'Tocca ciò che vuoi scegliere' : tn(n, '{1} scelto', '{1} scelti')}</strong><button type="button" className="p piccolo vuoto" onClick={() => s.imposta(pieni ? [] : tutti)}>{pieni ? 'Nessuno' : 'Tutti'}</button>{children}<button type="button" className="p piccolo" onClick={s.spegni}><Check size={15} />Fatto</button></div>;
}
