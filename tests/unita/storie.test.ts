// Storie in movimento: GIF, suoni, camera, entrate, bivi. E i campi nuovi quando arrivano da un file.
import './finto.ts';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { progettoValido, risorsaValida } from '../../src/dati/convalida.ts';
import { citate, rinnovaTutto } from '../../src/dati/progetti.ts';
import { sullaPagina } from '../../src/disegno/misure.ts';
import { comparsa, mossa } from '../../src/disegno/pagina.ts';
import { orario, pieghe, volumeA } from '../../src/esporta/audio.ts';
import { comprimiGif, scegliColori, ScrittoreGif } from '../../src/esporta/gif.ts';
import { testataConDurata } from '../../src/esporta/webm.ts';
import { bivio, haSalti, passaggio, percorso, programma, seguente } from '../../src/esporta/sequenza.ts';
import { capitoli, copertina, personaggi, spostaCapitolo } from '../../src/modelli/capitoli.ts';
import { comparse, tuttoSubito, unaAllaVolta } from '../../src/modelli/comparse.ts';
import { creaDialogo, creaPagina, creaProgetto, creaScelta, creaSoggetto, creaTesto, temaDi } from '../../src/nucleo/valori.ts';
import type { Pagina, TracciaAudio } from '../../src/nucleo/tipi.ts';
import { MODELLI } from '../../src/modelli/modelli.ts';
import { applicaP, INTERA, inversaP, misuraDritta, perP, raddrizza, raddrizzaMaschera, vaBene, versoAngoli, type Angoli } from '../../src/immagini/prospettiva.ts';

const t = temaDi('gesso');

/** Lettore LZW scritto da zero dalle regole del formato: serve solo a controllare chi scrive. */
function leggiLzw(b: Uint8Array): Uint8Array {
  const dati: number[] = []; let i = 0; while (b[i]) { dati.push(...b.subarray(i + 1, i + 1 + b[i]!)); i += b[i]! + 1; } assert.equal(i, b.length - 1, 'i blocchi finiscono con uno zero');
  let cassa = 0, pieni = 0, q = 0, largo = 9, prima: number[] | null = null, tavola: number[][] = []; const fuori: number[] = [], azzera = (): void => { tavola = Array.from({ length: 256 }, (_, k) => [k]); tavola.push([], []); largo = 9; prima = null; };
  azzera();
  for (;;) {
    while (pieni < largo) { assert.ok(q < dati.length, 'i dati finiscono prima del segnale di fine'); cassa |= dati[q++]! << pieni; pieni += 8; }
    const c = cassa & ((1 << largo) - 1); cassa >>>= largo; pieni -= largo;
    if (c === 256) { azzera(); continue; } if (c === 257) return Uint8Array.from(fuori);
    const v: number[] = c < tavola.length ? tavola[c]! : [...prima!, prima![0]!]; assert.ok(c <= tavola.length, `codice ${c} fuori posto`); fuori.push(...v);
    if (prima && tavola.length < 4096) { tavola.push([...(prima as number[]), v[0]!]); if (tavola.length === 1 << largo && largo < 12) largo++; } prima = v;
  }
}
/** Numeri a caso, ma sempre gli stessi. */
const caso = (n: number, quanti: number, seme = 7): Uint8Array => { let s = seme; return Uint8Array.from({ length: n }, () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return (s >> 16) % quanti; }); };

describe('GIF', () => {
  it('la compressione si rilegge uguale: corta, ripetuta, a caso, lunga abbastanza da ricominciare la tavola', () => {
    for (const d of [new Uint8Array([3]), new Uint8Array(1000), caso(255, 256), caso(256, 4), caso(5000, 2), caso(70000, 256), caso(200000, 5), Uint8Array.from({ length: 40000 }, (_, i) => (i / 97) & 255)]) assert.equal(Buffer.compare(Buffer.from(leggiLzw(comprimiGif(d))), Buffer.from(d)), 0, `${d.length} punti`);
  });
  it('pochi colori si tengono tutti, tanti si riducono a 255', () => {
    const px = new Uint8ClampedArray(4 * 300); for (let i = 0; i < 300; i++) px.set(i % 3 === 0 ? [255, 0, 0, 255] : i % 3 === 1 ? [0, 0, 255, 255] : [250, 250, 250, 255], i * 4);
    const c = scegliColori(px), l = Array.from({ length: c.length / 3 }, (_, i) => [...c.subarray(i * 3, i * 3 + 3)]); assert.equal(l.length, 3); assert.ok(l.some(([r, , b]) => r! > 245 && b! < 10)); assert.ok(l.some(([r, , b]) => r! < 10 && b! > 245));
    assert.equal(scegliColori(new Uint8ClampedArray(caso(4 * 20000, 256))).length, 255 * 3);
  });
  it('un fotogramma uguale al precedente allunga l’attesa, uno poco diverso scrive solo il pezzo cambiato', () => {
    const w = 40, h = 30, a = new Uint8ClampedArray(w * h * 4).fill(120), b = new Uint8ClampedArray(a); for (let y = 10; y < 14; y++) for (let x = 5; x < 9; x++) b.set([255, 0, 0, 255], (y * w + x) * 4);
    const g = new ScrittoreGif(w, h); g.aggiungi(a, 10); g.aggiungi(a, 10); g.aggiungi(b, 10); const f = Buffer.concat(g.fine());
    assert.equal(f.subarray(0, 6).toString('latin1'), 'GIF89a'); assert.equal(f.readUInt16LE(6), w); assert.equal(f.at(-1), 0x3b);
    const immagini: number[][] = []; let i = 13; while (f[i] !== 0x3b) { if (f[i] === 0x21) { if (f[i + 1] === 0xf9) immagini.push([f.readUInt16LE(i + 4)]); i += 2; while (f[i]) i += f[i]! + 1; i++; } else { assert.equal(f[i], 0x2c); immagini.at(-1)!.push(f.readUInt16LE(i + 1), f.readUInt16LE(i + 3), f.readUInt16LE(i + 5), f.readUInt16LE(i + 7)); i += 10 + 768 + 1; while (f[i]) i += f[i]! + 1; i++; } }
    assert.deepEqual(immagini, [[20, 0, 0, w, h], [10, 5, 10, 4, 4]]);
  });
});

describe('durata nei video WebM', () => {
  // La testata vera di un video registrato da Chromium, fino al primo blocco di dati
  const vera = Uint8Array.from(Buffer.from('1a45dfa39f4286810142f7810142f2810442f381084282847765626d42878104428581021853806701ffffffffffffff1549a966992ad7b1830f42404d80864368726f6d655741864368726f6d651654ae6b84aebcd781011f43b67501ffffffffffffff', 'hex'));
  it('la durata entra nella testata e il resto non cambia di un byte', () => {
    const r = testataConDurata(vera, 6000)!, t = Buffer.from(r.testata), i = t.indexOf(Buffer.from('448988', 'hex')); assert.ok(i > 0); assert.equal(t.readDoubleBE(i + 3), 6000); assert.equal(t.length, i + 11); assert.equal(t[t.indexOf(Buffer.from('1549a966', 'hex')) + 4], 0x80 | 36); assert.equal(Buffer.from(vera.subarray(r.fino)).toString('hex').startsWith('1654ae6b'), true);
    const di = testataConDurata(Uint8Array.from(Buffer.concat([t, vera.subarray(r.fino)])), 9000)!; assert.equal(Buffer.from(di.testata).readDoubleBE(i + 3), 9000); assert.equal(di.testata.length, t.length, 'la seconda volta si corregge al suo posto');
  });
  it('una testata diversa si lascia stare', () => { assert.equal(testataConDurata(new Uint8Array(50), 1000), null); assert.equal(testataConDurata(vera.subarray(0, 60), 1000), null); const x = vera.slice(); x[36] = 0x42; assert.equal(testataConDurata(x, 1000), null); });
});

const scene = (n: number, x: (i: number) => Partial<Pagina> = () => ({})): Pagina[] => Array.from({ length: n }, (_, i) => creaPagina({ id: `s${i}`, nome: `Scena ${i + 1}`, durata: 4, ...x(i) }));
const suono = (x: Partial<TracciaAudio> = {}): TracciaAudio => ({ id: 'a1', risorsa: 'audio-abcdef', nome: 'Mare', genere: 'ambiente', scena: null, inizio: 0, taglio: 0, durata: 3, volume: 1, entra: 0, esce: 0, ripeti: false, ...x });

describe('suoni', () => {
  it('chi è legato a una scena la segue; chi resta senza scena non suona', () => {
    const p = programma(scene(3)), o = orario([suono({ scena: 's1', inizio: 0.5 }), suono({ id: 'a2', inizio: 11, durata: 9 }), suono({ id: 'a3', scena: 'via' })], p.scene, p.durata);
    assert.deepEqual(o.map((x) => [x.traccia.id, x.da, x.a]), [['a1', 4.5, 7.5], ['a2', 11, 12]]); assert.equal(o[1]!.traccia.durata, 1, 'tagliato dalla fine della storia: la dissolvenza si fa lì');
    const q = programma([p.scene[1]!.pagina, p.scene[0]!.pagina]); assert.equal(orario([suono({ scena: 's1', inizio: 0.5 })], q.scene, q.durata)[0]!.da, 0.5);
  });
  it('le dissolvenze salgono, restano e scendono, anche quando si incrociano', () => {
    const a = suono({ durata: 10, volume: 0.8, entra: 2, esce: 4 }); assert.equal(volumeA(a, 0), 0); assert.equal(volumeA(a, 1), 0.4); assert.equal(volumeA(a, 5), 0.8); assert.equal(volumeA(a, 8), 0.4); assert.equal(volumeA(a, 10.01), 0); assert.deepEqual(pieghe(a), [0, 2, 6, 10]);
    const b = suono({ durata: 3, entra: 4, esce: 2 }), l = pieghe(b); for (let i = 1; i < l.length; i++) { const m = (l[i - 1]! + l[i]!) / 2; assert.ok(Math.abs(volumeA(b, m) - (volumeA(b, l[i - 1]!) + volumeA(b, l[i]!)) / 2) < 1e-9, 'tra due pieghe è una retta'); }
  });
});

describe('camera ed entrate', () => {
  it('avvicinandosi non si scopre mai il bordo della foto, e i movimenti laterali restano dentro', () => {
    for (const come of ['avvicina', 'allontana', 'destra', 'sinistra', 'su', 'giu'] as const) for (let u = 0; u <= 1.001; u += 0.1) { const m = mossa({ come, quanto: 20 }, u); assert.ok(m.z >= 1); assert.ok(Math.abs(m.dx) <= (m.z - 1) / 2 + 1e-9 && Math.abs(m.dy) <= (m.z - 1) / 2 + 1e-9, `${come} a ${u}`); }
    assert.equal(mossa({ come: 'avvicina', quanto: 20 }, 0).z, 1); assert.equal(mossa({ come: 'avvicina', quanto: 20 }, 1).z, 1.2); assert.equal(mossa({ come: 'ferma', quanto: 20 }, 0.5).z, 1);
  });
  it('un elemento compare quando deve e sparisce quando deve', () => {
    const e = creaTesto(t, { entrata: { come: 'sfuma', dopo: 1 }, uscita: { dopo: 3 } }); assert.equal(comparsa(e, 0.5).a, 0); assert.ok(comparsa(e, 1.35).a > 0.4 && comparsa(e, 1.35).a < 0.6); assert.equal(comparsa(e, 2.5).a, 1); assert.equal(comparsa(e, 4).a, 0); assert.equal(comparsa(creaTesto(t), 0).a, 1);
  });
});

describe('storie che si dividono', () => {
  const conScelta = (): Pagina[] => scene(4, (i) => (i === 0 ? { elementi: [creaScelta(t, { scelta: 1, opzioni: [{ id: 'x', testo: 'Resta', nota: '', glifo: null, icona: null, vai: 's1' }, { id: 'y', testo: 'Parti', nota: '', glifo: null, icona: null, vai: 's2' }] })] } : i === 1 ? { poi: 'fine' } : i === 2 ? { poi: 's3' } : {}));
  it('la scelta porta alla sua scena, poi decide la scena, poi la fila', () => {
    const p = conScelta(); assert.ok(haSalti(p)); assert.ok(bivio(p[0]!)); assert.equal(seguente(p, 0, 0), 1); assert.equal(seguente(p, 0, 1), 2); assert.equal(seguente(p, 0), 1); assert.equal(seguente(p, 1), null); assert.equal(seguente(p, 2), 3); assert.equal(seguente(p, 3), null); assert.equal(haSalti(scene(3)), false);
    assert.deepEqual(percorso(p).map((x) => x.id), ['s0', 's2', 's3']);
  });
  it('un giro che torna indietro si chiude da solo', () => assert.deepEqual(percorso(scene(3, (i) => (i === 2 ? { poi: 's0' } : {}))).map((x) => x.id), ['s0', 's1', 's2']));
  it('nessun passaggio verso il nulla', () => { const p = programma(scene(2)); assert.ok(passaggio(p.scene[0]!, p.scene[1]) > 0); assert.equal(passaggio(p.scene[1]!, null), 0); });
  it('duplicando il progetto, scelte e suoni portano alle copie', () => {
    const p = conScelta(), r = rinnovaTutto({ pagine: p, audio: [suono({ scena: 's2' })] }), e = r.pagine[0]!.elementi[0]!; assert.notEqual(r.pagine[2]!.id, 's2'); assert.ok(e.tipo === 'scelta' && e.opzioni[1]!.vai === r.pagine[2]!.id); assert.equal(r.audio![0]!.scena, r.pagine[2]!.id); assert.equal(r.pagine[2]!.poi, r.pagine[3]!.id); assert.equal(r.pagine[1]!.poi, 'fine');
    const una = rinnovaTutto({ pagine: [p[0]!] }).pagine[0]!.elementi[0]!; assert.ok(una.tipo === 'scelta' && una.opzioni[1]!.vai === 's2', 'copiando una scena sola, la scelta porta ancora dove portava');
  });
});

describe('campi nuovi da un file', () => {
  it('i valori buoni restano, quelli sbagliati spariscono senza rompere il progetto', () => {
    const p = creaProgetto('storia', { pagine: scene(2, () => ({ elementi: [creaTesto(t, { entrata: { come: 'sale', dopo: 1 } }), creaScelta(t)] })) }), grezzo = structuredClone(p) as unknown as Record<string, never> & { pagine: Record<string, unknown>[] };
    Object.assign(grezzo.pagine[0]!, { camera: { come: 'avvicina', quanto: 900 }, capitolo: { titolo: 'Uno', descrizione: 7 }, poi: 's1' }); Object.assign(grezzo.pagine[1]!, { camera: { come: 'vola' }, poi: 'inventata' });
    const el = grezzo.pagine[1]!.elementi as Record<string, unknown>[]; el[0]!.entrata = { come: 'esplode' }; (el[1]!.opzioni as Record<string, unknown>[])[0]!.vai = 'non-esiste'; Object.assign(grezzo, { audio: [suono({ scena: 's1', volume: 99 }), { ...suono(), risorsa: 'foto-abcdef' }, 'ciao', suono({ id: 'z', scena: 'persa' })] });
    const r = progettoValido(grezzo)!; assert.deepEqual(r.pagine[0]!.camera, { come: 'avvicina', quanto: 60 }); assert.deepEqual(r.pagine[0]!.capitolo, { titolo: 'Uno', descrizione: '' }); assert.equal(r.pagine[0]!.poi, 's1'); assert.equal(r.pagine[0]!.elementi[0]!.entrata?.come, 'sale');
    assert.equal(r.pagine[1]!.camera, undefined); assert.equal(r.pagine[1]!.poi, undefined); assert.equal(r.pagine[1]!.elementi[0]!.entrata, undefined); const s = r.pagine[1]!.elementi[1]!; assert.ok(s.tipo === 'scelta' && !s.opzioni[0]!.vai);
    assert.deepEqual(r.audio!.map((a) => [a.id, a.scena, a.volume]), [['a1', 's1', 2]]);
  });
  it('i suoni contano tra le risorse usate', () => { const s = new Set<string>(); citate([suono()], s); assert.deepEqual([...s], ['audio-abcdef']); });
  it('una scheda di risorsa accetta immagini, suoni e caratteri, e niente che si possa eseguire', () => {
    const r = { id: 'foto-abcdefgh', tipo: 'foto', nome: 'Faro', mime: 'image/jpeg', w: 10, h: 10, byte: 5, creato: 1, scatto: '' };
    assert.ok(risorsaValida(r)); assert.ok(risorsaValida({ ...r, id: 'audio-abcdefgh', tipo: 'audio', mime: 'audio/webm;codecs=opus', secondi: 3 })); assert.ok(risorsaValida({ ...r, id: 'font-abcdefgh', tipo: 'font', mime: 'font/woff2' }));
    for (const x of [{ mime: 'text/html' }, { mime: 'image/svg+xml' }, { tipo: 'script' }, { id: '../x' }, { mime: 'application/javascript' }]) assert.equal(risorsaValida({ ...r, ...x }), null, JSON.stringify(x));
  });
});

it('«Fine del capitolo»: tre scelte in un pezzo solo, con spunta e x, dentro la pagina anche in piedi', () => {
  const m = MODELLI.find((x) => x.chiave === 'capitolo-fine')!; for (const f of [[], [{ id: 'foto-abcdefgh', w: 900, h: 1600 }], [{ id: 'foto-abcdefgh', w: 1600, h: 900 }]]) { const p = m.crea(t, f)[0]!, e = p.elementi.find((x) => x.tipo === 'scelta')!, r = sullaPagina(e, p); assert.ok(e.tipo === 'scelta'); assert.deepEqual(e.opzioni.map((o) => o.esito), ['si', 'no', 'si']); assert.ok(r.x > 0 && r.y > 0 && r.x + r.w < p.w && r.y + r.h < p.h, `${JSON.stringify(r)} su ${p.w}×${p.h}`); }
});

describe('raddrizzare', () => {
  const q: Angoli = [{ x: 0.2, y: 0.1 }, { x: 0.9, y: 0.25 }, { x: 0.8, y: 0.85 }, { x: 0.15, y: 0.7 }];
  it('gli angoli del rettangolo cadono sui quattro segnati, e si torna indietro senza errori', () => {
    const m = versoAngoli(q); INTERA.forEach((c, i) => { const p = applicaP(m, c.x, c.y); assert.ok(Math.hypot(p.x - q[i]!.x, p.y - q[i]!.y) < 1e-9); });
    const v = perP(inversaP(m), m); for (const [x, y] of [[0.3, 0.4], [0.9, 0.05]] as const) { const p = applicaP(v, x, y); assert.ok(Math.hypot(p.x - x, p.y - y) < 1e-9); }
  });
  it('figure incrociate o schiacciate non passano', () => { assert.ok(vaBene(q)); assert.ok(!vaBene([q[0], q[2], q[1], q[3]])); assert.ok(!vaBene([q[0], q[3], q[2], q[1]])); assert.ok(!vaBene([{ x: 0.1, y: 0.1 }, { x: 0.5, y: 0.1 }, { x: 0.9, y: 0.1 }, { x: 0.5, y: 0.9 }])); });
  it('la misura segue i lati, e «stira» cambia le proporzioni senza cambiare quanta foto c’è', () => { const r = misuraDritta(INTERA, 400, 300); assert.deepEqual(r, { w: 400, h: 300 }); const s = misuraDritta(INTERA, 400, 300, 1); assert.ok(Math.abs(s.w / s.h - 8 / 3) < 0.02); assert.ok(Math.abs(s.w * s.h - 120000) < 900); const g = misuraDritta(INTERA, 9000, 9000); assert.ok(g.w * g.h <= 16.01e6); });
  it('una scacchiera vista di sbieco torna dritta, e la sua selezione con lei', () => {
    // Si disegna la scacchiera in prospettiva andando a cercare, per ogni punto della foto, dove cadrebbe nel rettangolo
    const w = 240, h = 200, px = new Uint8ClampedArray(w * h * 4), ma = { w, h, dati: new Uint8Array(w * h) }, giu = inversaP(versoAngoli(q)); const nero = (x: number, y: number): boolean => (Math.floor(x * 4) + Math.floor(y * 4)) % 2 === 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = applicaP(giu, (x + 0.5) / w, (y + 0.5) / h), dentro = p.x >= 0 && p.x < 1 && p.y >= 0 && p.y < 1, v = dentro ? (nero(p.x, p.y) ? 10 : 240) : 120; px.set([v, v, v, 255], (y * w + x) * 4); if (dentro && nero(p.x, p.y)) ma.dati[y * w + x] = 255; }
    const W = 160, H = 120, r = raddrizza(px, w, h, versoAngoli(q), W, H), n = raddrizzaMaschera(ma, versoAngoli(q), W, H); let giusti = 0, tot = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const u = ((x + 0.5) / W) * 4, v = ((y + 0.5) / H) * 4; if (Math.abs(u - Math.round(u)) < 0.12 || Math.abs(v - Math.round(v)) < 0.12) continue; tot++; const b = nero(u / 4, v / 4); if ((r[(y * W + x) * 4]! < 125) === b && (n.dati[y * W + x]! > 127) === b) giusti++; }
    assert.ok(tot > 8000); assert.equal(giusti, tot);
  });
});

describe('capitoli', () => {
  const p = scene(6, (i) => (i === 1 ? { capitolo: { titolo: 'Uno', descrizione: 'a' } } : i === 4 ? { capitolo: { titolo: 'Due', descrizione: '' } } : {})), ids = (l: readonly Pagina[]): string => l.map((x) => x.id).join(' ');
  it('ognuno va dalla sua scena alla successiva, e le scene in testa restano senza', () => assert.deepEqual(capitoli(p).map((c) => [c.id, c.da, c.a, c.titolo]), [[null, 0, 1, ''], ['s1', 1, 4, 'Uno'], ['s4', 4, 6, 'Due']]));
  it('si spostano interi', () => { assert.equal(ids(spostaCapitolo(p, 1, 1)), 's0 s4 s5 s1 s2 s3'); assert.equal(ids(spostaCapitolo(p, 2, -1)), 's0 s4 s5 s1 s2 s3'); assert.equal(ids(spostaCapitolo(p, 1, -1)), ids(p), 'prima delle scene in testa non si va'); });
  it('i personaggi sono chi parla e chi ha un nome', () => assert.deepEqual(personaggi([creaPagina({ elementi: [creaDialogo(t, { battute: [{ id: '1', chi: 'Marta', testo: 'a', colore: '', ritratto: null, lato: 'sinistra' }, { id: '2', chi: '', testo: 'b', colore: '', ritratto: null, lato: 'sinistra' }] }), creaSoggetto(t, 'f', { nome: 'Leo', categoria: 'persona' }), creaSoggetto(t, 'f', { nome: 'Soggetto 2', categoria: 'persona' }), creaSoggetto(t, 'f', { nome: 'Gatto', categoria: 'animale' })] })]), ['Marta', 'Leo']));
  it('la scena del titolo prende il capitolo e lascia intatta quella che c’era', () => { const c = copertina(p[1]!, 1, t); assert.equal(c.titolo.capitolo?.titolo, 'Uno'); assert.equal(c.resto.id, 's1'); assert.equal(c.resto.capitolo, undefined); assert.notEqual(c.titolo.id, 's1'); assert.ok(c.titolo.elementi.some((e) => e.tipo === 'capitolo' && e.titolo === 'Uno')); });
});
describe('comparse', () => {
  it('un gruppo conta per uno, la foto di fondo no, e tutto arriva entro i due terzi della scena', () => {
    const nuda = MODELLI.find((x) => x.chiave === 'capitolo-fine')!.crea(t, [])[0]!, p = { ...nuda, elementi: [...nuda.elementi, ...['uno', 'due'].flatMap((gruppo) => ['Una cosa detta', 'insieme', 'a un’altra'].map((testo) => creaTesto(t, { testo, gruppo })))] }, tutte = comparse(p), l = tutte.filter((v) => v.tipo !== 'overlay');
    assert.equal(l.length, 4); assert.equal(tutte.length, 6, 'anche un velo o una vignettatura può arrivare a un certo punto'); assert.ok(l.some((v) => v.tipo === 'scelta' && /verità/.test(v.nome))); assert.equal(l.filter((v) => v.ids.length === 3 && v.nome === 'Una cosa detta').length, 2);
    const q = unaAllaVolta(p, 6), tempi = comparse(q).flatMap((v) => (v.entrata ? [v.entrata.dopo] : [])); assert.equal(tempi.length, 4, 'ma da soli gli effetti restano dall’inizio'); assert.ok(Math.max(...tempi) <= 0.3 + 6 * 0.66); assert.equal(new Set(tempi).size, tempi.length); assert.ok(comparse(tuttoSubito(q)).every((v) => !v.entrata && !v.uscita));
  });
});
