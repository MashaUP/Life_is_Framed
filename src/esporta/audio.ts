// I suoni di una storia messi al loro posto nel tempo. Gli stessi conti servono all'anteprima, al montaggio e al video.
import { suono } from '../dati/suoni.ts';
import type { Id, TracciaAudio } from '../nucleo/tipi.ts';
import type { Scena } from './sequenza.ts';

export interface Posto { traccia: TracciaAudio; /** Secondi dall'inizio della storia. */ da: number; a: number }

/** Quando comincia e quando finisce ogni suono. Chi è legato a una scena la segue ovunque vada. */
export function orario(audio: readonly TracciaAudio[], scene: readonly Scena[], durata: number): Posto[] {
  const inizi = new Map(scene.map((s) => [s.pagina.id, s.inizio]));
  return audio.flatMap((traccia) => { if (traccia.scena && !inizi.has(traccia.scena)) return []; const da = (traccia.scena ? inizi.get(traccia.scena)! : 0) + traccia.inizio, a = Math.min(durata, da + traccia.durata); return a - da > 0.02 ? [{ traccia: a - da < traccia.durata - 0.001 ? { ...traccia, durata: a - da } /* se la storia finisce prima, la dissolvenza si fa lì */ : traccia, da, a }] : []; });
}

/** Il volume di un suono dopo «t» secondi dal suo inizio, dissolvenze comprese. */
export function volumeA(a: Pick<TracciaAudio, 'durata' | 'volume' | 'entra' | 'esce'>, t: number): number {
  if (t < 0 || t > a.durata) return 0;
  return a.volume * Math.min(a.entra > 0 ? Math.min(1, t / a.entra) : 1, a.esce > 0 ? Math.min(1, (a.durata - t) / a.esce) : 1);
}
/** I punti in cui il volume cambia pendenza: tra l'uno e l'altro è una retta, quindi bastano questi. */
export function pieghe(a: Pick<TracciaAudio, 'durata' | 'entra' | 'esce'>): number[] {
  const l = [0, a.durata]; if (a.entra > 0) l.push(Math.min(a.entra, a.durata)); if (a.esce > 0) l.push(Math.max(0, a.durata - a.esce)); if (a.entra + a.esce > a.durata) l.push((a.durata * a.entra) / (a.entra + a.esce));
  return [...new Set(l)].sort((x, y) => x - y);
}

/** Apre i suoni che servono. Quelli che non si aprono più si contano, gli altri si sentono lo stesso. */
export async function apriSuoni(posti: readonly Posto[]): Promise<{ suoni: Map<Id, AudioBuffer>; mancano: Id[] }> {
  const suoni = new Map<Id, AudioBuffer>(), mancano: Id[] = [];
  await Promise.all([...new Set(posti.map((p) => p.traccia.risorsa))].map((id) => suono(id).then((b) => { suoni.set(id, b); }, () => { mancano.push(id); })));
  return { suoni, mancano };
}

export class Suonatore {
  private nodi: { s: AudioBufferSourceNode; g: GainNode }[] = [];
  private readonly ctx: BaseAudioContext;
  private readonly uscita: AudioNode;
  private readonly posti: readonly Posto[];
  private readonly suoni: ReadonlyMap<Id, AudioBuffer>;
  constructor(ctx: BaseAudioContext, uscita: AudioNode, posti: readonly Posto[], suoni: ReadonlyMap<Id, AudioBuffer>) { this.ctx = ctx; this.uscita = uscita; this.posti = posti; this.suoni = suoni; }

  /** Fa partire tutto da un punto della storia: chi era già cominciato riprende da metà. */
  parti(da: number, quando = this.ctx.currentTime + 0.02): void {
    this.ferma();
    for (const { traccia: a, da: inizio, a: fine } of this.posti) {
      const b = this.suoni.get(a.risorsa); if (!b || fine - da < 0.02) continue;
      const passati = Math.max(0, da - inizio), t0 = quando + Math.max(0, inizio - da), resto = fine - inizio - passati, taglio = Math.min(a.taglio, Math.max(0, b.duration - 0.05)), giro = b.duration - taglio;
      if (!a.ripeti && passati >= giro) continue;
      const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.connect(g).connect(this.uscita);
      if (a.ripeti) { s.loop = true; s.loopStart = taglio; s.loopEnd = b.duration; }
      g.gain.setValueAtTime(volumeA(a, passati), t0); for (const p of pieghe(a)) if (p > passati && p <= passati + resto + 0.001) g.gain.linearRampToValueAtTime(volumeA(a, p), t0 + p - passati);
      s.start(t0, taglio + (a.ripeti ? passati % giro : passati)); s.stop(t0 + resto); this.nodi.push({ s, g });
    }
  }
  /** Smette in un attimo, senza il colpetto di quando si taglia un suono di netto. */
  ferma(): void { const t = this.ctx.currentTime; for (const { s, g } of this.nodi) { try { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.012); s.stop(t + 0.07); } catch { /* era già finito */ } } this.nodi = []; }
}
