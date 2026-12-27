// Taglio minimo su una griglia a 8 vicini (algoritmo di Boykov e Kolmogorov). È il cuore del ritaglio guidato:
// divide i pixel in soggetto e sfondo passando dove i colori cambiano di più. Tutto in locale, senza reti neurali.

const SORGENTE = 1, POZZO = 2, TERMINALE = 8, ORFANO = 9, NESSUNO = 10;

/**
 * terminali[i] > 0: quanto il pixel tira verso il soggetto; < 0: verso lo sfondo.
 * vicini: per ogni direzione 0–3 (destra, giù, giù-destra, giù-sinistra) il peso del legame con quel vicino.
 * Restituisce 1 per i pixel del soggetto.
 */
export function tagliaGriglia(w: number, h: number, terminali: Float32Array, vicini: readonly [Float32Array, Float32Array, Float32Array, Float32Array]): Uint8Array {
  const n = w * h, DX = [1, 0, 1, -1, -1, 0, -1, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1], opposta = [4, 5, 6, 7, 0, 1, 2, 3];
  const passo = DX.map((dx, d) => dx + DY[d]! * w);
  // cap[d]: capacità residua dal pixel verso il vicino in direzione d
  const cap: Float32Array[] = vicini.map((v) => v.slice());
  for (let d = 0; d < 4; d++) {
    const c = new Float32Array(n), v = vicini[d]!, s = passo[d]!;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const xx = x + DX[d]!, yy = y + DY[d]!; const i = y * w + x; if (xx >= 0 && xx < w && yy < h) c[i + s] = v[i]!; else cap[d]![i] = 0; }
    cap.push(c);
  }
  const tr = terminali.slice(), albero = new Uint8Array(n), padre = new Uint8Array(n).fill(NESSUNO), tempo = new Int32Array(n), dist = new Int32Array(n);
  // coda circolare dei nodi attivi
  const coda = new Int32Array(n + 1), inCoda = new Uint8Array(n);
  let testa = 0, fine = 0, orologio = 0;
  const attiva = (i: number): void => { if (inCoda[i]) return; inCoda[i] = 1; coda[fine] = i; fine = fine === n ? 0 : fine + 1; };
  for (let i = 0; i < n; i++) if (tr[i]) { albero[i] = tr[i]! > 0 ? SORGENTE : POZZO; padre[i] = TERMINALE; dist[i] = 1; attiva(i); }
  let orfani: number[] = [];

  const aumenta = (s: number, dir: number): void => {
    const t = s + passo[dir]!;
    let b = cap[dir]![s]!;
    for (let i = s; ;) { const p = padre[i]!; if (p === TERMINALE) { b = Math.min(b, tr[i]!); break; } const su = i + passo[p]!; b = Math.min(b, cap[opposta[p]!]![su]!); i = su; }
    for (let i = t; ;) { const p = padre[i]!; if (p === TERMINALE) { b = Math.min(b, -tr[i]!); break; } b = Math.min(b, cap[p]![i]!); i += passo[p]!; }
    cap[dir]![s]! -= b; cap[opposta[dir]!]![t]! += b;
    for (let i = s; ;) {
      const p = padre[i]!;
      if (p === TERMINALE) { tr[i]! -= b; if (tr[i]! <= 1e-7) { tr[i] = 0; padre[i] = ORFANO; orfani.push(i); } break; }
      const su = i + passo[p]!, q = opposta[p]!;
      cap[p]![i]! += b; cap[q]![su]! -= b;
      if (cap[q]![su]! <= 1e-7) { cap[q]![su] = 0; padre[i] = ORFANO; orfani.push(i); }
      i = su;
    }
    for (let i = t; ;) {
      const p = padre[i]!;
      if (p === TERMINALE) { tr[i]! += b; if (tr[i]! >= -1e-7) { tr[i] = 0; padre[i] = ORFANO; orfani.push(i); } break; }
      const su = i + passo[p]!;
      cap[opposta[p]!]![su]! += b; cap[p]![i]! -= b;
      if (cap[p]![i]! <= 1e-7) { cap[p]![i] = 0; padre[i] = ORFANO; orfani.push(i); }
      i = su;
    }
  };

  /** Lunghezza della strada fino al terminale, o -1 se il nodo non è più collegato. */
  const origine = (j: number): number => {
    let i = j, d = 0;
    for (;;) {
      if (tempo[i] === orologio) { d += dist[i]!; break; }
      const p = padre[i]!;
      d++;
      if (p === TERMINALE) { tempo[i] = orologio; dist[i] = 1; break; }
      if (p === ORFANO || p === NESSUNO) return -1;
      i += passo[p]!;
    }
    let k = d;
    for (let q = j; tempo[q] !== orologio;) { tempo[q] = orologio; dist[q] = k--; q += passo[padre[q]!]!; }
    return d;
  };

  const adotta = (i: number): void => {
    const mio = albero[i]!, x = i % w, y = (i - x) / w;
    let meglio = -1, dm = 1e9;
    for (let d = 0; d < 8; d++) {
      const xx = x + DX[d]!, yy = y + DY[d]!;
      if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
      const j = i + passo[d]!;
      if (albero[j] !== mio) continue;
      if ((mio === SORGENTE ? cap[opposta[d]!]![j]! : cap[d]![i]!) <= 0) continue;
      const l = origine(j);
      if (l >= 0 && l < dm) { dm = l; meglio = d; }
    }
    if (meglio >= 0) { padre[i] = meglio; tempo[i] = orologio; dist[i] = dm + 1; return; }
    for (let d = 0; d < 8; d++) {
      const xx = x + DX[d]!, yy = y + DY[d]!;
      if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
      const j = i + passo[d]!;
      if (albero[j] !== mio) continue;
      if ((mio === SORGENTE ? cap[opposta[d]!]![j]! : cap[d]![i]!) > 0) attiva(j);
      if (padre[j] === opposta[d]) { padre[j] = ORFANO; orfani.push(j); }
    }
    albero[i] = 0; padre[i] = NESSUNO;
  };

  let i = -1;
  for (;;) {
    if (i < 0) {
      while (testa !== fine) { const q = coda[testa]!; testa = testa === n ? 0 : testa + 1; inCoda[q] = 0; if (padre[q] !== NESSUNO) { i = q; break; } }
      if (i < 0) break;
    }
    let trovato = -1, da = -1;
    const mio = albero[i]!, x = i % w, y = (i - x) / w;
    for (let d = 0; d < 8; d++) {
      const xx = x + DX[d]!, yy = y + DY[d]!;
      if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
      const j = i + passo[d]!;
      if ((mio === SORGENTE ? cap[d]![i]! : cap[opposta[d]!]![j]!) <= 0) continue;
      if (!albero[j]) { albero[j] = mio; padre[j] = opposta[d]!; tempo[j] = tempo[i]!; dist[j] = dist[i]! + 1; attiva(j); } else if (albero[j] !== mio) { if (mio === SORGENTE) { trovato = d; da = i; } else { trovato = opposta[d]!; da = j; } break; } else if (tempo[j]! <= tempo[i]! && dist[j]! > dist[i]!) { padre[j] = opposta[d]!; tempo[j] = tempo[i]!; dist[j] = dist[i]! + 1; }
    }
    orologio++;
    if (trovato < 0) { i = -1; continue; }
    aumenta(da, trovato);
    while (orfani.length) { const giro = orfani; orfani = []; for (const o of giro) if (padre[o] === ORFANO) adotta(o); }
    if (padre[i] === NESSUNO) i = -1;
  }
  const f = new Uint8Array(n);
  for (let k = 0; k < n; k++) f[k] = albero[k] === SORGENTE ? 1 : 0;
  return f;
}
