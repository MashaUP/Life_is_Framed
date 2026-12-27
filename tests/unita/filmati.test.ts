// I contenitori dei video e i suoni calcolati: si rilegge il file scritto, pezzo per pezzo, senza fidarsi di chi l'ha fatto.
import './finto.ts';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CAMPIONI, corda, SUONI_PRONTI, suonoPronto } from '../../src/dati/sintesi.ts';
import { leggiRicetta } from '../../src/dati/sintetizza.ts';
import { scrittore, type Campione } from '../../src/esporta/contenitori.ts';
import { livello } from '../../src/esporta/filmato.ts';
import { casuale } from '../../src/nucleo/rumore.ts';

const FPS = 30, uno = (n: number, lungo: number, t: number, durata: number, chiave = true): Campione => ({ dati: new Uint8Array(lungo).fill(n), t, durata, chiave });
/** Tre secondi finti: un fotogramma ogni trentesimo, un suono ogni 20 millesimi, consegnati alla rinfusa come fanno i codificatori. */
async function scrivi(c: 'mp4' | 'webm'): Promise<{ b: Uint8Array; tipo: string; v: Campione[]; a: Campione[] }> {
  const v = Array.from({ length: 90 }, (_, i) => uno(i % 200, 20 + (i % 7), Math.round((i * 1e6) / FPS), Math.round(1e6 / FPS), i % 30 === 0)), a = Array.from({ length: 150 }, (_, i) => uno(200 + (i % 50), 9, i * 20_000, 20_000));
  const s = scrittore(c, { codec: c === 'mp4' ? 'avc' : 'vp9', w: 640, h: 360, fps: FPS, descrizione: c === 'mp4' ? new Uint8Array([1, 100, 0, 31]) : null, colori: null }, { codec: 'opus', canali: 2, frequenza: 48_000, descrizione: null });
  for (const x of v.slice(0, 40)) s.video(x); for (const x of a) s.audio(x); for (const x of v.slice(40)) s.video(x); const f = s.fine(); return { b: new Uint8Array(await f.arrayBuffer()), tipo: f.type, v, a };
}

describe('contenitori dei video', () => {
  it('MP4: l’indice sta davanti e ogni indirizzo porta al fotogramma giusto', async () => {
    const { b, tipo, v, a } = await scrivi('mp4'), d = new DataView(b.buffer); assert.equal(tipo, 'video/mp4');
    interface Box { t: string; da: number; a: number } const dentro = (da: number, fine: number): Box[] => { const l: Box[] = []; for (let i = da; i < fine;) { const n = d.getUint32(i); assert.ok(n >= 8 && i + n <= fine, `misura sbagliata a ${i}`); l.push({ t: String.fromCharCode(...b.subarray(i + 4, i + 8)), da: i + 8, a: i + n }); i += n; } return l; }, cerca = (x: Box, ...vie: string[]): Box => vie.reduce((y, t) => { const z = dentro(y.da, y.a).find((q) => q.t === t); assert.ok(z, `manca ${t}`); return z; }, x);
    const su = dentro(0, b.length); assert.deepEqual(su.map((x) => x.t), ['ftyp', 'moov', 'mdat']); const tracce = dentro(su[1]!.da, su[1]!.a).filter((x) => x.t === 'trak'); assert.equal(tracce.length, 2);
    for (const [k, campioni] of [v, a].entries()) {
      const st = cerca(tracce[k]!, 'mdia', 'minf', 'stbl'), n32 = (x: Box, i: number): number => d.getUint32(x.da + 4 + i * 4), misure = cerca(st, 'stsz'), gruppi = cerca(st, 'stsc'), dove = dentro(st.da, st.a).find((x) => x.t === 'stco' || x.t === 'co64')!, tempi = cerca(st, 'stts');
      assert.equal(n32(misure, 1), campioni.length); let tot = 0, quanti = 0; for (let i = 0; i < n32(tempi, 0); i++) { quanti += n32(tempi, 1 + i * 2); tot += n32(tempi, 1 + i * 2) * n32(tempi, 2 + i * 2); } assert.equal(quanti, campioni.length); const scala = d.getUint32(cerca(tracce[k]!, 'mdia', 'mdhd').da + 12); assert.ok(Math.abs(tot / scala - 3) < 0.02, `durata ${tot / scala}`);
      const regole = Array.from({ length: n32(gruppi, 0) }, (_, i) => [n32(gruppi, 1 + i * 3), n32(gruppi, 2 + i * 3)] as const); let i = 0; for (let g = 0; g < n32(dove, 0); g++) { let p = n32(dove, 1 + g); const per = [...regole].reverse().find(([da]) => da <= g + 1)![1]; for (let j = 0; j < per; j++, i++) { const c = campioni[i]!; assert.equal(n32(misure, 2 + i), c.dati.length); assert.equal(b[p], c.dati[0], `campione ${i}`); assert.equal(b[p + c.dati.length - 1], c.dati[0]); p += c.dati.length; } } assert.equal(i, campioni.length);
    }
    const chiavi = cerca(tracce[0]!, 'mdia', 'minf', 'stbl', 'stss'); assert.deepEqual([0, 1, 2].map((i) => d.getUint32(chiavi.da + 8 + i * 4)), [1, 31, 61]);
  });

  it('WebM: durata, indice e gruppi al loro posto', async () => {
    const { b, tipo, v, a } = await scrivi('webm'); assert.equal(tipo, 'video/webm'); interface El { id: number; da: number; a: number }
    const legge = (da: number, fine: number): El[] => { const l: El[] = []; for (let i = da; i < fine;) { const n = Math.clz32(b[i]!) - 23; let id = 0; for (let j = 0; j < n; j++) id = id * 256 + b[i + j]!; i += n; const m = Math.clz32(b[i]!) - 23; let x = b[i]! & (0xff >> m); for (let j = 1; j < m; j++) x = x * 256 + b[i + j]!; i += m; assert.ok(i + x <= fine, 'esce dal suo contenitore'); l.push({ id, da: i, a: i + x }); i += x; } return l; };
    const [testa, segmento] = legge(0, b.length); assert.equal(testa!.id, 0x1a45dfa3); assert.equal(segmento!.id, 0x18538067); const l = legge(segmento!.da, segmento!.a), info = l.find((x) => x.id === 0x1549a966)!, durata = legge(info.da, info.a).find((x) => x.id === 0x4489)!; assert.equal(new DataView(b.buffer).getFloat64(durata.da), 3000);
    const gruppi = l.filter((x) => x.id === 0x1f43b675); assert.equal(gruppi.length, 3); assert.equal(gruppi.flatMap((g) => legge(g.da, g.a).filter((x) => x.id === 0xa3)).length, v.length + a.length);
    const intero = (x: El): number => b.subarray(x.da, x.a).reduce((s, y) => s * 256 + y, 0), tappe = legge(l.at(-1)!.da, l.at(-1)!.a); assert.equal(l.at(-1)!.id, 0x1c53bb6b); assert.deepEqual(tappe.map((t) => { const p = legge(t.da, t.a), q = p.find((x) => x.id === 0xb7)!; return segmento!.da + intero(legge(q.da, q.a).find((x) => x.id === 0xf1)!); }), gruppi.map((g) => { let i = g.da - 1; while (!(b[i] === 0x1f && b[i + 1] === 0x43 && b[i + 2] === 0xb6 && b[i + 3] === 0x75)) i--; return i; }));
  });

  it('il livello H.264 segue misura e ritmo', () => { const n = (w: number, h: number): number => parseInt(livello(w, h, 30).slice(-2), 16); assert.ok(n(640, 360) <= n(1280, 720) && n(1280, 720) <= n(1920, 1080)); assert.equal(n(1920, 1080), 40); });
});

describe('suoni dell’app', () => {
  it('ogni suono si sente, non distorce e a parità di versione è sempre lo stesso', () => {
    assert.equal(SUONI_PRONTI.length, 22); assert.equal(new Set(SUONI_PRONTI.map((x) => x.chiave)).size, 22);
    for (const x of SUONI_PRONTI) { const o = x.fai(1); let max = 0, e = 0; for (const c of [o.s, o.d]) for (const v of c) { if (!Number.isFinite(v)) assert.fail(`${x.chiave}: campione non valido`); max = Math.max(max, Math.abs(v)); e += v * v; } const forte = Math.sqrt(e / (o.s.length * 2)); assert.ok(max <= 1, `${x.chiave} supera il massimo: ${max}`); assert.ok(forte > 0.004, `${x.chiave} è quasi muto: ${forte}`); }
    const a = suonoPronto('pagina')!, y = a.fai(1), z = a.fai(1), w = a.fai(2); assert.deepEqual(y.s.subarray(0, 4000), z.s.subarray(0, 4000)); assert.notDeepEqual(y.s.subarray(0, 4000), w.s.subarray(0, 4000));
  });
  it('musica e ambienti si ripetono senza che si senta il punto di giunzione', () => {
    for (const k of ['ottobre', 'pioggia', 'mare', 'vento']) { const { s } = suonoPronto(k)!.fai(3), n = s.length, passo = (i: number): number => Math.abs(s[(i + 1) % n]! - s[i % n]!); let medio = 0; for (let i = 1000; i < 41_000; i++) medio = Math.max(medio, passo(i)); assert.ok(passo(n - 1) <= Math.max(0.02, medio), `${k}: salto di ${passo(n - 1).toFixed(3)}, dentro al massimo ${medio.toFixed(3)}`); }
  });
  it('la corda pizzicata è intonata', () => {
    for (const hz of [110, 196, 329.63]) { const x = corda(hz, 1, 0.5, casuale(7)), da = 8000, n = 16_000; let meglio = 0, voto = -Infinity; for (let p = Math.floor(CAMPIONI / hz / 1.03); p <= Math.ceil((CAMPIONI / hz) * 1.03); p++) { let s = 0; for (let i = 0; i < n; i++) s += x[da + i]! * x[da + i + p]!; if (s > voto) { voto = s; meglio = p; } } const cent = 1200 * Math.log2(CAMPIONI / meglio / hz); assert.ok(Math.abs(cent) < 12, `${hz} Hz: ${cent.toFixed(1)} centesimi`); }
  });
  it('una ricetta sbagliata non passa', () => { assert.deepEqual(leggiRicetta('pioggia/3'), { chiave: 'pioggia', seme: 3 }); for (const x of ['pioggia', 'pioggia/', 'boh/1', '../x/1', 'pioggia/1/2', '']) assert.equal(leggiRicetta(x), null, x); });
});
