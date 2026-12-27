import './finto.ts';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { ritaglia, tensore } from '../../src/ai/prepara.ts';
import { curvaTono, regola } from '../../src/immagini/regola.ts';
import { convalida, DI_SERIE, urlValido } from '../../src/servizi/link.ts';
import { regolazioniBase } from '../../src/nucleo/valori.ts';

(globalThis as { __VERSIONE__?: string }).__VERSIONE__ = '1.0.0';
const { confronta, leggiVersione } = await import('../../src/servizi/aggiornamenti.ts'), { oscura } = await import('../../src/servizi/diagnostica.ts');
const radice = new URL('../../', import.meta.url), json = (n: string): Record<string, unknown> => JSON.parse(readFileSync(new URL(n, radice), 'utf8')) as Record<string, unknown>;

describe('link', () => {
  it('il file del repository è valido e i valori di riserva sono gli stessi', () => { assert.deepEqual(convalida(json('links.json')), DI_SERIE); assert.equal(DI_SERIE.links.kofi.url, 'https://ko-fi.com/mashaup'); assert.equal(DI_SERIE.links.discord.url, 'https://discord.gg/EPsbQCuAkx'); });
  it('indirizzi sospetti rifiutati, uno alla volta', () => {
    for (const u of ['http://ko-fi.com/mashaup', 'https://ko-fi.com.truffa.it/x', 'javascript:alert(1)', 'https://utente@ko-fi.com/x', 'https://discord.gg/x', '', 5]) assert.equal(urlValido('kofi', u), false, String(u)); assert.ok(urlValido('kofi', 'https://ko-fi.com/altro'));
    const l = convalida({ schemaVersion: 1, project: 'life-is-framed', revision: 7, links: { kofi: { url: 'https://truffa.it', enabled: true }, discord: { url: 'https://discord.gg/nuovo', enabled: false } } }); assert.equal(l.links.kofi.url, DI_SERIE.links.kofi.url); assert.equal(l.links.discord.url, 'https://discord.gg/nuovo'); assert.equal(l.links.discord.enabled, false); assert.equal(l.revision, 7);
    assert.equal(convalida({ project: 'altro' }), DI_SERIE); assert.equal(convalida(null), DI_SERIE);
  });
});

describe('aggiornamenti', () => {
  it('confronto delle versioni', () => { assert.ok(confronta('1.0.0', '1.0.1') < 0); assert.ok(confronta('1.10.0', '1.9.9') > 0); assert.equal(confronta('2.0.0', '2.0.0'), 0); });
  it('version.json: valido, e un file strano viene rifiutato', () => { const v = leggiVersione(json('version.json')); assert.equal(v.versione, (json('package.json') as { version: string }).version); assert.ok(v.note.length); assert.throws(() => leggiVersione({ version: '1.0' })); assert.throws(() => leggiVersione(null)); assert.equal(leggiVersione({ version: '1.2.3', notes: ['ok', 5, 'x'.repeat(900)] }).note[1]!.length, 300); });
});

describe('report diagnostico', () => {
  it('non contiene titoli, indirizzi completi, email o dati', () => { const t = oscura('Errore su «Compleanno di Marta» in https://esempio.it/privato/pagina.js?token=abc di mario.rossi@posta.it blob:http://x/1234 data:image/png;base64,AAAA “segreto”'); for (const x of ['Marta', 'token', 'privato', 'mario', 'AAAA', 'segreto', '1234']) assert.ok(!t.includes(x), x); assert.ok(t.includes('esempio.it')); });
});

describe('preparazione per la rete neurale', () => {
  const p = { w: 4, h: 2, dati: Uint8ClampedArray.from({ length: 32 }, (_, i) => (i % 4 === 3 ? 255 : i * 8)) };
  it('canali separati e normalizzati come a scuola', () => { const bianco = { w: 2, h: 2, dati: new Uint8ClampedArray(16).fill(255) }, t = tensore(bianco, 4); assert.equal(t.length, 48); assert.ok(Math.abs(t[0]! - (1 - 0.485) / 0.229) < 1e-5); assert.ok(Math.abs(t[16]! - (1 - 0.456) / 0.224) < 1e-5); assert.ok(Math.abs(t[47]! - (1 - 0.406) / 0.225) < 1e-5); });
  it('il ritaglio resta dentro la foto', () => { const r = ritaglia(p, { x: 0.5, y: 0, w: 0.5, h: 1 }, 0.5); assert.deepEqual([r.x, r.y, r.p.w, r.p.h], [1, 0, 3, 2]); assert.equal(r.p.dati[0], p.dati[4]); assert.equal(ritaglia(p, { x: 0.99, y: 0.99, w: 0, h: 0 }, 0).p.w, 1); });
});

describe('luce e colore', () => {
  it('a zero non cambia un pixel, e la curva cresce sempre', () => {
    const w = 8, h = 8, dati = Uint8ClampedArray.from({ length: w * h * 4 }, (_, i) => (i % 4 === 3 ? 255 : (i * 37) & 255)), prima = dati.slice(); regola({ w, h, dati }, regolazioniBase(), { k: 1, seme: 1 } as unknown as Parameters<typeof regola>[2]); assert.deepEqual(dati, prima);
    for (const r of [{ esposizione: 60, contrasto: 50, ombre: -40, luci: 30, neri: 20 }, { esposizione: -70, contrasto: -60, ombre: 80, luci: -80, neri: 0 }]) { let u = -1; for (let x = 0; x <= 1.0001; x += 0.02) { const y = curvaTono(x, r); assert.ok(y >= u - 1e-6, `scende in ${x}`); u = y; } }
  });
});
