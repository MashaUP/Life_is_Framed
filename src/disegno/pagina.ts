// Il disegnatore della pagina: l'unico che mette insieme sfondo, foto, soggetti ed elementi. Lo usano editor, anteprime, miniature ed esportazione.
import type { Camera, ElFoto, ElSoggetto, Elemento, Pagina, Rett } from '../nucleo/tipi.ts';
import { durataDisegno } from '../modelli/comparse.ts';
import { sfondo } from './carta.ts';
import { disegnaSoggetto, fotoDi, matriceDi } from './contorno.ts';
import { disegnaOverlay } from './effetti.ts';
import { disegnaContenuto, ingombro } from './elementi.ts';
import { disegnaFoto, disegnaRitaglio, sagoma, sfondoFoto } from './foto.ts';
import { aParte } from './pennello.ts';
import type { Contesto, Fornitore, Pennello } from './tela.ts';

export interface OpzioniPagina {
  k: number;
  risorse: Fornitore;
  tempo?: number;
  animato?: boolean;
  finale?: boolean;
  /** Il risultato è un file: niente può restare a metà. */
  esatto?: boolean;
  /** Chiamata se qualcosa non è ancora pronto: vedi Contesto. */
  attende?: () => void;
  bozza?: boolean;
  senzaSfondo?: boolean;
  /** Disegna solo alcuni elementi (miniature, confronto prima/dopo). */
  solo?: (e: Elemento) => boolean;
  /** Dentro una storia: secondi dall'inizio della scena e quanto dura. Fa muovere la camera e comparire le cose. */
  scena?: { t: number; durata: number };
  /** La sola parte di pagina che si vede: vedi Contesto. */
  finestra?: Rett;
}

const piano = (p: number): number => p * p * (3 - 2 * p), fra = (v: number): number => Math.max(0, Math.min(1, v));
/** Dove guarda la camera quando è passata la parte «u» della scena: ingrandimento, e spostamento in frazioni della foto. */
export function mossa(c: Camera, u: number): { z: number; dx: number; dy: number } {
  const q = Math.max(0, Math.min(60, Number(c.quanto) || 0)) / 100, e = piano(fra(u)), v = q * (0.5 - e);
  switch (c.come) { case 'avvicina': return { z: 1 + q * e, dx: 0, dy: 0 }; case 'allontana': return { z: 1 + q * (1 - e), dx: 0, dy: 0 }; case 'destra': return { z: 1 + q, dx: v, dy: 0 }; case 'sinistra': return { z: 1 + q, dx: -v, dy: 0 }; case 'giu': return { z: 1 + q, dx: 0, dy: v }; case 'su': return { z: 1 + q, dx: 0, dy: -v }; case 'mano': { const t = u * 9.42; return { z: 1.03 + q * 0.12, dx: Math.sin(t * 1.3 + 0.6) * q * 0.05 + Math.sin(t * 3.1) * q * 0.014, dy: Math.cos(t * 1.1) * q * 0.045 + Math.sin(t * 2.7 + 1) * q * 0.014 }; } default: return { z: 1, dx: 0, dy: 0 }; }
}
/** Quanto si vede un elemento in questo momento, e quanto manca perché sia arrivato al suo posto. */
export function comparsa(e: Elemento, t: number, lungo = 0.7): { a: number; p: number } {
  const p = e.entrata ? fra((t - Math.max(0, e.entrata.dopo)) / lungo) : 1, via = e.uscita ? 1 - fra((t - Math.max(0, e.uscita.dopo)) / 0.5) : 1; return { a: (e.entrata && e.entrata.come !== 'scrive' && e.entrata.come !== 'disegna' ? p : p > 0 ? 1 : 0) * via, p };
}

/** Disegna la pagina con l'angolo in alto a sinistra nell'origine corrente della tela. */
export function disegnaPagina(g: Pennello, pagina: Pagina, o: OpzioniPagina): void {
  const c: Contesto = { g, k: o.k, pagina, risorse: o.risorse, tempo: o.tempo ?? 0, animato: o.animato ?? false, vivo: (o.animato ?? false) && !pagina.fermi, finale: o.finale ?? false, esatto: o.esatto ?? false, attende: o.attende, bozza: o.bozza ?? false, scena: o.scena, finestra: o.finestra };
  const cam = o.scena && pagina.camera && pagina.camera.come !== 'ferma' ? pagina.camera : null, base1 = cam ? pagina.elementi.find((e): e is ElFoto => e.tipo === 'foto' && e.principale && e.visibile) : undefined;
  g.save();
  g.scale(o.k, o.k);
  g.beginPath(); g.rect(0, 0, pagina.w, pagina.h); g.clip();
  if (cam) {
    // Con una foto principale si muove lei, con i contorni che le stanno addosso, e l'interfaccia resta ferma come in un gioco. Senza, si muove tutta la pagina
    const { z, dx, dy } = mossa(cam, o.scena!.t / Math.max(0.01, o.scena!.durata)), r = base1 ? { x: base1.x, y: base1.y, w: base1.w * base1.scala, h: base1.h * base1.scala } : { x: pagina.w / 2, y: pagina.h / 2, w: pagina.w, h: pagina.h }, punto = base1 ? centroSoggetti(pagina, base1) ?? r : r, x0 = cam.come === 'avvicina' || cam.come === 'allontana' ? punto.x : r.x, y0 = cam.come === 'avvicina' || cam.come === 'allontana' ? punto.y : r.y;
    const muovi = (h: Pennello): void => { h.translate(x0 + dx * r.w, y0 + dy * r.h); h.scale(z, z); h.translate(-x0, -y0); };
    if (base1) c.camera = (h) => { const m = matriceDi(base1); h.beginPath(); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { const px = (a * base1.w) / 2, py = (b * base1.h) / 2; h.lineTo(m[0] * px + m[2] * py + m[4], m[1] * px + m[3] * py + m[5]); } h.closePath(); h.clip(); muovi(h); }; else muovi(g);
  }
  if (!o.senzaSfondo) { sfondo(c, pagina.sfondo, pagina.w, pagina.h); if (pagina.sfondo.tipo === 'foto') sfondoFoto(c, pagina.sfondo); }
  const base = g.getTransform();
  for (const e of pagina.elementi) if (e.visibile && (!o.solo || o.solo(e))) { try { disegnaElemento(c, e); } catch (x) { saltato(e, x); g.setTransform(base); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.shadowColor = 'transparent'; } }
  g.restore();
}

const saltati = new Set<string>();
/** Un elemento rovinato si salta e si segnala una volta sola: il resto della scena si vede lo stesso. */
function saltato(e: Elemento, x: unknown): void { if (saltati.has(e.id)) return; saltati.add(e.id); if (typeof reportError === 'function') reportError(x); }

/** Il centro di ciò che si è scelto nella foto: è lì che si va avvicinandosi. */
function centroSoggetti(p: Pagina, f: ElFoto): { x: number; y: number } | null {
  const l = p.elementi.filter((e): e is ElSoggetto => e.tipo === 'soggetto' && e.foto === f.id && !!e.riquadro); if (!l.length || f.giri || f.specchio || f.rot) return null;
  const s = l.reduce((a, b) => (b.riquadro!.w * b.riquadro!.h > a.riquadro!.w * a.riquadro!.h ? b : a)), q = s.riquadro!, r = f.ritaglio, u = (q.x + q.w / 2 - r.x) / r.w, v = (q.y + q.h / 2 - r.y) / r.h;
  return { x: f.x + (fra(u) - 0.5) * f.w * f.scala, y: f.y + (fra(v) - 0.5) * f.h * f.scala };
}

function disegnaElemento(c: Contesto, e: Elemento): void {
  if (e.tipo === 'soggetto' || e.tipo === 'overlay' || (e.tipo === 'foto' && e.principale && c.camera)) {
    const { g } = c, v = c.scena && (e.entrata || e.uscita) ? comparsa(e, c.scena.t).a : 1; if (v <= 0) return;
    // Un contorno si traccia: la mano ci mette un po' più di una dissolvenza
    const q = c.scena && e.tipo === 'soggetto' && e.entrata?.come === 'disegna' ? comparsa(e, c.scena.t, durataDisegno(e)).p : 1;
    g.save(); g.globalAlpha *= v; if (e.tipo !== 'overlay') c.camera?.(g); if (e.tipo === 'soggetto') disegnaSoggetto(c, e, piano(q)); else if (e.tipo === 'overlay') disegnaOverlay(c, e); else posa(c, e); g.restore(); return;
  }
  const dietro = e.dietro ? c.pagina.elementi.find((s): s is ElSoggetto => s.tipo === 'soggetto' && s.id === e.dietro) : undefined, ma = dietro ? c.risorse.maschera(dietro.maschera) : null, foto = dietro ? fotoDi(c.pagina, dietro) : undefined;
  if (dietro && ma && foto && dietro.maschera) {
    // Dietro il soggetto: si disegna a parte e si toglie la sagoma, così la persona resta davanti alla scritta.
    const m = matriceDi(foto), id = dietro.maschera;
    aParte(c, (h) => posa({ ...c, g: h }, e), (h) => { h.globalCompositeOperation = 'destination-out'; h.globalAlpha = 1; h.shadowColor = 'transparent'; c.camera?.(h); h.transform(m[0], m[1], m[2], m[3], m[4], m[5]); disegnaRitaglio(h, sagoma(id, ma), foto); });
    return;
  }
  posa(c, e);
}

/** Le cose che una mano può tracciare un segno dopo l'altro; le altre si scoprono da sinistra a destra, come una scritta. */
const TRACCIATI: ReadonlySet<string> = new Set(['adesivo', 'freccia', 'prompt', 'etichetta']);
function posa(c: Contesto, e: Elemento): void {
  const { g } = c;
  g.save();
  let dy = 0, k = 1, a = 1;
  if (c.animato && e.anima !== 'nessuna') {
    const t = c.tempo + (e.seme % 10) * 0.37;
    if (e.anima === 'galleggia') dy = Math.sin(t * 1.7) * 8;
    else if (e.anima === 'pulsa') k = 1 + Math.sin(t * 2.6) * 0.035;
    else if (e.anima === 'lampeggia') a = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 3.2));
  }
  let scritto = 1, svelo: number | undefined;
  if (c.scena && (e.entrata || e.uscita)) {
    const come = e.entrata?.come, lungo = come === 'scrive' ? Math.max(0.8, Math.min(4, ('testo' in e && typeof e.testo === 'string' ? e.testo.length : 16) / 16)) : come === 'disegna' ? durataDisegno(e) : 0.7, v = comparsa(e, c.scena.t, lungo); if (v.a <= 0) { g.restore(); return; }
    a *= v.a; const q = piano(v.p); if (come === 'sale') dy += (1 - q) * 46; else if (come === 'cresce') k *= 0.72 + 0.28 * (q + Math.sin(v.p * Math.PI) * 0.16); else if (come === 'scrive') scritto = v.p; else if (come === 'disegna') { if (v.p < 1) { if (TRACCIATI.has(e.tipo) && !(e.tipo === 'adesivo' && e.risorsa)) svelo = v.p; else scritto = v.p; } }
  }
  g.globalAlpha *= e.opacita * a;
  if (e.tipo === 'etichetta') g.translate(e.x, e.y + dy); // rotazione e scala le applica solo al testo
  else { const m = matriceDi({ x: e.x, y: e.y + dy, rot: e.rot, scala: e.scala * k }); g.transform(m[0], m[1], m[2], m[3], m[4], m[5]); }
  if (scritto < 1) { const r = ingombro(e, c.pagina), aria = 30; g.beginPath(); g.rect(r.x - aria, r.y - aria, (r.w + aria * 2) * scritto, r.h + aria * 2); g.clip(); }
  if (e.tipo === 'foto') disegnaFoto(c, e); else disegnaContenuto({ ...c, svelo, k: c.k * (e.tipo === 'etichetta' ? 1 : e.scala) }, e);
  g.restore();
}
