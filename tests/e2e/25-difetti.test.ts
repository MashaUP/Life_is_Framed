// I difetti trovati usando l'app, uno per uno. Ognuna di queste prove fallisce sulla versione pubblicata che lo aveva (1.5.0 o 1.6.1): WWW=<la sua cartella www> node --test tests/e2e/25-difetti.test.ts
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { Locator, Page } from 'playwright-core';
import { avvia, CON_LE_DITA, dita, finche, foglio, FOTO, importa, pulita, ripristina, scheda, stato, sulla, tabella, trova, vai, type Prova, type Scheda } from './aiuti.ts';

let v: Prova; const progetti = (p: Page): Promise<{ id: string; titolo: string; miniatura: string | null }[]> => tabella(p, 'progetti'), vista = async (l: Locator): Promise<{ x: number; y: number; w: number; h: number }> => { const r = await l.boundingBox(); assert.ok(r, 'non si vede'); return { x: r.x, y: r.y, w: r.width, h: r.height }; };
const siCoprono = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): number => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
/** Un telefono con i dati del backup pieno: diciotto progetti, una storia, una foto con il suo soggetto. */
const telefono = async (w = 412, h = 892): Promise<Scheda> => { const s = await scheda(v, { w, h, tocco: true }); await ripristina(s.p); return s; };

describe('i difetti della 1.5.0', { concurrency: false }, () => {
  before(async () => { v = await avvia(); });
  after(async () => { await v.chiudi(); });

  it('quattro eliminazioni di fila, due con lo stesso titolo: «Annulla» le rimette tutte', async () => {
    const s = await telefono(), { p } = s; await vai(p, '/editor'); await p.locator('.stampa').first().waitFor(); const prima = (await progetti(p)).map((x) => x.id).sort();
    // Due progetti con lo stesso nome, uno accanto all'altro
    await p.evaluate(() => new Promise<void>((si) => { const r = indexedDB.open('life-is-framed'); r.onsuccess = () => { const t = r.result.transaction('progetti', 'readwrite'), o = t.objectStore('progetti'), q = o.getAll(); q.onsuccess = () => { for (const x of (q.result as { titolo: string; modificato: number }[]).sort((a, b) => b.modificato - a.modificato).slice(0, 2)) o.put({ ...x, titolo: 'Uguale' }); }; t.oncomplete = () => si(); }; })); await p.reload(); await vai(p, '/editor'); await p.locator('.stampa').first().waitFor();
    for (let i = 0; i < 4; i++) { const n = (await progetti(p)).length; await p.locator('.stampa').first().getByRole('button', { name: /^Elimina «/ }).tap(); await p.waitForTimeout(200); const si = p.locator('dialog[open]').getByRole('button', { name: 'Elimina', exact: true }); if (await si.count()) await si.tap(); /* la 1.5.0 chiedeva conferma */ await finche(() => progetti(p), (l) => l.length === n - 1, `eliminato ${i + 1}`); }
    // Dopo tre secondi, quando sulla 1.5.0 il primo «Annulla» è già sparito
    await p.waitForTimeout(3000); for (let giri = 0; giri < 6 && await p.locator('.avviso').getByRole('button', { name: /^Annulla/ }).count(); giri++) { await p.locator('.avviso').getByRole('button', { name: /^Annulla/ }).first().tap(); await p.waitForTimeout(500); }
    assert.deepEqual((await progetti(p)).map((x) => x.id).sort(), prima); pulita(s); await s.c.close();
  });

  it('sul telefono il progetto si elimina anche da dentro l’editor, e «Annulla» lo rimette', async () => {
    const s = await telefono(), { p } = s; await vai(p, '/editor'); await p.locator('.stampa .foglio').first().tap(); await p.waitForSelector('.tela-pagina'); await p.waitForTimeout(500); const n = (await progetti(p)).length;
    await p.locator('.barra').getByRole('button', { name: 'Altro', exact: true }).tap(); await p.getByRole('menuitem', { name: 'Elimina il progetto' }).tap({ timeout: 4000 }); await finche(() => progetti(p), (l) => l.length === n - 1, 'eliminato'); await p.locator('.stampa, .stanza').first().waitFor(); await p.locator('.avviso').getByRole('button', { name: 'Annulla' }).tap(); await finche(() => progetti(p), (l) => l.length === n, 'rimesso'); pulita(s); await s.c.close();
  });

  it('sul telefono i menu non parlano di tasti che non ci sono', async () => {
    const s = await telefono(), { p } = s; await vai(p, '/editor'); await p.locator('.stampa .foglio').first().tap(); await p.waitForSelector('.tela-pagina'); await p.waitForTimeout(400); await p.locator('.barra').getByRole('button', { name: 'Altro', exact: true }).tap(); await p.getByRole('menuitem').first().waitFor(); const voci = await p.getByRole('menuitem').allInnerTexts(); assert.ok(voci.length > 4); assert.deepEqual(voci.filter((x) => /Ctrl|Maiusc|Shift|Alt\+|F\d/.test(x)), []); await s.c.close();
  });

  it('«Annulla» dice che cosa ha annullato', async () => {
    const s = await scheda(v, { w: 1280, h: 800 }), { p } = s; await importa(p, FOTO('gatto')); await p.getByRole('button', { name: 'Atmosfera', exact: true }).first().click(); await p.locator('.cassetto .preset button', { hasText: 'Tempesta' }).click(); await finche(() => stato(p), (x) => x.puoAnnullare, 'atmosfera messa'); await p.keyboard.press('Control+z'); await p.getByText(/^Annullato: ./).first().waitFor({ timeout: 4000 }); await p.keyboard.press('Control+y'); await p.getByText(/^(Rifatto|Ripetuto): ./).first().waitFor({ timeout: 4000 }); pulita(s); await s.c.close();
  });

  it('telefono di lato con un cassetto aperto: la foto resta grande abbastanza da lavorarci', async () => {
    const s = await telefono(780, 360), { p } = s; await vai(p, '/editor'); await p.locator('.stampa .foglio').first().tap(); await p.waitForSelector('.tela-pagina'); await p.waitForTimeout(500); await p.locator('.cassettiera').getByRole('button', { name: 'Atmosfera', exact: true }).tap(); await p.locator('.foglio-basso, .cassetto').first().waitFor(); await p.waitForTimeout(500);
    const r = await foglio(p); assert.ok(r.w >= 200 && r.h >= 130, `la foto è ${Math.round(r.w)}×${Math.round(r.h)}`); await s.c.close();
  });

  it('telefono di lato: nella Home le scritte della scrivania non coprono i pulsanti', async () => {
    const s = await telefono(892, 412), { p } = s; await vai(p, '/'); await p.locator('.stanza').waitFor(); await p.waitForTimeout(900);
    const scritte = await p.evaluate(() => { const w = window as unknown as { __lifStanza: { pagina: { w: number; h: number; elementi: { tipo: string; soggetto: string | null }[] }; misura: (e: unknown, p: unknown) => { x: number; y: number; w: number; h: number } } }, { pagina, misura } = w.__lifStanza, c = document.querySelector('.veduta')!.getBoundingClientRect(), k = c.width / pagina.w; return pagina.elementi.filter((e) => (e.tipo === 'etichetta' || e.tipo === 'prompt') && e.soggetto === 'camera').map((e) => { const r = misura({ ...e, frecciaVisibile: false }, pagina); return { x: c.x + r.x * k, y: c.y + r.y * k, w: r.w * k, h: r.h * k }; }); });
    assert.equal(scritte.length, 2); const pulsanti = p.locator('.benvenuto .p:visible'); assert.ok(await pulsanti.count() >= 2); for (let i = 0; i < await pulsanti.count(); i++) { const b = await vista(pulsanti.nth(i)); for (const q of scritte) assert.ok(siCoprono(b, q) < b.w * b.h * 0.06, `una scritta copre «${(await pulsanti.nth(i).innerText()).trim()}»`); }
    await s.c.close();
  });

  it('nella striscia di una storia le scene si spostano anche con il dito', { skip: !CON_LE_DITA }, async () => {
    const s = await telefono(), { p } = s, storia = (await tabella<{ id: string; tipo: string; pagine: { id: string }[] }>(p, 'progetti')).find((x) => x.tipo === 'storia' && x.pagine.length > 2)!; assert.ok(storia); await vai(p, `/progetto/${storia.id}`); await p.waitForSelector('.tela-pagina'); await p.waitForTimeout(600);
    const d = await dita(p), scene = p.locator('.striscia li'), ordine = async (): Promise<string[]> => (await tabella<{ id: string; pagine: { id: string }[] }>(p, 'progetti')).find((x) => x.id === storia.id)!.pagine.map((q) => q.id), prima = await ordine(); await scene.first().waitFor(); const a = await vista(scene.nth(0)), b = await vista(scene.nth(1));
    await d.trascina([a.x + a.w / 2, a.y + a.h / 2], [b.x + b.w * 0.9, b.y + b.h / 2], { prima: 700, passi: 14 }); await finche(ordine, (l) => l.join() !== prima.join(), 'scene spostate', 5000); assert.deepEqual([...await ordine()].sort(), [...prima].sort()); await s.c.close();
  });

  it('nel Montaggio le maniglie si prendono con il dito', async () => {
    const s = await telefono(), { p } = s, storia = (await tabella<{ id: string; tipo: string }>(p, 'progetti')).find((x) => x.tipo === 'storia')!; await vai(p, `/progetto/${storia.id}`); await p.waitForSelector('.tela-pagina'); await p.waitForTimeout(500); await p.getByRole('button', { name: 'Montaggio', exact: true }).first().tap(); const w = p.locator('dialog[data-nome=montaggio]'); await w.locator('.scena-tempo').first().waitFor(); await p.waitForTimeout(500); await w.locator('.scena-tempo').first().tap(); await p.waitForTimeout(300);
    const larghe = await w.locator('.pista-scene .bordo').evaluateAll((l) => l.map((e) => e.getBoundingClientRect().width).filter((x) => x > 0)); assert.ok(larghe.length > 0, 'le maniglie ci sono'); assert.ok(Math.min(...larghe) >= 20, `la più stretta è ${Math.min(...larghe)} px`); await s.c.close();
  });

  it('dopo aver trascinato in fretta sulla scena, il primo tocco su un pulsante vale', { skip: !CON_LE_DITA }, async () => {
    const s = await telefono(), { p } = s; await vai(p, '/editor'); await p.locator('.stampa .foglio').first().tap(); await p.waitForSelector('.tela-pagina'); await p.waitForTimeout(700); const d = await dita(p), altro = p.locator('.barra').getByRole('button', { name: 'Altro', exact: true });
    // Tre volte, perché basta che si perda una volta sola: un colpo veloce, e subito dopo un tocco
    for (let i = 0; i < 3; i++) { const r = await foglio(p); await d.trascina([r.x + r.w * 0.12, r.y + r.h * 0.12], [r.x + r.w * 0.88, r.y + r.h * 0.16], { passi: 5, ms: 5 }); await altro.tap(); await p.getByRole('menuitem').first().waitFor({ timeout: 1500 }).catch(() => assert.fail(`il tocco ${i + 1} si è perso`)); await p.keyboard.press('Escape'); await p.getByRole('menuitem').first().waitFor({ state: 'detached' }); await p.waitForTimeout(1200); } await s.c.close();
  });

  it('una scheda scelta resta grande com’era, anche dopo aver aperto l’editor', async () => {
    const s = await scheda(v, { w: 1280, h: 800 }), { p } = s; await importa(p, FOTO('gatto')); await sulla(p, [0.1, 0.05], [0.95, 0.95]); await finche(() => stato(p), (x) => trova(x, 'soggetto').length === 1 && x.salvataggio === 'salvato', 'pronto', 25_000); await vai(p, '/editor'); const scheda1 = p.locator('.stampa').first(); await scheda1.waitFor(); await p.getByRole('button', { name: 'Seleziona', exact: true }).click(); await p.waitForTimeout(200); const prima = await vista(scheda1); await scheda1.click(); await p.waitForTimeout(300); const dopo = await vista(scheda1); assert.ok(Math.abs(dopo.w - prima.w) < 4 && dopo.h > prima.h * 0.8, `da ${Math.round(prima.w)}×${Math.round(prima.h)} a ${Math.round(dopo.w)}×${Math.round(dopo.h)}`); pulita(s); await s.c.close();
  });
});

describe('i difetti della 1.6.1', { concurrency: false }, () => {
  before(async () => { v = await avvia(); });
  after(async () => { await v.chiudi(); });
  /** Un archivio che ci mette un po' a rispondere: molte foto, o un telefono affaticato. Prima di ogni lettura se ne fanno altre a vuoto. */
  const archivioLento = (p: Page): Promise<void> => p.evaluate(() => { for (const nome of ['getAll', 'openCursor'] as const) { const legge = IDBObjectStore.prototype[nome] as (...a: unknown[]) => IDBRequest; (IDBObjectStore.prototype as unknown as Record<string, unknown>)[nome] = function (this: IDBObjectStore, ...a: unknown[]): IDBRequest { for (let i = 0; i < 1200; i++) this.count(); return legge.apply(this, a); }; } });
  const righe = (p: Page): Locator => p.getByRole('listbox', { name: 'Risultati' }).getByRole('option'), lente = (p: Page): Promise<void> => p.getByRole('button', { name: 'Cerca ovunque' }).tap();

  it('nella ricerca nessuna riga si sposta mentre l’archivio si legge: chi tocca apre ciò che ha toccato', async () => {
    const s = await telefono(), { p } = s; await vai(p, '/'); await archivioLento(p); await lente(p); await p.evaluate(() => {
      const w = window as unknown as { __elenchi: string[][] }; w.__elenchi = []; const guarda = (): void => { if (!(document.querySelector('.comando input') as HTMLInputElement | null)?.value) return; const l = [...document.querySelectorAll('#voci-comando > li')].map((e) => e.textContent ?? ''); if (l.join() !== w.__elenchi.at(-1)?.join()) w.__elenchi.push(l); }; new MutationObserver(guarda).observe(document.body, { subtree: true, childList: true, characterData: true });
    });
    await p.locator('dialog[open]').getByRole('combobox').fill('molo'); await righe(p).filter({ hasText: 'Fino in fondo al molo' }).waitFor(); await righe(p).filter({ hasText: 'Chiedi all’assistente: «molo»' }).waitFor(); await p.waitForTimeout(500);
    const elenchi = await p.evaluate(() => (window as unknown as { __elenchi: string[][] }).__elenchi), tutto = elenchi.at(-1)!; assert.ok(tutto.length > 2, tutto.join()); for (const l of elenchi) assert.deepEqual(l, tutto.slice(0, l.length), 'l’elenco cresce solo in fondo'); await p.keyboard.press('Escape');
    // Invio premuto senza aspettare: si apre il primo risultato vero, non l'assistente
    await vai(p, '/collezione'); await lente(p); await p.locator('dialog[open]').getByRole('combobox').fill('molo'); await p.keyboard.press('Enter'); await finche(() => p.evaluate(() => location.hash), (h) => h.startsWith('#/diario/pagine/'), 'la pagina di diario'); assert.equal(await p.locator('.foglio-ai').count(), 0); pulita(s); await s.c.close();
  });

  it('un colpetto di due dita e due tocchi di fila valgono anche mentre il telefono è occupato a disegnare', { skip: !CON_LE_DITA }, async () => {
    const s = await telefono(), { p } = s; await vai(p, '/'); await importa(p, FOTO('procione')); if (await p.locator('.foglio-basso .fatto').count()) await p.locator('.foglio-basso .fatto').tap(); const d = await dita(p), dentro = (): Promise<{ zoom: number; testi: number }> => p.evaluate(() => { const { ed } = (window as unknown as { __lif: { ed: { stato: { vista: { zoom: number } }; pagina: { elementi: { tipo: string }[] } } } }).__lif; return { zoom: ed.stato.vista.zoom, testi: ed.pagina.elementi.filter((e) => e.tipo === 'testo').length }; });
    /** Al prossimo evento la pagina si ferma per mezzo secondo, come quando ridisegna una scena pesante. */
    const occupata = (quando: string): Promise<void> => p.evaluate((quando) => { addEventListener(quando, () => setTimeout(() => { const fine = performance.now() + 500; while (performance.now() < fine) { /* disegna */ } }), { once: true, capture: true }); }, quando);
    await p.locator('.cassettiera').getByRole('button', { name: 'Testo', exact: true }).tap(); await p.locator('.foglio-basso').getByRole('button', { name: 'Aggiungi «Testo»', exact: true }).tap(); await finche(dentro, (x) => x.testi === 1, 'testo messo'); if (await p.locator('.foglio-basso .fatto').count()) await p.locator('.foglio-basso .fatto').tap(); await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    const r = await foglio(p); await occupata('pointerdown'); await d.colpo([r.x + r.w * 0.2, r.y + r.h * 0.15], [r.x + r.w * 0.8, r.y + r.h * 0.15]); await finche(dentro, (x) => x.testi === 0, 'due dita annullano', 4000);
    const { zoom } = await dentro(); await p.waitForTimeout(500); await occupata('pointerup'); await d.doppio([r.x + r.w * 0.12, r.y + r.h * 0.14]); await finche(dentro, (x) => x.zoom > zoom * 2, 'due tocchi avvicinano', 4000); pulita(s); await s.c.close();
  });

  it('due dita intorno a un elemento piccolo ingrandiscono lui, non la scena', { skip: !CON_LE_DITA }, async () => {
    const s = await telefono(), { p } = s; await vai(p, '/'); await importa(p, FOTO('procione')); if (await p.locator('.foglio-basso .fatto').count()) await p.locator('.foglio-basso .fatto').tap(); const d = await dita(p); await p.locator('.cassettiera').getByRole('button', { name: 'Testo', exact: true }).tap(); await p.locator('.foglio-basso').getByRole('button', { name: 'Aggiungi «Testo»', exact: true }).tap(); await finche(() => stato(p), (x) => trova(x, 'testo').length === 1, 'testo messo'); if (await p.locator('.foglio-basso .fatto').count()) await p.locator('.foglio-basso .fatto').tap(); await p.waitForTimeout(400);
    // Rimpicciolito con due dita, com'è naturale: resta scelto, largo meno di quanto stanno lontane le dita quando lo si riprende
    const testo = async (): Promise<{ scala: number; x: number; y: number }> => trova(await stato(p), 'testo')[0]! as unknown as { scala: number; x: number; y: number }, scena = (): Promise<{ zoom: number; w: number; h: number; scelti: number }> => p.evaluate(() => { const { ed } = (window as unknown as { __lif: { ed: { stato: { vista: { zoom: number }; scelti: string[] }; pagina: { w: number; h: number } } } }).__lif; return { zoom: ed.stato.vista.zoom, w: ed.pagina.w, h: ed.pagina.h, scelti: ed.stato.scelti.length }; }), mezzo = async (): Promise<[number, number]> => { const r = await foglio(p), t = await testo(), q = await scena(); return [r.x + (r.w * t.x) / q.w, r.y + (r.h * t.y) / q.h]; };
    assert.equal((await scena()).scelti, 1); await d.pizzico(await mezzo(), 110, 40); const piccolo = await testo(), prima = await scena(); assert.ok(piccolo.scala < 0.6, `scala ${piccolo.scala}`); await d.pizzico(await mezzo(), 90, 180); const dopo = await scena(); assert.ok((await testo()).scala > piccolo.scala * 1.4, `il testo passa da ${piccolo.scala} a ${(await testo()).scala}`); assert.ok(Math.abs(dopo.zoom - prima.zoom) < 0.001, `la scena passa da ${prima.zoom} a ${dopo.zoom}`); assert.equal(dopo.scelti, 1, 'resta scelto'); pulita(s); await s.c.close();
  });
});
