// Quando compaiono e quando spariscono le cose di una scena, dentro una storia. Un gruppo conta per uno; la foto di fondo c'è sempre.
import { trova } from './operazioni.ts';
import type { Elemento, ElScelta, Entrata, Id, Pagina, TipoElemento } from '../nucleo/tipi.ts';

export interface VoceComparsa { chiave: Id; ids: readonly Id[]; nome: string; tipo: TipoElemento; entrata?: Elemento['entrata']; uscita?: Elemento['uscita'] }

const scritta = (e: Elemento): string => ('testo' in e && typeof e.testo === 'string' ? e.testo : e.tipo === 'dialogo' ? e.battute[0]?.testo ?? '' : e.tipo === 'scelta' ? e.domanda || (e.opzioni[0]?.testo ?? '') : e.tipo === 'capitolo' ? e.titolo : '').replace(/\s+/g, ' ').trim();
const fondo = (e: Elemento): boolean => (e.tipo === 'foto' && e.principale) || !e.visibile;
/** Una scelta con spunte e x racconta com'è andata: nella storia le righe arrivano una alla volta, a questa distanza in secondi. */
export const conEsiti = (e: ElScelta): boolean => e.opzioni.some((o) => o.esito), PASSO_ESITI = 0.8;
/** Quanto ci mette la mano a disegnare una cosa, in secondi: un contorno pieno di linee più di una freccia. */
export const durataDisegno = (e: Elemento): number => (e.tipo === 'scelta' && conEsiti(e) ? 0.7 + PASSO_ESITI * (e.opzioni.length - 1) : e.tipo === 'soggetto' ? (e.contorno.tratti ? 2.2 : 1.3) : e.tipo === 'prompt' ? (e.punta ? 1.5 : 0.9) : e.tipo === 'etichetta' ? 1.3 : 0.9);

export function comparse(p: Pagina): VoceComparsa[] {
  const l: VoceComparsa[] = [], gruppi = new Set<Id>();
  for (const e of p.elementi) {
    if (fondo(e) || (e.gruppo && gruppi.has(e.gruppo))) continue; if (e.gruppo) gruppi.add(e.gruppo);
    const insieme = e.gruppo ? p.elementi.filter((x) => x.gruppo === e.gruppo && !fondo(x)) : [e], s = e.soggetto ? trova(p, e.soggetto) : undefined, detto = insieme.map(scritta).find((x) => x) ?? '';
    l.push({ chiave: e.gruppo ?? e.id, ids: insieme.map((x) => x.id), nome: detto ? (detto.length > 42 ? `${detto.slice(0, 40).trimEnd()}…` : detto) : s ? `${e.nome}: ${s.nome}` : e.nome, tipo: insieme.find((x) => scritta(x))?.tipo ?? e.tipo, entrata: e.entrata, uscita: e.uscita });
  }
  return l;
}

/** Cambia comparsa e uscita di alcuni elementi. Null toglie, undefined lascia com'è. */
export function conTempi(p: Pagina, ids: readonly Id[], x: { entrata?: { come: Entrata; dopo: number } | null; uscita?: { dopo: number } | null }): Pagina {
  const s = new Set(ids);
  return { ...p, elementi: p.elementi.map((e) => { if (!s.has(e.id)) return e; const n = { ...e }; if (x.entrata === null) delete n.entrata; else if (x.entrata) n.entrata = x.entrata; if (x.uscita === null) delete n.uscita; else if (x.uscita) n.uscita = x.uscita; return n; }) };
}

const PESO: Partial<Record<TipoElemento, number>> = { soggetto: 0, etichetta: 1, prompt: 2, foto: 0, capitolo: 0, adesivo: 3, disegno: 3, freccia: 3, nota: 4, testo: 4, hud: 5, mirino: 0, confronto: 0, fumetto: 6, dialogo: 7, scelta: 8, glifo: 5 };
const COME: Partial<Record<TipoElemento, Entrata>> = { soggetto: 'disegna', prompt: 'disegna', freccia: 'disegna', etichetta: 'disegna', testo: 'scrive', capitolo: 'sfuma', adesivo: 'disegna', foto: 'cresce', nota: 'cresce', dialogo: 'sale', scelta: 'sale', fumetto: 'cresce', hud: 'sfuma' };
/** Una cosa alla volta: di ogni soggetto prima il contorno, poi il nome, poi le azioni; in fondo chi parla. Tutto arriva entro i primi due terzi della scena. */
export function unaAllaVolta(p: Pagina, durata: number): Pagina {
  const l = comparse(p).filter((v) => v.tipo !== 'overlay'), sogg = p.elementi.filter((e) => e.tipo === 'soggetto').map((e) => e.id), ordine = (v: VoceComparsa): number => { const e = trova(p, v.ids[0])!, i = e.tipo === 'soggetto' ? sogg.indexOf(e.id) : e.soggetto ? sogg.indexOf(e.soggetto) : -1; return i >= 0 ? i * 10 + (PESO[v.tipo] ?? 4) : 1000 + (PESO[v.tipo] ?? 4); };
  // Si aspetta che la mano abbia quasi finito una cosa prima di cominciare la successiva; se il tempo non basta, si accorcia tutto in proporzione
  const fila = [...l].sort((a, b) => ordine(a) - ordine(b)), ideale = fila.map((v) => durataDisegno(trova(p, v.ids[0]!)!) * (v.tipo === 'soggetto' ? 0.8 : 0.72)), stretto = Math.min(1, (durata * 0.66) / Math.max(0.1, ideale.reduce((a, b) => a + b, 0))); let q = p, t = 0.3;
  fila.forEach((v, i) => { const e = trova(p, v.ids[0]!)!, come = e.tipo === 'adesivo' && !e.disegno ? 'cresce' : COME[v.tipo] ?? 'sfuma'; q = conTempi(q, v.ids, { entrata: { come, dopo: Math.round(t * 10) / 10 } }); t += ideale[i]! * stretto; });
  return q;
}
export const tuttoSubito = (p: Pagina): Pagina => conTempi(p, p.elementi.map((e) => e.id), { entrata: null, uscita: null });

/** Vero se in questa scena qualcosa compare o sparisce già in un momento suo. */
export const haTempi = (p: Pagina): boolean => p.elementi.some((e) => e.visibile && !!(e.entrata || e.uscita));
/** Le scene come vanno nel filmato, senza toccare il progetto. «fermi» ferma o risveglia i disegni a mano; «disegna» fa arrivare tutto un segno alla volta, dove nessuno ha già deciso i tempi. */
export const perFilmato = (pagine: readonly Pagina[], o: { fermi?: boolean | null; disegna?: boolean; durata?: number }): Pagina[] => pagine.map((p) => {
  const { fermi: prima, ...resto } = p, q: Pagina = (o.fermi ?? !!prima) ? { ...resto, fermi: true } : resto; return o.disegna && !haTempi(q) ? unaAllaVolta(q, o.durata ?? q.durata) : q;
});
