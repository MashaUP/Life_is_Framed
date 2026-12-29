// Il calendario del Diario: un mese in una griglia di settimane, con quello che è successo ogni giorno. Qui ci sono i conti; il disegno è in ui/diario/Calendario.tsx.

export interface Casella<T> { /** «2026-10-07»; vuoto fuori dal mese. */ data: string; giorno: number; voci: T[] }
export interface MeseCalendario<T> { settimane: Casella<T>[][]; /** Cose di questo mese che non hanno un giorno preciso. */ senzaGiorno: T[]; quante: number }

const due = (n: number): string => String(n).padStart(2, '0');
/** Il giorno con cui comincia la settimana dove vive chi usa l'app: 1 = lunedì, 7 = domenica. */
export function primoGiorno(lingua = typeof navigator === 'undefined' ? 'it' : navigator.language): number {
  try { const l = new Intl.Locale(lingua) as Intl.Locale & { weekInfo?: { firstDay: number }; getWeekInfo?: () => { firstDay: number } }; return l.getWeekInfo?.().firstDay ?? l.weekInfo?.firstDay ?? 1; } catch { return 1; }
}
/** «mese» va da 1 a 12. */
export function mese<T extends { data: string }>(voci: readonly T[], anno: number, mese: number, primo = 1): MeseCalendario<T> {
  const m = `${String(anno).padStart(4, '0')}-${due(mese)}`, qui = voci.filter((v) => v.data.startsWith(m)), giorni = new Date(anno, mese, 0).getDate(), inizio = (new Date(anno, mese - 1, 1).getDay() + 7 - (primo % 7)) % 7, per = new Map<string, T[]>(), senzaGiorno: T[] = [];
  for (const v of qui) { if (v.data.length < 10) senzaGiorno.push(v); else { const k = v.data.slice(0, 10), l = per.get(k); if (l) l.push(v); else per.set(k, [v]); } }
  const caselle: Casella<T>[] = [...Array.from({ length: inizio }, (): Casella<T> => ({ data: '', giorno: 0, voci: [] })), ...Array.from({ length: giorni }, (_, i): Casella<T> => { const data = `${m}-${due(i + 1)}`; return { data, giorno: i + 1, voci: per.get(data) ?? [] }; })];
  while (caselle.length % 7) caselle.push({ data: '', giorno: 0, voci: [] });
  return { settimane: Array.from({ length: caselle.length / 7 }, (_, i) => caselle.slice(i * 7, i * 7 + 7)), senzaGiorno, quante: qui.length };
}
export const spostaMese = (m: { anno: number; mese: number }, di: number): { anno: number; mese: number } => { const n = m.anno * 12 + (m.mese - 1) + di; return { anno: Math.floor(n / 12), mese: (((n % 12) + 12) % 12) + 1 }; };
/** Il mese più vicino con qualcosa dentro, prima o dopo quello dato. */
export function mesePieno(voci: readonly { data: string }[], da: { anno: number; mese: number }, verso: 1 | -1): { anno: number; mese: number } | null {
  const ora = `${String(da.anno).padStart(4, '0')}-${due(da.mese)}`, l = [...new Set(voci.map((v) => v.data.slice(0, 7)).filter((x) => /^\d{4}-\d{2}$/.test(x) && (verso > 0 ? x > ora : x < ora)))].sort(), k = verso > 0 ? l[0] : l.at(-1);
  return k ? { anno: Number(k.slice(0, 4)), mese: Number(k.slice(5)) } : null;
}
/** I nomi dei giorni, corti, a partire dal primo della settimana. Il 1° gennaio 2001 era un lunedì. */
export const nomiGiorni = (lingua: string, primo = 1): { corto: string; lungo: string }[] => Array.from({ length: 7 }, (_, i) => { const d = new Date(2001, 0, primo + i); return { corto: d.toLocaleDateString(lingua, { weekday: 'short' }), lungo: d.toLocaleDateString(lingua, { weekday: 'long' }) }; });
