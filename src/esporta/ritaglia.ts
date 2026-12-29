// Soggetto scontornato: un'immagine trasparente ricavata dalla maschera, da usare come adesivo.
import { disegnaRitaglio, daFoto, fotoPronta, girata, preparaQuadri, sagoma } from '../disegno/foto.ts';
import { creaTela, type Tela } from '../disegno/tela.ts';
import { perEsportare, salvaTela } from '../dati/risorse.ts';
import { limita, riquadroDi } from '../nucleo/geometria.ts';
import { applica } from '../nucleo/matrice.ts';
import type { ElFoto, ElSoggetto, Pagina, Risorsa } from '../nucleo/tipi.ts';

export async function ritagliaSoggetto(pagina: Pagina, f: ElFoto, s: ElSoggetto, lato = 1600): Promise<Risorsa> { const tela = await ritaglio(pagina, f, s, lato), x = await salvaTela(tela, 'adesivo', s.nome, 'image/png'); tela.width = 0; return x; }
/** Il soggetto su fondo trasparente, senza scrivere niente nell'archivio. */
export async function ritaglio(pagina: Pagina, f: ElFoto, s: ElSoggetto, lato = 1600): Promise<Tela> {
  if (!s.riquadro || !s.maschera || !f.risorsa) throw new Error('Questo soggetto non ha ancora una selezione.');
  const r0 = s.riquadro, m = daFoto({ ...f, w: 1, h: 1, ritaglio: { x: 0, y: 0, w: 1, h: 1 } }), r = riquadroDi([[r0.x, r0.y], [r0.x + r0.w, r0.y], [r0.x + r0.w, r0.y + r0.h], [r0.x, r0.y + r0.h]].map(([x, y]) => { const q = applica(m, { x: x!, y: y! }); return { x: q.x + 0.5, y: q.y + 0.5 }; }));
  const a = 0.012, x0 = limita(r.x - a, 0, 1), y0 = limita(r.y - a, 0, 1), rit = { x: x0, y: y0, w: limita(r.x + r.w + a, 0, 1) - x0, h: limita(r.y + r.h + a, 0, 1) - y0 }, o = girata(f), pw = o.w * rit.w, ph = o.h * rit.h, k = Math.min(1, lato / Math.max(pw, ph));
  const n: ElFoto = { ...f, x: 0, y: 0, rot: 0, scala: 1, w: pw * k, h: ph * k, ritaglio: rit }, ris = await perEsportare([f.risorsa], [s.maschera]);
  try {
    const img = ris.immagine(f.risorsa), ma = ris.maschera(s.maschera); if (!img || !ma) throw new Error('La foto o la selezione non ci sono più.');
    await preparaQuadri([{ ...pagina, elementi: [n] }], ris);
    const { tela, g } = creaTela(n.w, n.h), c = { g, k: 1, pagina, risorse: ris, tempo: 0, animato: false, finale: true, esatto: true };
    g.setTransform(1, 0, 0, 1, n.w / 2, n.h / 2); g.drawImage(fotoPronta(c, n, img), -n.w / 2, -n.h / 2, n.w, n.h); g.globalCompositeOperation = 'destination-in'; disegnaRitaglio(g, sagoma(s.maschera, ma), n); return tela;
  } finally { ris.libera(); }
}
