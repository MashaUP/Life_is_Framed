// Dalla pagina all'immagine finale. Si ridisegna tutto da capo a piena risoluzione, con le foto originali: non è uno screenshot dell'editor.
import { preparaQuadri } from '../disegno/foto.ts';
import { disegnaPagina } from '../disegno/pagina.ts';
import { creaTela, type Tela } from '../disegno/tela.ts';
import { font } from '../nucleo/font.ts';
import { limita } from '../nucleo/geometria.ts';
import type { ElFoto, Id, Pagina, ProfiloEsportazione } from '../nucleo/tipi.ts';
import { perEsportare, type FornitorePieno } from '../dati/risorse.ts';
import { risorseDi } from '../dati/progetti.ts';
import { bordoDi, perStampa } from './stampa.ts';

export interface Disposizione { w: number; h: number; k: number; x: number; y: number; /** Quota di pagina che resta fuori (0 = niente viene tagliato). */ tagliata: number; /** Margine vuoto tutto attorno, in pixel. */ bordo: number }

/** Pixel per unità che conservano tutta la definizione della foto principale. */
export function scalaOriginale(p: Pagina): number {
  const foto = p.elementi.filter((e): e is ElFoto => e.tipo === 'foto' && e.visibile && e.origine.w > 0);
  if (!foto.length) return 2;
  const densita = (f: ElFoto): number => ((f.giri % 2 ? f.origine.h : f.origine.w) * f.ritaglio.w) / (f.w * f.scala), princ = foto.find((f) => f.principale);
  return limita(princ ? densita(princ) : Math.max(...foto.map(densita)), 1, 8);
}

/** Calcola misure e posizione della pagina dentro il formato scelto. */
export function disponi(p: Pick<Pagina, 'w' | 'h'>, o: Pick<ProfiloEsportazione, 'w' | 'h' | 'adatta' | 'stampa'>, kOriginale: number): Disposizione {
  o = perStampa(o, p); const bordo = bordoDi(o);
  if (o.adatta === 'originale' || (!o.w && !o.h)) return { w: Math.round(p.w * kOriginale), h: Math.round(p.h * kOriginale), k: kOriginale, x: 0, y: 0, tagliata: 0, bordo: 0 };
  const w = Math.round(o.w || (o.h * p.w) / p.h), h = Math.round(o.h || (o.w * p.h) / p.w), a = w - 2 * bordo, b = h - 2 * bordo, k = o.adatta === 'riempi' ? Math.max(a / p.w, b / p.h) : Math.min(a / p.w, b / p.h);
  return { w, h, k, x: (w - p.w * k) / 2, y: (h - p.h * k) / 2, tagliata: Math.max(0, 1 - (a * b) / (Math.max(a, p.w * k) * Math.max(b, p.h * k))), bordo };
}

export class ErroreEsportazione extends Error {}

/** Controlla che la tela esista davvero: oltre un certo limite i browser la creano vuota senza dire niente. */
function telaValida(w: number, h: number): { tela: Tela; g: CanvasRenderingContext2D } | null {
  try { const t = creaTela(w, h); t.g.fillStyle = '#fff'; t.g.fillRect(w - 1, h - 1, 1, 1); const ok = t.g.getImageData(w - 1, h - 1, 1, 1).data[3] === 255; t.g.clearRect(0, 0, w, h); if (ok) return t; t.tela.width = 0; } catch { /* sotto */ }
  return null;
}

export async function assicuraFont(pagine: readonly Pagina[]): Promise<void> {
  const chiavi = new Set<string>(['fredoka-600', 'patrick-hand-400', 'coming-soon-400', 'share-tech-mono-400']);
  JSON.stringify(pagine.map((p) => p.elementi), (k, v: unknown) => { if ((k === 'font') && typeof v === 'string') chiavi.add(v); return v; });
  await Promise.all([...chiavi].map((k) => document.fonts.load(`24px "${font(k).famiglia}"`, 'Aàè').catch(() => [])));
}

export interface OpzioniResa { trasparente?: boolean; tempo?: number; animato?: boolean; solo?: Parameters<typeof disegnaPagina>[2]['solo'] }
export interface Resa { tela: Tela; disposizione: Disposizione; /** Vero se il dispositivo non regge la misura chiesta e l'immagine è stata ridotta. */ ridotta: boolean; /** La larghezza chiesta, in pixel. */ piena: number; /** Foto e maschere che la pagina voleva e che non ci sono. */ mancano: Id[] }

export async function rendiPagina(p: Pagina, prof: Pick<ProfiloEsportazione, 'w' | 'h' | 'adatta' | 'colore' | 'stampa'>, o: OpzioniResa = {}, risorse?: FornitorePieno): Promise<Resa> {
  await assicuraFont([p]);
  const ids = risorseDi([p]), r = risorse ?? (await perEsportare(ids.immagini, ids.maschere));
  try {
    await preparaQuadri([p], r);
    let d = disponi(p, prof, scalaOriginale(p)), ridotta = false; const piena = d.w;
    for (let giro = 0; giro < 7; giro++) {
      const t = telaValida(d.w, d.h);
      if (t) {
        try {
          if (!o.trasparente) { t.g.fillStyle = prof.colore || '#ffffff'; t.g.fillRect(0, 0, d.w, d.h); }
          t.g.save(); if (d.bordo) { t.g.beginPath(); t.g.rect(d.bordo, d.bordo, d.w - 2 * d.bordo, d.h - 2 * d.bordo); t.g.clip(); } t.g.translate(Math.round(d.x), Math.round(d.y));
          disegnaPagina(t.g, p, { k: d.k, risorse: r, finale: true, esatto: true, senzaSfondo: o.trasparente ?? false, tempo: o.tempo ?? 0, animato: o.animato ?? false, ...(o.solo ? { solo: o.solo } : {}) });
          t.g.restore();
          return { tela: t.tela, disposizione: d, ridotta, piena, mancano: [...r.mancano] };
        } catch (e) { t.tela.width = 0; if (!(e instanceof RangeError) && !/memory|alloc|insufficiente|out of/i.test((e as Error).message)) throw e; }
      }
      ridotta = true;
      d = { w: Math.round(d.w * 0.75), h: Math.round(d.h * 0.75), k: d.k * 0.75, x: d.x * 0.75, y: d.y * 0.75, tagliata: d.tagliata, bordo: Math.round(d.bordo * 0.75) };
    }
    throw new ErroreEsportazione('Questo dispositivo non ha abbastanza memoria per creare l’immagine. Scegli una misura più piccola.');
  } finally { if (!risorse) r.libera(); }
}
