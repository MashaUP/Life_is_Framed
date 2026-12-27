// I suoni delle storie: registrazioni, effetti, musica e ambienti. Li porta chi usa l'app, oppure li calcola l'app (sintesi.ts): dentro non c'è nessuna registrazione.
// Il file resta com'è nell'archivio; qui si controlla che si senta davvero, si misura e se ne disegna l'onda.
import { nuovoId } from '../nucleo/id.ts';
import type { Id, Risorsa } from '../nucleo/tipi.ts';
import { metti, prendi } from './db.ts';
import { ErroreImmagine } from './risorse.ts';
import { PRONTO, sintetizza } from './sintetizza.ts';

export const FORMATI_SUONO = 'audio/*,.mp3,.wav,.ogg,.oga,.opus,.m4a,.aac,.flac,.webm,.weba';
/** Oltre questa misura un suono aperto occuperebbe troppa memoria: un minuto in stereo sono circa 20 MB. */
const MASSIMO = 60 * 1024 * 1024, MINUTI = 20;

let muto: OfflineAudioContext | null = null;
/** Per aprire un file non serve un'uscita audio: basta un contesto che non suona, e il browser non chiede niente. */
const apri = (b: ArrayBuffer): Promise<AudioBuffer> => (muto ??= new OfflineAudioContext(2, 1, 48000)).decodeAudioData(b);

const aperti = new Map<Id, Promise<AudioBuffer>>();
/** Il suono pronto da mandare alle casse. Restano in memoria gli ultimi otto. */
export function suono(id: Id): Promise<AudioBuffer> {
  let p = aperti.get(id);
  if (!p) {
    p = id.startsWith(PRONTO) ? sintetizza(id.slice(PRONTO.length)) : prendi('risorse', id).then(async (r) => {
      if (!r) throw new ErroreImmagine('Questo suono non è più su questo dispositivo.'); if (!r.ricetta) return apri(await r.blob.arrayBuffer());
      // I suoni dell'app si ripetono senza giunte: la coda che aggiunge la compressione si taglia. Se il file non si apre, si rifanno
      const b = await r.blob.arrayBuffer().then(apri).catch(() => sintetizza(r.ricetta!)), n = Math.round((r.secondi ?? b.duration) * b.sampleRate); if (b.length <= n) return b;
      const c = new AudioBuffer({ numberOfChannels: b.numberOfChannels, length: n, sampleRate: b.sampleRate }); for (let i = 0; i < b.numberOfChannels; i++) c.copyToChannel(b.getChannelData(i).subarray(0, n), i); return c;
    });
    p.catch(() => aperti.delete(id)); aperti.set(id, p); while (aperti.size > 8) aperti.delete(aperti.keys().next().value!);
  } else { aperti.delete(id); aperti.set(id, p); }
  return p;
}

const TIPI: Record<string, string> = { mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', m4a: 'audio/mp4', aac: 'audio/aac', flac: 'audio/flac', webm: 'audio/webm', weba: 'audio/webm' };
export async function importaSuono(f: Blob, nome: string): Promise<Risorsa> {
  if (!f.size) throw new ErroreImmagine('Il file è vuoto.');
  if (f.size > MASSIMO) throw new ErroreImmagine(`«${nome}» è troppo grande: il massimo è 60 MB.`);
  const est = nome.toLowerCase().split('.').pop() ?? '', mime = /^(audio|video)\//.test(f.type) ? f.type : TIPI[est] ?? 'audio/mpeg'; let b: AudioBuffer;
  try { b = await apri(await f.arrayBuffer()); } catch { throw new ErroreImmagine(`Il browser non riesce ad aprire «${nome}». Vanno bene MP3, WAV, OGG, M4A e FLAC non protetti.`); }
  if (b.duration < 0.05) throw new ErroreImmagine(`In «${nome}» non c’è nessun suono.`);
  if (b.duration > MINUTI * 60) throw new ErroreImmagine(`«${nome}» dura più di ${MINUTI} minuti: taglialo prima di aggiungerlo.`);
  const id = nuovoId('audio'), r: Risorsa = { id, tipo: 'audio', nome: nome.replace(/\.[a-z0-9]{2,5}$/i, '').slice(0, 120) || 'Suono', mime, w: 0, h: 0, byte: f.size, creato: Date.now(), scatto: '', secondi: b.duration, blob: new Blob([f], { type: mime }) };
  await metti('risorse', r); aperti.set(id, Promise.resolve(b));
  return r;
}

const onde = new Map<string, Float32Array>();
/** L'onda da disegnare: il valore più alto di ogni tratto, da 0 a 1. */
export function onda(b: AudioBuffer, id: Id, punti = 600): Float32Array {
  const k = `${id}/${punti}`; let v = onde.get(k); if (v) return v;
  v = new Float32Array(punti); const canali = Array.from({ length: Math.min(2, b.numberOfChannels) }, (_, i) => b.getChannelData(i)), n = b.length; let max = 0;
  // Di ogni tratto si guarda un campione ogni tanto: l'occhio non distingue di più
  for (let i = 0; i < punti; i++) { const da = Math.floor((i * n) / punti), a = Math.max(da + 1, Math.floor(((i + 1) * n) / punti)), passo = Math.max(1, Math.floor((a - da) / 240)); let m = 0; for (const c of canali) for (let j = da; j < a; j += passo) { const x = Math.abs(c[j]!); if (x > m) m = x; } v[i] = m; if (m > max) max = m; }
  if (max > 0) for (let i = 0; i < punti; i++) v[i]! /= max;
  onde.set(k, v); return v;
}

// ── Registrare la voce ──────────────────────────────────────────────────────────────────────────────────────

const TIPI_VOCE = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm'];
export const puoRegistrare = (): boolean => typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && TIPI_VOCE.some((t) => MediaRecorder.isTypeSupported(t));

export interface Registrazione { /** Quanto forte si sente adesso, da 0 a 1. */ livello: () => number; ferma: () => Promise<Blob>; butta: () => void }
/** Chiede il microfono e comincia a registrare. Il microfono si spegne appena si ferma o si butta. */
export async function registraVoce(): Promise<Registrazione> {
  let flusso: MediaStream;
  try { flusso = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { throw new ErroreImmagine((e as Error).name === 'NotAllowedError' ? 'Manca il permesso di usare il microfono. Nel browser si dà dal lucchetto accanto all’indirizzo, su Android da Impostazioni › App › Life is Framed.' : 'Non trovo nessun microfono.', { cause: e }); }
  const mime = TIPI_VOCE.find((t) => MediaRecorder.isTypeSupported(t))!, r = new MediaRecorder(flusso, { mimeType: mime }), pezzi: Blob[] = [], ctx = new AudioContext(), a = ctx.createAnalyser(), v = new Uint8Array(512);
  a.fftSize = 512; ctx.createMediaStreamSource(flusso).connect(a);
  let acceso = true; const spegni = (): void => { if (!acceso) return; acceso = false; for (const x of flusso.getTracks()) x.stop(); void ctx.close().catch(() => {}); };
  r.ondataavailable = (e) => { if (e.data.size) pezzi.push(e.data); }; r.start(250);
  return {
    livello: () => { a.getByteTimeDomainData(v); let m = 0; for (const x of v) m = Math.max(m, Math.abs(x - 128)); return Math.min(1, m / 90); },
    ferma: () => new Promise((si) => { r.onstop = () => { spegni(); si(new Blob(pezzi, { type: mime.split(';')[0]! })); }; if (r.state === 'inactive') { spegni(); si(new Blob(pezzi, { type: mime.split(';')[0]! })); } else r.stop(); }),
    butta: () => { if (r.state !== 'inactive') r.stop(); spegni(); },
  };
}
