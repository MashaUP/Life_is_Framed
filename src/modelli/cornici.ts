// Cornici. Una foto a tutta pagina non lascia posto alla cornice, che finirebbe fuori dal foglio: la foto si fa più piccola quanto basta
// e porta con sé ciò che le sta sopra. Quando la cornice si toglie torna tutto com'era.
import { daFoto, girata, ingombroFoto } from '../disegno/foto.ts';
import { sullaPagina, vociSullaPagina } from '../disegno/misure.ts';
import { comune, riquadroDi } from '../nucleo/geometria.ts';
import { casuale } from '../nucleo/rumore.ts';
import { migliore } from './disposizione.ts';
import { applica, fattore, inversa, per, ruota, scala, sposta, type Matrice } from '../nucleo/matrice.ts';
import type { Cornice, ElFoto, ElSoggetto, Elemento, Id, Pagina, Punto, Rett, StileTesto, TipoCornice } from '../nucleo/tipi.ts';
import { corniceBase, creaFoto, sfondoBase } from '../nucleo/valori.ts';
import type { StileCopiato } from '../dati/tipi-dati.ts';
import { incollaStile, type ParteStile } from './operazioni.ts';

/** Quanta aria serve tra la cornice e il bordo della pagina, in parti del lato corto: ci stanno l'ombra e il nastro. Il filo sottile si disegna dentro la foto e non ne ha bisogno. */
const ARIA: Partial<Record<TipoCornice, number>> = { polaroid: 0.045, cartolina: 0.045, strappata: 0.045, nastro: 0.075, angoli: 0.055, pellicola: 0.04, pennello: 0.04, 'bordo-mano': 0.032, fumetto: 0.032 };
const ariaDi = (c: Cornice): number => Math.max(ARIA[c.tipo] ?? 0, c.nastri > 0 ? 0.075 : 0, c.didascalia ? 0.03 : 0);

/** Interfaccia ed effetti stanno sulla pagina, non sulla foto: non si muovono con lei. */
const FERMI: ReadonlySet<Elemento['tipo']> = new Set(['overlay', 'mirino', 'confronto', 'dialogo', 'scelta', 'hud', 'capitolo']);
/** Ciò che è disegnato sulla foto rimpicciolisce quanto lei; i testi un po' meno, altrimenti non si leggerebbero. */
const INTERI: ReadonlySet<Elemento['tipo']> = new Set(['adesivo', 'freccia', 'disegno', 'foto']);

type Posto = Pick<ElFoto, 'x' | 'y' | 'w' | 'h' | 'rot' | 'scala'>;
const quadro = (f: Posto): Matrice => per(sposta(f.x, f.y), per(ruota(f.rot), scala(f.scala * f.w, f.scala * f.h)));

/** Dove va una foto che occupa la pagina, con la cornice data: tutta intera, ombra e nastro compresi. */
export function postoIncorniciata(p: Pick<Pagina, 'w' | 'h'>, f: ElFoto, c: Cornice): Posto {
  const r = f.w / f.h, a = ariaDi(c) * Math.min(p.w, p.h); let w = Math.min(p.w, p.h * r);
  if (Math.abs(w - p.w) < 3 && Math.abs(w / r - p.h) < 3) w = p.w; // stesse proporzioni: la foto era il foglio
  if (!a) return { x: p.w / 2, y: p.h / 2, w, h: w === p.w && Math.abs(w / r - p.h) < 3 ? p.h : w / r, rot: 0, scala: 1 };
  // La didascalia sta sotto la foto; nell'istantanea è già dentro il bordo
  const con = (l: number): { x: number; y: number; w: number; h: number } => { const g = ingombroFoto({ ...f, cornice: c, w: l, h: l / r }); return { ...g, h: g.h + (c.didascalia && c.tipo !== 'polaroid' ? (c.stileDidascalia?.corpo ?? Math.min(l, l / r) * 0.085) * 1.6 : 0) }; };
  for (let i = 0; i < 12; i++) { const g = con(w), k = Math.min((p.w - 2 * a) / g.w, (p.h - 2 * a) / g.h); w *= k; if (Math.abs(k - 1) < 1e-5) break; }
  const g = con(w); return { x: p.w / 2 - (g.x + g.w / 2), y: p.h / 2 - (g.y + g.h / 2), w, h: w / r, rot: 0, scala: 1 };
}

const vicini = (a: Posto, b: Posto): boolean => Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2 && Math.abs(a.w * a.scala - b.w) < 2 && Math.abs(a.h * a.scala - b.h) < 2 && !a.rot;
/** Vero se la foto è dove l'ha messa la sua cornice, e nessuno l'ha più spostata. */
export const incorniciata = (p: Pagina, f: ElFoto): boolean => ariaDi(f.cornice) > 0 && vicini(f, postoIncorniciata(p, f, f.cornice));
/** Vero se la foto tocca due bordi opposti della pagina: intorno non c'è posto per niente. */
const occupa = (p: Pagina, f: ElFoto): boolean => !f.rot && (f.w * f.scala > p.w - 3 || f.h * f.scala > p.h - 3);

/** Mette o toglie la cornice. Una foto appoggiata sulla pagina resta dov'è; una che la occupa si fa da parte quanto serve. */
export function conCornice(p: Pagina, id: Id, c: Cornice): Pagina {
  const f = p.elementi.find((e): e is ElFoto => e.id === id && e.tipo === 'foto'); if (!f) return p;
  const n: ElFoto = { ...f, cornice: c }, sua = occupa(p, f) || incorniciata(p, f);
  if (!sua) return { ...p, elementi: p.elementi.map((e) => (e.id === id ? n : e)) };
  const intera = !ariaDi(c), dopo: ElFoto = { ...n, ...postoIncorniciata(p, f, c), ...(f.principale && p.modo !== 'diario' ? { bloccato: intera } : {}) };
  if (vicini(f, dopo)) return { ...p, elementi: p.elementi.map((e) => (e.id === id ? { ...n, bloccato: dopo.bloccato } : e)) };
  const giu = inversa(quadro(f)), m = per(quadro(dopo), giu), k = fattore(m);
  const elementi = p.elementi.map((e): Elemento => {
    if (e.id === id) return dopo; if (e.tipo === 'soggetto' || FERMI.has(e.tipo)) return e;
    const q = applica(giu, e); if (Math.abs(q.x) > 0.51 || Math.abs(q.y) > 0.51) return e; // è appoggiato fuori dalla foto
    const s = applica(m, e), v = { ...e, x: s.x, y: s.y, scala: e.scala * (INTERI.has(e.tipo) ? k : Math.sqrt(k)) };
    if (v.tipo === 'etichetta' && e.tipo === 'etichetta') { const a = applica(m, { x: e.x + e.punta.x, y: e.y + e.punta.y }); v.punta = { x: a.x - s.x, y: a.y - s.y }; }
    return v;
  });
  // Dietro si vede la stessa foto, sfocata e scura. Chi ha scelto un altro sfondo tiene il suo
  const vuoto = p.sfondo.tipo === 'colore' && p.sfondo.colore === sfondoBase().colore, sfondo = !f.principale || p.modo === 'diario' ? p.sfondo : intera ? (p.sfondo.tipo === 'foto' ? { ...sfondoBase(), seme: p.sfondo.seme } : p.sfondo) : vuoto ? { ...sfondoBase('foto'), seme: p.sfondo.seme } : p.sfondo;
  return { ...p, sfondo, elementi };
}

/** Incolla uno stile su più elementi. La cornice passa di qui, perché può cambiare il posto della foto. */
export function incollaSu(p: Pagina, ids: readonly Id[], s: StileCopiato, parti: readonly ParteStile[]): Pagina {
  const altre = parti.filter((k) => k !== 'cornice'), q: Pagina = { ...p, elementi: p.elementi.map((e) => (ids.includes(e.id) ? incollaStile(e, s, altre) : e)) }, c = parti.includes('cornice') ? s.cornice : undefined;
  return c ? ids.reduce((r, id) => { const f = r.elementi.find((e): e is ElFoto => e.id === id && e.tipo === 'foto'); return f ? conCornice(r, id, { ...c, didascalia: f.cornice.didascalia }) : r; }, q) : q;
}

/** La cornice di un certo tipo, con la didascalia che c'era. */
export const cambiaTipo = (c: Cornice, tipo: TipoCornice): Cornice => ({ ...corniceBase(tipo, tipo === 'nastro' ? { nastri: 4 } : {}), didascalia: c.didascalia, stileDidascalia: c.stileDidascalia, usura: c.usura ?? 0, pila: c.pila ?? 0 });
/** Fa un cambio che riguarda la pagina intera (formato, ritaglio) come se la cornice non ci fosse, poi la rimette. */
export function senzaCornice(p: Pagina, id: Id, fai: (q: Pagina, f: ElFoto) => Pagina): Pagina {
  const f = p.elementi.find((e): e is ElFoto => e.id === id && e.tipo === 'foto'); if (!f) return p; if (!incorniciata(p, f)) return fai(p, f);
  const q = conCornice(p, id, corniceBase('nessuna')), g = q.elementi.find((e): e is ElFoto => e.id === id && e.tipo === 'foto')!; return conCornice(fai(q, g), id, f.cornice);
}

/** La parte di foto che finisce nell'istantanea, nelle misure della foto già girata: il primo piano del soggetto, quadrato. Di una persona in piedi si prendono la testa e le spalle. */
function primoPiano(f: ElFoto, s: ElSoggetto | null): Rett {
  const o = girata(f), corto = Math.min(o.w, o.h), m = daFoto({ w: 1, h: 1, giri: f.giri, specchio: f.specchio, ritaglio: { x: 0, y: 0, w: 1, h: 1 } }), q = s?.riquadro;
  const z = q ? riquadroDi([[q.x, q.y], [q.x + q.w, q.y], [q.x + q.w, q.y + q.h], [q.x, q.y + q.h]].map(([x, y]) => { const u = applica(m, { x: x!, y: y! }); return { x: (u.x + 0.5) * o.w, y: (u.y + 0.5) * o.h }; })) : { x: o.w * 0.2, y: o.h * 0.2, w: o.w * 0.6, h: o.h * 0.6 };
  const inPiedi = z.h > z.w * 1.35, l = Math.max(corto * 0.16, Math.min(corto, inPiedi ? Math.max(z.w * 1.02, z.h * 0.46) : Math.max(z.w, z.h) * (q ? 0.74 : 1))), cx = z.x + z.w / 2, cy = inPiedi ? z.y - l * 0.06 + l / 2 : z.y + z.h * 0.47;
  const x = Math.max(0, Math.min(o.w - l, cx - l / 2)), y = Math.max(0, Math.min(o.h - l, cy - l / 2)); return { x: x / o.w, y: y / o.h, w: l / o.w, h: l / o.h };
}

/** Un'istantanea appoggiata sulla scena, un po' storta, con il primo piano del soggetto (o del centro della foto): va nell'angolo più libero e non copre chi c'è già. */
export function istantaneaAccanto(p: Pagina, f: ElFoto, o: { soggetto?: ElSoggetto | null; /** Di solito la data, scritta piccola a mano. */ scritta?: string; stile?: StileTesto | null; /** Dice se un punto della pagina sta su un soggetto; null se la sua sagoma non è pronta. */ dentroDi?: (s: ElSoggetto) => ((q: Punto) => boolean) | null } = {}): ElFoto {
  const su = p.h > p.w * 1.05, L = su ? p.w * 0.36 : Math.min(p.w * 0.27, p.h * 0.42), pezzo = primoPiano(f, o.soggetto ?? null), a = Math.min(p.w, p.h) * 0.035;
  const visibili = p.elementi.filter((e) => e.visibile && e.tipo !== 'overlay' && e.tipo !== 'mirino' && e.tipo !== 'confronto' && !(e.tipo === 'foto' && e.principale));
  // Di un soggetto conta la sagoma vera, a quadretti: il suo riquadro occupa anche gli angoli vuoti
  const sagome = visibili.flatMap((e): Rett[] => { if (e.tipo !== 'soggetto') return []; const q = sullaPagina(e, p), dentro = o.dentroDi?.(e); if (!dentro) return [q]; const N = 16, w = q.w / N, h = q.h / N; return Array.from({ length: N * N }, (_, i): Rett => ({ x: q.x + (i % N) * w, y: q.y + Math.floor(i / N) * h, w, h })).filter((c) => dentro({ x: c.x + w / 2, y: c.y + h / 2 })); });
  const altri = visibili.flatMap((e): Rett[] => (e.tipo === 'soggetto' ? [] : e.tipo === 'prompt' ? vociSullaPagina(e) : [sullaPagina(e, p)]));
  const prova = (k: number): { n: ElFoto; coperto: number } => {
    const l = L * k, n = creaFoto({ nome: 'Istantanea', w: l, h: l, risorsa: f.risorsa, origine: f.origine, giri: f.giri, specchio: f.specchio, ritaglio: pezzo, regolazioni: { ...f.regolazioni, vignetta: 0 }, cornice: corniceBase('polaroid', { didascalia: o.scritta ?? '', stileDidascalia: o.stile ? { ...o.stile, corpo: l * 0.085 } : null }) });
    const r = casuale(n.seme), g = ingombroFoto(n), W = g.w * 1.06, H = g.h * 1.06, x0 = W / 2 + a, x1 = p.w - W / 2 - a, y0 = H / 2 + a, y1 = p.h - H / 2 - a, area = (x: Rett): number => Math.max(1, x.w * x.h);
    const posti = [{ x: x1, y: y0 }, { x: x0, y: y1 }, { x: x1, y: y1 }, { x: x0, y: y0 }, { x: x1, y: (y0 + y1) / 2 }, { x: x0, y: (y0 + y1) / 2 }];
    // Una scritta coperta non si legge più: conta quanto se ne copre, non quanto è grande
    const q = migliore(posti, W, H, p, [...sagome.map((x) => ({ r: x, peso: 1.4 })), ...altri.map((x) => ({ r: x, peso: Math.max(2.2, (0.7 * W * H) / area(x)) }))], a * 0.5), qui = { x: q.x - W / 2, y: q.y - H / 2, w: W, h: H };
    return { n: { ...n, x: q.x - (g.x + g.w / 2), y: q.y - (g.y + g.h / 2), rot: (q.x > p.w / 2 ? 1 : -1) * (5 + r() * 3.5) }, coperto: Math.max(0, ...altri.map((x) => comune(qui, x) / area(x))) };
  };
  // Se così grande copre una scritta, si prova un po' più piccola
  const tutte = [1, 0.86, 0.74].map(prova); return (tutte.find((x) => x.coperto < 0.04) ?? tutte.reduce((x, y) => (y.coperto < x.coperto - 0.05 ? y : x))).n;
}
