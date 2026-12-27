import './finto.ts';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { componiFile, doppione, filtra, FILTRI_VUOTI, filtriAttivi, leggiFile, nuovaCopia, nuovoGioco, ordina, pianifica, possesso, semina, statistiche } from '../../src/dati/collezione.ts';
import { cercaLinea, componiLinea, dataLunga, nuovaVoce, nuovoRicordo, nuovoRicordoGioco, raggruppa } from '../../src/dati/ricordi.ts';
import { CATALOGO, PIATTAFORME, VERSIONE_CATALOGO } from '../../src/modelli/catalogo.ts';
import { creaProgetto } from '../../src/nucleo/valori.ts';

const partenza = (): ReturnType<typeof semina> => semina([], [], 0);

describe('catalogo iniziale', () => {
  it('la serie parte con dieci voci, e le espansioni appartengono al loro gioco', () => {
    const s = partenza(); assert.equal(s.giochi.length, 10); assert.equal(s.franchise.length, 1); const per = new Map(s.giochi.map((g) => [g.predefinito, g]));
    assert.equal(per.get('farewell')!.madreId, per.get('bts')!.id); assert.equal(per.get('wavelengths')!.madreId, per.get('truecolors')!.id); assert.equal(s.giochi.filter((g) => g.tipo === 'principale').length, 5);
    for (const v of CATALOGO) { assert.match(v.uscita, /^\d{4}-\d{2}-\d{2}$/); for (const p of v.piattaforme) assert.ok(PIATTAFORME.includes(p), p); }
    for (const g of s.giochi) { assert.equal(g.copertina, null, 'nessuna copertina distribuita con l’app'); assert.equal(g.progresso.stato, 'non-iniziato'); }
  });
  it('seminare due volte non raddoppia, e un gioco tolto non ritorna', () => {
    const s = partenza(); assert.deepEqual(partenza().giochi.map((g) => g.id), s.giochi.map((g) => g.id), 'id fissi: due dispositivi creano le stesse schede'); assert.equal(semina(s.franchise, s.giochi, 0).giochi.length, 0);
    const senza = s.giochi.filter((g) => g.predefinito !== 'spirit'); assert.equal(semina(s.franchise, senza, VERSIONE_CATALOGO).giochi.length, 0);
  });
});

describe('possesso e partita sono indipendenti', () => {
  const s = partenza(), g = s.giochi[0]!;
  it('stati di possesso', () => { const f = nuovaCopia(g.id, { formato: 'fisico' }), d = nuovaCopia(g.id, { formato: 'digitale' }); assert.equal(possesso(g, []), 'non-posseduto'); assert.equal(possesso({ desiderato: true }, []), 'desiderato'); assert.equal(possesso(g, [f]), 'fisico'); assert.equal(possesso(g, [d, d]), 'digitale'); assert.equal(possesso(g, [f, d]), 'piu-formati'); });
  it('statistiche calcolate dai dati', () => {
    const giochi = s.giochi.map((x, i) => ({ ...x, progresso: { ...x.progresso, stato: i === 0 ? 'completato' as const : i === 1 ? 'in-corso' as const : i === 2 ? 'abbandonato' as const : 'non-iniziato' as const }, voto: i === 0 ? 5 : i === 1 ? 4 : 0, desiderato: i === 3 })), copie = [nuovaCopia(giochi[0]!.id, { formato: 'fisico', piattaforma: 'PlayStation 4', prezzo: 29.9 }), nuovaCopia(giochi[0]!.id, { piattaforma: 'PC', prezzo: 10 }), nuovaCopia(giochi[4]!.id, { piattaforma: 'PC' }), nuovaCopia('altro-gioco', {})], q = statistiche(giochi, copie);
    assert.deepEqual([q.voci, q.posseduti, q.nonPosseduti, q.giocati, q.completati, q.inCorso, q.nonIniziati, q.desiderati, q.copieFisiche, q.copieDigitali], [10, 2, 8, 3, 1, 1, 7, 1, 1, 2]); assert.equal(q.votoMedio, 4.5); assert.deepEqual(q.piattaforme, [{ nome: 'PC', quante: 2 }, { nome: 'PlayStation 4', quante: 1 }]); assert.ok(Math.abs(q.spesa[0]!.totale - 39.9) < 1e-9); assert.equal(q.perStato.reduce((a, x) => a + x.quanti, 0), 10);
    const v = statistiche([], []); assert.equal(v.votoMedio, null); assert.equal(v.voci, 0);
  });
});

describe('filtri e ordine', () => {
  const s = partenza(), giochi = s.giochi.map((g) => (g.predefinito === 'lis1' ? { ...g, voto: 4.5, progresso: { ...g.progresso, stato: 'completato' as const, fine: '2016-02-01' } } : g)), copie = [nuovaCopia('gioco-lis1', { formato: 'fisico', piattaforma: 'PlayStation 4', edizione: 'Limited', acquisto: '2016-01-22' }), nuovaCopia('gioco-lis2', { acquisto: '2019-01-01' })], n = (f: Partial<typeof FILTRI_VUOTI>): number => filtra(giochi, copie, { ...FILTRI_VUOTI, ...f }).length;
  it('ogni filtro da solo e combinato', () => { assert.equal(n({}), 10); assert.equal(n({ possesso: 'posseduti' }), 2); assert.equal(n({ possesso: 'non-posseduti' }), 8); assert.equal(n({ stato: 'completati' }), 1); assert.equal(n({ stato: 'non-iniziati' }), 9); assert.equal(n({ formato: 'fisico' }), 1); assert.equal(n({ edizione: 'Limited' }), 1); assert.equal(n({ voto: 4 }), 1); assert.equal(n({ testo: 'captain' }), 1); assert.equal(n({ testo: 'deck nine' }), 7); assert.equal(n({ franchise: 'boh' }), 0); assert.equal(n({ possesso: 'posseduti', stato: 'completati' }), 1); assert.equal(filtriAttivi({ ...FILTRI_VUOTI, testo: 'x', voto: 3, desideri: true }), 2); });
  it('ordina, e chi non ha il dato va in fondo in entrambi i versi', () => {
    const o = (k: Parameters<typeof ordina>[2], c: boolean): string[] => ordina(giochi, copie, k, c).map((g) => g.predefinito!); assert.equal(o('uscita', true)[0], 'lis1'); assert.equal(o('uscita', false)[0], 'reunion'); assert.deepEqual(o('acquisto', true).slice(0, 2), ['lis1', 'lis2']); assert.deepEqual(o('acquisto', false).slice(0, 2), ['lis2', 'lis1']); assert.equal(o('voto', true)[0], 'lis1'); assert.equal(o('completamento', false)[0], 'lis1'); assert.equal(o('titolo', true)[0], 'farewell');
  });
});

describe('esporta e importa', () => {
  const s = partenza(), gioco = { ...s.giochi[0]!, recensione: 'Indimenticabile', campi: [{ nome: 'Finale', valore: 'Baia' }], voto: 5 }, copie = [nuovaCopia(gioco.id, { edizione: 'Limited', prezzo: 40 })], ricordi = [nuovoRicordoGioco({ giocoId: gioco.id, titolo: 'La prima sera' })], file = componiFile(s.franchise, [gioco, ...s.giochi.slice(1)], copie, ricordi);
  it('andata e ritorno identici', () => { const l = leggiFile(JSON.parse(JSON.stringify(file))); assert.deepEqual(l.scartati, []); assert.deepEqual(JSON.parse(JSON.stringify(l.file)), JSON.parse(JSON.stringify(file))); });
  it('importare due volte non crea doppioni', () => { const ora = { franchise: s.franchise, giochi: file.giochi, copie, ricordi }, p = pianifica(leggiFile(JSON.parse(JSON.stringify(file))).file, ora); assert.deepEqual([p.nuovi, p.uniti, p.copieDoppie, p.giochi.length, p.copie.length, p.ricordi.length], [0, 0, 1, 0, 0, 0]); });
  it('riconosce lo stesso gioco anche con id diversi, tiene la scheda più recente e aggiunge le copie nuove', () => {
    const altro = JSON.parse(JSON.stringify(file)) as typeof file; altro.franchise[0]!.id = 'fr-x'; altro.franchise[0]!.predefinito = null; for (const g of altro.giochi) { g.franchiseId = 'fr-x'; if (g.id === gioco.id) { g.id = 'g-x'; g.predefinito = null; g.titolo = 'life is strange'; g.modificato = gioco.modificato + 1000; g.recensione = 'Rigiocato'; } } altro.copie = [nuovaCopia('g-x', { formato: 'fisico', piattaforma: 'PlayStation 4' }), { ...copie[0]!, id: 'copia-altra', giocoId: 'g-x' }];
    const p = pianifica(leggiFile(altro).file, { franchise: s.franchise, giochi: file.giochi, copie, ricordi }); assert.equal(p.franchise.length, 0); assert.equal(p.nuovi, 0); assert.equal(p.uniti, 1); assert.equal(p.giochi[0]!.id, gioco.id); assert.equal(p.giochi[0]!.recensione, 'Rigiocato'); assert.equal(p.copie.length, 1); assert.equal(p.copie[0]!.giocoId, gioco.id); assert.equal(p.copieDoppie, 1);
  });
  it('dati non validi: rifiutati o scartati, mai accettati a occhi chiusi', () => {
    assert.throws(() => leggiFile(null), /Non è/); assert.throws(() => leggiFile({ format: 'altro' }), /Non è/); assert.throws(() => leggiFile({ format: 'life-is-framed-collezione', schema: 9 }), /più recente/);
    const l = leggiFile({ format: 'life-is-framed-collezione', schema: 1, franchise: [{ id: 'f1', nome: 'Mia', colore: 'javascript:alert(1)' }, { nome: 'senza id' }], giochi: [{ id: 'g1', franchiseId: 'f1', titolo: 'Ok', voto: 99, uscita: 'ieri', progresso: { stato: 'boh', fine: '2020-13' }, piattaforme: 'PC' }, { id: 'g2', franchiseId: 'manca', titolo: 'Orfano' }, { id: '../x', franchiseId: 'f1', titolo: 'Id strano' }], copie: [{ id: 'c1', giocoId: 'g1', prezzo: -5, valuta: 'eurini' }, { id: 'c2', giocoId: 'fantasma' }], ricordi: 'no' });
    assert.equal(l.file.giochi.length, 1); const g = l.file.giochi[0]!; assert.equal(g.voto, 5); assert.equal(g.uscita, ''); assert.equal(g.progresso.stato, 'non-iniziato'); assert.deepEqual(g.piattaforme, []); assert.equal(l.file.franchise[0]!.colore, '#8fa2ff'); assert.deepEqual([l.file.copie[0]!.prezzo, l.file.copie[0]!.valuta], [null, 'EUR']); assert.equal(l.scartati.length, 5);
  });
  it('avvisa se il titolo c’è già, ignorando accenti e maiuscole', () => { const g = [nuovoGioco('f', { titolo: 'Città perduta' })]; assert.ok(doppione(g, ' citta PERDUTA ', 'f')); assert.equal(doppione(g, 'Citta perduta', 'altra'), undefined); assert.equal(doppione(g, 'citta perduta', 'f', g[0]!.id), undefined); });
  it('mille giochi si filtrano e si contano in un lampo', () => { const tanti = Array.from({ length: 1000 }, (_, i) => nuovoGioco('f', { titolo: `Gioco ${i}`, voto: (i % 10) / 2 })), c = tanti.flatMap((g, i) => (i % 2 ? [nuovaCopia(g.id), nuovaCopia(g.id, { formato: 'fisico' })] : [])), t0 = performance.now(); ordina(filtra(tanti, c, { ...FILTRI_VUOTI, testo: '9' }), c, 'titolo', true); statistiche(tanti, c); pianifica(componiFile([], [], [], []), { franchise: [], giochi: tanti, copie: c, ricordi: [] }); assert.ok(performance.now() - t0 < 400, `${Math.round(performance.now() - t0)} ms`); });
});

describe('linea del tempo', () => {
  const p = creaProgetto('scena', { titolo: 'Al faro', data: '2024-08-03', luogo: 'Genova', creato: Date.UTC(2026, 0, 5, 12) }), senza = creaProgetto('scena', { titolo: 'Senza data', creato: new Date(2025, 4, 6, 12).getTime() }), v = componiLinea({ progetti: [p, senza], diario: [nuovaVoce({ titolo: 'Pagina', data: '2024-08-20', tag: ['mare'] })], ricordi: [nuovoRicordo({ titolo: 'Vecchio', data: '2015-01-30' })], giochi: [nuovoRicordoGioco({ giocoId: 'g', data: '2024-08' })], titoli: new Map([['g', 'Life is Strange']]) });
  it('in ordine, dal più recente, con anni e mesi', () => { const g = raggruppa(v); assert.deepEqual(g.map((x) => x.anno), ['2025', '2024', '2015']); assert.equal(g[1]!.quante, 3); assert.equal(g[1]!.mesi[0]!.mese, 8); assert.equal(v.find((x) => x.titolo === 'Senza data')!.stimata, true); assert.equal(v.find((x) => x.origine === 'gioco')!.titolo, 'Life is Strange'); });
  it('ricerca per testo, mese, origine ed etichetta', () => { const f = { testo: '', origini: [], tag: '', conFoto: false }; assert.equal(cercaLinea(v, { ...f, testo: 'genova' }).length, 1); assert.equal(cercaLinea(v, { ...f, testo: 'agosto 2024' }).length, 3); assert.equal(cercaLinea(v, { ...f, origini: ['diario', 'ricordo'] }).length, 2); assert.equal(cercaLinea(v, { ...f, tag: 'mare' }).length, 1); assert.equal(cercaLinea(v, { ...f, conFoto: true }).length, 0); });
  it('date scritte per esteso, anche parziali', () => { assert.equal(dataLunga('2015-10-07'), '7 ottobre 2015'); assert.equal(dataLunga('2015-10'), 'ottobre 2015'); assert.equal(dataLunga('2015'), '2015'); assert.equal(dataLunga(''), ''); });
});
