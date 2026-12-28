// Dove mettere nomi e azioni perché si leggano: vicino al soggetto, dentro la pagina, senza coprirsi.
// Funzioni pure sui riquadri; la misura dei testi arriva da fuori.
import { comune, limita, siToccano } from '../nucleo/geometria.ts';
import type { Punto, Rett } from '../nucleo/tipi.ts';

export interface Posto { x: number; y: number }

/** Sceglie il posto migliore tra i candidati: il primo è il preferito, a parità di sovrapposizioni vince. */
export function migliore(candidati: readonly Posto[], w: number, h: number, pagina: { w: number; h: number }, ostacoli: readonly { r: Rett; peso: number }[], margine = 24): Posto {
  let meglio = candidati[0] ?? { x: pagina.w / 2, y: pagina.h / 2 }, min = Infinity;
  candidati.forEach((c, i) => {
    const x = limita(c.x, w / 2 + margine, Math.max(w / 2 + margine, pagina.w - w / 2 - margine)), y = limita(c.y, h / 2 + margine, Math.max(h / 2 + margine, pagina.h - h / 2 - margine));
    const r = { x: x - w / 2, y: y - h / 2, w, h }, spostato = Math.hypot(x - c.x, y - c.y) / 260;
    let costo = Math.min(i, 4) * 0.045 + Math.max(0, i - 4) * 0.012 + spostato;
    for (const o of ostacoli) costo += (comune(r, o.r) / (w * h)) * o.peso;
    if (costo < min) { min = costo; meglio = { x, y }; }
  });
  return meglio;
}

/** Posti possibili per il nome: sopra, poi ai lati. */
export function postiNome(s: Rett, w: number, h: number): Posto[] {
  const cx = s.x + s.w / 2, su = s.y - h / 2 - 92, d = 78;
  return [
    { x: s.x + s.w * 0.82, y: su }, { x: s.x + s.w * 0.18, y: su }, { x: cx, y: su }, { x: s.x + s.w + w / 2 + d, y: s.y + s.h * 0.12 }, { x: s.x - w / 2 - d, y: s.y + s.h * 0.12 },
    { x: s.x + s.w + w / 2 + d, y: s.y + s.h * 0.42 }, { x: s.x - w / 2 - d, y: s.y + s.h * 0.42 }, { x: s.x + s.w * 0.86, y: s.y + s.h + h / 2 + 80 }, { x: s.x + s.w * 0.14, y: s.y + s.h + h / 2 + 80 },
    { x: s.x + s.w * 0.75, y: s.y + h * 0.9 }, { x: s.x + s.w * 0.25, y: s.y + h * 0.9 },
  ];
}

/** Posti possibili per le azioni: accanto in basso, come nel gioco, sulla parte bassa del soggetto, oppure in fondo alla pagina. */
export function postiAzioni(s: Rett, w: number, h: number, pagina: { w: number; h: number }, /** Quanto stare lontani dal soggetto. */ d = 34): Posto[] {
  const cx = s.x + s.w / 2;
  return [
    { x: s.x + s.w + w / 2 + d, y: s.y + s.h * 0.62 }, { x: s.x - w / 2 - d, y: s.y + s.h * 0.62 }, { x: cx, y: s.y + s.h * 0.82 }, { x: cx, y: s.y + s.h + h / 2 + d }, { x: s.x + s.w + w / 2 + d, y: s.y + s.h * 0.35 }, { x: s.x - w / 2 - d, y: s.y + s.h * 0.35 },
    ...[0.88, 0.72, 0.6, 0.48].flatMap((y) => [0.5, 0.72, 0.28].map((x) => ({ x: s.x + s.w * x, y: s.y + s.h * y }))), { x: pagina.w / 2, y: pagina.h - h / 2 - 60 }, { x: pagina.w * 0.76, y: pagina.h - h / 2 - 60 }, { x: pagina.w * 0.24, y: pagina.h - h / 2 - 60 }, { x: cx, y: s.y - h / 2 - d },
  ];
}

/** Dove appoggiare una decorazione che non deve coprire niente: lungo i bordi della pagina. */
export const postiDecoro = (p: { w: number; h: number }): Posto[] => [[0.16, 0.87], [0.84, 0.87], [0.9, 0.12], [0.12, 0.12], [0.5, 0.1], [0.9, 0.45], [0.1, 0.45], [0.35, 0.88], [0.65, 0.88], [0.3, 0.12], [0.7, 0.12]].map(([x, y]) => ({ x: p.w * x!, y: p.h * y! }));

/** Dal nome verso il soggetto: cerca il punto più vicino della sagoma, guardando a ventaglio verso il centro, e si ferma poco prima. */
export function puntaVerso(da: Punto, centro: Punto, dentro: (p: Punto) => boolean, stacco = 16): Punto {
  const l = Math.hypot(centro.x - da.x, centro.y - da.y) || 1, a0 = Math.atan2(centro.y - da.y, centro.x - da.x);
  let best: { d: number; a: number } | null = null, costo = Infinity;
  for (let g = 0; g <= 84; g += 7) for (const v of g ? [-1, 1] : [1]) {
    const a = a0 + (v * g * Math.PI) / 180;
    for (let d = 0; d < l * 2.2 && d + g * 1.1 < costo; d += 4) if (dentro({ x: da.x + Math.cos(a) * d, y: da.y + Math.sin(a) * d })) { costo = d + g * 1.1; best = { d, a }; break; }
  }
  if (best) { const q = Math.max(Math.min(best.d, 26), best.d - stacco); return { x: da.x + Math.cos(best.a) * q, y: da.y + Math.sin(best.a) * q }; }
  return { x: da.x + (centro.x - da.x) * 0.8, y: da.y + (centro.y - da.y) * 0.8 };
}

export interface Blocco { id: string; r: Rett; fisso: boolean }

/** Allontana i riquadri che si coprono, con piccoli spostamenti ripetuti. Restituisce gli spostamenti da applicare. */
export function separa(blocchi: readonly Blocco[], pagina: { w: number; h: number }, aria = 14, margine = 18): Map<string, Posto> {
  const b = blocchi.map((x) => ({ ...x, r: { ...x.r }, x0: x.r.x, y0: x.r.y }));
  for (let giro = 0; giro < 160; giro++) {
    let mossi = false;
    for (let i = 0; i < b.length; i++) {
      for (let j = i + 1; j < b.length; j++) {
        const p = b[i]!, q = b[j]!;
        if ((p.fisso && q.fisso) || !siToccano(p.r, q.r, aria)) continue;
        const dx = q.r.x + q.r.w / 2 - p.r.x - p.r.w / 2, dy = q.r.y + q.r.h / 2 - p.r.y - p.r.h / 2;
        const ox = (p.r.w + q.r.w) / 2 + aria - Math.abs(dx), oy = (p.r.h + q.r.h) / 2 + aria - Math.abs(dy);
        // Si va dove lo spostamento è più corto; in verticale volentieri, perché i testi sono larghi e bassi.
        const inX = ox < oy * 0.9, passo = (inX ? ox : oy) * 0.52 + 0.4, verso = (inX ? dx : dy) >= 0 ? 1 : -1, kp = p.fisso ? 0 : q.fisso ? 2 : 1, kq = q.fisso ? 0 : p.fisso ? 2 : 1;
        if (inX) { p.r.x -= passo * verso * kp; q.r.x += passo * verso * kq; } else { p.r.y -= passo * verso * kp; q.r.y += passo * verso * kq; }
        mossi = true;
      }
    }
    for (const x of b) { if (x.fisso) continue; x.r.x = limita(x.r.x, margine, Math.max(margine, pagina.w - x.r.w - margine)); x.r.y = limita(x.r.y, margine, Math.max(margine, pagina.h - x.r.h - margine)); }
    if (!mossi) break;
  }
  const fuori = new Map<string, Posto>();
  for (const x of b) if (!x.fisso && Math.hypot(x.r.x - x.x0, x.r.y - x.y0) > 0.5) fuori.set(x.id, { x: x.r.x - x.x0, y: x.r.y - x.y0 });
  return fuori;
}
