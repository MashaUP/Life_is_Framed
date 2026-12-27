// Eliminare si vede e si raggiunge: accanto all'elemento, nei livelli, sulle schede dei progetti, nella linea del tempo. E per un po' si può sempre tornare indietro.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { Locator, Page } from 'playwright-core';
import { avvia, finche, foglio, FOTO, importa, pulita, ripristina, scheda, stato, trova, vai, type Prova, type Scheda } from './aiuti.ts';

let v: Prova, s: Scheda;
const P = (): Page => s.p, bott = (n: string | RegExp): Locator => P().getByRole('button', typeof n === 'string' ? { name: n, exact: true } : { name: n }), conferma = (): Promise<void> => P().locator('dialog[open]').getByRole('button', { name: 'Elimina', exact: true }).click(), annulla = (): Promise<void> => P().locator('.avviso').getByRole('button', { name: 'Annulla' }).last().click();
before(async () => { v = await avvia(); });
after(async () => { await v.chiudi(); });

describe('nell’editor', { concurrency: false }, () => {
  before(async () => { s = await scheda(v); await importa(P(), FOTO('caffe')); });
  after(async () => { await s.c.close(); });
  const comandi = (): Locator => P().locator('.volante');

  it('accanto a ciò che è scelto c’è un cestino: lo toglie, e «Annulla» lo rimette', async () => {
    assert.equal(await comandi().isVisible(), false, 'senza niente di scelto non c’è'); await P().locator('.cassettiera').getByRole('button', { name: 'Adesivi', exact: true }).click(); await bott(/^Aggiungi «Cuore»/).click(); const e = (await finche(() => stato(P()), (x) => trova(x, 'adesivo').length === 1, 'adesivo'))!; await comandi().waitFor();
    const q = (await comandi().boundingBox())!, a = trova(e, 'adesivo')[0]! as unknown as { x: number; y: number; w: number; h: number; scala: number }, r = await foglio(P()), k = await P().evaluate(() => (window as unknown as { __lif: { ed: { stato: { vista: { zoom: number } } } } }).__lif.ed.stato.vista.zoom), bordo = r.x + (a.x + (a.w * a.scala) / 2) * k, alto = r.y + (a.y - (a.h * a.scala) / 2) * k;
    assert.ok(Math.abs(q.x - bordo) < 60 && Math.abs(q.y - alto) < 60, `i comandi stanno accanto: ${JSON.stringify({ q, bordo, alto })}`);
    await bott('Elimina «Cuore»').click(); await finche(() => stato(P()), (x) => trova(x, 'adesivo').length === 0, 'eliminato'); assert.equal(await comandi().isVisible(), false); await annulla(); await finche(() => stato(P()), (x) => trova(x, 'adesivo').length === 1, 'rimesso');
  });
  it('segue l’elemento e sparisce mentre lo si trascina', async () => {
    const r = await foglio(P()), a = trova(await stato(P()), 'adesivo')[0]! as unknown as { x: number; y: number }, k = await P().evaluate(() => (window as unknown as { __lif: { ed: { stato: { vista: { zoom: number } } } } }).__lif.ed.stato.vista.zoom), x = r.x + a.x * k, y = r.y + a.y * k; await P().mouse.click(x, y); await comandi().waitFor(); const prima = (await comandi().boundingBox())!;
    await P().mouse.move(x, y); await P().mouse.down(); await P().mouse.move(x - 60, y + 40, { steps: 6 }); await finche(() => comandi().isVisible(), (z) => !z, 'nascosto durante il gesto'); await P().mouse.up(); await comandi().waitFor(); const dopo = (await comandi().boundingBox())!; assert.ok(Math.abs(dopo.x - prima.x + 60) < 14 && Math.abs(dopo.y - prima.y - 40) < 14, JSON.stringify([prima, dopo]));
  });
  it('ogni livello ha il suo cestino', async () => {
    await P().keyboard.press('Escape'); await P().getByRole('tab', { name: 'Livelli' }).or(bott('Livelli')).first().click(); await P().locator('.livelli').getByRole('button', { name: 'Elimina «Cuore»' }).click(); await finche(() => stato(P()), (x) => trova(x, 'adesivo').length === 0, 'eliminato dai livelli'); await annulla(); await finche(() => stato(P()), (x) => trova(x, 'adesivo').length === 1, 'rimesso');
  });
  it('dal menu si elimina il progetto aperto, e «Annulla» lo rimette com’era', async () => {
    await P().getByLabel('Titolo del progetto').fill('Da buttare'); await P().keyboard.press('Enter'); await P().locator('.barra').getByRole('button', { name: /^Altro|menu|Menu/ }).last().click(); await P().getByRole('menuitem', { name: 'Elimina il progetto' }).click(); await conferma(); await finche(() => P().evaluate(() => location.hash), (h) => h === '#/editor', 'si torna ai progetti');
    await P().waitForTimeout(500); assert.equal(await bott('Elimina «Da buttare»').count(), 0); await annulla(); await bott('Elimina «Da buttare»').waitFor(); await P().getByRole('link', { name: 'Apri «Da buttare»' }).click(); await P().waitForSelector('.tela-pagina'); assert.equal(trova(await stato(P()), 'adesivo').length, 1, 'con tutto quello che c’era sopra'); pulita(s);
  });
});

describe('progetti e linea del tempo', { concurrency: false }, () => {
  before(async () => { s = await scheda(v); await ripristina(P()); });
  after(async () => { await s.c.close(); });
  const quanti = (): Promise<number> => P().locator('.stampa').count();

  it('ogni progetto ha il suo cestino', async () => {
    await vai(P(), '/editor'); await P().locator('.stampa').first().waitFor(); const n = await quanti(); await bott('Elimina «Pausa caffè»').click(); await conferma(); await finche(quanti, (x) => x === n - 1, 'uno in meno'); await annulla(); await finche(quanti, (x) => x === n, 'di nuovo tutti');
  });
  it('se ne scelgono più di uno: si eliminano o si archiviano insieme', async () => {
    const n = await quanti(); await bott('Seleziona').click(); await bott('Scegli «Pausa caffè»').click(); await bott('Scegli «La parete»').click(); await P().getByRole('toolbar', { name: 'Azioni su ciò che hai scelto' }).getByText('2 scelti').waitFor(); await P().locator('.barra-scelta').getByRole('button', { name: 'Elimina' }).click(); await conferma(); await finche(quanti, (x) => x === n - 2, 'due in meno'); await annulla(); await finche(quanti, (x) => x === n, 'di nuovo tutti');
    await bott('Seleziona').click(); await bott('Scegli «Pausa caffè»').click(); await bott('Metti in archivio').click(); await finche(quanti, (x) => x === n - 1, 'archiviato'); await vai(P(), '/'); await P().locator('.stampa').first().waitFor(); assert.equal(await P().getByText('Pausa caffè', { exact: true }).count(), 0, 'la Home non mostra gli archiviati');
    await vai(P(), '/editor'); await bott('In archivio').click(); await finche(quanti, (x) => x === 1, 'solo l’archiviato'); await bott('Azioni su «Pausa caffè»').click(); await P().getByRole('menuitem', { name: 'Togli dall’archivio' }).click(); await bott('Tutti').click(); await finche(quanti, (x) => x === n, 'tornato');
  });
  it('dalla linea del tempo si elimina una voce, o tante insieme', async () => {
    await vai(P(), '/diario/linea'); const voci = (): Promise<number> => P().locator('.voce-linea').count(); await P().locator('.voce-linea').first().waitFor(); const n = await voci(); await bott('Elimina «Concerto in piazza»').click(); await conferma(); await finche(voci, (x) => x === n - 1, 'una in meno'); await annulla(); await finche(voci, (x) => x === n, 'di nuovo');
    await bott('Seleziona').click(); await P().locator('.voce-linea').filter({ hasText: 'Concerto in piazza' }).getByRole('button').first().click(); await P().locator('.voce-linea').filter({ hasText: 'Un incontro' }).getByRole('button').first().click(); await P().locator('.barra-scelta').getByRole('button', { name: 'Elimina' }).click(); await P().locator('dialog[open]').getByText('c’è un progetto').waitFor(); await conferma(); await finche(voci, (x) => x === n - 2, 'due in meno');
    await vai(P(), '/editor'); await P().locator('.stampa').first().waitFor(); assert.equal(await bott('Elimina «Un incontro»').count(), 0, 'il progetto non c’è più nemmeno in Editor'); await annulla(); await bott('Elimina «Un incontro»').waitFor();
  });
  it('anche le pagine del diario hanno titolo e descrizione', async () => { await vai(P(), '/diario/pagine'); await P().getByRole('heading', { level: 1, name: 'Pagine' }).waitFor(); assert.ok(((await P().locator('.testata p').textContent()) ?? '').length > 20); pulita(s); });
});
