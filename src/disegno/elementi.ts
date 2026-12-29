// Misura e disegno di ogni tipo di elemento. Tutto è in coordinate locali: l'origine è il centro dell'elemento.
import { conEsiti, PASSO_ESITI } from '../modelli/comparse.ts';
import { disegno as voceDisegno } from '../modelli/disegni.ts';
import { conAlfa, leggibileSu, luce, mescola } from '../nucleo/colore.ts';
import { ammorbidisci, bezier, limita, riquadroDi, tra, unisci } from '../nucleo/geometria.ts';
import { applica, inversa, per, ruota, scala, sposta as trasla } from '../nucleo/matrice.ts';
import { puntata, type Puntata } from '../nucleo/valori.ts';
import { casuale } from '../nucleo/rumore.ts';
import { arco, baffi, cerchioMano, direzioneFinale, nastro as striscia, percorsoFreccia, spirale } from '../nucleo/tratto.ts';
import type {
  Allineamento, Azione, Battuta, ElAdesivo, ElCapitolo, ElConfronto, ElDialogo, ElDisegno, Elemento, ElEtichetta, ElFreccia, ElFumetto, ElGlifo, ElHud, ElMirino, ElNota, ElPrompt, ElScelta, ElTesto,
  Glifo, Pagina, Punto, Rett, StileFreccia, StileTesto, Tratto,
} from '../nucleo/tipi.ts';
import { carta, fondo } from './carta.ts';
import { ingombroFoto } from './foto.ts';
import { disegnaGlifo, icona, larghezzaGlifo } from './glifi.ts';
import { percorso } from './percorsi.ts';
import { aGesso, segno, soloBagliore, svela, traccia, tracciaMorbida, tramaGesso } from './pennello.ts';
import { componi, scrivi, type Composto } from './testo.ts';
import { creaTela, semeOra, type Contesto, type Immagine, type Pennello, type Tela } from './tela.ts';

const centrato = (w: number, h: number): Rett => ({ x: -w / 2, y: -h / 2, w, h });
const INCHIOSTRO = '#2b3353';
/** Sulla carta e sul nastro il testo chiaro diventa inchiostro. */
const suCarta = (s: StileTesto, chiaro: boolean): StileTesto => (chiaro && luce(s.colore) > 0.55 ? { ...s, colore: INCHIOSTRO, ombra: { ...s.ombra, attiva: false } } : s);
const piccolo = (s: StileTesto, k: number, x: Partial<StileTesto> = {}): StileTesto => ({ ...s, corpo: s.corpo * k, rinforzo: s.rinforzo * Math.sqrt(k), ...x });

// ── Azioni ──────────────────────────────────────────────────────────────────────────────────────────────────

interface VocePrompt { azione: Azione; i: number; gx: number; gy: number; gw: number; tx: number; ty: number; t: Composto; allinea: Allineamento; fondo: Rett | null }
type Posto = 'su' | 'giu' | 'sinistra' | 'destra';
const POSTI: Record<string, Posto> = { Y: 'su', X: 'sinistra', B: 'destra', A: 'giu', su: 'su', giu: 'giu', sinistra: 'sinistra', destra: 'destra', 'forma:triangolo': 'su', 'forma:quadrato': 'sinistra', 'forma:cerchio': 'destra', 'forma:croce': 'giu' };
const postoDi = (g: Glifo): Posto | undefined => (g.genere === 'forma' ? POSTI[`forma:${g.valore}`] : g.genere === 'lettera' || g.genere === 'freccia' ? POSTI[g.valore] : undefined);
/** Le tre famiglie di quattro tasti disposti a croce. */
export const FAMIGLIE_TASTI: Readonly<Record<'lettere' | 'forme' | 'frecce', Readonly<Record<Posto, Glifo>>>> = {
  lettere: { su: { genere: 'lettera', valore: 'Y' }, sinistra: { genere: 'lettera', valore: 'X' }, destra: { genere: 'lettera', valore: 'B' }, giu: { genere: 'lettera', valore: 'A' } },
  forme: { su: { genere: 'forma', valore: 'triangolo' }, sinistra: { genere: 'forma', valore: 'quadrato' }, destra: { genere: 'forma', valore: 'cerchio' }, giu: { genere: 'forma', valore: 'croce' } },
  frecce: { su: { genere: 'freccia', valore: 'su' }, sinistra: { genere: 'freccia', valore: 'sinistra' }, destra: { genere: 'freccia', valore: 'destra' }, giu: { genere: 'freccia', valore: 'giu' } },
};
export type FamigliaTasti = keyof typeof FAMIGLIE_TASTI;
/** A quale famiglia appartengono i tasti di un gruppo di azioni; null se sono misti o di un altro genere. */
export function famigliaDi(a: readonly Pick<Azione, 'glifo'>[]): FamigliaTasti | null { return (Object.keys(FAMIGLIE_TASTI) as FamigliaTasti[]).find((f) => a.length > 0 && a.every((x) => Object.values(FAMIGLIE_TASTI[f]).some((g) => g.genere === x.glifo.genere && g.valore === x.glifo.valore))) ?? null; }
/** Le stesse azioni con i tasti di un'altra famiglia, ognuno al suo posto nella croce. */
export function conFamiglia<T extends Pick<Azione, 'glifo'>>(a: readonly T[], f: FamigliaTasti): T[] { const liberi = (['su', 'sinistra', 'destra', 'giu'] as Posto[]).filter((p) => !a.some((x) => postoDi(x.glifo) === p)); return a.map((x) => { const p = postoDi(x.glifo) ?? liberi.shift(); return p ? { ...x, glifo: FAMIGLIE_TASTI[f][p] } : x; }); }

export function disponiPrompt(e: ElPrompt): { voci: VocePrompt[]; box: Rett; /** I tasti che non fanno niente, quando si mostra la croce intera. */ altri: { glifo: Glifo; x: number; y: number }[] } {
  const D = e.glifo.dimensione, d = e.distanza, voci: VocePrompt[] = [], n = e.azioni.length, st = suCarta(e.testo, e.fondo === 'nastro' || e.fondo === 'carta');
  const t = e.azioni.map((a) => componi(a.testo, st)), gw = e.azioni.map((a) => larghezzaGlifo(a.glifo, e.glifo)), aria = D * 0.3;
  const altri: { glifo: Glifo; x: number; y: number }[] = [], conAltri = e.disposizione === 'croce' && n > 0 && n < 4 && (e.altriTasti === 'spenti' || e.altriTasti === 'chiari') && !!famigliaDi(e.azioni), croce = (e.disposizione === 'croce' && (n > 1 || conAltri)) || e.disposizione === 'arco';
  if (croce) {
    // Intorno al mouse contano solo le frecce: dicono da che parte sta la scritta
    let posti = e.azioni.map((a) => (e.disposizione === 'arco' && a.glifo.genere !== 'freccia' ? undefined : postoDi(a.glifo)));
    if (posti.some((p) => !p) || new Set(posti).size !== n) posti = ([['destra'], ['sinistra', 'destra'], ['su', 'sinistra', 'destra'], ['su', 'sinistra', 'destra', 'giu']][Math.min(n, 4) - 1] ?? []) as Posto[];
    const ruotaP = e.disposizione === 'arco', px = (ruotaP ? 0.78 : 0.95) * D * d, py = (ruotaP ? 0.8 : 1.08) * D * d;
    e.azioni.forEach((azione, i) => {
      const p = posti[i] ?? (['su', 'sinistra', 'destra', 'giu'] as const)[i % 4]!, giro = Math.floor(i / 4), c = t[i]!, m = ruotaP ? 0 : gw[i]! / 2, mv = ruotaP ? 0 : D / 2, k = 1 + giro * 1.9;
      const gx = p === 'sinistra' ? -px * k : p === 'destra' ? px * k : 0, gy = p === 'su' ? -py * k : p === 'giu' ? py * k : 0;
      const tx = p === 'sinistra' ? gx - m - aria - c.w : p === 'destra' ? gx + m + aria : -c.w / 2, ty = p === 'su' ? gy - mv - D * 0.04 - c.h : p === 'giu' ? gy + mv + D * 0.04 : -c.h / 2;
      voci.push({ azione, i, gx, gy, gw: gw[i]!, tx, ty, t: c, allinea: p === 'sinistra' ? 'destra' : p === 'destra' ? 'sinistra' : 'centro', fondo: null });
    });
    if (conAltri) { const f = FAMIGLIE_TASTI[famigliaDi(e.azioni)!]; for (const p of ['su', 'sinistra', 'destra', 'giu'] as Posto[]) if (!posti.includes(p)) altri.push({ glifo: f[p], x: p === 'sinistra' ? -px : p === 'destra' ? px : 0, y: p === 'su' ? -py : p === 'giu' ? py : 0 }); }
  } else if (e.disposizione === 'riga') {
    const w = t.map((c, i) => gw[i]! + aria * 0.8 + c.w), tot = w.reduce((a, b) => a + b, 0) + (n - 1) * D * 0.62 * d;
    let x = -tot / 2;
    e.azioni.forEach((azione, i) => { voci.push({ azione, i, gx: x + gw[i]! / 2, gy: 0, gw: gw[i]!, tx: x + gw[i]! + aria * 0.8, ty: -t[i]!.h / 2, t: t[i]!, allinea: 'sinistra', fondo: { x: x - D * 0.1, y: -D * 0.56, w: w[i]! + D * 0.4, h: D * 1.12 } }); x += w[i]! + D * 0.62 * d; });
  } else {
    const riga = Math.max(D * 1.2, ...t.map((c) => c.h * 1.06)) * d, mg = Math.max(0, ...gw), mt = Math.max(0, ...t.map((c) => c.w)), W = mg + aria + mt;
    e.azioni.forEach((azione, i) => { const y = (i - (n - 1) / 2) * riga; voci.push({ azione, i, gx: -W / 2 + mg / 2, gy: y, gw: gw[i]!, tx: -W / 2 + mg + aria, ty: y - t[i]!.h / 2, t: t[i]!, allinea: 'sinistra', fondo: { x: -W / 2 - D * 0.08, y: y - D * 0.54, w: W + D * 0.52, h: D * 1.08 } }); });
  }
  const pezzi = voci.flatMap((v) => [{ x: v.gx - v.gw / 2, y: v.gy - D / 2, w: v.gw, h: D }, { x: v.tx, y: v.ty + v.t.h * 0.14, w: v.t.w, h: v.t.h * 0.72 }, ...(v.fondo && e.fondo !== 'nessuno' ? [v.fondo] : [])]); for (const a of altri) pezzi.push({ x: a.x - D / 2, y: a.y - D / 2, w: D, h: D });
  if (e.disposizione === 'arco') pezzi.push(centrato(D, D));
  return { voci, altri, box: pezzi.length ? unisci(pezzi) : centrato(D, D) };
}

function prompt(c: Contesto, e: ElPrompt): void {
  const { g } = c, { voci, altri } = disponiPrompt(e), st = suCarta(e.testo, e.fondo === 'nastro' || e.fondo === 'carta'), seme = semeOra(c, e.seme, e.anima === 'tremolio'), tot = voci.length + altri.length, tutto = c.svelo ?? 1, q = puntata(e) ? Math.min(1, tutto / 0.6) : tutto;
  // Prima i tasti, poi la freccia. Come quella dei nomi vive nello spazio della pagina: girare o ingrandire i tasti non cambia ciò che indica
  if (puntata(e) && tutto > 0.6) { g.save(); g.scale(1 / e.scala, 1 / e.scala); g.rotate((-e.rot * Math.PI) / 180); disegnaLineaFreccia({ ...c, k: c.k / e.scala, svelo: tutto < 1 ? (tutto - 0.6) / 0.4 : undefined }, lineaPuntata(e), e.freccia, seme + 90); g.restore(); }
  /** Mentre si disegna, i tasti arrivano uno dopo l'altro. */
  const arrivo = (i: number): number => (q >= 1 ? 1 : limita(q * (tot + 0.6) - i, 0, 1));
  for (const [i, a] of altri.entries()) { const v = arrivo(voci.length + i); if (v <= 0) continue; const al = g.globalAlpha; g.globalAlpha = al * v * (e.altriTasti === 'chiari' ? 1 : 0.62); disegnaGlifo(c, a.glifo, e.altriTasti === 'chiari' ? e.glifo : { ...e.glifo, colore: '#565d6e', coloreSegno: '#14161f' }, a.x, a.y, seme + 60 + i * 5); g.globalAlpha = al; }
  if (e.disposizione === 'arco') {
    disegnaGlifo(c, { genere: 'mouse', valore: 'sinistro' }, { ...e.glifo, aspetto: e.glifo.aspetto === 'pieno' ? 'anello' : e.glifo.aspetto, coloreSegno: e.glifo.colore, dimensione: e.glifo.dimensione * 0.98 }, 0, 0, seme);
  }
  for (const [i, v] of voci.entries()) {
    const a = g.globalAlpha, ar = arrivo(i); if (ar <= 0) continue; if (ar < 1) g.globalAlpha = a * ar;
    if (e.attiva >= 0 && e.attiva !== v.i) g.globalAlpha = a * ar * 0.5;
    if (e.fondo !== 'nessuno' && v.t.w > 0) {
      const f = v.fondo ?? { x: v.tx - e.testo.corpo * 0.4, y: v.ty + v.t.h * 0.02, w: v.t.w + e.testo.corpo * 0.8, h: v.t.h * 0.96 };
      g.save(); g.translate(f.x + f.w / 2, f.y + f.h / 2); fondo(c, e.fondo, f.w, f.h, e.fondo === 'nastro' || e.fondo === 'carta' ? (luce(e.coloreFondo) < 0.2 ? '#e3d8c4' : e.coloreFondo) : e.coloreFondo, 0.62, e.seme + v.i * 11); g.restore();
    }
    if (e.disposizione !== 'arco') disegnaGlifo(c, v.azione.glifo, e.glifo, v.gx, v.gy, seme + v.i * 5, e.attiva === v.i);
    scrivi(c, v.t, st, v.tx, v.ty, v.t.w, v.allinea, { seme: e.seme, glifi: e.glifo });
    g.globalAlpha = a;
  }
}

// ── Frecce ed etichette ─────────────────────────────────────────────────────────────────────────────────────

export function disegnaLineaFreccia(c: Contesto, linea: readonly Punto[], s: StileFreccia, seme: number): void {
  if (linea.length < 2) return; const q = c.svelo ?? 1;
  // Prima la linea, poi la punta
  if (q < 1) { const senza = { ...s, punta: 'nessuna' as const, puntaInizio: 'nessuna' as const }; if (q < 0.82) svela({ ...c, svelo: undefined }, [linea], s.spessore * 4 + 16, q / 0.82, (d) => disegnaLineaFreccia(d, linea, senza, seme)); else disegnaLineaFreccia({ ...c, svelo: undefined }, linea, s, seme); return; }
  if (s.gesso) { aGesso(c, (h) => disegnaLineaFreccia({ ...c, g: h }, linea, { ...s, gesso: false }, seme), 0.5, 0.72); return; }
  const { g } = c;
  g.save();
  g.shadowColor = 'rgba(5,7,15,.4)'; g.shadowBlur = 7 * c.k;
  if (s.tratteggio) { g.strokeStyle = s.colore; g.lineWidth = s.spessore; g.lineCap = 'round'; g.setLineDash([s.spessore * 2.8, s.spessore * 2.5]); g.beginPath(); tracciaMorbida(g, linea); g.stroke(); g.setLineDash([]); } else segno(g, linea, { colore: s.colore, spessore: s.spessore, tremolio: s.tremolio, seme, punte: 0.45, varia: 0.3 });
  const punta = (l: readonly Punto[], tipo: StileFreccia['punta'], q: number): void => {
    if (tipo === 'nessuna') return;
    const p = l[l.length - 1]!, a = direzioneFinale(l, s.grandezza * 0.9), G = s.grandezza;
    g.fillStyle = s.colore; g.strokeStyle = s.colore;
    if (tipo === 'aperta') for (const b of baffi(p, a, G, q)) segno(g, b, { colore: s.colore, spessore: s.spessore, tremolio: s.tremolio * 0.5, seme: q, punte: 0.3 });
    else if (tipo === 'triangolo') puntone(g, p, a, G, q); else if (tipo === 'piena') { const [x, y] = baffi({ x: p.x + Math.cos(a) * G * 0.25, y: p.y + Math.sin(a) * G * 0.25 }, a, G * 1.15, q, 0.46); g.beginPath(); g.moveTo(x[0]!.x, x[0]!.y); g.lineTo(x[2]!.x, x[2]!.y); g.lineTo(y[0]!.x, y[0]!.y); g.closePath(); g.fill(); g.lineWidth = s.spessore * 0.5; g.lineJoin = 'round'; g.stroke(); } else if (tipo === 'punto') { g.beginPath(); g.arc(p.x, p.y, G * 0.36, 0, Math.PI * 2); g.fill(); } else segno(g, cerchioMano(p.x, p.y, G * 0.5, G * 0.5, q, 1.1), { colore: s.colore, spessore: s.spessore * 0.75, tremolio: s.tremolio, seme: q });
  };
  punta(linea, s.punta, seme + 3); punta([...linea].reverse(), s.puntaInizio, seme + 8);
  g.restore();
}

/** La punta grossa e piena del gioco: un triangolo storto, con qualche scheggia di colore che manca vicino alla base. */
function puntone(g: Pennello, p: Punto, a: number, G: number, seme: number): void {
  const r = casuale(seme), l = G * 1.55, m = G * 0.72, co = Math.cos(a), si = Math.sin(a), q = (u: number, v: number): Punto => ({ x: p.x + co * u - si * v, y: p.y + si * u + co * v }), f = new Path2D(), punta = q(G * 0.4, (r() - 0.5) * G * 0.1), su = q(G * 0.4 - l * (0.98 + r() * 0.16), -m * (0.92 + r() * 0.24)), giu = q(G * 0.4 - l * (0.9 + r() * 0.2), m * (0.86 + r() * 0.24)), dentro = q(G * 0.4 - l * (0.84 + r() * 0.08), (r() - 0.5) * m * 0.3);
  f.moveTo(punta.x, punta.y); const meta = (u: Punto, v: Punto, d: number): Punto => ({ x: (u.x + v.x) / 2 + (r() - 0.5) * d, y: (u.y + v.y) / 2 + (r() - 0.5) * d }), c1 = meta(punta, su, G * 0.1), c2 = meta(giu, punta, G * 0.1); f.quadraticCurveTo(c1.x, c1.y, su.x, su.y); f.quadraticCurveTo(dentro.x, dentro.y, giu.x, giu.y); f.quadraticCurveTo(c2.x, c2.y, punta.x, punta.y); f.closePath();
  if (G > 15) for (let i = 0; i < 3; i++) { const u = G * 0.4 - l * (0.62 + r() * 0.24), v = (r() - 0.5) * m * 1.05, z = q(u, v), d = G * (0.05 + r() * 0.07), v0 = a + (r() - 0.5) * 0.3; f.moveTo(z.x + Math.cos(v0) * d, z.y + Math.sin(v0) * d); f.ellipse(z.x, z.y, d, d * 0.16, v0, 0, Math.PI * 2); }
  g.fill(f, 'evenodd');
}

interface MisuraEtichetta { t: Composto; d: Composto | null; s: Composto | null; st: StileTesto; sd: StileTesto; ss: StileTesto; w: number; h: number; box: Rett }

export function misuraEtichetta(e: ElEtichetta): MisuraEtichetta {
  const chiaro = e.fondo === 'nastro' || e.fondo === 'carta', st = suCarta(e.stile, chiaro), sd = suCarta(e.stileDescrizione, chiaro), ss = piccolo(sd, 0.92, { colore: chiaro ? '#8a5a4a' : '#ffd9a8' });
  const t = componi(e.testo, st), d = e.descrizione ? componi(e.descrizione, sd, Math.max(t.w, e.stile.corpo * 8.5)) : null, s = e.stato ? componi(e.stato, ss) : null;
  const w = Math.max(t.w, d?.w ?? 0, s ? s.w + ss.corpo * 1.3 : 0), h = t.h + (d ? d.h : 0) + (s ? s.h : 0), px = e.fondo === 'nessuno' ? 6 : e.stile.corpo * 0.62, py = e.fondo === 'nessuno' ? 0 : e.stile.corpo * 0.16;
  return { t, d, s, st, sd, ss, w, h, box: centrato(w + px * 2, h + py * 2) };
}

/** Linea della freccia di un nome o dei tasti, in unità di pagina rispetto al centro dell'elemento (senza rotazione). */
export function lineaPuntata(e: Puntata): Punto[] {
  const box = e.tipo === 'etichetta' ? misuraEtichetta(e).box : disponiPrompt(e).box, cx = box.x + box.w / 2, cy = box.y + box.h / 2, m = per(per(ruota(e.rot), scala(e.scala)), trasla(cx, cy)), q = applica(inversa(m), e.punta), stacco = 10 + (e.tipo === 'etichetta' ? e.stile.corpo : e.testo.corpo) * 0.12;
  // Parte dal lato che guarda la punta: di solito sotto, come una didascalia scritta di fretta.
  const versoLato = Math.abs(q.y) < box.h * 0.75 && Math.abs(q.x) > box.w / 2;
  const inizio = versoLato ? { x: Math.sign(q.x) * (box.w / 2 + stacco), y: limita(q.y * 0.3, -box.h * 0.2, box.h * 0.2) } : { x: limita(q.x * 0.22, -box.w * 0.32, box.w * 0.32), y: Math.sign(q.y || 1) * (box.h / 2 + stacco * 0.35) };
  const a = applica(m, inizio), b = e.punta, dx = b.x - a.x, dy = b.y - a.y, k = limita(Math.abs(e.freccia.curva) / 0.24, 0, 1.6), verso = (e.freccia.curva >= 0) !== versoLato;
  const c1 = verso ? { x: a.x, y: a.y + dy * 0.62 } : { x: a.x + dx * 0.62, y: a.y }, c2 = verso ? { x: b.x - dx * 0.46, y: b.y - dy * 0.06 } : { x: b.x - dx * 0.06, y: b.y - dy * 0.46 };
  return bezier(a, { x: tra(a.x + dx / 3, c1.x, k), y: tra(a.y + dy / 3, c1.y, k) }, { x: tra(b.x - dx / 3, c2.x, k), y: tra(b.y - dy / 3, c2.y, k) }, b, 26);
}

const SEGNI_STATO: Record<string, string> = { nuovo: 'stella', visto: 'spunta', importante: 'esclamativo', preferito: 'cuore' };

function etichetta(c: Contesto, e: ElEtichetta): void {
  const { g } = c, m = misuraEtichetta(e);
  // La freccia vive nello spazio della pagina: ruotare il nome non sposta ciò che indica.
  const q = c.svelo ?? 1; if (e.frecciaVisibile && q > 0.5) disegnaLineaFreccia({ ...c, svelo: q < 1 ? (q - 0.5) * 2 : undefined }, lineaPuntata(e), e.freccia, semeOra(c, e.seme, e.anima === 'tremolio'));
  g.save(); g.rotate((e.rot * Math.PI) / 180); g.scale(e.scala, e.scala); if (q < 0.55) { g.beginPath(); g.rect(m.box.x - 30, m.box.y - 30, (m.box.w + 60) * (q / 0.55), m.box.h + 60); g.clip(); }
  if (e.prospettiva.x || e.prospettiva.y) g.transform(1, Math.tan((e.prospettiva.y * Math.PI) / 180), Math.tan((-e.prospettiva.x * Math.PI) / 180), 1, 0, 0);
  if (e.fondo !== 'nessuno') fondo(c, e.fondo, m.box.w, m.box.h, e.coloreFondo, 0.74, e.seme);
  let y = -m.h / 2;
  scrivi(c, m.t, m.st, -m.w / 2, y, m.w, e.allinea, { seme: e.seme });
  if (e.sottolinea) { const x0 = e.allinea === 'sinistra' ? -m.w / 2 : e.allinea === 'destra' ? m.w / 2 - m.t.w : -m.t.w / 2, yy = y + m.t.h - e.stile.corpo * 0.06; segno(g, [{ x: x0 - 6, y: yy + 2 }, { x: x0 + m.t.w * 0.5, y: yy - 2 }, { x: x0 + m.t.w + 9, y: yy }], { colore: m.st.colore, spessore: Math.max(2, e.stile.corpo * 0.07), tremolio: 24, seme: e.seme, punte: 0.8 }); }
  y += m.t.h;
  if (m.d) { scrivi(c, m.d, m.sd, -m.w / 2, y, m.w, e.allinea, { seme: e.seme }); y += m.d.h; }
  if (m.s) { const l = m.ss.corpo * 1.1, tot = m.s.w + l * 1.2, x0 = e.allinea === 'sinistra' ? -m.w / 2 : e.allinea === 'destra' ? m.w / 2 - tot : -tot / 2; g.save(); g.translate(x0 + l / 2, y + m.s.h / 2); icona(g, SEGNI_STATO[e.stato.toLowerCase()] ?? 'stella', l, m.ss.colore, 2, e.seme); g.restore(); scrivi(c, m.s, m.ss, x0 + l * 1.2, y, m.s.w, 'sinistra'); }
  g.restore();
}

// ── Dialoghi ────────────────────────────────────────────────────────────────────────────────────────────────

interface RigaDialogo { b: Battuta; nome: Composto | null; t: Composto; y: number; h: number }
interface MisuraDialogo { righe: RigaDialogo[]; w: number; h: number; pad: number; ritratto: number }

const mostrate = (e: ElDialogo): Battuta[] => (e.attiva < 0 ? e.battute : e.battute.slice(limita(e.attiva, 0, Math.max(0, e.battute.length - 1)), limita(e.attiva, 0, Math.max(0, e.battute.length - 1)) + 1));

export function misuraDialogo(e: ElDialogo): MisuraDialogo {
  const pad = e.aspetto === 'sottotitolo' ? 14 : e.stile.corpo * 0.75, conRitratto = e.mostraRitratto && e.aspetto === 'riquadro', ritratto = conRitratto ? e.stile.corpo * 3.6 : 0, sms = e.aspetto === 'messaggi';
  const utile = (sms ? e.w * 0.74 : e.w) - pad * 2 - (ritratto ? ritratto + pad * 0.8 : 0);
  let y = pad;
  const righe = mostrate(e).map((b): RigaDialogo => {
    const nome = e.mostraNome && b.chi ? componi(b.chi, e.stileNome, utile) : null, t = componi(e.virgolette && b.testo ? `“${b.testo}”` : b.testo, e.stile, utile), h = (nome ? nome.h : 0) + t.h + (sms ? pad * 0.9 : 0), r = { b, nome, t, y, h };
    y += h + (sms ? pad * 0.7 : pad * 0.6);
    return r;
  });
  return { righe, w: e.w, h: Math.max(y - (righe.length ? (sms ? pad * 0.7 : pad * 0.6) : 0) + pad, ritratto ? ritratto + pad * 2 : 0), pad, ritratto };
}

function dialogo(c: Contesto, e: ElDialogo): void {
  const { g } = c, m = misuraDialogo(e), x0 = -m.w / 2, y0 = -m.h / 2;
  if (e.opacitaFondo > 0 && e.aspetto !== 'messaggi') {
    if (e.aspetto === 'cinema') { const q = g.createLinearGradient(x0, 0, x0 + m.w, 0); q.addColorStop(0, conAlfa(e.coloreFondo, 0)); q.addColorStop(0.16, conAlfa(e.coloreFondo, e.opacitaFondo)); q.addColorStop(0.84, conAlfa(e.coloreFondo, e.opacitaFondo)); q.addColorStop(1, conAlfa(e.coloreFondo, 0)); g.fillStyle = q; g.fillRect(x0 - 40, y0, m.w + 80, m.h); } else fondo(c, e.aspetto === 'riquadro' ? 'riquadro' : 'pennello', m.w, m.h, e.coloreFondo, e.opacitaFondo, e.seme);
  }
  m.righe.forEach((r, i) => {
    let x = x0 + m.pad, y = y0 + r.y, w = m.w - m.pad * 2, al = e.allinea, st = e.stile;
    if (e.aspetto === 'messaggi') {
      const destra = r.b.lato === 'destra', bw = Math.max(r.t.w, r.nome?.w ?? 0) + m.pad * 1.7, bx = destra ? x0 + m.w - bw : x0, colore = r.b.colore || (destra ? '#8f95f5' : '#f1f3fb');
      if (r.nome) scrivi(c, r.nome, { ...e.stileNome, corpo: e.stileNome.corpo }, bx + m.pad * 0.5, y, bw - m.pad, destra ? 'destra' : 'sinistra');
      const by = y + (r.nome?.h ?? 0), bh = r.t.h + m.pad * 0.8, rr = Math.min(26, bh * 0.45);
      g.save(); g.shadowColor = 'rgba(4,7,18,.35)'; g.shadowBlur = 12 * c.k; g.shadowOffsetY = 3 * c.k; g.fillStyle = conAlfa(colore, 0.95); g.beginPath(); g.roundRect(bx, by, bw, bh, destra ? [rr, rr, 5, rr] : [rr, rr, rr, 5]); g.fill(); g.restore();
      scrivi(c, r.t, { ...st, colore: leggibileSu(colore), ombra: { ...st.ombra, attiva: false } }, bx + m.pad * 0.85, by + m.pad * 0.4, bw - m.pad * 1.7, 'sinistra', { seme: e.seme });
      return;
    }
    if (m.ritratto) {
      const R = m.ritratto, dx = r.b.lato === 'destra', cx = dx ? x0 + m.w - m.pad - R / 2 : x0 + m.pad + R / 2, img = c.risorse.immagine(r.b.ritratto);
      g.save(); g.translate(cx, 0); const f = cerchioMano(0, 0, R / 2, R / 2, e.seme, 1); g.beginPath(); traccia(g, f, true); g.save(); g.clip();
      if (img) { const k = Math.max(R / img.width, R / img.height); g.drawImage(img, (-img.width * k) / 2, (-img.height * k) / 2, img.width * k, img.height * k); } else { g.fillStyle = conAlfa('#ffffff', 0.12); g.fillRect(-R, -R, R * 2, R * 2); icona(g, 'persona', R * 0.62, conAlfa('#ffffff', 0.7), 3, e.seme); }
      g.restore(); segno(g, cerchioMano(0, 0, R / 2, R / 2, e.seme, 1.1), { colore: '#ffffff', spessore: 3.4, tremolio: 18, seme: e.seme }); g.restore();
      if (!dx) x += R + m.pad * 0.8;
      w -= R + m.pad * 0.8;
      if (al === 'centro') al = dx ? 'destra' : 'sinistra';
      if (i === 0) y = Math.max(y, -r.h / 2);
    }
    if (r.b.colore) st = { ...st, colore: r.b.colore };
    if (r.nome) { scrivi(c, r.nome, e.stileNome, x, y, w, al); y += r.nome.h; }
    scrivi(c, r.t, st, x, y, w, al, { seme: e.seme });
  });
}

// ── Scelte ──────────────────────────────────────────────────────────────────────────────────────────────────

/** Ciò che sta accanto al testo di un'opzione: com'è andata, il tasto, l'icona. */
interface SegnoScelta { che: 'esito' | 'tasto' | 'icona'; x: number; y: number; lato: number }
interface VoceScelta { i: number; r: Rett; t: Composto; n: Composto | null; segni: SegnoScelta[]; tx: number; ty: number; allinea: Allineamento }
/** I colori di serie della spunta e della x. */
export const COLORI_ESITO = { si: '#a5a8ff', no: '#ff94a4' } as const;
export function misuraScelta(e: ElScelta): { domanda: Composto | null; voci: VoceScelta[]; w: number; h: number; dy: number } {
  const D = e.glifo.dimensione, corpo = e.stile.corpo, n = Math.max(1, e.opzioni.length), pad = corpo * 0.6, sn = piccolo(e.stile, 0.62), domanda = e.domanda ? componi(e.domanda, e.stileDomanda, e.w) : null, alto = domanda ? domanda.h + 18 * e.distanza : 0, voci: VoceScelta[] = [], esiti = conEsiti(e);
  // Tasto e icona stanno insieme: prima, con il tasto, l'icona spariva
  const segni = e.opzioni.map((o): { che: SegnoScelta['che']; lato: number }[] => [...(o.esito ? [{ che: 'esito' as const, lato: corpo * 1.7 }] : []), ...(o.glifo ? [{ che: 'tasto' as const, lato: D }] : []), ...(o.icona ? [{ che: 'icona' as const, lato: o.glifo ? Math.max(D, corpo * 1.15) : D }] : [])]), stretto = pad * 0.5, largo = (l: readonly { lato: number }[]): number => l.reduce((a, x) => a + x.lato, 0) + stretto * Math.max(0, l.length - 1);
  const inFila = (l: readonly { che: SegnoScelta['che']; lato: number }[], x: number, y: number): SegnoScelta[] => { let q = x; return l.map((z) => { const s = { ...z, x: q + z.lato / 2, y }; q += z.lato + stretto; return s; }); };
  if (e.disposizione === 'lista') {
    // Con spunte e x i testi partono tutti dalla stessa riga, anche accanto a chi non ha segni
    const tutti = esiti ? Math.max(...segni.map(largo)) + pad : 0, passo = (esiti ? corpo * 0.95 : 14) * e.distanza; let y = alto;
    e.opzioni.forEach((o, i) => { const l = segni[i]!, sg = esiti ? tutti : l.length ? largo(l) + pad * 0.6 : 0, t = componi(o.testo, e.stile, e.w - pad * 2 - sg), q = o.nota ? componi(o.nota, sn, e.w - pad * 2 - sg) : null, h = Math.max(l.length ? Math.max(...l.map((z) => z.lato)) * (esiti ? 1 : 1.1) : 0, t.h + (q?.h ?? 0)) + pad * 0.7; voci.push({ i, r: { x: -e.w / 2, y, w: e.w, h }, t, n: q, segni: inFila(l, -e.w / 2 + pad, y + h / 2), tx: -e.w / 2 + pad + sg, ty: y + (h - t.h - (q?.h ?? 0)) / 2, allinea: 'sinistra' }); y += h + passo; });
    const h = y - (n ? passo : 0);
    return { domanda, voci: sposta(voci, -h / 2), w: e.w, h, dy: -h / 2 };
  }
  const col = e.disposizione === 'croce' ? 2 : n, stacco = 34 * e.distanza, lw = (e.w - stacco * (Math.min(n, col) - 1)) / Math.min(n, col);
  let y = alto;
  for (let da = 0; da < e.opzioni.length; da += col) {
    const riga = e.opzioni.slice(da, da + col), m = riga.map((o, k) => { const t = componi(o.testo, e.stile, lw - pad * 2), l = segni[da + k]!, D1 = l.length ? Math.max(...l.map((z) => z.lato)) : 0; return { t, q: o.nota ? componi(o.nota, sn, lw - pad * 2) : null, l, D1, sg: D1 ? D1 + pad * 0.35 : 0 }; }), h = Math.max(...m.map((x) => x.sg + x.t.h + (x.q?.h ?? 0))) + pad * 1.5, larga = riga.length * lw + (riga.length - 1) * stacco;
    m.forEach((x, k) => { const rx = -larga / 2 + k * (lw + stacco), dentro = y + (h - x.sg - x.t.h - (x.q?.h ?? 0)) / 2; voci.push({ i: da + k, r: { x: rx, y, w: lw, h }, t: x.t, n: x.q, segni: inFila(x.l, rx + lw / 2 - largo(x.l) / 2, dentro + x.D1 / 2), tx: rx + (lw - x.t.w) / 2, ty: dentro + x.sg, allinea: 'centro' }); });
    y += h + stacco * 0.7;
  }
  const h = y - stacco * 0.7;
  return { domanda, voci: sposta(voci, -h / 2), w: e.w, h, dy: -h / 2 };
}
const sposta = (v: VoceScelta[], dy: number): VoceScelta[] => v.map((x) => ({ ...x, r: { ...x.r, y: x.r.y + dy }, segni: x.segni.map((s) => ({ ...s, y: s.y + dy })), ty: x.ty + dy }));

function scelta(c: Contesto, e: ElScelta): void {
  const { g } = c, m = misuraScelta(e), sn = piccolo(e.stile, 0.62, { colore: mescola(e.stile.colore, '#8f98b8', 0.25) }), trema = semeOra(c, e.seme, e.anima === 'tremolio'), quando = c.scena && e.entrata && conEsiti(e) ? c.scena.t - Math.max(0, e.entrata.dopo) : null;
  if (m.domanda) scrivi(c, m.domanda, e.stileDomanda, -m.w / 2, m.dy, m.w, 'centro', { seme: e.seme });
  m.voci.forEach((v, n) => {
    // Dentro una storia le scelte fatte arrivano una alla volta; alla prima pensa già la comparsa dell'elemento
    const p = quando === null || !n ? 1 : limita((quando - n * PASSO_ESITI) / 0.7, 0, 1); if (p <= 0) return;
    const o = e.opzioni[v.i]!, si = e.scelta === v.i, a = g.globalAlpha, larga = v.r.w, cx = v.r.x + v.r.w / 2, cy = v.r.y + v.r.h / 2;
    g.save(); if (p < 1) { g.globalAlpha *= p; g.translate(0, (1 - p * p * (3 - 2 * p)) * 46); }
    if (e.scelta >= 0 && !si) g.globalAlpha *= 0.78;
    g.save(); g.translate(cx, cy);
    if (e.fondo !== 'nessuno') fondo(c, e.fondo, larga, v.r.h, si ? mescola(e.coloreFondo, e.coloreScelta, 0.3) : e.coloreFondo, e.opacitaFondo, e.seme + v.i * 9);
    if (si) { const x = larga / 2 + 7, y = v.r.h / 2 + 6; soloBagliore(c, conAlfa(e.coloreScelta, 0.75), 20, (h) => { h.strokeStyle = '#fff'; h.lineWidth = 4; h.beginPath(); h.roundRect(-x, -y, 2 * x, 2 * y, 10); h.stroke(); }); segno(g, [{ x: -x, y: -y }, { x, y: -y }, { x, y }, { x: -x, y }], { colore: e.coloreScelta, spessore: 4, tremolio: 34, seme: trema, chiusa: true, passate: 2, segmenti: 2 }); }
    g.restore();
    for (const s of v.segni) {
      if (s.che === 'tasto') { disegnaGlifo(c, o.glifo!, e.glifo, s.x, s.y, trema + v.i, si); continue; }
      const col = s.che === 'icona' ? e.stile.colore : o.esito === 'no' ? e.coloreNo || COLORI_ESITO.no : e.coloreSi || COLORI_ESITO.si;
      g.save(); g.translate(s.x, s.y); icona(g, s.che === 'icona' ? o.icona! : o.esito === 'no' ? 'croce' : 'spunta', s.lato, col, s.che === 'icona' ? 4 : s.lato * 0.085, trema + v.i); g.restore();
    }
    scrivi(c, v.t, e.stile, v.allinea === 'centro' ? v.r.x : v.tx, v.ty, v.allinea === 'centro' ? larga : v.t.w, v.allinea, { seme: e.seme });
    if (v.n) scrivi(c, v.n, sn, v.allinea === 'centro' ? v.r.x : v.tx, v.ty + v.t.h, v.allinea === 'centro' ? larga : v.n.w, v.allinea);
    g.restore(); g.globalAlpha = a;
  });
}

// ── Adesivi e disegni ───────────────────────────────────────────────────────────────────────────────────────

const bordati = new WeakMap<object, Map<string, Tela>>();

/** Quanto sono aperte le ali di una farfalla in questo momento: qualche battito, una pausa, poi ancora. Le altre cose restano larghe uguali. */
export function ali(c: Contesto, chiave: string | null, seme: number): number {
  if (!c.animato || !c.vivo || !chiave || !ALATE.has(chiave)) return 1; const t = c.tempo + (seme % 13) * 0.31, giro = t % 3.1; return giro > 2.2 ? 1 : 0.2 + 0.8 * Math.abs(Math.cos(giro * ((Math.PI * 4) / 2.2)));
}
const ALATE: ReadonlySet<string> = new Set(['farfalla', 'farfalla-tratti', 'ape', 'coccinella']);

const tinti = new WeakMap<object, Map<string, Tela>>();
/** L'immagine tutta di un colore, con le sue trasparenze. */
function tinto(img: Immagine, colore: string): Tela {
  let m = tinti.get(img); if (!m) { m = new Map(); tinti.set(img, m); } let t = m.get(colore); if (t) return t;
  const k = Math.min(1, 1600 / Math.max(img.width, img.height)), q = creaTela(img.width * k, img.height * k); q.g.imageSmoothingQuality = 'high'; q.g.drawImage(img, 0, 0, q.tela.width, q.tela.height); q.g.globalCompositeOperation = 'source-in'; q.g.fillStyle = colore; q.g.fillRect(0, 0, q.tela.width, q.tela.height); t = q.tela; if (m.size > 3) m.clear(); m.set(colore, t); return t;
}
function adesivo(c: Contesto, e: ElAdesivo): void {
  const { g } = c;
  g.save();
  if (e.risorsa) {
    const img = c.risorse.immagine(e.risorsa);
    if (!img) { if (!c.finale) { g.strokeStyle = 'rgba(165,168,255,.6)'; g.lineWidth = 2; g.setLineDash([8, 8]); g.strokeRect(-e.w / 2, -e.h / 2, e.w, e.h); } g.restore(); return; }
    const k = Math.min(e.w / img.width, e.h / img.height), w = img.width * k, h = img.height * k;
    if (e.bordo > 0) {
      const res = Math.min(1, 700 / Math.max(img.width, img.height)), b = (e.bordo / k) * res, chiave = `${b.toFixed(1)}`;
      let m = bordati.get(img); if (!m) { m = new Map(); bordati.set(img, m); }
      let t = m.get(chiave);
      if (!t) { const q = creaTela(img.width * res + 2 * b + 4, img.height * res + 2 * b + 4), iw = img.width * res, ih = img.height * res; for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; q.g.drawImage(img, b + 2 + Math.cos(a) * b, b + 2 + Math.sin(a) * b, iw, ih); } q.g.globalCompositeOperation = 'source-in'; q.g.fillStyle = '#fff'; q.g.fillRect(0, 0, q.tela.width, q.tela.height); q.g.globalCompositeOperation = 'source-over'; t = q.tela; if (m.size > 3) m.clear(); m.set(chiave, t); }
      const kw = (t.width / res) * k, kh = (t.height / res) * k;
      if (e.ombra > 0) { g.shadowColor = `rgba(4,7,18,${0.5 * (e.ombra / 100)})`; g.shadowBlur = 16 * c.k; g.shadowOffsetY = 5 * c.k; }
      g.drawImage(t, -kw / 2, -kh / 2, kw, kh); g.shadowColor = 'transparent';
    } else if (e.ombra > 0) { g.shadowColor = `rgba(4,7,18,${0.55 * (e.ombra / 100)})`; g.shadowBlur = 18 * c.k; g.shadowOffsetY = 6 * c.k; }
    g.imageSmoothingQuality = 'high'; g.drawImage(e.tinta ? tinto(img, e.tinta) : img, -w / 2, -h / 2, w, h);
  } else {
    const v = voceDisegno(e.disegno), kx = (e.w / 100) * ali(c, e.disegno, e.seme), ky = e.h / 100, seme = semeOra(c, e.seme, e.anima === 'tremolio'), sv = c.svelo ?? 1, spesso = e.spessore * Math.min(1, (v?.sottile ?? 1) * Math.max(1, Math.max(e.w, e.h) / 200)); // in grande i giri sono lontani, e la linea torna piena
    if (v) {
      const P = (l: string): { punti: Punto[]; chiuso: boolean }[] => percorso(l, e.seme).map((p) => ({ chiuso: p.chiuso, punti: p.punti.map((q) => ({ x: (q.x - 50) * kx, y: (q.y - 50) * ky })) }));
      if (e.ombra > 0) { g.shadowColor = `rgba(4,7,18,${0.55 * (e.ombra / 100)})`; g.shadowBlur = 14 * c.k; g.shadowOffsetY = 4 * c.k; }
      if (e.bordo > 0) { g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineJoin = 'round'; g.lineCap = 'round'; g.lineWidth = spesso + e.bordo * 2; for (const l of [...v.linee, ...(v.pieni ?? [])]) for (const p of P(l)) { g.beginPath(); tracciaMorbida(g, p.punti, p.chiuso); g.stroke(); if (p.chiuso) g.fill(); } g.shadowColor = 'transparent'; }
      if (sv < 1) { const l = v.linee.flatMap((x) => P(x).map((p) => (p.chiuso ? [...p.punti, p.punti[0]!] : p.punti))); g.save(); if (e.riempi) { g.globalAlpha *= limita((sv - 0.6) / 0.4, 0, 1); adesivo({ ...c, svelo: undefined }, { ...e, spessore: 0.01 }); } g.restore(); svela({ ...c, svelo: undefined }, l, spesso * 3 + 10, sv, (d) => adesivo(d, { ...e, riempi: '' })); g.restore(); return; }
      if (e.riempi) { g.fillStyle = e.riempi; for (const l of v.pieni ?? v.linee) for (const p of P(l)) if (p.chiuso) { g.beginPath(); traccia(g, p.punti, true); g.fill(); } g.shadowColor = 'transparent'; }
      for (const l of v.linee) for (const p of P(l)) segno(g, p.punti, { colore: e.colore, spessore: spesso, tremolio: 16, seme, chiusa: p.chiuso, punte: 0.35, varia: 0.35 });
    }
  }
  g.restore();
}

function poligonoTratto(t: Tratto): Punto[] {
  const p: Punto[] = [], q: number[] = [];
  for (let i = 0; i + 2 < t.punti.length; i += 3) { p.push({ x: t.punti[i]!, y: t.punti[i + 1]! }); q.push(t.punti[i + 2]!); }
  if (p.length === 1) return cerchioMano(p[0]!.x, p[0]!.y, t.spessore / 2, t.spessore / 2, 3, 1);
  const l = ammorbidisci(p, 2), fisso = t.strumento === 'pennarello' || t.strumento === 'evidenziatore' || t.strumento === 'gomma';
  return striscia(l, (_, i) => (fisso ? t.spessore : t.spessore * (0.32 + 0.95 * (q[Math.min(q.length - 1, i)] ?? 0.5))));
}

function tratto(g: Pennello, t: Tratto): void {
  g.save();
  g.globalAlpha = t.opacita; g.fillStyle = t.colore;
  if (t.strumento === 'gomma') { g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1; } else if (t.strumento === 'evidenziatore') g.globalAlpha = t.opacita * 0.42;
  const p = poligonoTratto(t);
  g.beginPath(); traccia(g, p, true); g.fill();
  if (t.strumento !== 'evidenziatore' && t.punti.length >= 6) { const n = t.punti.length; for (const i of [0, n - 3]) { g.beginPath(); g.arc(t.punti[i]!, t.punti[i + 1]!, (t.spessore / 2) * (t.strumento === 'penna' || t.strumento === 'matita' ? 0.32 + 0.95 * t.punti[i + 2]! : 1), 0, Math.PI * 2); g.fill(); } }
  g.restore();
}

export function riquadroTratti(ts: readonly Tratto[]): Rett {
  const p: Punto[] = [];
  let m = 0;
  for (const t of ts) { if (t.strumento === 'gomma') continue; m = Math.max(m, t.spessore); for (let i = 0; i + 2 < t.punti.length; i += 3) p.push({ x: t.punti[i]!, y: t.punti[i + 1]! }); }
  const r = riquadroDi(p);
  return { x: r.x - m, y: r.y - m, w: r.w + 2 * m, h: r.h + 2 * m };
}

const fogli = new WeakMap<object, { k: number; tela: Tela; r: Rett }>();
function disegnoLibero(c: Contesto, e: ElDisegno): void {
  if (!e.tratti.length) return;
  const { g } = c;
  if (!e.tratti.some((t) => t.strumento === 'gomma' || t.strumento === 'matita')) { for (const t of e.tratti) tratto(g, t); return; }
  const k = Math.min(3, c.k * e.scala);
  let f = fogli.get(e.tratti);
  if (!f || Math.abs(f.k - k) > 0.01) {
    const r = riquadroTratti(e.tratti), q = creaTela(r.w * k, r.h * k), base = (h: Pennello): void => h.setTransform(k, 0, 0, k, -r.x * k, -r.y * k);
    base(q.g);
    for (const t of e.tratti) {
      if (t.strumento !== 'matita') { tratto(q.g, t); continue; }
      const m = creaTela(q.tela.width, q.tela.height); base(m.g); tratto(m.g, t);
      const p = m.g.createPattern(tramaGesso(), 'repeat'); if (p) { p.setTransform(new DOMMatrix([0.4, 0, 0, 0.4, 0, 0])); m.g.globalCompositeOperation = 'destination-out'; m.g.globalAlpha = 0.72; m.g.fillStyle = p; m.g.fillRect(r.x, r.y, r.w, r.h); }
      q.g.setTransform(1, 0, 0, 1, 0, 0); q.g.drawImage(m.tela, 0, 0); base(q.g); m.tela.width = 0;
    }
    f = { k, tela: q.tela, r }; fogli.set(e.tratti, f);
  }
  g.drawImage(f.tela, f.r.x, f.r.y, f.r.w, f.r.h);
}

// ── Biglietti e fumetti ─────────────────────────────────────────────────────────────────────────────────────

/** Le righe di un biglietto con le caselle: ognuna sa se è spuntata e a che altezza sta. */
export function righeCaselle(e: ElNota): { x0: number; w: number; l: number; righe: { casella: boolean; fatta: boolean; t: Composto; y: number }[] } {
  const px = e.w * (e.carta === 'righe' ? 0.09 : e.carta === 'etichetta' ? 0.14 : 0.07) + 6, x0 = -e.w / 2 + px + (e.carta === 'righe' ? Math.min(62, e.w * 0.15) - 14 : e.carta === 'etichetta' ? e.h * 0.16 : 0), w = e.w / 2 - px * 0.8 - x0, l = e.stile.corpo * 0.62;
  const righe = !e.caselle ? [] : e.testo.split('\n').map((r) => { const m = /^\s*\[( |x|X)\]\s?(.*)$/.exec(r); return { casella: !!m, fatta: !!m && m[1] !== ' ', t: componi(m ? m[2]! : r, e.stile, w - (m ? l * 1.6 : 0)), y: 0 }; });
  let y = -righe.reduce((s, r) => s + r.t.h, 0) / 2; for (const r of righe) { r.y = y; y += r.t.h; }
  return { x0, w, l, righe };
}
function nota(c: Contesto, e: ElNota): void {
  carta(c, e.carta, e.w, e.h, e.colore, e.seme, { nastro: e.nastro });
  const { x0, w, l, righe } = righeCaselle(e);
  if (!e.caselle) { const t = componi(e.testo, e.stile, w); scrivi(c, t, e.stile, x0, -t.h / 2, w, e.allinea, { seme: e.seme }); return; }
  for (const r of righe) {
    const y = r.y;
    if (r.casella) { const cy = y + r.t.passo / 2; segno(c.g, [{ x: x0, y: cy - l / 2 }, { x: x0 + l, y: cy - l / 2 }, { x: x0 + l, y: cy + l / 2 }, { x: x0, y: cy + l / 2 }], { colore: e.stile.colore, spessore: 2.4, tremolio: 26, seme: e.seme + y, chiusa: true }); if (r.fatta) segno(c.g, [{ x: x0 + l * 0.12, y: cy }, { x: x0 + l * 0.42, y: cy + l * 0.34 }, { x: x0 + l * 1.12, y: cy - l * 0.62 }], { colore: e.stile.colore, spessore: 3.4, tremolio: 12, seme: e.seme, punte: 0.6 }); }
    scrivi(c, r.t, e.stile, x0 + (r.casella ? l * 1.6 : 0), y, w - (r.casella ? l * 1.6 : 0), r.casella ? 'sinistra' : e.allinea);
  }
}

function fumetto(c: Contesto, e: ElFumetto): void {
  const { g } = c, x = e.w / 2, y = e.h / 2, p = new Path2D(), q = casuale(e.seme), a = Math.atan2(e.coda.y / y, e.coda.x / x), lontana = Math.hypot(e.coda.x / x, e.coda.y / y) > 1.08;
  if (e.forma === 'didascalia') p.rect(-x, -y, e.w, e.h);
  else if (e.forma === 'grido') { const n = 22; for (let i = 0; i < n * 2; i++) { const t = (i / (n * 2)) * Math.PI * 2, k = i % 2 ? 0.86 : 1.1 + q() * 0.22, u = { x: Math.cos(t) * x * k, y: Math.sin(t) * y * k }; if (lontana && Math.abs(Math.atan2(Math.sin(t - a), Math.cos(t - a))) < Math.PI / (n * 2) + 0.02 && i % 2 === 0) p.lineTo(e.coda.x, e.coda.y); else if (i) p.lineTo(u.x, u.y); else p.moveTo(u.x, u.y); } p.closePath(); } else if (e.forma === 'pensiero') { const n = Math.max(8, Math.round((x + y) / 34)); for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2, t2 = ((i + 1) / n) * Math.PI * 2, b = { x: Math.cos(t2) * x * 0.92, y: Math.sin(t2) * y * 0.9 }, m = (t + t2) / 2; if (!i) p.moveTo(x * 0.92, 0); p.quadraticCurveTo(Math.cos(m) * x * 1.26, Math.sin(m) * y * 1.32, b.x, b.y); } p.closePath(); } else {
    // Ovale morbido con la coda che esce dal bordo
    const n = 72, s = 2.5, apre = 0.17, punto = (t: number): Punto => ({ x: Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** (2 / s) * x, y: Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** (2 / s) * y });
    for (let i = 0; i <= n; i++) { const t = a + apre + (i / n) * (Math.PI * 2 - apre * 2), u = punto(t); if (i) p.lineTo(u.x, u.y); else p.moveTo(u.x, u.y); }
    if (lontana) { const u = punto(a), v = punto(a - apre), z = punto(a + apre); p.quadraticCurveTo(tra(v.x, u.x, 0.6), tra(v.y, u.y, 0.6), e.coda.x, e.coda.y); p.quadraticCurveTo(tra(z.x, u.x, 0.2), tra(z.y, u.y, 0.2), z.x, z.y); }
    p.closePath();
  }
  g.save(); g.lineJoin = 'round'; g.fillStyle = e.colore; g.strokeStyle = e.coloreBordo; g.lineWidth = e.bordo;
  if (e.forma === 'pensiero' && lontana) for (const [k, r] of [[0.45, 15], [0.72, 10], [0.94, 6]] as const) { const b = { x: Math.cos(a) * x, y: Math.sin(a) * y }; g.beginPath(); g.arc(tra(b.x, e.coda.x, k), tra(b.y, e.coda.y, k), r, 0, Math.PI * 2); g.fill(); if (e.bordo) g.stroke(); }
  if (e.bordo) g.stroke(p);
  g.fill(p); g.restore();
  const w = e.w * (e.forma === 'didascalia' ? 0.92 : e.forma === 'parlato' ? 0.84 : 0.72), t = componi(e.testo, e.stile, w);
  scrivi(c, t, e.stile, -w / 2, -t.h / 2, w, e.forma === 'didascalia' ? 'sinistra' : 'centro', { seme: e.seme });
}

// ── Interfaccia di gioco ────────────────────────────────────────────────────────────────────────────────────

// Sette segmenti: a sopra, b e c a destra, d sotto, e ed f a sinistra, g in mezzo
const LCD: Readonly<Record<string, string>> = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g' };
const passoLcd = (x: string): number => (LCD[x] ? 0.72 : x === "'" || x === '’' ? 0.3 : x === ' ' ? 0.42 : 0.28);
const larghezzaLcd = (testo: string, h: number): number => Math.max(h * 0.5, [...testo].reduce((s, x) => s + passoLcd(x) * h, 0) - h * 0.16);
/** La data arancione che le compatte stampavano nell'angolo. */
function cifreLcd(g: Pennello, testo: string, x: number, y: number, h: number, colore: string): void {
  g.save(); g.fillStyle = colore; const w = h * 0.52, s = h * 0.115, i = s * 0.16, m = h / 2;
  const o = (a: number, b: number, l: number): void => { g.beginPath(); g.moveTo(a + i, b); g.lineTo(a + s / 2 + i, b - s / 2); g.lineTo(a + l - s / 2 - i, b - s / 2); g.lineTo(a + l - i, b); g.lineTo(a + l - s / 2 - i, b + s / 2); g.lineTo(a + s / 2 + i, b + s / 2); g.closePath(); g.fill(); }, v = (a: number, b: number, l: number): void => { g.beginPath(); g.moveTo(a, b + i); g.lineTo(a + s / 2, b + s / 2 + i); g.lineTo(a + s / 2, b + l - s / 2 - i); g.lineTo(a, b + l - i); g.lineTo(a - s / 2, b + l - s / 2 - i); g.lineTo(a - s / 2, b + s / 2 + i); g.closePath(); g.fill(); };
  for (const c of testo) {
    const q = LCD[c]; if (q) { const x0 = x + s / 2, x1 = x + w - s / 2, y0 = y + s / 2, y1 = y + h - s / 2; if (q.includes('a')) o(x0, y0, w - s); if (q.includes('g')) o(x0, y + m, w - s); if (q.includes('d')) o(x0, y1, w - s); if (q.includes('f')) v(x0, y0, m - s / 2); if (q.includes('b')) v(x1, y0, m - s / 2); if (q.includes('e')) v(x0, y + m, m - s / 2); if (q.includes('c')) v(x1, y + m, m - s / 2); } else if (c === "'" || c === '’') { g.beginPath(); g.moveTo(x + s * 0.4, y); g.lineTo(x + s * 1.4, y); g.lineTo(x + s * 0.8, y + h * 0.27); g.lineTo(x, y + h * 0.27); g.closePath(); g.fill(); } else if (c === ':') for (const z of [0.3, 0.7]) g.fillRect(x, y + h * z - s / 2, s, s); else if (c === '.' || c === ',') g.fillRect(x, y + h - s, s, s); else if (c === '/') { g.beginPath(); g.moveTo(x + s, y); g.lineTo(x + s * 1.8, y); g.lineTo(x + s * 0.8, y + h); g.lineTo(x, y + h); g.closePath(); g.fill(); }
    x += passoLcd(c) * h;
  }
  g.restore();
}

interface MisuraHud { t: Composto; d: Composto | null; sd: StileTesto; w: number; h: number; lato: number }
function misuraHud(e: ElHud): MisuraHud {
  const k = e.stile.corpo, sd = piccolo(e.stile, e.componente === 'obiettivo' ? 0.74 : 0.78, { colore: e.componente === 'obiettivo' ? e.colore : e.stile.colore });
  const largo = e.componente === 'obiettivo' ? e.w : 0, t = componi(e.testo, e.stile, largo), d = e.dettaglio ? componi(e.dettaglio, sd, largo) : null;
  switch (e.componente) {
    case 'spirale': { const L = k * 5.6 * (e.w / 520); return { t, d, sd, w: L, h: L, lato: L }; }
    case 'indicatore': { const L = k * 2.3; return { t, d, sd, w: Math.max(L, t.w), h: L * 1.35 + (e.testo ? t.h : 0), lato: L }; }
    case 'avviso': { const L = k * 3.1; return { t, d, sd, w: L + k * 0.75 + Math.max(t.w, d?.w ?? 0), h: Math.max(L, t.h + (d?.h ?? 0)), lato: L }; }
    case 'obiettivo': return { t, d, sd, w: Math.max(t.w, d?.w ?? 0, k * 5) + k * 1.9, h: t.h + (d?.h ?? 0) + k * 0.7, lato: k * 1.35 };
    case 'datario': { const w = larghezzaLcd(e.testo, k * 1.15); return { t, d: null, sd, w, h: k * 1.15, lato: k * 1.15 }; }
    default: { const L = k * 1.75; return { t, d, sd, w: L + k * 0.55 + Math.max(t.w, d?.w ?? 0), h: Math.max(L, t.h + (d?.h ?? 0)), lato: L }; }
  }
}

function hud(c: Contesto, e: ElHud): void {
  const { g } = c, m = misuraHud(e), x0 = -m.w / 2, y0 = -m.h / 2, seme = semeOra(c, e.seme, e.anima === 'tremolio'), sp = Math.max(2.4, e.stile.corpo * 0.1);
  g.save();
  const ombreggia = (): void => { g.shadowColor = 'rgba(5,7,15,.45)'; g.shadowBlur = 8 * c.k; };
  if (e.componente === 'datario') { g.shadowColor = conAlfa(e.colore, 0.85); g.shadowBlur = m.lato * 0.24 * c.k; cifreLcd(g, e.testo, x0, y0, m.lato, e.colore); } else if (e.componente === 'spirale') {
    const R = m.lato / 2, giri = 3.6, l = spirale(0, 0, R * 0.05, R * 0.95, giri, e.seme, 0.88), v = limita(c.animato ? (e.valore + c.tempo * 0.03) % 1 : e.valore, 0, 1), i = Math.round(v * (l.length - 1)), p = l[i]!, f = l[l.length - 1]!;
    ombreggia(); segno(g, l, { colore: e.colore, spessore: sp * 1.75, tremolio: 6, seme, punte: 0.4, varia: 0.25 }); g.shadowColor = 'transparent';
    g.fillStyle = '#9aa1b5'; g.strokeStyle = '#ffffff'; g.lineWidth = 2.4; g.beginPath(); g.arc(p.x, p.y, R * 0.075, 0, Math.PI * 2); g.fill(); g.stroke();
    const z = R * 0.14; for (const s of [1, -1]) segno(g, [{ x: f.x - z, y: f.y - z * s }, { x: f.x + z, y: f.y + z * s }], { colore: '#e0474f', spessore: sp * 1.3, tremolio: 14, seme: seme + s, punte: 0.6 });
  } else if (e.componente === 'indicatore') {
    const L = m.lato, cy = y0 + L / 2;
    g.fillStyle = 'rgba(11,15,28,.42)'; g.beginPath(); g.arc(0, cy, L * 0.46, 0, Math.PI * 2); g.fill();
    ombreggia(); segno(g, cerchioMano(0, cy, L * 0.46, L * 0.46, seme, 1.12), { colore: e.colore, spessore: sp, tremolio: 14, seme }); segno(g, [{ x: -L * 0.13, y: cy + L * 0.56 }, { x: 0, y: cy + L * 0.74 }, { x: L * 0.13, y: cy + L * 0.56 }], { colore: e.colore, spessore: sp, tremolio: 8, seme, punte: 0.4 }); g.shadowColor = 'transparent';
    g.save(); g.translate(0, cy); icona(g, e.icona, L * 0.56, e.colore, sp * 0.85, seme); g.restore();
    if (e.testo) scrivi(c, m.t, e.stile, -m.t.w / 2, y0 + L * 1.35, m.t.w, 'centro');
  } else if (e.componente === 'obiettivo') {
    const k = e.stile.corpo, tx = x0 + k * 1.9; let y = y0;
    ombreggia(); g.save(); g.translate(x0 + k * 0.72, y0 + (m.d ? m.d.h / 2 : m.t.passo / 2)); icona(g, e.icona, m.lato, e.colore, sp * 0.8, seme); g.restore(); g.shadowColor = 'transparent';
    if (m.d) { scrivi(c, m.d, m.sd, tx, y, m.d.w, 'sinistra'); y += m.d.h; }
    scrivi(c, m.t, e.stile, tx, y, m.t.w, 'sinistra', { seme: e.seme }); y += m.t.h + k * 0.2;
    segno(g, [{ x: tx - 4, y }, { x: tx + m.t.w * 0.55, y: y - 3 }, { x: tx + Math.max(m.t.w, k * 5), y: y + 1 }], { colore: conAlfa(e.colore, 0.9), spessore: sp * 0.9, tremolio: 20, seme, punte: 0.9 });
  } else {
    ombreggia(); g.save(); g.translate(x0 + m.lato / 2, 0); g.scale(ali(c, e.icona, e.seme), 1); icona(g, e.icona, m.lato, e.colore, e.componente === 'avviso' ? sp * 1.25 : sp * 0.9, seme); g.restore(); g.shadowColor = 'transparent';
    const x = x0 + m.lato + e.stile.corpo * (e.componente === 'avviso' ? 0.75 : 0.55), h = m.t.h + (m.d?.h ?? 0);
    scrivi(c, m.t, e.stile, x, -h / 2, m.t.w, 'sinistra', { seme: e.seme }); if (m.d) scrivi(c, m.d, m.sd, x, -h / 2 + m.t.h, m.d.w, 'sinistra');
    if (e.componente === 'messaggio') { g.fillStyle = '#e0474f'; g.beginPath(); g.arc(x0 + m.lato * 0.94, -m.lato * 0.3, m.lato * 0.13, 0, Math.PI * 2); g.fill(); }
  }
  g.restore();
}

interface MisuraCapitolo { n: Composto | null; t: Composto; s: Composto | null; d: Composto | null; sd: StileTesto; w: number; h: number; aria: number }
function misuraCapitolo(e: ElCapitolo): MisuraCapitolo {
  const sd = piccolo(e.stilePiccolo, 0.8), st = e.variante === 'cinema' ? { ...e.stile, maiuscole: true } : e.stile, n = e.numero ? componi(e.numero, e.stilePiccolo, e.w) : null, t = componi(e.titolo, st, e.w), s = e.sottotitolo ? componi(e.sottotitolo, e.stilePiccolo, e.w) : null, d = e.dettaglio ? componi(e.dettaglio, sd, e.w) : null;
  const aria = e.decoro ? e.stile.corpo * (e.variante === 'luogo' ? 0.16 : 0.24) : e.stile.corpo * 0.08, w = Math.max(n?.w ?? 0, t.w, s?.w ?? 0, d?.w ?? 0, 120), h = (n ? n.h + aria : 0) + t.h + (s ? s.h + aria : 0) + (d ? d.h : 0);
  return { n, t, s, d, sd, w, h, aria };
}

function capitolo(c: Contesto, e: ElCapitolo): void {
  const { g } = c, m = misuraCapitolo(e), st = e.variante === 'cinema' ? { ...e.stile, maiuscole: true } : e.stile, x0 = -m.w / 2, al = e.allinea, seme = semeOra(c, e.seme, e.anima === 'tremolio');
  let y = -m.h / 2;
  if (e.variante === 'diario') { g.save(); g.rotate(-0.012); carta(c, 'strappata', m.w + e.stile.corpo * 1.5, m.h + e.stile.corpo * 0.9, '#e8dfd0', e.seme, { nastro: e.decoro }); g.restore(); }
  const riga = (yy: number, larga: number): void => { const k = al === 'sinistra' ? x0 : al === 'destra' ? x0 + m.w - larga : -larga / 2; segno(g, [{ x: k, y: yy }, { x: k + larga * 0.5, y: yy - 2 }, { x: k + larga, y: yy }], { colore: conAlfa(e.stile.colore, 0.9), spessore: e.variante === 'luogo' ? e.stile.corpo * 0.055 : 2.2, tremolio: e.variante === 'luogo' ? 22 : 6, seme: seme + Math.round(yy), punte: 1 }); };
  if (m.n) { scrivi(c, m.n, e.stilePiccolo, x0, y, m.w, al); y += m.n.h + m.aria * 0.5; if (e.decoro && e.variante === 'cinema') riga(y, m.w * 0.24); y += m.aria * 0.5; }
  scrivi(c, m.t, st, x0, y, m.w, al, { seme: e.seme }); y += m.t.h;
  if (m.s) { y += m.aria * 0.5; if (e.decoro && e.variante !== 'diario') riga(y, e.variante === 'luogo' ? m.t.w * 1.02 : m.w * (e.variante === 'cinema' ? 0.24 : 0.12)); y += m.aria * 0.5; scrivi(c, m.s, e.stilePiccolo, x0, y, m.w, al); y += m.s.h; }
  if (m.d) scrivi(c, m.d, m.sd, x0, y, m.w, al);
}

function mirino(c: Contesto, e: ElMirino): void {
  const { g } = c, x = e.w / 2, y = e.h / 2, l = Math.min(e.w, e.h) * 0.09, S = e.spessore;
  const linea = (p: Punto[], sp = S, a = 1): void => segno(g, p, { colore: conAlfa(e.colore, a), spessore: sp, tremolio: e.aMano ? 26 : 0, seme: e.seme + Math.round(p[0]!.x), punte: e.aMano ? 0.4 : 0 });
  const st: StileTesto = { font: e.aMano ? 'patrick-hand-400' : 'share-tech-mono-400', corpo: Math.max(20, Math.min(e.w, e.h) * 0.032), colore: e.colore, spaziatura: 0.03, interlinea: 1.3, rinforzo: 0, maiuscole: false, corsivo: false, ombra: { attiva: true, colore: '#05070f', sfoca: 7, dx: 0, dy: 1 }, bordo: { spessore: 0, colore: '#000000' } };
  const testo = (t: string, px: number, py: number, al: Allineamento, s = st): Composto => { const q = componi(t, s); scrivi(c, q, s, al === 'sinistra' ? px : al === 'destra' ? px - q.w : px - q.w / 2, py - q.h / 2, q.w, 'sinistra'); return q; };
  g.save(); g.shadowColor = 'rgba(5,7,15,.35)'; g.shadowBlur = 5 * c.k;
  if (e.mostra.angoli) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) linea([{ x: a * (x - l), y: b * y }, { x: a * x, y: b * y }, { x: a * x, y: b * (y - l) }]);
  if (e.griglia === 'terzi' || e.griglia === 'aurea') { const k = e.griglia === 'terzi' ? 1 / 3 : 0.236; for (const s of [-k, k]) { linea([{ x: s * x, y: -y }, { x: s * x, y }], 1.3, 0.42); linea([{ x: -x, y: s * y }, { x, y: s * y }], 1.3, 0.42); } } else if (e.griglia === 'centro') { linea([{ x: -l * 0.6, y: 0 }, { x: l * 0.6, y: 0 }], 2, 0.8); linea([{ x: 0, y: -l * 0.6 }, { x: 0, y: l * 0.6 }], 2, 0.8); }
  const F = Math.min(e.w, e.h) * 0.085;
  for (const p of e.fuoco) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) linea([{ x: p.x + a * F * 0.45, y: p.y + b * F }, { x: p.x + a * F, y: p.y + b * F }, { x: p.x + a * F, y: p.y + b * F * 0.45 }], S * 0.8);
  g.restore();
  const m = l * 0.5 + st.corpo * 0.7;
  if (e.mostra.dati) testo([e.iso, e.tempo, e.diaframma].filter(Boolean).join('   '), -x + m, y - m, 'sinistra');
  if (e.mostra.data && e.data) testo(e.data, x - m, y - m, 'destra', { ...st, colore: '#ffb27a' });
  if (e.mostra.zoom) testo(e.zoom, 0, y - m, 'centro');
  if (e.etichetta) testo(e.etichetta, 0, -y + m, 'centro');
  if (e.registra) { const acceso = !c.animato || c.tempo % 1 < 0.6; g.fillStyle = conAlfa('#ff4a4f', acceso ? 1 : 0.25); g.beginPath(); g.arc(-x + m + st.corpo * 0.3, -y + m, st.corpo * 0.3, 0, Math.PI * 2); g.fill(); testo('REC', -x + m + st.corpo * 0.85, -y + m, 'sinistra'); }
  if (e.mostra.batteria) { const w = st.corpo * 1.8, h = st.corpo * 0.82, bx = x - m - w, by = -y + m - h / 2; g.strokeStyle = e.colore; g.lineWidth = 2.6; g.beginPath(); g.roundRect(bx, by, w, h, 4); g.stroke(); g.fillStyle = e.colore; g.fillRect(bx + w + 2, by + h * 0.28, 4, h * 0.44); g.fillStyle = e.batteria < 0.2 ? '#ff4a4f' : e.colore; g.fillRect(bx + 5, by + 5, Math.max(0, (w - 10) * limita(e.batteria, 0, 1)), h - 10); }
  if (e.mostra.esposizione) { const L = Math.min(e.h * 0.34, 300), ex = x - m * 0.9; for (let i = -6; i <= 6; i++) { const yy = (-i * L) / 12, q = i % 3 === 0; linea([{ x: ex - (q ? 16 : 9), y: yy }, { x: ex, y: yy }], q ? 2.6 : 1.6, 0.9); } const yy = (-limita(e.esposizione, -2, 2) / 2) * (L / 2); g.fillStyle = '#ffb27a'; g.beginPath(); g.moveTo(ex + 5, yy); g.lineTo(ex + 18, yy - 8); g.lineTo(ex + 18, yy + 8); g.closePath(); g.fill(); testo('+', ex - 8, -L / 2 - st.corpo * 0.8, 'centro'); testo('−', ex - 8, L / 2 + st.corpo * 0.8, 'centro'); }
}

/** La linea parte dal bordo destro, dove si vede solo la prima foto, e arriva a scoprire tutta la seconda. In un video lo fa una volta sola, lasciando il tempo di guardare all'inizio e alla fine. */
function passaDaSola(c: Contesto): number { const u = c.scena ? limita((c.scena.t / c.scena.durata - 0.14) / 0.6, 0, 1) : limita(((c.tempo % 6) - 0.8) / 3, 0, 1), q = u * u * (3 - 2 * u); return 1.12 - 1.24 * q; }
function confronto(c: Contesto, e: ElConfronto): void {
  const { g } = c, A = c.risorse.immagine(e.prima), B = c.risorse.immagine(e.dopo), x = e.w / 2, y = e.h / 2;
  const posa = (img: ReturnType<typeof c.risorse.immagine>, r: Rett, nome: string): void => {
    if (!img) { if (c.finale) return; g.fillStyle = '#222b47'; g.fillRect(r.x, r.y, r.w, r.h); const s: StileTesto = { ...e.stile, corpo: 30 }, t = componi(`Scegli la foto «${nome}»`, s, r.w * 0.8); scrivi(c, t, s, r.x, r.y + r.h / 2 - t.h / 2, r.w, 'centro'); return; }
    const k = Math.max(r.w / img.width, r.h / img.height), w = img.width * k, h = img.height * k;
    g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip(); g.imageSmoothingQuality = 'high'; g.drawImage(img, r.x + (r.w - w) / 2, r.y + (r.h - h) / 2, w, h); g.restore();
  };
  const tutto = centrato(e.w, e.h), taglio = c.animato && e.scorre && e.disposizione === 'divisa' ? passaDaSola(c) : c.animato && e.anima !== 'nessuna' ? 0.5 + 0.42 * Math.sin(c.tempo * 1.1) : e.taglio;
  let eti: [Punto, Punto] = [{ x: -x + 34, y: -y + 26 }, { x: x - 34, y: -y + 26 }];
  if (e.disposizione === 'affiancata') {
    const o = e.orientamento === 'orizzontale', s = 7;
    if (o) { posa(A, { x: -x, y: -y, w: e.w, h: y - s }, e.etichettaPrima); posa(B, { x: -x, y: s, w: e.w, h: y - s }, e.etichettaDopo); eti = [{ x: -x + 34, y: -y + 26 }, { x: -x + 34, y: s + 26 }]; } else { posa(A, { x: -x, y: -y, w: x - s, h: e.h }, e.etichettaPrima); posa(B, { x: s, y: -y, w: x - s, h: e.h }, e.etichettaDopo); eti = [{ x: -x + 34, y: -y + 26 }, { x: s + 34, y: -y + 26 }]; }
  } else if (e.disposizione === 'sovrapposta') {
    posa(B, tutto, e.etichettaDopo);
    const w = Math.min(e.w * 0.36, e.h * 0.42), h = w * 0.92, px = -x + w * 0.66, py = y - h * 0.86; g.save(); g.translate(px, py); g.rotate(-0.07); carta(c, 'liscia', w * 1.12, h * 1.28, '#f4efe6', e.seme); posa(A, { x: -w / 2, y: -h * 0.56, w, h }, e.etichettaPrima); g.restore(); eti = [{ x: px, y: py + h * 0.42 }, { x: x - 34, y: -y + 26 }];
  } else {
    const t = tra(-1, 1, taglio), s = e.orientamento === 'diagonale' ? 0.2 : 0, u = e.orientamento === 'orizzontale' ? [{ x: -x - 9, y: t * y }, { x: x + 9, y: t * y }] : [{ x: t * x + s * y, y: -y - 9 }, { x: t * x - s * y, y: y + 9 }];
    posa(A, tutto, e.etichettaPrima);
    g.save(); g.beginPath(); if (e.orientamento === 'orizzontale') g.rect(-x, t * y, e.w, y - t * y); else { g.moveTo(u[0]!.x, -y - 9); g.lineTo(x + 9, -y - 9); g.lineTo(x + 9, y + 9); g.lineTo(u[1]!.x, y + 9); g.closePath(); } g.clip(); posa(B, tutto, e.etichettaDopo); g.restore();
    const l = arco(u[0]!, u[1]!, 0, 40), taglia = (h: () => void): void => { g.save(); g.beginPath(); g.rect(-x, -y, e.w, e.h); g.clip(); h(); g.restore(); };
    taglia(() => {
      if (e.linea === 'sottile') segno(g, l, { colore: '#ffffff', spessore: 4, tremolio: 0, seme: 1 });
      else if (e.linea === 'mano') segno(g, l, { colore: '#ffffff', spessore: 6, tremolio: 40, seme: e.seme, passate: 2, segmenti: 2 });
      else if (e.linea === 'strappo') { segno(g, l, { colore: '#f7f3ea', spessore: 26, tremolio: 100, seme: e.seme, varia: 0.9, punte: 0 }); segno(g, l, { colore: '#ffffff', spessore: 12, tremolio: 100, seme: e.seme + 5, varia: 0.9, punte: 0 }); } else { soloBagliore(c, 'rgba(125,150,255,.95)', 34, (h) => { h.lineWidth = 12; h.strokeStyle = '#fff'; h.beginPath(); traccia(h, l); h.stroke(); }); for (let i = 0; i < 4; i++) segno(g, l.map((p) => ({ x: p.x + (i - 1.5) * 7, y: p.y })), { colore: conAlfa(i % 2 ? '#ffffff' : '#9db0ff', 0.8 - i * 0.12), spessore: 4 - i * 0.6, tremolio: 70, seme: e.seme + i }); }
    });
    if (e.linea === 'riavvolgi' || e.segni) { const p = l[20]!; g.save(); g.translate(p.x, p.y); g.fillStyle = 'rgba(11,15,34,.72)'; g.beginPath(); g.arc(0, 0, 46, 0, Math.PI * 2); g.fill(); segno(g, cerchioMano(0, 0, 46, 46, e.seme, 1.12), { colore: '#ffffff', spessore: 4, tremolio: 16, seme: e.seme }); g.translate(-3, 0); icona(g, 'riavvolgi', 46, '#ffffff', 3, e.seme); g.restore(); }
    if (e.orientamento === 'orizzontale') eti = [{ x: -x + 34, y: -y + 26 }, { x: -x + 34, y: t * y + 26 }];
  }
  if (e.mostraEtichette) {
    const metti = (testo: string, p: Punto, al: Allineamento): void => { if (!testo) return; const t = componi(testo, e.stile); scrivi(c, t, e.stile, al === 'sinistra' ? p.x : al === 'destra' ? p.x - t.w : p.x - t.w / 2, p.y, t.w, 'sinistra'); };
    metti(e.etichettaPrima, eti[0], e.disposizione === 'sovrapposta' ? 'centro' : 'sinistra'); metti(e.etichettaDopo, eti[1], eti[1].x > x * 0.5 ? 'destra' : 'sinistra');
  }
  if (e.segni) { const yy = y - 44, n = 9; segno(g, [{ x: -x + 60, y: yy }, { x: x - 60, y: yy }], { colore: 'rgba(255,255,255,.85)', spessore: 3, tremolio: 14, seme: e.seme }); for (let i = 0; i < n; i++) { const px = tra(-x + 60, x - 60, i / (n - 1)); segno(g, [{ x: px, y: yy - (i % 4 ? 8 : 15) }, { x: px, y: yy + (i % 4 ? 8 : 15) }], { colore: 'rgba(255,255,255,.85)', spessore: 2.6, tremolio: 10, seme: e.seme + i }); } const px = tra(-x + 60, x - 60, taglio); g.fillStyle = '#e0474f'; g.beginPath(); g.arc(px, yy, 11, 0, Math.PI * 2); g.fill(); }
}

function testo(c: Contesto, e: ElTesto): void {
  const t = componi(e.testo, e.stile, e.w), w = e.w || t.w;
  if (e.fondo !== 'nessuno') fondo(c, e.fondo, (e.w || t.w) + e.stile.corpo * 0.9, t.h + e.stile.corpo * 0.4, e.coloreFondo, e.opacitaFondo, e.seme);
  scrivi(c, t, e.stile, -w / 2, -t.h / 2, w, e.allinea, { seme: e.seme });
}

function frecciaLibera(c: Contesto, e: ElFreccia): void { disegnaLineaFreccia(c, percorsoFreccia(e.da, e.a, e.stile.curva, e.stile.forma), e.stile, semeOra(c, e.seme, e.anima === 'tremolio')); }
function glifo(c: Contesto, e: ElGlifo): void { disegnaGlifo(c, e.glifo, e.stile, 0, 0, semeOra(c, e.seme, e.anima === 'tremolio')); }

// ── Ingombri ────────────────────────────────────────────────────────────────────────────────────────────────

/** Riquadro dell'elemento nelle sue coordinate locali (prima di rotazione e scala). */
export function ingombro(e: Elemento, p: Pagina): Rett {
  switch (e.tipo) {
    case 'foto': return ingombroFoto(e);
    case 'prompt': return disponiPrompt(e).box;
    case 'etichetta': return misuraEtichetta(e).box;
    case 'testo': { const t = componi(e.testo, e.stile, e.w), k = e.fondo === 'nessuno' ? 0 : e.stile.corpo; return centrato(Math.max(24, (e.w || t.w) + k * 0.9), Math.max(24, t.h + k * 0.4)); }
    case 'dialogo': { const m = misuraDialogo(e); return centrato(m.w, m.h); }
    case 'scelta': { const m = misuraScelta(e); return centrato(m.w, m.h); }
    case 'glifo': return centrato(larghezzaGlifo(e.glifo, e.stile), e.stile.dimensione);
    case 'adesivo': return centrato(e.w, e.h);
    case 'disegno': return riquadroTratti(e.tratti);
    case 'freccia': { const r = riquadroDi(percorsoFreccia(e.da, e.a, e.stile.curva, e.stile.forma)), m = e.stile.grandezza * (e.stile.punta === 'triangolo' ? 1.1 : 0.7) + e.stile.spessore; return { x: r.x - m, y: r.y - m, w: r.w + 2 * m, h: r.h + 2 * m }; }
    case 'nota': return centrato(e.w, e.h);
    case 'fumetto': return centrato(e.w, e.h);
    case 'hud': { const m = misuraHud(e); return centrato(m.w, m.h); }
    case 'capitolo': { const m = misuraCapitolo(e), k = e.variante === 'diario' ? e.stile.corpo : 0; return centrato(m.w + k * 1.5, m.h + k * 0.9); }
    case 'mirino': return centrato(e.w, e.h);
    case 'confronto': return centrato(e.w, e.h);
    case 'overlay': return centrato(p.w, p.h);
    case 'soggetto': return { x: 0, y: 0, w: 0, h: 0 };
  }
}

/** Disegna il contenuto in coordinate locali. Foto, soggetti e overlay hanno il loro disegnatore in pagina.ts. */
export function disegnaContenuto(c: Contesto, e: Elemento): void {
  switch (e.tipo) {
    case 'prompt': prompt(c, e); break;
    case 'etichetta': etichetta(c, e); break;
    case 'testo': testo(c, e); break;
    case 'dialogo': dialogo(c, e); break;
    case 'scelta': scelta(c, e); break;
    case 'glifo': glifo(c, e); break;
    case 'adesivo': adesivo(c, e); break;
    case 'disegno': disegnoLibero(c, e); break;
    case 'freccia': frecciaLibera(c, e); break;
    case 'nota': nota(c, e); break;
    case 'fumetto': fumetto(c, e); break;
    case 'hud': hud(c, e); break;
    case 'capitolo': capitolo(c, e); break;
    case 'mirino': mirino(c, e); break;
    case 'confronto': confronto(c, e); break;
    default: break;
  }
}
