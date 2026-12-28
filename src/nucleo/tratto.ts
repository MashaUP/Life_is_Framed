// Il tratto a mano: da una linea esatta a segni che sembrano fatti con gesso e pennarello.
// Solo geometria (punti dentro, punti fuori): il disegno vero sta in disegno/pennello.ts.
import { ammorbidisci, area, limita, lunghezza, ricampiona, tra } from './geometria.ts';
import { casuale, rumore1, rumoreChiuso } from './rumore.ts';
import type { FormaFreccia, Punto, Rett } from './tipi.ts';

/** Sposta i punti lungo la perpendicolare con un rumore morbido. */
export function tremola(p: readonly Punto[], ampiezza: number, onda: number, seme: number, chiusa = false): Punto[] {
  const n = p.length;
  if (n < 2 || ampiezza <= 0) return p.slice();
  const giri = Math.max(1, Math.round(lunghezza(p, chiusa) / Math.max(1, onda)));
  const fuori: Punto[] = new Array<Punto>(n);
  for (let i = 0; i < n; i++) {
    const a = p[chiusa ? (i - 1 + n) % n : Math.max(0, i - 1)]!, b = p[chiusa ? (i + 1) % n : Math.min(n - 1, i + 1)]!;
    const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, t = (i / n) * giri;
    const r = chiusa
      ? rumoreChiuso(seme, t, giri) * 0.75 + rumoreChiuso(seme + 17, t * 3, giri * 3) * 0.25
      : rumore1(seme, t) * 0.75 + rumore1(seme + 17, t * 3) * 0.25;
    fuori[i] = { x: p[i]!.x - (dy / l) * r * ampiezza, y: p[i]!.y + (dx / l) * r * ampiezza };
  }
  return fuori;
}

/** Poligono di larghezza variabile intorno a una linea aperta. */
export function nastro(p: readonly Punto[], larghezza: (t: number, i: number) => number): Punto[] {
  const n = p.length;
  if (n < 2) return [];
  const su: Punto[] = [], giu: Punto[] = [];
  for (let i = 0; i < n; i++) {
    const a = p[Math.max(0, i - 1)]!, b = p[Math.min(n - 1, i + 1)]!;
    const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, m = larghezza(i / (n - 1), i) / 2;
    su.push({ x: p[i]!.x - (dy / l) * m, y: p[i]!.y + (dx / l) * m });
    giu.push({ x: p[i]!.x + (dy / l) * m, y: p[i]!.y - (dx / l) * m });
  }
  return [...su, ...giu.reverse()];
}

export interface OpzioniMano {
  spessore: number;
  /** 0–100. */
  tremolio: number;
  seme: number;
  chiusa?: boolean;
  passate?: number;
  /** Assottiglia l'inizio e la fine di ogni segno (0–1). */
  punte?: number;
  /** Quanto cambia lo spessore lungo il segno (0–1). */
  varia?: number;
  /** Spezza la linea in più segni, come fa chi ripassa un contorno. */
  segmenti?: number;
}

/** Trasforma una linea in uno o più segni pieni, irregolari e ripetibili. */
export function pennellate(linea: readonly Punto[], o: OpzioniMano): Punto[][] {
  if (linea.length < 2) return [];
  const chiusa = o.chiusa ?? false, tot = lunghezza(linea, chiusa);
  if (tot < 0.5) return [];
  const passo = limita(o.spessore * 0.9, 1.6, 7), base = ricampiona(linea, passo, chiusa);
  const amp = (o.tremolio / 100) * (2.2 + o.spessore * 0.75), varia = o.varia ?? 0.35, punte = o.punte ?? 0.6;
  const fuori: Punto[][] = [];
  for (let k = 0; k < (o.passate ?? 1); k++) {
    const r = casuale(o.seme + k * 977), sp = o.spessore * (k === 0 ? 1 : 0.62 + r() * 0.2);
    const linee = tremola(base, amp * (k === 0 ? 1 : 1.55), 46 + r() * 38, o.seme + k * 313, chiusa);
    const pezzi = Math.max(1, Math.round(o.segmenti ?? 1)), n = linee.length;
    const inizio = chiusa ? Math.floor(r() * n) : 0;
    for (let s = 0; s < pezzi; s++) {
      const lung = n / pezzi, sbordo = chiusa ? Math.min(lung * 0.16, 26 / passo) * (0.4 + r()) : 0;
      const da = Math.round(inizio + s * lung - sbordo * 0.5), a = Math.round(inizio + (s + 1) * lung + sbordo);
      const segno: Punto[] = [];
      for (let i = da; i <= a; i++) {
        if (chiusa) segno.push(linee[((i % n) + n) % n]!);
        else if (i >= 0 && i < n) segno.push(linee[i]!);
      }
      if (segno.length < 2) continue;
      const seme = o.seme + k * 41 + s * 7, codaP = limita((9 * sp) / Math.max(1, segno.length * passo), 0.02, 0.32);
      fuori.push(nastro(segno, (t, i) => {
        const punta = Math.min(1, t / codaP, (1 - t) / codaP), assottiglia = 1 - punte + punte * Math.sqrt(Math.max(0.02, punta));
        return sp * assottiglia * (1 - varia / 2 + (varia / 2) * rumore1(seme, (i * passo) / 34));
      }));
    }
  }
  return fuori;
}

/** Cerchio tracciato a mano: la fine non combacia con l'inizio. */
export function cerchioMano(cx: number, cy: number, rx: number, ry: number, seme: number, giri = 1.08): Punto[] {
  const r = casuale(seme), da = r() * Math.PI * 2, n = Math.round(56 * giri), fuori: Punto[] = [];
  const dx = (r() - 0.5) * 0.05, dy = (r() - 0.5) * 0.05, storto = (r() - 0.5) * 0.12;
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = da + t * Math.PI * 2 * giri, k = 1 + rumore1(seme + 3, t * 5 * giri) * 0.022 + (t - 0.5) * 0.035;
    fuori.push({ x: cx + Math.cos(a) * rx * k + dx * rx + Math.sin(a) * rx * storto, y: cy + Math.sin(a) * ry * k + dy * ry });
  }
  return fuori;
}

/** Più cerchi veloci intorno a qualcosa, come si fa per dire «guarda qui». */
export function cerchiVeloci(r: Rett, seme: number, giri = 4, aria = 0.12): Punto[] {
  const q = casuale(seme), cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  const rx = (r.w / 2) * (1.06 + aria), ry = (r.h / 2) * (1.06 + aria);
  const n = 58 * giri, da = q() * Math.PI * 2, verso = q() > 0.5 ? 1 : -1, fuori: Punto[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / 58, a = da + verso * t * Math.PI * 2;
    const kx = 1 + rumore1(seme + 5, t * 1.05) * 0.115, ky = 1 + rumore1(seme + 9, t * 0.95) * 0.1; // ogni giro passa un poco più in là del precedente
    fuori.push({ x: cx + rumore1(seme + 21, t * 0.95) * rx * 0.1 + Math.cos(a) * rx * kx, y: cy + rumore1(seme + 27, t * 0.9) * ry * 0.085 + Math.sin(a) * ry * ky });
  }
  return fuori;
}

/** I giri a mano intorno a un riquadro: uno solo, o qualcuno di fila. Li disegna il contorno, e si vedono già mentre si cerchia una cosa. */
export const giriIntorno = (r: Rett, stile: 'cerchio' | 'cerchi', distanza: number, seme: number): Punto[] => (stile === 'cerchi' ? cerchiVeloci({ x: r.x - distanza, y: r.y - distanza, w: r.w + 2 * distanza, h: r.h + 2 * distanza }, seme, 4) : cerchioMano(r.x + r.w / 2, r.y + r.h / 2, (r.w / 2) * 1.2 + distanza, (r.h / 2) * 1.2 + distanza, seme, 1.05));
/** Quanto i giri stanno più larghi del loro riquadro. */
export const LARGHI_GIRI = 1.19;

export function spirale(cx: number, cy: number, r0: number, r1: number, giri: number, seme: number, schiaccia = 0.9): Punto[] {
  const n = Math.max(24, Math.round(giri * 44)), fuori: Punto[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = -Math.PI * 0.35 + t * Math.PI * 2 * giri, r = tra(r0, r1, t ** 1.08) * (1 + rumore1(seme, t * giri * 2.3) * 0.035);
    fuori.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * schiaccia });
  }
  return fuori;
}

/** Foglio strappato: bordo irregolare, più mosso sui lati «strappati». */
export function strappo(w: number, h: number, seme: number, forza = 1, lati: readonly [number, number, number, number] = [1, 1, 1, 1]): Punto[] {
  const passo = 7, fuori: Punto[] = [], r = casuale(seme);
  const lato = (da: Punto, a: Punto, nx: number, ny: number, k: number, s: number): void => {
    const l = Math.hypot(a.x - da.x, a.y - da.y), n = Math.max(2, Math.round(l / passo));
    for (let i = 0; i < n; i++) {
      const t = i / n, x = t * l, denti = k <= 0 ? 0 : rumore1(s, x / 58) * 7 + rumore1(s + 5, x / 17) * 3.4 + rumore1(s + 11, x / 5) * 1.5 + (r() - 0.5) * 1.3;
      const d = k <= 0 ? rumore1(s, x / 160) * 0.8 : denti * k * forza;
      fuori.push({ x: tra(da.x, a.x, t) + nx * d, y: tra(da.y, a.y, t) + ny * d });
    }
  };
  const x0 = -w / 2, y0 = -h / 2, x1 = w / 2, y1 = h / 2;
  lato({ x: x0, y: y0 }, { x: x1, y: y0 }, 0, -1, lati[0], seme);
  lato({ x: x1, y: y0 }, { x: x1, y: y1 }, 1, 0, lati[1], seme + 100);
  lato({ x: x1, y: y1 }, { x: x0, y: y1 }, 0, 1, lati[2], seme + 200);
  lato({ x: x0, y: y1 }, { x: x0, y: y0 }, -1, 0, lati[3], seme + 300);
  return fuori;
}

/** Striscia di nastro adesivo: lati lunghi quasi dritti, estremità a zig-zag. */
export function nastroAdesivo(w: number, h: number, seme: number): Punto[] {
  const r = casuale(seme), fuori: Punto[] = [], denti = Math.max(4, Math.round(h / 6));
  for (let i = 0; i <= 14; i++) fuori.push({ x: tra(-w / 2, w / 2, i / 14), y: -h / 2 + rumore1(seme, i * 0.7) * 1.1 });
  for (let i = 1; i <= denti; i++) fuori.push({ x: w / 2 + (i % 2 ? 1 : -1) * (1.6 + r() * 1.9), y: tra(-h / 2, h / 2, i / denti) });
  for (let i = 14; i >= 0; i--) fuori.push({ x: tra(-w / 2, w / 2, i / 14), y: h / 2 + rumore1(seme + 4, i * 0.7) * 1.1 });
  for (let i = denti - 1; i >= 1; i--) fuori.push({ x: -w / 2 + (i % 2 ? 1 : -1) * (1.6 + r() * 1.9), y: tra(-h / 2, h / 2, i / denti) });
  return fuori;
}

/** Pennellata piena, sfrangiata alle estremità: fondi per i testi e campioni di colore. */
export function pennellataPiena(w: number, h: number, seme: number): Punto[][] {
  const r = casuale(seme), righe = Math.max(3, Math.round(h / 9)), fuori: Punto[][] = [];
  for (let i = 0; i < righe; i++) {
    const y = tra(-h / 2, h / 2, (i + 0.5) / righe), sp = (h / righe) * (1.35 + r() * 0.5);
    const a = -w / 2 - r() * 10 + (i % 2) * 5, b = w / 2 + r() * 12 - ((i + 1) % 2) * 6;
    const linea = ricampiona([{ x: a, y: y + (r() - 0.5) * 2 }, { x: (a + b) / 2, y: y + (r() - 0.5) * 3 }, { x: b, y: y + (r() - 0.5) * 2 }], 9);
    fuori.push(nastro(tremola(linea, 1.4, 60, seme + i * 13), (t, k) => sp * (0.86 + 0.14 * rumore1(seme + i, k / 3)) * Math.min(1, 0.4 + t * 9, 0.4 + (1 - t) * 9)));
  }
  return fuori;
}

/** I due segni della punta di freccia, dal vertice all'indietro. */
export function baffi(punta: Punto, direzione: number, grandezza: number, seme: number, apertura = 0.52): [Punto[], Punto[]] {
  const r = casuale(seme), uno = (verso: number): Punto[] => {
    const a = direzione + Math.PI + verso * (apertura + (r() - 0.5) * 0.14), l = grandezza * (0.92 + r() * 0.2), piega = verso * 0.09;
    return [{ x: punta.x + Math.cos(a) * l, y: punta.y + Math.sin(a) * l }, { x: punta.x + Math.cos(a + piega) * l * 0.5, y: punta.y + Math.sin(a + piega) * l * 0.5 }, punta];
  };
  return [uno(1), uno(-1)];
}

/** Direzione della linea alla fine, guardando un po' indietro per non farsi ingannare dal tremolio. */
export function direzioneFinale(p: readonly Punto[], indietro: number): number {
  const fine = p[p.length - 1]!;
  let i = p.length - 2, l = 0;
  while (i > 0 && l < indietro) { l += Math.hypot(p[i + 1]!.x - p[i]!.x, p[i + 1]!.y - p[i]!.y); i--; }
  const q = p[Math.max(0, i)]!;
  return Math.atan2(fine.y - q.y, fine.x - q.x);
}

/** Linea curva tra due punti. Curva 0 = dritta; il segno decide il lato. */
export function arco(da: Punto, a: Punto, piega: number, passi = 28): Punto[] {
  const dx = a.x - da.x, dy = a.y - da.y, mx = (da.x + a.x) / 2 - dy * piega, my = (da.y + a.y) / 2 + dx * piega;
  const fuori: Punto[] = [];
  for (let i = 0; i <= passi; i++) {
    const t = i / passi, u = 1 - t;
    fuori.push({ x: u * u * da.x + 2 * u * t * mx + t * t * a.x, y: u * u * da.y + 2 * u * t * my + t * t * a.y });
  }
  return fuori;
}

/** Il percorso di una freccia: arco, onda, ricciolo, gomito, uncino. La curva decide il lato e quanto si allarga. */
export function percorsoFreccia(da: Punto, a: Punto, curva: number, forma: FormaFreccia = 'arco'): Punto[] {
  const dx = a.x - da.x, dy = a.y - da.y, l = Math.hypot(dx, dy), s = curva < 0 ? -1 : 1, q = Math.max(0.25, Math.min(1.6, Math.abs(curva) / 0.24)); if (forma === 'arco' || l < 4) return arco(da, a, curva);
  const tx = dx / l, ty = dy / l, nx = -ty * s, ny = tx * s, su = (t: number, n: number): Punto => ({ x: da.x + tx * l * t + nx * l * n, y: da.y + ty * l * t + ny * l * n }), p: Punto[] = [];
  if (forma === 'onda') { for (let i = 0; i <= 54; i++) { const t = i / 54, spegni = Math.min(1, t * 5, (1 - t) * 3.2); p.push(su(t, Math.sin(t * Math.PI * 4) * 0.085 * q * spegni)); } return p; }
  // Il giro della mano: mentre la linea avanza piano fa un anello, che si incrocia da solo come in una firma
  if (forma === 'ricciolo') { const R = 0.13 * Math.min(1.3, q), n = 78; for (let i = 0; i <= n; i++) { const t = i / n, u = Math.max(0, Math.min(1, (t - 0.24) / 0.5)), g = u * Math.PI * 2 - Math.sin(u * Math.PI * 2) * 0.24, avanti = t < 0.24 ? (t / 0.24) * 0.42 : t < 0.74 ? 0.42 + u * 0.13 : 0.55 + ((t - 0.74) / 0.26) * 0.45; p.push(su(avanti + Math.sin(g) * R, Math.sin(avanti * Math.PI) * 0.07 * q + (1 - Math.cos(g)) * R * 0.86)); } return p; }
  if (forma === 'gomito') { const c = s > 0 ? { x: a.x, y: da.y } : { x: da.x, y: a.y }, r = Math.min(Math.abs(dx), Math.abs(dy)) * 0.28 * Math.min(1, q), verso = (u: Punto): Punto => { const m = Math.hypot(u.x - c.x, u.y - c.y) || 1; return { x: c.x + ((u.x - c.x) / m) * r, y: c.y + ((u.y - c.y) / m) * r }; }, u = verso(da), v = verso(a); for (let i = 0; i <= 10; i++) p.push({ x: da.x + ((u.x - da.x) * i) / 10, y: da.y + ((u.y - da.y) * i) / 10 }); for (let i = 1; i <= 8; i++) { const t = i / 8, k = 1 - t; p.push({ x: k * k * u.x + 2 * k * t * c.x + t * t * v.x, y: k * k * u.y + 2 * k * t * c.y + t * t * v.y }); } for (let i = 1; i <= 10; i++) p.push({ x: v.x + ((a.x - v.x) * i) / 10, y: v.y + ((a.y - v.y) * i) / 10 }); return p; }
  // uncino: parte di lato, gira largo e torna sul bersaglio
  const c1 = su(-0.04, 0.62 * q), c2 = su(0.62, 0.66 * q); for (let i = 0; i <= 34; i++) { const t = i / 34, k = 1 - t; p.push({ x: k ** 3 * da.x + 3 * k * k * t * c1.x + 3 * k * t * t * c2.x + t ** 3 * a.x, y: k ** 3 * da.y + 3 * k * k * t * c1.y + 3 * k * t * t * c2.y + t ** 3 * a.y }); } return p;
}

/** Anelli pronti per il contorno a mano: smussati e campionati in modo regolare. */
export function preparaAnello(p: readonly Punto[], passo: number, leviga: number): Punto[] {
  const q = ricampiona(p, passo, true);
  return leviga > 0 ? ammorbidisci(q, 1 + leviga, true) : q;
}

export const senso = (p: readonly Punto[]): number => (area(p) >= 0 ? 1 : -1);
