// I quadri già pensati. Ognuno vale per una foto, un ritaglio e un modo di dipingerla: si pensa una volta sola, fuori dal filo principale,
// e poi si stende a qualunque misura. Chi disegna chiede e, se non c'è ancora, riceve quello di prima e verrà richiamato.
import type { Dipinto, Raster, StileDipinto } from './dipinta.ts';
import type { Commissione } from './dipinta.worker.ts';

/** Come si prepara la foto da dipingere. Si chiama solo quando serve davvero. */
export type Prepara = () => { raster: Raster; stile: StileDipinto; soggetto: Uint8Array | null };
interface Attesa { chiave: string; foto: string; prepara: Prepara; fisso: boolean; si: ((d: Dipinto | null) => void)[] }

const TETTO = 24, fatti = new Map<string, Dipinto>(), ultimi = new Map<string, string>(), guasti = new Map<string, string>(), orecchie = new Set<() => void>(), numeri = new WeakMap<Dipinto, number>(); let fila: Attesa[] = [], ora: Attesa | null = null, conta = 0;
const avvisa = (): void => { for (const f of [...orecchie]) f(); };
/** Avvisa quando un quadro comincia, è pronto o non riesce. */
export const quandoDipinta = (f: () => void): (() => void) => { orecchie.add(f); return () => { orecchie.delete(f); }; };
/** Un numero diverso per ogni quadro: serve alle copie già disegnate per sapere se sono vecchie. */
export function numeroQuadro(d: Dipinto): number { let n = numeri.get(d); if (!n) numeri.set(d, (n = ++conta)); return n; }
/** Il quadro chiesto; se non c'è, l'ultimo della stessa foto, così muovendo un cursore non si torna alla fotografia. */
export function quadro(chiave: string, foto: string): { d: Dipinto; giusto: boolean } | null {
  const d = fatti.get(chiave); if (d) { fatti.delete(chiave); fatti.set(chiave, d); return { d, giusto: true }; }
  const u = fatti.get(ultimi.get(foto) ?? ''); return u ? { d: u, giusto: false } : null;
}
export const haQuadro = (chiave: string): boolean => fatti.has(chiave);
export const guastoQuadro = (chiave: string): string | null => guasti.get(chiave) ?? null;
export const riprovaQuadro = (chiave: string): void => { guasti.delete(chiave); avvisa(); };
export function dimenticaQuadri(): void { fatti.clear(); ultimi.clear(); guasti.clear(); }
export function mettiQuadro(chiave: string, foto: string, d: Dipinto): void { fatti.set(chiave, d); ultimi.set(foto, chiave); while (fatti.size > TETTO) fatti.delete(fatti.keys().next().value!); }

/** Mette in fila un quadro. Se della stessa foto ce n'è già uno che aspetta, il nuovo prende il suo posto: conta solo l'ultima versione. «fisso» = questo serve comunque. */
export function chiediQuadro(chiave: string, foto: string, prepara: Prepara, fisso = false): Promise<Dipinto | null> {
  const d = fatti.get(chiave); if (d) return Promise.resolve(d); if (guasti.has(chiave) && !fisso) return Promise.resolve(null);
  return new Promise((si) => {
    const stesso = ora?.chiave === chiave ? ora : fila.find((x) => x.chiave === chiave); if (stesso) { stesso.si.push(si); stesso.fisso ||= fisso; return; }
    const vecchio = fisso ? undefined : fila.find((x) => x.foto === foto && !x.fisso); if (vecchio) { fila = fila.filter((x) => x !== vecchio); for (const f of vecchio.si) f(null); }
    fila.push({ chiave, foto, prepara, fisso, si: [si] }); if (!ora) void avanti();
  });
}
async function avanti(): Promise<void> {
  while ((ora = fila.shift() ?? null)) {
    const a = ora; avvisa(); let d: Dipinto | null = null;
    try { d = await fai({ ...a.prepara(), volti: new URL('volti.bin', document.baseURI).href }); mettiQuadro(a.chiave, a.foto, d); guasti.delete(a.chiave); } catch (e) { guasti.set(a.chiave, (e as Error).message || 'errore'); }
    for (const f of a.si) f(d);
  }
  avvisa();
}

let operaio: Worker | null | undefined, giro = 0; const attese = new Map<number, { si: (d: Dipinto) => void; no: (e: Error) => void }>();
async function fai(c: Commissione): Promise<Dipinto> {
  if (operaio === undefined) try {
    operaio = new Worker(new URL('./dipinta.worker.ts', import.meta.url), { type: 'module' });
    operaio.onmessage = (e: MessageEvent<{ id: number; v?: Dipinto; errore?: string }>) => { const a = attese.get(e.data.id); attese.delete(e.data.id); if (e.data.v) a?.si(e.data.v); else a?.no(new Error(e.data.errore ?? 'errore')); };
    operaio.onerror = () => { for (const a of attese.values()) a.no(new Error('Il calcolo si è interrotto')); attese.clear(); operaio?.terminate(); operaio = undefined; };
  } catch { operaio = null; }
  const w = operaio; if (!w) { const { dipingi } = await import('./dipinta.worker.ts'); await new Promise((q) => setTimeout(q, 30)); return dipingi(c); }
  return new Promise((si, no) => { const id = ++giro; attese.set(id, { si, no }); w.postMessage({ id, c }, [c.raster.dati.buffer, ...(c.soggetto ? [c.soggetto.buffer] : [])] as ArrayBuffer[]); });
}
