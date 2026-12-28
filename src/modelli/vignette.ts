// Tavole: spazio tra i riquadri, margine e bordo cambiati tutti insieme. I riquadri restano allineati e ognuno si porta dietro testi, numeri e fumetti.
import { girata } from '../disegno/foto.ts';
import { limita } from '../nucleo/geometria.ts';
import type { Cornice, Elemento, ElFoto, Id, Pagina, Punto, Rett } from '../nucleo/tipi.ts';
import { puntata } from '../nucleo/valori.ts';
import { ritaglioPer } from './pagine.ts';

/** Bordi di un riquadro: sinistra, sopra, destra, sotto. */
type Lati = [number, number, number, number];
const lati = (f: ElFoto): Lati => { const w = (f.w * f.scala) / 2, h = (f.h * f.scala) / 2; return [f.x - w, f.y - h, f.x + w, f.y + h]; };

/** I riquadri di una tavola: foto dritte, affiancate senza coprirsi. Se la pagina non è fatta così l'elenco è vuoto. */
export function vignette(p: Pagina): ElFoto[] {
  const l = p.elementi.filter((e): e is ElFoto => e.tipo === 'foto' && e.visibile && !e.principale && Math.abs(e.rot) < 0.3), r = l.map(lati);
  return l.length > 1 && r.every((a, i) => r.slice(i + 1).every((b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) < 2 || Math.min(a[3], b[3]) - Math.max(a[1], b[1]) < 2)) ? l : [];
}

/** Lo spazio più piccolo tra riquadri vicini, in orizzontale e in verticale; null se in quel verso ce n'è uno solo. */
function vuoti(r: readonly Lati[]): [number | null, number | null] {
  const cerca = (a: 0 | 1): number | null => { const b = a ? 0 : 1; let m = Infinity; for (const x of r) for (const y of r) { const d = y[a] - x[a + 2]!; if (x !== y && d >= -2 && Math.min(x[b + 2]!, y[b + 2]!) - Math.max(x[b], y[b]) > 2) m = Math.min(m, d); } return m === Infinity ? null : Math.max(0, m); };
  return [cerca(0), cerca(1)];
}

export interface Misure { spazio: number; margine: number; bordo: number; colore: string }
/** Le misure di adesso, da mostrare nei cursori. */
export function misure(p: Pagina): Misure | null {
  const l = vignette(p); if (!l.length) return null;
  const r = l.map(lati), c = l.find((f) => f.cornice.tipo !== 'nessuna')?.cornice;
  return { spazio: Math.round(spazioDi(r)), margine: Math.round(margineDi(r, p)), bordo: c?.spessore ?? 0, colore: c?.colore ?? '#10131f' };
}
const spazioDi = (r: readonly Lati[]): number => { const v = vuoti(r).filter((x) => x !== null); return v.length ? Math.min(...v) : 0; };
const margineDi = (r: readonly Lati[], p: Pagina): number => Math.max(0, Math.min(...r.map((x) => Math.min(x[0], x[1], p.w - x[2], p.h - x[3]))));

/** Il ritaglio per la nuova forma: stesso centro e stesso ingrandimento, senza deformare la foto. */
function ritagliata(f: ElFoto, w: number, h: number): Rett {
  if (!f.risorsa) return f.ritaglio;
  const o = girata(f), c = f.ritaglio, x = c.x + c.w / 2, y = c.y + c.h / 2, pieno = ritaglioPer(o.w, o.h, w, h, x, y); if (c.w > 0.995 || c.h > 0.995) return pieno;
  const area = c.w * o.w * c.h * o.h, r = w / h, cw = Math.sqrt(area * r) / o.w, k = Math.min(1, pieno.w / cw), rw = cw * k, rh = (rw * o.w) / r / o.h;
  return { x: limita(x - rw / 2, 0, 1 - rw), y: limita(y - rh / 2, 0, 1 - rh), w: rw, h: rh };
}

/** Sposta i riquadri nei nuovi bordi; ciò che sta sopra o appena fuori da un riquadro lo segue. */
function rimappa(p: Pagina, l: readonly ElFoto[], nuovi: readonly Lati[]): Pagina {
  const prima = l.map(lati), di = new Map<Id, number>(l.map((f, i) => [f.id, i]));
  const segui = (v: number, a: number, b: number, a1: number, b1: number): number => (v < a ? a1 + v - a : v > b ? b1 + v - b : a1 + ((v - a) / Math.max(1, b - a)) * (b1 - a1));
  return { ...p, elementi: p.elementi.map((e): Elemento => {
    const i = di.get(e.id);
    if (i !== undefined && e.tipo === 'foto') { const [a, b, c, d] = nuovi[i]!, w = Math.max(20, c - a) / e.scala, h = Math.max(20, d - b) / e.scala; return { ...e, x: (a + c) / 2, y: (b + d) / 2, w, h, ritaglio: ritagliata(e, w, h) }; }
    if (e.tipo === 'overlay' || e.tipo === 'mirino' || e.tipo === 'soggetto') return e;
    let meglio = -1, d = 150; prima.forEach((r, j) => { const q = Math.hypot(Math.max(r[0] - e.x, 0, e.x - r[2]), Math.max(r[1] - e.y, 0, e.y - r[3])); if (q < d) { d = q; meglio = j; } }); if (meglio < 0) return e;
    const r = prima[meglio]!, n = nuovi[meglio]!, X = (v: number): number => segui(v, r[0], r[2], n[0], n[2]), Y = (v: number): number => segui(v, r[1], r[3], n[1], n[3]), x = X(e.x), y = Y(e.y);
    // Le punte di nomi, fumetti e frecce continuano a indicare lo stesso punto della foto
    const punta = (q: Punto, k = 1): Punto => ({ x: (X(e.x + q.x * k) - x) / k, y: (Y(e.y + q.y * k) - y) / k });
    // Una didascalia larga quanto il riquadro resta larga quanto lui
    const largo = 'w' in e && Math.abs(e.w * e.scala - (r[2] - r[0])) < 4 ? { w: (n[2] - n[0]) / e.scala } : {};
    return { ...e, x, y, ...largo, ...(puntata(e) ? { punta: punta(e.punta) } : e.tipo === 'fumetto' ? { coda: punta(e.coda, e.scala) } : e.tipo === 'freccia' ? { da: punta(e.da, e.scala), a: punta(e.a, e.scala) } : {}) } as Elemento;
  }) };
}

/** Porta a «spazio» la distanza tra i riquadri. Il contorno della tavola resta fermo: sono i riquadri ad allargarsi o a stringersi. */
export function conSpazio(p: Pagina, spazio: number): Pagina {
  const l = vignette(p); if (!l.length) return p;
  const r = l.map(lati), v = vuoti(r), piu = spazio - spazioDi(r), n = r.map((x): Lati => [...x]);
  for (const a of [0, 1] as const) {
    const g = v[a]; if (g === null) continue;
    const da = Math.min(...r.map((x) => x[a])), W = Math.max(...r.map((x) => x[a + 2]!)) - da, meta = Math.max(0, g + piu), d = (W * (g - meta)) / (2 * (W + meta)), s = W / (W + 2 * d);
    n.forEach((x, i) => { x[a] = da + (r[i]![a] - da) * s; x[a + 2] = da + (r[i]![a + 2]! - da + 2 * d) * s; });
  }
  return rimappa(p, l, n);
}

/** Porta a «margine» la distanza dal bordo del foglio, tenendo uguale lo spazio tra i riquadri. */
export function conMargine(p: Pagina, margine: number): Pagina {
  const l = vignette(p); if (!l.length) return p;
  const r = l.map(lati), piu = margine - margineDi(r, p), n = r.map((x): Lati => [...x]);
  for (const a of [0, 1] as const) { const da = Math.min(...r.map((x) => x[a])), fino = Math.max(...r.map((x) => x[a + 2]!)), k = (fino - da - 2 * piu) / (fino - da); n.forEach((x, i) => { x[a] = da + piu + (r[i]![a] - da) * k; x[a + 2] = da + piu + (r[i]![a + 2]! - da) * k; }); }
  return conSpazio(rimappa(p, l, n), spazioDi(r));
}

/** I riquadri nell'ordine in cui si leggono: una riga dopo l'altra, da sinistra a destra. */
export function inOrdine(p: Pagina): ElFoto[] {
  let restano = vignette(p); const l: ElFoto[] = [];
  while (restano.length) {
    const primo = restano.reduce((a, b) => (lati(b)[1] < lati(a)[1] ? b : a)), [, su, , giu] = lati(primo), riga = restano.filter((f) => { const [, a, , b] = lati(f); return Math.min(b, giu) - Math.max(a, su) > Math.min(b - a, giu - su) / 2; });
    l.push(...riga.sort((a, b) => a.x - b.x)); restano = restano.filter((f) => !riga.includes(f));
  }
  return l;
}

/** Sposta un riquadro nel racconto: la foto cambia posto con contorni, didascalia e fumetti suoi. Numeri e inclinazione restano al loro posto sulla tavola. */
export function conOrdine(p: Pagina, da: number, a: number): Pagina {
  const l = inOrdine(p); if (!l[da] || !l[a] || da === a) return p;
  const nuovo = [...l], [f] = nuovo.splice(da, 1); nuovo.splice(a, 0, f!);
  const posto = new Map(nuovo.map((x, i) => [x.id, l[i]!])), q = rimappa(p, l, l.map((x) => lati(posto.get(x.id)!)));
  return { ...q, elementi: q.elementi.map((e) => { const o = posto.get(e.id); return o && e.tipo === 'foto' ? { ...e, numero: o.numero, inclina: o.inclina } : e; }) };
}

/** Lo stesso bordo per tutti i riquadri; quelli senza cornice la prendono. */
export function conBordo(p: Pagina, x: Partial<Pick<Cornice, 'spessore' | 'colore'>>): Pagina {
  const di = new Set(vignette(p).map((f) => f.id));
  return { ...p, elementi: p.elementi.map((e) => (e.tipo === 'foto' && di.has(e.id) ? { ...e, cornice: { ...e.cornice, tipo: e.cornice.tipo === 'nessuna' ? 'fumetto' : e.cornice.tipo, ...x } } : e)) };
}
