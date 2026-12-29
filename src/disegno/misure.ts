// Dove stanno le cose sulla pagina: riquadri, punti toccati, appartenenza alla sagoma.
import type { Maschera } from '../maschere/maschera.ts';
import { angoliDi, contiene, distanzaSegmento, riquadroDi, trasformato, unisci } from '../nucleo/geometria.ts';
import { applica, inversa } from '../nucleo/matrice.ts';
import { percorsoFreccia } from '../nucleo/tratto.ts';
import type { ElNota, ElPrompt, ElScelta, ElSoggetto, Elemento, Pagina, Punto, Rett } from '../nucleo/tipi.ts';
import { matriceDi, matriceSoggetto, riquadroSoggetto } from './contorno.ts';
import { disponiPrompt, ingombro, lineaPuntata, misuraScelta, righeCaselle } from './elementi.ts';
import { puntata } from '../nucleo/valori.ts';

/** Riquadro occupato sulla pagina, rotazione compresa. */
export function sullaPagina(e: Elemento, p: Pagina): Rett {
  if (e.tipo === 'soggetto') return riquadroSoggetto(p, e) ?? { x: 0, y: 0, w: 0, h: 0 };
  return trasformato(ingombro(e, p), matriceDi(e));
}

/** I quattro angoli dell'elemento sulla pagina: servono a disegnare la cornice di selezione ruotata. */
export function angoliPagina(e: Elemento, p: Pagina): Punto[] {
  if (e.tipo === 'soggetto') return angoliDi(sullaPagina(e, p));
  const m = matriceDi(e);
  return angoliDi(ingombro(e, p)).map((q) => applica(m, q));
}

/** Funzione che dice se un punto della pagina cade sulla sagoma del soggetto. */
export function sullaSagoma(p: Pagina, s: ElSoggetto, m: Maschera | null): (q: Punto) => boolean {
  const mt = matriceSoggetto(p, s);
  if (!mt || !m) return () => false;
  const inv = inversa(mt);
  return (q) => { const u = applica(inv, q), x = Math.floor(u.x * m.w), y = Math.floor(u.y * m.h); return x >= 0 && y >= 0 && x < m.w && y < m.h && m.dati[y * m.w + x]! > 127; };
}

const vicinoLinea = (q: Punto, l: readonly Punto[], d: number): boolean => { for (let i = 1; i < l.length; i++) if (distanzaSegmento(q, l[i - 1]!, l[i]!) <= d) return true; return false; };

/** Vero se il punto della pagina tocca l'elemento. «aria» è la tolleranza in unità di pagina: più grande per le dita. */
export function toccato(e: Elemento, p: Pagina, q: Punto, aria: number, maschera: (id: string | null) => Maschera | null): boolean {
  switch (e.tipo) {
    case 'overlay': return false;
    case 'soggetto': return sullaSagoma(p, e, maschera(e.maschera))(q);
    case 'etichetta': case 'prompt': if (puntata(e) && (e.tipo === 'prompt' || e.frecciaVisibile) && vicinoLinea({ x: q.x - e.x, y: q.y - e.y }, lineaPuntata(e), aria + 6)) return true; break;
    default:
  }
  const l = applica(inversa(matriceDi(e)), q), r = ingombro(e, p), a = aria / Math.max(0.05, e.scala);
  if (e.tipo === 'freccia') return vicinoLinea(l, percorsoFreccia(e.da, e.a, e.stile.curva, e.stile.forma), a + e.stile.spessore);
  if (e.tipo === 'disegno') return e.tratti.some((t) => { if (t.strumento === 'gomma') return false; const pt: Punto[] = []; for (let i = 0; i < t.punti.length; i += 3) pt.push({ x: t.punti[i]!, y: t.punti[i + 1]! }); return pt.length === 1 ? Math.hypot(pt[0]!.x - l.x, pt[0]!.y - l.y) <= a + t.spessore : vicinoLinea(l, pt, a + t.spessore / 2); });
  if (e.tipo === 'mirino') return contiene(allarga(r, a), l) && !contiene(allarga(r, -46), l); // solo la cornice: dentro si tocca ciò che c'è sotto
  return contiene(allarga(r, a), l);
}

const allarga = (r: Rett, a: number): Rett => ({ x: r.x - a, y: r.y - a, w: r.w + 2 * a, h: r.h + 2 * a });

/** Riquadro che contiene tutti gli elementi dati. */
export function insieme(es: readonly Elemento[], p: Pagina): Rett { return riquadroDi(es.flatMap((e) => angoliPagina(e, p))); }

/** Il posto di ogni azione sulla pagina, tasto e scritta insieme. */
export const vociSullaPagina = (e: ElPrompt): Rett[] => { const D = e.glifo.dimensione, m = matriceDi(e); return disponiPrompt(e).voci.map((v) => riquadroDi(angoliDi(unisci([{ x: v.gx - v.gw / 2, y: v.gy - D / 2, w: v.gw, h: D }, { x: v.tx, y: v.ty, w: v.t.w, h: v.t.h }])).map((q) => applica(m, q)))); };
/** Quale azione sta sotto un punto della pagina, tasto o scritta che sia; -1 se nessuna. */
export function azioneSotto(e: ElPrompt, q: Punto, aria = 12): number {
  const l = applica(inversa(matriceDi(e)), q), D = e.glifo.dimensione;
  return disponiPrompt(e).voci.find((v) => contiene(allarga(unisci([{ x: v.gx - v.gw / 2, y: v.gy - D / 2, w: v.gw, h: D }, { x: v.tx, y: v.ty, w: v.t.w, h: v.t.h }]), aria), l))?.i ?? -1;
}
/** Quale opzione di una scelta sta sotto un punto della pagina; -1 se nessuna. */
export function opzioneSotto(e: ElScelta, q: Punto, aria = 14): number { const l = applica(inversa(matriceDi(e)), q); return misuraScelta(e).voci.find((v) => contiene(allarga(v.r, aria), l))?.i ?? -1; }
/** Dove sta ogni opzione sulla pagina. */
export const postiOpzioni = (e: ElScelta): { i: number; r: Rett }[] => { const m = matriceDi(e); return misuraScelta(e).voci.map((v) => ({ i: v.i, r: riquadroDi(angoliDi(allarga(v.r, 10)).map((q) => applica(m, q))) })); };
/** Tra i riquadri che il punto tocca, il più vicino: con un dito se ne prendono due insieme. */
const ilPiuVicino = (l: readonly { i: number; r: Rett }[], q: Punto, aria: number): number => l.filter((x) => contiene(allarga(x.r, aria), q)).map((x) => ({ i: x.i, d: Math.hypot(q.x - x.r.x - x.r.w / 2, q.y - x.r.y - x.r.h / 2) })).sort((a, b) => a.d - b.d)[0]?.i ?? -1;
/** Quale spunta o x sta sotto un punto della pagina: toccandola si cambia com'è andata. -1 se nessuna. */
export function esitoSotto(e: ElScelta, q: Punto, aria = 8): number { return ilPiuVicino(misuraScelta(e).voci.flatMap((v) => v.segni.filter((s) => s.che === 'esito').map((s) => ({ i: v.i, r: { x: s.x - s.lato / 2, y: s.y - s.lato / 2, w: s.lato, h: s.lato } }))), applica(inversa(matriceDi(e)), q), aria / e.scala); }
/** Quale casella di un biglietto sta sotto un punto della pagina: il numero della riga, -1 se nessuna. */
export function casellaSotto(e: ElNota, q: Punto, aria = 10): number { const { x0, l, righe } = righeCaselle(e); return ilPiuVicino(righe.flatMap((r, i) => (r.casella ? [{ i, r: { x: x0, y: r.y + r.t.passo / 2 - l / 2, w: l, h: l } }] : [])), applica(inversa(matriceDi(e)), q), aria / e.scala); }
