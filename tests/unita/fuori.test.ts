// Ciò che esce dall'app: la storia da aprire, il foglio di adesivi, la sfida a un amico, la cornice digitale.
import './finto.ts';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { battuteDi, immaginiDi, trama } from '../../src/esporta/interattiva.ts';
import { ARIA, BORDO, disponiAdesivi, MARGINE } from '../../src/esporta/foglio-adesivi.ts';
import { programma } from '../../src/esporta/sequenza.ts';
import { FOGLI } from '../../src/esporta/stampa.ts';
import { progettoValido } from '../../src/dati/convalida.ts';
import { inCornice } from '../../src/modelli/cornice-digitale.ts';
import { fotoPrincipale } from '../../src/modelli/operazioni.ts';
import { paginaDaFoto } from '../../src/modelli/pagine.ts';
import { compagni, duePerUna, invito, scenaDa } from '../../src/modelli/sfida.ts';
import type { ElDialogo, Pagina, Progetto } from '../../src/nucleo/tipi.ts';
import { creaAdesivo, creaDialogo, creaPagina, creaProgetto, creaScelta, creaTesto, temaDi } from '../../src/nucleo/valori.ts';

const t = temaDi('gesso'), pagina = (id: string, x: Partial<Pagina> = {}): Pagina => ({ ...creaPagina({ w: 1600, h: 900 }), id, nome: id, ...x });
const dialogo = (n: number): ElDialogo => ({ ...creaDialogo(t), attiva: 0, battute: Array.from({ length: n }, (_, i) => ({ id: `b${i}`, chi: 'Marta', testo: `Battuta ${i}` })) } as ElDialogo);

describe('la storia da aprire', () => {
  const a = pagina('a', { elementi: [dialogo(3)] }), scelta = { ...creaScelta(t, { domanda: 'Che fai?', x: 800, y: 700, opzioni: [{ id: 'o1', testo: 'Resto', nota: '', glifo: null, icona: null, vai: 'c' }, { id: 'o2', testo: 'Vado', nota: '', glifo: null, icona: null, vai: 'd' }] as never }) }, b = pagina('b', { elementi: [scelta] }), c = pagina('c', { poi: 'd' } as Partial<Pagina>), d = pagina('d', { poi: 'fine' } as Partial<Pagina>), l = [a, b, c, d];
  it('una scena con tre battute diventa tre immagini, e il conto torna', () => { assert.deepEqual(battuteDi(a).map((p) => (p.elementi[0] as ElDialogo).attiva), [0, 1, 2]); assert.equal(battuteDi(b).length, 1); assert.equal(immaginiDi(l), 6); });
  it('ogni scelta porta dove porta nell’app, e i pulsanti stanno dentro la scena', () => {
    const r = trama(l); assert.equal(r[0]!.poi, 1); assert.equal(r[1]!.domanda, 'Che fai?'); assert.deepEqual(r[1]!.scelte!.map((s) => [s.testo, s.vai]), [['Resto', 2], ['Vado', 3]]); assert.equal(r[2]!.poi, 3); assert.equal(r[3]!.poi, -1);
    for (const s of r[1]!.scelte!) { assert.ok(s.x >= 0 && s.y >= 0 && s.w > 1 && s.h > 1, JSON.stringify(s)); assert.ok(s.x + s.w <= 100.5 && s.y + s.h <= 100.5, JSON.stringify(s)); }
  });
});

describe('il foglio di adesivi', () => {
  const pezzi = [{ chiave: 'gatto', rapporto: 0.8 }, { chiave: 'faro', rapporto: 0.4 }, { chiave: 'nuvola', rapporto: 2.2 }];
  const controlla = (r: ReturnType<typeof disponiAdesivi>, foglio: 'a4' | 'lettera'): void => {
    const [W, H] = FOGLI[foglio].mm, q = BORDO + ARIA / 2 - 0.01; for (const [i, m] of r.messi.entries()) {
      assert.ok(m.x - q >= MARGINE - 0.02 && m.y - q >= MARGINE - 0.02 && m.x + m.w + q <= W - MARGINE + 0.02 && m.y + m.h + q <= H - MARGINE + 0.02, `${m.chiave} esce dal foglio`);
      for (const n of r.messi.slice(i + 1)) if (n.foglio === m.foglio) assert.ok(m.x + m.w + q <= n.x - q + 0.02 || n.x + n.w + q <= m.x - q + 0.02 || m.y + m.h + q <= n.y - q + 0.02 || n.y + n.h + q <= m.y - q + 0.02, `${m.chiave} e ${n.chiave} si toccano`);
    }
  };
  for (const foglio of ['a4', 'lettera'] as const) for (const lato of [20, 45, 90, 260]) it(`${foglio}, ${lato} mm: nessuno esce, nessuno tocca un altro, le proporzioni restano`, () => {
    const r = disponiAdesivi(pezzi, { foglio, lato, copie: 3, riempi: false }); assert.equal(r.messi.length, 9); controlla(r, foglio); for (const m of r.messi) assert.ok(Math.abs(m.w / m.h - pezzi.find((p) => p.chiave === m.chiave)!.rapporto) < 0.001); assert.equal(Math.max(...r.messi.map((m) => m.foglio)) + 1, r.fogli); if (lato < 200) assert.ok(r.messi.every((m) => Math.abs(Math.max(m.w, m.h) - lato) < 0.01));
  });
  it('riempire non aggiunge fogli, e tutti compaiono', () => { const r = disponiAdesivi(pezzi, { foglio: 'a4', lato: 40, copie: 1, riempi: true }); assert.equal(r.fogli, 1); assert.ok(r.messi.length > 12, `${r.messi.length} adesivi`); controlla(r, 'a4'); assert.equal(new Set(r.messi.map((m) => m.chiave)).size, 3); });
  it('senza pezzi non c’è nessun foglio', () => assert.deepEqual(disponiAdesivi([], { foglio: 'a4', lato: 40, copie: 2, riempi: true }), { messi: [], fogli: 0 }));
});

describe('la sfida', () => {
  const F = { id: 'foto-abcdefgh', w: 1600, h: 900 }, p0 = paginaDaFoto(F, { nome: 'Scena 1' }), piena: Pagina = { ...p0, note: 'Segreto', elementi: [...p0.elementi, creaTesto(t, { testo: 'Domenica' }), creaAdesivo(t)] }, da = creaProgetto('scena', { titolo: 'Il molo', pagine: [piena], luogo: 'Trieste', tag: ['privato'] } as Partial<Progetto>), sf = { id: 'sfida-1', chi: 'Marta', messaggio: 'Falla triste' };
  it('l’invito porta solo la foto: niente di ciò che ci hai messo sopra, niente note e luoghi', () => {
    const x = invito(piena, da, sf, 'Sfida di Marta'); assert.deepEqual(x.pagine[0]!.elementi.map((e) => e.tipo), ['foto']); assert.equal(x.pagine[0]!.note, ''); assert.ok(!x.luogo && !x.tag?.length); assert.deepEqual(x.sfida, { id: 'sfida-1', ruolo: 'ricevuta', chi: '', da: 'Marta', messaggio: 'Falla triste' }); assert.equal(fotoPrincipale(x.pagine[0]!)!.risorsa, F.id); assert.notEqual(x.pagine[0]!.id, piena.id);
    assert.ok(progettoValido(x), 'chi lo riceve lo può aprire');
  });
  it('la risposta porta la scena, ma non il resto del progetto', () => { const x = scenaDa(piena, da, { ...sf, chi: 'Luca' }, 'La scena di Luca'); assert.equal(x.pagine.length, 1); assert.equal(x.pagine[0]!.elementi.length, piena.elementi.length); assert.equal(x.pagine[0]!.note, ''); assert.equal(x.sfida!.ruolo, 'risposta'); assert.ok(!x.luogo && !x.tag?.length); });
  it('ci si confronta solo con chi ha risposto alla stessa sfida', () => { const mia = { ...da, id: 'm', sfida: { ...sf, ruolo: 'mia' as const } }, r = (id: string, s = 'sfida-1'): Progetto => ({ ...da, id, sfida: { ...sf, id: s, ruolo: 'risposta' as const } }), tutti = [mia, r('a'), r('b'), r('c', 'altra'), da]; assert.deepEqual(compagni(mia, tutti).map((x) => x.id), ['a', 'b']); assert.deepEqual(compagni(tutti[1]!, tutti).map((x) => x.id), ['m']); assert.deepEqual(compagni(da, tutti), []); });
  it('le due scene stanno su un foglio, alte uguali, senza coprirsi', () => { const q = duePerUna(t, { risorsa: 'r1', w: 1600, h: 900, nome: 'Marta' }, { risorsa: 'r2', w: 900, h: 1600, nome: 'Luca' }), [a, b] = q.elementi.filter((e) => e.tipo === 'foto') as [typeof q.elementi[number] & { w: number; h: number }, typeof q.elementi[number] & { w: number; h: number }]; assert.equal(a.h, b.h); assert.ok(a.x + a.w / 2 < b.x - b.w / 2); assert.ok(b.x + b.w / 2 <= q.w); assert.deepEqual(q.elementi.filter((e) => e.tipo === 'testo').map((e) => e.testo), ['Marta', 'Luca']); });
});

describe('la cornice digitale', () => {
  const l = [creaProgetto('storia', { pagine: [pagina('a', { transizione: 'taglio', poi: 'b' } as Partial<Pagina>), pagina('b', { elementi: [dialogo(4)] })] }), creaProgetto('scena', { pagine: [pagina('c')] })];
  it('ogni scena ha lo stesso tempo, e i passaggi sono morbidi', () => { const q = inCornice(l, 12, false); assert.deepEqual(q.map((p) => p.id), ['a', 'b', 'c']); assert.ok(q.every((p) => p.poi === undefined && p.transizione !== 'taglio')); assert.equal(q[0]!.durata, 12); assert.ok(Math.abs(programma([q[1]!]).durata - 12) < 0.01, 'le battute si dividono il tempo'); });
  it('nessuna battuta passa in meno di tre secondi', () => assert.ok(programma([inCornice(l, 5, false)[1]!]).durata >= 12));
  it('mescolando le scene restano tutte', () => { let s = 3; const q = inCornice(l, 12, true, () => { s = (s * 16807) % 2147483647; return s / 2147483647; }); assert.deepEqual(q.map((p) => p.id).sort(), ['a', 'b', 'c']); });
});
