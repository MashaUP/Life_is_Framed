// Atmosfera sopra la scena: luce, grana, polvere, foschia, riavvolgimento. Non toccano la foto originale e si possono riordinare tra i livelli.
import { conAlfa, rgb } from '../nucleo/colore.ts';
import { tra } from '../nucleo/geometria.ts';
import { casuale, nuvole } from '../nucleo/rumore.ts';
import { tesseraGrana } from '../immagini/regola.ts';
import { arco, spirale, strappo } from '../nucleo/tratto.ts';
import type { ElOverlay } from '../nucleo/tipi.ts';
import { segno, traccia } from './pennello.ts';
import { creaTela, Memoria, pesoTela, type Contesto, type Tela } from './tela.ts';

const pezzi = new Memoria<Tela>(10_000_000, (t) => { t.width = 0; });
export const liberaEffetti = (): void => pezzi.svuota();

function tesseraRumore(): Tela {
  return pezzi.prendi('grana', () => {
    const { tela, g } = creaTela(256, 256), d = g.createImageData(256, 256), t = tesseraGrana();
    for (let i = 0; i < 65536; i++) { const v = t[i]!, j = i * 4; d.data[j] = d.data[j + 1] = d.data[j + 2] = v > 0 ? 255 : 0; d.data[j + 3] = Math.min(255, Math.abs(v) * 2.3); }
    g.putImageData(d, 0, 0);
    return tela;
  }, pesoTela);
}

function tesseraFoschia(seme: number): Tela {
  return pezzi.prendi(`foschia|${seme % 8}`, () => {
    const L = 256, { tela, g } = creaTela(L, L), d = g.createImageData(L, L);
    for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) { const u = Math.min(x, L - x) / 26, v = Math.min(y, L - y) / 15, n = nuvole((seme % 8) + 71, u + 3, v + 5, 4), j = (y * L + x) * 4; d.data[j] = d.data[j + 1] = d.data[j + 2] = 255; d.data[j + 3] = Math.max(0, Math.min(255, (n - 0.34) * 560)); }
    g.putImageData(d, 0, 0);
    return tela;
  }, pesoTela);
}

/** Copia di ciò che è già disegnato sulla pagina: serve per scie e doppie esposizioni. */
function istantanea(c: Contesto, w: number, h: number): Tela | null {
  const m = c.g.getTransform(), W = Math.round(w * c.k), H = Math.round(h * c.k);
  if (W < 2 || H < 2) return null;
  const { tela, g } = creaTela(W, H);
  g.drawImage(c.g.canvas, Math.round(m.e), Math.round(m.f), W, H, 0, 0, W, H);
  return tela;
}

export function disegnaOverlay(c: Contesto, e: ElOverlay): void {
  const { g } = c, { w, h } = c.pagina, f = e.intensita / 100, r = casuale(e.seme), corto = Math.min(w, h), t = c.animato ? c.tempo : 0;
  if (f <= 0) return;
  g.save();
  g.globalAlpha *= e.opacita;
  switch (e.effetto) {
    case 'vignetta': {
      const s = g.createRadialGradient(w / 2, h / 2, corto * tra(0.62, 0.22, e.dimensione / 100), w / 2, h / 2, Math.hypot(w, h) * 0.54);
      s.addColorStop(0, conAlfa(e.colore, 0)); s.addColorStop(0.55, conAlfa(e.colore, f * 0.32)); s.addColorStop(1, conAlfa(e.colore, f * 0.92)); g.fillStyle = s; g.fillRect(0, 0, w, h); break;
    }
    case 'grana': {
      const p = g.createPattern(tesseraRumore(), 'repeat'), k = 0.7 + (e.dimensione / 100) * 2, salto = c.animato ? Math.floor(t * 12) * 71 : e.seme % 256;
      if (p) { p.setTransform(new DOMMatrix([k, 0, 0, k, salto % 256, (salto * 3) % 256])); g.globalCompositeOperation = 'overlay'; g.globalAlpha *= Math.min(1, f * 1.2); g.fillStyle = p; g.fillRect(0, 0, w, h); } break;
    }
    case 'luce': {
      g.globalCompositeOperation = 'screen';
      const a = (e.direzione * Math.PI) / 180, bordo = { x: w / 2 + Math.cos(a) * w * 0.56, y: h / 2 + Math.sin(a) * h * 0.56 }, gr = corto * tra(0.45, 1.25, e.dimensione / 100), q = rgb(e.colore), onda = 1 + (c.animato ? Math.sin(t * 0.9) * 0.08 : 0);
      const macchie = [[0, 0, 1, f * 0.95, 0], [-0.28 * Math.sin(a), 0.3 * Math.cos(a), 0.62, f * 0.7, 50], [0.34 * Math.sin(a), -0.26 * Math.cos(a), 0.44, f * 0.6, -36]] as const;
      for (const [dx, dy, k, al, tono] of macchie) { const x = bordo.x + dx * w, y = bordo.y + dy * h, R = gr * k * onda, s = g.createRadialGradient(x, y, 0, x, y, R), col = (z: number): string => `rgba(${q.r},${Math.max(0, Math.min(255, q.g + tono))},${Math.max(0, Math.min(255, q.b + tono * 0.6))},${z})`; s.addColorStop(0, col(al)); s.addColorStop(0.32, col(al * 0.52)); s.addColorStop(1, col(0)); g.fillStyle = s; g.fillRect(0, 0, w, h); }
      break;
    }
    case 'polvere': {
      const n = Math.round(30 + f * 300 * (w * h) / 1.5e6), gr = 0.5 + (e.dimensione / 100) * 1.5;
      g.fillStyle = conAlfa('#ffffff', 0.9); g.strokeStyle = conAlfa('#ffffff', 0.8); g.lineCap = 'round';
      for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, d = r(); if (d < 0.86) { g.globalAlpha = e.opacita * (0.3 + r() * 0.7); g.beginPath(); g.ellipse(x, y, (1.1 + r() ** 3 * 6) * gr, (1 + r() ** 3 * 4) * gr, r() * 3, 0, Math.PI * 2); g.fill(); } else { g.globalAlpha = e.opacita * (0.35 + r() * 0.55); g.lineWidth = 1.5 * gr; const l = (16 + r() * 62) * gr, a = r() * 6.3; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (r() - 0.5) * l, y + Math.sin(a) * l * 0.5 + (r() - 0.5) * l, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } }
      break;
    }
    case 'graffi': {
      const n = Math.round(4 + f * 40);
      for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h * 0.7 - h * 0.1, l = h * (0.08 + r() ** 2 * 0.95), chiaro = r() > 0.25; g.strokeStyle = conAlfa(chiaro ? '#ffffff' : '#0a0c14', 0.12 + r() * 0.42); g.lineWidth = 0.6 + r() * 1.6; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + (r() - 0.5) * 9, y + l * 0.3, x + (r() - 0.5) * 9, y + l * 0.7, x + (r() - 0.5) * 12, y + l); g.stroke(); }
      break;
    }
    case 'bande': { const a = h * tra(0.02, 0.24, f); g.fillStyle = e.colore; g.fillRect(-1, -1, w + 2, a + 1); g.fillRect(-1, h - a, w + 2, a + 1); break; }
    case 'nebbia': {
      const n = tesseraFoschia(e.seme), alt = h * tra(0.35, 1, e.dimensione / 100), q = creaTela(Math.min(900, w / 2), Math.min(900, h / 2)), kx = q.tela.width / w, ky = q.tela.height / h;
      q.g.setTransform(kx, 0, 0, ky, 0, 0); q.g.imageSmoothingQuality = 'high';
      const s = q.g.createLinearGradient(0, h - alt, 0, h); s.addColorStop(0, conAlfa(e.colore, 0)); s.addColorStop(0.6, conAlfa(e.colore, f * 0.75)); s.addColorStop(1, conAlfa(e.colore, f)); q.g.fillStyle = s; q.g.fillRect(0, 0, w, h);
      q.g.globalCompositeOperation = 'destination-in'; const passo = ((t * 14) % (w * 1.6)) - 0; for (let x = -passo; x < w; x += w * 1.6) q.g.drawImage(n, x, h - alt * 1.1, w * 1.602, alt * 1.4); g.drawImage(q.tela, 0, 0, w, h);
      q.g.globalCompositeOperation = 'source-over'; const b = g.createLinearGradient(0, h - alt * 0.5, 0, h); b.addColorStop(0, conAlfa(e.colore, 0)); b.addColorStop(1, conAlfa(e.colore, f * 0.42)); g.fillStyle = b; g.fillRect(0, 0, w, h); q.tela.width = 0;
      break;
    }
    case 'velo': g.globalCompositeOperation = 'soft-light'; g.fillStyle = conAlfa(e.colore, f); g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; g.fillStyle = conAlfa(e.colore, f * 0.3); g.fillRect(0, 0, w, h); break;
    case 'scie': case 'riavvolgi': riavvolgi(c, e, f, t); break;
    case 'distorsione': {
      // La scena si piega a onde, come un nastro che torna indietro: strisce sottili spostate di un soffio l'una dall'altra
      const s = istantanea(c, w, h), a = ((e.direzione % 180) * Math.PI) / 180, W = Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a)), H = Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a)), amp = corto * 0.075 * f, onda = corto * tra(0.05, 0.34, e.dimensione / 100), p = Math.max(1.5, 1 / c.k); if (!s) break;
      let da = s; // con una direzione obliqua si lavora sulla scena già girata, poi si rigira tutto
      if (Math.abs(Math.sin(a)) > 0.001) { const r = creaTela(Math.round(W * c.k), Math.round(H * c.k)); r.g.imageSmoothingQuality = 'high'; r.g.translate(r.tela.width / 2, r.tela.height / 2); r.g.rotate(-a); r.g.drawImage(s, -s.width / 2, -s.height / 2); da = r.tela; }
      g.beginPath(); g.rect(0, 0, w, h); g.clip(); g.translate(w / 2, h / 2); g.rotate(a);
      for (let q = 0; q < H; q += p) {
        const d = amp * (Math.sin(q / onda + t * 2.6) * 0.55 + (nuvole(e.seme % 97, q / onda, t * 1.7 + 3, 3) - 0.5) * 1.9), n = Math.min(p + 0.6, H - q);
        g.drawImage(da, 0, q * c.k, da.width, n * c.k, d - W / 2, q - H / 2, W, n);
      }
      s.width = 0; da.width = 0; break;
    }
    case 'particelle': {
      const n = Math.round(14 + f * 130), a = (e.direzione * Math.PI) / 180;
      g.globalCompositeOperation = 'screen';
      for (let i = 0; i < n; i++) {
        const px = r(), py = r(), d = r(), v = 0.2 + r() * 0.8, R = (3.4 + d ** 4 * 40) * (0.4 + e.dimensione / 60), al = (0.34 + r() * 0.62) * (d > 0.8 ? 0.5 : 1), fase = r() * 6.3;
        const x = ((((px * w + (Math.cos(a) * 26 * v + Math.sin(t * v + fase) * 8) * t * (c.animato ? 1 : 0)) % w) + w) % w), y = ((((py * h + (Math.sin(a) * 26 * v - 9 * v) * t * (c.animato ? 1 : 0)) % h) + h) % h);
        const s = g.createRadialGradient(x, y, 0, x, y, R); s.addColorStop(0, conAlfa(e.colore, al)); s.addColorStop(d > 0.8 ? 0.72 : 0.3, conAlfa(e.colore, al * (d > 0.8 ? 0.75 : 0.45))); s.addColorStop(1, conAlfa(e.colore, 0)); g.fillStyle = s; g.fillRect(x - R, y - R, 2 * R, 2 * R);
      }
      break;
    }
    case 'doppia': {
      const s = istantanea(c, w, h);
      if (s) { g.globalCompositeOperation = 'screen'; g.globalAlpha *= f * 0.8; const k = 1.08 + e.dimensione / 260, a = (e.direzione * Math.PI) / 180, d = corto * 0.09; g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip(); g.translate(w / 2 + Math.cos(a) * d + Math.sin(t) * 6, h / 2 + Math.sin(a) * d); g.scale(-k, k); g.drawImage(s, -w / 2, -h / 2, w, h); g.restore(); s.width = 0; }
      break;
    }
    case 'pellicola': {
      const b = corto * tra(0.012, 0.075, f), p = new Path2D(); p.rect(-4, -4, w + 8, h + 8);
      const dentro = strappo(w - 2 * b, h - 2 * b, e.seme, 0.6 + e.dimensione / 60).map((q) => ({ x: q.x + w / 2, y: q.y + h / 2 }));
      traccia(p, dentro, true); g.fillStyle = e.colore; g.shadowColor = conAlfa(e.colore, 0.8); g.shadowBlur = b * 0.55 * c.k; g.fill(p, 'evenodd'); break;
    }
    case 'dissolvenza': g.fillStyle = conAlfa(e.colore, f); g.fillRect(0, 0, w, h); break;
    case 'striscia': {
      // Luce entrata nella pellicola: una fascia calda, morbida da una parte e quasi tagliata dall'altra
      const a = (e.direzione * Math.PI) / 180, W = Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a)), H = Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a)), larga = W * tra(0.2, 0.8, e.dimensione / 100) * (1 + (c.animato ? Math.sin(t * 0.7) * 0.03 + Math.sin(t * 2.3) * 0.012 : 0)), q = rgb(e.colore), col = (dg: number, db: number, al: number): string => `rgba(${q.r},${Math.max(0, Math.min(255, q.g + dg))},${Math.max(0, Math.min(255, q.b + db))},${al * f})`;
      g.translate(w / 2, h / 2); g.rotate(a); g.globalCompositeOperation = 'screen'; const x = -W / 2 - 4, s = g.createLinearGradient(x, 0, x + larga, 0); s.addColorStop(0, col(-20, 30, 0.95)); s.addColorStop(0.38, col(10, 20, 0.82)); s.addColorStop(0.72, col(60, -20, 0.7)); s.addColorStop(0.955, col(95, 10, 0.55)); s.addColorStop(1, col(110, 40, 0));
      const p = new Path2D(); p.moveTo(x, -H / 2 - 4); for (let i = 0; i <= 24; i++) p.lineTo(x + larga * (0.985 + 0.03 * (nuvole(e.seme % 89, i / 7, 2, 2) - 0.5)), -H / 2 - 4 + ((H + 8) * i) / 24); p.lineTo(x, H / 2 + 4); p.closePath(); g.fillStyle = s; g.fill(p);
      const m = g.createRadialGradient(x + larga * 0.2, -H * 0.18, 0, x + larga * 0.2, -H * 0.18, larga * 0.7); m.addColorStop(0, col(70, 60, 0.6)); m.addColorStop(1, col(70, 60, 0)); g.fillStyle = m; g.fillRect(x, -H / 2 - 4, larga, H + 8); break;
    }
    case 'bordo': {
      // Un filo scuro e sfumato tutt'attorno, come una foto infilata in una busta
      const d = corto * tra(0.006, 0.07, e.dimensione / 100), p = new Path2D(); p.rect(-d * 12, -d * 12, w + d * 24, h + d * 24); p.roundRect(-d * 0.15, -d * 0.15, w + d * 0.3, h + d * 0.3, d * 1.5); g.beginPath(); g.rect(0, 0, w, h); g.clip(); g.fillStyle = conAlfa(e.colore, f); g.shadowColor = conAlfa(e.colore, f); g.shadowBlur = d * 3.4 * c.k; for (let i = 0; i < 3; i++) g.fill(p, 'evenodd'); break;
    }
    case 'riflesso': {
      // La stampa lucida prende la luce della stanza: fasce bianche di traverso, un angolo sbiancato e qualche graffio
      const a = ((e.direzione - 24) * Math.PI) / 180, W = Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a)), H = Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a)), scorre = c.animato ? Math.sin(t * 0.5) * 0.03 : 0; g.beginPath(); g.rect(0, 0, w, h); g.clip(); g.save(); g.translate(w / 2, h / 2); g.rotate(a); g.globalCompositeOperation = 'screen';
      for (let i = 0; i < 3; i++) { const cx = (r() - 0.5 + scorre) * W, l = W * tra(0.05, 0.3, e.dimensione / 100) * (0.4 + r() * 0.9), al = f * (0.24 + r() * 0.42), s = g.createLinearGradient(cx - l / 2, 0, cx + l / 2, 0); s.addColorStop(0, conAlfa(e.colore, 0)); s.addColorStop(0.1, conAlfa(e.colore, al)); s.addColorStop(0.55, conAlfa(e.colore, al * 0.62)); s.addColorStop(1, conAlfa(e.colore, 0)); g.fillStyle = s; g.fillRect(cx - l / 2, -H / 2, l, H); } g.restore();
      const ax = r() > 0.5 ? w : 0, ay = r() > 0.6 ? h : 0, s = g.createRadialGradient(ax, ay, 0, ax, ay, corto * 0.85); s.addColorStop(0, conAlfa(e.colore, f * 0.72)); s.addColorStop(0.4, conAlfa(e.colore, f * 0.26)); s.addColorStop(1, conAlfa(e.colore, 0)); g.globalCompositeOperation = 'screen'; g.fillStyle = s; g.fillRect(0, 0, w, h);
      for (let i = 0; i < Math.round(3 + f * 12); i++) { const x = r() * w, y = r() * h, l = corto * (0.03 + r() ** 2 * 0.45), an = r() * Math.PI; segno(g, arco({ x, y }, { x: x + Math.cos(an) * l, y: y + Math.sin(an) * l }, (r() - 0.5) * 0.1, 10), { colore: conAlfa('#fffdf5', (0.2 + r() * 0.5) * f), spessore: 0.7 + r() * 1.7, tremolio: 6, seme: i, punte: 1 }); } break;
    }
    case 'pioggia': {
      const n = Math.round(50 + f * 380), a = ((90 + (e.direzione || 12)) * Math.PI) / 180, vx = Math.cos(a), vy = Math.sin(a), gr = 0.5 + e.dimensione / 60; g.beginPath(); g.rect(0, 0, w, h); g.clip(); g.fillStyle = conAlfa('#16233f', 0.2 * f); g.fillRect(0, 0, w, h); g.lineCap = 'round'; const base = g.globalAlpha;
      for (let i = 0; i < n; i++) { const d = 0.3 + r() * 0.7, L = corto * (0.03 + 0.07 * d) * gr, v = h * (1.1 + d * 1.3), px = r() * (w + h * 0.5) - h * 0.25, giro = h + L * 2, y = ((r() * giro + v * t) % giro) - L, x = px + (vx / vy) * y; g.globalAlpha = base * (0.14 + 0.5 * d) * (0.5 + f * 0.5); g.strokeStyle = e.colore; g.lineWidth = (0.7 + 1.5 * d) * gr; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (vx / vy) * L, y + L); g.stroke(); }
      g.globalAlpha = base; const s = g.createLinearGradient(0, h * 0.72, 0, h); s.addColorStop(0, conAlfa(e.colore, 0)); s.addColorStop(1, conAlfa(e.colore, 0.14 * f)); g.fillStyle = s; g.fillRect(0, 0, w, h); break;
    }
    case 'lampi': fulmine(c, e, f, t); break;
    case 'neve': {
      const n = Math.round(40 + f * 320), vento = Math.sin((e.direzione * Math.PI) / 180) * 0.25; g.beginPath(); g.rect(0, 0, w, h); g.clip(); const base = g.globalAlpha;
      for (let i = 0; i < n; i++) { const d = r() ** 1.6, R = corto * (0.0016 + 0.0078 * d) * (0.5 + e.dimensione / 60), v = h * (0.05 + 0.13 * d), fase = r() * 6.3, giro = h + 4 * R, y = ((r() * giro + v * t) % giro) - 2 * R, x = ((((r() * w + y * vento + Math.sin(t * (0.6 + d) + fase) * corto * 0.012 * (1 + d)) % w) + w) % w); g.globalAlpha = base * (0.45 + 0.5 * d); if (R > corto * 0.0045) { const s = g.createRadialGradient(x, y, 0, x, y, R * 1.5); s.addColorStop(0, e.colore); s.addColorStop(0.45, conAlfa(e.colore, 0.75)); s.addColorStop(1, conAlfa(e.colore, 0)); g.fillStyle = s; g.fillRect(x - R * 1.5, y - R * 1.5, R * 3, R * 3); } else { g.fillStyle = e.colore; g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.fill(); } } break;
    }
  }
  g.restore();
}

/** Un lampo ogni tanto: il cielo si accende due volte di fila e una saetta scende dall'alto. Da fermo la saetta si vede sempre. */
function fulmine(c: Contesto, e: ElOverlay, f: number, t: number): void {
  const { g } = c, { w, h } = c.pagina, corto = Math.min(w, h), giro = 3.4, quale = Math.floor(t / giro), q = casuale(e.seme + quale * 101), quando = 0.5 + q() * 1.5, s = t - quale * giro - quando, luce = !c.animato ? 0.75 : s < 0 ? 0 : s < 0.09 ? 1 : s < 0.17 ? 0.25 : s < 0.26 ? 0.9 : Math.max(0, 0.7 * Math.exp(-(s - 0.26) * 5)); if (luce < 0.015) return;
  g.beginPath(); g.rect(0, 0, w, h); g.clip(); const x0 = w * (0.18 + q() * 0.64), y1 = h * tra(0.28, 0.72, e.dimensione / 100), base = g.globalAlpha; g.globalCompositeOperation = 'screen';
  const al = g.createRadialGradient(x0, h * 0.1, 0, x0, h * 0.1, Math.hypot(w, h) * 0.8); al.addColorStop(0, conAlfa(e.colore, 0.7 * f * luce)); al.addColorStop(0.5, conAlfa(e.colore, 0.26 * f * luce)); al.addColorStop(1, conAlfa(e.colore, 0.06 * f * luce)); g.fillStyle = al; g.fillRect(0, 0, w, h);
  const saetta = (x: number, y: number, fino: number, sp: number, giu: number): void => { const p = [{ x, y }]; let px = x, py = y; while (py < fino) { py += h * (0.02 + q() * 0.045); px += (q() - 0.5) * corto * 0.085; p.push({ x: px, y: py }); if (giu > 0 && q() < 0.24) saetta(px, py, py + (fino - py) * (0.25 + q() * 0.35), sp * 0.45, giu - 1); }
    g.lineJoin = 'round'; g.lineCap = 'round'; for (const [k, a] of [[7, 0.12], [3.2, 0.3], [1, 1]] as const) { g.globalAlpha = base * Math.min(1, luce * f * 1.3) * a; g.strokeStyle = k === 1 ? '#ffffff' : e.colore; g.lineWidth = sp * k; g.beginPath(); for (const [i, z] of p.entries()) if (i) g.lineTo(z.x, z.y); else g.moveTo(z.x, z.y); g.stroke(); } };
  saetta(x0, -10, y1, corto * 0.0058, 2); g.globalAlpha = base;
}

/** Il tempo che torna indietro: copie sfalsate della scena, velo blu, scie di luce e spirale appena accennata. */
function riavvolgi(c: Contesto, e: ElOverlay, f: number, t: number): void {
  const { g } = c, { w, h } = c.pagina, s = istantanea(c, w, h), a = (e.direzione * Math.PI) / 180, r = casuale(e.seme), pieno = e.effetto === 'riavvolgi', corto = Math.min(w, h), onda = c.animato ? Math.sin(t * 5) * 0.25 + 1 : 1;
  g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip();
  if (s) {
    const n = 7, passo = corto * tra(0.006, 0.034, e.dimensione / 100) * f * onda, base = g.globalAlpha;
    for (let i = n; i >= 1; i--) {
      const k = pieno ? 1 + i * 0.011 * f * onda : 1, dx = -Math.cos(a) * passo * i, dy = -Math.sin(a) * passo * i;
      g.globalAlpha = base * (pieno ? 0.2 : 0.34) * (1 - i / (n + 1)) * (0.6 + f * 0.6);
      g.globalCompositeOperation = pieno && i % 2 ? 'screen' : 'source-over';
      g.save(); g.translate(w / 2 + dx, h / 2 + dy); g.rotate(pieno ? i * 0.0022 * f : 0); g.scale(k, k); g.drawImage(s, -w / 2, -h / 2, w, h); g.restore();
    }
    g.globalAlpha = base; s.width = 0;
  }
  g.globalCompositeOperation = 'color'; g.fillStyle = conAlfa(e.colore, f * (pieno ? 0.5 : 0.22)); g.fillRect(0, 0, w, h);
  if (pieno) {
    g.globalCompositeOperation = 'screen';
    const q = g.createRadialGradient(w / 2, h / 2, corto * 0.16, w / 2, h / 2, Math.hypot(w, h) * 0.55); q.addColorStop(0, conAlfa(e.colore, 0)); q.addColorStop(0.62, conAlfa(e.colore, f * 0.18)); q.addColorStop(1, conAlfa(e.colore, f * 0.72)); g.fillStyle = q; g.fillRect(0, 0, w, h);
    const n = Math.round(10 + f * 26), giro = c.animato ? -t * 0.9 : 0;
    for (let i = 0; i < n; i++) {
      const an = r() * Math.PI * 2 + giro * (0.5 + r()), d = corto * (0.34 + r() * 0.5), l = 0.16 + r() * 0.5, p = [];
      for (let j = 0; j <= 14; j++) { const z = an + (l * j) / 14; p.push({ x: w / 2 + Math.cos(z) * d * (w > h ? 1.32 : 0.96), y: h / 2 + Math.sin(z) * d * (w > h ? 0.94 : 1.28) }); }
      segno(g, p, { colore: conAlfa(r() > 0.6 ? '#ffffff' : e.colore, (0.14 + r() * 0.4) * f), spessore: 1 + r() * 4.5, tremolio: 10, seme: e.seme + i, punte: 1 });
    }
    segno(g, spirale(w / 2, h / 2, corto * 0.05, corto * 0.46, 2.3, e.seme, 0.92), { colore: conAlfa('#ffffff', 0.1 * f), spessore: 3, tremolio: 20, seme: e.seme, punte: 1 });
  } else {
    g.globalCompositeOperation = 'screen';
    for (let i = 0; i < Math.round(6 + f * 22); i++) { const x = r() * w, y = r() * h, l = corto * (0.1 + r() * 0.5); segno(g, arco({ x, y }, { x: x - Math.cos(a) * l, y: y - Math.sin(a) * l }, (r() - 0.5) * 0.06, 12), { colore: conAlfa(e.colore, (0.1 + r() * 0.34) * f), spessore: 0.8 + r() * 3, tremolio: 4, seme: i, punte: 1 }); }
  }
  g.restore();
}
