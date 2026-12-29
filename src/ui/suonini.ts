// Suoni di matita e di carta, fatti sul momento con qualche centesimo di secondo di rumore. Spenti di partenza: si accendono in Impostazioni › Movimento.
import { preferenze } from './usa.ts';

type Suonino = 'matita' | 'clic' | 'via' | 'carta';
/** Per ognuno: quanto dura, dove sta il suo timbro, quanto è forte, quanti graffi. */
const FORMA: Record<Suonino, { dura: number; hz: number; q: number; forte: number; graffi: number }> = { matita: { dura: 0.42, hz: 3400, q: 0.9, forte: 0.09, graffi: 5 }, clic: { dura: 0.05, hz: 2100, q: 2.4, forte: 0.16, graffi: 1 }, via: { dura: 0.2, hz: 900, q: 0.7, forte: 0.08, graffi: 1 }, carta: { dura: 0.3, hz: 1700, q: 0.6, forte: 0.07, graffi: 2 } };
let ctx: AudioContext | null = null, ultimo = 0;
export function fruscio(che: Suonino): void {
  if (!preferenze().suoni || typeof AudioContext === 'undefined') return;
  const ora = performance.now(); if (ora - ultimo < 90) return; ultimo = ora; // più modifiche insieme fanno un suono solo
  try {
    ctx ??= new AudioContext(); if (ctx.state === 'suspended') void ctx.resume();
    const f = FORMA[che], n = Math.ceil(ctx.sampleRate * f.dura), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) { const t = i / n, colpo = Math.abs(Math.sin(Math.PI * f.graffi * t)); d[i] = (Math.random() * 2 - 1) * colpo * (1 - t) ** 1.4; }
    const s = ctx.createBufferSource(), filtro = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; filtro.type = 'bandpass'; filtro.frequency.value = f.hz; filtro.Q.value = f.q; g.gain.value = f.forte;
    s.connect(filtro).connect(g).connect(ctx.destination); s.start(); s.onended = () => { s.disconnect(); filtro.disconnect(); g.disconnect(); };
  } catch { /* senza suono si lavora lo stesso */ }
}
