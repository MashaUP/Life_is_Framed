// I pacchetti creativi e i file che arrivano da altri: che cosa si accetta, che cosa resta fuori, come si uniscono gli elenchi.
import './finto.ts';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { deflateRawSync } from 'node:zlib';
import { FORMATO, leggiBackup, manifesto, SCHEMA_BACKUP, unisciValori, type Manifesto } from '../../src/dati/backup.ts';
import { contenutoGiusto, infoValida, LIMITI, piuNuova, versioneDopo, type InfoPacchetto } from '../../src/dati/pacchetti.ts';
import type { VoceLibreria } from '../../src/dati/tipi-dati.ts';
import { crc32, creaZip, leggiZip } from '../../src/dati/zip.ts';
import { misureScritte } from '../../src/immagini/controllo.ts';
import type { Risorsa } from '../../src/nucleo/tipi.ts';
import { temaDi } from '../../src/nucleo/valori.ts';

const testo = (x: unknown): Uint8Array => new TextEncoder().encode(typeof x === 'string' ? x : JSON.stringify(x)), JPG = new Uint8Array(readFileSync(new URL('../../public/demo/caffe.jpg', import.meta.url)));
const INFO: InfoPacchetto = { id: 'pacchetto-prova1234', nome: 'Estate', autore: 'Marta', descrizione: 'Mare e sabbia', licenza: 'cc-by', versione: '1.2' };
const voce = (id: string, x: Partial<VoceLibreria> = {}): VoceLibreria => ({ id, tipo: 'adesivo', nome: 'Tazza', creato: 1, modificato: 5, dati: { risorsa: 'adesivo-aaaaaaaa', w: 100, h: 80 }, ...x }) as VoceLibreria;
const risorsa = (x: Partial<Risorsa> = {}): Risorsa => ({ id: 'adesivo-aaaaaaaa', tipo: 'adesivo', nome: 'Tazza', mime: 'image/jpeg', w: 10, h: 10, byte: 9, creato: 1, scatto: '', blob: new Blob([]), ...x });
const pacco = (dati: Record<string, unknown>, file: Record<string, Uint8Array> = { 'adesivo-aaaaaaaa': JPG }, m: Partial<Manifesto> & Record<string, unknown> = {}, r: Risorsa[] = [risorsa()]): Blob => new Blob(creaZip([{ nome: 'manifesto.json', dati: testo({ ...manifesto('libreria', '1.3.0', {}, r), pacchetto: INFO, ...m }) }, { nome: 'dati.json', dati: testo(dati) }, ...Object.entries(file).map(([k, d]) => ({ nome: `risorse/${k}`, dati: d }))]) as BlobPart[]);

describe('pacchetti: la scheda', () => {
  it('si legge e si ripulisce', () => {
    assert.deepEqual(infoValida(INFO), INFO);
    const i = infoValida({ ...INFO, nome: ` Est\u0007ate${'x'.repeat(200)}`, licenza: 'toString', versione: '1; rm -rf', autore: 7 })!;
    assert.equal(i.nome.length, 80); assert.ok(i.nome.startsWith('Estate')); assert.equal(i.licenza, 'altra'); assert.equal(i.versione, '1.0'); assert.equal(i.autore, '');
    for (const x of [null, 3, {}, { ...INFO, nome: '  ' }, { ...INFO, id: '../../x' }]) assert.equal(infoValida(x), null);
  });
  it('confronta le versioni come numeri', () => { assert.ok(piuNuova('1.10', '1.9')); assert.ok(!piuNuova('1.0', '1')); assert.ok(!piuNuova('1.9.9', '2.0')); assert.equal(versioneDopo('2.9'), '2.10'); assert.equal(versioneDopo('3'), '3.1'); });
});

describe('pacchetti: che cosa si accetta', () => {
  it('un pacchetto buono si apre e si guarda senza scrivere niente', async () => {
    const a = await leggiBackup(pacco({ libreria: [voce('voce-aaaaaaaa'), { id: 'tema-aaaaaaaa', tipo: 'tema', nome: 'Mare', dati: { ...temaDi('gesso'), id: 'tema-aaaaaaaa', nome: 'Mare' } }] }), LIMITI);
    assert.equal(a.tipo, 'libreria'); assert.deepEqual(a.pacchetto, INFO); assert.deepEqual(a.libreria.map((v) => v.tipo), ['adesivo', 'tema']); assert.equal(a.risorse.length, 1); assert.equal(a.scartate, 0);
  });
  it('porta solo pezzi della Libreria: preferenze, progetti e collezione restano fuori', async () => {
    const a = await leggiBackup(pacco({ libreria: [voce('voce-aaaaaaaa')], valori: [{ id: 'preferenze', valore: { assistente: { server: 'https://altrui.workers.dev' } } }], progetti: [{ id: 'x' }], giochi: [{ id: 'g', titolo: 'Intruso' }] }), LIMITI);
    assert.deepEqual(a.conteggi, { libreria: 1 });
  });
  it('un’immagine che dentro è un’altra cosa non passa', async () => {
    for (const d of [testo('<html><script>alert(1)</script>'), testo('<svg xmlns="http://www.w3.org/2000/svg"/>'), new Uint8Array([0x4d, 0x5a, 0x90, 0]), new Uint8Array()]) { const a = await leggiBackup(pacco({ libreria: [voce('voce-aaaaaaaa')] }, { 'adesivo-aaaaaaaa': d }), LIMITI); assert.equal(a.risorse.length, 0); assert.equal(a.scartate, 1); }
    const svg = await leggiBackup(pacco({ libreria: [] }, { 'adesivo-aaaaaaaa': JPG }, {}, [risorsa({ mime: 'image/svg+xml' })]), LIMITI); assert.equal(svg.risorse.length, 0);
  });
  it('una PNG minuscola che si aprirebbe in una tela enorme non passa', async () => {
    const png = new Uint8Array(40); png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]); new DataView(png.buffer).setUint32(16, 40000); new DataView(png.buffer).setUint32(20, 40000);
    assert.deepEqual(misureScritte(png), { w: 40000, h: 40000 }); assert.equal((await leggiBackup(pacco({ libreria: [voce('voce-aaaaaaaa')] }, { 'adesivo-aaaaaaaa': png }, {}, [risorsa({ mime: 'image/png' })]), LIMITI)).risorse.length, 0);
  });
  it('nel backup di una persona una foto PNG chiamata «.jpg» resta: i limiti valgono per i pacchetti', async () => {
    const png = new Uint8Array(40); png.set([0x89, 0x50, 0x4e, 0x47]); const f = (l?: typeof LIMITI): Promise<number> => leggiBackup(pacco({}, { 'foto-aaaaaaaa': png }, { tipo: 'completo' }, [risorsa({ id: 'foto-aaaaaaaa', tipo: 'foto' })]), l).then((a) => a.risorse.length); assert.equal(await f(), 1); assert.equal(await f(LIMITI), 1);
    assert.equal((await leggiBackup(pacco({}, { 'foto-aaaaaaaa': testo('qualcosa che non conosco') }, { tipo: 'completo' }, [risorsa({ id: 'foto-aaaaaaaa', tipo: 'foto' })]))).risorse.length, 1, 'un formato sconosciuto di chi fa il backup non si butta');
  });
  it('troppi pezzi, formato di un altro, versione futura: si ferma con una spiegazione', async () => {
    await assert.rejects(leggiBackup(pacco({ libreria: Array.from({ length: LIMITI.voci + 1 }, (_, i) => voce(`voce-${i}aaaaaa`)) }), LIMITI), /troppi pezzi/);
    await assert.rejects(leggiBackup(pacco({ libreria: [] }, {}, { format: 'altro' }), LIMITI), /Non è un backup/); await assert.rejects(leggiBackup(pacco({ libreria: [] }, {}, { schema: SCHEMA_BACKUP + 1 }), LIMITI), /più recente/);
    await assert.rejects(leggiBackup(new Blob(['non sono uno zip']), LIMITI), /ZIP/);
  });
  it('riconosce i contenuti dalla famiglia', () => {
    const s = (v: string, prima = ''): Uint8Array => testo(prima + v); assert.ok(contenutoGiusto(JPG, 'foto')); assert.ok(contenutoGiusto(s('wOF2....'), 'font')); assert.ok(contenutoGiusto(s('OggS....'), 'audio')); assert.ok(contenutoGiusto(s('LFM1....'), 'maschera'));
    assert.ok(!contenutoGiusto(JPG, 'font')); assert.ok(!contenutoGiusto(s('<!doctype html>'), 'foto')); assert.ok(!contenutoGiusto(s('#!/bin/sh'), 'audio')); assert.equal(FORMATO, 'life-is-framed');
  });
});

/** Uno ZIP con le misure dichiarate a piacere: serve a costruire file bugiardi. */
function zipFinto(nome: string, compresso: Uint8Array, dichiara: number, crc: number): Uint8Array {
  const n = testo(nome), v = (l: number[], b: number): Uint8Array => { const r = new Uint8Array(l.length * b), d = new DataView(r.buffer); l.forEach((x, i) => (b === 2 ? d.setUint16(i * 2, x, true) : d.setUint32(i * 4, x, true))); return r; }, unisci = (...p: Uint8Array[]): Uint8Array => Uint8Array.from(p.flatMap((x) => [...x]));
  const testa = unisci(v([0x04034b50], 4), v([20, 0, 8, 0, 0], 2), v([crc, compresso.length, dichiara], 4), v([n.length, 0], 2), n), indice = unisci(v([0x02014b50], 4), v([20, 20, 0, 8, 0, 0], 2), v([crc, compresso.length, dichiara], 4), v([n.length, 0, 0, 0, 0], 2), v([0, 0], 4), n);
  return unisci(testa, compresso, indice, v([0x06054b50], 4), v([0, 0, 1, 1], 2), v([indice.length, testa.length + compresso.length], 4), v([0], 2));
}
describe('ZIP: file che si gonfiano', () => {
  const zeri = new Uint8Array(4 * 1024 * 1024), stretto = new Uint8Array(deflateRawSync(zeri));
  it('quello onesto si apre', async () => { assert.equal((await leggiZip(zipFinto('a', stretto, zeri.length, crc32(zeri)))).get('a')!.length, zeri.length); });
  it('se contiene più di quanto dichiara si ferma', async () => { await assert.rejects(leggiZip(zipFinto('a', stretto, 1000, 0)), /danneggiato/); });
  it('con un limite non prova nemmeno ad aprirlo', async () => { await assert.rejects(leggiZip(zipFinto('a', stretto, zeri.length, crc32(zeri)), { aperto: 1024 * 1024, quanti: 10 }), /troppo grande/); await assert.rejects(leggiZip(zipFinto('a', stretto, 0xffffffff, 0)), /troppo grande/); });
});

describe('misure scritte nell’intestazione', () => { it('JPEG, PNG, GIF, WebP', () => { const m = misureScritte(JPG)!; assert.ok(m.w > 100 && m.h > 100); const gif = new Uint8Array(40); gif.set(testo('GIF89a')); gif.set([0x40, 1, 0xf0, 0], 6); assert.deepEqual(misureScritte(gif), { w: 320, h: 240 }); const wp = new Uint8Array(40); wp.set(testo('RIFF....WEBPVP8X')); wp.set([0xff, 3, 0, 0xff, 1, 0], 24); assert.deepEqual(misureScritte(wp), { w: 1024, h: 512 }); assert.equal(misureScritte(testo('niente di tutto questo, davvero niente')), null); }); });

describe('unire gli elenchi di un backup', () => {
  it('le moodboard si uniscono riga per riga e vince la più recente', () => {
    const r = unisciValori('moodboard', { schema: 1, elenco: [{ id: 'a', nome: 'mia', modificato: 9 }, { id: 'b', nome: 'vecchia', modificato: 1 }] }, { schema: 1, elenco: [{ id: 'a', nome: 'sua', modificato: 3 }, { id: 'b', nome: 'nuova', modificato: 5 }, { id: 'c', nome: 'solo nel file', modificato: 2 }] })!;
    assert.deepEqual((r['elenco'] as { nome: string }[]).map((x) => x.nome), ['mia', 'nuova', 'solo nel file']); assert.equal(unisciValori('moodboard', r, r), null);
  });
  it('le automazioni che arrivano sono spente, quelle accese qui restano accese', () => { const r = unisciValori('automazioni', { elenco: [{ id: 'a', accesa: true, modificata: 1 }] }, { elenco: [{ id: 'a', accesa: false, modificata: 2 }, { id: 'b', accesa: true, modificata: 2 }] })!; assert.deepEqual((r['elenco'] as { accesa: boolean }[]).map((x) => x.accesa), [true, false]); });
  it('le preferenze non si toccano', () => { assert.equal(unisciValori('preferenze', { tema: 'gesso' }, { tema: 'notte' }), null); assert.equal(unisciValori('moodboard', null, 'x'), null); });
});
