// Il video fatto fotogramma per fotogramma, senza orologio: ogni istante si disegna con calma, si comprime con i codificatori del browser e si scrive nel file.
// Non salta fotogrammi su un dispositivo lento, va più veloce del tempo vero su uno rapido, e continua anche se si guarda un'altra scheda.
import type { Tela } from '../disegno/tela.ts';
import { scrittore, type Contenitore, type PistaAudio, type PistaVideo } from './contenitori.ts';

export interface Piano { in: Contenitore; codec: PistaVideo['codec']; video: VideoEncoderConfig; audio: AudioEncoderConfig | null }
const FREQUENZA = 48_000;

/** Livello di H.264 che basta per quella misura e quel ritmo. */
export function livello(w: number, h: number, fps: number): string {
  const mb = Math.ceil(w / 16) * Math.ceil(h / 16); for (const [n, s, l] of [[3600, 108_000, '1f'], [5120, 216_000, '20'], [8192, 245_760, '28'], [8704, 522_240, '2a'], [22_080, 589_824, '32'], [36_864, 983_040, '33']] as const) if (mb <= n && mb * fps <= s) return l; return '34';
}
const audioPer = (codec: string): AudioEncoderConfig => ({ codec, sampleRate: FREQUENZA, numberOfChannels: 2, bitrate: codec === 'opus' ? 128_000 : 160_000 });
const suona = async (codec: string): Promise<boolean> => typeof AudioEncoder !== 'undefined' && AudioEncoder.isConfigSupported(audioPer(codec)).then((x) => !!x.supported, () => false);

/** I modi di fare il video che questo browser regge davvero, dal più adatto a girare ovunque. Vuoto se non sa comprimere fotogrammi. */
export async function piani(w: number, h: number, fps: number, bitrate: number, suoni: boolean): Promise<Piano[]> {
  if (typeof VideoEncoder === 'undefined') return []; const base = { width: w, height: h, bitrate, framerate: fps, latencyMode: 'quality' as const }, sa = async (v: VideoEncoderConfig): Promise<boolean> => VideoEncoder.isConfigSupported(v).then((x) => !!x.supported, () => false), l = livello(w, h, fps);
  let avc: VideoEncoderConfig | null = null; for (const p of ['6400', '4d00', '42e0']) { const v = { ...base, codec: `avc1.${p}${l}`, avc: { format: 'avc' as const } }; if (await sa(v)) { avc = v; break; } }
  let vp: { codec: 'vp9' | 'vp8'; v: VideoEncoderConfig } | null = null; for (const [codec, c] of [['vp9', `vp09.00.${w * h > 2_228_224 ? '51' : '41'}.08`], ['vp8', 'vp8']] as const) { const v = { ...base, codec: c }; if (await sa(v)) { vp = { codec, v }; break; } }
  const aac = suoni && (await suona('mp4a.40.2')), opus = suoni && (await suona('opus')), r: Piano[] = [];
  if (avc && (!suoni || aac)) r.push({ in: 'mp4', codec: 'avc', video: avc, audio: suoni ? audioPer('mp4a.40.2') : null });
  if (vp && (!suoni || opus)) r.push({ in: 'webm', codec: vp.codec, video: vp.v, audio: suoni ? audioPer('opus') : null });
  if (avc && suoni && !aac && opus) r.push({ in: 'mp4', codec: 'avc', video: avc, audio: audioPer('opus') }); // si apre nei browser e in VLC, non in tutti i lettori: per questo viene dopo
  return r;
}

/** Lascia respirare la pagina. A differenza di un timer non rallenta quando la scheda è nascosta. */
let canale: MessageChannel | null = null; const attese: (() => void)[] = [];
export const respiro = (): Promise<void> => new Promise((si) => { if (typeof MessageChannel === 'undefined') { setTimeout(si); return; } if (!canale) { canale = new MessageChannel(); canale.port1.onmessage = () => attese.shift()?.(); } attese.push(si); canale.port2.postMessage(0); });

export interface Lavoro {
  tela: Tela; durata: number; fps: number; piano: Piano;
  /** Disegna sulla tela l'istante dato, in secondi. */ disegna: (t: number) => void;
  /** I suoni da un istante, per tanti secondi: stereo, a 48.000 campioni al secondo. */ suoni?: ((da: number, quanto: number) => Promise<AudioBuffer>) | undefined;
  avanti?: ((secondi: number, tot: number) => void) | undefined; ferma?: AbortSignal | undefined;
}
const FINESTRA = 5;

export async function componiFilmato(o: Lavoro): Promise<Blob> {
  const { tela, fps, piano } = o, tot = Math.max(1, Math.round(o.durata * fps)), lungo = tot / fps, uno = 1e6 / fps; let guasto: Error | null = null, pv: PistaVideo | null = null, pa: PistaAudio | null = null; const prima: { video: boolean; c: Parameters<ReturnType<typeof scrittore>['video']>[0] }[] = [];
  let file: ReturnType<typeof scrittore> | null = null; const conSuoni = !!piano.audio && !!o.suoni;
  // Com'è fatto un codec lo dice il codificatore insieme al primo pezzo: finché non hanno parlato tutti e due, i pezzi aspettano
  const arriva = (video: boolean, c: { byteLength: number; copyTo: (d: Uint8Array) => void; timestamp: number; duration: number | null; type: string }, durata: number): void => {
    const dati = new Uint8Array(c.byteLength); c.copyTo(dati); const x = { dati, t: Math.max(0, c.timestamp), durata: c.duration ?? durata, chiave: c.type === 'key' };
    if (!file && pv && (pa || !conSuoni)) { file = scrittore(piano.in, pv, pa); for (const y of prima.splice(0)) if (y.video) file.video(y.c); else file.audio(y.c); }
    if (!file) prima.push({ video, c: x }); else if (video) file.video(x); else file.audio(x);
  };
  const byte = (d: AllowSharedBufferSource | undefined): Uint8Array | null => (!d ? null : new Uint8Array(ArrayBuffer.isView(d) ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d.slice(0)) as Uint8Array);
  const v = new VideoEncoder({ output: (c, m) => { if (m?.decoderConfig && !pv) pv = { codec: piano.codec, w: tela.width, h: tela.height, fps, descrizione: byte(m.decoderConfig.description), colori: m.decoderConfig.colorSpace ?? null }; arriva(true, c, uno); }, error: (e) => { guasto ??= e; } });
  const a = conSuoni ? new AudioEncoder({ output: (c, m) => { if (m?.decoderConfig && !pa) pa = { codec: piano.audio!.codec === 'opus' ? 'opus' : 'aac', canali: m.decoderConfig.numberOfChannels, frequenza: m.decoderConfig.sampleRate, descrizione: byte(m.decoderConfig.description) }; arriva(false, c, piano.audio!.codec === 'opus' ? 20_000 : (1024 / FREQUENZA) * 1e6); }, error: (e) => { guasto ??= e; } }) : null;
  const controlla = (): void => { o.ferma?.throwIfAborted(); if (guasto) throw guasto; };
  try {
    v.configure(piano.video); a?.configure(piano.audio!); let sentito = 0;
    for (let i = 0; i < tot; i++) {
      controlla();
      if (a && i / fps >= sentito) { const b = await o.suoni!(sentito, Math.min(FINESTRA, lungo - sentito)); manda(a, b, Math.round(sentito * FREQUENZA)); sentito += FINESTRA; controlla(); }
      o.disegna(i / fps); const f = new VideoFrame(tela, { timestamp: Math.round(i * uno), duration: Math.round(uno) }); v.encode(f, { keyFrame: i % Math.max(1, Math.round(fps * 2)) === 0 }); f.close();
      o.avanti?.((i + 1) / fps, lungo); await respiro();
      while (v.encodeQueueSize > 3 && !guasto) { controlla(); await new Promise<void>((si) => { const via = setTimeout(si, 250); v.addEventListener('dequeue', () => { clearTimeout(via); si(); }, { once: true }); }); }
    }
    await v.flush(); await a?.flush(); controlla();
    if (!file) { if (!pv) throw new Error('Il video non si è formato. Prova con una misura più piccola.'); file = scrittore(piano.in, pv, pa); for (const y of prima.splice(0)) if (y.video) (file as ReturnType<typeof scrittore>).video(y.c); else (file as ReturnType<typeof scrittore>).audio(y.c); }
    return (file as ReturnType<typeof scrittore>).fine();
  } finally { if (v.state !== 'closed') v.close(); if (a && a.state !== 'closed') a.close(); }
}

/** Passa i suoni al codificatore un decimo di secondo per volta. */
export function manda(a: AudioEncoder, b: AudioBuffer, inizio: number): void {
  const canali = [b.getChannelData(0), b.getChannelData(Math.min(1, b.numberOfChannels - 1))] as const, P = 4800;
  for (let i = 0; i < b.length; i += P) { const n = Math.min(P, b.length - i), dati = new Float32Array(n * 2); dati.set(canali[0].subarray(i, i + n)); dati.set(canali[1].subarray(i, i + n), n); const d = new AudioData({ format: 'f32-planar', sampleRate: FREQUENZA, numberOfChannels: 2, numberOfFrames: n, timestamp: Math.round(((inizio + i) / FREQUENZA) * 1e6), data: dati }); a.encode(d); d.close(); }
}

/** Un suono fatto dall'app, compresso se il browser sa farlo e senza perdite altrimenti. */
export async function comprimiSuono(b: AudioBuffer): Promise<Blob | null> {
  // Solo Opus: AAC aggiunge un attimo di silenzio in testa e in coda, e ripetendo il suono si sentirebbe
  if (b.sampleRate !== FREQUENZA || !(await suona('opus')) || !document.createElement('audio').canPlayType('audio/webm;codecs=opus')) return null;
  let guasto: Error | null = null, pa: PistaAudio | null = null; const l: Parameters<ReturnType<typeof scrittore>['audio']>[0][] = [];
  const a = new AudioEncoder({ output: (c, m) => { const d = m?.decoderConfig; if (d && !pa) pa = { codec: 'opus', canali: d.numberOfChannels, frequenza: d.sampleRate, descrizione: d.description ? new Uint8Array(ArrayBuffer.isView(d.description) ? d.description.buffer.slice(d.description.byteOffset, d.description.byteOffset + d.description.byteLength) : d.description) as Uint8Array : null }; const dati = new Uint8Array(c.byteLength); c.copyTo(dati); l.push({ dati, t: Math.max(0, c.timestamp), durata: c.duration ?? 20_000, chiave: true }); }, error: (e) => { guasto ??= e; } });
  try { a.configure(audioPer('opus')); manda(a, b, 0); await a.flush(); if (guasto || !pa) return null; const s = scrittore('webm', null, pa); for (const c of l) s.audio(c); return s.fine(); } catch { return null; } finally { if (a.state !== 'closed') a.close(); }
}
