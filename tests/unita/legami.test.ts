// I collegamenti tra diario, progetti, giochi e luoghi; i filtri della linea del tempo; le sfide che si contano da sole.
import './finto.ts';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { nuovoGioco } from '../../src/dati/collezione.ts';
import { righeValide } from '../../src/dati/convalida.ts';
import { indice, legami, type Fonti } from '../../src/dati/legami.ts';
import { cercaLinea, componiLinea, FILTRI_LINEA, nuovaVoce, nuovoLuogo, nuovoRicordo, nuovoRicordoGioco, quantiFiltri, visiteDi } from '../../src/dati/ricordi.ts';
import { nuovaTavola } from '../../src/dati/moodboard.ts';
import { aChePunto } from '../../src/modelli/sfide.ts';
import { creaFoto, creaPagina, creaProgetto } from '../../src/nucleo/valori.ts';

const molo = nuovoLuogo({ id: 'luogo-molo', nome: 'Molo Audace', visitato: '2026-10-07' }), gioco = nuovoGioco('serie', { id: 'gioco-uno', titolo: 'Una storia' });
const scena = creaProgetto('scena', { pagine: [{ ...creaPagina(), elementi: [creaFoto({ risorsa: 'foto-aaaaaa' })] }], id: 'p1', titolo: 'L’ultima luce', luogo: 'molo audace', giocoId: gioco.id, data: '2026-10-07' });
const fonti = (x: Partial<Fonti> = {}): Fonti => ({ progetti: [scena], diario: [nuovaVoce({ id: 'd1', titolo: 'Al molo', data: '2026-10-08', luogoId: molo.id, progettoId: 'p1' })], ricordi: [nuovoRicordo({ id: 'r1', titolo: 'La stessa foto', data: '2026-11-01', foto: ['foto-aaaaaa'] })], ricordiGioco: [nuovoRicordoGioco({ id: 'rg1', titolo: 'La prima sera', giocoId: gioco.id })], giochi: [gioco], luoghi: [molo], tavole: [nuovaTavola('Autunno', { id: 't1', progetti: ['p1'] })], ...x });
const chi = (f: Fonti, genere: Parameters<typeof legami>[1], id: string): string[] => legami(indice(f), genere, id).map((x) => `${x.id}:${x.perche}`);

describe('collegamenti', () => {
  it('dal progetto si arriva a tutto ciò che gli sta intorno, una volta sola', () => { assert.deepEqual(chi(fonti(), 'progetto', 'p1').sort(), ['d1:scelto', 'gioco-uno:scelto', 'luogo-molo:luogo', 'r1:foto', 't1:scelto']); });
  it('valgono nei due versi', () => { const f = fonti(); assert.deepEqual(chi(f, 'gioco', gioco.id).sort(), ['p1:scelto', 'rg1:scelto']); assert.deepEqual(chi(f, 'ricordo', 'r1'), ['p1:foto']); assert.deepEqual(chi(f, 'moodboard', 't1'), ['p1:scelto']); });
  it('il luogo si riconosce anche dal nome, con maiuscole e accenti diversi', () => { assert.deepEqual(chi(fonti(), 'luogo', molo.id).sort(), ['d1:luogo', 'p1:luogo']); assert.deepEqual(chi(fonti({ luoghi: [], progetti: [{ ...scena, luogo: 'Città Alta', giocoId: null }], diario: [nuovaVoce({ id: 'd2', luogo: ' citta alta ' })], ricordi: [], tavole: [] }), 'progetto', 'p1'), ['d2:luogo']); });
  it('una cosa che non c’è non ha collegamenti, e un riferimento morto non rompe niente', () => { assert.deepEqual(chi(fonti(), 'gioco', 'mai-visto'), []); assert.deepEqual(chi(fonti({ progetti: [{ ...scena, giocoId: 'sparito', luogo: '' }], diario: [], ricordi: [], tavole: [] }), 'progetto', 'p1'), []); });
  it('le foto d’esempio non collegano cose che non c’entrano', () => { const demo = (id: string): typeof scena => creaProgetto('scena', { pagine: [{ ...creaPagina(), elementi: [creaFoto({ risorsa: 'demo:finestra' })] }], id, luogo: '' }); assert.deepEqual(chi(fonti({ progetti: [demo('x'), demo('y')], diario: [], ricordi: [], tavole: [] }), 'progetto', 'x'), []); });
});

describe('linea del tempo: filtri', () => {
  const v = componiLinea({ progetti: [], diario: [nuovaVoce({ id: 'd1', data: '2025-06-21', luogo: 'Lisbona', umore: 'Felice', giocoId: 'g1' })], ricordi: [nuovoRicordo({ id: 'r1', data: '2026-06-03', luogo: 'Trieste', umore: 'nostalgico', progettoId: 'p1', foto: ['foto-aaaaaa'], tag: ['mare'] }), nuovoRicordo({ id: 'r2', data: '2026-12-01', luogo: 'trieste' })], giochi: [], titoli: new Map() });
  const id = (x: Partial<typeof FILTRI_LINEA>): string[] => cercaLinea(v, { ...FILTRI_LINEA, ...x }).map((y) => y.id).sort();
  it('anno, mese, luogo, umore, gioco e progetto', () => { assert.deepEqual(id({}), ['d1', 'r1', 'r2']); assert.deepEqual(id({ anno: '2026' }), ['r1', 'r2']); assert.deepEqual(id({ mese: 6 }), ['d1', 'r1']); assert.deepEqual(id({ luogo: 'Trieste' }), ['r1', 'r2']); assert.deepEqual(id({ umore: 'Nostalgico' }), ['r1']); assert.deepEqual(id({ giocoId: 'g1' }), ['d1']); assert.deepEqual(id({ progettoId: 'p1' }), ['r1']); });
  it('si sommano, e si contano', () => { assert.deepEqual(id({ anno: '2026', mese: 6, conFoto: true, tag: 'mare' }), ['r1']); assert.deepEqual(id({ anno: '2025', luogo: 'Trieste' }), []); assert.equal(quantiFiltri({ ...FILTRI_LINEA, anno: '2026', mese: 6, testo: 'x' }), 2); });
});

describe('luoghi: più visite', () => {
  it('la data di prima resta, senza doppioni e in ordine', () => { assert.deepEqual(visiteDi({ ...molo, visite: ['2026-12-01', '2024', '2026-10-07', 'ieri'] }), ['2024', '2026-10-07', '2026-12-01']); assert.deepEqual(visiteDi(nuovoLuogo({ visitato: '' })), []); });
  it('da un file entrano solo le date', () => { const { righe } = righeValide({ luoghi: [{ ...molo, visite: ['2026-01-02', 7, '<b>', '2026-1-2'] }] }); assert.deepEqual(righe.luoghi![0]!.visite, ['2026-01-02']); });
});

describe('sfide che si contano da sole', () => {
  const r = (data: string, foto = ['f'], stimata = false): { data: string; foto: string[]; stimata: boolean } => ({ data, foto, stimata });
  it('i giorni di fila, con una foto e una data vera', () => { assert.deepEqual(aChePunto('giorni', [r('2026-12-24'), r('2026-12-25'), r('2026-12-26'), r('2026-12-26'), r('2026-12-22')], '2026-12-27'), { fatti: 3, su: 7 }); assert.equal(aChePunto('giorni', [r('2026-12-25'), r('2026-12-26', []), r('2026-12-27', ['f'], true)], '2026-12-27').fatti, 1); assert.equal(aChePunto('giorni', Array.from({ length: 12 }, (_, i) => r(`2026-12-${String(10 + i)}`)), '2026-12-27').fatti, 7); });
  it('i mesi dell’anno migliore, senza ricominciare a gennaio', () => { assert.equal(aChePunto('mesi', Array.from({ length: 11 }, (_, i) => r(`2025-${String(i + 1).padStart(2, '0')}-04`)), '2026-01-03').fatti, 11); assert.equal(aChePunto('mesi', [], '2026-01-03').fatti, 0); assert.deepEqual(aChePunto('mesi', [r('2026-01-03', []), r('2026-01-30'), r('2026-03'), r('2025-05-01'), r('2026-12-31')], '2026-12-27'), { fatti: 2, su: 12 }); });
});
