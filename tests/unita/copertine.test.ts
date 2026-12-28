// Le copertine scelte tutte insieme trovano il loro gioco dal nome del file.
import assert from 'node:assert/strict';
import test from 'node:test';
import { raggruppa } from '../../src/dati/collezione.ts';
import { abbinaCopertine, paroleTitolo } from '../../src/dati/copertine.ts';
import type { Copia, Franchise, Gioco } from '../../src/dati/tipi-dati.ts';
import { CATALOGO } from '../../src/modelli/catalogo.ts';

const giochi = [...CATALOGO.map((g) => ({ id: g.chiave, titolo: g.titolo, madreId: g.madre ?? null })), { id: 'altro', titolo: 'Il viaggio di Nina', madreId: null }, { id: 'senza', titolo: '!!!', madreId: null }];
const uno = (nome: string): string | null => abbinaCopertine([nome], giochi)[0]!;

test('i nomi che si trovano in giro portano al gioco giusto', () => {
  for (const [nome, chiave] of [
    ['Life is Strange.jpg', 'lis1'], ['life-is-strange-cover-ps4.png', 'lis1'], ['LifeIsStrange_boxart.webp', 'lis1'], ['Life is Strange 2.jpg', 'lis2'], ['lis2_600x900.png', 'lis2'], ['LiS 2 cover.jpg', 'lis2'], ['before the storm.png', 'bts'], ['Life_is_Strange_Before_the_Storm_Cover_Art.jpg', 'bts'], ['bts.jpg', 'bts'],
    ['True Colors (PS5).jpg', 'truecolors'], ['life-is-strange-true-colors-wavelengths.jpg', 'wavelengths'], ['captain spirit.jpeg', 'spirit'], ['lis remastered collection.png', 'remastered'], ['Double Exposure key art.jpg', 'doubleexposure'], ['copertina il viaggio di nina.png', 'altro'],
  ] as const) assert.equal(uno(nome), chiave, nome);
});
test('un nome che non dice niente resta da scegliere a mano', () => { for (const nome of ['IMG_20260714_183000.jpg', 'cover.png', 'Screenshot 2026-12-27 230512.png', 'gatto.jpg', 'immagine incollata.png', '']) assert.equal(uno(nome), null, nome); });
test('ogni gioco prende un file solo, e chi somiglia di più vince', () => {
  assert.deepEqual(abbinaCopertine(['Life is Strange 2.jpg', 'Life is Strange.jpg', 'life is strange (1).jpg'], giochi).slice(0, 2), ['lis2', 'lis1']); const l = abbinaCopertine(giochi.map((g) => `${g.titolo}.png`), giochi); assert.deepEqual(l.slice(0, -1), giochi.slice(0, -1).map((g) => g.id)); assert.equal(l.at(-1), null);
  assert.deepEqual(paroleTitolo('Final Quest VII'), ['quest', '7']); assert.deepEqual(paroleTitolo('L’été'), ['lete']);
});
test('i gruppi: per serie, per stato, per piattaforma', () => {
  const g = (id: string, franchiseId: string, stato: Gioco['progresso']['stato'], x: Partial<Gioco> = {}): Gioco => ({ id, franchiseId, titolo: id, desiderato: false, progresso: { stato, inizio: '', fine: '', ultima: '', note: '' }, ...x }) as Gioco, l = [g('a', 'x', 'in-corso'), g('b', 'y', 'completato'), g('c', 'x', 'non-iniziato', { desiderato: true }), g('d', 'x', 'completato-100')], serie = [{ id: 'x', nome: 'Una', colore: '#fff' }, { id: 'y', nome: 'Due', colore: '#000' }] as Franchise[], c = (giocoId: string, piattaforma: string): Copia => ({ id: giocoId + piattaforma, giocoId, piattaforma, formato: 'fisico' }) as Copia, copie = [c('a', 'PC'), c('a', 'PlayStation 4'), c('b', 'PC')];
  const nomi = (per: 'serie' | 'stato' | 'piattaforma' | 'niente'): [string, string][] => raggruppa(l, per, copie, serie).map((q) => [q.nome, q.l.map((z) => z.id).join('')]);
  assert.deepEqual(nomi('serie'), [['Una', 'acd'], ['Due', 'b']]); assert.deepEqual(nomi('niente'), [['', 'abcd']]); assert.deepEqual(nomi('stato'), [['In corso', 'a'], ['Non iniziato', 'c'], ['Completato', 'b'], ['Completato al 100%', 'd']]); assert.deepEqual(nomi('piattaforma'), [['PC', 'ab'], ['PlayStation 4', 'a'], ['Nei desideri', 'c'], ['Non posseduto', 'd']]);
});
