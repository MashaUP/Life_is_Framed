// Confrontare parole senza badare a maiuscole, accenti e segni. Funzioni pure, usate da chi legge le richieste e da chi cerca nell'archivio.

/** Minuscolo, senza accenti e senza segni: «L’outline è bianca!» → «l outline e bianca». */
export const semplice = (s: string): string => s.toLowerCase().replace(/ß/g, 'ss').replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}|]+/gu, ' ').replace(/\s+/g, ' ').trim();

const fatti = new Map<string, RegExp>();
/** «parol*|due parole» → espressione che trova una di queste nel testo semplice. Lì ci sono solo lettere, cifre, spazi e «|», quindi basta dire «non uno spazio»: le classi Unicode costerebbero dieci volte tanto. */
export function modello(voci: string): RegExp {
  let r = fatti.get(voci);
  if (!r) { r = new RegExp(`(?:^| )(?:${voci.split('|').map((x) => semplice(x.replace(/\*/g, 'zqz')).replace(/zqz/g, '[^ |]*')).filter(Boolean).join('|')})(?= |$)`); fatti.set(voci, r); }
  return r;
}
export const dentro = (voci: string, testo: string): boolean => modello(voci).test(testo);
const ovunque = new Map<string, RegExp>();
/** Il testo senza queste voci. Le espressioni si tengono da parte: costruirle costa più che usarle. */
export function togliVoci(testo: string, voci: string): string { let r = ovunque.get(voci); if (!r) ovunque.set(voci, r = new RegExp(modello(voci).source, 'g')); return testo.replace(r, ' ').replace(/\s+/g, ' ').trim(); }
