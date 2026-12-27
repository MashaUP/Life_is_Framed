// I collegamenti tra le sezioni: chi parla di che cosa. Non si salva niente di nuovo: si leggono i riferimenti che ci sono già, i luoghi e le foto in comune.
import type { Id, Progetto } from '../nucleo/tipi.ts';
import { t } from '../nucleo/lingue.ts';
import type { Tavola } from './moodboard.ts';
import { presenze, type Personaggio } from './personaggi.ts';
import { citate } from './progetti.ts';
import { giorno } from './ricordi.ts';
import type { Gioco, Luogo, Ricordo, RicordoGioco, VoceDiario } from './tipi-dati.ts';

export type Genere = 'progetto' | 'diario' | 'ricordo' | 'ricordo-gioco' | 'gioco' | 'luogo' | 'moodboard' | 'personaggio';
export interface Nodo { genere: Genere; id: Id; titolo: string; foto: Id | null; quando: string; vai: string }
/** «scelto» = lo ha collegato chi usa l'app; «foto» = usano la stessa foto; «luogo» = sono nello stesso posto. */
export interface Legame extends Nodo { perche: 'scelto' | 'foto' | 'luogo' }
export interface Fonti { progetti: readonly Progetto[]; diario: readonly VoceDiario[]; ricordi: readonly Ricordo[]; ricordiGioco: readonly RicordoGioco[]; giochi: readonly Gioco[]; luoghi: readonly Luogo[]; tavole: readonly Tavola[]; personaggi?: readonly Personaggio[] }

interface Dentro { nodo: Nodo; foto: Set<Id>; verso: string[]; luogo: string }
const chiave = (genere: Genere, id: Id): string => `${genere}:${id}`, piatto = (s: string): string => s.trim().toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Legge tutto una volta sola: poi ogni scheda chiede i suoi. */
export function indice(f: Fonti): Map<string, Dentro> {
  const m = new Map<string, Dentro>(), senza = t('Senza titolo'), nomi = new Map(f.luoghi.map((l) => [piatto(l.nome), l.id])), posto = (id: Id | null | undefined, nome: string): string => (id && f.luoghi.some((l) => l.id === id) ? chiave('luogo', id) : nome.trim() ? (nomi.has(piatto(nome)) ? chiave('luogo', nomi.get(piatto(nome))!) : `nome:${piatto(nome)}`) : '');
  const metti = (nodo: Nodo, dove: unknown, verso: (string | null | false | undefined)[], luogo = ''): void => { const s = new Set<string>(); citate(dove, s); const foto = new Set([...s].filter((x) => /^(foto|adesivo|copertina)-/.test(x))); m.set(chiave(nodo.genere, nodo.id), { nodo: { ...nodo, foto: nodo.foto ?? [...foto].find((x) => x.startsWith('foto-')) ?? null }, foto, verso: verso.filter((x): x is string => !!x), luogo }); };
  for (const g of f.giochi) metti({ genere: 'gioco', id: g.id, titolo: g.titolo, foto: g.copertina, quando: g.uscita, vai: `/collezione/gioco/${g.id}` }, [g.foto, g.schermate], []);
  for (const l of f.luoghi) metti({ genere: 'luogo', id: l.id, titolo: l.nome, foto: l.foto[0] ?? null, quando: l.visitato, vai: `/diario/luoghi/${l.id}` }, l.foto, []);
  for (const p of f.progetti) metti({ genere: 'progetto', id: p.id, titolo: p.titolo, foto: p.miniatura, quando: p.data || giorno(p.creato), vai: `/progetto/${p.id}` }, p.pagine, [p.giocoId && chiave('gioco', p.giocoId)], posto(p.luogoId, p.luogo));
  for (const d of f.diario) metti({ genere: 'diario', id: d.id, titolo: d.titolo || senza, foto: null, quando: d.data, vai: `/diario/pagine/${d.id}` }, d.fogli, [d.giocoId && chiave('gioco', d.giocoId), d.progettoId && chiave('progetto', d.progettoId)], posto(d.luogoId, d.luogo));
  for (const r of f.ricordi) metti({ genere: 'ricordo', id: r.id, titolo: r.titolo || senza, foto: null, quando: r.data, vai: `/diario/linea/${r.id}` }, r.foto, [r.giocoId && chiave('gioco', r.giocoId), r.progettoId && chiave('progetto', r.progettoId)], posto(r.luogoId, r.luogo));
  for (const r of f.ricordiGioco) metti({ genere: 'ricordo-gioco', id: r.id, titolo: r.titolo || r.testo.slice(0, 60) || senza, foto: null, quando: r.data || giorno(r.creato), vai: `/diario/giochi/${r.id}` }, r.foto, [r.giocoId && chiave('gioco', r.giocoId)]);
  for (const b of f.tavole) metti({ genere: 'moodboard', id: b.id, titolo: b.nome, foto: null, quando: giorno(b.modificato), vai: `/libreria/moodboard/${b.id}` }, b.voci, b.progetti.map((x) => chiave('progetto', x)));
  for (const p of f.personaggi ?? []) metti({ genere: 'personaggio', id: p.id, titolo: p.nome, foto: p.ritratto, quando: giorno(p.modificato), vai: `/studio/personaggi/${p.id}` }, null, [p.giocoId && chiave('gioco', p.giocoId), ...presenze(f.progetti, p.nome).map((x) => chiave('progetto', x.progetto.id))]);
  return m;
}

const ORDINE: Record<Legame['perche'], number> = { scelto: 0, foto: 1, luogo: 2 };
/** Tutto ciò che è collegato a una scheda, in entrambi i versi e senza ripetizioni. */
export function legami(m: ReadonlyMap<string, Dentro>, genere: Genere, id: Id): Legame[] {
  const k = chiave(genere, id), io = m.get(k), fuori = new Map<string, Legame>(); if (!io) return [];
  const aggiungi = (q: string, perche: Legame['perche']): void => { const x = m.get(q); if (x && q !== k && !fuori.has(q)) fuori.set(q, { ...x.nodo, perche }); };
  for (const q of io.verso) aggiungi(q, 'scelto'); for (const [q, x] of m) if (x.verso.includes(k)) aggiungi(q, 'scelto');
  if (io.foto.size) for (const [q, x] of m) if (q !== k && [...io.foto].some((y) => x.foto.has(y))) aggiungi(q, 'foto');
  if (genere === 'luogo') { for (const [q, x] of m) if (x.luogo === k) aggiungi(q, 'luogo'); } else if (io.luogo) { aggiungi(io.luogo, 'luogo'); for (const [q, x] of m) if (x.luogo === io.luogo) aggiungi(q, 'luogo'); }
  return [...fuori.values()].sort((a, b) => ORDINE[a.perche] - ORDINE[b.perche] || b.quando.localeCompare(a.quando));
}
