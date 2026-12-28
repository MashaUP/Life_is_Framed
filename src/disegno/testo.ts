// Impaginazione e disegno dei testi, con spaziatura tra le lettere, a capo automatico e tasti dentro la frase: «Premi [A] per parlare».
import { famigliaCss } from '../nucleo/font.ts';
import type { Allineamento, Glifo, StileGlifo, StileTesto } from '../nucleo/tipi.ts';
import { disegnaGlifo } from './glifi.ts';
import { ombra, senzaOmbra } from './pennello.ts';
import { perMisurare, type Contesto, type Pennello } from './tela.ts';

interface Pezzo { testo: string; glifo: Glifo | null; w: number }
export interface Riga { pezzi: Pezzo[]; w: number }
export interface Composto { righe: Riga[]; w: number; h: number; passo: number; /** Dalla cima della riga alla linea di base. */ base: number }

const TASTI = /\[(A|B|X|Y|L|R|LT|RT|LB|RB|L1|R1|L2|R2|←|→|↑|↓|△|□|○|✕|mouse|mouse destro|E|F|Q|Tab|Esc|Spazio)\]/g;
const FRECCE: Record<string, string> = { '←': 'sinistra', '→': 'destra', '↑': 'su', '↓': 'giu' }, FORME: Record<string, string> = { '△': 'triangolo', '□': 'quadrato', '○': 'cerchio', '✕': 'croce' };

export function glifoDaTesto(t: string): Glifo {
  if (FRECCE[t]) return { genere: 'freccia', valore: FRECCE[t] };
  if (FORME[t]) return { genere: 'forma', valore: FORME[t] };
  if (t === 'mouse destro') return { genere: 'mouse', valore: 'destro' };
  if (t === 'mouse') return { genere: 'mouse', valore: 'sinistro' };
  return ['E', 'F', 'Q', 'Tab', 'Esc', 'Spazio'].includes(t) ? { genere: 'tasto', valore: t } : { genere: 'lettera', valore: t };
}

export const fontCss = (s: StileTesto): string => `${s.corsivo ? 'italic ' : ''}${s.corpo}px ${famigliaCss(s.font)}`;

const complesso = /[\u0590-\u08ff\u0900-\u0dff\u0e00-\u0eff]/; // scritture in cui le lettere si legano: non si spaziano una per una
const lettere = (t: string): string[] => {
  const S = (Intl as unknown as { Segmenter?: new (l?: string, o?: object) => { segment(t: string): Iterable<{ segment: string }> } }).Segmenter;
  return S ? [...new S(undefined, { granularity: 'grapheme' }).segment(t)].map((x) => x.segment) : Array.from(t);
};

function larghezza(g: Pennello, t: string, s: StileTesto): number {
  if (!t) return 0;
  const sp = s.spaziatura * s.corpo;
  if (Math.abs(sp) < 0.01 || complesso.test(t)) return g.measureText(t).width;
  let w = 0;
  for (const c of lettere(t)) w += g.measureText(c).width + sp + (c === ' ' ? sp * 1.6 : 0);
  return w;
}

const metriche = new Map<string, number>();
/** Altezza delle maiuscole, in frazioni del corpo: serve a centrare davvero i font a mano, che hanno misure bizzarre. */
function maiuscola(g: Pennello, s: StileTesto): number {
  const k = `${s.font}|${s.corsivo}`;
  let v = metriche.get(k);
  if (v === undefined) {
    g.font = fontCss({ ...s, corpo: 200 });
    v = (g.measureText('H').actualBoundingBoxAscent || 140) / 200;
    if (document.fonts.check(g.font)) metriche.set(k, v);
    g.font = fontCss(s);
  }
  return v;
}

export const dimenticaMetriche = (): void => metriche.clear();

/** Divide il testo in righe larghe al massimo «max» (0 = nessun limite). */
export function componi(testo: string, s: StileTesto, max = 0): Composto {
  const g = perMisurare(), t = s.maiuscole ? testo.toLocaleUpperCase('it') : testo;
  g.font = fontCss(s);
  const latoGlifo = s.corpo * 1.42, righe: Riga[] = [], spazio = larghezza(g, ' ', s);
  for (const blocco of t.split('\n')) {
    let riga: Pezzo[] = [], w = 0;
    const chiudi = (): void => { righe.push({ pezzi: riga, w }); riga = []; w = 0; };
    const metti = (p: Pezzo, primaSpazio: boolean): void => {
      const extra = primaSpazio && riga.length ? spazio : 0;
      if (max > 0 && riga.length && w + extra + p.w > max) { chiudi(); riga.push(p); w = p.w; return; }
      if (extra) { const u = riga[riga.length - 1]!; if (!u.glifo && !p.glifo) { u.testo += ` ${p.testo}`; u.w += extra + p.w; w += extra + p.w; return; } w += extra; riga.push({ testo: ' ', glifo: null, w: extra }); }
      riga.push(p); w += p.w;
    };
    for (const parola of blocco.split(/ +/)) {
      let da = 0, prima = true;
      for (const m of parola.matchAll(TASTI)) {
        if (m.index > da) { const x = parola.slice(da, m.index); metti({ testo: x, glifo: null, w: larghezza(g, x, s) }, prima); prima = false; }
        metti({ testo: '', glifo: glifoDaTesto(m[1]!), w: latoGlifo }, prima); prima = false;
        da = m.index + m[0].length;
      }
      const resto = parola.slice(da);
      if (!resto && !prima) continue;
      let p = resto;
      // Una parola più lunga della riga si spezza, altrimenti uscirebbe dal riquadro.
      while (max > 0 && larghezza(g, p, s) > max && p.length > 1) { let n = p.length - 1; while (n > 1 && larghezza(g, p.slice(0, n), s) > max) n--; metti({ testo: p.slice(0, n), glifo: null, w: larghezza(g, p.slice(0, n), s) }, prima); chiudi(); prima = true; p = p.slice(n); }
      metti({ testo: p, glifo: null, w: larghezza(g, p, s) }, prima);
    }
    chiudi();
  }
  // Alla fine della riga la spaziatura non si vede: si toglie per centrare bene.
  const coda = complesso.test(t) ? 0 : s.spaziatura * s.corpo;
  for (const r of righe) if (r.pezzi.length && !r.pezzi[r.pezzi.length - 1]!.glifo && r.w > 0) r.w -= coda;
  const passo = s.corpo * s.interlinea, cap = maiuscola(g, s) * s.corpo;
  return { righe, w: Math.max(0, ...righe.map((r) => r.w)), h: righe.length * passo, passo, base: passo / 2 + cap / 2 };
}

export interface OpzioniScrittura { glifi?: StileGlifo; seme?: number; opacita?: number }

/** Disegna un testo già composto: (x, y) è l'angolo alto a sinistra del blocco, «w» la larghezza in cui si allinea. */
export function scrivi(c: Contesto, t: Composto, s: StileTesto, x: number, y: number, w: number, allinea: Allineamento, o: OpzioniScrittura = {}): void {
  const { g } = c;
  g.save();
  g.font = fontCss(s); g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.lineJoin = 'round'; g.lineCap = 'round';
  const passata = (come: 'ombra' | 'bordo' | 'pieno'): void => {
    t.righe.forEach((r, n) => {
      let px = x + (allinea === 'sinistra' ? 0 : allinea === 'centro' ? (w - r.w) / 2 : w - r.w);
      const py = y + n * t.passo + t.base;
      for (const p of r.pezzi) {
        if (p.glifo) {
          if (come === 'pieno') disegnaGlifo(c, p.glifo, { ...(o.glifi ?? { aspetto: 'pieno', colore: s.colore, coloreSegno: '#14161f', dimensione: 0 }), dimensione: s.corpo * 1.3 }, px + p.w / 2, y + n * t.passo + t.passo / 2, (o.seme ?? 1) + n * 7);
          px += p.w; continue;
        }
        const sp = s.spaziatura * s.corpo;
        const una = (q: string, qx: number): void => {
          if (come === 'bordo') { g.strokeStyle = s.bordo.colore; g.lineWidth = s.bordo.spessore * 2 + s.rinforzo; g.strokeText(q, qx, py); return; }
          if (s.rinforzo > 0) { g.strokeStyle = s.colore; g.lineWidth = s.rinforzo; g.strokeText(q, qx, py); }
          g.fillText(q, qx, py);
        };
        if (Math.abs(sp) < 0.01 || complesso.test(p.testo)) { una(p.testo, px); px += p.w; } else { let qx = px; for (const l of lettere(p.testo)) { if (l !== ' ') una(l, qx); qx += g.measureText(l).width + sp + (l === ' ' ? sp * 1.6 : 0); } px += p.w; }
      }
    });
  };
  g.fillStyle = s.colore;
  if (s.ombra.attiva) { ombra(c, s.ombra); passata(s.bordo.spessore > 0 ? 'bordo' : 'ombra'); senzaOmbra(g); }
  if (s.bordo.spessore > 0) passata('bordo');
  passata('pieno');
  g.restore();
}
