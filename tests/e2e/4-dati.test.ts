// Dati al sicuro: backup, ripristino, conflitti tra schede, chiusure improvvise, spazio finito, file sbagliati, Libreria e Impostazioni.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, afterEach, before, describe, it } from 'node:test';
import { creaZip, leggiZip } from '../../src/dati/zip.ts';
import { avvia, PIENO, finche, FOTO, importa, pulita, RADICE, ripristina, scarica, scegliFile, scheda, seCade, stato, sulla, tabella, trova, vai, type Prova, type Scheda } from './aiuti.ts';

let v: Prova, s: Scheda, copia = '';
const P = (): Scheda['p'] => s.p, bott = (n: string | RegExp, p = P()): ReturnType<Scheda['p']['getByRole']> => p.getByRole('button', { name: n, exact: typeof n === 'string' }), dentro = (p = P()): ReturnType<Scheda['p']['locator']> => p.locator('dialog[open]');
const conta = (t: string, p = P()): Promise<number> => p.evaluate((n) => new Promise((si) => { const r = indexedDB.open('life-is-framed'); r.onsuccess = () => { const q = r.result.transaction(n).objectStore(n).count(); q.onsuccess = () => si(q.result); }; }), t);
/** Tutto l'archivio, immagini comprese (come impronte): serve a confrontare prima e dopo. */
const archivio = (p = P()): Promise<Record<string, unknown[]>> => p.evaluate(async () => { const db = await new Promise<IDBDatabase>((si) => { const r = indexedDB.open('life-is-framed'); r.onsuccess = () => si(r.result); }), o: Record<string, unknown[]> = {}, bytes = async (b: Blob): Promise<string> => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await b.arrayBuffer()))].map((x) => x.toString(16)).join(''); for (const n of db.objectStoreNames) { if (n === 'valori' || n === 'versioni') continue; const l = await new Promise<Record<string, unknown>[]>((si) => { const q = db.transaction(n).objectStore(n).getAll(); q.onsuccess = () => si(q.result as Record<string, unknown>[]); }); o[n] = await Promise.all(l.map(async (r) => ({ ...r, ...(r.blob instanceof Blob ? { blob: await bytes(r.blob) } : {}), ...(r.mini instanceof Blob ? { mini: await bytes(r.mini) } : {}) }))); } return JSON.parse(JSON.stringify(o)); });
let prima: Record<string, unknown[]> = {};
const apriFile = async (p: Scheda['p'], b: ReturnType<Scheda['p']['getByRole']>, f: Parameters<typeof scegliFile>[2]): Promise<void> => { await scegliFile(p, b, f); };

describe('dati al sicuro', { concurrency: false }, () => {
  afterEach(seCade(P));
  before(async () => { v = await avvia(); s = await scheda(v); });
  after(async () => { await s.c.close(); await v.chiudi(); });

  it('file che non sono immagini, o rovinati, danno un messaggio e non rompono niente', async () => {
    const b = P().getByRole('button', { name: 'Importa una foto', exact: true }).first(); await scegliFile(P(), b, { name: 'finta.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('non sono una foto') }); await P().locator('.avviso.errore').first().waitFor(); await scegliFile(P(), b, { name: 'tronca.jpg', mimeType: 'image/jpeg', buffer: readFileSync(FOTO('gatto')).subarray(0, 900) }); await P().waitForTimeout(500); assert.equal(await conta('progetti'), 0);
    await scegliFile(P(), b, { name: 'vuota.png', mimeType: 'image/png', buffer: Buffer.alloc(0) }); await P().waitForTimeout(300); assert.equal(await conta('progetti'), 0); assert.ok(await P().locator('.stanza').isVisible());
  });

  it('un progetto con soggetto, diario e collezione finisce nel backup', async () => {
    await importa(P(), FOTO('procione')); await sulla(P(), [0.02, 0.02], [0.95, 0.85]); await finche(() => stato(P()), (x) => trova(x, 'soggetto').some((e) => e.maschera), 'selezione', 25_000); await P().locator('.che-cose').getByRole('button', { name: 'Animale' }).click(); await P().locator('.cassettiera').getByRole('button', { name: 'Disegna', exact: true }).click(); const libera = P().getByRole('button', { name: 'Disegna a mano libera' }); if (await libera.count()) await libera.click(); await sulla(P(), [0.6, 0.85], [0.9, 0.95]); await finche(() => stato(P()), (x) => trova(x, 'disegno').length === 1, 'tratto a mano'); await finche(() => stato(P()), (x) => x.salvataggio === 'salvato' && trova(x, 'prompt').length === 1, 'salvato');
    await vai(P(), '/diario/pagine/nuova'); await P().getByLabel('Titolo', { exact: true }).fill('Da conservare'); await P().waitForTimeout(700); await vai(P(), '/collezione'); await P().locator('.tessera-gioco').first().waitFor(); await vai(P(), '/impostazioni/dati'); prima = await archivio(); const d = await scarica(P(), () => bott('Fai un backup').click()); assert.match(d.nome, /^Life_is_Framed_\d{4}-\d{2}-\d{2}\.lifeframed$/); copia = d.percorso;
    const z = await leggiZip(new Uint8Array(readFileSync(copia))), m = JSON.parse(new TextDecoder().decode(z.get('manifesto.json'))) as { format: string; schema: number; conteggi: Record<string, number>; risorse: unknown[] }; assert.equal(m.format, 'life-is-framed'); assert.equal(m.schema, 1); assert.equal(m.conteggi.progetti, 1); assert.equal(m.conteggi.giochi, 10); assert.ok(m.risorse.length >= 3, 'foto, maschera e miniatura');
  });

  it('cancella tutto, poi ripristina: torna ogni cosa, foto e selezione comprese', async () => {
    await bott('Cancella tutti i dati').click(); await dentro().locator('input').fill('cancella'); await dentro().getByRole('button', { name: 'Cancella tutto' }).click(); await P().locator('.stanza').waitFor(); await finche(() => conta('progetti'), (n) => n === 0, 'tutto cancellato'); await vai(P(), '/impostazioni/dati');
    await apriFile(P(), bott('Ripristina'), copia); await dentro().waitFor(); assert.match(await dentro().innerText(), /progetto\s+1/); await dentro().getByRole('button', { name: 'Aggiungi ai miei dati' }).click(); await finche(() => conta('progetti'), (n) => n === 1, 'ripristino'); const dopo = await archivio(); for (const n of Object.keys(prima)) assert.deepEqual(dopo[n], prima[n], `tabella ${n}`); assert.equal(await conta('giochi'), 10); await vai(P(), '/editor'); await P().locator('.foglio').first().click(); await P().waitForSelector('.tela-pagina'); await P().waitForTimeout(700); const x = await stato(P()); assert.ok(trova(x, 'soggetto')[0]!.maschera); assert.equal(trova(x, 'prompt').length, 1);
    await vai(P(), '/impostazioni/dati'); await apriFile(P(), bott('Ripristina'), copia); await dentro().getByRole('button', { name: 'Aggiungi ai miei dati' }).click(); await P().waitForTimeout(800); assert.equal(await conta('progetti'), 1, 'ripristinare due volte non raddoppia');
  });

  it('backup rovinati o falsi vengono rifiutati, e i dati restano', async () => {
    const z = new Uint8Array(readFileSync(copia)), rotto = Buffer.from(z); rotto[rotto.length >> 1]! ^= 0xff; const falso = Buffer.concat(creaZip([{ nome: 'manifesto.json', dati: new TextEncoder().encode('{"format":"altro"}') }])), futuro = Buffer.concat(creaZip([{ nome: 'manifesto.json', dati: new TextEncoder().encode('{"format":"life-is-framed","schema":99}') }]));
    for (const buffer of [Buffer.from('ciao'), rotto, falso, futuro]) { await P().locator('.avviso').first().waitFor({ state: 'detached', timeout: 12_000 }).catch(() => {}); await apriFile(P(), bott('Ripristina'), { name: 'x.lifeframed', mimeType: 'application/zip', buffer }); await P().locator('.avviso.errore').first().waitFor(); assert.equal(await dentro().count(), 0); await P().locator('.avviso.errore').getByRole('button', { name: 'Chiudi' }).first().click(); } assert.equal(await conta('progetti'), 1);
  });

  it('lo stesso progetto in due schede: nessuna sovrascrive l’altra di nascosto', async () => {
    await vai(P(), '/editor'); await P().locator('.foglio').first().click(); await P().waitForSelector('.tela-pagina'); await P().waitForTimeout(600); const due = await scheda(v, { c: s.c }); await due.p.goto(P().url()); await due.p.waitForSelector('.tela-pagina'); await due.p.waitForTimeout(700);
    await P().getByLabel('Titolo del progetto').fill('Dalla prima scheda'); await finche(() => stato(P()), (x) => x.salvataggio === 'salvato', 'prima scheda'); await due.p.getByLabel('Titolo del progetto').fill('Dalla seconda scheda'); await finche(() => stato(due.p), (x) => x.salvataggio === 'conflitto', 'conflitto riconosciuto'); await bott(/copia|nuovo progetto/i, due.p).first().click(); await finche(() => conta('progetti'), (n) => n === 2, 'il lavoro della seconda scheda diventa una copia'); pulita(due); await due.p.close();
  });

  it('chiusura improvvisa subito dopo una modifica: il progetto si riapre intero', async () => {
    for (let i = 0; i < 3; i++) { const q = await scheda(v, { c: s.c }); await vai(q.p, '/editor'); await q.p.locator('.foglio').first().click(); await q.p.waitForSelector('.tela-pagina'); await q.p.waitForTimeout(400); await q.p.getByLabel('Titolo del progetto').fill(`Chiusura ${i}`); await q.p.waitForTimeout([0, 350, 720][i]!); await q.p.close({ runBeforeUnload: false }); }
    await P().goto(v.base); await vai(P(), '/editor'); await P().locator('.foglio').first().click(); await P().waitForSelector('.tela-pagina'); await P().waitForTimeout(500); const x = await stato(P()); assert.ok(x.elementi.length >= 4 && trova(x, 'soggetto')[0]!.maschera);
  });

  it('spazio finito: lo dice, non perde il lavoro e riprova', async () => {
    await P().evaluate(() => { const w = window as unknown as { __put?: typeof IDBObjectStore.prototype.put }; w.__put = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function () { throw new DOMException('pieno', 'QuotaExceededError'); }; }); await P().getByLabel('Titolo del progetto').fill('Senza spazio'); await bott(/Non salvato, riprova/).waitFor(); assert.equal((await stato(P())).titolo, 'Senza spazio');
    await P().evaluate(() => { const w = window as unknown as { __put: typeof IDBObjectStore.prototype.put }; IDBObjectStore.prototype.put = w.__put; }); await bott(/Non salvato, riprova/).click(); await finche(() => stato(P()), (x) => x.salvataggio === 'salvato', 'salvato al secondo tentativo');
  });

  it('un progetto si salva come file, si elimina, si annulla e si reimporta', async () => {
    await vai(P(), '/editor'); await P().locator('.stampa').first().waitFor(); const n = await conta('progetti'), azioni = async (x: string): Promise<void> => { await P().getByRole('button', { name: /^Azioni su «/ }).first().click(); await P().getByRole('menuitem', { name: x }).click(); }, d = await scarica(P(), () => azioni('Salva come file')); await azioni('Elimina'); await finche(() => conta('progetti'), (x) => x === n - 1, 'eliminato'); await bott('Annulla').click(); await finche(() => conta('progetti'), (x) => x === n, 'annullato'); await apriFile(P(), bott('Apri un file'), d.percorso); await finche(() => conta('progetti'), (x) => x === n + 1, 'importato come copia');
  });

  it('foto cancellata dall’archivio: la scena si apre lo stesso', async () => { await P().evaluate(() => new Promise<void>((si) => { const r = indexedDB.open('life-is-framed'); r.onsuccess = () => { const t = r.result.transaction('risorse', 'readwrite'), o = t.objectStore('risorse'), q = o.getAllKeys(); q.onsuccess = () => { for (const k of q.result as string[]) if (k.startsWith('foto-')) o.delete(k); }; t.oncomplete = () => si(); }; })); await P().reload(); await vai(P(), '/editor'); await P().locator('.foglio').first().click(); await P().waitForSelector('.tela-pagina'); await P().waitForTimeout(600); assert.ok((await stato(P())).elementi.length >= 4); });

  it('nessun errore nella console', () => { s.errori = s.errori.filter((e) => !/pieno|QuotaExceeded/.test(e)); pulita(s); });
});

// L'ultima cosa fatta un attimo prima di chiudere. Sulla 1.6.0 pubblicata si perdono tutte e tre: WWW=<la sua cartella www> node --test --test-name-pattern="chiusa un attimo dopo" tests/e2e/4-dati.test.ts
describe('chiusa un attimo dopo', { concurrency: false }, () => {
  afterEach(seCade(P));
  before(async () => { v = await avvia(); s = await scheda(v); await ripristina(P()); });
  after(async () => { await s.c.close(); await v.chiudi(); });
  type Pagina = Scheda['p'];
  /** Prepara, fa l'ultimo gesto e chiude: appena l'app scrive in quella tabella la pagina resta occupata e non legge più niente, nemmeno la risposta dell'archivio. È il telefono affaticato, o Android che ferma l'app subito dopo il tocco. */
  const poiChiude = async (tabella: string, prepara: (p: Pagina) => Promise<void>, gesto: (p: Pagina) => Promise<void>): Promise<Scheda> => {
    const q = await scheda(v, { c: s.c }); await prepara(q.p);
    await q.p.evaluate((nome) => { const vero = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (...a: Parameters<typeof vero>) { const r = vero.apply(this, a); if (this.name === nome) queueMicrotask(() => { console.debug('ha scritto'); const t = performance.now(); while (performance.now() - t < 8000); }); return r; }; }, tabella);
    const scritto = q.p.waitForEvent('console', (m) => m.text() === 'ha scritto'); void gesto(q.p).catch(() => { /* la pagina si chiude prima di rispondere */ }); await scritto; await q.p.close({ runBeforeUnload: false }); return scheda(v, { c: s.c });
  }, alVolo = async (p: Pagina, riga: string): Promise<void> => { await bott('Comincia qualcosa di nuovo', p).click(); await dentro(p).getByRole('button', { name: /^Una riga al volo/ }).click(); await dentro(p).getByRole('textbox').fill(riga); }, salva = (p: Pagina): Promise<void> => bott('Scrivi nel diario', p).click();

  it('un’impostazione resta', async () => { const q = await poiChiude('valori', (p) => vai(p, '/impostazioni'), (p) => bott('Alto contrasto', p).click()); assert.equal(await q.p.evaluate(() => document.documentElement.dataset.aspetto), 'contrasto'); pulita(q); await q.p.close(); });
  it('il titolo di un progetto resta', async () => { const q = await poiChiude('progetti', async (p) => { await vai(p, '/editor'); await p.locator('.foglio').first().click(); await p.waitForSelector('.tela-pagina'); await p.waitForTimeout(400); }, (p) => p.getByLabel('Titolo del progetto').fill('Appena in tempo')); await vai(q.p, '/editor'); await q.p.locator('.stampa', { hasText: 'Appena in tempo' }).waitFor(); pulita(q); await q.p.close(); });
  it('una riga aggiunta alla pagina di oggi resta, sotto quella di prima', async () => { const q = await poiChiude('diario', async (p) => { await alVolo(p, 'La prima riga'); await salva(p); await dentro(p).waitFor({ state: 'detached' }); await alVolo(p, 'Scritta all’ultimo'); }, salva); const oggi = (await tabella<{ fogli: { testo: string }[] }>(q.p, 'diario')).find((x) => x.fogli[0]!.testo.startsWith('La prima riga')); assert.equal(oggi?.fogli[0]!.testo, 'La prima riga\n\nScritta all’ultimo'); pulita(q); await q.p.close(); });
});

/** Porta indietro di tre giorni la data delle immagini: la pulizia rispetta quelle appena arrivate, e una prova dura pochi secondi. */
const invecchia = (p = P()): Promise<void> => p.evaluate(() => new Promise<void>((si) => { const r = indexedDB.open('life-is-framed'); r.onsuccess = () => { const t = r.result.transaction('risorse', 'readwrite'), q = t.objectStore('risorse').openCursor(); q.onsuccess = () => { const c = q.result; if (!c) return; c.update({ ...c.value, creato: c.value.creato - 3 * 86400_000 }); c.continue(); }; t.oncomplete = () => si(); }; }));
const immagini = (p = P()): Promise<string[]> => p.evaluate(() => new Promise<string[]>((si) => { const r = indexedDB.open('life-is-framed'); r.onsuccess = () => { const q = r.result.transaction('risorse').objectStore('risorse').getAllKeys(); q.onsuccess = () => si((q.result as string[]).filter((k) => !k.startsWith('miniatura')).sort()); }; }));

describe('ripensarci', { concurrency: false }, () => {
  afterEach(seCade(P));
  before(async () => { v = await avvia(); s = await scheda(v); await importa(P(), FOTO('gatto')); await sulla(P(), [0.1, 0.05], [0.95, 0.95]); await finche(() => stato(P()), (x) => x.salvataggio === 'salvato' && trova(x, 'soggetto').some((e) => e.maschera), 'soggetto salvato', 25_000); });
  after(async () => { await s.c.close(); await v.chiudi(); });
  const azione = async (x: string): Promise<void> => { await P().locator('.stampa').first().getByRole('button', { name: /^Azioni su «/ }).click(); await P().getByRole('menuitem', { name: x }).click(); };

  it('progetto di giorni fa eliminato per sbaglio: «Annulla» ritrova foto, selezione e versioni precedenti', async () => {
    await vai(P(), '/editor'); await P().locator('.stampa').first().waitFor(); await invecchia(); const foto = await immagini(), versioni = await conta('versioni'); assert.ok(foto.length >= 2 && versioni >= 1, `${foto.length} immagini, ${versioni} versioni`);
    await azione('Elimina'); await finche(() => conta('progetti'), (n) => n === 0, 'eliminato'); await P().waitForTimeout(2500); await bott('Annulla').click(); await finche(() => conta('progetti'), (n) => n === 1, 'tornato'); await P().waitForTimeout(6000);
    assert.deepEqual(await immagini(), foto, 'le immagini ci sono ancora tutte'); assert.equal(await conta('versioni'), versioni, 'e le versioni precedenti anche');
  });

  it('la cronologia di una scena aperta in un’altra scheda non perde le foto', async () => {
    const due = await scheda(v, { c: s.c }); await vai(due.p, '/editor'); await due.p.locator('.foglio').first().click(); await due.p.waitForSelector('.tela-pagina'); await due.p.waitForTimeout(600); const foto = await immagini();
    await sulla(due.p, [0.5, 0.5], [0.5, 0.5]); await due.p.keyboard.press('Delete'); await finche(() => stato(due.p), (x) => !trova(x, 'soggetto').length && x.salvataggio === 'salvato', 'soggetto tolto'); await P().evaluate(() => new Promise<void>((si) => { const r = indexedDB.open('life-is-framed'); r.onsuccess = () => { const t = r.result.transaction('versioni', 'readwrite'); t.objectStore('versioni').clear(); t.oncomplete = () => si(); }; }));
    await vai(P(), '/impostazioni/dati'); await bott('Togli le foto non usate').click(); await P().locator('.avviso').first().waitFor(); await P().waitForTimeout(500); assert.deepEqual(await immagini(), foto);
    await due.p.keyboard.press('Control+z'); await finche(() => stato(due.p), (x) => trova(x, 'soggetto').length === 1 && x.salvataggio === 'salvato', 'annullato nell’altra scheda'); pulita(due); await due.p.close(); await P().waitForTimeout(300); await P().locator('.avviso').first().waitFor({ state: 'detached', timeout: 12_000 }); await bott('Togli le foto non usate').click(); await P().getByText(/^Non c’è niente da togliere|che non usavi più/).waitFor(); assert.deepEqual(await immagini(), foto, 'il soggetto è tornato con la sua selezione');
  });

  it('eliminato, resta trenta giorni con le sue foto; svuotando il cestino spariscono davvero', async () => {
    await vai(P(), '/editor'); await P().locator('.stampa').first().waitFor(); const foto = await immagini(); assert.ok(foto.length); await azione('Elimina'); await finche(() => conta('progetti'), (n) => n === 0, 'eliminato');
    // Passato il tempo di «Annulla» le foto restano: servono a chi ci ripensa tra una settimana
    await P().locator('.avviso').first().waitFor({ state: 'detached', timeout: 15_000 }); await vai(P(), '/impostazioni/dati'); await bott('Togli le foto non usate').click(); await P().getByText(/^Non c’è niente da togliere|che non usavi più/).waitFor(); assert.deepEqual(await immagini(), foto, 'le foto di ciò che sta nel cestino non sono «non usate»');
    await vai(P(), '/impostazioni/eliminati'); await bott('Rimetti').click(); await finche(() => conta('progetti'), (n) => n === 1, 'rimesso'); assert.deepEqual(await immagini(), foto); await vai(P(), '/editor'); await P().locator('.stampa').first().waitFor(); await azione('Elimina'); await finche(() => conta('progetti'), (n) => n === 0, 'eliminato di nuovo');
    await vai(P(), '/impostazioni/eliminati'); await bott('Svuota').click(); await dentro().getByRole('button', { name: 'Butta', exact: true }).click(); await finche(() => immagini(), (l) => !l.length, 'immagini tolte', 20_000);
  });

  it('nessun errore nella console', () => pulita(s));
});

describe('libreria e impostazioni', { concurrency: false }, () => {
  afterEach(seCade(P));
  before(async () => { v = await avvia(); s = await scheda(v); });
  after(async () => { await s.c.close(); await v.chiudi(); });

  it('cerca, preferisci, raccogli, e ritrova tutto', async () => {
    await vai(P(), '/libreria'); await P().getByRole('searchbox', { name: /^Cerca/ }).fill('faro'); await bott('Faro').first().click(); await dentro().getByRole('button', { name: 'Metti nei preferiti' }).click(); await dentro().getByRole('button', { name: 'Aggiungi a una raccolta' }).click(); await P().getByRole('menuitem', { name: 'Nuova raccolta…' }).click(); await dentro().last().locator('input').fill('Mare'); await dentro().last().getByRole('button', { name: 'Salva' }).click(); await P().getByText('Raccolta «Mare» creata').waitFor(); await P().keyboard.press('Escape'); await vai(P(), '/libreria/raccolte'); await P().getByRole('heading', { name: 'Mare' }).waitFor(); assert.equal(await P().locator('.pezzo').count(), 1);
  });
  it('un pezzo dalla Libreria arriva dentro una scena', async () => { await vai(P(), '/libreria'); await P().getByRole('searchbox', { name: /^Cerca/ }).fill('faro'); await bott('Faro').first().click(); await bott('Usa in una scena nuova').click(); await P().waitForSelector('.tela-pagina'); await finche(() => stato(P()), (x) => trova(x, 'adesivo').length === 1, 'adesivo nella scena'); });
  it('tema personalizzato: si crea, si usa, si esporta e si reimporta', async () => {
    await vai(P(), '/libreria/temi'); await bott('Personalizza').first().click(); await dentro().getByLabel('Nome', { exact: true }).fill('Notte mia'); await dentro().getByRole('button', { name: 'Colore #f4c95d' }).first().click(); await dentro().getByRole('button', { name: 'Salva il tema' }).click(); await bott('Apri «Notte mia»').waitFor(); const az = async (x: string): Promise<void> => { await bott('Azioni su «Notte mia»').click(); await P().getByRole('menuitem', { name: x }).click(); }; const d = await scarica(P(), () => az('Salva come file')); await az('Elimina'); await bott('Apri «Notte mia»').waitFor({ state: 'detached' });
    await bott('Importa').click(); const [fc] = await Promise.all([P().waitForEvent('filechooser'), P().getByRole('menuitem', { name: 'Un pacchetto' }).click()]); await fc.setFiles(d.percorso); await dentro().getByRole('button', { name: /^Prendi/ }).click(); await P().getByText('1 cosa importata nella Libreria').waitFor(); await vai(P(), '/libreria/temi'); await bott('Apri «Notte mia»').waitFor(); await az('Usa per i progetti nuovi'); await vai(P(), '/impostazioni'); assert.equal(await P().locator('.campo').filter({ hasText: /^Tema/ }).locator('select').evaluate((x: HTMLSelectElement) => x.selectedOptions[0]!.text), 'Notte mia');
  });
  it('un font importato si può usare, un file finto viene rifiutato', async () => {
    await vai(P(), '/libreria/font'); await scegliFile(P(), bott('Importa un font'), { name: 'Il_mio-font.woff2', mimeType: 'font/woff2', buffer: readFileSync(new URL('../../public/font/kalam-300.woff2', import.meta.url)) }); await P().getByText('Il mio font').waitFor(); await scegliFile(P(), bott('Importa un font'), { name: 'finto.ttf', mimeType: 'font/ttf', buffer: Buffer.from('no') }); await P().locator('.avviso.errore').waitFor();
  });
  it('scorciatoie: si cambiano, i doppioni si spostano, valgono nell’editor', async () => {
    await vai(P(), '/impostazioni/scorciatoie'); await P().getByRole('button', { name: /^Righelli: / }).click(); await P().keyboard.press('Control+d'); await dentro().getByRole('button', { name: 'Sposta qui' }).click(); await P().getByRole('button', { name: /^Righelli: Ctrl\+D/ }).waitFor(); await P().getByRole('button', { name: /^Duplica: nessuna/ }).waitFor(); await vai(P(), '/editor'); await P().locator('.foglio').first().click(); await P().waitForSelector('.tela-pagina'); await P().waitForTimeout(400); const n = (await stato(P())).elementi.length; await P().keyboard.press('Control+d'); await P().waitForTimeout(300); assert.equal((await stato(P())).elementi.length, n); await vai(P(), '/impostazioni'); assert.ok(await P().getByRole('switch', { name: 'Mostra i righelli' }).isChecked());
  });
  it('sostegno, link e report: Ko-fi e Discord giusti, il report senza dati personali', async () => {
    await vai(P(), '/impostazioni/informazioni'); assert.equal(await P().getByRole('link', { name: 'Discord' }).first().getAttribute('href'), 'https://discord.gg/EPsbQCuAkx'); await bott('Copia il report diagnostico').click(); await P().locator('.avviso', { hasText: 'Report copiato' }).waitFor(); const r = await P().evaluate(() => navigator.clipboard.readText()); assert.ok(r.startsWith(`Life is Framed ${(JSON.parse(readFileSync(join(RADICE, 'version.json'), 'utf8')) as { version: string }).version}`), r.slice(0, 40)); assert.match(r, /Lingua dell'app: it · Assistente: acceso, motore interno/); assert.doesNotMatch(r, /Mare|Notte mia/); await vai(P(), '/'); assert.equal(await P().getByRole('link', { name: 'Ko-fi' }).getAttribute('href'), 'https://ko-fi.com/mashaup'); await bott('Nascondi questo riquadro').click(); assert.equal(await P().locator('.sostegno').count(), 0);
  });
  it('un backup aperto dall’Editor si guarda prima, e non aggiunge niente da solo', async () => {
    const q = await scheda(v), apri = async (): Promise<void> => { await vai(q.p, '/editor'); await scegliFile(q.p, q.p.getByRole('button', { name: 'Apri un file' }), PIENO); }; await apri(); const w = q.p.locator('dialog[open]', { hasText: 'Che cosa c’è nel file' }); await w.getByText('18 progetti').waitFor(); assert.equal(await conta('progetti', q.p), 0, 'guardare non scrive'); await w.getByRole('button', { name: 'Annulla' }).click(); await w.waitFor({ state: 'detached' }); assert.equal(await conta('progetti', q.p), 0); await apri(); await w.getByRole('button', { name: 'Aggiungi ai miei dati' }).click(); await q.p.getByText('Ripristino completato').waitFor(); assert.equal(await conta('progetti', q.p), 18); pulita(q); await q.c.close();
  });
  it('un backup della prima versione si riapre: scene, selezione, diario e collezione', async () => {
    const q = await scheda(v); await ripristina(q.p); for (const [t, n] of [['progetti', 18], ['diario', 5], ['ricordi', 3], ['luoghi', 6], ['giochi', 12], ['copie', 8], ['ricordiGioco', 4], ['sfideFatte', 5], ['libreria', 2], ['risorse', 4]] as const) assert.equal(await conta(t, q.p), n, t);
    const progetti = await q.p.evaluate(() => new Promise<string[]>((si) => { const r = indexedDB.open('life-is-framed'); r.onsuccess = () => { const k = r.result.transaction('progetti').objectStore('progetti').getAllKeys(); k.onsuccess = () => si(k.result as string[]); }; }));
    for (const id of progetti) { await vai(q.p, `/progetto/${id}`); await q.p.waitForSelector('.tela-pagina'); await q.p.waitForTimeout(260); assert.ok((await stato(q.p)).elementi.length > 0, id); } pulita(q); await q.c.close();
  });
  it('nessun errore nella console', () => pulita(s));
});
