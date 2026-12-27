// Le tre reti neurali girano qui, in un filo a parte: la pagina resta scorrevole e il lavoro si può interrompere davvero.
// U²-Net leggero (ritaglio), EfficientDet-Lite2 (dove sono le cose), MobileNet V3 (che cosa sono). Nessuna foto esce dal dispositivo.
import * as ort from 'onnxruntime-web/wasm';
import indirizzoWasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import { aderisci, riduci, type Pixel } from '../maschere/guidata.ts';
import { senzaFili } from '../maschere/distanza.ts';
import { riempiBuchi, riquadroMaschera, togliIsole, vuota, type Maschera } from '../maschere/maschera.ts';
import type { Rett } from '../nucleo/tipi.ts';
import { firmaDi } from './firma.ts';
import { decidi, decifra, ipotesi, quadro, senzaDoppioni, uguali, type Ipotesi, type Trovato } from './guarda.ts';
import { ritaglia, tensore } from './prepara.ts';
import type { Risultato } from './tipi.ts';

export type Fase = 'motore' | 'modello' | 'cerca' | 'guarda' | 'ritaglia' | 'bordo';
export type RichiestaAi = { op: 'soggetto'; foto: Pixel; riquadro: Rett | null } | { op: 'cose'; foto: Pixel } | { op: 'firma'; foto: Pixel; riquadro: Rett };

type Nome = 'u2netp' | 'efficientdet-lite2' | 'mobilenet-v3';
const aperte = new Map<Nome, Promise<ort.InferenceSession>>();
function apri(nome: Nome, base: string, avanti: (f: Fase) => void): Promise<ort.InferenceSession> {
  let s = aperte.get(nome);
  if (!s) {
    s = (async () => {
      avanti(aperte.size ? 'modello' : 'motore');
      ort.env.wasm.numThreads = 1; // più fili richiederebbero intestazioni speciali che GitHub Pages non manda
      ort.env.wasm.wasmPaths = { wasm: new URL(indirizzoWasm, base).href };
      const r = await fetch(new URL(`ai/${nome}.onnx`, base)).catch(() => null);
      if (!r?.ok) throw new Error('Il modello non è stato scaricato: controlla la connessione e riprova. Gli strumenti manuali funzionano lo stesso.');
      return ort.InferenceSession.create(new Uint8Array(await r.arrayBuffer()), { executionProviders: ['wasm'], graphOptimizationLevel: 'all', extra: { session: { disable_quant_qdq: '1' } } });
    })();
    aperte.set(nome, s); s.catch(() => aperte.delete(nome));
  }
  return s;
}
const gira = (s: ort.InferenceSession, t: Float32Array, lato: number): Promise<ort.InferenceSession.OnnxValueMapType> => s.run({ [s.inputNames[0]!]: new ort.Tensor('float32', t, [1, 3, lato, lato]) });

const LATO = 320;
/** Ritaglia il soggetto; con un riquadro guarda solo quella parte, con un po' d'aria intorno: così se ne possono scegliere più d'uno nella stessa foto. */
async function soggetto(foto: Pixel, riquadro: Rett | null, base: string, avanti: (f: Fase) => void): Promise<Maschera> {
  const s = await apri('u2netp', base, avanti); avanti('ritaglia');
  const parte = riquadro ? ritaglia(foto, riquadro, 0.08) : { x: 0, y: 0, p: foto }, u = await gira(s, tensore(riduci(parte.p, 640), LATO), LATO), d = u[s.outputNames[0]!]!.data as Float32Array;
  let min = Infinity, max = -Infinity;
  for (const v of d) { if (v < min) min = v; if (v > max) max = v; }
  if (max < 0.35) throw new Error('Non trovo un soggetto chiaro. Prova a indicarlo con un riquadro o con il pennello.');
  const m = vuota(foto.w, foto.h), { w, h } = parte.p, scala = 1 / (max - min || 1);
  for (let y = 0; y < h; y++) {
    const v = Math.min(LATO - 1.001, ((y + 0.5) * LATO) / h - 0.5), y0 = Math.max(0, Math.floor(v)), fy = Math.max(0, v - y0);
    for (let x = 0; x < w; x++) {
      const z = Math.min(LATO - 1.001, ((x + 0.5) * LATO) / w - 0.5), x0 = Math.max(0, Math.floor(z)), fx = Math.max(0, z - x0), i = y0 * LATO + x0;
      const q = ((d[i]! * (1 - fx) + d[i + 1]! * fx) * (1 - fy) + (d[i + LATO]! * (1 - fx) + d[i + LATO + 1]! * fx) * fy - min) * scala;
      m.dati[(y + parte.y) * foto.w + x + parte.x] = Math.max(0, Math.min(255, Math.round((q - 0.5) * 510 + 127)));
    }
  }
  avanti('bordo');
  const lato = Math.max(foto.w, foto.h); return riempiBuchi(togliIsole(senzaFili(aderisci(foto, riempiBuchi(togliIsole(m, 0.08), 0.004), lato / 90), lato / 60), 0.02), 0.004);
}

const guardaBene = async (s: ort.InferenceSession, p: Pixel): Promise<Float32Array> => (await gira(s, quadro(p, 224, 123, 0.009883185848593712, false).t, 224)).cose!.data as Float32Array;
/** Che cosa c'è nella foto: dove, che cosa, e qual è il soggetto principale. */
async function cose(foto: Pixel, base: string, avanti: (f: Fase) => void): Promise<Risultato> {
  const dove = await apri('efficientdet-lite2', base, avanti), che = await apri('mobilenet-v3', base, avanti);
  avanti('cerca');
  const q = quadro(foto, 448, 127, 1 / 128, true), u = await gira(dove, q.t, 448), grezzi = decifra(u.riquadri!.data as Float32Array, u.punti!.data as Float32Array, u.classe!.data as Int32Array, 448, q.kx, q.ky).slice(0, 12);
  avanti('guarda');
  const nome = async (p: Pixel): Promise<{ l: Ipotesi[]; firma: Int8Array }> => { const v = await guardaBene(che, p); return { l: ipotesi(v), firma: firmaDi(v) }; };
  let trovati: (Trovato & { firma?: Int8Array })[] = [];
  for (const g of grezzi) { if (g.cosa.categoria === 'persona') { trovati.push(g); continue; } const n = await nome(ritaglia(foto, g.riquadro, 0.06).p); trovati.push({ ...decidi(g, n.l), firma: n.firma }); }
  // Il soggetto che salta all'occhio può essere una cosa che il primo modello non conosce: si guarda anche quello.
  let principale: Risultato['principale'] = null;
  const m = await soggetto(foto, null, base, avanti).catch((e: unknown) => { if (String(e).includes('scaricato')) throw e; return null; }), r = m && riquadroMaschera(m);
  if (m && r) {
    const n = await nome(ritaglia(foto, r.riquadro, 0.06).p), persona = trovati.some((x) => x.cosa.categoria === 'persona' && uguali(x.riquadro, r.riquadro) > 0.3); principale = { maschera: m, riquadro: r.riquadro, ...(persona ? {} : { firma: n.firma }) };
    const v = n.l.find((x) => x.cosa.categoria !== 'persona' && x.cosa.categoria !== 'luogo'), stesso = trovati.find((x) => uguali(x.riquadro, r.riquadro) > 0.55);
    if (v && v.punti > 0.42 && !stesso && !trovati.some((x) => x.cosa === v.cosa)) {
      // Una cosa sola e sicura vale più dei pezzi incerti che il primo modello ci aveva visto dentro
      trovati = trovati.filter((x) => x.punti > Math.max(0.62, v.punti) || uguali(x.riquadro, r.riquadro) < 0.02);
      trovati.push({ ...v, riquadro: r.riquadro, firma: n.firma });
    }
  }
  const l = (await nome(foto)).l.find((x) => x.cosa.categoria === 'luogo');
  return { trovati: (senzaDoppioni(trovati) as typeof trovati).map((x) => ({ chiave: x.cosa.chiave, punti: x.punti, riquadro: x.riquadro, ...(x.firma ? { firma: x.firma } : {}) })), principale, luogo: l && l.punti > 0.35 ? { chiave: l.cosa.chiave, punti: l.punti } : null };
}

export const esegui = async (r: RichiestaAi, base: string, avanti: (f: Fase) => void): Promise<Maschera | Risultato | Int8Array> => (r.op === 'soggetto' ? soggetto(r.foto, r.riquadro, base, avanti) : r.op === 'firma' ? firmaDi(await guardaBene(await apri('mobilenet-v3', base, avanti), ritaglia(r.foto, r.riquadro, 0.06).p)) : cose(r.foto, base, avanti));

if (typeof document === 'undefined' && typeof self !== 'undefined') {
  let coda: Promise<unknown> = Promise.resolve();
  self.onmessage = (e: MessageEvent<{ id: number; r: RichiestaAi; base: string }>) => {
    const { id, r, base } = e.data;
    coda = coda.then(async () => { try { postMessage({ id, v: await esegui(r, base, (fase) => postMessage({ id, fase })) }); } catch (x) { postMessage({ id, errore: x instanceof Error ? x.message : String(x) }); } });
  };
}
