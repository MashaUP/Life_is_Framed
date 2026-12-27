// Il contorno del soggetto: la linea bianca che dice «con questo si può interagire». Segue sempre la sagoma della maschera.
import { contorniDi, type Linea } from '../maschere/contorni.ts';
import { conAlfa } from '../nucleo/colore.ts';
import { lunghezza, riquadroDi } from '../nucleo/geometria.ts';
import { applica, per, ruota, scala, sposta, type Matrice } from '../nucleo/matrice.ts';
import { cerchiVeloci, pennellate, preparaAnello } from '../nucleo/tratto.ts';
import type { Base, Contorno, ElFoto, ElSoggetto, Pagina, Punto, Rett } from '../nucleo/tipi.ts';
import { daFoto, disegnaRitaglio, sagoma } from './foto.ts';
import { aParte, soloBagliore, traccia, tracciaMorbida, tramaGesso } from './pennello.ts';
import { Memoria, semeOra, type Contesto, type Pennello } from './tela.ts';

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

const linee = new Memoria<Linea[]>(60), segni = new Memoria<{ pezzi: Path2D[]; linee: { punti: Punto[]; chiusa: boolean }[] }>(80);
export const liberaContorni = (): void => { linee.svuota(); segni.svuota(); };

const giroCorto = (n: number): string => n.toFixed(3);

/** Contorni in unità di pagina. */
export function contorniPagina(c: Contesto, s: ElSoggetto, m: Matrice): { punti: Punto[]; chiusa: boolean }[] {
  const k = s.contorno, ma = c.risorse.maschera(s.maschera);
  if (!ma || !s.maschera) return [];
  const lungo = Math.max(Math.hypot(m[0], m[1]), Math.hypot(m[2], m[3]));
  const l = linee.prendi(`${s.maschera}|${(k.distanza / lungo).toFixed(5)}|${k.leviga}|${k.soloEsterno}`, () => contorniDi(ma, { distanza: k.distanza / lungo, leviga: k.leviga, soloEsterno: k.soloEsterno }));
  return l.map((x) => ({ punti: x.punti.map((p) => applica(m, p)), chiusa: x.chiusa }));
}

export function disegnaSoggetto(c: Contesto, s: ElSoggetto): void {
  const f = fotoDi(c.pagina, s), m = matriceSoggetto(c.pagina, s), ma = c.risorse.maschera(s.maschera);
  if (!f || !m || !ma || !s.maschera) return;
  const { g } = c, k = s.contorno;
  g.save();
  if (k.velo > 0 || (s.mascheraVisibile && !c.finale)) {
    const colore = k.velo > 0 ? k.coloreVelo : '#a5a8ff', forza = k.velo > 0 ? k.velo : 0.42, fm = matriceDi(f);
    aParte(c, (h) => { h.transform(fm[0], fm[1], fm[2], fm[3], fm[4], fm[5]); disegnaRitaglio(h, sagoma(s.maschera!, ma), f); h.setTransform(1, 0, 0, 1, 0, 0); h.globalCompositeOperation = 'source-in'; h.fillStyle = conAlfa(colore, forza); h.fillRect(0, 0, h.canvas.width, h.canvas.height); });
  }
  if (k.visibile && k.opacita > 0) {
    // Il contorno non esce dalla foto: un soggetto tagliato dal bordo resta tagliato.
    const fm = matriceDi(f), aria = k.stile === 'cerchi' ? 4000 : k.spessore * 0.5, bordo = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => applica(fm, { x: a! * (f.w / 2 + aria), y: b! * (f.h / 2 + aria) }));
    g.beginPath(); traccia(g, bordo, true); g.clip();
    g.globalAlpha *= s.opacita * k.opacita;
    tratta(c, k, s, m);
  }
  g.restore();
}

function tratta(c: Contesto, k: Contorno, s: ElSoggetto, m: Matrice): void {
  const { g } = c, seme = semeOra(c, s.seme, k.animato && k.stile !== 'tratteggio' && k.stile !== 'alone', k.velocita), w = k.spessore;
  const chiave = `${s.maschera}|${m.map(giroCorto).join()}|${JSON.stringify([k.stile, w, k.distanza, k.tremolio, k.leviga, k.soloEsterno])}|${seme}`;
  const pronto = segni.prendi(chiave, () => {
    if (k.stile === 'cerchi') {
      const r = riquadroSoggetto(c.pagina, s) ?? { x: 0, y: 0, w: 1, h: 1 }, d = k.distanza;
      const l = [{ punti: cerchiVeloci({ x: r.x - d, y: r.y - d, w: r.w + 2 * d, h: r.h + 2 * d }, seme, 4), chiusa: false }];
      return { linee: l, pezzi: poligoni(l, k, seme) };
    }
    const l = contorniPagina(c, s, m).map((x) => ({ chiusa: x.chiusa, punti: x.chiusa ? preparaAnello(x.punti, 3.2, 0) : x.punti }));
    return { linee: l, pezzi: k.stile === 'pulito' || k.stile === 'tratteggio' || k.stile === 'alone' ? [] : poligoni(l, k, seme) };
  });
  const nette = (h: Pennello, spessore: number): void => { h.lineWidth = spessore; h.lineJoin = 'round'; h.lineCap = 'round'; h.beginPath(); for (const x of pronto.linee) tracciaMorbida(h, x.punti, x.chiusa); h.stroke(); };
  const battito = k.animato && c.animato ? 0.72 + 0.28 * Math.sin(c.tempo * k.velocita) : 1;
  if (k.bagliore > 0 || k.stile === 'alone') {
    const b = (k.stile === 'alone' ? Math.max(35, k.bagliore) : k.bagliore) / 100, giri = k.stile === 'alone' ? [[2.6, 0.55], [1.2, 0.8], [0.5, 0.9]] : [[1, 0.95]];
    for (const [r, a] of giri) soloBagliore(c, conAlfa(k.coloreBagliore, Math.min(1, b * a! * 1.25) * battito), Math.max(1, k.sfoca * r!), (h) => { h.strokeStyle = '#fff'; nette(h, w * (k.stile === 'alone' ? 1.9 : 1.5)); });
  }
  g.strokeStyle = k.colore; g.fillStyle = k.colore;
  if (k.stile === 'pulito') nette(g, w);
  else if (k.stile === 'alone') { g.globalAlpha *= 0.65 + 0.35 * battito; nette(g, w * 0.75); } else if (k.stile === 'tratteggio') { g.setLineDash([w * 3.4, w * 2.3]); if (k.animato && c.animato) g.lineDashOffset = -c.tempo * k.velocita * w * 2.2; nette(g, w); g.setLineDash([]); } else if (k.stile === 'gesso') {
    aParte(c, (h) => { h.fillStyle = k.colore; for (const p of pronto.pezzi) h.fill(p); }, (h) => {
      const p = h.createPattern(tramaGesso(), 'repeat');
      if (!p) return;
      p.setTransform(new DOMMatrix([0.62, 0, 0, 0.62, 0, 0]));
      h.globalCompositeOperation = 'destination-out'; h.fillStyle = p; h.globalAlpha = 0.78; h.fillRect(-500, -500, c.pagina.w + 1000, c.pagina.h + 1000);
    });
  } else for (const p of pronto.pezzi) g.fill(p);
}

/** I segni a mano che compongono il contorno: qualche tratto lungo, ripassato dove serve. */
function poligoni(l: readonly { punti: Punto[]; chiusa: boolean }[], k: Contorno, seme: number): Path2D[] {
  const fuori: Path2D[] = [];
  l.forEach((x, i) => {
    const segmenti = k.stile === 'cerchi' ? 1 : Math.max(1, Math.min(9, Math.round(lunghezza(x.punti, x.chiusa) / 560)));
    const passate = k.stile === 'doppio' ? 3 : k.stile === 'gesso' ? 2 : k.stile === 'cerchi' ? 1 : 2, base = { tremolio: k.tremolio, seme: seme + i * 53, chiusa: x.chiusa, segmenti, punte: 0.72, varia: 0.5 };
    const tratti = k.stile === 'schizzo'
      ? [...pennellate(x.punti, { ...base, spessore: k.spessore, passate: 1 }), ...pennellate(x.punti, { ...base, spessore: k.spessore * 0.4, seme: seme + 700 + i, passate: 1, tremolio: Math.min(100, k.tremolio * 1.9), segmenti: segmenti + 1 })]
      : pennellate(x.punti, { ...base, spessore: k.stile === 'doppio' ? k.spessore * 0.78 : k.spessore, passate, tremolio: k.stile === 'doppio' ? Math.min(100, k.tremolio * 1.3) : k.tremolio });
    for (const t of tratti) { const p = new Path2D(); traccia(p, t, true); fuori.push(p); }
  });
  return fuori;
}
