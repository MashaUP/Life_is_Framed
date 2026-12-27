// Fotografie dentro la pagina: ritaglio, rotazione, regolazioni, cornici.
import { sfocaCampo, type Maschera } from '../maschere/maschera.ts';
import { mappaFuoco, regola, type Parte } from '../immagini/regola.ts';
import { conAlfa } from '../nucleo/colore.ts';
import { applica, inversa, per, ruota, scala, sposta, type Matrice } from '../nucleo/matrice.ts';
import { casuale } from '../nucleo/rumore.ts';
import { pennellataPiena, strappo } from '../nucleo/tratto.ts';
import type { ElFoto, ElSoggetto, Rett, StileTesto } from '../nucleo/tipi.ts';
import { senzaRegolazioni, stileTesto } from '../nucleo/valori.ts';
import { formaDi, nastro, ombraSotto, stendi } from './carta.ts';
import { segno, traccia } from './pennello.ts';
import { componi, scrivi } from './testo.ts';
import { creaTela, Memoria, pesoTela, type Contesto, type Immagine, type Pennello, type Tela } from './tela.ts';

/**
 * Dalla foto originale (0–1 su larghezza e altezza) al riquadro dell'elemento, centrato nell'origine.
 * Tiene conto di specchio, giri di 90° e ritaglio: è la stessa trasformazione per la foto, le maschere e i contorni.
 */
export function daFoto(f: Pick<ElFoto, 'w' | 'h' | 'giri' | 'specchio' | 'ritaglio'>): Matrice {
  let m: Matrice = [1, 0, 0, 1, 0, 0];
  if (f.specchio) m = per([-1, 0, 0, 1, 1, 0], m);
  if (f.giri === 1) m = per([0, 1, -1, 0, 1, 0], m); // 90° in senso orario
  else if (f.giri === 2) m = per([-1, 0, 0, -1, 1, 1], m);
  else if (f.giri === 3) m = per([0, -1, 1, 0, 0, 1], m);
  const r = f.ritaglio;
  return per(per(sposta(-f.w / 2, -f.h / 2), scala(f.w / r.w, f.h / r.h)), per(sposta(-r.x, -r.y), m));
}

/** Misure della foto dopo i giri di 90°. */
export const girata = (f: Pick<ElFoto, 'giri' | 'origine'>): { w: number; h: number } => (f.giri % 2 ? { w: f.origine.h, h: f.origine.w } : f.origine);

export function disegnaRitaglio(g: Pennello, img: Immagine, f: ElFoto): void {
  const m = daFoto(f);
  g.save();
  g.beginPath(); g.rect(-f.w / 2, -f.h / 2, f.w, f.h); g.clip();
  g.transform(m[0], m[1], m[2], m[3], m[4], m[5]);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, 1, 1);
  g.restore();
}

const pronte = new Memoria<Tela>(26_000_000, (t) => { t.width = 0; });
export const liberaFoto = (): void => { pronte.svuota(); pezzi.svuota(); };

/** Maschera come immagine bianca trasparente, per ritagliare e coprire. */
const sagome = new Memoria<Tela>(12_000_000, (t) => { t.width = 0; });
export function sagoma(id: string, m: Maschera): Tela {
  return sagome.prendi(id, () => {
    const { tela, g } = creaTela(m.w, m.h), d = g.createImageData(m.w, m.h);
    for (let i = 0; i < m.dati.length; i++) { const j = i * 4; d.data[j] = d.data[j + 1] = d.data[j + 2] = 255; d.data[j + 3] = m.dati[i]!; }
    g.putImageData(d, 0, 0);
    return tela;
  }, pesoTela);
}

/** Dove la foto è a fuoco: 1 nitida, 0 sfocata, alle misure date. */
function fuoco(c: Contesto, f: ElFoto, w: number, h: number, parte: Parte = { x: 0, y: 0, w, h }): Float32Array | null {
  const r = f.regolazioni;
  if (r.sfocatura <= 0) return null;
  if (r.sfocaturaModo !== 'soggetti') return mappaFuoco(w, h, r, parte);
  const scelti = c.pagina.elementi.filter((e): e is ElSoggetto => e.tipo === 'soggetto' && e.foto === f.id && !!e.maschera && (!r.fuocoSoggetti.length || r.fuocoSoggetti.includes(e.id)));
  if (!scelti.length) return mappaFuoco(w, h, { ...r, sfocaturaModo: 'radiale' }, parte);
  const { tela, g } = creaTela(w, h);
  g.setTransform(parte.w / f.w, 0, 0, parte.h / f.h, parte.w / 2 - parte.x, parte.h / 2 - parte.y);
  for (const s of scelti) { const m = c.risorse.maschera(s.maschera); if (m) disegnaRitaglio(g, sagoma(s.maschera!, m), f); }
  g.setTransform(1, 0, 0, 1, 0, 0);
  const d = g.getImageData(0, 0, w, h).data, q = new Float32Array(w * h);
  for (let i = 0; i < q.length; i++) q[i] = d[i * 4 + 3]! / 255;
  tela.width = 0;
  return sfocaCampo(q, w, h, Math.max(1, Math.round((parte.w / f.w) * 1.6)));
}

/** Gradini di risoluzione dell'editor: zoomando non si rifanno i conti a ogni passo. */
const GRADINI = [240, 480, 760, 1120, 1600, 2048], BOZZA = 640;

/** Foto ritagliata e regolata, pronta da posare. In esportazione la misura è esatta, nell'editor va a gradini. */
export function fotoPronta(c: Contesto, f: ElFoto, img: Immagine): Tela {
  const o = girata(f), ow = Math.max(1, o.w * f.ritaglio.w), oh = Math.max(1, o.h * f.ritaglio.h), r = f.regolazioni, lungo = Math.max(ow, oh);
  // Mai più pixel di quelli che la foto ha davvero, né più di quelli che servono.
  const vera = Math.min(1, Math.max(img.width, img.height) / Math.max(f.origine.w, f.origine.h, 1)), serve = (f.w * f.scala * c.k) / ow;
  const gradino = (GRADINI.find((g) => g >= lungo * serve * 0.94) ?? lungo) / lungo, k = Math.min(vera, c.finale ? serve : c.bozza && !senzaRegolazioni(r) ? Math.min(gradino, BOZZA / lungo) : gradino);
  const w = Math.max(1, Math.min(Math.ceil(ow), Math.ceil(ow * k))), h = Math.max(1, Math.round((w * oh) / ow));
  const maschere = r.sfocatura > 0 && r.sfocaturaModo === 'soggetti' ? c.pagina.elementi.filter((e): e is ElSoggetto => e.tipo === 'soggetto' && e.foto === f.id).map((s) => s.id + (s.maschera ?? '')).join() : '';
  const chiave = JSON.stringify([f.risorsa, img.width, w, h, f.ritaglio, f.giri, f.specchio, r, maschere, r.grana ? f.seme : 0]);
  return pronte.prendi(chiave, () => {
    const { tela, g } = creaTela(w, h);
    g.setTransform(w / f.w, 0, 0, h / f.h, w / 2, h / 2);
    disegnaRitaglio(g, img, f);
    if (!senzaRegolazioni(r)) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      const d = g.getImageData(0, 0, w, h);
      regola({ w, h, dati: d.data }, r, { scala: w / f.w, fuoco: fuoco(c, f, w, h), seme: f.seme % 97 });
      g.putImageData(d, 0, 0);
    }
    return tela;
  }, pesoTela);
}

/** I pezzi di foto visti da vicino stanno per conto loro: spostandosi se ne fanno tanti, e non devono cacciare le foto intere. */
const pezzi = new Memoria<Tela>(9_000_000, (t) => { t.width = 0; });
interface Pezzo { tela: Tela; /** Dove va, nelle misure dell'elemento. */ x: number; y: number; w: number; h: number }
/**
 * Il pezzo di foto che si vede ingrandendo, con tutti i pixel che la foto ha lì. «fuori» = non se ne vede niente; null = la copia intera basta.
 * Le regolazioni che guardano intorno (sfocature, bagliori, pennellate) vogliono un po' di foto in più tutt'attorno: si calcola e poi si taglia.
 */
function pezzoVisto(c: Contesto, f: ElFoto): { x: number; y: number; w: number; h: number } | 'fuori' {
  const v = c.finestra!, m = inversa(per(sposta(f.x, f.y), per(ruota(f.rot), scala(f.scala)))), q = ([[0, 0], [1, 0], [1, 1], [0, 1]] as const).map(([a, b]) => applica(m, { x: v.x + a * v.w, y: v.y + b * v.h })), xs = q.map((p) => p.x), ys = q.map((p) => p.y);
  const x0 = Math.max(-f.w / 2, Math.min(...xs)), y0 = Math.max(-f.h / 2, Math.min(...ys)), x1 = Math.min(f.w / 2, Math.max(...xs)), y1 = Math.min(f.h / 2, Math.max(...ys)); return x1 - x0 < 0.5 || y1 - y0 < 0.5 ? 'fuori' : { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
function pezzoPronto(c: Contesto, f: ElFoto, img: Immagine, z: { x: number; y: number; w: number; h: number }): Pezzo {
  const r = f.regolazioni, liscia = senzaRegolazioni(r), densita = ((f.giri % 2 ? img.height : img.width) * f.ritaglio.w) / f.w, aria = liscia ? 1 : 12 + (r.sfocatura > 0 ? 30 : 0) + (r.bloom > 0 ? 36 : r.morbido > 0 ? 16 : 0);
  const s = Math.min(f.scala * c.k, densita, Math.sqrt(5e6 / ((z.w + 2 * aria) * (z.h + 2 * aria)))), W = Math.round(f.w * s), H = Math.round(f.h * s), X = Math.max(0, Math.floor((z.x - aria + f.w / 2) * s)), Y = Math.max(0, Math.floor((z.y - aria + f.h / 2) * s)), w = Math.max(1, Math.min(W, Math.ceil((z.x + z.w + aria + f.w / 2) * s)) - X), h = Math.max(1, Math.min(H, Math.ceil((z.y + z.h + aria + f.h / 2) * s)) - Y);
  const parte: Parte = { x: X, y: Y, w: W, h: H }, chi = r.sfocatura > 0 && r.sfocaturaModo === 'soggetti' ? c.pagina.elementi.flatMap((e) => (e.tipo === 'soggetto' && e.foto === f.id ? [e.id + (e.maschera ?? '')] : [])).join() : '';
  const tela = pezzi.prendi(JSON.stringify([f.risorsa, img.width, parte, w, h, f.ritaglio, f.giri, f.specchio, r, chi, r.grana ? f.seme : 0]), () => {
    const { tela: t, g } = creaTela(w, h); g.setTransform(W / f.w, 0, 0, H / f.h, W / 2 - X, H / 2 - Y); disegnaRitaglio(g, img, f);
    if (!liscia) { g.setTransform(1, 0, 0, 1, 0, 0); const d = g.getImageData(0, 0, w, h); regola({ w, h, dati: d.data }, r, { scala: W / f.w, fuoco: fuoco(c, f, w, h, parte), seme: f.seme % 97, parte }); g.putImageData(d, 0, 0); }
    return t;
  }, pesoTela);
  return { tela, x: (X / W - 0.5) * f.w, y: (Y / H - 0.5) * f.h, w: (w / W) * f.w, h: (h / H) * f.h };
}

/** Spazio occupato dalla cornice intorno alla foto: sinistra, sopra, destra, sotto. */
export function margini(f: ElFoto): [number, number, number, number] {
  const s = f.cornice.spessore, corto = Math.min(f.w, f.h), k = s / 26;
  switch (f.cornice.tipo) {
    case 'polaroid': return [corto * 0.06 * k, corto * 0.06 * k, corto * 0.06 * k, corto * 0.235 * k];
    case 'cartolina': return [s * 0.9, s * 0.9, s * 0.9, s * 0.9];
    case 'strappata': return [s * 0.45, s * 0.45, s * 0.45, s * 0.45];
    case 'pellicola': return [s * 0.2, s * 2, s * 0.2, s * 2];
    case 'pennello': return [s * 0.9, s * 0.9, s * 0.9, s * 0.9];
    case 'bordo-mano': return [s * 0.3, s * 0.3, s * 0.3, s * 0.3];
    case 'fumetto': return [s / 2, s / 2, s / 2, s / 2];
    default: return [0, 0, 0, 0];
  }
}

export function ingombroFoto(f: ElFoto): Rett {
  const [a, b, c, d] = margini(f);
  return { x: -f.w / 2 - a, y: -f.h / 2 - b, w: f.w + a + c, h: f.h + b + d };
}

/** Parallelogramma dei pannelli inclinati. */
function pannello(f: ElFoto): Path2D {
  const p = new Path2D(), s = Math.tan((f.inclina * Math.PI) / 180) * f.h * 0.5, x = f.w / 2, y = f.h / 2, a = Math.min(Math.abs(s), f.w * 0.4) * Math.sign(s);
  p.moveTo(-x + Math.max(0, a) * 2 - Math.max(0, a), -y); p.lineTo(x - Math.max(0, -a), -y); p.lineTo(x - Math.max(0, a), y); p.lineTo(-x + Math.max(0, -a), y); p.closePath();
  return p;
}

const nero = '#10131f';

export function disegnaFoto(c: Contesto, f: ElFoto): void {
  const { g } = c, co = f.cornice, r = ingombroFoto(f), z = c.finestra ? pezzoVisto(c, f) : null, img = z === 'fuori' ? null : c.risorse.immagine(f.risorsa), om = co.ombra / 100;
  const cx = r.x + r.w / 2, retta = new Path2D(); retta.rect(-f.w / 2, -f.h / 2, f.w, f.h);
  let ritaglio: Path2D = retta;
  g.save();
  // Sotto la foto
  if (co.tipo === 'polaroid' || co.tipo === 'cartolina') {
    const p = new Path2D();
    if (co.tipo === 'polaroid') p.roundRect(r.x, r.y, r.w, r.h, Math.min(f.w, f.h) * 0.012);
    else { const d = Math.max(7, co.spessore * 0.42), nx = Math.max(6, Math.round(r.w / (d * 2))), ny = Math.max(6, Math.round(r.h / (d * 2))); const lato = (x0: number, y0: number, x1: number, y1: number, n: number): void => { for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, a = Math.atan2(y1 - y0, x1 - x0); p.arc(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, (Math.hypot(x1 - x0, y1 - y0) / n) * 0.36, a + Math.PI, a, true); } }; p.moveTo(r.x, r.y); lato(r.x, r.y, r.x + r.w, r.y, nx); p.lineTo(r.x + r.w, r.y); lato(r.x + r.w, r.y, r.x + r.w, r.y + r.h, ny); p.lineTo(r.x + r.w, r.y + r.h); lato(r.x + r.w, r.y + r.h, r.x, r.y + r.h, nx); p.lineTo(r.x, r.y + r.h); lato(r.x, r.y + r.h, r.x, r.y, ny); p.closePath(); }
    ombraSotto(c, p, om);
    g.fillStyle = co.colore; g.fill(p);
    g.save(); g.clip(p); stendi(c, 'carta', 0.55, null, r.x, r.y, r.w, r.h);
    const s = g.createLinearGradient(r.x, r.y, r.x + r.w * 0.4, r.y + r.h); s.addColorStop(0, 'rgba(255,255,255,.3)'); s.addColorStop(1, 'rgba(90,70,45,.13)'); g.fillStyle = s; g.fillRect(r.x, r.y, r.w, r.h); g.restore();
  } else if (co.tipo === 'strappata') {
    const p = formaDi(strappo(r.w, r.h, f.seme, 1.1));
    ombraSotto(c, p, om); g.fillStyle = '#f7f3ea'; g.fill(p);
    ritaglio = formaDi(strappo(f.w - co.spessore * 0.2, f.h - co.spessore * 0.2, f.seme + 7, 1));
  } else if (co.tipo === 'pellicola') {
    const p = new Path2D(); p.rect(r.x, r.y, r.w, r.h); ombraSotto(c, p, om); g.fillStyle = nero; g.fill(p);
    const l = co.spessore * 0.72, passo = l * 1.7; g.fillStyle = conAlfa('#f3ead6', 0.92);
    for (let x = r.x + passo * 0.4; x < r.x + r.w - l; x += passo) for (const y of [r.y + co.spessore * 0.55, r.y + r.h - co.spessore * 0.55 - l * 0.8]) { g.beginPath(); g.roundRect(x, y, l, l * 0.8, l * 0.18); g.fill(); }
  } else if (co.tipo === 'fumetto') ritaglio = pannello(f); else if (co.tipo === 'pennello') {
    const p = new Path2D(); for (const x of pennellataPiena(r.w * 0.99, r.h, f.seme)) traccia(p, x, true);
    g.fillStyle = co.colore; g.fill(p);
  } else if (om > 0 && co.tipo !== 'nessuna') ombraSotto(c, retta, om);

  // La foto
  g.save(); g.clip(ritaglio);
  if (img) {
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    if (z && z !== 'fuori') { const q = pezzoPronto(c, f, img, z); g.drawImage(q.tela, q.x, q.y, q.w, q.h); } else g.drawImage(fotoPronta(c, f, img), -f.w / 2, -f.h / 2, f.w, f.h);
  } else if (z !== 'fuori' && (!c.finale || !f.risorsa)) segnaposto(c, f);
  g.restore();

  // Sopra la foto
  if (co.tipo === 'polaroid') { g.save(); g.clip(retta); g.strokeStyle = 'rgba(10,12,24,.45)'; g.lineWidth = 3; g.shadowColor = 'rgba(5,8,20,.6)'; g.shadowBlur = 9 * c.k; g.strokeRect(-f.w / 2 - 1, -f.h / 2 - 1, f.w + 2, f.h + 2); const s = g.createLinearGradient(-f.w / 2, -f.h / 2, f.w * 0.3, f.h / 2); s.addColorStop(0, 'rgba(255,255,255,.13)'); s.addColorStop(0.45, 'rgba(255,255,255,0)'); g.fillStyle = s; g.fillRect(-f.w / 2, -f.h / 2, f.w, f.h); g.restore(); }
  if (co.tipo === 'sottile') { const d = co.spessore; g.strokeStyle = co.colore; g.lineWidth = Math.max(1.5, d * 0.1); g.strokeRect(-f.w / 2 + d, -f.h / 2 + d, f.w - 2 * d, f.h - 2 * d); }
  // La tela ignora uno spessore zero e userebbe quello di prima
  if (co.tipo === 'fumetto' && co.spessore > 0) { g.strokeStyle = co.colore; g.lineWidth = co.spessore; g.lineJoin = 'miter'; g.stroke(ritaglio); }
  if (co.tipo === 'bordo-mano') { const x = f.w / 2, y = f.h / 2, l = [{ x: -x, y: -y }, { x, y: -y }, { x, y }, { x: -x, y }]; segno(g, l, { colore: co.colore, spessore: co.spessore * 0.24, tremolio: 46, seme: f.seme, chiusa: true, passate: 3, segmenti: 4 }); }
  if (co.tipo === 'angoli') { const l = Math.min(f.w, f.h) * 0.14, x = f.w / 2 + 5, y = f.h / 2 + 5; for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { const p = new Path2D(); p.moveTo(sx * x, sy * y); p.lineTo(sx * (x - l), sy * y); p.lineTo(sx * x, sy * (y - l)); p.closePath(); g.save(); g.shadowColor = 'rgba(4,7,18,.4)'; g.shadowBlur = 5 * c.k; g.fillStyle = co.colore; g.fill(p); g.restore(); g.save(); g.clip(p); stendi(c, 'carta', 0.9, null, -x, -y, 2 * x, 2 * y); g.restore(); } }
  if (co.tipo === 'nastro' || co.nastri > 0) {
    const q = casuale(f.seme + 31), n = co.tipo === 'nastro' ? Math.max(2, co.nastri || 4) : co.nastri, w = Math.max(64, Math.min(190, Math.min(r.w, r.h) * 0.27)), h = w * 0.27;
    const dove: [number, number, number][] = n === 1 ? [[cx, r.y, (q() - 0.5) * 8]] : [[r.x, r.y, -45], [r.x + r.w, r.y, 45], [r.x + r.w, r.y + r.h, -45], [r.x, r.y + r.h, 45]];
    for (const [i, [x, y, a]] of dove.slice(0, n).entries()) nastro(c, x, y, w, h, a + (q() - 0.5) * 10, co.coloreNastro, f.seme + i * 3 + 1);
  }
  if (co.didascalia && r.h > 0) {
    const s: StileTesto = co.stileDidascalia ?? stileTesto('shadows-into-light-400', Math.min(f.w, f.h) * 0.085, '#2b3353'), sotto = r.y + r.h - f.h / 2, spazio = co.tipo === 'polaroid' ? sotto : s.corpo * 1.5;
    const t = componi(co.didascalia, s, f.w * 0.96), y = co.tipo === 'polaroid' ? f.h / 2 + (spazio - t.h) / 2 : r.y + r.h + s.corpo * 0.3;
    scrivi(c, t, s, -f.w / 2, y, f.w, 'centro', { seme: f.seme });
  }
  if (f.numero) { const s = stileTesto('patrick-hand-400', Math.max(22, Math.min(f.w, f.h) * 0.09), '#ffffff'), t = componi(f.numero, s), d = Math.max(t.w, t.h) * 0.62 + 6; g.fillStyle = nero; g.beginPath(); g.arc(-f.w / 2 + d + 4, -f.h / 2 + d + 4, d, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); scrivi(c, t, s, -f.w / 2 + 4, -f.h / 2 + d + 4 - t.h / 2, d * 2, 'centro'); }
  g.restore();
}

/** Spazio vuoto in attesa di una foto. */
function segnaposto(c: Contesto, f: ElFoto): void {
  const { g } = c, x = f.w / 2, y = f.h / 2, l = Math.min(f.w, f.h);
  g.fillStyle = '#222b47'; g.fillRect(-x, -y, f.w, f.h);
  g.strokeStyle = 'rgba(165,168,255,.55)'; g.lineWidth = 3; g.setLineDash([14, 12]); g.strokeRect(-x + 12, -y + 12, f.w - 24, f.h - 24); g.setLineDash([]);
  const s = stileTesto('coming-soon-400', Math.max(18, Math.min(38, l * 0.1)), '#c9cdf6', { rinforzo: 0.6 }), t = componi(f.segnaposto, s, f.w * 0.8);
  if (t.h < f.h * 0.8) scrivi(c, t, s, -x, -t.h / 2, f.w, 'centro');
}
