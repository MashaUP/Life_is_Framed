// Mettere insieme le foto che stanno bene insieme: per ciò che si vede, per giorno, per periodo. Funzioni pure: la persona vede i gruppi e li corregge prima di salvare.
import type { CategoriaSoggetto, Id } from '../nucleo/tipi.ts';
import { t } from '../nucleo/lingue.ts';
import { periodo } from './componi.ts';

export type Come = 'cosa' | 'giorno' | 'periodo' | 'insieme';
export interface Guardata { id: Id; w: number; h: number; scatto: string; /** Ciò che si è visto, dal più importante. Vuoto = niente di noto, o non si è guardato. */ cose: readonly { chiave: string; nome: string; categoria: CategoriaSoggetto }[] }
export interface Gruppo { chiave: string; nome: string; foto: Id[]; tag: string[] }

const NOMI: Record<CategoriaSoggetto, string> = { persona: t('Persone'), animale: t('Animali'), oggetto: t('Cose'), luogo: t('Luoghi') }, GIORNO = 86_400_000;
/** Le parole che tornano di più in un gruppo diventano le sue etichette. */
const etichette = (l: readonly Guardata[]): string[] => { const m = new Map<string, number>(); for (const g of l) for (const c of new Map(g.cose.map((x) => [x.chiave, x])).values()) m.set(c.nome, (m.get(c.nome) ?? 0) + 1); return [...m].filter(([, n]) => n >= Math.max(1, l.length * 0.34)).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([n]) => n.toLocaleLowerCase()); };

export function raggruppa(l: readonly Guardata[], come: Come): Gruppo[] {
  const fai = (chiave: string, nome: string, g: readonly Guardata[]): Gruppo => ({ chiave, nome, foto: g.map((x) => x.id), tag: etichette(g) });
  if (!l.length) return []; if (come === 'insieme') return [fai('tutte', '', l)];
  if (come === 'cosa') {
    const per = new Map<string, Guardata[]>(), metti = (k: string, g: Guardata): void => { const v = per.get(k); if (v) v.push(g); else per.set(k, [g]); }; for (const g of l) metti(g.cose[0]?.chiave ?? '', g);
    // Una cosa vista in una foto sola non fa un gruppo: va con quelle della stessa famiglia
    const nomi = new Map(l.flatMap((g) => g.cose.map((c) => [c.chiave, c] as const))), r: Gruppo[] = [], famiglie = new Map<CategoriaSoggetto, Guardata[]>();
    for (const [k, g] of per) { if (!k) continue; const c = nomi.get(k)!; if (g.length > 1) r.push(fai(k, c.nome, g)); else famiglie.set(c.categoria, [...(famiglie.get(c.categoria) ?? []), ...g]); }
    for (const [c, g] of famiglie) r.push(g.length === 1 ? fai(g[0]!.cose[0]!.chiave, g[0]!.cose[0]!.nome, g) : fai(`fam-${c}`, NOMI[c], g));
    r.sort((a, b) => b.foto.length - a.foto.length); const resto = per.get(''); if (resto) r.push(fai('altro', t('Altre foto'), resto)); return r;
  }
  const conData = l.filter((g) => g.scatto).sort((a, b) => a.scatto.localeCompare(b.scatto)), senza = l.filter((g) => !g.scatto), r: Gruppo[] = [], ms = (g: Guardata): number => Date.parse(g.scatto.slice(0, 10)), salto = come === 'giorno' ? 0 : 2 * GIORNO;
  for (let i = 0; i < conData.length; ) { let j = i + 1; while (j < conData.length && ms(conData[j]!) - ms(conData[j - 1]!) <= salto) j++; const g = conData.slice(i, j), dal = periodo(g.map((x) => ({ id: x.id, w: x.w, h: x.h, scatto: x.scatto }))); r.push(fai(g[0]!.scatto.slice(0, 10), dal.replace(/^./, (c) => c.toLocaleUpperCase()), g)); i = j; }
  if (senza.length) r.push(fai('senza-data', t('Senza data'), senza)); return r;
}
/** Sposta una foto in un altro gruppo; se il suo resta vuoto sparisce. */
export function sposta(l: readonly Gruppo[], id: Id, in_: string): Gruppo[] { return l.map((g) => (g.chiave === in_ ? { ...g, foto: g.foto.includes(id) ? g.foto : [...g.foto, id] } : { ...g, foto: g.foto.filter((x) => x !== id) })).filter((g) => g.foto.length); }
