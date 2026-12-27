import './finto.ts';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { elementoValido, paginaValida, progettoValido, righeValide, voceValida } from '../../src/dati/convalida.ts';
import { citate, rinnova } from '../../src/dati/progetti.ts';
import { sullaPagina, sullaSagoma } from '../../src/disegno/misure.ts';
import { disponi, scalaOriginale } from '../../src/esporta/rendi.ts';
import { istante, programma, scenaA } from '../../src/esporta/sequenza.ts';
import { perStampa } from '../../src/esporta/stampa.ts';
import { AZIONI, SUGGERITE } from '../../src/modelli/azioni.ts';
import { cercaComponenti, COMPONENTI, componente } from '../../src/modelli/componenti.ts';
import { DISEGNI, disegno } from '../../src/modelli/disegni.ts';
import { cambiaModo } from '../../src/modelli/modi.ts';
import { MODELLI, modello } from '../../src/modelli/modelli.ts';
import { aggiungi, allinea, azioniDi, cambia, componiInterazione, conSeguito, copiaStile, distribuisci, inModello, incollaStile, nomeDi, partiPer, raggruppa, riordina, riordinaTesti, risistema, sovrapposti, spostaLivello, togli, traduci, trova } from '../../src/modelli/operazioni.ts';
import { cambiaFormato, capovolgiFoto, FORMATI, fotoLibera, giraRitaglio, modificaRitaglio, paginaDaFoto, riempiPosti, ritaglioPer, specchiaFoto, type FotoScelta } from '../../src/modelli/pagine.ts';
import { conPreset, PRESET } from '../../src/modelli/preset.ts';
import { PROFILI } from '../../src/modelli/profili.ts';
import { SFIDE } from '../../src/modelli/sfide.ts';
import { TEMI } from '../../src/modelli/temi.ts';
import { FONT } from '../../src/nucleo/font.ts';
import { comune } from '../../src/nucleo/geometria.ts';
import { Storia } from '../../src/nucleo/storia.ts';
import type { ElFoto, Elemento, Pagina, Rett } from '../../src/nucleo/tipi.ts';
import { creaAzioni, creaDialogo, creaDisegno, creaEtichetta, creaFoto, creaNota, creaPagina, creaPrompt, creaProgetto, creaSoggetto, creaTesto, regolazioniBase, temaDi } from '../../src/nucleo/valori.ts';
import { existsSync, readFileSync } from 'node:fs';

const t = temaDi('gesso'), foto = (n: number, w = 1600, h = 1067): FotoScelta[] => Array.from({ length: n }, (_, i) => ({ id: `foto-prova${i}abc`, w, h })), misura = sullaPagina, dentro = (r: Rett) => (q: { x: number; y: number }): boolean => q.x > r.x && q.x < r.x + r.w && q.y > r.y && q.y < r.y + r.h;
const opz = (p: Pagina): { tema: typeof t; lingua: 'it'; misura: typeof misura; dentroDi: (s: Elemento) => (q: { x: number; y: number }) => boolean } => ({ tema: t, lingua: 'it', misura, dentroDi: (s) => dentro(sullaPagina(s, p)) });
/** Pagina con una foto e soggetti rettangolari. */
function conSoggetti(rs: Rett[], w = 1600, h = 1067): { p: Pagina; ids: string[] } { let p = paginaDaFoto({ id: 'foto-provaabcdef', w, h }); const f = p.elementi.find((e): e is ElFoto => e.tipo === 'foto')!, s = rs.map((riquadro, i) => creaSoggetto(t, f.id, { nome: `Soggetto ${i + 1}`, maschera: 'maschera-xabcdef', riquadro })); p = aggiungi(p, s); return { p, ids: s.map((x) => x.id) }; }
/** Ogni numero dentro l'oggetto deve essere un numero vero. */
function finiti(v: unknown, dove = ''): void { if (typeof v === 'number') assert.ok(Number.isFinite(v), `numero non valido in ${dove}`); else if (Array.isArray(v)) v.forEach((x, i) => finiti(x, `${dove}[${i}]`)); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) finiti(x, `${dove}.${k}`); }

describe('storia: annulla e ripeti', () => {
  it('raggruppa i ritocchi ravvicinati, separa quelli lontani, taglia il futuro', () => {
    const s = new Storia(0); s.aggiungi(1, 'a', 'g', 1000); s.aggiungi(2, 'a', 'g', 1300); s.aggiungi(3, 'a', 'g', 5000); assert.equal(s.elenco.length, 3); s.annulla(); assert.equal(s.stato, 2); s.annulla(); assert.equal(s.stato, 0); s.ripeti(); s.aggiungi(9, 'b'); assert.equal(s.puoRipetere, false); assert.equal(s.stato, 9);
  });
  it('un gesto resta un solo passo anche se dura a lungo', () => { const s = new Storia(0); s.aggiungi(1, 'sposta', '!x', 0); s.aggiungi(2, 'sposta', '!x', 60_000); assert.equal(s.elenco.length, 2); });
  it('non cresce oltre il massimo', () => { const s = new Storia(0, 20); for (let i = 1; i < 100; i++) s.aggiungi(i, 'x'); assert.equal(s.elenco.length, 20); assert.equal(s.stato, 99); });
});

describe('elementi e livelli', () => {
  const base = (): Pagina => { const { p, ids } = conSoggetti([{ x: 0.3, y: 0.2, w: 0.3, h: 0.6 }]); return componiInterazione(p, ids[0]!, { nome: 'Marta', azioni: creaAzioni(['guarda', 'parla'], 'it', true) }, { ...opz(p), dentro: dentro(sullaPagina(trova(p, ids[0]!)!, p)) }); };
  it('l’interazione crea contorno, nome e azioni collegati, e aggiornarla non li raddoppia', () => {
    const p = base(), s = p.elementi.find((e) => e.tipo === 'soggetto')!; if (s.tipo !== 'soggetto') throw new Error();
    assert.equal(nomeDi(p, s)!.testo, 'Marta'); assert.equal(azioniDi(p, s)!.azioni.length, 2); const q = componiInterazione(p, s.id, { nome: 'Luca' }, { ...opz(p), dentro: () => false }); assert.equal(q.elementi.length, p.elementi.length); assert.equal(nomeDi(q, s)!.testo, 'Luca');
    assert.equal(azioniDi(componiInterazione(p, s.id, { azioni: [] }, { ...opz(p), dentro: () => false }), s), undefined); assert.equal(inModello(p, s).azioni.length, 2);
  });
  it('nome e azioni stanno dentro la pagina e non si coprono', () => {
    for (const r of [{ x: 0.3, y: 0.2, w: 0.3, h: 0.6 }, { x: 0, y: 0, w: 0.35, h: 1 }, { x: 0.6, y: 0, w: 0.4, h: 0.5 }, { x: 0.05, y: 0.05, w: 0.9, h: 0.9 }, { x: 0.45, y: 0.45, w: 0.06, h: 0.08 }]) for (const [w, h] of [[1600, 1067], [1067, 1600], [1200, 1200]] as const) {
      const { p, ids } = conSoggetti([r], w, h), q = componiInterazione(p, ids[0]!, { nome: 'La vecchia lampada', azioni: creaAzioni(['guarda', 'usa', 'scatta'], 'it', true) }, { ...opz(p), dentro: dentro(sullaPagina(trova(p, ids[0]!)!, p)) });
      const e = q.elementi.filter((x) => x.tipo === 'etichetta' || x.tipo === 'prompt').map((x) => misura(x.tipo === 'etichetta' ? { ...x, frecciaVisibile: false } : x, q)); for (const m of e) assert.ok(m.x > -2 && m.y > -2 && m.x + m.w < q.w + 2 && m.y + m.h < q.h + 2, `fuori pagina ${JSON.stringify(m)} in ${q.w}×${q.h}`);
      assert.ok(comune(e[0]!, e[1]!) < 0.05 * Math.min(e[0]!.w * e[0]!.h, e[1]!.w * e[1]!.h), 'nome e azioni si coprono');
    }
  });
  it('quattro soggetti vicini: dopo il riordino i testi restano leggibili', () => {
    const { p, ids } = conSoggetti([0.05, 0.28, 0.52, 0.75].map((x) => ({ x, y: 0.25, w: 0.2, h: 0.6 }))); let q = p; for (const [i, id] of ids.entries()) q = componiInterazione(q, id, { nome: ['Anna', 'Bruno', 'Carla', 'Dario'][i]!, azioni: creaAzioni(['parla', 'guarda'], 'it', true) }, { ...opz(q), dentro: dentro(sullaPagina(trova(q, id)!, q)) }); q = risistema(q, opz(q));
    assert.deepEqual(sovrapposti(q, misura).map((id) => trova(q, id)!.nome), []);
  });
  it('togliere un soggetto toglie nome e azioni; spostare la foto li porta con sé', () => { const p = base(), s = p.elementi.find((e) => e.tipo === 'soggetto')!, f = p.elementi.find((e) => e.tipo === 'foto')!; assert.equal(togli(p, [s.id]).elementi.length, 1); assert.equal(togli(p, [f.id]).elementi.length, 0); assert.deepEqual(conSeguito(p, [f.id]).map((id) => trova(p, id)!.tipo).sort(), ['etichetta', 'foto', 'prompt']); });
  it('ordine dei livelli', () => {
    const p = aggiungi(creaPagina(), ['a', 'b', 'c'].map((n) => creaTesto(t, { nome: n }))), n = (q: Pagina): string => q.elementi.map((e) => e.nome).join(''), [a, , c] = p.elementi.map((e) => e.id);
    assert.equal(n(riordina(p, [a!], 'cima')), 'bca'); assert.equal(n(riordina(p, [a!], 'avanti')), 'bac'); assert.equal(n(riordina(p, [c!], 'fondo')), 'cab'); assert.equal(n(riordina(p, [c!], 'indietro')), 'acb'); assert.equal(n(spostaLivello(p, a!, c!)), 'bca', 'subito sopra c'); assert.equal(n(spostaLivello(p, c!, null)), 'cab', 'in fondo a tutto');
  });
  it('allinea e distribuisce', () => {
    const p = aggiungi(creaPagina(), [100, 340, 900].map((x) => creaNota(t, { x, y: x / 3, w: 100, h: 50 }))), ids = p.elementi.map((e) => e.id), a = allinea(p, ids, 'sopra', misura).elementi.map((e) => misura(e, p).y); assert.ok(Math.max(...a) - Math.min(...a) < 0.5);
    const d = distribuisci(p, ids, 'x', misura).elementi.map((e) => e.x); assert.ok(Math.abs(d[1]! - d[0]! - (d[2]! - d[1]!)) < 0.5);
    const uno = allinea(p, [ids[0]!], 'centro', misura).elementi[0]!; assert.ok(Math.abs(uno.x - p.w / 2) < 0.5, 'da solo si allinea alla pagina');
  });
  it('raggruppa: il gruppo si muove insieme', () => { const p = aggiungi(creaPagina(), [creaTesto(t), creaTesto(t), creaTesto(t)]), ids = p.elementi.map((e) => e.id), g = raggruppa(p, ids.slice(0, 2)); assert.equal(conSeguito(g, [ids[0]!]).length, 2); assert.equal(conSeguito(g, [ids[2]!]).length, 1); });
  it('riordina i dialoghi che si coprono', () => { const p = aggiungi(creaPagina(), [creaDialogo(t, { x: 700, y: 500 }), creaDialogo(t, { x: 710, y: 520 })]); assert.equal(sovrapposti(p, misura).length, 2); assert.equal(sovrapposti(riordinaTesti(p, misura), misura).length, 0); });
  it('copia e incolla solo le parti di stile scelte', () => {
    const a = creaSoggetto(t, 'f', { contorno: { ...t.contorno, colore: '#ff0000', spessore: 11 } }), b = creaSoggetto(t, 'f'), st = copiaStile(a); assert.ok(partiPer(b, st).includes('contorno')); const c = incollaStile(b, st, ['contorno']); assert.ok(c.tipo === 'soggetto' && c.contorno.colore === '#ff0000' && c.contorno.spessore === 11 && c.nome === b.nome && c.id === b.id);
    const e = creaEtichetta(t, { rot: 30 }), n = creaTesto(t), x = incollaStile(n, copiaStile(e), ['testo']); assert.ok(x.tipo === 'testo' && x.rot === 0 && x.testo === n.testo); assert.deepEqual(incollaStile(n, st, ['contorno']), n, 'uno stile che non c’entra non cambia niente');
  });
  it('le azioni si traducono in cinque lingue', () => { const p = creaPrompt(t, { chiavi: ['guarda', 'parla'] }); assert.equal(traduci(p, 'en').azioni[0]!.testo, 'Look'); assert.equal(traduci(traduci(p, 'fr'), 'it').azioni[0]!.testo, 'Guarda'); for (const a of AZIONI) for (const l of ['it', 'en', 'es', 'fr', 'de'] as const) assert.ok(a.testi[l], `${a.chiave} in ${l}`); for (const l of Object.values(SUGGERITE)) for (const k of l) assert.ok(AZIONI.some((a) => a.chiave === k), k); });
});

describe('foto e formati', () => {
  it('il ritaglio non deforma mai', () => { for (const [w, h, iw, ih] of [[4000, 3000, 800, 600], [3000, 4000, 1600, 900], [100, 1000, 500, 500], [6000, 1000, 900, 1600]] as const) { const r = ritaglioPer(w, h, iw, ih); assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= 1.000001 && r.y + r.h <= 1.000001); assert.ok(Math.abs((r.w * w) / (r.h * h) - iw / ih) < 1e-6); } });
  it('girare quattro volte e specchiare due volte torna all’inizio', () => { const r = { x: 0.1, y: 0.2, w: 0.5, h: 0.3 }; let q = r; for (let i = 0; i < 4; i++) q = giraRitaglio(q); for (const k of ['x', 'y', 'w', 'h'] as const) assert.ok(Math.abs(q[k] - r[k]) < 1e-9); const f = creaFoto({ ritaglio: r, giri: 1 }), v = { ritaglio: f.ritaglio, giri: f.giri, specchio: f.specchio }, d = specchiaFoto(specchiaFoto(v)); assert.equal(d.giri, v.giri); assert.equal(d.specchio, v.specchio); assert.ok(Math.abs(d.ritaglio.x - 0.1) < 1e-9); const c = capovolgiFoto(capovolgiFoto(v)); assert.equal(c.giri, 1); assert.equal(c.specchio, false); });
  it('la pagina prende le proporzioni della foto', () => { const p = paginaDaFoto({ id: 'foto-aaaaaaa', w: 4000, h: 3000 }); assert.ok(Math.abs(p.w / p.h - 4 / 3) < 0.002); assert.equal(Math.min(p.w, p.h), 1080); });
  it('cambiare formato e tornare indietro non perde elementi', () => { const { p } = conSoggetti([{ x: 0.3, y: 0.2, w: 0.3, h: 0.6 }]); for (const f of FORMATI) for (const m of ['riempi', 'contieni'] as const) { const q = cambiaFormato(p, f.rapporto, m); finiti(q); assert.equal(q.elementi.length, p.elementi.length); assert.ok(Math.abs(q.w / q.h - f.rapporto) < 0.01, f.nome); } });
  it('ritagliare sposta i testi insieme alla foto', () => { const { p } = conSoggetti([{ x: 0.5, y: 0.5, w: 0.2, h: 0.2 }]), f = p.elementi.find((e): e is ElFoto => e.tipo === 'foto')!, q = modificaRitaglio(p, f, { ritaglio: { x: 0.25, y: 0.25, w: 0.5, h: 0.5 } }); finiti(q); assert.ok(q.w > 0); });
  it('le foto in più si appoggiano libere, quelle giuste riempiono i posti', () => { const m = modello('istantanea')!, p = m.crea(t, [])[0]!, posti = p.elementi.filter((e) => e.tipo === 'foto' && !e.risorsa).length, r = riempiPosti(p, foto(posti + 2)); assert.equal(r.restano.length, 2); finiti(fotoLibera(r.pagina, r.restano[0]!)); });
  it('atmosfere: a metà forza metà effetto, il fuoco non si tocca', () => { const b = regolazioniBase({ sfocatura: 40, fuocoX: 0.2 }), v = { contrasto: 30, fuocoX: 0.9 }; assert.equal(conPreset(b, v, 50).contrasto, 15); assert.equal(conPreset(b, {}, 100).sfocatura, 40); for (const p of PRESET) finiti(conPreset(b, p.valori)); });
});

describe('catalogo di pezzi e modelli', () => {
  it('chiavi uniche, disegni e font esistenti', () => {
    for (const l of [COMPONENTI, MODELLI, DISEGNI, FONT]) assert.equal(new Set(l.map((x) => x.chiave)).size, l.length); assert.equal(new Set(SFIDE.map((s) => s.id)).size, SFIDE.length);
    for (const f of FONT) assert.ok(existsSync(new URL(`../../public/font/${f.file}`, import.meta.url)), f.file); for (const x of TEMI) for (const k of [x.fontGioco, x.fontDiario, x.fontTitoli]) assert.ok(FONT.some((f) => f.chiave === k), `${x.id}: ${k}`);
    for (const s of SFIDE) { assert.ok(disegno(s.icona), s.icona); if (s.modello) assert.ok(modello(s.modello), s.modello); else assert.ok(s.vai); }
  });
  it(`tutti i ${COMPONENTI.length} pezzi si creano in ogni tema con numeri veri`, () => { for (const x of COMPONENTI) for (const te of TEMI) { const e = x.crea(te, 'it'); if (!x.cornice) assert.ok(e.length, x.chiave); finiti(e, x.chiave); for (const q of e) { finiti(misura(q, creaPagina()), x.chiave); assert.deepEqual(elementoValido(JSON.parse(JSON.stringify(q))), JSON.parse(JSON.stringify(q)), `${x.chiave} non supera il controllo dei dati`); } } });
  it('la ricerca trova senza accenti e con parole parziali', () => { assert.ok(cercaComponenti('cuor').some((x) => x.chiave === 'adesivo:cuore')); assert.ok(cercaComponenti('').length === COMPONENTI.length); assert.equal(cercaComponenti('zzzz').length, 0); assert.equal(componente('non-esiste'), undefined); });
  it(`tutti i ${MODELLI.length} modelli funzionano senza foto, con una e con tante`, () => {
    for (const m of MODELLI) for (const n of [0, 1, 3, 9]) { const pagine = m.crea(t, foto(n)); assert.ok(pagine.length, m.chiave); for (const p of pagine) { finiti(p, m.chiave); assert.equal(new Set(p.elementi.map((e) => e.id)).size, p.elementi.length); assert.deepEqual(paginaValida(JSON.parse(JSON.stringify(p))), JSON.parse(JSON.stringify(p)), m.chiave); } }
  });
  it('cambiare modalità cambia composizione e si può tornare indietro', () => {
    const { p, ids } = conSoggetti([{ x: 0.3, y: 0.2, w: 0.3, h: 0.6 }]), q = componiInterazione(p, ids[0]!, { nome: 'Marta', azioni: creaAzioni(['guarda'], 'it', true) }, { ...opz(p), dentro: () => false }), d = cambiaModo(q, 'diario', t), g = cambiaModo(d, 'gioco', t), f = (x: Pagina): ElFoto => x.elementi.find((e): e is ElFoto => e.tipo === 'foto' && e.principale)!;
    assert.notEqual(f(d).cornice.tipo, 'nessuna'); assert.ok(f(d).w * f(d).scala < d.w * 0.9); assert.equal(d.sfondo.tipo === 'carta' || d.sfondo.tipo === 'quaderno', true); assert.equal(f(g).cornice.tipo, 'nessuna'); assert.ok(Math.abs(f(g).w * f(g).scala - g.w) < 2); for (const x of [d, g, cambiaModo(q, 'ibrido', t)]) { finiti(x); assert.ok(x.elementi.some((e) => e.tipo === 'soggetto')); }
  });
});

describe('esportazione: misure e sequenze', () => {
  it('risoluzione originale: un pixel della foto è un pixel del file', () => { const p = paginaDaFoto({ id: 'foto-aaaaaaa', w: 4000, h: 3000 }), d = disponi(p, { w: 0, h: 0, adatta: 'originale' }, scalaOriginale(p)); assert.ok(Math.abs(d.w - 4000) <= 4 && Math.abs(d.h - 3000) <= 4, `${d.w}×${d.h}`); });
  it('ogni profilo dà le misure promesse, senza deformare', () => { const p = creaPagina(); for (const f of PROFILI) { const d = disponi(p, f, 2), m = perStampa(f, p) /* un foglio si gira come la pagina */; if (f.w && f.h) { assert.equal(d.w, m.w); assert.equal(d.h, m.h); assert.equal(d.w * d.h, f.w * f.h); } if (f.adatta === 'contieni') assert.ok(p.w * d.k <= d.w + 1 && p.h * d.k <= d.h + 1); } const x = disponi({ w: 1600, h: 900 }, { w: 800, h: 0, adatta: 'contieni' }, 1); assert.deepEqual([x.w, x.h], [800, 450]); });
  it('le scene vanno in fila e le battute avanzano', () => { const d = creaDialogo(t, { attiva: 0, battute: [1, 2, 3].map((n) => ({ id: String(n), chi: 'A', testo: String(n), colore: '', ritratto: null, lato: 'sinistra' as const })) }), p = programma([creaPagina({ durata: 2, elementi: [d] }), creaPagina({ durata: 3 })]); assert.equal(p.durata, 9); assert.equal(scenaA(p.scene, 5.9), 0); assert.equal(scenaA(p.scene, 6.1), 1); const e = istante(p.scene[0]!, 4.5).elementi[0]!; assert.ok(e.tipo === 'dialogo' && e.attiva === 2); });
});

describe('dati che arrivano da fuori', () => {
  it('un progetto integro passa identico, disegni a mano compresi', () => { const p = creaProgetto('storia', { pagine: MODELLI.slice(0, 6).flatMap((m) => m.crea(t, foto(2))) }); p.pagine[0] = aggiungi(p.pagine[0]!, [creaDisegno({ tratti: [{ strumento: 'matita', colore: '#a5a8ff', spessore: 7, opacita: 0.8, punti: [0, 0, 0.5, 10, 12.5, 0.7, -3, 8, 1] }] })]); assert.deepEqual(progettoValido(JSON.parse(JSON.stringify(p))), JSON.parse(JSON.stringify(p))); });
  it('campi mancanti, tipi sbagliati ed elementi sconosciuti non rompono niente', () => {
    const p = progettoValido({ id: 'x', schema: 1, titolo: 42, tipo: 'boh', pagine: [{ w: 'largo', h: null, elementi: [null, 7, { tipo: 'virus' }, { tipo: 'testo', testo: 12, x: Infinity, scala: -3 }, { tipo: 'disegno', maschera: 5, tratti: [null, { punti: 'no' }, { punti: [1, 2, null] }, { punti: [1, 2, 0.5, 3, 4, 0.5], colore: '#fff', spessore: 3 }] }, { tipo: 'dialogo', battute: 'ciao' }] }, 'pagina?'] })!;
    assert.equal(p.titolo, 'Senza titolo'); assert.equal(p.tipo, 'scena'); assert.equal(p.pagine.length, 1); assert.equal(p.pagine[0]!.elementi.length, 3); finiti(p); const [x, d] = p.pagine[0]!.elementi; assert.ok(x!.tipo === 'testo' && x!.scala === 1 && typeof x!.testo === 'string'); assert.ok(d!.tipo === 'disegno' && d!.tratti.length === 1 && d!.tratti[0]!.punti.length === 6 && d!.tratti[0]!.strumento === 'penna');
    assert.equal(progettoValido(null), null); assert.equal(progettoValido({ titolo: 'senza id' }), null);
  });
  it('un progetto del futuro viene rifiutato con una spiegazione', () => assert.throws(() => progettoValido({ id: 'x', schema: 99 }), /versione più recente/));
  it('le chiavi pericolose non passano', () => { const x = elementoValido(JSON.parse('{"tipo":"testo","__proto__":{"cattivo":1},"constructor":{"prototype":{}}}')) as unknown as Record<string, unknown>; assert.equal(x.cattivo, undefined); assert.equal(({} as Record<string, unknown>).cattivo, undefined); });
  it('libreria: voci buone dentro, voci rotte fuori', () => { assert.ok(voceValida({ id: 'a', tipo: 'tema', nome: 'Mio', dati: { ...t, id: 'a', nome: 'Mio' } })); assert.equal(voceValida({ id: 'a', tipo: 'adesivo', nome: 'x', dati: { risorsa: 5 } }), null); assert.equal(voceValida({ id: 'a', tipo: 'modello', dati: { pagine: [] } }), null); assert.equal(voceValida({ id: 'a', tipo: 'sconosciuto', dati: {} }), null); });
  it('un backup misto conta le righe scartate', () => { const r = righeValide({ progetti: [creaProgetto('scena'), 'x', {}], diario: [{ id: 'd1', titolo: 'Ciao', fogli: [{ id: 'f', testo: 'oggi', foto: [] }] }, null], libreria: [{ id: 'v', tipo: 'boh', dati: {} }], giochi: 'no' }); assert.equal(r.righe.progetti!.length, 1); assert.equal(r.righe.diario![0]!.titolo, 'Ciao'); assert.equal(r.scartate, 4); });
  it('le copie hanno identificativi nuovi ma collegamenti intatti', () => { const { p, ids } = conSoggetti([{ x: 0.3, y: 0.2, w: 0.3, h: 0.6 }]), q = componiInterazione(p, ids[0]!, { nome: 'Marta', azioni: creaAzioni(['guarda'], 'it', true) }, { ...opz(p), dentro: () => false }), [n] = rinnova([q]), s = n!.elementi.find((e) => e.tipo === 'soggetto')!; assert.ok(!q.elementi.some((e) => n!.elementi.some((x) => x.id === e.id))); assert.ok(s.tipo === 'soggetto' && nomeDi(n!, s)?.testo === 'Marta' && trova(n!, s.foto)?.tipo === 'foto'); });
  it('le risorse citate si trovano ovunque siano', () => { const s = new Set<string>(); citate({ a: ['foto-abcdef123', { b: 'maschera-abcdef' }], c: 'testo qualunque foto-abc' }, s); assert.deepEqual([...s].sort(), ['foto-abcdef123', 'maschera-abcdef']); });
  it('la sagoma risponde solo dove c’è', () => { const { p, ids } = conSoggetti([{ x: 0, y: 0, w: 0.5, h: 1 }]), s = trova(p, ids[0]!)!, m = { w: 2, h: 1, dati: new Uint8Array([255, 0]) }; if (s.tipo !== 'soggetto') throw new Error(); const d = sullaSagoma(p, s, m); assert.ok(d({ x: p.w * 0.2, y: p.h / 2 })); assert.ok(!d({ x: p.w * 0.8, y: p.h / 2 })); void cambia; });
  it('il manifesto delle foto d’esempio non cita file mancanti', () => { const s = readFileSync(new URL('../../src/ui/ScegliModello.tsx', import.meta.url), 'utf8'); for (const [, n] of s.matchAll(/demo:([a-z-]+)'/g)) assert.ok(existsSync(new URL(`../../public/demo/${n}.jpg`, import.meta.url)), n); });
});
