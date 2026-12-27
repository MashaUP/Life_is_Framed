// Automazioni, gruppi di foto, moodboard e galleria: le regole, senza browser.
import './finto.ts';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { automazioneValida, CONDIZIONI, daPronta, EVENTI, nuovaAutomazione, PRONTE, strumentiPer, tocca, usaVista, valgono, vuoleVedere, type Evento, type NomeCondizione, type Successo } from '../../src/ai/automazioni.ts';
import { raggruppa, sposta, type Guardata } from '../../src/ai/gruppi.ts';
import { atmosferaPer, carattere, consigli, paginaDaTavola } from '../../src/ai/ispira.ts';
import { controlla, STRUMENTI } from '../../src/ai/strumenti.ts';
import { paginaValida } from '../../src/dati/convalida.ts';
import { filtraFoto, FILTRO_FOTO, type Uso, type VoceFoto } from '../../src/dati/foto.ts';
import { linkValido, nuovaTavola, tavolaValida } from '../../src/dati/moodboard.ts';
import { DISEGNI } from '../../src/modelli/disegni.ts';
import { PRESET } from '../../src/modelli/preset.ts';
import { creaProgetto, temaDi } from '../../src/nucleo/valori.ts';

const ora = new Date(2026, 11, 27, 18, 0), successo = (x: Partial<Successo> = {}): Successo => ({ evento: 'foto', foto: [{ id: 'foto-1', w: 300, h: 200, scatto: '2026-12-01' }], progetto: null, giocoId: null, viste: null, adesso: ora, ...x });

describe('automazioni', () => {
  it('quelle pronte sono valide così come sono, e ogni loro passo è permesso', () => {
    for (const x of PRONTE) { const a = daPronta(x), v = automazioneValida(a)!; assert.ok(v, x.nome); assert.deepEqual(v.azioni, controlla(a.azioni), x.nome); assert.equal(v.azioni.length, x.azioni.length, `${x.nome}: ogni passo è permesso per il suo evento`); assert.deepEqual(v.condizioni, a.condizioni, x.nome); assert.ok(DISEGNI.some((d) => d.chiave === x.disegno), `${x.nome}: disegno`); }
  });
  it('nessuna può cancellare, condividere, esportare o mandare fuori qualcosa', () => { for (const e of Object.keys(EVENTI) as Evento[]) for (const s of strumentiPer(e)) { assert.ok(STRUMENTI.some((x) => x.id === s)); assert.doesNotMatch(s, /elimin|cancell|pubblic|condivid|esporta|carica|invia/, `${e}: ${s}`); } });
  it('ciò che non è previsto sparisce', () => {
    const v = automazioneValida({ ...nuovaAutomazione(), id: 'a', evento: 'gioco', livello: 9, ogni: 'mai', accesa: 'sì', azioni: [{ strumento: 'pagina-gioco', valori: {} }, { strumento: 'atmosfera', valori: { quale: 'notte' } }, { strumento: 'eval', valori: { codice: 'x' } }], condizioni: [{ c: 'orientamento', v: 'verticale' }, { c: 'constructor', v: 'x' }] })!;
    assert.deepEqual(v.azioni.map((p) => p.strumento), ['pagina-gioco']); assert.deepEqual(v.condizioni, []); assert.equal(v.livello, 2); assert.equal(v.ogni, 'sempre'); assert.equal(v.accesa, false);
    for (const x of [null, 1, {}, { id: 'a', evento: 'toString' }]) assert.equal(automazioneValida(x), null);
  });
  it('le condizioni leggono quello che sanno', () => {
    const s = (c: NomeCondizione, v: string, x: Partial<Successo> = {}): boolean => valgono({ condizioni: [{ c, v }] }, successo(x)), progetto = creaProgetto('storia', { titolo: 'Il molo' });
    assert.ok(s('orientamento', 'orizzontale')); assert.ok(!s('orientamento', 'verticale')); assert.ok(!s('orientamento', 'orizzontale', { foto: [] })); assert.ok(s('scatto', 'si')); assert.ok(s('almeno', '3', { foto: [1, 2, 3].map((i) => ({ id: `f${i}`, w: 1, h: 1 })) })); assert.ok(!s('almeno', '3'));
    assert.ok(s('tipo', 'storia', { progetto })); assert.ok(s('titolo', 'si', { progetto })); assert.ok(s('titolo', 'no', { progetto: creaProgetto('scena') })); assert.ok(!s('titolo', 'no')); assert.ok(s('vede', 'animale', { viste: ['animale'] })); assert.ok(!s('vede', 'animale')); assert.ok(s('mese', '12')); assert.ok(s('giorno', '7'), 'il 27 dicembre 2026 è domenica');
    for (const c of Object.values(CONDIZIONI)) for (const v of Object.keys(c.scelte())) assert.ok(c.dice(v).startsWith('se '), `${c.nome}: ${v}`);
  });
  it('ogni quanto: conta il calendario, non le ore', () => {
    const a = (ogni: Parameters<typeof tocca>[0]['ogni'], ultima: Date): boolean => tocca({ ogni, ultima: ultima.getTime() }, ora);
    assert.ok(tocca({ ogni: 'giorno', ultima: 0 }, ora)); assert.ok(a('sempre', ora)); assert.ok(!a('giorno', new Date(2026, 11, 27, 0, 5))); assert.ok(a('giorno', new Date(2026, 11, 26, 23, 59))); assert.ok(!a('settimana', new Date(2026, 11, 21))); assert.ok(a('settimana', new Date(2026, 11, 20))); assert.ok(!a('mese', new Date(2026, 11, 1))); assert.ok(a('mese', new Date(2026, 10, 30))); assert.ok(!a('anno', new Date(2026, 0, 1))); assert.ok(a('anno', new Date(2025, 11, 31)));
  });
  it('sa se deve guardare le foto', () => { assert.ok(vuoleVedere({ condizioni: [{ c: 'vede', v: 'persona' }] })); assert.ok(usaVista({ condizioni: [], azioni: [{ strumento: 'scena', valori: {} }] })); assert.ok(!usaVista({ condizioni: [], azioni: [{ strumento: 'atmosfera', valori: { quale: 'notte' } }] })); });
});

const g = (id: string, scatto = '', ...cose: [string, string, 'persona' | 'animale' | 'oggetto'][]): Guardata => ({ id, w: 3, h: 2, scatto, cose: cose.map(([chiave, nome, categoria]) => ({ chiave, nome, categoria })) });
describe('gruppi di foto', () => {
  const l = [g('1', '2026-07-01', ['cat', 'Gatto', 'animale']), g('2', '2026-07-01', ['cat', 'Gatto', 'animale'], ['chair', 'Sedia', 'oggetto']), g('3', '2026-07-02', ['dog', 'Cane', 'animale']), g('4', '2026-08-15', ['bird', 'Uccello', 'animale']), g('5')];
  it('per ciò che si vede: una cosa vista una volta sola va con la sua famiglia', () => { const r = raggruppa(l, 'cosa'); assert.deepEqual(r.map((x) => x.foto), [['1', '2'], ['3', '4'], ['5']]); assert.equal(r[0]!.nome, 'Gatto'); assert.deepEqual(r[0]!.tag, ['gatto', 'sedia']); });
  it('per giorno e per periodo', () => { assert.deepEqual(raggruppa(l, 'giorno').map((x) => x.foto), [['1', '2'], ['3'], ['4'], ['5']]); assert.deepEqual(raggruppa(l, 'periodo').map((x) => x.foto), [['1', '2', '3'], ['4'], ['5']]); assert.deepEqual(raggruppa(l, 'insieme').map((x) => x.foto.length), [5]); assert.deepEqual(raggruppa([], 'cosa'), []); });
  it('ogni foto sta in un gruppo solo, e spostandola il gruppo vuoto sparisce', () => { for (const c of ['cosa', 'giorno', 'periodo', 'insieme'] as const) assert.deepEqual(raggruppa(l, c).flatMap((x) => x.foto).sort(), ['1', '2', '3', '4', '5']); const r = raggruppa(l, 'giorno'), n = sposta(r, '3', r[0]!.chiave); assert.deepEqual(n.map((x) => x.foto), [['1', '2', '3'], ['4'], ['5']]); });
});

describe('moodboard', () => {
  it('un link è solo http o https', () => { assert.equal(linkValido('esempio.it/pagina'), 'https://esempio.it/pagina'); for (const x of ['javascript:alert(1)', 'data:text/html,x', 'file:///etc/passwd', 'niente', '', 'JaVaScRiPt:alert(1)//a.it']) assert.equal(linkValido(x), null, x); });
  it('da un file entra solo ciò che si conosce', () => { const v = tavolaValida({ id: 't', nome: '', progetti: ['a', 3], voci: [{ id: '1', tipo: 'foto', foto: 'foto-abc' }, { id: '2', tipo: 'foto', foto: 'https://altrove.it/x.jpg' }, { id: '3', tipo: 'colori', colori: ['#aabbcc', 'red', 'url(x)'] }, { id: '4', tipo: 'link', indirizzo: 'javascript:alert(1)' }, { id: '5', tipo: 'html', testo: '<b>' }, { tipo: 'nota', testo: 'senza id' }] })!; assert.deepEqual(v.voci.map((x) => x.id), ['1', '3']); assert.deepEqual(v.progetti, ['a']); assert.equal(v.nome, '…'); });
  it('i consigli seguono i colori, e la pagina che ne esce è valida', () => {
    assert.ok(carattere(['#ff8844']).caldo > 0.3); assert.equal(atmosferaPer(['#101828', '#1a2238']), 'notte'); assert.equal(atmosferaPer(['#888888', '#cccccc']), 'grigio'); assert.equal(atmosferaPer(['#7090d0', '#a0b8e8']), 'blu'); for (const c of [[], ['#ffcc88'], ['#aa5522'], ['#223344']]) assert.ok(PRESET.some((p) => p.id === atmosferaPer(c)));
    const t = nuovaTavola('Autunno', { voci: [{ id: '1', largo: false, tipo: 'colori', colori: ['#aa5522', '#ddaa66'], testo: '' }, { id: '2', largo: false, tipo: 'frase', testo: 'Le foglie fanno più rumore di noi.' }, { id: '3', largo: false, tipo: 'adesivo', disegno: 'foglia' }] }), c = consigli(t, []); assert.ok(!c.adesivi.includes('foglia'), 'non propone ciò che c’è già'); assert.ok(c.modelli.length > 0);
    const p = paginaDaTavola(t, [], temaDi('gesso')); assert.ok(paginaValida(structuredClone(p))); assert.ok(p.elementi.some((e) => e.tipo === 'nota' && e.testo.includes('foglie'))); assert.ok(!p.elementi.some((e) => e.tipo === 'foto'));
  });
});

describe('galleria', () => {
  const f = (id: string, x: Partial<VoceFoto> = {}): VoceFoto => ({ id, w: 300, h: 200, nome: id, scatto: '', creato: 1, byte: 1, tag: [], descrizione: '', preferita: false, tieni: false, ...x }), l = [f('mare', { tag: ['estate'], scatto: '2025-07-01' }), f('monte', { h: 900, preferita: true }), f('casa', { scatto: '2026-01-01', descrizione: 'La porta rossa' })], usi = new Map<string, Uso[]>([['mare', [{ tipo: 'progetto', id: 'p', titolo: 'Il molo', vai: '/' }]]]), id = (x: Partial<typeof FILTRO_FOTO>): string[] => filtraFoto(l, usi, { ...FILTRO_FOTO, ...x }).map((y) => y.id);
  it('si cerca anche nel nome di chi la usa', () => { assert.deepEqual(id({ testo: 'molo' }), ['mare']); assert.deepEqual(id({ testo: 'porta rossa' }), ['casa']); assert.deepEqual(id({ testo: 'zzz' }), []); });
  it('i filtri', () => { assert.deepEqual(id({ quali: 'libere' }), ['monte', 'casa']); assert.deepEqual(id({ quali: 'preferite' }), ['monte']); assert.deepEqual(id({ quali: 'senza-data' }), ['monte']); assert.deepEqual(id({ verso: 'verticali' }), ['monte']); assert.deepEqual(id({ anno: '2026' }), ['casa']); assert.deepEqual(id({ tag: 'estate' }), ['mare']); });
});
