// Il contorno del soggetto: la linea bianca che dice «con questo si può interagire». Segue sempre la sagoma della maschera.
import { contorniDi, type Linea } from '../maschere/contorni.ts';
import { campoDistanza } from '../maschere/distanza.ts';
import { lineeInterne } from '../maschere/interne.ts';
import { ridimensiona, type Maschera } from '../maschere/maschera.ts';
import { conAlfa } from '../nucleo/colore.ts';
import { lunghezza, ricampiona, riquadroDi } from '../nucleo/geometria.ts';
import { applica, inversa, per, ruota, scala, sposta, type Matrice } from '../nucleo/matrice.ts';
import { casuale, rumore1 } from '../nucleo/rumore.ts';
import { tratteggia, trattiValidi } from '../nucleo/tratti.ts';
import { cerchioMano, cerchiVeloci, pennellate, preparaAnello } from '../nucleo/tratto.ts';
import type { Base, Contorno, ElFoto, ElSoggetto, Pagina, Punto, Rett, Tratti } from '../nucleo/tipi.ts';
import { daFoto, disegnaRitaglio, sagoma } from './foto.ts';
import { aGesso, aParte, soloBagliore, svela, traccia, tracciaMorbida } from './pennello.ts';
import { creaTela, Memoria, semeOra, type Contesto, type Pennello } from './tela.ts';

export const matriceDi = (e: Pick<Base, 'x' | 'y' | 'rot' | 'scala'>): Matrice => per(sposta(e.x, e.y), per(ruota(e.rot), scala(e.scala)));

export const fotoDi = (p: Pagina, s: ElSoggetto): ElFoto | undefined => p.elementi.find((e): e is ElFoto => e.tipo === 'foto' && e.id === s.foto);

/** Dalla foto originale (0–1) alla pagina. */
export function matriceSoggetto(p: Pagina, s: ElSoggetto): Matrice | null {
  const f = fotoDi(p, s);
  return f ? per(matriceDi(f), daFoto(f)) : null;
}

/** Riquadro della sagoma sulla pagina. */
export function riquadroSoggetto(p: Pagina, s: ElSoggetto): Rett | null {
  const m = matriceSoggetto(p, s), r = s.riquadro;
  if (!m || !r) return null;
  return riquadroDi([[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]].map(([x, y]) => applica(m, { x: x!, y: y! })));
}

const linee = new Memoria<Linea[]>(60), pieghe = new Memoria<Punto[][]>(24), segni = new Memoria<{ pezzi: Path2D[]; linee: { punti: Punto[]; chiusa: boolean }[] }>(80);
export const liberaContorni = (): void => { linee.svuota(); segni.svuota(); pieghe.svuota(); };

const giroCorto = (n: number): string => n.toFixed(3);

/** Contorni in unità di pagina. */
export function contorniPagina(c: Contesto, s: ElSoggetto, m: Matrice): { punti: Punto[]; chiusa: boolean }[] {
  const k = s.contorno, ma = c.risorse.maschera(s.maschera);
  if (!ma || !s.maschera) return [];
  const lungo = Math.max(Math.hypot(m[0], m[1]), Math.hypot(m[2], m[3]));
  const l = linee.prendi(`${s.maschera}|${(k.distanza / lungo).toFixed(5)}|${k.leviga}|${k.soloEsterno}`, () => contorniDi(ma, { distanza: k.distanza / lungo, leviga: k.leviga, soloEsterno: k.soloEsterno }));
  return l.map((x) => ({ punti: x.punti.map((p) => applica(m, p)), chiusa: x.chiusa }));
}

/** «quanto» = a che punto è la mano che lo disegna: prima il contorno, poi le linee dentro. */
export function disegnaSoggetto(c: Contesto, s: ElSoggetto, quanto = 1): void {
  const f = fotoDi(c.pagina, s), m = matriceSoggetto(c.pagina, s), ma = c.risorse.maschera(s.maschera);
  if (!f || !m || !ma || !s.maschera) return;
  const { g } = c, k = s.contorno;
  g.save();
  if ((k.velo > 0 && quanto > 0.4) || (s.mascheraVisibile && !c.finale)) {
    const colore = k.velo > 0 ? k.coloreVelo : '#a5a8ff', forza = k.velo > 0 ? k.velo : 0.42, fm = matriceDi(f);
    aParte(c, (h) => { h.transform(fm[0], fm[1], fm[2], fm[3], fm[4], fm[5]); disegnaRitaglio(h, sagoma(s.maschera!, ma), f); h.setTransform(1, 0, 0, 1, 0, 0); h.globalCompositeOperation = 'source-in'; h.fillStyle = conAlfa(colore, forza); h.fillRect(0, 0, h.canvas.width, h.canvas.height); });
  }
  if (k.visibile && k.opacita > 0) {
    // Il contorno non esce dalla foto: un soggetto tagliato dal bordo resta tagliato.
    const fm = matriceDi(f), aria = k.stile === 'cerchi' || k.stile === 'cerchio' ? 4000 : k.spessore * 0.5, bordo = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => applica(fm, { x: a! * (f.w / 2 + aria), y: b! * (f.h / 2 + aria) }));
    g.beginPath(); traccia(g, bordo, true); g.clip();
    g.globalAlpha *= s.opacita * k.opacita; const t = trattiValidi(k.tratti), dentro = !!t || (k.interne ?? 0) > 0;
    if (dentro && quanto > 0.45) { const q = Math.min(1, (quanto - 0.45) / 0.55); if (t) riempi(c, k, t, s, m, ma, q); if ((k.interne ?? 0) > 0) interne(c, k, f, s, m, ma, q); }
    tratta(c, k, s, m, dentro ? Math.min(1, quanto / 0.55) : quanto);
  }
  g.restore();
}

/** Le linee inclinate che riempiono la sagoma. */
function riempi(c: Contesto, k: Contorno, t: Tratti, s: ElSoggetto, m: Matrice, ma: Maschera, quanto: number): void {
  const { g } = c, box = riquadroSoggetto(c.pagina, s), v = inversa(m), seme = semeOra(c, s.seme + 509, k.animato, k.velocita); if (!box || t.opacita <= 0) return;
  const dentro = (x: number, y: number): boolean => { const a = Math.floor((v[0] * x + v[2] * y + v[4]) * ma.w), b = Math.floor((v[1] * x + v[3] * y + v[5]) * ma.h); return a >= 0 && b >= 0 && a < ma.w && b < ma.h && ma.dati[b * ma.w + a]! > 127; };
  const p = segni.prendi(`tratti|${s.maschera}|${m.map(giroCorto).join()}|${JSON.stringify([t, k.spessore])}|${seme}`, () => { const l = tratteggia(dentro, box, t, k.spessore * 0.9 + t.spessore, seme); return { linee: l.map((punti) => ({ punti, chiusa: false })), pezzi: l.flatMap((x, i) => pennellate(x, { spessore: t.spessore, tremolio: t.tipo === 'gesso' ? 34 : 20, seme: seme + i * 17, punte: t.tipo === 'zigzag' ? 0.5 : 0.8, varia: 0.55 }).map((z) => { const q = new Path2D(); traccia(q, z, true); return q; })) }; });
  const fai = (d: Contesto): void => { d.g.fillStyle = k.colore; for (const z of p.pezzi) d.g.fill(z); };
  g.save(); g.globalAlpha *= t.opacita; svela(c, p.linee.map((x) => x.punti), t.spessore * 3 + 4, quanto, t.tipo === 'gesso' ? (d) => aGesso(d, (h) => fai({ ...d, g: h })) : fai); g.restore();
}

/** Le pieghe, gli occhi, i bordi che la foto ha dentro la sagoma, ripassati a mano. */
function interne(c: Contesto, k: Contorno, f: ElFoto, s: ElSoggetto, m: Matrice, ma: Maschera, quanto: number): void {
  const img = c.risorse.immagine(f.risorsa), quante = Math.max(0, Math.min(100, k.interne ?? 0)); if (!img) return;
  const l = pieghe.prendi(`${f.risorsa}|${s.maschera}|${quante}`, () => {
    const z = 640 / Math.max(img.width, img.height), w = Math.max(8, Math.round(img.width * z)), h = Math.max(8, Math.round(img.height * z)), { tela, g: q } = creaTela(w, h); q.imageSmoothingQuality = 'high'; q.drawImage(img, 0, 0, w, h); const d = q.getImageData(0, 0, w, h).data, grigio = new Uint8Array(w * h), r = s.riquadro ?? { w: 1, h: 1 }, orlo = Math.max(2, Math.sqrt(r.w * w * r.h * h) * 0.024), campo = campoDistanza(ridimensiona(ma, w, h)), in1 = new Uint8Array(w * h); tela.width = 0;
    for (let i = 0; i < grigio.length; i++) { grigio[i] = 0.299 * d[i * 4]! + 0.587 * d[i * 4 + 1]! + 0.114 * d[i * 4 + 2]!; if (campo[i]! < -orlo) in1[i] = 1; } return lineeInterne(grigio, in1, w, h, quante);
  }), seme = semeOra(c, s.seme + 811, k.animato, k.velocita), punti = l.map((x) => x.map((p) => applica(m, p)));
  const p = segni.prendi(`interne|${f.risorsa}|${s.maschera}|${m.map(giroCorto).join()}|${quante}|${k.spessore}|${seme}`, () => ({ linee: [], pezzi: punti.flatMap((x, i) => pennellate(x, { spessore: Math.max(1.4, k.spessore * 0.68), tremolio: 12, seme: seme + i * 23, punte: 0.8, varia: 0.5 }).map((z) => { const q = new Path2D(); traccia(q, z, true); return q; })) }));
  svela(c, punti, k.spessore * 3 + 4, quanto, (d) => { d.g.fillStyle = k.colore; for (const z of p.pezzi) d.g.fill(z); });
}

/** Contorno a ciuffi: la linea esce a punte irregolari, come il pelo. */
function pelo(p: readonly Punto[], chiusa: boolean, w: number, seme: number): Punto[] {
  const q = ricampiona(p, Math.max(3, w * 1.7), chiusa), n = q.length, r = casuale(seme); if (n < 6) return [...p];
  return q.map((x, i) => { const a = q[chiusa ? (i - 1 + n) % n : Math.max(0, i - 1)]!, b = q[chiusa ? (i + 1) % n : Math.min(n - 1, i + 1)]!, dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, ciuffo = 0.45 + 0.55 * rumore1(seme + 5, i / 6), su = i % 2 ? w * (1.1 + r() * 2.3) * (0.4 + ciuffo) : -w * 0.25 * r(), avanti = i % 2 ? w * (0.5 + r() * 1.2) : 0; return { x: x.x + (dy / l) * su + (dx / l) * avanti, y: x.y - (dx / l) * su + (dy / l) * avanti }; });
}

function tratta(c: Contesto, k: Contorno, s: ElSoggetto, m: Matrice, quanto = 1): void {
  const { g } = c, seme = semeOra(c, s.seme, k.animato && k.stile !== 'tratteggio' && k.stile !== 'alone', k.velocita), w = k.spessore;
  const chiave = `${s.maschera}|${m.map(giroCorto).join()}|${JSON.stringify([k.stile, w, k.distanza, k.tremolio, k.leviga, k.soloEsterno])}|${seme}`;
  const pronto = segni.prendi(chiave, () => {
    if (k.stile === 'cerchi') {
      const r = riquadroSoggetto(c.pagina, s) ?? { x: 0, y: 0, w: 1, h: 1 }, d = k.distanza;
      const l = [{ punti: cerchiVeloci({ x: r.x - d, y: r.y - d, w: r.w + 2 * d, h: r.h + 2 * d }, seme, 4), chiusa: false }];
      return { linee: l, pezzi: poligoni(l, k, seme) };
    }
    if (k.stile === 'cerchio') { const r = riquadroSoggetto(c.pagina, s) ?? { x: 0, y: 0, w: 1, h: 1 }, l = [{ punti: cerchioMano(r.x + r.w / 2, r.y + r.h / 2, (r.w / 2) * 1.2 + k.distanza, (r.h / 2) * 1.2 + k.distanza, seme, 1.05), chiusa: false }]; return { linee: l, pezzi: poligoni(l, k, seme) }; }
    const l = contorniPagina(c, s, m).map((x) => ({ chiusa: x.chiusa, punti: k.stile === 'pelo' ? pelo(x.punti, x.chiusa, w, seme) : x.chiusa ? preparaAnello(x.punti, 3.2, 0) : x.punti }));
    return { linee: l, pezzi: k.stile === 'pulito' || k.stile === 'tratteggio' || k.stile === 'alone' ? [] : poligoni(l, k, seme) };
  });
  const nette = (h: Pennello, spessore: number): void => { h.lineWidth = spessore; h.lineJoin = 'round'; h.lineCap = 'round'; h.beginPath(); for (const x of pronto.linee) tracciaMorbida(h, x.punti, x.chiusa); h.stroke(); };
  if (quanto < 1) { svela(c, pronto.linee.map((x) => (x.chiusa ? [...x.punti, x.punti[0]!] : x.punti)), w * 3 + 10 + (k.bagliore > 0 ? k.sfoca * 2 : 0), quanto, (d) => tratta(d, k, s, m)); return; }
  const battito = k.animato && c.animato ? 0.72 + 0.28 * Math.sin(c.tempo * k.velocita) : 1;
  if (k.bagliore > 0 || k.stile === 'alone') {
    const b = (k.stile === 'alone' ? Math.max(35, k.bagliore) : k.bagliore) / 100, giri = k.stile === 'alone' ? [[2.6, 0.55], [1.2, 0.8], [0.5, 0.9]] : [[1, 0.95]];
    for (const [r, a] of giri) soloBagliore(c, conAlfa(k.coloreBagliore, Math.min(1, b * a! * 1.25) * battito), Math.max(1, k.sfoca * r!), (h) => { h.strokeStyle = '#fff'; nette(h, w * (k.stile === 'alone' ? 1.9 : 1.5)); });
  }
  g.strokeStyle = k.colore; g.fillStyle = k.colore;
  if (k.stile === 'pulito') nette(g, w);
  else if (k.stile === 'alone') { g.globalAlpha *= 0.65 + 0.35 * battito; nette(g, w * 0.75); } else if (k.stile === 'tratteggio') { g.setLineDash([w * 3.4, w * 2.3]); if (k.animato && c.animato) g.lineDashOffset = -c.tempo * k.velocita * w * 2.2; nette(g, w); g.setLineDash([]); } else if (k.stile === 'gesso') {
    aGesso(c, (h) => { h.fillStyle = k.colore; for (const p of pronto.pezzi) h.fill(p); });
  } else for (const p of pronto.pezzi) g.fill(p);
}

/** I segni a mano che compongono il contorno: qualche tratto lungo, ripassato dove serve. */
function poligoni(l: readonly { punti: Punto[]; chiusa: boolean }[], k: Contorno, seme: number): Path2D[] {
  const fuori: Path2D[] = [];
  l.forEach((x, i) => {
    const segmenti = k.stile === 'cerchi' ? 1 : k.stile === 'cerchio' ? 1 : Math.max(1, Math.min(9, Math.round(lunghezza(x.punti, x.chiusa) / 560)));
    const passate = k.stile === 'doppio' ? 3 : k.stile === 'gesso' ? 2 : k.stile === 'cerchi' || k.stile === 'cerchio' ? 1 : 2, base = { tremolio: k.tremolio, seme: seme + i * 53, chiusa: x.chiusa, segmenti, punte: 0.72, varia: 0.5 };
    const tratti = k.stile === 'schizzo'
      ? [...pennellate(x.punti, { ...base, spessore: k.spessore, passate: 1 }), ...pennellate(x.punti, { ...base, spessore: k.spessore * 0.4, seme: seme + 700 + i, passate: 1, tremolio: Math.min(100, k.tremolio * 1.9), segmenti: segmenti + 1 })]
      : pennellate(x.punti, { ...base, spessore: k.stile === 'doppio' ? k.spessore * 0.78 : k.spessore, passate, tremolio: k.stile === 'doppio' ? Math.min(100, k.tremolio * 1.3) : k.tremolio });
    for (const t of tratti) { const p = new Path2D(); traccia(p, t, true); fuori.push(p); }
  });
  return fuori;
}
