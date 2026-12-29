// Il battito di una musica e le scene che cambiano a tempo. Funzioni pure: niente browser, così si provano da sole.
import type { Pagina, TracciaAudio } from '../nucleo/tipi.ts';

/** Ogni quanti secondi cade un colpo, e dopo quanti dall'inizio del file cade il primo. */
export interface Battito { passo: number; primo: number }

/** I colpi che si sentono davvero nella storia: si parte da dove comincia il suono, si salta ciò che è stato tagliato e si contano le ripetizioni. */
export function colpi(a: Pick<TracciaAudio, 'taglio' | 'durata' | 'ripeti'>, da: number, lungo: number, b: Battito): number[] {
  const l: number[] = [], giro = Math.max(0.05, lungo - a.taglio), fine = a.ripeti ? a.durata : Math.min(a.durata, giro);
  for (let t0 = 0; t0 < fine && l.length < 20_000; t0 += giro) for (let k = Math.ceil((a.taglio - b.primo) / b.passo - 1e-6); ; k++) { const q = b.primo + k * b.passo - a.taglio; if (q >= giro - 1e-6 || t0 + q > fine + 1e-6) break; if (q >= -1e-6) l.push(da + t0 + Math.max(0, q)); }
  return l;
}

/**
 * Allunga o accorcia ogni scena quanto basta perché il cambio cada sul colpo più vicino. Una scena dura almeno mezzo secondo per battuta,
 * e quelle dove la musica non c'è restano come sono. «durata» è quanto dura davvero, contando le battute che si leggono una alla volta; «da» è quando comincia la prima.
 */
export function aTempo(scene: readonly { pagina: Pagina; durata: number }[], quando: readonly number[], da = 0): Pagina[] {
  let t = da; const passo = quando.length > 1 ? quando[1]! - quando[0]! : 1;
  return scene.map(({ pagina: p, durata }) => {
    const n = durata / Math.max(0.5, p.durata), meta = t + durata, minimo = t + 0.5 * n - 1e-6; let v: number | null = null;
    for (const c of quando) { if (c < minimo) continue; if (v === null || Math.abs(c - meta) < Math.abs(v - meta)) v = c; else break; }
    if (v === null || Math.abs(v - meta) > passo * 1.01 + 0.5 * n) { t = meta; return p; }
    const d = Math.min(60, Math.round(((v - t) / n) * 1000) / 1000); t += d * n; return Math.abs(d - p.durata) < 0.0015 ? p : { ...p, durata: d };
  });
}

/**
 * Il battito di una musica qualunque, stimato: si guarda quanto cresce il suono in tre fasce, si cerca ogni quanto si ripete e da dove parte.
 * Null quando non c'è niente che si ripeta abbastanza: note lunghe, voce, rumori. È una stima: chi la usa deve dirlo.
 */
export function stimaBattito(x: Float32Array, hz: number): Battito | null {
  const passo = Math.max(1, Math.round(hz / 100)), F = hz / passo, n = Math.min(Math.floor(x.length / passo), Math.round(F * 150)); if (n < F * 6) return null;
  // Quanto cresce l'energia, istante per istante, in basso, in mezzo e in alto
  const a1 = 1 - Math.exp((-2 * Math.PI * 160) / hz), a2 = 1 - Math.exp((-2 * Math.PI * 1800) / hz), e = [new Float32Array(n), new Float32Array(n), new Float32Array(n)]; let b = 0, m = 0;
  for (let i = 0; i < n; i++) { let s0 = 0, s1 = 0, s2 = 0; for (let j = i * passo; j < (i + 1) * passo; j++) { const v = x[j]!; b += (v - b) * a1; m += (v - m) * a2; const q = m - b, w = v - m; s0 += b * b; s1 += q * q; s2 += w * w; } e[0]![i] = Math.log(1e-7 + s0 / passo); e[1]![i] = Math.log(1e-7 + s1 / passo); e[2]![i] = Math.log(1e-7 + s2 / passo); }
  const o = new Float32Array(n); for (const y of e) for (let i = 2; i < n; i++) o[i]! += Math.max(0, y[i]! - y[i - 2]!);
  const largo = Math.round(F * 0.6), c = new Float32Array(n); let som = 0; for (let i = 0; i < n; i++) { som += o[i]!; if (i >= largo * 2) som -= o[i - largo * 2]!; const k = i - largo; if (k >= 0) c[k] = Math.max(0, o[k]! - som / Math.min(i + 1, largo * 2)); }
  // Una nota tenuta oscilla di pochissimo, ma sempre uguale: senza questa soglia sembrerebbe un battito
  let forza = 0; for (const v of c) forza += v * v; if (forza / n < 0.02) return null;
  const auto = (r: number): number => { let s = 0; for (let i = Math.ceil(r); i < n; i++) s += c[i]! * c[i - r]!; return s / (n - r); }, zero = forza / n, base: number[] = [], MIN = Math.floor((60 / 180) * F), MAX = Math.ceil((60 / 50) * F);
  for (let r = 0; r <= MAX * 4; r++) base[r] = r >= MIN && r < n / 2 ? auto(r) / zero : 0;
  // Un battito vero si ripete anche a due, tre e quattro giri di distanza. A parità si preferisce quello intorno ai cento al minuto
  let meglio = 0, voto = -1; for (let r = MIN; r <= MAX; r++) { let s = 0, k = 0; for (let g = 1; g <= 4; g++) { const q = r * g; if (q + 1 >= base.length || q >= n / 2) break; s += Math.max(base[q - 1] ?? 0, base[q]!, base[q + 1] ?? 0) / g ** 0.3; k += 1 / g ** 0.3; } const v = (s / k) * Math.exp(-0.5 * (Math.log2((60 * F) / r / 100) / 0.9) ** 2); if (v > voto) { voto = v; meglio = r; } }
  if (!meglio || voto < 0.09) return null;
  // Con il passo grezzo si prova un pettine su tutta la musica: conta il centesimo di secondo, perché dopo cento battiti l'errore è cento volte tanto
  const pettine = (p: number, f: number): number => { let s = 0, k = 0; for (let q = f; q < n - 1; q += p) { const i = Math.floor(q), u = q - i; s += c[i]! * (1 - u) + c[i + 1]! * u; k++; } return s / Math.max(1, k); };
  let best = { p: meglio, f: 0, v: -1 }; const larghezza = 0.02 * meglio, fini = Math.max(0.004, (0.25 * meglio) / n) * 2;
  for (let p = meglio - larghezza; p <= meglio + larghezza; p += fini) for (let f = 0; f < p; f += 1) { const v = pettine(p, f); if (v > best.v) best = { p, f, v }; }
  let medio = 0; for (const v of c) medio += v; medio /= n; if (best.v < medio * 1.8) return null;
  return { passo: best.p / F, primo: (best.f + 0.5) / F };
}
