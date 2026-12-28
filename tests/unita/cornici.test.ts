// Una cornice intorno a una foto a tutta pagina si deve vedere, per intero, e togliendola deve tornare tutto com'era.
import './finto.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ingombroFoto } from '../../src/disegno/foto.ts';
import { cambiaTipo, conCornice, incorniciata, incollaSu } from '../../src/modelli/cornici.ts';
import { copiaStile } from '../../src/modelli/operazioni.ts';
import { cambiaFormato, modificaRitaglio, paginaDaFoto } from '../../src/modelli/pagine.ts';
import { TEMI } from '../../src/modelli/temi.ts';
import type { ElFoto, Elemento, Pagina, TipoCornice } from '../../src/nucleo/tipi.ts';
import { corniceBase, creaAdesivo, creaDialogo, creaEtichetta, creaFoto, creaSoggetto } from '../../src/nucleo/valori.ts';

const T = TEMI[0]!, FUORI: readonly TipoCornice[] = ['polaroid', 'cartolina', 'strappata', 'nastro', 'angoli', 'pellicola', 'pennello', 'bordo-mano', 'fumetto'], foto = (p: Pagina): ElFoto => p.elementi.find((e): e is ElFoto => e.tipo === 'foto')!;
/** Una scena con una foto a tutta pagina e qualcosa sopra. */
function scena(w: number, h: number): Pagina { const p = paginaDaFoto({ id: 'foto-abcdefgh1234', w, h }), f = foto(p), s = creaSoggetto(T, f.id); return { ...p, elementi: [f, s, creaEtichetta(T, { soggetto: s.id, x: p.w * 0.7, y: p.h * 0.8, punta: { x: -90, y: -60 } }), creaAdesivo(T, { x: p.w * 0.3, y: p.h * 0.25, w: 200, h: 200, rot: 12 }), creaDialogo(T, { x: p.w / 2, y: p.h - 120 })] }; }
const numeri = (l: readonly Elemento[]): number[] => l.flatMap((e) => [e.x, e.y, e.rot, e.scala, ...('w' in e ? [e.w] : []), ...('h' in e ? [e.h] : []), ...(e.tipo === 'etichetta' ? [e.punta.x, e.punta.y] : [])]);

for (const [w, h] of [[4000, 3000], [3000, 4000], [1920, 1080], [2000, 2000], [1080, 2400]] as const) test(`foto ${w}×${h}: ogni cornice sta dentro la pagina, e senza cornice torna tutto al suo posto`, () => {
  const p = scena(w, h);
  for (const tipo of FUORI) {
    const q = conCornice(p, foto(p).id, cambiaTipo(foto(p).cornice, tipo)), f = foto(q), r = ingombroFoto(f), corto = Math.min(q.w, q.h);
    assert.equal(f.cornice.tipo, tipo); assert.equal(q.w, p.w); assert.equal(q.h, p.h); assert.ok(Math.abs(f.w / f.h - foto(p).w / foto(p).h) < 1e-6, `${tipo}: la foto si è deformata`);
    for (const [v, che] of [[f.x + r.x, 'sinistra'], [f.y + r.y, 'sopra'], [q.w - f.x - r.x - r.w, 'destra'], [q.h - f.y - r.y - r.h, 'sotto']] as const) assert.ok(v > corto * 0.028, `${tipo}: a ${che} restano ${v.toFixed(0)} punti`);
    assert.ok(f.w * f.h > q.w * q.h * 0.3, `${tipo}: la foto è diventata troppo piccola`); assert.equal(q.sfondo.tipo, 'foto'); assert.equal(f.bloccato, false);
    const n = conCornice(q, f.id, corniceBase('nessuna')); assert.equal(n.sfondo.tipo, 'colore'); assert.equal(foto(n).bloccato, true); numeri(n.elementi).forEach((v, i) => assert.ok(Math.abs(v - numeri(p.elementi)[i]!) < 0.01, `${tipo}: la voce ${i} era ${numeri(p.elementi)[i]} e adesso è ${v}`));
  }
});

test('nome e adesivo seguono la foto, il dialogo resta sulla pagina', () => {
  const p = scena(4000, 3000), q = conCornice(p, foto(p).id, corniceBase('polaroid')), a = foto(p), b = foto(q), su = (e: Elemento, f: ElFoto): [number, number] => [(e.x - f.x) / f.w, (e.y - f.y) / f.h];
  for (const tipo of ['etichetta', 'adesivo'] as const) { const x = p.elementi.find((e) => e.tipo === tipo)!, y = q.elementi.find((e) => e.tipo === tipo)!; su(x, a).forEach((v, i) => assert.ok(Math.abs(v - su(y, b)[i]!) < 1e-6, tipo)); assert.ok(y.scala < x.scala); }
  assert.deepEqual(q.elementi.find((e) => e.tipo === 'dialogo'), p.elementi.find((e) => e.tipo === 'dialogo'));
});

test('passare da una cornice all’altra non accumula errori, e lo spessore si può cambiare', () => {
  const p = scena(4000, 3000), id = foto(p).id; let q = p; for (const tipo of [...FUORI, ...FUORI]) q = conCornice(q, id, cambiaTipo(foto(q).cornice, tipo)); const diretta = conCornice(p, id, corniceBase('fumetto'));
  numeri(q.elementi).forEach((v, i) => assert.ok(Math.abs(v - numeri(diretta.elementi)[i]!) < 0.05));
  const larga = conCornice(q, id, { ...foto(q).cornice, tipo: 'cartolina', spessore: 90 }); assert.ok(incorniciata(larga, foto(larga))); assert.ok(foto(larga).w < foto(q).w);
});

test('il filo sottile resta dentro la foto, che non si muove', () => { const p = scena(4000, 3000), q = conCornice(p, foto(p).id, cambiaTipo(foto(p).cornice, 'sottile')); assert.deepEqual({ ...foto(q), cornice: null }, { ...foto(p), cornice: null }); assert.equal(q.sfondo.tipo, 'colore'); });

test('una foto appoggiata sulla pagina, o spostata a mano, cambia cornice senza muoversi', () => {
  const p = scena(4000, 3000), libera = creaFoto({ risorsa: 'foto-zzzzzzzz1234', x: 400, y: 300, w: 300, h: 200, rot: 4 }), con: Pagina = { ...p, elementi: [...p.elementi, libera] }, q = conCornice(con, libera.id, corniceBase('polaroid')); assert.deepEqual(q.elementi.at(-1), { ...libera, cornice: corniceBase('polaroid') }); assert.deepEqual(q.elementi.slice(0, -1), p.elementi);
  const r = conCornice(p, foto(p).id, corniceBase('polaroid')), mossa: Pagina = { ...r, elementi: r.elementi.map((e) => (e.tipo === 'foto' ? { ...e, x: e.x + 90, rot: 3 } : e)) }, z = conCornice(mossa, foto(p).id, corniceBase('cartolina')); assert.deepEqual([foto(z).x, foto(z).rot, foto(z).w], [foto(mossa).x, 3, foto(mossa).w]);
});

test('cambiando formato o ritaglio la cornice resta intera e visibile', () => {
  const p = scena(4000, 3000), q = conCornice(p, foto(p).id, corniceBase('polaroid'));
  for (const n of [cambiaFormato(q, 9 / 16, 'riempi'), cambiaFormato(q, 16 / 9, 'contieni'), modificaRitaglio(q, foto(q), { ritaglio: { x: 0.2, y: 0.1, w: 0.5, h: 0.8 } }), modificaRitaglio(q, foto(q), { giri: 1 })]) { assert.equal(foto(n).cornice.tipo, 'polaroid'); assert.ok(incorniciata(n, foto(n))); const r = ingombroFoto(foto(n)); assert.ok(foto(n).x + r.x > 0 && foto(n).y + r.y > 0 && foto(n).x + r.x + r.w < n.w && foto(n).y + r.y + r.h < n.h); }
});

test('uno sfondo scelto da chi usa l’app non cambia, e uno stile incollato porta la cornice al suo posto', () => {
  const p = scena(4000, 3000), rosa: Pagina = { ...p, sfondo: { ...p.sfondo, colore: '#ff88aa' } }; assert.equal(conCornice(rosa, foto(p).id, corniceBase('polaroid')).sfondo.colore, '#ff88aa');
  const s = copiaStile(creaFoto({ cornice: corniceBase('cartolina') })), q = incollaSu(p, [foto(p).id], s, ['cornice']); assert.ok(incorniciata(q, foto(q))); assert.equal(foto(q).cornice.tipo, 'cartolina'); assert.deepEqual(foto(q).regolazioni, foto(p).regolazioni);
});
