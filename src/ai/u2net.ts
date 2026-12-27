// U²-Net leggero (Qin e altri, 2020, licenza Apache 2.0) eseguito con ONNX Runtime Web. Si carica solo quando serve.
import * as ort from 'onnxruntime-web/wasm';
import indirizzoWasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import { aderisci, riduci, type Pixel } from '../maschere/guidata.ts';
import { riempiBuchi, togliIsole, vuota, type Maschera } from '../maschere/maschera.ts';
import type { Rett } from '../nucleo/tipi.ts';
import { ritaglia, tensore } from './prepara.ts';

const LATO = 320;
let sessione: Promise<ort.InferenceSession> | null = null;

function apri(avanti?: (f: string) => void): Promise<ort.InferenceSession> {
  sessione ??= (async () => {
    avanti?.('Preparo il motore…');
    ort.env.wasm.numThreads = 1; // più fili richiederebbero intestazioni speciali che GitHub Pages non manda
    ort.env.wasm.wasmPaths = { wasm: indirizzoWasm };
    const r = await fetch(new URL(`${import.meta.env.BASE_URL}ai/u2netp.onnx`, document.baseURI));
    if (!r.ok) throw new Error('Il modello non è stato scaricato: controlla la connessione e riprova. Gli strumenti manuali funzionano lo stesso.');
    return ort.InferenceSession.create(new Uint8Array(await r.arrayBuffer()), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
  })();
  sessione.catch(() => { sessione = null; });
  return sessione;
}

export async function trova(foto: Pixel, riquadro: Rett | null, avanti?: (f: string) => void): Promise<Maschera> {
  const s = await apri(avanti);
  avanti?.('Cerco il soggetto…');
  await new Promise((q) => setTimeout(q, 30));
  // Con un riquadro si guarda solo quella parte (con un po' d'aria intorno): così si possono scegliere più soggetti nella stessa foto.
  const parte = riquadro ? ritaglia(foto, riquadro, 0.08) : { x: 0, y: 0, p: foto }, t = tensore(riduci(parte.p, 640), LATO);
  const u = await s.run({ [s.inputNames[0]!]: new ort.Tensor('float32', t, [1, 3, LATO, LATO]) }), d = u[s.outputNames[0]!]!.data as Float32Array;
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
  avanti?.('Rifinisco il bordo…');
  return aderisci(foto, riempiBuchi(togliIsole(m, 0.08), 0.004), Math.max(foto.w, foto.h) / 90);
}
