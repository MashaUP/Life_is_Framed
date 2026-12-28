// Le scelte con una spunta o una x, l'icona accanto al tasto, i gruppi che cambiano modalità e i giri intorno a una cosa.
import './finto.ts';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { elementoValido, paginaValida } from '../../src/dati/convalida.ts';
import { matriceDi } from '../../src/disegno/contorno.ts';
import { lineaPuntata, misuraScelta, righeCaselle } from '../../src/disegno/elementi.ts';
import { casellaSotto, esitoSotto, sullaPagina } from '../../src/disegno/misure.ts';
import { COMPONENTI, componente } from '../../src/modelli/componenti.ts';
import { COME_NEL_GIOCO, disegno, eGiro } from '../../src/modelli/disegni.ts';
import { cambiaModo, postoFoto } from '../../src/modelli/modi.ts';
import { MODELLI } from '../../src/modelli/modelli.ts';
import { azioniDi, componiInterazione, conContorno, conFreccia, frecciaDi, muovi, nomeDi, spazioDi } from '../../src/modelli/operazioni.ts';
import { conCornice } from '../../src/modelli/cornici.ts';
import { comune, riquadroDi } from '../../src/nucleo/geometria.ts';
import { applica, inversa, per, ruota, scala, sposta, type Matrice } from '../../src/nucleo/matrice.ts';
import { giriIntorno, LARGHI_GIRI } from '../../src/nucleo/tratto.ts';
import type { ElAdesivo, ElFoto, Elemento, ElNota, ElPrompt, ElScelta, ElSoggetto, Pagina, Punto, Rett, StileFreccia } from '../../src/nucleo/tipi.ts';
import { corniceBase, creaAdesivo, creaAzioni, creaFoto, creaNota, creaPagina, creaScelta, creaScelteFatte, creaSoggetto, creaTesto, stileGioco, temaDi } from '../../src/nucleo/valori.ts';

const t = temaDi('gesso'), quadro = (s: { x: number; y: number; lato: number }): Rett => ({ x: s.x - s.lato / 2, y: s.y - s.lato / 2, w: s.lato, h: s.lato });
const FOTO = [{ id: 'foto-abcdefgh', w: 1600, h: 900 }], fine = (f = FOTO): Pagina => MODELLI.find((m) => m.chiave === 'capitolo-fine')!.crea(t, f)[0]!, delle = (p: Pagina): ElScelta => p.elementi.find((e): e is ElScelta => e.tipo === 'scelta')!;

describe('scelte: tasto, icona, spunta e x', () => {
  for (const disposizione of ['affiancate', 'lista', 'croce'] as const) it(`${disposizione}: tasto e icona si vedono tutti e due, senza toccarsi e senza coprire il testo`, () => {
    const m = misuraScelta(creaScelta(t, { disposizione, opzioni: ['A', 'B', 'X'].map((valore, i) => ({ id: String(i), testo: 'Una scelta un po’ lunga da leggere', nota: 'Qualcuno se ne ricorderà', glifo: { genere: 'lettera', valore }, icona: 'cuore', ...(i === 1 ? { esito: 'no' as const } : {}) })) }));
    for (const v of m.voci) {
      assert.deepEqual(v.segni.map((s) => s.che), v.i === 1 ? ['esito', 'tasto', 'icona'] : ['tasto', 'icona']);
      for (const [i, a] of v.segni.entries()) { const q = quadro(a), testo = { x: v.tx, y: v.ty, w: v.t.w, h: v.t.h + (v.n?.h ?? 0) }; assert.ok(q.x >= v.r.x - 0.5 && q.x + q.w <= v.r.x + v.r.w + 0.5, `${a.che} esce dal riquadro`); assert.equal(comune(q, testo), 0, `${a.che} copre il testo`); for (const b of v.segni.slice(i + 1)) assert.equal(comune(q, quadro(b)), 0, `${a.che} e ${b.che} si toccano`); }
    }
    for (const [i, a] of m.voci.entries()) for (const b of m.voci.slice(i + 1)) assert.ok(comune(a.r, b.r) < 1, 'due opzioni si coprono');
  });
  it('le scelte fatte: segni in colonna, testi che partono dalla stessa riga, anche per chi non ha un segno', () => {
    const e = creaScelteFatte(t), m = misuraScelta({ ...e, opzioni: [...e.opzioni, { id: 'x', testo: 'Ancora da decidere', nota: '', glifo: null, icona: null }] });
    assert.deepEqual(e.opzioni.map((o) => o.esito), ['si', 'no', 'si']); assert.equal(new Set(m.voci.map((v) => Math.round(v.tx))).size, 1); assert.equal(new Set(m.voci.flatMap((v) => v.segni.map((s) => Math.round(s.x)))).size, 1); for (const v of m.voci) for (const s of v.segni) assert.ok(s.x + s.lato / 2 < v.tx, 'il segno sta prima del testo');
  });
  it('si tocca proprio la spunta, anche con il pezzo girato e ingrandito', () => {
    const e: ElScelta = { ...creaScelteFatte(t), x: 700, y: 420, rot: 14, scala: 1.4 }, m = matriceDi(e); for (const v of misuraScelta(e).voci) { assert.equal(esitoSotto(e, applica(m, v.segni[0]!)), v.i); assert.equal(esitoSotto(e, applica(m, { x: v.tx + v.t.w / 2, y: v.ty + v.t.h / 2 })), -1, 'sul testo no'); }
    assert.equal(esitoSotto(creaScelta(t), { x: 0, y: 0 }), -1);
  });
  it('anche le caselle di un biglietto si toccano una per una', () => {
    const e = componente('carta:elenco')!.crea(t, 'it')[0] as ElNota, q: ElNota = { ...e, x: 500, y: 300, rot: -6 }, r = righeCaselle(q), m = matriceDi(q); assert.equal(r.righe.length, 3); r.righe.forEach((x, i) => assert.equal(casellaSotto(q, applica(m, { x: r.x0 + r.l / 2, y: x.y + x.t.passo / 2 })), i));
    assert.equal(casellaSotto(q, applica(m, { x: r.x0 + r.w * 0.7, y: r.righe[1]!.y + 10 })), -1); assert.equal(casellaSotto(creaNota(t), { x: 0, y: 0 }), -1);
  });
  it('salvate e riaperte restano uguali: chi non ha un tasto non ne riceve uno', () => {
    const e = creaScelteFatte(t, { coloreSi: '#7ee0a0' }), via = (x: unknown): ElScelta => elementoValido(JSON.parse(JSON.stringify(x))) as ElScelta; assert.deepEqual(via(e), JSON.parse(JSON.stringify(e)));
    const senza = creaScelta(t); assert.deepEqual(via({ ...senza, opzioni: senza.opzioni.map((o) => ({ ...o, glifo: null })) }).opzioni.map((o) => o.glifo), [null, null], 'nella 1.4.0 ricompariva la X');
    const rotta = via({ ...e, coloreSi: 'url(x)', coloreNo: 7, opzioni: e.opzioni.map((o) => ({ ...o, esito: 'forse' })) }); assert.ok(rotta.opzioni.every((o) => !('esito' in o))); assert.ok(!('coloreSi' in rotta) && !('coloreNo' in rotta));
  });
});

/** «Fine del capitolo» com'era nella 1.4.0: ogni scelta un gruppo di tre pezzi. Chi l'ha già salvata la ritrova così. */
function vecchia(): Pagina {
  const w = 1440, h = 810, f: ElFoto = { ...creaFoto({ principale: true, bloccato: true, risorsa: 'foto-abcdefgh' }), x: w / 2, y: h / 2, w, h }, L = Math.min(w * 0.84, 1020), passo = Math.min(h * 0.175, 190), lato = Math.min(82, passo * 0.5), x0 = (w - L) / 2, testo = L - lato - 44, xt = x0 + lato + 44 + testo / 2, corpo = Math.min(46, passo * 0.29);
  return creaPagina({ w, h, elementi: [f, ...['spunta', 'croce', 'spunta'].flatMap((d, i): Elemento[] => { const gruppo = `gruppo-${i}`, y = h * 0.4 + i * passo; return [creaAdesivo(t, { disegno: d, x: x0 + lato / 2, y: y + corpo * 0.35, w: lato, h: lato, gruppo }), creaTesto(t, { testo: 'Non hai risposto a quel messaggio', x: xt, y, w: testo, allinea: 'sinistra', stile: stileGioco(t, corpo), gruppo }), creaTesto(t, { testo: 'È ancora lì, segnato come letto.', x: xt, y: y + corpo * 1.18, w: testo, allinea: 'sinistra', stile: stileGioco(t, corpo * 0.66), gruppo })]; })] });
}
const insieme = (p: Pagina, g: string): Elemento[] => p.elementi.filter((e) => e.gruppo === g), riq = (p: Pagina, e: Elemento): Rett => sullaPagina(e, p), chiaro = (c: string): boolean => parseInt(c.slice(1, 3), 16) + parseInt(c.slice(3, 5), 16) + parseInt(c.slice(5, 7), 16) > 380;

describe('cambiare modalità: i pezzi raggruppati restano al loro posto tra loro', () => {
  it('una scena della 1.4.0 in Diario: la spunta non finisce sul testo, le scelte non si coprono, le scritte restano chiare sulla foto', () => {
    const p = vecchia(), d = cambiaModo(p, 'diario', t), g = cambiaModo(d, 'gioco', t);
    for (const n of [0, 1, 2]) { const [s, a, b] = insieme(d, `gruppo-${n}`) as [Elemento, Elemento, Elemento]; assert.equal(comune(riq(d, s), riq(d, a)), 0, 'spunta sul testo'); assert.equal(comune(riq(d, s), riq(d, b)), 0); assert.ok(riq(d, b).y > riq(d, a).y); for (const e of [a, b]) assert.ok(e.tipo === 'testo' && chiaro(e.stile.colore), 'inchiostro scuro su una foto'); }
    const tre = [0, 1, 2].map((n) => riquadroDi(insieme(d, `gruppo-${n}`).flatMap((e) => { const r = riq(d, e); return [{ x: r.x, y: r.y }, { x: r.x + r.w, y: r.y + r.h }]; }))); assert.ok(tre.every((r) => r.x > 0 && r.x + r.w < d.w));
    for (const e of p.elementi) { const q = g.elementi.find((x) => x.id === e.id)!; assert.ok(Math.hypot(q.x - e.x, q.y - e.y) < 0.6 && Math.abs(q.scala - e.scala) < 0.01, `${e.nome} non è tornato al suo posto`); } assert.ok(!('rigidi' in g));
  });
  it('chi era già passato in Diario con una versione vecchia torna in Gioco com’era', () => {
    const p = vecchia(), f = p.elementi[0] as ElFoto, m = (x: Pick<ElFoto, 'x' | 'y' | 'rot' | 'scala' | 'w' | 'h'>): Matrice => per(sposta(x.x, x.y), per(ruota(x.rot), scala(x.scala * x.w, x.scala * x.h))), dopo = { ...f, ...postoFoto(p, f, 'diario') }, v = per(m(dopo), inversa(m(f)));
    const d = cambiaModo(p, 'diario', t), { rigidi: _, ...senza } = d, prima: Pagina = { ...senza, elementi: d.elementi.map((e) => { const o = p.elementi.find((x) => x.id === e.id); return !o || e.tipo === 'foto' ? e : { ...e, ...applica(v, o) }; }) }, g = cambiaModo(prima, 'gioco', t);
    for (const e of p.elementi) { const q = g.elementi.find((x) => x.id === e.id)!; assert.ok(Math.hypot(q.x - e.x, q.y - e.y) < 0.6, `${e.nome} non è tornato al suo posto`); }
  });
  for (const modo of ['gioco', 'diario', 'ibrido'] as const) for (const f of [FOTO, [{ id: 'foto-abcdefgh', w: 900, h: 1600 }], [] as typeof FOTO]) it(`«Fine del capitolo» in ${modo}, ${f.length ? `foto ${f[0]!.w}×${f[0]!.h}` : 'senza foto'}: le tre scelte stanno nella pagina e niente le copre`, () => {
    const p = fine(f), q = modo === 'gioco' ? p : cambiaModo(p, modo, t), e = delle(q), r = riq(q, e); assert.equal(e.opzioni.length, 3); assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= q.w + 1 && r.y + r.h <= q.h + 1, JSON.stringify(r));
    for (const x of q.elementi) if (x !== e && x.visibile && !['foto', 'overlay', 'mirino', 'soggetto'].includes(x.tipo)) assert.ok(comune(riq(q, x), r) < r.w * r.h * 0.02, `${x.nome} copre le scelte`);
    if (f.length || modo !== 'diario') assert.ok(chiaro(e.stile.colore), 'testo scuro sulla foto');
  });
  it('il segno in più si salva solo quando serve', () => { const d = cambiaModo(fine(), 'diario', t); assert.equal(d.rigidi, true); assert.equal(paginaValida(JSON.parse(JSON.stringify(d)))!.rigidi, true); assert.ok(!('rigidi' in paginaValida({ ...d, rigidi: 'sì' })!)); assert.ok(!('rigidi' in paginaValida(fine())!)); });
});

describe('cerchiare una cosa', () => {
  const r = { x: 200, y: 150, w: 300, h: 420 };
  for (const stile of ['cerchi', 'cerchio'] as const) it(`${stile}: i giri stanno intorno alla cosa e non le passano sopra`, () => {
    const l = giriIntorno(r, stile, 0, 11), b = riquadroDi(l); assert.ok(l.length > 40); assert.ok(b.x < r.x && b.y < r.y && b.x + b.w > r.x + r.w && b.y + b.h > r.y + r.h); assert.ok(b.w < r.w * 1.7 && b.h < r.h * 1.7, 'ma non troppo larghi');
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2; assert.ok(l.every((q) => Math.hypot((q.x - cx) / r.w, (q.y - cy) / r.h) > 0.42), 'il centro resta libero'); assert.ok(Math.abs(b.w / r.w / LARGHI_GIRI - 1) < 0.2, 'LARGHI_GIRI dice quanto sono larghi davvero');
  });
  it('nome, freccia e azioni stanno fuori dai giri, non solo dalla cosa', () => {
    for (const stile of ['cerchi', 'cerchio'] as const) for (const riquadro of [{ x: 0.35, y: 0.2, w: 0.2, h: 0.6 }, { x: 0.1, y: 0.45, w: 0.3, h: 0.35 }, { x: 0.4, y: 0.35, w: 0.3, h: 0.4 }]) {
      const f: ElFoto = { ...creaFoto({ principale: true, risorsa: 'foto-abcdefgh' }), x: 720, y: 405, w: 1440, h: 810 }, x = creaSoggetto(t, f.id, { nome: 'Tazza', riquadro, maschera: 'maschera-prova' }), sg: ElSoggetto = { ...x, contorno: { ...x.contorno, stile, distanza: 0, visibile: true } }, p = creaPagina({ w: 1440, h: 810, elementi: [f, sg] });
      const q = componiInterazione(p, sg.id, { categoria: 'oggetto', azioni: creaAzioni(['guarda', 'usa'], 'it', true) }, { tema: t, lingua: 'it', misura: sullaPagina, dentro: () => false }), g = spazioDi(q, sg, sullaPagina), n = nomeDi(q, sg)!, a = azioniDi(q, sg)!, che = `${stile} ${JSON.stringify(riquadro)}`; assert.ok(g.w > sullaPagina(sg, q).w * 1.1);
      assert.equal(comune(sullaPagina(a, q), g), 0, `le azioni toccano i giri: ${che}`); assert.equal(comune(sullaPagina({ ...n, frecciaVisibile: false }, q), g), 0, `il nome tocca i giri: ${che}`); const punta = { x: n.x + n.punta.x, y: n.y + n.punta.y }, d = Math.hypot((punta.x - g.x - g.w / 2) / (g.w / 2), (punta.y - g.y - g.h / 2) / (g.h / 2)); assert.ok(d >= 1 && d < 1.35, `la freccia arriva ai giri e si ferma: ${d.toFixed(2)} ${che}`);
    }
  });
  it('passando ai cerchi si fanno da parte il nome e le azioni messi dall’app, non quelli spostati a mano', () => {
    const f: ElFoto = { ...creaFoto({ principale: true, risorsa: 'foto-abcdefgh' }), x: 720, y: 405, w: 1440, h: 810 }, x = creaSoggetto(t, f.id, { nome: 'Tazza', riquadro: { x: 0.35, y: 0.3, w: 0.3, h: 0.45 }, maschera: 'maschera-prova' }), o = { tema: t, lingua: 'it' as const, misura: sullaPagina, dentro: () => false }, p = componiInterazione(creaPagina({ w: 1440, h: 810, elementi: [f, x] }), x.id, { categoria: 'oggetto', azioni: creaAzioni(['guarda'], 'it', true) }, o), ora = p.elementi.find((e): e is ElSoggetto => e.id === x.id)!;
    const cerchi = conContorno(p, x.id, (k) => ({ ...k, stile: 'cerchi', distanza: 24 }), o); assert.notDeepEqual([azioniDi(cerchi, ora)!.x, azioniDi(cerchi, ora)!.y], [azioniDi(p, ora)!.x, azioniDi(p, ora)!.y]); assert.equal(comune(sullaPagina(azioniDi(cerchi, ora)!, cerchi), spazioDi(cerchi, cerchi.elementi.find((e): e is ElSoggetto => e.id === x.id)!, sullaPagina)), 0);
    const mano = { ...p, elementi: p.elementi.map((e) => { const n = { ...e }; delete n.disposto; return n; }) }, dopo = conContorno(mano, x.id, (k) => ({ ...k, stile: 'cerchi', distanza: 24 }), o); for (const e of mano.elementi) if (e.id !== x.id) assert.deepEqual(dopo.elementi.find((y) => y.id === e.id), e, 'messo a mano: resta lì'); assert.equal(conContorno(p, x.id, (k) => ({ ...k, colore: '#ff0000' }), o).elementi.filter((e, i) => e !== p.elementi[i]).length, 1, 'un colore non sposta niente');
  });
  it('gli adesivi che girano intorno si riconoscono, e quelli in cima all’elenco esistono tutti', () => {
    assert.ok(COME_NEL_GIOCO.includes('cerchi')); for (const k of COME_NEL_GIOCO) { assert.ok(disegno(k), k); assert.ok(componente(`adesivo:${k}`), k); } assert.equal(new Set(COME_NEL_GIOCO).size, COME_NEL_GIOCO.length);
    assert.ok(eGiro(creaAdesivo(t, { disegno: 'cerchi' }) as ElAdesivo)); assert.ok(!eGiro(creaAdesivo(t, { disegno: 'stella' }))); assert.ok(COMPONENTI.some((x) => x.chiave === 'scelta:esiti'));
  });
});

describe('la freccia che parte dai tasti', () => {
  const f: ElFoto = { ...creaFoto({ principale: true, risorsa: 'foto-abcdefgh' }), x: 720, y: 405, w: 1440, h: 810, bloccato: true }, o = { tema: t, lingua: 'it' as const, misura: sullaPagina, dentro: () => false };
  const scena = (riquadro: Rett, stile: 'cerchi' | 'cerchio' = 'cerchio'): { p: Pagina; s: ElSoggetto } => { const x = creaSoggetto(t, f.id, { nome: 'Tazza', riquadro, maschera: 'maschera-prova' }), s: ElSoggetto = { ...x, contorno: { ...x.contorno, stile, distanza: 0 } }; return { p: componiInterazione(creaPagina({ w: 1440, h: 810, elementi: [f, s] }), s.id, { categoria: 'oggetto', azioni: creaAzioni(['guarda', 'usa'], 'it', true) }, o), s }; };
  const tasti = (p: Pagina, s: ElSoggetto): ElPrompt & { punta: Punto; freccia: StileFreccia } => { const a = azioniDi(p, s)!; assert.ok(a.punta && a.freccia, 'la freccia non c’è'); return a as ElPrompt & { punta: Punto; freccia: StileFreccia }; }, dove = (a: { x: number; y: number; punta: Punto }): Punto => ({ x: a.x + a.punta.x, y: a.y + a.punta.y }), vicini = (a: Punto, b: Punto, quanto = 0.6): boolean => Math.hypot(a.x - b.x, a.y - b.y) < quanto;

  it('parte da una sola delle due: dal nome, dai tasti, da nessuna', () => {
    const { p, s } = scena({ x: 0.12, y: 0.3, w: 0.2, h: 0.4 }); assert.equal(frecciaDi(p, s), 'nome'); const q = conFreccia(p, s.id, 'tasti', o); assert.equal(frecciaDi(q, s), 'tasti'); assert.equal(nomeDi(q, s)!.frecciaVisibile, false); assert.equal(tasti(q, s).freccia.punta, 'triangolo');
    const n = conFreccia(q, s.id, 'nessuna', o); assert.equal(frecciaDi(n, s), 'nessuna'); assert.ok(!('punta' in azioniDi(n, s)!)); const z = conFreccia(n, s.id, 'nome', o); assert.equal(frecciaDi(z, s), 'nome'); assert.ok(vicini(azioniDi(z, s)!, azioniDi(p, s)!), 'i tasti tornano dov’erano'); assert.equal(conFreccia(p, s.id, 'nome', o), p, 'niente da cambiare');
  });
  for (const [come, r] of [['a sinistra', { x: 0.08, y: 0.3, w: 0.2, h: 0.4 }], ['a destra', { x: 0.7, y: 0.3, w: 0.2, h: 0.4 }], ['in basso', { x: 0.4, y: 0.62, w: 0.2, h: 0.3 }], ['in mezzo', { x: 0.4, y: 0.3, w: 0.2, h: 0.36 }]] as const) for (const stile of ['cerchi', 'cerchio'] as const) it(`con la cosa ${come} (${stile}): i tasti restano fuori, la freccia arriva ai giri e non torna indietro`, () => {
    const { p, s } = scena(r, stile), q = conFreccia(p, s.id, 'tasti', o), a = tasti(q, s), g = spazioDi(q, s, sullaPagina), box = sullaPagina(a, q), x = dove(a), d = Math.hypot((x.x - g.x - g.w / 2) / (g.w / 2), (x.y - g.y - g.h / 2) / (g.h / 2)), l = lineaPuntata(a), inizio = { x: a.x + l[0]!.x, y: a.y + l[0]!.y };
    assert.equal(comune(box, g), 0, 'i tasti coprono la cosa'); assert.ok(d >= 1 && d < 1.35, `arriva a ${d.toFixed(2)} volte i giri`); assert.ok(Math.hypot(x.x - inizio.x, x.y - inizio.y) > 60, 'la freccia si vede'); assert.ok(vicini(l.at(-1)!, a.punta)); assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.w <= q.w && box.y + box.h <= q.h);
  });
  it('una cosa grande quanto la foto: i tasti le stanno sopra e la freccia va verso il mezzo', () => { const { p, s } = scena({ x: 0.05, y: 0.05, w: 0.9, h: 0.9 }), q = conFreccia(p, s.id, 'tasti', o), a = tasti(q, s), box = sullaPagina(a, q), x = dove(a); assert.ok(x.y < box.y - 60 || x.y > box.y + box.h + 60, 'esce dai tasti'); assert.ok(x.x > 0 && x.x < q.w && x.y > 0 && x.y < q.h); });
  it('continua a indicare lo stesso punto: spostando i tasti, cambiando modalità, con una cornice, ritagliando la foto', () => {
    const { p, s } = scena({ x: 0.12, y: 0.3, w: 0.2, h: 0.4 }), q = conFreccia(p, s.id, 'tasti', o), a = tasti(q, s), x = dove(a); assert.ok(vicini(dove(muovi(a, 80, -40) as typeof a), x)); assert.ok(!vicini(dove(muovi(a, 80, -40, true) as typeof a), x), 'insieme alla foto si muove anche la punta');
    const via = cambiaModo(cambiaModo(q, 'diario', t), 'gioco', t); assert.ok(vicini(dove(tasti(via, s)), x), 'Diario e ritorno');
    const c = conCornice(q, f.id, corniceBase('polaroid')), nf = c.elementi.find((e): e is ElFoto => e.id === f.id)!, k = (nf.w * nf.scala) / (f.w * f.scala), atteso = { x: nf.x + (x.x - f.x) * k, y: nf.y + (x.y - f.y) * k }; assert.ok(k < 1); assert.ok(vicini(dove(tasti(c, s)), atteso, 1.5), 'con la cornice');
  });
  it('salvata e riaperta è uguale; rovinata si toglie, senza toccare i tasti', () => {
    const { p, s } = scena({ x: 0.12, y: 0.3, w: 0.2, h: 0.4 }), a = tasti(conFreccia(p, s.id, 'tasti', o), s), via = (x: unknown): ElPrompt => elementoValido(JSON.parse(JSON.stringify(x))) as ElPrompt; assert.deepEqual(via(a), JSON.parse(JSON.stringify(a)));
    for (const rotto of [{ punta: 'giù' }, { punta: { x: 'a', y: 1 } }, { freccia: 7 }]) { const r = via({ ...a, ...rotto }); assert.ok(!r.punta); assert.equal(r.azioni.length, a.azioni.length); } assert.equal(via({ ...a, freccia: { spessore: 'molto' } }).freccia!.spessore, t.freccia.spessore);
  });
});
