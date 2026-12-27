import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { crc32, creaZip, leggiZip } from '../../src/dati/zip.ts';
import { creaPdf } from '../../src/esporta/pdf.ts';
import { integrita, togliPosizione } from '../../src/immagini/controllo.ts';
import { dataScatto } from '../../src/immagini/exif.ts';

const testo = (s: string): Uint8Array => new TextEncoder().encode(s), unito = (p: Uint8Array[]): Uint8Array => new Uint8Array(Buffer.concat(p));
const c_e = (cmd: string, a: string[]): boolean => { try { execFileSync(cmd, a, { stdio: 'ignore' }); return true; } catch (e) { return (e as { code?: string }).code !== 'ENOENT'; } };

describe('zip', () => {
  const file = [{ nome: 'manifesto.json', dati: testo('{"a":1}') }, { nome: 'risorse/città è così.txt', dati: testo('àèìòù'.repeat(500)) }, { nome: 'vuoto', dati: new Uint8Array() }, { nome: 'binario', dati: Uint8Array.from({ length: 70000 }, (_, i) => (i * 31) & 255) }];
  it('crc32 di riferimento', () => assert.equal(crc32(testo('123456789')), 0xcbf43926));
  it('si rilegge uguale, anche con accenti e file vuoti', async () => { const z = await leggiZip(unito(creaZip(file))); assert.equal(z.size, 4); for (const f of file) assert.deepEqual(new Uint8Array(z.get(f.nome)!), new Uint8Array(f.dati)); });
  it('un byte rovinato viene scoperto', async () => { const b = unito(creaZip(file)); b[b.length >> 1]! ^= 255; await assert.rejects(leggiZip(b)); });
  it('file che non sono zip, o troncati, danno un errore chiaro', async () => { await assert.rejects(leggiZip(testo('ciao, sono un testo'))); await assert.rejects(leggiZip(new Uint8Array())); const b = unito(creaZip(file)); await assert.rejects(leggiZip(b.slice(0, b.length - 60))); });
  it('lo apre anche «unzip»', (t) => { if (!c_e('unzip', ['-v'])) { t.skip('unzip non installato'); return; } const d = mkdtempSync(join(tmpdir(), 'lif-')), p = join(d, 'a.zip'); writeFileSync(p, unito(creaZip(file))); assert.match(execFileSync('unzip', ['-t', p]).toString(), /No errors detected/); rmSync(d, { recursive: true }); });
});

describe('pdf', () => {
  const jpeg = new Uint8Array(readFileSync(new URL('../../public/demo/gatto.jpg', import.meta.url))), pdf = unito(creaPdf([{ jpeg, w: 900, h: 599 }, { jpeg, w: 900, h: 599 }], 'Prova è (così) \\ ok'));
  it('struttura valida: intestazione, tabella degli oggetti, due pagine', () => {
    const s = Buffer.from(pdf).toString('latin1'); assert.ok(s.startsWith('%PDF-1.')); assert.ok(s.trimEnd().endsWith('%%EOF')); assert.equal(s.match(/\/Type\s*\/Page\b/g)!.length, 2);
    const x = Number(/startxref\s+(\d+)/.exec(s)![1]); assert.equal(s.slice(x, x + 4), 'xref');
    for (const m of [...s.slice(x).matchAll(/(\d{10}) 00000 n/g)].map((q) => Number(q[1]))) assert.match(s.slice(m, m + 12), /^\d+ 0 obj/);
  });
  it('lo legge anche «pdfinfo»', (t) => { if (!c_e('pdfinfo', ['-v'])) { t.skip('pdfinfo non installato'); return; } const d = mkdtempSync(join(tmpdir(), 'lif-')), p = join(d, 'a.pdf'); writeFileSync(p, pdf); const i = execFileSync('pdfinfo', [p]).toString(); assert.match(i, /Pages:\s+2/); assert.match(i, /Prova è \(così\)/); rmSync(d, { recursive: true }); });
});

/** Un JPEG minuscolo con dentro la data di scatto, in tutti e due gli ordini di byte. */
function conData(testoData: string, piccolo: boolean): Uint8Array {
  const t = new DataView(new ArrayBuffer(8 + 2 + 12 + 4 + 2 + 12 + 4 + 20)), n16 = (o: number, v: number): void => t.setUint16(o, v, piccolo), n32 = (o: number, v: number): void => t.setUint32(o, v, piccolo);
  n16(0, piccolo ? 0x4949 : 0x4d4d); n16(2, 42); n32(4, 8); n16(8, 1); n16(10, 0x8769); n16(12, 4); n32(14, 1); n32(18, 26); n32(22, 0); n16(26, 1); n16(28, 0x9003); n16(30, 2); n32(32, 20); n32(36, 44); n32(40, 0);
  const corpo = new Uint8Array(t.buffer); corpo.set(testo(`${testoData}\0`), 44);
  const app = [0xff, 0xe1, 0, 0, ...testo('Exif\0\0'), ...corpo]; app[2] = (app.length - 2) >> 8; app[3] = (app.length - 2) & 255;
  return new Uint8Array([0xff, 0xd8, ...app, 0xff, 0xd9]);
}
describe('data di scatto', () => {
  it('letta dai metadati, in entrambi gli ordini di byte', () => { assert.equal(dataScatto(conData('2015:10:07 18:42:00', true)).slice(0, 10), '2015-10-07'); assert.equal(dataScatto(conData('2015:10:07 18:42:00', false)).slice(0, 10), '2015-10-07'); });
  it('dati assurdi o mancanti: nessuna data, nessun errore', () => { assert.equal(dataScatto(conData('0000:00:00 00:00:00', true)), ''); assert.equal(dataScatto(new Uint8Array(30)), ''); assert.equal(dataScatto(conData('2015:10:07 18:42:00', true).slice(0, 25)), ''); });
  it('la posizione non viene mai letta', () => { const s = readFileSync(new URL('../../src/immagini/exif.ts', import.meta.url), 'utf8'); assert.doesNotMatch(s, /0x8825|GPS(?!.*mai)/); });
});

/** JPEG vero con dentro un blocco Exif che contiene coordinate GPS e un blocco XMP con le stesse coordinate. */
function conPosizione(piccolo: boolean): Uint8Array {
  const t = new DataView(new ArrayBuffer(8 + 2 + 12 + 4 + 2 + 24 + 4 + 48)), n16 = (o: number, v: number): void => t.setUint16(o, v, piccolo), n32 = (o: number, v: number): void => t.setUint32(o, v, piccolo);
  n16(0, piccolo ? 0x4949 : 0x4d4d); n16(2, 42); n32(4, 8); n16(8, 1); n16(10, 0x8825); n16(12, 4); n32(14, 1); n32(18, 26); n32(22, 0); n16(26, 2);
  for (const [i, tag] of [2, 4].entries()) { const e = 28 + i * 12; n16(e, tag); n16(e + 2, 5); n32(e + 4, 3); n32(e + 8, 56 + i * 24); for (let j = 0; j < 3; j++) { n32(56 + i * 24 + j * 8, 44 + j); n32(60 + i * 24 + j * 8, 1); } }
  const seg = (d: Uint8Array): Uint8Array => new Uint8Array([0xff, 0xe1, (d.length + 2) >> 8, (d.length + 2) & 255, ...d]), foto = new Uint8Array(readFileSync(new URL('../../public/demo/gatto.jpg', import.meta.url)));
  return unito([foto.slice(0, 2), seg(unito([testo('Exif\0\0'), new Uint8Array(t.buffer)])), seg(testo('http://ns.adobe.com/xap/1.0/\0<x exif:GPSLatitude="44,24.3N"/>')), foto.slice(2)]);
}
describe('file immagine in arrivo', () => {
  const jpeg = new Uint8Array(readFileSync(new URL('../../public/demo/gatto.jpg', import.meta.url))), png = new Uint8Array(readFileSync(new URL('../../public/icone/icona-192.png', import.meta.url)));
  it('riconosce foto intere, a metà e rovinate', () => { assert.equal(integrita(jpeg), 'intera'); assert.equal(integrita(jpeg.slice(0, 40000)), 'tagliata'); assert.equal(integrita(jpeg.slice(0, 500)), 'rotta'); assert.equal(integrita(png), 'intera'); assert.equal(integrita(png.slice(0, 9000)), 'tagliata'); assert.equal(integrita(png.slice(0, 40)), 'rotta'); assert.equal(integrita(testo('<svg/>')), 'intera'); });
  it('toglie le coordinate e lascia il resto dov’era', () => { for (const piccolo of [true, false]) { const b = conPosizione(piccolo), prima = b.slice(); assert.equal(togliPosizione(b), true); assert.equal(b.length, prima.length); assert.equal(Buffer.from(b).includes('GPSLatitude'), false); const g = b.subarray(2 + 4 + 6 + 26, 2 + 4 + 6 + 104); assert.ok(g.every((x) => x === 0), 'nessun numero delle coordinate è rimasto'); assert.deepEqual(b.slice(-60000), prima.slice(-60000), 'i pixel non cambiano'); } const c = jpeg.slice(); assert.equal(togliPosizione(c), false); assert.deepEqual(c, jpeg); });
  it('metadati a caso non fanno danni', () => { for (let i = 0; i < 200; i++) { const b = conPosizione(true); for (let j = 0; j < 12; j++) b[12 + ((i * 7 + j * 13) % 90)] = (i * 31 + j * 17) & 255; togliPosizione(b); integrita(b); dataScatto(b); } });
});
