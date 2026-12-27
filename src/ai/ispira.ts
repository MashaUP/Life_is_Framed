// Che cosa si può fare con una moodboard: atmosfera, adesivi e modelli che le somigliano, e una pagina composta con ciò che contiene. Regole semplici, tutte sul dispositivo.
import type { Tavola } from '../dati/moodboard.ts';
import { DISEGNI } from '../modelli/disegni.ts';
import type { ModelloPronto } from '../modelli/modelli.ts';
import { aggiungi } from '../modelli/operazioni.ts';
import { PRESET } from '../modelli/preset.ts';
import type { Elemento, Pagina, Tema } from '../nucleo/tipi.ts';
import { creaAdesivo, creaNota, stileDiario } from '../nucleo/valori.ts';
import type { FotoAi } from './bozza.ts';
import { umoriIn } from './capisci.ts';
import { componi, modelliAdatti } from './componi.ts';

const rgb = (c: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255) as [number, number, number];
/** Quanto sono caldi, chiari e vivi i colori, da -1 a 1 (chiarezza da 0 a 1). */
export function carattere(colori: readonly string[]): { caldo: number; chiaro: number; vivo: number } { if (!colori.length) return { caldo: 0, chiaro: 0.5, vivo: 0.3 }; const l = colori.map(rgb), m = (f: (c: [number, number, number]) => number): number => l.reduce((a, c) => a + f(c), 0) / l.length; return { caldo: m(([r, , b]) => r - b), chiaro: m(([r, g, b]) => 0.3 * r + 0.59 * g + 0.11 * b), vivo: m((c) => Math.max(...c) - Math.min(...c)) }; }
/** L'atmosfera pronta che ci va più vicino. */
export function atmosferaPer(colori: readonly string[]): string { const c = carattere(colori); return c.vivo < 0.07 ? 'grigio' : c.chiaro < 0.26 ? 'notte' : c.caldo > 0.22 ? (c.chiaro > 0.62 ? 'dorata' : 'autunno') : c.caldo < -0.12 ? 'blu' : c.vivo < 0.18 ? 'vintage' : 'autunno'; }

export interface Consigli { atmosfera: string; nomeAtmosfera: string; adesivi: string[]; modelli: ModelloPronto[]; colori: string[] }
export function consigli(t: Tavola, foto: readonly FotoAi[]): Consigli {
  const colori = [...new Set(t.voci.flatMap((v) => (v.tipo === 'colori' ? v.colori : [])))], parole = t.voci.map((v) => ('testo' in v ? v.testo : '')).join(' '), id = atmosferaPer(colori), trovata = PRESET.some((p) => p.id === id) ? id : PRESET[0]!.id;
  const gia = new Set(t.voci.flatMap((v) => (v.tipo === 'adesivo' ? [v.disegno] : []))), adesivi = [...new Set([...umoriIn(`${t.nome} ${parole}`), ...(trovata === 'notte' ? ['luna', 'costellazione'] : trovata === 'autunno' ? ['foglia', 'farfalla'] : trovata === 'blu' ? ['onda', 'gabbiani'] : ['sole', 'fiore'])])].filter((k) => !gia.has(k) && DISEGNI.some((d) => d.chiave === k)).slice(0, 6);
  return { atmosfera: trovata, nomeAtmosfera: PRESET.find((p) => p.id === trovata)!.nome, adesivi, modelli: modelliAdatti(foto.length ? foto : [{ id: '', w: 3, h: 2 }], 4), colori };
}

/** Dalla tavola a una pagina di quaderno: foto, frasi, disegni e i colori come campioni in basso. */
export function paginaDaTavola(t: Tavola, foto: readonly FotoAi[], tema: Tema): Pagina {
  const base = componi('scrapbook', foto.length ? foto.slice(0, 3) : [], tema, { titolo: t.nome, testi: [], inventati: false, luogo: '', nomi: [] }).pagine[0]!, p: Pagina = { ...base, nome: t.nome, elementi: foto.length ? base.elementi : base.elementi.filter((e) => e.tipo !== 'foto') }, { w, h } = p, el: Elemento[] = [];
  t.voci.flatMap((v) => (v.tipo === 'frase' || v.tipo === 'nota' ? [v] : [])).slice(0, 3).forEach((v, i) => { const testo = v.testo.length > 120 ? `${v.testo.slice(0, 118).replace(/\s+\S*$/, '')}…` : v.testo; el.push(creaNota(tema, { nome: testo.slice(0, 40), testo, x: w * [0.8, 0.2, 0.82][i]!, y: h * [0.3, 0.82, 0.68][i]!, w: w * 0.28, h: Math.max(120, 60 + Math.ceil(testo.length / 20) * 48), rot: [2, -3, 1][i]!, carta: v.tipo === 'nota' ? 'foglietto' : 'strappata', nastro: i % 2 === 0, stile: stileDiario(tema, 34) })); });
  t.voci.flatMap((v) => (v.tipo === 'adesivo' ? [v.disegno] : [])).filter((k) => DISEGNI.some((d) => d.chiave === k)).slice(0, 4).forEach((k, i) => el.push(creaAdesivo(tema, { nome: DISEGNI.find((d) => d.chiave === k)!.nome, disegno: k, x: w * [0.92, 0.06, 0.55, 0.42][i]!, y: h * [0.1, 0.45, 0.93, 0.06][i]!, w: 110, h: 110, rot: [8, -10, 4, -6][i]!, colore: tema.inchiostro, spessore: 4 })));
  const colori = [...new Set(t.voci.flatMap((v) => (v.tipo === 'colori' ? v.colori : [])))].slice(0, 6), l = 58, x0 = w * 0.5 - ((colori.length - 1) * (l + 14)) / 2;
  colori.forEach((c, i) => el.push(creaAdesivo(tema, { nome: c, disegno: 'macchia', x: x0 + i * (l + 14), y: h * 0.945, w: l, h: l, rot: i * 47, colore: c, riempi: c, spessore: 3 })));
  return aggiungi(p, el);
}
