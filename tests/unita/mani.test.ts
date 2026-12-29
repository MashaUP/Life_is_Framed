// Le mani: l'elenco dei gesti, il tratto personale, il controller, il diario chiuso, i giorni nel cestino.
import './finto.ts';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, it, mock } from 'node:test';
import { giorniRimasti } from '../../src/dati/cestino.ts';
import type { DiarioChiuso } from '../../src/dati/tipi-dati.ts';
import { DOVE_GESTI, GESTI } from '../../src/modelli/gesti.ts';
import { aPassi, conTratto, misuraTratto } from '../../src/modelli/mio-tratto.ts';
import type { Glifo, Punto } from '../../src/nucleo/tipi.ts';
import { temaDi } from '../../src/nucleo/valori.ts';
import { apriPorta, attesaCodice, chiudiPorta, impronta, mettiPorta, provaCodice, saleNuovo, serrato, siPuoTogliere } from '../../src/servizi/serratura.ts';
import { marcaDi, premutiIn, tastoDi, vestito } from '../../src/ui/controller.ts';

const RADICE = resolve(import.meta.dirname, '../..');

describe('i gesti', () => {
  it('ognuno dice che cosa fa e quale pulsante fa lo stesso', () => { for (const g of GESTI) { assert.ok(g.nome.length > 4 && g.fa.length > 8, g.chiave); assert.ok(g.invece.length > 4, `${g.chiave}: senza un’alternativa non si può aggiungere`); assert.ok(g.dove in DOVE_GESTI); } assert.equal(new Set(GESTI.map((g) => g.chiave)).size, GESTI.length); });
  it('gli interruttori esistono e la loro pagina li mostra', () => { const s = readFileSync(join(RADICE, 'src/ui/impostazioni/Dita.tsx'), 'utf8'); for (const k of new Set(GESTI.map((g) => g.spegne).filter((x) => x !== undefined))) assert.match(s, new RegExp(`\\b${k}\\b`), k); });
});

describe('il tuo tratto', () => {
  const linea = (ampiezza: number, onda = 0): Punto[] => { let s = 11; const caso = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; }; return Array.from({ length: 160 }, (_, i) => ({ x: 40 + i * 4, y: 200 + caso() * ampiezza + Math.sin(i / 9) * onda })); };
  it('una mano ferma trema poco, una che trema tanto', () => { const f = misuraTratto([linea(0.4), linea(0.4)], 720)!, t = misuraTratto([linea(12), linea(12)], 720)!; assert.ok(f.tremolio < 20, `ferma ${f.tremolio}`); assert.ok(t.tremolio > f.tremolio + 25, `ferma ${f.tremolio}, mossa ${t.tremolio}`); assert.ok(misuraTratto([linea(0.4, 30)], 720)!.leviga < f.leviga, 'le onde tolgono morbidezza'); });
  it('non dipende da quanto è grande lo schermo', () => { const l = linea(8), k = (z: number): number => misuraTratto([l.map((p) => ({ x: p.x * z, y: p.y * z }))], 720 * z)!.tremolio; assert.ok(Math.abs(k(1) - k(2.5)) <= 2); });
  it('una lineetta non basta, e un tema pulito resta pulito', () => { assert.equal(misuraTratto([[{ x: 0, y: 0 }, { x: 30, y: 0 }]], 700), null); assert.equal(misuraTratto([], 700), null); const g = temaDi('gesso'), pulito = { ...g, contorno: { ...g.contorno, tremolio: 0 } }; assert.equal(conTratto(pulito, { tremolio: 70, leviga: 20 }), pulito); assert.equal(conTratto(g, null), g); assert.equal(conTratto(g, { tremolio: 70, leviga: 20 }).contorno.tremolio, 70); });
  it('i punti si rifanno a distanza uguale, qualunque sia la velocità', () => { const l = aPassi([{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 100, y: 0 }], 10); assert.equal(l.length, 11); assert.ok(l.every((p, i) => Math.abs(p.x - i * 10) < 0.001)); });
});

describe('il controller', () => {
  const g = (genere: Glifo['genere'], valore: string): Glifo => ({ genere, valore });
  it('la marca si legge dal nome', () => { assert.equal(marcaDi('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e)'), 'xbox'); assert.equal(marcaDi('DualSense Wireless Controller'), 'playstation'); assert.equal(marcaDi('Pro Controller (Vendor: 057e Product: 2009)'), 'nintendo'); assert.equal(marcaDi('Generic USB Joystick'), 'xbox'); });
  it('il tasto disegnato sta dove sta davvero: A in basso su Xbox, a destra su Nintendo', () => { assert.equal(tastoDi(g('lettera', 'A'), 'xbox'), 'sud'); assert.equal(tastoDi(g('lettera', 'A'), 'nintendo'), 'est'); assert.equal(tastoDi(g('forma', 'quadrato'), 'playstation'), 'ovest'); assert.equal(tastoDi(g('freccia', 'su'), 'xbox'), 'su'); assert.equal(tastoDi(g('tasto', 'E') , 'xbox'), null); });
  it('cambiando controller cambia il segno, non la posizione', () => { for (const l of ['A', 'B', 'X', 'Y']) for (const m of ['xbox', 'playstation'] as const) assert.equal(tastoDi(vestito(g('lettera', l), m), m), tastoDi(g('lettera', l), 'xbox')); for (const f of ['croce', 'cerchio', 'quadrato', 'triangolo']) for (const m of ['xbox', 'nintendo', 'playstation'] as const) assert.equal(tastoDi(vestito(g('forma', f), m), m), tastoDi(g('forma', f), 'playstation')); });
  it('la levetta vale come le frecce, ma solo se è spinta davvero', () => { const b = Array.from({ length: 16 }, (_, i) => ({ pressed: i === 0, touched: false, value: i === 7 ? 0.8 : 0 })); assert.deepEqual([...premutiIn({ buttons: b, axes: [0.9, -0.2] })].sort(), ['dx', 'r2', 'sud']); assert.equal(premutiIn({ buttons: [], axes: [0.3, 0.3] }).size, 0); });
});

describe('il diario chiuso', () => {
  const porta = async (codice: string): Promise<DiarioChiuso> => { const sale = saleNuovo(); return { modo: 'codice', sale, impronta: await impronta(codice, sale) }; };
  it('del codice resta solo l’impronta, diversa ogni volta', async () => { const a = await porta('1234'), b = await porta('1234'); assert.notEqual(a.impronta, b.impronta); assert.ok(!JSON.stringify(a).includes('1234')); assert.match(a.impronta, /^[0-9a-f]{64}$/); });
  it('si apre con quello giusto e si richiude; senza porta non è mai serrato', async () => { mettiPorta(null); assert.equal(serrato(), false); mettiPorta(await porta('casa')); assert.equal(serrato(), true); assert.equal(await provaCodice('cosa'), false); assert.equal(serrato(), true); assert.equal(await provaCodice('casa'), true); assert.equal(serrato(), false); chiudiPorta(); assert.equal(serrato(), true); });
  it('dopo cinque sbagli bisogna aspettare, e intanto nemmeno quello giusto apre', async () => {
    mettiPorta(null); mettiPorta(await porta('casa')); apriPorta(); chiudiPorta(); for (let i = 0; i < 5; i++) assert.equal(await provaCodice('no'), false); const attesa = attesaCodice(); assert.ok(attesa > 20 && attesa <= 30, `${attesa} secondi`); assert.equal(await provaCodice('casa'), false);
    mock.timers.enable({ apis: ['Date'], now: Date.now() + 31_000 }); try { assert.equal(attesaCodice(), 0); assert.equal(await provaCodice('casa'), true); } finally { mock.timers.reset(); mettiPorta(null); }
  });
  it('chi dimentica il codice aspetta un giorno intero', () => { const d = 1_700_000_000_000, p: DiarioChiuso = { modo: 'codice', sale: '', impronta: '', dimenticato: d }; assert.equal(siPuoTogliere(p, d + 86_399_000), false); assert.equal(siPuoTogliere(p, d + 86_400_000), true); assert.equal(siPuoTogliere({ ...p, dimenticato: undefined } as unknown as DiarioChiuso, d * 2), false); assert.equal(siPuoTogliere(null), false); });
});

describe('eliminati di recente', () => { it('trenta giorni, e l’ultimo si dice «uno», mai «zero»', () => { const x = { id: 'cestino-1', genere: 'progetto' as const, titolo: 'X', quando: 0, righe: [], foto: null }, g = 86_400_000; assert.equal(giorniRimasti(x, 0), 30); assert.equal(giorniRimasti(x, g * 1.5), 29); assert.equal(giorniRimasti(x, g * 29.9), 1); assert.equal(giorniRimasti(x, g * 40), 1); }); });
