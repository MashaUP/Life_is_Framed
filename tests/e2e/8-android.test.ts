// La parte web dentro l'app Android, senza un telefono: si carica il ponte vero di Capacitor (native-bridge.js, lo stesso file che finisce nell'APK)
// e al posto di Android risponde un finto sistema. Il suo «disco» sta fuori dalla pagina, come i file di un telefono: ricaricare è come riaprire l'app.
// Prova il nostro codice; NON prova l'APK né un telefono vero.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import type { BrowserContext, Page } from 'playwright-core';
import { leggiZip } from '../../src/dati/zip.ts';
import { avvia, finche, FOTO, RADICE, scegliFile, stato, trova, vai, type Prova } from './aiuti.ts';

interface Chiamata { pluginId: string; methodName: string; options: Record<string, unknown> }
interface Finto { chiamate: Chiamata[]; nega: string[]; condivise: { percorso: string; nome: string; tipo: string }[]; perse: number; annulla: boolean; evento: (plugin: string, nome: string, dati?: unknown) => void }
let v: Prova, c: BrowserContext, p: Page; const errori: string[] = [];
/** I file del finto telefono. Risposte ed errori come quelli di @capacitor/filesystem per Android. */
const disco = new Map<string, Buffer>(), quando = new Map<string, number>();
function suDisco(op: string, k: string, dati: string): { dati?: unknown; errore?: string } {
  const c = disco.get(k), uri = `file:///data/${k}`, dentro = [...disco.keys()].filter((n) => n.startsWith(`${k}/`)), manca = { errore: `'${op}' failed because file at '${k}' does not exist.` };
  if (op === 'writeFile') { disco.set(k, Buffer.from(dati, 'base64')); return { dati: { uri } }; }
  if (op === 'appendFile') { disco.set(k, Buffer.concat([c ?? Buffer.alloc(0), Buffer.from(dati, 'base64')])); return { dati: {} }; }
  if (op === 'getUri') return { dati: { uri } };
  if (op === 'stat') return c ? { dati: { name: k.split('/').pop(), type: 'file', size: c.length, mtime: Date.now(), uri } } : manca;
  if (op === 'deleteFile') return disco.delete(k) ? { dati: {} } : manca;
  if (op === 'readdir') return dentro.length ? { dati: { files: [...new Set(dentro.map((n) => n.slice(k.length + 1).split('/')[0]!))].map((name) => { const f = disco.get(`${k}/${name}`); return { name, type: f ? 'file' : 'directory', size: f?.length ?? 0, mtime: quando.get(`${k}/${name}`) ?? Date.now(), uri: `${uri}/${name}` }; }) } } : manca;
  if (op === 'rmdir') { if (!dentro.length) return manca; for (const n of dentro) disco.delete(n); return { dati: {} }; }
  return { errore: `metodo non previsto: ${op}` };
}
const PONTE = readFileSync(join(RADICE, 'node_modules/@capacitor/android/capacitor/src/main/assets/native-bridge.js'), 'utf8');

/** Il finto Android: riceve i messaggi del ponte e risponde come i plugin veri (nomi, campi e forma degli errori presi dai loro sorgenti). */
function sistema(): void {
  const w = window as unknown as { Capacitor: Record<string, unknown> & { fromNative?: (r: unknown) => void }; androidBridge: { postMessage: (m: string) => void }; WEBVIEW_SERVER_URL: string; finto: Finto };
  const ascolti: { id: string; plugin: string; nome: string }[] = [], f: Finto = { chiamate: [], nega: [], condivise: [], perse: 0, annulla: false, evento: (plugin, nome, dati = {}) => { for (const a of ascolti) if (a.plugin === plugin && a.nome === nome) w.Capacitor.fromNative!({ callbackId: a.id, pluginId: plugin, methodName: 'addListener', success: true, save: true, data: dati }); } };
  w.finto = f; w.WEBVIEW_SERVER_URL = location.origin; w.Capacitor = { DEBUG: false, isLoggingEnabled: false, Plugins: {} };
  w.androidBridge = { postMessage(m) {
    const q = JSON.parse(m) as Chiamata & { callbackId: string; type?: string }; if (q.type) return; f.chiamate.push({ pluginId: q.pluginId, methodName: q.methodName, options: q.options });
    const o = q.options as { path?: string; directory?: string; data?: string; eventName?: string }, chiave = `${o.directory}/${o.path}`;
    const si = (data: unknown = {}): void => { setTimeout(() => w.Capacitor.fromNative!({ callbackId: q.callbackId, pluginId: q.pluginId, methodName: q.methodName, success: true, data }), 1); }, no = (message: string, code = ''): void => { setTimeout(() => w.Capacitor.fromNative!({ callbackId: q.callbackId, pluginId: q.pluginId, methodName: q.methodName, success: false, error: { message, code } }), 1); };
    if (q.methodName === 'addListener') { ascolti.push({ id: q.callbackId, plugin: q.pluginId, nome: o.eventName! }); return; }
    if (q.pluginId === 'Filesystem') {
      if (f.nega.includes(o.directory!)) { no('Unable to do file operation, user denied permission request.', 'OS-PLUG-FILE-0007'); return; }
      void (window as unknown as { suDisco: (op: string, k: string, d: string) => Promise<{ dati?: unknown; errore?: string }> }).suDisco(q.methodName, chiave, o.data ?? '').then((r) => { if (r.errore) no(r.errore, 'OS-PLUG-FILE-0008'); else si(r.dati); });
    } else if (q.pluginId === 'Share') { if (f.annulla) no('Share canceled'); else si({ activityType: '' }); } else if (q.pluginId === 'Condivise' && q.methodName === 'prendi') { si({ foto: f.condivise, perse: f.perse }); f.condivise = []; f.perse = 0; } else si();
  } };
}
const testate = (): string => { const m = (...n: string[]): { name: string; rtype?: string }[] => [{ name: 'addListener' }, ...[...n, 'removeListener', 'removeAllListeners', 'checkPermissions', 'requestPermissions'].map((name) => ({ name, rtype: 'promise' }))]; return `window.Capacitor.PluginHeaders = ${JSON.stringify([{ name: 'App', methods: m('exitApp', 'getInfo', 'getState', 'minimizeApp') }, { name: 'Filesystem', methods: m('readFile', 'writeFile', 'appendFile', 'deleteFile', 'mkdir', 'rmdir', 'readdir', 'getUri', 'stat', 'rename', 'copy') }, { name: 'Share', methods: m('canShare', 'share') }, { name: 'Condivise', methods: m('prendi', 'libera') }])};`; };
const finto = <T>(f: (x: Finto) => T): Promise<T> => p.evaluate(`(${f.toString()})(window.finto)`) as Promise<T>;
const byte = (chiave: string): Promise<Buffer> => Promise.resolve(disco.get(chiave) ?? Buffer.alloc(0));
const nomi = (): Promise<string[]> => Promise.resolve([...disco.keys()]), dentro = (): ReturnType<Page['locator']> => p.locator('dialog[open]');
const esporta = async (nome: string, png = true): Promise<void> => { await p.getByRole('button', { name: 'Esporta', exact: true }).first().click(); await dentro().waitFor(); await dentro().getByRole('button', { name: png ? /^PNG/ : /^JPEG/ }).click(); await dentro().getByLabel('Nome del file').fill(nome); await p.waitForTimeout(400); await dentro().locator('footer').getByRole('button', { name: 'Esporta' }).click(); };
/** L'esito si legge nella finestra, senza chiuderla; poi si chiude. */
const esito = async (che: RegExp, errore = false): Promise<void> => { const a = dentro().locator(errore ? '.avviso.errore' : '.avviso').filter({ hasText: che }).first(); await a.waitFor({ timeout: 25_000 }); if (errore) await a.getByRole('button', { name: 'Chiudi' }).click(); await p.keyboard.press('Escape'); await dentro().waitFor({ state: 'detached' }); };

describe('dentro l’app Android (finto sistema)', { concurrency: false }, () => {
  before(async () => {
    v = await avvia(); c = await v.browser.newContext({ viewport: { width: 412, height: 892 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'it-IT', serviceWorkers: 'allow' });
    await c.addInitScript(`(${sistema.toString()})();\n${PONTE}\n${testate()}`); await c.exposeBinding('suDisco', (_, op: string, k: string, d: string) => suDisco(op, k, d));
    await c.route('**/_capacitor_file_/**', (r) => { const u = decodeURIComponent(new URL(r.request().url()).pathname), k = u.split('/_capacitor_file_/data/')[1] ?? '', b = disco.get(k); return b ? r.fulfill({ body: b }) : k.startsWith('cache/arrivate/') ? r.fulfill({ body: readFileSync(FOTO(k.split('/').pop()!)), contentType: 'image/jpeg' }) : r.fulfill({ status: 404, body: '' }); }); await c.route((u) => !u.href.startsWith(v.base) && !u.href.includes('_capacitor_file_') && /^https?:/.test(u.protocol), (r) => r.abort());
    p = await c.newPage(); p.setDefaultTimeout(15_000); p.on('pageerror', (e) => errori.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errori.push(m.text()); }); await p.goto(v.base); await p.waitForSelector('#contenuto'); await p.waitForTimeout(600);
  });
  after(async () => { await c.close(); await v.chiudi(); });

  it('parte riconoscendo Android, senza service worker', async () => { assert.equal(await p.evaluate(() => (window as unknown as { Capacitor: { getPlatform: () => string } }).Capacitor.getPlatform()), 'android'); assert.equal(await p.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0); assert.ok((await finto((x) => x.chiamate)).some((x) => x.pluginId === 'App' && x.methodName === 'addListener'), 'ascolta il tasto indietro'); });

  it('una foto condivisa dalla galleria si apre nell’editor', async () => {
    // Una rovinata, e subito dopo una buona mentre la stessa schermata è ancora aperta
    disco.set('cache/altrove/rotta', Buffer.from('non sono una foto')); await finto((x) => { x.condivise = [{ percorso: '/data/cache/altrove/rotta', nome: 'Rotta.jpg', tipo: 'image/jpeg' }]; x.evento('Condivise', 'arrivate'); }); await p.getByText('Nessuna foto da importare').waitFor(); await p.locator('.avviso.errore').getByRole('button', { name: 'Chiudi' }).first().click(); disco.delete('cache/altrove/rotta');
    await finto((x) => { x.condivise = [{ percorso: '/data/cache/arrivate/caffe', nome: 'IMG_1.jpg', tipo: 'image/jpeg' }]; x.evento('Condivise', 'arrivate'); }); await p.waitForSelector('.tela-pagina', { timeout: 20_000 }); const x = await finche(() => stato(p), (q) => trova(q, 'foto').length === 1, 'foto nella scena'); assert.equal(x.pagine, 1); await finche(() => finto((q) => q.chiamate.some((k) => k.pluginId === 'Condivise' && k.methodName === 'libera')), Boolean, 'copie temporanee cancellate');
    await vai(p, '/'); await finto((q) => { q.condivise = ['gatto', 'procione', 'macchina'].map((n) => ({ percorso: `/data/cache/arrivate/${n}`, nome: `${n}.jpg`, tipo: 'image/jpeg' })); q.evento('Condivise', 'arrivate'); }); await p.waitForSelector('.tela-pagina', { timeout: 20_000 }); await finche(() => stato(p), (q) => q.pagine === 3, 'tre foto, tre scene');
    // Due buone e una sparita: entrano le due, e si dice che ne manca una (l'errore 404 in console è quello della prova)
    const n = errori.length; await vai(p, '/'); await finto((q) => { q.condivise = ['arrivate/gatto', 'altrove/sparita', 'arrivate/caffe'].map((x) => ({ percorso: `/data/cache/${x}`, nome: 'x.jpg', tipo: 'image/jpeg' })); q.evento('Condivise', 'arrivate'); }); await p.getByText('Una foto condivisa non si riesce a leggere').waitFor(); await p.waitForSelector('.tela-pagina', { timeout: 20_000 }); await finche(() => stato(p), (q) => q.pagine === 2, 'due foto, due scene'); await p.locator('.avviso.errore').getByRole('button', { name: 'Chiudi' }).first().click(); errori.length = n;
    await vai(p, '/'); await finto((q) => { q.perse = 2; q.evento('Condivise', 'arrivate'); }); await p.locator('.avviso.errore').first().waitFor(); assert.match(await p.locator('.avviso.errore').first().innerText(), /non si riescono a leggere/); await p.locator('.avviso.errore').getByRole('button', { name: 'Chiudi' }).first().click();
  });

  it('l’esportazione va in Immagini, intera e senza sostituire quella di prima', async () => {
    await vai(p, '/'); await scegliFile(p, p.getByRole('button', { name: 'Importa una foto', exact: true }).first(), FOTO('procione')); await p.waitForSelector('.tela-pagina'); await p.waitForTimeout(700); await esporta('Procione'); const uno = 'EXTERNAL_STORAGE/Pictures/Life is Framed/Procione.png'; await esito(/Galleria › Immagini\/Life is Framed/); assert.ok((await nomi()).includes(uno));
    const b = await finche(() => byte(uno), (q) => q.subarray(-8, -4).toString() === 'IEND', 'scritto fino in fondo'); assert.ok(b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))); assert.deepEqual([b.readUInt32BE(16), b.readUInt32BE(20)], [1440, 1080]); assert.ok(b.length > 1_572_864, `serve un file di più pezzi per provarli: ${b.length}`); assert.ok((await finto((x) => x.chiamate)).some((x) => x.methodName === 'appendFile'));
    await esporta('Procione'); await finche(nomi, (n) => n.includes('EXTERNAL_STORAGE/Pictures/Life is Framed/Procione (2).png'), 'la seconda ha un altro nome', 25_000); await esito(/Galleria/); assert.ok((await byte(uno)).equals(b), 'la prima è intatta');
  });

  it('permesso negato: prova in Documenti, poi con la condivisione, e se si rinuncia lo dice', async () => {
    await finto((x) => { x.nega = ['EXTERNAL_STORAGE']; }); await esporta('Negato', false); await finche(nomi, (n) => n.includes('DOCUMENTS/Life is Framed/Negato.jpg'), 'file in Documenti', 25_000); await esito(/Documenti\/Life is Framed/);
    // Le copie passate ad altre app nei giorni scorsi si tolgono, quelle di oggi no: chi le ha ricevute potrebbe leggerle ancora
    for (const [n, eta] of [['Di ieri', 25], ['Di stamattina', 5]] as const) { disco.set(`CACHE/condivisi/${n}.jpg`, Buffer.from('x')); quando.set(`CACHE/condivisi/${n}.jpg`, Date.now() - eta * 3600_000); }
    await finto((x) => { x.nega = ['EXTERNAL_STORAGE', 'DOCUMENTS']; }); await esporta('Condiviso', false); await finche(() => finto((x) => x.chiamate.filter((k) => k.pluginId === 'Share').length), (n) => n === 1, 'condivisione', 25_000); await esito(/dove hai scelto tu/); assert.deepEqual((await nomi()).filter((n) => n.startsWith('CACHE/')).sort(), ['CACHE/condivisi/Condiviso.jpg', 'CACHE/condivisi/Di stamattina.jpg']);
    await finto((x) => { x.annulla = true; }); await esporta('Rinuncia', false); await esito(/non è stato salvato/, true); await finto((x) => { x.nega = []; x.annulla = false; });
  });

  it('il backup finisce in Documenti ed è uno ZIP intero', async () => { await vai(p, '/impostazioni/dati'); await p.getByRole('button', { name: 'Fai un backup', exact: true }).click(); const k = (await finche(nomi, (n) => n.some((x) => x.endsWith('.lifeframed')), 'backup', 25_000)).find((x) => x.endsWith('.lifeframed'))!; assert.match(k, /^DOCUMENTS\/Life is Framed\/Life_is_Framed_\d{4}-\d{2}-\d{2}\.lifeframed$/); await p.waitForTimeout(500); const z = await leggiZip(new Uint8Array(await byte(k))); assert.ok(z.has('manifesto.json') && z.has('dati.json')); });

  it('tasto indietro: chiude la finestra sopra, poi il pannello, poi torna indietro, e dalla Home esce', async () => {
    const indietro = (): Promise<void> => finto((x) => { x.evento('App', 'backButton', { canGoBack: true }); });
    await vai(p, '/'); await vai(p, '/editor'); await p.locator('.foglio').first().click(); await p.waitForSelector('.tela-pagina'); await p.waitForTimeout(500); await p.getByRole('button', { name: 'Esporta', exact: true }).first().click(); await dentro().waitFor(); await indietro(); await dentro().waitFor({ state: 'detached' });
    await p.locator('.cassettiera').getByRole('button', { name: 'Testo', exact: true }).click(); await p.locator('.foglio-basso, .cassetto').first().waitFor(); await indietro(); await finche(() => p.locator('.cassetto').count(), (n) => n === 0, 'pannello chiuso'); assert.ok(await p.locator('.tela-pagina').isVisible()); await indietro(); await p.locator('.stampa').first().waitFor(); await indietro(); await p.locator('.stanza').waitFor(); assert.equal(await finto((x) => x.chiamate.filter((k) => k.methodName === 'exitApp').length), 0); await indietro(); await finche(() => finto((x) => x.chiamate.filter((k) => k.methodName === 'exitApp').length), (n) => n === 1, 'esce');
  });

  // ── Seconda copia: i dati fuori dalla WebView ──
  const pausa = (): Promise<void> => finto((x) => { x.evento('App', 'pause'); }), slot = async (): Promise<string[]> => (await nomi()).filter((k) => /^DATA\/copia\/dati-[01]\.json$/.test(k)), immagini = async (): Promise<string[]> => (await nomi()).filter((k) => k.startsWith('DATA/copia/risorse/'));
  const scritti = (): Promise<string[]> => finto((x) => x.chiamate.filter((k) => k.methodName === 'writeFile').map((k) => String(k.options.path))), titoli = async (): Promise<string[]> => { await vai(p, '/editor'); await p.locator('.stampa').first().waitFor(); return (await p.locator('.stampa .taglia, .stampa strong').allInnerTexts()).sort(); };
  /** Come se Android avesse svuotato l'archivio della WebView e l'app si riaprisse. */
  const svuotaERiapri = async (): Promise<void> => { await p.goto(`${v.base}licenze.txt`); await p.evaluate(() => new Promise<void>((si, no) => { const r = indexedDB.deleteDatabase('life-is-framed'); r.onsuccess = () => si(); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('bloccato')); })); await p.goto(v.base); await p.waitForSelector('#contenuto'); };

  it('tiene una seconda copia dei dati e scrive ogni foto una volta sola', async () => {
    await pausa(); await finche(slot, (x) => x.length === 1, 'prima copia', 25_000); const uno = JSON.parse((await byte((await slot())[0]!)).toString()) as { manifesto: { risorse: { id: string; byte: number }[] }; dati: { progetti: unknown[] } }; assert.ok(uno.dati.progetti.length >= 3); assert.ok(!('versioni' in uno.dati));
    for (const r of uno.manifesto.risorse) assert.equal((await byte(`DATA/copia/risorse/${r.id}`)).length, r.byte, `${r.id} è intera`); const prima = await immagini(); assert.ok(prima.filter((k) => /foto-[^.]+$/.test(k)).length >= 5);
    await finto((x) => { x.chiamate = []; }); await vai(p, '/diario/luoghi'); await p.getByRole('button', { name: /Aggiungi un luogo/ }).first().click(); await dentro().getByLabel('Nome', { exact: true }).fill('Belvedere'); await dentro().getByRole('button', { name: 'Salva', exact: true }).click(); await dentro().waitFor({ state: 'detached' }); await p.waitForTimeout(300); const vecchio = (await slot())[0]!; await pausa(); await finche(slot, (x) => x.length === 1 && x[0] !== vecchio, 'copia nuova al posto della vecchia', 25_000);
    assert.deepEqual((await scritti()).filter((x) => x.startsWith('copia/')).map((x) => x.replace(/-[01]\.json$/, '')), ['copia/dati'], 'le foto non si riscrivono'); assert.match((await byte((await slot())[0]!)).toString(), /Belvedere/);
    await vai(p, '/impostazioni/dati'); await p.getByText(/Aggiornata .*(MB|KB|kB)\./).waitFor();
  });

  it('archivio svuotato dal sistema: all’avvio propone la copia e rimette tutto', async () => {
    const prima = await titoli(); assert.ok(prima.length >= 3 && prima.every(Boolean), prima.join()); await vai(p, '/'); await svuotaERiapri(); await dentro().waitFor(); assert.match(await dentro().innerText(), /C’è una copia dei tuoi dati[\s\S]*progetti[\s\S]*1 luogo/);
    // «Non ora» non perde niente: al riavvio lo chiede di nuovo
    await dentro().getByRole('button', { name: 'Non ora' }).click(); await dentro().waitFor({ state: 'detached' }); await pausa(); await p.waitForTimeout(500); assert.equal((await slot()).length, 1); await p.goto(v.base); await dentro().getByRole('button', { name: 'Riprendi' }).click(); await p.getByText('I tuoi dati sono tornati').waitFor({ timeout: 25_000 });
    assert.deepEqual(await titoli(), prima); await p.locator('.foglio').first().click(); await p.waitForSelector('.tela-pagina'); await finche(() => stato(p), (x) => trova(x, 'foto').length > 0, 'la foto è tornata'); await p.waitForTimeout(500);
    const tela = await p.locator('.tela-pagina').evaluate((t) => { const k = t as HTMLCanvasElement, d = k.getContext('2d')!.getImageData(0, 0, k.width, k.height).data; const visti = new Set<number>(); for (let i = 0; i < d.length; i += 4001 * 4) visti.add((d[i]! << 16) | (d[i + 1]! << 8) | d[i + 2]!); return visti.size; }); assert.ok(tela > 20, `la foto si vede davvero: ${tela} colori`); await vai(p, '/diario/luoghi'); await p.getByText('Belvedere').first().waitFor();
  });

  it('app chiusa a metà di una copia: vale l’ultima che si legge per intero', async () => {
    await vai(p, '/'); await finche(async () => { await pausa(); return slot(); }, (x) => x.length === 1, 'copia'); const buona = (await slot())[0]!, altra = buona.replace(/[01]\.json$/, (x) => (x[0] === '0' ? '1.json' : '0.json')); disco.set(altra, disco.get(buona)!.subarray(0, 2000)); await svuotaERiapri(); await dentro().getByRole('button', { name: 'Riprendi' }).click(); await p.getByText('I tuoi dati sono tornati').waitFor({ timeout: 25_000 }); await vai(p, '/diario/luoghi'); await p.getByText('Belvedere').first().waitFor(); await pausa(); await finche(slot, (x) => x.length === 1, 'resta un file solo', 25_000);
  });

  it('ciò che si elimina sparisce anche dalla copia; spegnendola o cancellando tutto se ne va', async () => {
    const quante = (await immagini()).length; await vai(p, '/editor'); await p.locator('.stampa').first().waitFor(); await p.locator('.stampa').first().getByRole('button', { name: /Altro|Azioni|menu/i }).click(); await p.getByRole('menuitem', { name: 'Elimina' }).click(); await dentro().getByRole('button', { name: /Elimina/ }).click(); await dentro().waitFor({ state: 'detached' }); await p.waitForTimeout(400); await pausa(); await finche(async () => (await immagini()).length, (n) => n < quante, 'foto del progetto eliminato tolte anche dalla copia', 25_000);
    const leva = p.getByRole('switch', { name: /seconda copia/ }).or(p.getByLabel(/seconda copia/)).first(); await vai(p, '/impostazioni/dati'); await leva.click(); await finche(nomi, (n) => !n.some((k) => k.startsWith('DATA/')), 'copia tolta'); await leva.click(); await pausa(); await finche(slot, (x) => x.length === 1, 'riaccesa', 25_000);
    await p.getByRole('button', { name: 'Cancella tutti i dati' }).click(); await dentro().getByRole('textbox').fill('CANCELLA'); await dentro().getByRole('button', { name: 'Cancella tutto' }).click(); await p.locator('.stanza').waitFor({ timeout: 20_000 }); await p.waitForTimeout(600); assert.equal(await dentro().count(), 0, 'niente da riprendere'); assert.ok(!(await nomi()).some((k) => k.startsWith('DATA/')));
  });

  it('nessun errore nella console', () => assert.deepEqual(errori, []));
});
