// Gli effetti presi dalle foto in stile gioco: linee dentro la sagoma, frecce, istantanea accanto, disegni che si muovono nei video.
import './finto.ts';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { elementoValido, paginaValida } from '../../src/dati/convalida.ts';
import { sullaPagina, toccato, vociSullaPagina } from '../../src/disegno/misure.ts';
import { comparse, durataDisegno, haTempi, perFilmato, unaAllaVolta } from '../../src/modelli/comparse.ts';
import { conPronto, CONTORNI_PRONTI, STILI_CONTORNO } from '../../src/modelli/contorni.ts';
import { cambiaTipo, istantaneaAccanto } from '../../src/modelli/cornici.ts';
import { MODELLI } from '../../src/modelli/modelli.ts';
import { haMano, siMuove } from '../../src/modelli/operazioni.ts';
import { conPreset, PRESET } from '../../src/modelli/preset.ts';
import { contornoBase, frecciaBase } from '../../src/modelli/temi.ts';
import { tratteggia, trattiBase, trattiValidi } from '../../src/nucleo/tratti.ts';
import { percorsoFreccia } from '../../src/nucleo/tratto.ts';
import type { ElAdesivo, ElFoto, ElFreccia, ElPrompt, ElSoggetto, FormaFreccia, Pagina } from '../../src/nucleo/tipi.ts';
import { corniceBase, creaAdesivo, creaEtichetta, creaFoto, creaFreccia, creaOverlay, creaPagina, creaPrompt, creaSoggetto, temaDi } from '../../src/nucleo/valori.ts';

const t = temaDi('gesso'), disco = (x: number, y: number): boolean => Math.hypot(x - 200, y - 150) < 100, BOX = { x: 100, y: 50, w: 200, h: 200 };
const scena = (x: Partial<ElSoggetto> = {}, r = { x: 0.1, y: 0.2, w: 0.3, h: 0.6 }): { p: Pagina; f: ElFoto; s: ElSoggetto } => { const f = creaFoto({ x: 800, y: 450, w: 1600, h: 900, risorsa: 'f', origine: { w: 3200, h: 1800 }, principale: true }), s = creaSoggetto(t, f.id, { maschera: 'm', riquadro: r, ...x }); return { p: creaPagina({ w: 1600, h: 900, elementi: [f, s] }), f, s }; };

describe('linee dentro la sagoma', () => {
  it('restano dentro, vanno tutte dalla stessa parte e non si ripetono uguali', () => {
    for (const tipo of ['linee', 'zigzag', 'gesso'] as const) {
      const l = tratteggia(disco, BOX, trattiBase({ tipo, angolo: 45 }), 4, 7), punti = l.flat(); assert.ok(l.length >= (tipo === 'zigzag' ? 1 : 6), `${tipo}: ${l.length}`); assert.ok(punti.every((q) => Math.hypot(q.x - 200, q.y - 150) < 104), `${tipo} esce dalla sagoma`);
      assert.deepEqual(tratteggia(disco, BOX, trattiBase({ tipo, angolo: 45 }), 4, 7), l, 'lo stesso seme fa lo stesso disegno'); assert.notDeepEqual(tratteggia(disco, BOX, trattiBase({ tipo, angolo: 45 }), 4, 8), l, 'un seme diverso ne fa un altro: è ciò che lo fa sembrare vivo');
    }
    const verso = tratteggia(disco, BOX, trattiBase({ angolo: 45 }), 4, 7).map((q) => { const a = q[0]!, b = q.at(-1)!; return Math.abs(((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI + 180) % 180); }), medio = verso.reduce((a, b) => a + b, 0) / verso.length; assert.ok(verso.every((v) => Math.abs(v - medio) < 14), verso.map(Math.round).join());
  });
  it('più fitte sono, più linee ci sono; dove non c’è posto non ce n’è nessuna', () => {
    const quante = (fitto: number): number => tratteggia(disco, BOX, trattiBase({ fitto }), 4, 3).length; assert.ok(quante(90) > quante(50) && quante(50) > quante(10), `${quante(10)} ${quante(50)} ${quante(90)}`); assert.equal(tratteggia(() => false, BOX, trattiBase(), 4, 3).length, 0);
  });
  it('un valore rovinato non passa', () => { assert.equal(trattiValidi(null), null); assert.deepEqual(trattiValidi({ tipo: 'boh' }), trattiBase(), 'ciò che manca torna di partenza'); const x = trattiValidi({ tipo: 'gesso', angolo: Infinity, fitto: 900, spessore: -4, opacita: 'x' })!; assert.ok(x.tipo === 'gesso' && Object.values(x).every((v) => typeof v === 'string' || Number.isFinite(v)) && x.fitto <= 100 && x.spessore > 0); });
  it('i contorni pronti usano solo stili che esistono, e uno cancella l’altro', () => {
    const stili = new Set(STILI_CONTORNO.map((x) => x.v)); for (const c of CONTORNI_PRONTI) assert.ok(stili.has(c.x.stile!), c.chiave); assert.equal(new Set(CONTORNI_PRONTI.map((c) => c.chiave)).size, CONTORNI_PRONTI.length);
    const linee = conPronto(contornoBase(), CONTORNI_PRONTI.find((c) => c.chiave === 'linee')!.x), dopo = conPronto(linee, CONTORNI_PRONTI.find((c) => c.chiave === 'sottile')!.x); assert.ok(linee.tratti); assert.equal(dopo.tratti, null); assert.equal(dopo.interne, 0);
  });
});

describe('frecce', () => {
  it('ogni forma parte e arriva dove si è detto', () => { for (const forma of ['arco', 'onda', 'ricciolo', 'gomito', 'uncino'] as FormaFreccia[]) for (const curva of [-0.6, 0.24, 0.9]) { const p = percorsoFreccia({ x: 10, y: 20 }, { x: 310, y: 160 }, curva, forma), a = p[0]!, b = p.at(-1)!; assert.ok(Math.hypot(a.x - 10, a.y - 20) < 1 && Math.hypot(b.x - 310, b.y - 160) < 1, `${forma} ${curva}: ${JSON.stringify([a, b])}`); assert.ok(p.every((q) => Number.isFinite(q.x) && Number.isFinite(q.y))); } });
  it('il ricciolo si incrocia da solo', () => { const p = percorsoFreccia({ x: 0, y: 0 }, { x: 300, y: 0 }, 0.24, 'ricciolo'); let croci = 0; for (let i = 1; i < p.length; i++) for (let j = i + 2; j < p.length; j++) { const [a, b, c, d] = [p[i - 1]!, p[i]!, p[j - 1]!, p[j]!], o = (u: typeof a, v: typeof a, w: typeof a): number => (v.x - u.x) * (w.y - u.y) - (v.y - u.y) * (w.x - u.x); if (o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0) croci++; } assert.equal(croci, 1); });
  it('si prende toccando la linea vera, anche a gomito', () => { const e = creaFreccia(t, { x: 0, y: 0, da: { x: 0, y: 0 }, a: { x: 200, y: 200 }, stile: frecciaBase({ forma: 'gomito', curva: 0.24 }) }), p = creaPagina({ w: 400, h: 400, elementi: [e] }); assert.ok(toccato(e, p, { x: 190, y: 30 }, 12, () => null), 'l’angolo'); assert.ok(!toccato(e, p, { x: 40, y: 150 }, 12, () => null), 'fuori'); });
});

describe('istantanea accanto', () => {
  it('mostra il soggetto da vicino, storta, tutta dentro la pagina e senza coprirlo', () => {
    for (const [w, h] of [[1600, 900], [900, 1600], [1200, 1200]] as const) for (const r of [{ x: 0.1, y: 0.2, w: 0.3, h: 0.6 }, { x: 0.55, y: 0.3, w: 0.35, h: 0.5 }]) {
      const f = creaFoto({ x: w / 2, y: h / 2, w, h, risorsa: 'f', origine: { w: w * 2, h: h * 2 }, principale: true }), s = creaSoggetto(t, f.id, { maschera: 'm', riquadro: r }), p = creaPagina({ w, h, elementi: [f, s] }), n = istantaneaAccanto(p, f, { soggetto: s, scritta: '3 agosto 2024' }), q = sullaPagina(n, p);
      assert.equal(n.cornice.tipo, 'polaroid'); assert.equal(n.cornice.didascalia, '3 agosto 2024'); assert.ok(!n.principale && Math.abs(n.rot) >= 5 && Math.abs(n.rot) <= 9); assert.ok(q.x > -2 && q.y > -2 && q.x + q.w < w + 2 && q.y + q.h < h + 2, JSON.stringify(q));
      const o = n.ritaglio, cx = r.x + r.w / 2; assert.ok(o.x < cx && o.x + o.w > cx, 'dentro c’è il soggetto'); assert.ok(o.x >= 0 && o.y >= 0 && o.x + o.w <= 1.0001 && o.y + o.h <= 1.0001); assert.ok(Math.abs((o.w * f.origine.w) / (o.h * f.origine.h) - 1) < 0.01, 'quadrata, senza deformare');
      const sg = sullaPagina(s, p), comune = Math.max(0, Math.min(q.x + q.w, sg.x + sg.w) - Math.max(q.x, sg.x)) * Math.max(0, Math.min(q.y + q.h, sg.y + sg.h) - Math.max(q.y, sg.y)); assert.ok(comune / (q.w * q.h) < 0.45, `copre il soggetto: ${(comune / (q.w * q.h)).toFixed(2)}`);
    }
  });
  it('con un soggetto che riempie la foto sceglie l’angolo senza scritte: un nome piccolo coperto sparisce del tutto', () => {
    // Come nell'esempio del procione: il soggetto arriva quasi ovunque, il nome sta in basso a destra e le azioni in basso al centro
    const w = 1440, h = 1080, f = creaFoto({ x: w / 2, y: h / 2, w, h, risorsa: 'f', origine: { w: 1024, h: 768 }, principale: true }), s = creaSoggetto(t, f.id, { maschera: 'm', riquadro: { x: 0, y: 0, w: 0.92, h: 0.83 } }), nome = creaEtichetta(t, { testo: 'Procione', x: 1140, y: 1003 }), azioni = creaPrompt(t, { chiavi: ['guarda', 'accarezza', 'parla'], x: 665, y: 745 }), p = creaPagina({ w, h, elementi: [f, s, nome, azioni] });
    const q = sullaPagina(istantaneaAccanto(p, f, { soggetto: s }), p), copre = (e: typeof nome | typeof azioni): number => { const o = sullaPagina(e, p); return (Math.max(0, Math.min(q.x + q.w, o.x + o.w) - Math.max(q.x, o.x)) * Math.max(0, Math.min(q.y + q.h, o.y + o.h) - Math.max(q.y, o.y))) / (o.w * o.h); };
    assert.ok(copre(nome) < 0.05, `copre il nome per il ${Math.round(copre(nome) * 100)}%`); assert.ok(copre(azioni) < 0.2, `copre le azioni per il ${Math.round(copre(azioni) * 100)}%`);
    // Con la sagoma vera (qui sotto la diagonale non c'è niente) trova l'angolo libero, anche se il riquadro del soggetto arriva fin lì
    const libero = sullaPagina(istantaneaAccanto(p, f, { soggetto: s, dentroDi: () => (z) => z.y < 560 + z.x * 0.2 }), p); assert.ok(libero.x < w * 0.2 && libero.y > h * 0.4, JSON.stringify(libero)); for (const v of vociSullaPagina(azioni)) assert.ok(libero.x + libero.w < v.x + v.w * 0.12 /* il riquadro di una foto storta ha gli angoli vuoti */ || libero.x > v.x + v.w || libero.y > v.y + v.h || libero.y + libero.h < v.y, 'non taglia nessuna azione');
  });
  it('di una foto girata prende il pezzo giusto', () => { const f = creaFoto({ x: 300, y: 400, w: 600, h: 800, risorsa: 'f', origine: { w: 800, h: 600 }, giri: 1, principale: true }), s = creaSoggetto(t, f.id, { maschera: 'm', riquadro: { x: 0, y: 0.7, w: 0.2, h: 0.3 } }), n = istantaneaAccanto(creaPagina({ w: 600, h: 800, elementi: [f, s] }), f, { soggetto: s }); assert.equal(n.giri, 1); assert.ok(n.ritaglio.x < 0.2 && n.ritaglio.y < 0.2, `in basso a sinistra nell’originale, in alto a sinistra dopo il giro: ${JSON.stringify(n.ritaglio)}`); });
  it('carta consumata e foto sotto restano cambiando cornice', () => { const c = cambiaTipo(corniceBase('polaroid', { usura: 60, pila: 2 }), 'cartolina'); assert.deepEqual([c.tipo, c.usura, c.pila], ['cartolina', 60, 2]); });
});

describe('filmati', () => {
  const { p, s } = scena(), piena: Pagina = { ...p, durata: 5, elementi: [...p.elementi, creaEtichetta(t, { soggetto: s.id, testo: 'Gatto' }), creaPrompt(t, { soggetto: s.id, chiavi: ['guarda', 'parla'] }), creaAdesivo(t, { disegno: 'stella' }), creaAdesivo(t, { disegno: null, risorsa: 'x' }), creaOverlay('pioggia', {})] };
  it('si disegna prima il contorno, poi il nome, poi i tasti; un’immagine cresce, gli effetti ci sono già', () => {
    const q = unaAllaVolta(piena, 5), di = (tipo: string): { come: string; dopo: number }[] => q.elementi.filter((e) => e.tipo === tipo).map((e) => e.entrata!); assert.deepEqual([di('soggetto')[0]!.come, di('etichetta')[0]!.come, di('prompt')[0]!.come], ['disegna', 'disegna', 'disegna']); assert.ok(di('soggetto')[0]!.dopo < di('etichetta')[0]!.dopo && di('etichetta')[0]!.dopo < di('prompt')[0]!.dopo); assert.deepEqual(di('adesivo').map((e) => e.come), ['disegna', 'cresce']); assert.equal(di('overlay')[0], undefined);
    for (const e of q.elementi) if (e.entrata) assert.ok(e.entrata.dopo + durataDisegno(e) <= 5 + 1e-9, `${e.tipo} finisce prima della scena`);
  });
  it('perFilmato non tocca il progetto e rispetta chi ha già i suoi tempi', () => {
    const prima = JSON.stringify(piena), [a] = perFilmato([piena], { disegna: true, durata: 6 }), [b] = perFilmato([a!], { disegna: true, durata: 3 }), [c] = perFilmato([piena], { fermi: true }), [d] = perFilmato([c!], {}), [e] = perFilmato([c!], { fermi: false }); assert.equal(JSON.stringify(piena), prima); assert.ok(haTempi(a!) && !haTempi(piena)); assert.deepEqual(comparse(b!), comparse(a!)); assert.deepEqual([c!.fermi, d!.fermi, e!.fermi], [true, true, undefined]);
  });
  it('una scena con qualcosa di disegnato si muove, a meno che non la si fermi', () => { assert.ok(haMano(p) && siMuove(p)); assert.ok(!siMuove({ ...p, fermi: true })); const vuota = creaPagina({ elementi: [creaFoto({ risorsa: 'f' })] }); assert.ok(!haMano(vuota) && !siMuove(vuota)); assert.ok(siMuove({ ...vuota, elementi: [...vuota.elementi, creaOverlay('neve', {})] })); });
});

describe('dati nuovi', () => {
  it('passano identici da un salvataggio, e i valori impossibili no', () => {
    const notte = conPreset(creaFoto().regolazioni, PRESET.find((x) => x.id === 'notte')!.valori), l = [{ ...creaFoto({ cornice: corniceBase('polaroid', { usura: 40, pila: 2 }) }), cambio: { verso: notte, dopo: 1.5, durata: 2 } }, creaSoggetto(t, 'f', { contorno: contornoBase({ stile: 'pelo', tratti: trattiBase({ tipo: 'gesso' }), interne: 30 }), entrata: { come: 'disegna', dopo: 1 } }), creaPrompt(t, { altriTasti: 'spenti' }), creaFreccia(t, { stile: frecciaBase({ forma: 'onda', gesso: true, punta: 'triangolo' }) }), creaAdesivo(t, { disegno: null, risorsa: 'adesivo-x', tinta: '#ffffff' })];
    for (const e of l) assert.deepEqual(elementoValido(JSON.parse(JSON.stringify(e))), JSON.parse(JSON.stringify(e)), e.tipo);
    const male = (x: object): unknown => elementoValido(JSON.parse(JSON.stringify(x))); assert.equal((male({ ...creaPrompt(t), altriTasti: 'boh' }) as ElPrompt).altriTasti, undefined); assert.equal((male({ ...creaFreccia(t), stile: { ...frecciaBase(), forma: 7, gesso: 'si' } }) as ElFreccia).stile.forma, undefined); assert.equal((male({ ...creaAdesivo(t), tinta: 'url(x)' }) as ElAdesivo).tinta, undefined); assert.equal((male({ ...creaFoto(), cambio: { verso: 'x' } }) as ElFoto).cambio, undefined);
    assert.equal(paginaValida({ ...creaPagina(), fermi: 'si' })!.fermi, undefined); assert.equal(paginaValida({ ...creaPagina(), fermi: true })!.fermi, true); assert.equal(paginaValida({ ...creaPagina(), camera: { come: 'mano', quanto: 20 } })!.camera!.come, 'mano');
  });
  it('un’azione scritta a mano resta senza verbo dopo un ripristino: cambiando lingua il testo non si perde', () => { const e = creaPrompt(t, { chiavi: ['guarda'] }), mio = { ...e, azioni: [{ ...e.azioni[0]!, testo: 'Dai una carezza', verbo: null }] }; assert.equal((elementoValido(JSON.parse(JSON.stringify(mio))) as ElPrompt).azioni[0]!.verbo, null); });
  it('«Sfoglia le foto»: una scena per foto, con la stessa foto sfocata dietro', () => { const m = MODELLI.find((x) => x.chiave === 'sfoglia')!, l = m.crea(t, [{ id: 'a', w: 3000, h: 2000 }, { id: 'b', w: 1000, h: 1500 }]); assert.equal(l.length, 2); for (const [i, p] of l.entries()) { const f = p.elementi.find((e): e is ElFoto => e.tipo === 'foto')!; assert.equal(f.risorsa, ['a', 'b'][i]); assert.equal(p.sfondo.tipo, 'foto'); assert.equal(f.cornice.tipo, 'polaroid'); for (const e of p.elementi) { const r = sullaPagina(e, p); assert.ok(r.x > 0 && r.y > 0 && r.x + r.w < p.w && r.y + r.h < p.h, `${e.nome} esce dalla pagina`); } } assert.equal(m.crea(t, []).length, 3); });
});
