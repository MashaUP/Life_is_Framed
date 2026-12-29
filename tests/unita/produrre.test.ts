// Lavorare in fretta: «Ripeti qui», lo stesso aspetto su tutte le scene, più formati insieme, «Com'è nata», «Il mio stile», i passi registrati, i colori della foto.
import './finto.ts';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { adesiviPer } from '../../src/ai/adesiviPer.ts';
import { differenze, registra } from '../../src/ai/registra.ts';
import { controlla } from '../../src/ai/strumenti.ts';
import { colori } from '../../src/immagini/tinte.ts';
import { conCornice } from '../../src/modelli/cornici.ts';
import { disegno } from '../../src/modelli/disegni.ts';
import { centroSoggetti, FORMATI_INSIEME, nelFormato, nelNome } from '../../src/modelli/formati.ts';
import { cheStile, temaDa } from '../../src/modelli/mioStile.ts';
import { comeNata, PASSI_NASCITA, statiDiversi } from '../../src/modelli/nascita.ts';
import { cambia, fotoPrincipale, trova } from '../../src/modelli/operazioni.ts';
import { paginaDaFoto } from '../../src/modelli/pagine.ts';
import { conPreset, PRESET, presetDi } from '../../src/modelli/preset.ts';
import { cheCosaRipetere, ripeti, ripetibili } from '../../src/modelli/ripeti.ts';
import { conStileDi, ovunque, stessaScena } from '../../src/modelli/serie.ts';
import type { ElFoto, ElSoggetto, Pagina, Progetto } from '../../src/nucleo/tipi.ts';
import { creaAdesivo, creaCapitolo, creaDialogo, creaOverlay, creaPagina, creaProgetto, creaPrompt, creaSoggetto, creaTesto, regolazioniBase, temaDi } from '../../src/nucleo/valori.ts';

const preset = (id: string): typeof PRESET[number]['valori'] => PRESET.find((x) => x.id === id)!.valori;
const t = temaDi('gesso'), A = { id: 'foto-aaaaaaaa', w: 1600, h: 900 }, B = { id: 'foto-bbbbbbbb', w: 1200, h: 1200 };
let n = 0; const id = (): string => `nuovo-${++n}`;
const scena = (x = A, nome = 'Scena 1'): Pagina => paginaDaFoto(x, { nome }), foto = (p: Pagina): ElFoto => fotoPrincipale(p)!;
const gatto = (p: Pagina, x: Partial<ElSoggetto> = {}): ElSoggetto => ({ ...creaSoggetto(t, foto(p).id, { nome: 'Gatto', maschera: 'maschera-1', riquadro: { x: 0.1, y: 0.2, w: 0.2, h: 0.4 } }), ...x });

describe('ripeti qui', () => {
  const p0 = scena(), a = gatto(p0), b = gatto(p0, { id: 'soggetto-b', nome: 'Cane', contorno: { ...a.contorno, spessore: 11 } }), prima = { ...p0, elementi: [...p0.elementi, a, b] };
  it('passa solo ciò che è cambiato: il colore va sul cane, il suo spessore resta', () => {
    const dopo = cambia(prima, [a.id], (e) => ({ ...e, contorno: { ...(e as ElSoggetto).contorno, colore: '#ff2030' } })), x = cheCosaRipetere(prima, dopo)!;
    assert.deepEqual(x.parti, ['contorno']); const r = ripeti(x, b) as ElSoggetto; assert.equal(r.contorno.colore, '#ff2030'); assert.equal(r.contorno.spessore, 11); assert.equal(r.nome, 'Cane');
  });
  it('spostare, scrivere e aggiungere non si ripetono; su sé stesso non fa niente', () => {
    const mosso = cambia(prima, [foto(prima).id], (e) => ({ ...e, x: e.x + 40 })); assert.equal(cheCosaRipetere(prima, mosso), null);
    assert.equal(cheCosaRipetere(prima, { ...prima, elementi: [...prima.elementi, creaAdesivo(t)] }), null); assert.equal(cheCosaRipetere(undefined, prima), null); assert.equal(cheCosaRipetere(prima, prima), null);
    const dopo = cambia(prima, [a.id], (e) => ({ ...e, contorno: { ...(e as ElSoggetto).contorno, spessore: 3 } })), x = cheCosaRipetere(prima, dopo)!; assert.deepEqual(ripetibili(x, trova(dopo, a.id)!), []); assert.equal(ripeti(x, creaAdesivo(t)).tipo, 'adesivo');
  });
  it('due elementi cambiati insieme non sono una cosa da ripetere', () => { const tutti = cambia(prima, [a.id, b.id], (e) => ({ ...e, contorno: { ...(e as ElSoggetto).contorno, spessore: 3 } })); assert.equal(cheCosaRipetere(prima, tutti), null); });
});

describe('in serie', () => {
  const modello = ((): Pagina => { let p = scena(A, 'Uno'); p = cambia(p, [foto(p).id], (e) => ({ ...e, regolazioni: { ...regolazioniBase(preset('autunno')), fuocoX: 0.2, fuocoSoggetti: ['s-1'] } }) as ElFoto); return { ...conCornice(p, foto(p).id, { ...foto(p).cornice, tipo: 'polaroid', didascalia: 'Uno' }), id: p.id }; })(), altra = scena(B, 'Due');
  it('luce: arriva a tutte, ma il punto di fuoco resta quello di ciascuna', () => {
    const [m, q] = ovunque([modello, altra], modello, undefined, 'luce', id) as [Pagina, Pagina]; assert.equal(m, modello); assert.equal(foto(q).regolazioni.temperatura, foto(modello).regolazioni.temperatura); assert.equal(foto(q).regolazioni.fuocoX, foto(altra).regolazioni.fuocoX); assert.deepEqual(foto(q).regolazioni.fuocoSoggetti, foto(altra).regolazioni.fuocoSoggetti);
  });
  it('cornice: la stessa, con la didascalia di ciascuna', () => { const q = ovunque([modello, altra], modello, undefined, 'cornice', id)[1]!; assert.equal(foto(q).cornice.tipo, 'polaroid'); assert.equal(foto(q).cornice.didascalia, foto(altra).cornice.didascalia); });
  it('effetti: si sostituiscono, non si sommano, e si allargano alla pagina', () => {
    const con = { ...modello, elementi: [...modello.elementi, creaOverlay('pioggia', { x: modello.w / 2, y: modello.h / 2 })] }, giaMessa = { ...altra, elementi: [...altra.elementi, creaOverlay('neve', { x: altra.w / 2, y: altra.h / 2 }), creaTesto(t, { testo: 'Ciao' })] };
    const q = ovunque([con, giaMessa], con, undefined, 'effetti', id)[1]!, e = q.elementi.filter((x) => x.tipo === 'overlay'); assert.deepEqual(e.map((x) => x.effetto), ['pioggia']); assert.ok(Math.abs(e[0]!.x / q.w - 0.5) < 0.01); assert.ok(q.elementi.some((x) => x.tipo === 'testo')); assert.notEqual(e[0]!.id, con.elementi.at(-1)!.id);
  });
  it('stessa scena, altra foto: i testi restano, i soggetti no, e niente li cita più', () => {
    const p = scena(), s = gatto(p), piena: Pagina = { ...p, elementi: [...p.elementi, s, { ...creaTesto(t, { testo: 'Domenica' }), dietro: s.id }, { ...creaPrompt(t), soggetto: s.id }] }, q = stessaScena(piena, B, 'Due');
    assert.equal(foto(q).risorsa, B.id); assert.ok(!q.elementi.some((e) => e.tipo === 'soggetto')); assert.ok(q.elementi.every((e) => e.dietro !== s.id && e.soggetto !== s.id)); assert.equal(q.elementi.filter((e) => e.tipo === 'testo').length, 1); assert.equal(q.w, piena.w); assert.equal(q.nome, 'Due');
  });
  it('la foto dopo nella coda prende luce, cornice ed effetti, non i testi', () => {
    const con = { ...modello, elementi: [...modello.elementi, creaOverlay('polvere', { x: modello.w / 2, y: modello.h / 2 }), creaTesto(t, { testo: 'Solo qui' })] }, q = conStileDi(con, B, 'Due', id);
    assert.equal(foto(q).cornice.tipo, 'polaroid'); assert.equal(foto(q).regolazioni.temperatura, foto(modello).regolazioni.temperatura); assert.ok(q.elementi.some((e) => e.tipo === 'overlay' && e.effetto === 'polvere')); assert.ok(!q.elementi.some((e) => e.tipo === 'testo'));
  });
});

describe('più formati insieme', () => {
  it('ogni formato ha la sua forma, e nel nome del file non ci sono due punti', () => { for (const f of FORMATI_INSIEME) { const q = nelFormato(scena(), f.v); assert.ok(Math.abs(q.w / q.h - f.rapporto) < 0.01, f.v); assert.ok(!nelNome(f.v).includes(':')); } });
  it('il soggetto resta dentro anche se stava di lato', () => {
    const p = scena(), s = gatto(p, { riquadro: { x: 0.78, y: 0.3, w: 0.16, h: 0.4 } }), con = { ...p, elementi: [...p.elementi, s] }; assert.ok(Math.abs(centroSoggetti(con)!.x - 0.86) < 0.001); assert.equal(centroSoggetti(p), null);
    const r = foto(nelFormato(con, '9:16')).ritaglio; assert.ok(r.x <= 0.78 + 0.02 && r.x + r.w >= 0.94 - 0.02, `il ritaglio ${r.x.toFixed(2)}–${(r.x + r.w).toFixed(2)} taglia il soggetto`); const senza = foto(nelFormato(p, '9:16')).ritaglio; assert.ok(senza.x + senza.w < 0.78, 'senza soggetto si resta al centro');
  });
  it('una pagina che ha già quel formato resta com’è', () => { const p = scena(); assert.equal(nelFormato(p, '16:9'), p); assert.equal(nelFormato(p, 'inventato'), p); });
});

describe('com’è nata', () => {
  const fine = { ...scena(), id: 'pagina-1' }, passo = (k: number): Pagina => ({ ...fine, elementi: [...fine.elementi, ...Array.from({ length: k }, () => creaAdesivo(t))] });
  it('comincia dalla foto e finisce con la scena com’è; le pagine degli altri e i doppioni non contano', () => {
    const a = passo(1), b = passo(2), l = comeNata([a, a, { ...a, id: 'altra' }, b], b); assert.deepEqual(statiDiversi([a, a, b], b), [a, b]); assert.equal(l.length, 3); assert.ok(l[0]!.elementi.every((e) => e.tipo === 'foto')); assert.equal(l.at(-1)!.elementi.length, b.elementi.length); assert.equal(new Set(l.map((p) => p.id)).size, l.length);
    assert.ok(l.every((p) => p.poi === undefined && p.camera === undefined));
  });
  it(`con cento passi se ne vedono ${PASSI_NASCITA}, e il primo e l’ultimo ci sono`, () => { const passi = Array.from({ length: 100 }, (_, i) => passo(i + 1)), l = comeNata(passi, passi.at(-1)!); assert.equal(l.length, PASSI_NASCITA + 1); assert.equal(l[1]!.elementi.length, passi[0]!.elementi.length); assert.equal(l.at(-1)!.elementi.length, passi.at(-1)!.elementi.length); assert.ok(l.reduce((s, p) => s + p.durata, 0) < 30, 'dura meno di mezzo minuto'); });
});

describe('il mio stile e le atmosfere riconosciute', () => {
  it('il contorno di un soggetto diventa quello dei prossimi', () => { const s = gatto(scena()), rosso = { ...s, contorno: { ...s.contorno, colore: '#ff2030', spessore: 9, visibile: false } }, nuovo = creaSoggetto(temaDa(t, rosso), 'foto-1'); assert.equal(cheStile(rosso), 'Contorno'); assert.equal(nuovo.contorno.colore, '#ff2030'); assert.equal(nuovo.contorno.spessore, 9); assert.equal(nuovo.contorno.visibile, true); assert.equal(cheStile(creaOverlay('pioggia')), null); });
  for (const p of PRESET.filter((x) => Object.values(x.valori).filter((v) => typeof v === 'number' && v).length > 2)) it(`«${p.id}» si riconosce dai suoi numeri, anche a metà`, () => { assert.equal(presetDi(conPreset(regolazioniBase(), p.valori))?.id, p.id); const meta = presetDi(conPreset(regolazioniBase(), p.valori, 50)); assert.equal(meta?.id, p.id); assert.ok(Math.abs(meta.forza - 50) <= 6, `forza ${meta.forza}`); });
  it('una foto non toccata non è nessuna atmosfera', () => assert.equal(presetDi(regolazioniBase()), null));
});

describe('registra i passi', () => {
  const pr = (p: Pagina): Progetto => creaProgetto('scena', { pagine: [p] }), p0 = { ...scena(), id: 'pagina-1' }, da = { progetto: pr(p0), indice: 0 };
  it('ciò che si vede alla fine diventa passi che l’assistente sa rifare', () => {
    const s = gatto(p0, { nome: 'Gatto', contorno: { ...gatto(p0).contorno, colore: '#ff2030' } }), p1: Pagina = { ...cambia(p0, [foto(p0).id], (e) => ({ ...e, regolazioni: conPreset((e as ElFoto).regolazioni, preset('autunno')) }) as ElFoto), modo: 'diario' };
    const fine: Pagina = { ...p1, elementi: [...p1.elementi, s, creaOverlay('pioggia', { x: p1.w / 2, y: p1.h / 2 }), creaCapitolo(t, 'minimo', { titolo: 'Domenica' }), creaDialogo(t, { battute: [{ id: 'b1', chi: 'Marta', testo: 'Eccoti' }] } as Parameters<typeof creaDialogo>[1])] };
    const l = differenze({ progetto: da.progetto, pagina: p0 }, { progetto: pr(fine), pagina: fine }), nomi = l.map((x) => x.strumento); for (const k of ['modo', 'soggetto', 'contorno', 'atmosfera', 'effetto', 'titolo', 'dialogo']) assert.ok(nomi.includes(k), `manca ${k}: ${nomi.join(', ')}`);
    assert.deepEqual(controlla(l), l, 'sono tutti passi permessi'); assert.equal(l.find((x) => x.strumento === 'soggetto')!.valori.cosa, 'gatto'); assert.equal(l.find((x) => x.strumento === 'atmosfera')!.valori.quale, 'autunno');
  });
  it('provare e tornare indietro non lascia niente', () => { const prova = { ...p0, elementi: [...p0.elementi, creaOverlay('neve', { x: p0.w / 2, y: p0.h / 2 })] }; assert.deepEqual(registra(da, [{ nome: 'Neve', stato: { progetto: pr(prova), indice: 0 } }, { nome: 'Togli', stato: { progetto: pr(p0), indice: 0 } }]).passi, []); });
  it('spostare a mano si dice, perché non si può rifare', () => { const mosso = cambia(p0, [foto(p0).id], (e) => ({ ...e, x: e.x + 50 })), r = registra(da, [{ nome: 'Sposta', stato: { progetto: pr(mosso), indice: 0 } }]); assert.deepEqual(r, { passi: [], aMano: ['Sposta'] }); });
});

describe('dalla foto', () => {
  const quadri = (l: [number, number, number][]): { w: number; h: number; dati: Uint8ClampedArray } => { const w = 40 * l.length, h = 40, dati = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) dati.set([...l[Math.floor(x / 40)]!, 255], (y * w + x) * 4); return { w, h, dati }; };
  it('i colori che contano, diversi tra loro', () => { const c = colori(quadri([[200, 30, 40], [205, 34, 44], [30, 60, 200], [240, 200, 60]]), 5); assert.equal(c.length, 3); assert.ok(c.every((x) => /^#[0-9a-f]{6}$/.test(x))); });
  it('gli adesivi vicini a ciò che si vede: esistono tutti, senza doppioni, e ogni cosa ha il suo', () => { const l = adesiviPer(['gatto', 'spiaggia', 'cosa-inventata'], 8); assert.equal(l.length, new Set(l).size); assert.ok(l.length > 3 && l.length <= 8); assert.ok(l.every((k) => disegno(k))); assert.ok(l.slice(0, 3).some((k) => ['gatto', 'zampa'].includes(k))); assert.ok(l.slice(0, 3).includes('onda')); assert.deepEqual(adesiviPer([]), []); });
  it('una pagina senza foto non rompe niente', () => { const vuota = creaPagina(); assert.equal(centroSoggetti(vuota), null); assert.equal(ovunque([vuota, scena()], vuota, undefined, 'luce', id).length, 2); assert.equal(conStileDi(vuota, A, 'X', id).nome, 'X'); });
});
