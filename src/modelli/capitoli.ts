// I capitoli di una storia: cominciano dalla scena che porta il titolo e finiscono dove ne comincia un altro.
import type { Id, Pagina, Tema } from '../nucleo/tipi.ts';
import { creaCapitolo, creaOverlay } from '../nucleo/valori.ts';
import { rinnova } from '../dati/progetti.ts';
import { eNomeDato } from '../nucleo/lingue.ts';

export interface Capitolo { /** Null per le scene prima del primo capitolo. */ id: Id | null; da: number; /** Prima scena che non ne fa più parte. */ a: number; titolo: string; descrizione: string; personaggi: string[] }

/** I nomi che mette l'app: chi li ha ancora non è stato battezzato. */
const SENZA_NOME = ['Soggetto', 'Soggetto {1}', 'Persona', 'Persona {1}'];
/** Chi parla e chi si vede, senza ripetizioni e nell'ordine in cui compare. */
export function personaggi(pagine: readonly Pagina[]): string[] {
  const l: string[] = []; for (const p of pagine) for (const e of p.elementi) if (e.visibile) { if (e.tipo === 'dialogo') l.push(...e.battute.map((b) => b.chi.trim())); else if (e.tipo === 'soggetto' && e.categoria === 'persona' && !SENZA_NOME.some((m) => eNomeDato(e.nome, m))) l.push(e.nome.trim()); }
  return [...new Set(l.filter(Boolean))];
}
export function capitoli(pagine: readonly Pagina[]): Capitolo[] {
  const l: Capitolo[] = []; pagine.forEach((p, i) => { if (p.capitolo || !i) l.push({ id: p.capitolo ? p.id : null, da: i, a: i + 1, titolo: p.capitolo?.titolo ?? '', descrizione: p.capitolo?.descrizione ?? '', personaggi: [] }); else l.at(-1)!.a = i + 1; });
  return l.map((c) => ({ ...c, personaggi: personaggi(pagine.slice(c.da, c.a)) }));
}
/** Scambia un capitolo con quello accanto. Le scene senza capitolo, in testa, restano dove sono. */
export function spostaCapitolo(pagine: readonly Pagina[], i: number, di: 1 | -1): Pagina[] {
  const l = capitoli(pagine), a = l[i], b = l[i + di]; if (!a?.id || !b?.id) return [...pagine]; const [x, y] = di === 1 ? [a, b] : [b, a]; return [...pagine.slice(0, x.da), ...pagine.slice(y.da, y.a), ...pagine.slice(x.da, x.a), ...pagine.slice(y.a)];
}
/** La scena del titolo: la foto con cui il capitolo si apre, bande nere e nome. Prende lei il posto di prima scena. */
export function copertina(p: Pagina, numero: number, t: Tema): { titolo: Pagina; resto: Pagina } {
  const q = rinnova([p])[0]!, { capitolo: _suo, poi: _dopo, camera: _mossa, ...base } = q, { capitolo: c, ...resto } = p, { w, h } = p;
  return { titolo: { ...base, nome: c?.titolo || `Capitolo ${numero}`, note: '', durata: 4, transizione: 'nero', modo: 'gioco', elementi: [...q.elementi.filter((e) => e.tipo === 'foto' && e.principale), creaOverlay('dissolvenza', { x: w / 2, y: h / 2, intensita: 34, colore: '#0a0e1e' }), creaOverlay('bande', { x: w / 2, y: h / 2, intensita: 38 }), creaCapitolo(t, 'cinema', { numero: `Capitolo ${numero}`, titolo: c?.titolo || `Capitolo ${numero}`, sottotitolo: '', x: w / 2, y: h / 2, w: Math.min(1100, w * 0.88) })], ...(c ? { capitolo: c } : {}) }, resto };
}
