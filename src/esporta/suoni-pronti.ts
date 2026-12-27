// Aggiungere ai propri un suono dell'app: si calcola, si comprime e diventa un file come gli altri, che si può scaricare, tagliare e mettere in un backup.
import { scorri, metti } from '../dati/db.ts';
import { suonoPronto } from '../dati/sintesi.ts';
import { leggiRicetta, sintetizza } from '../dati/sintetizza.ts';
import { nuovoId } from '../nucleo/id.ts';
import type { Risorsa } from '../nucleo/tipi.ts';
import { comprimiSuono } from './filmato.ts';

/** Senza compressione: lo leggono tutti i browser. */
function inWav(b: AudioBuffer): Blob {
  const n = b.length, a = [b.getChannelData(0), b.getChannelData(Math.min(1, b.numberOfChannels - 1))] as const, t = new ArrayBuffer(44 + n * 4), v = new DataView(t), s = (o: number, x: string): void => { for (let i = 0; i < x.length; i++) v.setUint8(o + i, x.charCodeAt(i)); };
  s(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, b.sampleRate, true); v.setUint32(28, b.sampleRate * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) for (const c of [0, 1] as const) v.setInt16(44 + i * 4 + c * 2, Math.round(Math.max(-1, Math.min(1, a[c][i]!)) * 32767), true); return new Blob([t], { type: 'audio/wav' });
}

/** Lo stesso suono, nella stessa versione, si salva una volta sola. */
export async function prendiPronto(ricetta: string): Promise<Risorsa> {
  let gia: Risorsa | null = null; await scorri('risorse', (r) => { if (r.ricetta === ricetta) gia = r; }); if (gia) return gia;
  const { chiave, seme } = leggiRicetta(ricetta) ?? { chiave: '', seme: 1 }, x = suonoPronto(chiave), b = await sintetizza(ricetta), blob = (await comprimiSuono(b)) ?? inWav(b);
  const r: Risorsa = { id: nuovoId('audio'), tipo: 'audio', nome: `${x!.nome}${seme > 1 ? ` ${seme}` : ''}`, mime: blob.type, w: 0, h: 0, byte: blob.size, creato: Date.now(), scatto: '', secondi: b.duration, blob, ricetta }; await metti('risorse', r); return r;
}
