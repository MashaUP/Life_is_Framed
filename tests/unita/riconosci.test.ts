// Dai numeri dei modelli alle cose nella foto: tabella, riquadri, doppioni, accordo tra i due modelli, scelta dei soggetti.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { COSE, daCoco, daImagenet } from '../../src/ai/cose.ts';
import { decidi, decifra, ipotesi, quadro, scegli, senzaDoppioni, uguali, type Trovato } from '../../src/ai/guarda.ts';
import { AZIONI } from '../../src/modelli/azioni.ts';

const c = (k: string): Trovato['cosa'] => COSE.get(k)!, t = (k: string, punti: number, x: number, y: number, w: number, h: number): Trovato => ({ cosa: c(k), punti, riquadro: { x, y, w, h } });

describe('cose riconosciute', () => {
  it('ogni voce ha cinque nomi, una categoria e azioni che esistono', () => {
    const azioni = new Set(AZIONI.map((a) => a.chiave)); assert.ok(COSE.size > 200);
    for (const v of COSE.values()) { assert.ok(['persona', 'animale', 'oggetto', 'luogo'].includes(v.categoria), v.chiave); for (const l of ['it', 'en', 'fr', 'de', 'es'] as const) assert.ok(v.nomi[l].length > 1, `${v.chiave} ${l}`); assert.ok(v.azioni.length && v.azioni.every((a) => azioni.has(a)), v.chiave); assert.ok(v.peso > 0); }
    assert.equal(daCoco(16)?.chiave, 'gatto'); assert.equal(daCoco(0)?.chiave, 'persona'); assert.equal(daImagenet(733)?.chiave, 'polaroid'); assert.equal(daImagenet(207)?.chiave, 'cane'); assert.equal(daCoco(11), undefined);
  });
  it('la foto entra nel quadrato senza deformarsi, e il resto è zero', () => {
    const p = { w: 80, h: 40, dati: new Uint8ClampedArray(80 * 40 * 4).fill(255) }, q = quadro(p, 16, 127, 1 / 128, true);
    assert.equal(q.kx, 1); assert.equal(q.ky, 2); assert.equal(q.t[0], 1); assert.equal(q.t[7 * 16 + 15], 1); assert.equal(q.t[8 * 16], 0); assert.equal(q.t.length, 3 * 256);
    const r = quadro(p, 16, 127, 1 / 128, false); assert.equal(r.ky, 1); assert.equal(r.t[255], 1);
  });
  it('le ancore riportano i riquadri al posto giusto', () => {
    const n = 37629, riq = new Float32Array(n * 4), pun = new Float32Array(n), cla = new Int32Array(n); // ultima ancora del livello più grande, cella in basso a destra: alta e stretta
    const j = n - 1; pun[j] = 0.9; cla[j] = 16; riq[j * 4 + 2] = Math.log(0.25 / 1.6836999654769897); riq[j * 4 + 3] = Math.log(0.25 / 0.8417999744415283);
    const [g, ...altri] = decifra(riq, pun, cla, 448, 1, 1); assert.equal(altri.length, 0); assert.equal(g!.cosa.chiave, 'gatto'); for (const [a, b] of [[g!.riquadro.x, 0.75], [g!.riquadro.y, 0.75], [g!.riquadro.w, 0.25], [g!.riquadro.h, 0.25]] as const) assert.ok(Math.abs(a - b) < 1e-4, `${a} ${b}`);
    pun[j] = 0.2; assert.equal(decifra(riq, pun, cla, 448, 1, 1).length, 0);
  });
  it('la stessa cosa vista due volte conta una', () => {
    const l = senzaDoppioni([t('gatto', 0.6, 0.1, 0.1, 0.5, 0.5), t('gatto', 0.9, 0.12, 0.1, 0.5, 0.5), t('tazza', 0.5, 0.7, 0.7, 0.2, 0.2), t('gatto', 0.4, 0.2, 0.2, 0.1, 0.1)]); assert.deepEqual(l.map((x) => [x.cosa.chiave, x.punti]), [['gatto', 0.9], ['tazza', 0.5]]);
    assert.equal(uguali({ x: 0, y: 0, w: 1, h: 1 }, { x: 0, y: 0, w: 1, h: 1 }), 1);
  });
  it('i punteggi delle razze si sommano', () => { const v = new Float32Array(1001); v[200] = 0.3; v[210] = 0.25; v[733] = 0.4; const [a, b] = ipotesi(v); assert.equal(a!.cosa.chiave, 'cane'); assert.ok(Math.abs(a!.punti - 0.55) < 1e-6); assert.equal(b!.cosa.chiave, 'polaroid'); });
  it('i due modelli si mettono d’accordo, e delle persone non si dice altro', () => {
    const o = { x: 0.3, y: 0.3, w: 0.3, h: 0.3 }, d = (k: string, p: number): Trovato => ({ cosa: c(k), punti: p, riquadro: o });
    assert.equal(decidi(d('telecomando', 0.5), [{ cosa: c('polaroid'), punti: 0.7 }]).cosa.chiave, 'polaroid'); assert.equal(decidi(d('telecomando', 0.95), [{ cosa: c('polaroid'), punti: 0.6 }]).cosa.chiave, 'telecomando');
    assert.equal(decidi(d('persona', 0.4), [{ cosa: c('cappello'), punti: 0.99 }]).cosa.chiave, 'persona'); assert.equal(decidi(d('gatto', 0.4), [{ cosa: c('cuscino'), punti: 0.9 }]).cosa.chiave, 'gatto'); assert.equal(decidi(d('cane', 0.5), [{ cosa: c('volpe'), punti: 0.5 }]).cosa.chiave, 'volpe');
    assert.equal(decidi({ cosa: c('tavolo'), punti: 0.7, riquadro: { x: 0, y: 0, w: 1, h: 0.9 } }, [{ cosa: c('caffe'), punti: 0.96 }]).cosa.chiave, 'tavolo');
  });
  it('i soggetti scelti sono i più evidenti e non stanno uno sull’altro', () => {
    const l = [t('tavolo', 0.8, 0, 0, 1, 1), t('tazza', 0.8, 0.3, 0.2, 0.35, 0.6), t('cucchiaio', 0.6, 0.35, 0.3, 0.1, 0.4), t('libro', 0.5, 0.75, 0.6, 0.2, 0.3)];
    assert.deepEqual(scegli(l, 2).map((x) => x.cosa.chiave), ['tazza', 'libro']); assert.deepEqual(scegli(l, 1).map((x) => x.cosa.chiave), ['tazza']);
  });
});
