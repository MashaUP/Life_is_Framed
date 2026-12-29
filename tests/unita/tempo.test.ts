// Il tempo: il calendario del Diario, i ricordi che escono sul telefono, le scene a tempo di musica, la cornice digitale, le storie girate.
import './finto.ts';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { battitoDi, CAMPIONI, SUONI_PRONTI } from '../../src/dati/sintesi.ts';
import { mese, mesePieno, nomiGiorni, primoGiorno, spostaMese } from '../../src/modelli/calendario.ts';
import { scegliGiorni, type VoceDiAllora } from '../../src/modelli/ricordi-fuori.ts';
import { aTempo, colpi, stimaBattito } from '../../src/modelli/ritmo.ts';
import { creaPagina } from '../../src/nucleo/valori.ts';

describe('il calendario', () => {
  const v = (data: string): { data: string } => ({ data });
  it('ottobre 2026 comincia di giovedì: tre caselle vuote da lunedì, quattro da domenica', () => {
    const l = mese([v('2026-10-07'), v('2026-10-07'), v('2026-10'), v('2026-11-01')], 2026, 10); assert.equal(l.settimane[0]!.filter((c) => !c.giorno).length, 3); assert.equal(l.settimane.flat().filter((c) => c.giorno).length, 31); assert.ok(l.settimane.every((s) => s.length === 7));
    assert.equal(l.settimane.flat().find((c) => c.data === '2026-10-07')!.voci.length, 2); assert.equal(l.senzaGiorno.length, 1); assert.equal(l.quante, 3); assert.equal(mese([], 2026, 10, 7).settimane[0]!.filter((c) => !c.giorno).length, 4);
  });
  it('febbraio bisestile, e il passaggio d’anno in tutti e due i versi', () => { assert.equal(mese([], 2028, 2).settimane.flat().filter((c) => c.giorno).length, 29); assert.deepEqual(spostaMese({ anno: 2026, mese: 12 }, 1), { anno: 2027, mese: 1 }); assert.deepEqual(spostaMese({ anno: 2026, mese: 1 }, -1), { anno: 2025, mese: 12 }); assert.deepEqual(spostaMese({ anno: 2026, mese: 3 }, -15), { anno: 2024, mese: 12 }); });
  it('il mese pieno più vicino, saltando i vuoti', () => { const l = [v('2024-08-12'), v('2026-10-07'), v('2026-12'), v('')]; assert.deepEqual(mesePieno(l, { anno: 2026, mese: 10 }, -1), { anno: 2024, mese: 8 }); assert.deepEqual(mesePieno(l, { anno: 2026, mese: 10 }, 1), { anno: 2026, mese: 12 }); assert.equal(mesePieno(l, { anno: 2024, mese: 8 }, -1), null); });
  it('la settimana comincia dove comincia per chi guarda', () => { assert.equal(primoGiorno('it-IT'), 1); assert.equal(primoGiorno('en-US'), 7); assert.match(nomiGiorni('it', 1)[0]!.lungo, /luned/); assert.match(nomiGiorni('it', 7)[0]!.lungo, /domenica/); });
});

describe('in questo giorno, fuori dall’app', () => {
  const voce = (data: string, x: Partial<VoceDiAllora> = {}): VoceDiAllora => ({ titolo: 'Molo', data, luogo: '', foto: [], stimata: false, ...x }), da = new Date(2026, 11, 29);
  it('solo ricordi degli anni prima, con una data scritta da te', () => {
    const l = scegliGiorni([voce('2025-12-30'), voce('2026-12-31'), voce('2024-12-29'), voce('2025-01-05', { stimata: true }), voce('2025-02')], da, 40);
    assert.deepEqual(l.map((x) => x.giorno), ['2026-12-29', '2026-12-30']); assert.equal(l[0]!.titolo, '2 anni fa'); assert.equal(l[1]!.titolo, 'Un anno fa');
  });
  it('per lo stesso giorno vince quello con la foto; il luogo si scrive una volta sola', () => { const l = scegliGiorni([voce('2025-01-02', { titolo: 'Senza' }), voce('2020-01-02', { titolo: 'Trieste sotto la pioggia', luogo: 'Trieste', foto: ['f-1'] })], da, 30); assert.equal(l.length, 1); assert.equal(l[0]!.testo, 'Trieste sotto la pioggia'); assert.equal(l[0]!.foto, 'f-1'); });
  it('al massimo un avviso al mese, mai per oggi', () => {
    const l = scegliGiorni([voce('2025-12-29', { foto: ['f'] }), ...Array.from({ length: 28 }, (_, i) => voce(`2025-01-${String(i + 1).padStart(2, '0')}`, i === 9 ? { foto: ['x'], luogo: 'Porto' } : {}))], da, 60), avvisi = l.filter((x) => x.avvisa);
    assert.equal(l[0]!.avvisa, false); assert.deepEqual(avvisi.map((x) => x.giorno), ['2027-01-10']);
  });
  it('il 29 febbraio esce solo negli anni che ce l’hanno', () => { const l = scegliGiorni([voce('2024-02-29')], new Date(2027, 0, 1), 500); assert.deepEqual(l.map((x) => x.giorno), ['2028-02-29']); });
});

describe('a tempo di musica', () => {
  const p = (durata: number): { pagina: ReturnType<typeof creaPagina>; durata: number } => ({ pagina: { ...creaPagina(), durata }, durata });
  it('i colpi seguono taglio e ripetizioni', () => { assert.deepEqual(colpi({ taglio: 0.5, durata: 2, ripeti: false }, 10, 60, { passo: 1, primo: 0 }).map((x) => +x.toFixed(3)), [10.5, 11.5]); const l = colpi({ taglio: 0, durata: 7, ripeti: true }, 0, 3, { passo: 1, primo: 0 }); assert.deepEqual(l.map((x) => +x.toFixed(3)), [0, 1, 2, 3, 4, 5, 6, 7]); });
  it('ogni cambio cade su un colpo, e la storia dura quasi uguale', () => {
    const quando = Array.from({ length: 60 }, (_, i) => i * 0.75), prima = [p(3.1), p(2.8), p(4.4)], l = aTempo(prima, quando); let t = 0; for (const q of l) { t += q.durata; assert.ok(Math.min(...quando.map((c) => Math.abs(c - t))) < 0.003, `cambio a ${t}`); }
    assert.ok(Math.abs(t - 10.3) < 1);
  });
  it('dove la musica è finita le scene restano com’erano, e nessuna scende sotto mezzo secondo', () => { const prima = [p(3.1), p(5), p(5)], l = aTempo(prima, [0, 1, 2, 3]); assert.equal(l[0]!.durata, 3); assert.equal(l[2], prima[2]!.pagina); assert.ok(aTempo([p(0.6), p(0.6)], [0.1, 0.2, 0.3]).every((q) => q.durata >= 0.5)); });
  it('un suono che non ha battito non ne inventa uno', () => { const hz = 8000, x = new Float32Array(hz * 20); for (const nota of [55, 110, 220, 440]) { for (let i = 0; i < x.length; i++) x[i] = Math.sin((2 * Math.PI * nota * i) / hz) * 0.3; assert.equal(stimaBattito(x, hz), null, `una nota ferma a ${nota} Hz`); } assert.equal(stimaBattito(new Float32Array(hz * 20), hz), null); assert.equal(stimaBattito(new Float32Array(100), hz), null); });
  for (const bpm of [72, 96, 128]) it(`una batteria finta a ${bpm}: la stima sbaglia meno di un centesimo`, () => {
    const hz = 11025, x = new Float32Array(hz * 24); let s = 7; const caso = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; }; for (let k = 0; ; k++) { const i0 = Math.round((0.3 + (k * 60) / bpm) * hz); if (i0 >= x.length) break; for (let j = 0; j < 900 && i0 + j < x.length; j++) x[i0 + j]! += (k % 2 ? caso() : Math.sin((2 * Math.PI * 70 * j) / hz)) * Math.exp(-j / 220); }
    const b = stimaBattito(x, hz)!; assert.ok(b, 'il battito c’è'); const trovato = 60 / b.passo, giro = [0.5, 1, 2].map((m) => Math.abs(trovato - bpm * m) / (bpm * m)); assert.ok(Math.min(...giro) < 0.01, `${trovato.toFixed(1)} invece di ${bpm}`);
  });
  const musiche = SUONI_PRONTI.filter((x) => battitoDi(x.chiave, 1));
  it('le musiche dell’app dicono il loro battito, i rumori no', () => { assert.ok(musiche.length >= 3, `${musiche.length} musiche con un battito`); assert.equal(battitoDi('pioggia', 1), null); assert.equal(battitoDi('inventata', 1), null); });
  for (const x of musiche) it(`«${x.nome}»: anche ascoltandola, la stima torna`, () => {
    const o = x.fai(1), k = 4, m = new Float32Array(Math.floor(o.s.length / k)); for (let i = 0; i < m.length; i++) { let v = 0; for (let j = 0; j < k; j++) v += o.s[i * k + j]! + o.d[i * k + j]!; m[i] = v / (2 * k); }
    const vero = battitoDi(x.chiave, 1)!, b = stimaBattito(m, CAMPIONI / k); if (!b) return; // può dire «non lo so»: non può dire una cosa sbagliata
    assert.ok([0.5, 1, 2, 4].some((g) => Math.abs(b.passo * g - vero) / vero < 0.02 || Math.abs(b.passo - vero * g) / vero < 0.02), `${b.passo.toFixed(3)} s invece di ${vero.toFixed(3)}`);
  });
});
