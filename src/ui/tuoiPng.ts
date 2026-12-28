// «I tuoi PNG»: i disegni che hai già diventano adesivi. Lo sfondo nero, bianco o a quadretti se ne va da solo; tutto resta su questo dispositivo.
import { metti, prendi, scrivi } from '../dati/db.ts';
import { apriImmagine, riduciTela, salvaTela } from '../dati/risorse.ts';
import { creaTela } from '../disegno/tela.ts';
import { togliSfondo } from '../immagini/stacca.ts';
import { nuovoId } from '../nucleo/id.ts';
import { tn } from '../nucleo/lingue.ts';
import type { Id } from '../nucleo/tipi.ts';
import { avvisa, segnalaErrore } from './avvisi.tsx';
import type { FotoLetta } from './comuni.tsx';
import type { VoceDi } from './usa.ts';

export interface Pulita { id: Id; w: number; h: number }
/** Il lato lungo su cui si lavora: un adesivo più grande di così sulla pagina non guadagna niente. */
const LATO = 1800;

/** Toglie lo sfondo a un'immagine già importata e ne salva una copia pulita. Null se non c'era niente da togliere: è una foto, o era già a posto. */
export async function pulisci(id: Id, nome: string): Promise<Pulita | null> {
  const r = await prendi('risorse', id); if (!r) return null; const img = await apriImmagine(r.blob), t = riduciTela(img, LATO), g = t.getContext('2d', { willReadFrequently: true }); if ('close' in img) img.close(); if (!g) return null;
  const p = togliSfondo({ w: t.width, h: t.height, dati: g.getImageData(0, 0, t.width, t.height).data }); t.width = 0; if (!p) return null;
  const q = creaTela(p.w, p.h); q.g.putImageData(new ImageData(new Uint8ClampedArray(p.dati), p.w, p.h), 0, 0); const s = await salvaTela(q.tela, 'adesivo', nome); q.tela.width = 0; return { id: s.id, w: s.w, h: s.h };
}

/** Mette le immagini scelte tra gli adesivi, senza sfondo quando si può. Se ne è cambiata una, «Tieni lo sfondo» la rimette com'era. */
export async function importaAdesivi(v: readonly FotoLetta[], /** Riceve gli adesivi pronti; se restituisce una funzione, serve a rimettere l'originale dove è già stato usato. */ dopo?: (l: VoceDi<'adesivo'>[]) => ((da: Id, a: Pulita) => void) | undefined): Promise<VoceDi<'adesivo'>[]> {
  const ora = Date.now(), fatte: VoceDi<'adesivo'>[] = [], prima = new Map<string, Pulita>();
  for (const [i, x] of v.entries()) {
    const nome = x.nome || 'Adesivo', c = await pulisci(x.id, nome).catch((e: unknown) => { segnalaErrore(e, `«${nome}»:`); return null; }), id = nuovoId('voce'); if (c) prima.set(id, { id: x.id, w: x.w, h: x.h });
    const voce: VoceDi<'adesivo'> = { id, tipo: 'adesivo', nome, creato: ora + i, modificato: ora + i, dati: { risorsa: c?.id ?? x.id, w: c?.w ?? x.w, h: c?.h ?? x.h } }; await metti('libreria', voce); fatte.push(voce);
  }
  const rimetti = dopo?.(fatte), n = prima.size;
  avvisa(n ? (v.length > 1 ? `${tn(v.length, '{1} adesivo importato', '{1} adesivi importati')}. Ho tolto lo sfondo a ${n}.` : 'Adesivo aggiunto, senza lo sfondo.') : v.length > 1 ? tn(v.length, '{1} adesivo importato', '{1} adesivi importati') : 'Adesivo importato', n ? { dura: 9000, azione: { nome: 'Tieni lo sfondo', fai: () => { void (async (): Promise<void> => { try { await scrivi(fatte.flatMap((x) => { const q = prima.get(x.id); return q ? [{ t: 'libreria' as const, metti: { ...x, dati: { risorsa: q.id, w: q.w, h: q.h } } }] : []; })); for (const x of fatte) { const q = prima.get(x.id); if (q) rimetti?.(x.dati.risorsa, q); } } catch (e) { segnalaErrore(e); } })(); } } } : {});
  return fatte;
}
