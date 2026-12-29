// Foto dentro le pagine: creare una scena da una foto, riempire i posti di un modello, ritagliare, girare e cambiare formato.
// Le maschere vivono nello spazio della foto originale, quindi seguono da sole; qui si spostano i testi che stanno intorno.
import { matriceDi } from '../disegno/contorno.ts';
import { daFoto, girata } from '../disegno/foto.ts';
import { limita } from '../nucleo/geometria.ts';
import { applica, inversa, per, type Matrice } from '../nucleo/matrice.ts';
import type { ElFoto, Elemento, Id, Pagina, Progetto, Punto, Rett } from '../nucleo/tipi.ts';
import { corniceBase, creaFoto, creaPagina, misuraPagina, puntata, regolazioniBase } from '../nucleo/valori.ts';
import { incorniciata, senzaCornice } from './cornici.ts';
import { fotoPrincipale } from './operazioni.ts';

export interface FotoScelta { id: Id; w: number; h: number; nome?: string; scatto?: string }

/** Ritaglio centrato che riempie un posto con le proporzioni date, senza deformare. */
export function ritaglioPer(w: number, h: number, inW: number, inH: number, cx = 0.5, cy = 0.5): Rett {
  const r = w / h, q = inW / inH, rw = r > q ? q / r : 1, rh = r > q ? 1 : r / q;
  return { x: limita(cx - rw / 2, 0, 1 - rw), y: limita(cy - rh / 2, 0, 1 - rh), w: rw, h: rh };
}

/** Mette una foto in un elemento tenendone la forma sulla pagina. */
export const conFoto = (e: ElFoto, f: FotoScelta): ElFoto => ({ ...e, risorsa: f.id, origine: { w: f.w, h: f.h }, giri: 0, specchio: false, ritaglio: ritaglioPer(f.w, f.h, e.w, e.h) });

/** Riempie i posti vuoti nell'ordine; restituisce anche le foto rimaste fuori. */
export function riempiPosti(p: Pagina, foto: readonly FotoScelta[]): { pagina: Pagina; restano: FotoScelta[] } {
  const r = [...foto];
  return { pagina: { ...p, elementi: p.elementi.map((e) => { if (e.tipo !== 'foto' || e.risorsa || !r.length) return e; return conFoto(e, r.shift()!); }) }, restano: r };
}

export function paginaDaFoto(f: FotoScelta, x: Partial<Pagina> = {}): Pagina {
  const m = misuraPagina(f.w / f.h);
  return creaPagina({ ...m, elementi: [creaFoto({ nome: 'Foto', risorsa: f.id, origine: { w: f.w, h: f.h }, x: m.w / 2, y: m.h / 2, w: m.w, h: m.h, ritaglio: ritaglioPer(f.w, f.h, m.w, m.h), principale: true, bloccato: true })], ...x });
}

/** Foto libera da appoggiare sulla pagina. */
export function fotoLibera(p: Pagina, f: FotoScelta, i = 0): ElFoto {
  const r = f.w / f.h, lato = Math.min(p.w, p.h) * 0.46, w = r >= 1 ? lato * Math.min(1.5, r) : lato * r, h = w / r;
  return creaFoto({ nome: f.nome || 'Foto', risorsa: f.id, origine: { w: f.w, h: f.h }, x: p.w / 2 + ((i % 3) - 1) * 46, y: p.h / 2 + ((i % 4) - 1) * 34, w, h, rot: i % 2 ? 3 : -2 });
}

/** Istantanea con il nastro per muri e fogli di diario: più foto ci sono, più è piccola. */
export function istantanea(p: Pagina, f: FotoScelta, i: number, quante: number): ElFoto {
  const e = fotoLibera(p, f, i), k = limita(Math.sqrt((0.36 * p.w * p.h) / (Math.max(1, quante) * e.w * e.h)), 0.3, 1);
  return { ...e, w: e.w * k, h: e.h * k, cornice: corniceBase('polaroid', { nastri: 1 }) };
}

const spazioFoto = (f: ElFoto): Matrice => per(matriceDi(f), daFoto(f));

/** Sostituisce la foto principale con una sua versione ritagliata, girata o spostata e porta con sé tutto il resto. */
export function ricomponi(p: Pagina, prima: ElFoto, dopo: ElFoto, w: number, h: number): Pagina {
  const m = per(spazioFoto(dopo), inversa(spazioFoto(prima))), aria = 70;
  const elementi = p.elementi.map((e): Elemento => {
    if (e.id === prima.id) return dopo;
    if (e.tipo === 'soggetto' || e.tipo === 'overlay') return e;
    if (e.tipo === 'mirino') return { ...e, x: w / 2, y: h / 2, w: (e.w / p.w) * w, h: (e.h / p.h) * h };
    if (e.tipo === 'confronto') return { ...e, x: w / 2, y: h / 2, w: (e.w / p.w) * w, h: (e.h / p.h) * h };
    // Ciò che appartiene alla foto la segue; il resto (dialoghi, titoli, obiettivi) tiene il suo posto sulla pagina.
    const legato = !!e.soggetto || !!e.dietro, q = legato ? applica(m, e) : { x: (e.x / p.w) * w, y: (e.y / p.h) * h }, n = { ...e, x: limita(q.x, aria, Math.max(aria, w - aria)), y: limita(q.y, aria, Math.max(aria, h - aria)) };
    if (puntata(n) && puntata(e) && legato) { const a = applica(m, { x: e.x + e.punta.x, y: e.y + e.punta.y }); n.punta = { x: a.x - n.x, y: a.y - n.y }; }
    if ('w' in n && (n.tipo === 'dialogo' || n.tipo === 'scelta' || n.tipo === 'capitolo' || n.tipo === 'testo')) n.w = Math.min(n.w, w * 0.94);
    return n;
  });
  return { ...p, w, h, elementi };
}

/** Ritaglio, giri e specchio della foto. Sulla foto principale cambiano anche le proporzioni della pagina. */
export function modificaRitaglio(p: Pagina, f: ElFoto, x: { ritaglio?: Rett; giri?: ElFoto['giri']; specchio?: boolean }): Pagina {
  if (incorniciata(p, f)) return senzaCornice(p, f.id, (q, g) => modificaRitaglio(q, g, x));
  const n: ElFoto = { ...f, ...x }, o = girata(n), r = (o.w * n.ritaglio.w) / Math.max(1, o.h * n.ritaglio.h);
  const piena = f.principale && Math.abs(f.w * f.scala - p.w) < 3 && Math.abs(f.h * f.scala - p.h) < 3 && !f.rot;
  if (piena) { const m = misuraPagina(r); return ricomponi(p, f, { ...n, x: m.w / 2, y: m.h / 2, w: m.w, h: m.h, scala: 1 }, m.w, m.h); }
  const area = Math.sqrt(f.w * f.h), w = area * Math.sqrt(r), dopo = { ...n, w, h: w / r };
  return ricomponi(p, f, dopo, p.w, p.h);
}

/** Gira il ritaglio insieme alla foto di 90° in senso orario. */
export const giraRitaglio = (r: Rett): Rett => ({ x: 1 - r.y - r.h, y: r.x, w: r.h, h: r.w });

type Verso = Pick<ElFoto, 'ritaglio' | 'giri' | 'specchio'>;
/** Capovolge ciò che si vede, in orizzontale: se la foto è girata cambia anche il verso del giro. */
export const specchiaFoto = (f: Verso): Verso => ({ ritaglio: { ...f.ritaglio, x: 1 - f.ritaglio.x - f.ritaglio.w }, giri: ((4 - f.giri) % 4) as ElFoto['giri'], specchio: !f.specchio });
export const capovolgiFoto = (f: Verso): Verso => ({ ritaglio: { ...f.ritaglio, y: 1 - f.ritaglio.y - f.ritaglio.h }, giri: ((6 - f.giri) % 4) as ElFoto['giri'], specchio: !f.specchio });

/** Cambia le proporzioni della pagina: la foto principale riempie (ritagliando i lati) oppure resta intera con lo sfondo intorno. */
export function cambiaFormato(p: Pagina, rapporto: number, come: 'riempi' | 'contieni', /** Il punto della foto da tenere al centro; senza, resta quello inquadrato adesso. */ centro?: Punto): Pagina {
  const { w, h } = misuraPagina(rapporto), f = fotoPrincipale(p);
  if (!f || !f.principale) return { ...p, w, h, elementi: p.elementi.map((e) => ({ ...e, x: (e.x / p.w) * w, y: (e.y / p.h) * h, ...(e.tipo === 'mirino' || e.tipo === 'confronto' ? { w: (e.w / p.w) * w, h: (e.h / p.h) * h } : {}) }) as Elemento) };
  if (incorniciata(p, f)) return senzaCornice(p, f.id, (q) => cambiaFormato(q, rapporto, come, centro));
  const o = girata(f), c = centro ?? { x: f.ritaglio.x + f.ritaglio.w / 2, y: f.ritaglio.y + f.ritaglio.h / 2 };
  if (come === 'riempi') return ricomponi(p, f, { ...f, x: w / 2, y: h / 2, w, h, scala: 1, rot: 0, ritaglio: ritaglioPer(o.w, o.h, w, h, c.x, c.y) }, w, h);
  const r = (o.w * f.ritaglio.w) / (o.h * f.ritaglio.h), fw = Math.min(w, h * r);
  return ricomponi(p, f, { ...f, x: w / 2, y: h / 2, w: fw, h: fw / r, scala: 1, rot: 0 }, w, h);
}

export const FORMATI: readonly { nome: string; rapporto: number }[] = [
  { nome: 'Cinema 16:9', rapporto: 16 / 9 }, { nome: 'Foto 3:2', rapporto: 3 / 2 }, { nome: 'Classico 4:3', rapporto: 4 / 3 }, { nome: 'Quadrato', rapporto: 1 }, { nome: 'Verticale 4:5', rapporto: 4 / 5 },
  { nome: 'Verticale 3:4', rapporto: 3 / 4 }, { nome: 'Verticale 2:3', rapporto: 2 / 3 }, { nome: 'Storie 9:16', rapporto: 9 / 16 }, { nome: 'Panorama 21:9', rapporto: 21 / 9 }, { nome: 'Foglio A4', rapporto: 210 / 297 }, { nome: 'A4 orizzontale', rapporto: 297 / 210 },
];

/** La pagina con le sole foto, come sono uscite dalla fotocamera: stessa inquadratura, niente colore, contorni o scritte. */
export const soloOriginale = (p: Pagina): Pagina => ({ ...p, elementi: p.elementi.flatMap((e) => (e.tipo === 'foto' ? [{ ...e, regolazioni: regolazioniBase() }] : [])) });

/** Un elemento da riusare altrove: le foto diventano posti da riempire, i legami con soggetti che non ci saranno si sciolgono. */
export function senzaFoto(e: Elemento, vivi: ReadonlySet<Id> = new Set()): Elemento {
  const n = { ...e, soggetto: e.soggetto && vivi.has(e.soggetto) ? e.soggetto : null, dietro: null } as Elemento;
  if (n.tipo === 'foto') return { ...n, risorsa: null, origine: { w: 0, h: 0 }, ritaglio: { x: 0, y: 0, w: 1, h: 1 }, giri: 0, specchio: false, regolazioni: { ...n.regolazioni, fuocoSoggetti: [] } };
  return n.tipo === 'confronto' ? { ...n, prima: null, dopo: null } : n;
}

/** Toglie delle scene e ciò che parlava di loro: i suoni legati, le scelte e i salti che ci portavano. */
export function senzaScene(q: Progetto, via: ReadonlySet<Id>): Progetto {
  const pagine = q.pagine.filter((p) => !via.has(p.id)).map((p): Pagina => {
    let n = p; if (p.poi && via.has(p.poi)) { const { poi: _tolta, ...resto } = p; n = resto; }
    return n.elementi.some((e) => e.tipo === 'scelta' && e.opzioni.some((o) => o.vai && via.has(o.vai))) ? { ...n, elementi: n.elementi.map((e) => (e.tipo === 'scelta' ? { ...e, opzioni: e.opzioni.map((o) => (o.vai && via.has(o.vai) ? { ...o, vai: null } : o)) } : e)) } : n;
  });
  return { ...q, pagine, ...(q.audio ? { audio: q.audio.filter((a) => !a.scena || !via.has(a.scena)) } : {}) };
}
