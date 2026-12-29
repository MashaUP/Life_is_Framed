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
interface Finto { /** Il lato Android dell'aggiornamento: quale versione è già scaricata, come finisce lo scaricamento, se Android ha già il permesso. */ pronta: string; esitoScarica: string; permesso: boolean; /** Sblocco del telefono: «si», «no» o «manca» il blocco schermo. */ sblocco: 'si' | 'no' | 'manca'; azione: string; file: { percorso: string; nome: string }; chiamate: Chiamata[]; nega: string[]; condivise: { percorso: string; nome: string; tipo: string }[]; perse: number; annulla: boolean; evento: (plugin: string, nome: string, dati?: unknown) => void }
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
  const ascolti: { id: string; plugin: string; nome: string }[] = [], f: Finto = { pronta: '', esitoScarica: '', permesso: true, sblocco: 'si', azione: '', file: { percorso: '', nome: '' }, chiamate: [], nega: [], condivise: [], perse: 0, annulla: false, evento: (plugin, nome, dati = {}) => { for (const a of ascolti) if (a.plugin === plugin && a.nome === nome) w.Capacitor.fromNative!({ callbackId: a.id, pluginId: plugin, methodName: 'addListener', success: true, save: true, data: dati }); } };
  w.finto = f; w.WEBVIEW_SERVER_URL = location.origin; w.Capacitor = { DEBUG: false, isLoggingEnabled: false, Plugins: {} };
  w.androidBridge = { postMessage(m) {
    const q = JSON.parse(m) as Chiamata & { callbackId: string; type?: string }; if (q.type) return; f.chiamate.push({ pluginId: q.pluginId, methodName: q.methodName, options: q.options });
    const o = q.options as { path?: string; directory?: string; data?: string; eventName?: string }, chiave = `${o.directory}/${o.path}`;
    const si = (data: unknown = {}): void => { setTimeout(() => w.Capacitor.fromNative!({ callbackId: q.callbackId, pluginId: q.pluginId, methodName: q.methodName, success: true, data }), 1); }, no = (message: string, code = ''): void => { setTimeout(() => w.Capacitor.fromNative!({ callbackId: q.callbackId, pluginId: q.pluginId, methodName: q.methodName, success: false, error: { message, code } }), 1); };
    if (q.methodName === 'addListener') { ascolti.push({ id: q.callbackId, plugin: q.pluginId, nome: o.eventName! }); return; }
    if (q.pluginId === 'Filesystem') {
      if (f.nega.includes(o.directory!)) { no('Unable to do file operation, user denied permission request.', 'OS-PLUG-FILE-0007'); return; }
      void (window as unknown as { suDisco: (op: string, k: string, d: string) => Promise<{ dati?: unknown; errore?: string }> }).suDisco(q.methodName, chiave, o.data ?? '').then((r) => { if (r.errore) no(r.errore, 'OS-PLUG-FILE-0008'); else si(r.dati); });
    } else if (q.pluginId === 'Share') { if (f.annulla) no('Share canceled'); else si({ activityType: '' }); } else if (q.pluginId === 'Condivise' && q.methodName === 'prendi') { si({ foto: f.condivise, perse: f.perse }); f.condivise = []; f.perse = 0; }
    // Come TelefonoPlugin.java
    else if (q.pluginId === 'Telefono' && q.methodName === 'sblocca') si({ si: f.sblocco === 'si', ...(f.sblocco === 'manca' ? { manca: true } : {}) });
    else if (q.pluginId === 'Telefono' && q.methodName === 'azione') { si({ azione: f.azione }); f.azione = ''; }
    else if (q.pluginId === 'Telefono' && q.methodName === 'file') { si(f.file); f.file = { percorso: '', nome: '' }; }
    else if (q.pluginId === 'Telefono' && q.methodName === 'avvisi') si({ si: f.permesso });
    else if (q.pluginId === 'Telefono' && q.methodName === 'ricordi') { const { widget, promemoria } = q.options as { widget: boolean; promemoria: boolean }; void (window as unknown as { suDisco: (op: string, k: string, d: string) => Promise<unknown> }).suDisco(widget || promemoria ? 'writeFile' : 'deleteFile', 'RICORDI/elenco.json', btoa(JSON.stringify({ widget, promemoria }))).then(() => si({ widget: 0 })); }
    // Come AggiornaPlugin.java: avanza a pezzi, poi il file è pronto oppure c'è un codice d'errore
    else if (q.pluginId === 'Aggiorna' && q.methodName === 'pronta') si({ versione: f.pronta });
    else if (q.pluginId === 'Aggiorna' && q.methodName === 'installa') si({ esito: f.permesso ? 'aperta' : 'permesso' });
    else if (q.pluginId === 'Aggiorna' && q.methodName === 'ferma') { f.esitoScarica = 'fermato'; si(); }
    else if (q.pluginId === 'Aggiorna' && q.methodName === 'scarica') { let n = 0; const giro = (): void => { n++; f.evento('Aggiorna', 'avanza', { fatti: n * 2_000_000, totale: 10_000_000 }); if (n < 5 && !f.esitoScarica) { setTimeout(giro, 60); return; } if (f.esitoScarica) { const c = f.esitoScarica; f.esitoScarica = ''; no('Non riuscito', c); return; } f.pronta = String((q.options as { versione?: string }).versione); si({ byte: 10_000_000 }); }; setTimeout(giro, 30); }
    else si();
  } };
}
const testate = (): string => { const m = (...n: string[]): { name: string; rtype?: string }[] => [{ name: 'addListener' }, ...[...n, 'removeListener', 'removeAllListeners', 'checkPermissions', 'requestPermissions'].map((name) => ({ name, rtype: 'promise' }))]; return `window.Capacitor.PluginHeaders = ${JSON.stringify([{ name: 'App', methods: m('exitApp', 'getInfo', 'getState', 'minimizeApp') }, { name: 'Filesystem', methods: m('readFile', 'writeFile', 'appendFile', 'deleteFile', 'mkdir', 'rmdir', 'readdir', 'getUri', 'stat', 'rename', 'copy') }, { name: 'Share', methods: m('canShare', 'share') }, { name: 'Condivise', methods: m('prendi', 'libera') }, { name: 'Telefono', methods: m('sblocca', 'nascondi', 'ricordi', 'avvisi', 'azione', 'file', 'liberaFile') }, { name: 'Aggiorna', methods: m('scarica', 'ferma', 'pronta', 'installa') }])};`; };
/** Le foto condivise chiedono dove andare: si sceglie. */
const dove = async (nome: RegExp): Promise<void> => { await p.getByRole('heading', { name: /^Dove metto quest/ }).waitFor({ timeout: 20_000 }); await p.getByRole('button', { name: nome }).click(); };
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
    disco.set('cache/altrove/rotta', Buffer.from('non sono una foto')); await finto((x) => { x.condivise = [{ percorso: '/data/cache/altrove/rotta', nome: 'Rotta.jpg', tipo: 'image/jpeg' }]; x.evento('Condivise', 'arrivate'); }); await dove(/^Una scena nuova/); await p.getByText('Nessuna foto da importare').waitFor(); await p.locator('.avviso.errore').getByRole('button', { name: 'Chiudi' }).first().click(); disco.delete('cache/altrove/rotta');
    await finto((x) => { x.condivise = [{ percorso: '/data/cache/arrivate/caffe', nome: 'IMG_1.jpg', tipo: 'image/jpeg' }]; x.evento('Condivise', 'arrivate'); }); await dove(/^Una scena nuova/); await p.waitForSelector('.tela-pagina', { timeout: 20_000 }); const x = await finche(() => stato(p), (q) => trova(q, 'foto').length === 1, 'foto nella scena'); assert.equal(x.pagine, 1); await finche(() => finto((q) => q.chiamate.some((k) => k.pluginId === 'Condivise' && k.methodName === 'libera')), Boolean, 'copie temporanee cancellate');
    await vai(p, '/'); await finto((q) => { q.condivise = ['gatto', 'procione', 'macchina'].map((n) => ({ percorso: `/data/cache/arrivate/${n}`, nome: `${n}.jpg`, tipo: 'image/jpeg' })); q.evento('Condivise', 'arrivate'); }); await dove(/^Una storia nuova/); await p.waitForSelector('.tela-pagina', { timeout: 20_000 }); await finche(() => stato(p), (q) => q.pagine === 3, 'tre foto, tre scene');
    // Due buone e una sparita: entrano le due, e si dice che ne manca una (l'errore 404 in console è quello della prova)
    const n = errori.length; await vai(p, '/'); await finto((q) => { q.condivise = ['arrivate/gatto', 'altrove/sparita', 'arrivate/caffe'].map((x) => ({ percorso: `/data/cache/${x}`, nome: 'x.jpg', tipo: 'image/jpeg' })); q.evento('Condivise', 'arrivate'); }); await p.getByText('Una foto condivisa non si riesce a leggere').first().waitFor(); await dove(/^Una storia nuova/); await p.waitForSelector('.tela-pagina', { timeout: 20_000 }); await finche(() => stato(p), (q) => q.pagine === 2, 'due foto, due scene'); await p.locator('.avviso.errore').getByRole('button', { name: 'Chiudi' }).first().click(); errori.length = n;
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

  // ── Quello che sa fare solo l'app ──
  it('Aggiornamenti: trova la versione nuova, la scarica con l’avanzamento, la passa ad Android; se qualcosa va storto lo dice', async () => {
    // Una versione inventata, letta dall'indirizzo vero di version.json
    await c.route(/raw\.githubusercontent\.com\/.*version\.json/, (r) => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ version: '99.0.0', date: '2030-01-02', notes: ['Una cosa nuova'] }) }));
    const b = (nome: string | RegExp): ReturnType<Page['locator']> => p.getByRole('button', { name: nome, ...(typeof nome === 'string' ? { exact: true } : {}) }), quante = (metodo: string): Promise<number> => finto(new Function('x', `return x.chiamate.filter((k) => k.pluginId === 'Aggiorna' && k.methodName === '${metodo}').length`) as (x: Finto) => number);
    await vai(p, '/impostazioni'); await p.locator('nav.schede').getByRole('link', { name: 'Aggiornamenti' }).click(); await b('Cerca aggiornamento').first().click(); await p.getByRole('heading', { name: 'È uscita la 99.0.0' }).waitFor(); await p.getByText('Una cosa nuova').waitFor();
    // Ferma a metà: si può ricominciare, e non resta nessun errore
    await b('Scarica e installa').click(); await p.getByRole('progressbar').waitFor(); await b('Ferma').click(); await b('Scarica e installa').waitFor(); assert.equal(await p.locator('.aggiornamenti .errore').count(), 0);
    for (const [codice, dice] of [['manca', /GitHub lo prepara qualche minuto dopo/], ['impronta', /non è quello pubblicato/], ['firma', /non è firmato come l’app che hai/], ['spazio', /Non c’è abbastanza spazio/], ['rete', /connessione si è interrotta/], ['boh', /Non sono riuscito a scaricarlo/]] as const) { await p.evaluate((k) => { (window as unknown as { finto: Finto }).finto.esitoScarica = k; }, codice); await b('Scarica e installa').click(); await p.locator('.aggiornamenti .errore', { hasText: dice }).waitFor(); assert.equal(await quante('installa'), 0, 'un file sbagliato non si installa mai'); }
    // La prima volta Android vuole il permesso; dopo, si installa
    await finto((x) => { x.permesso = false; }); await b('Scarica e installa').click(); await p.getByText('accendi «Consenti da questa origine»', { exact: false }).waitFor(); assert.equal(await quante('installa'), 1); await finto((x) => { x.permesso = true; }); await b('Installa').click(); await p.getByText('accendi «Consenti da questa origine»', { exact: false }).waitFor({ state: 'detached' }); assert.equal(await quante('installa'), 2);
    assert.equal(await finto((x) => x.chiamate.filter((k) => k.pluginId === 'Aggiorna' && k.methodName === 'scarica').map((k) => k.options.versione).at(-1)), '99.0.0');
    // Uscendo e tornando si ritrova pronta, senza riscaricarla
    const n = await quante('scarica'); await vai(p, '/'); await vai(p, '/impostazioni/aggiornamenti'); await b('Installa').waitFor(); assert.equal(await quante('scarica'), n); await c.unroute(/raw\.githubusercontent\.com\/.*version\.json/);
  });

  /** Quello che il telefono tiene per il widget e per il promemoria, fuori dall'app. */
  const pref = async (): Promise<{ widget: boolean; promemoria: boolean }> => JSON.parse((await byte('RICORDI/elenco.json')).toString() || '{"widget":false,"promemoria":false}') as { widget: boolean; promemoria: boolean };
  it('il diario si chiude con lo sblocco del telefono, e widget e promemoria si spengono con lui', async () => {
    await vai(p, '/impostazioni'); await p.getByRole('switch', { name: 'Sulla schermata del telefono' }).click(); await finche(pref, (x) => x.widget, 'widget acceso'); await p.getByText('Adesso mettilo', { exact: false }).waitFor(); await p.getByRole('switch', { name: 'Un promemoria al mese' }).click(); await finche(pref, (x) => x.promemoria, 'promemoria acceso');
    // Senza blocco schermo non si può; rinunciando non cambia niente; con il telefono giusto si chiude
    const conTelefono = p.getByRole('button', { name: 'Con lo sblocco del telefono' }); await finto((x) => { x.sblocco = 'manca'; }); await conTelefono.click(); await p.getByText('Il telefono non ha un blocco schermo', { exact: false }).waitFor(); await finto((x) => { x.sblocco = 'no'; }); await conTelefono.click(); await p.waitForTimeout(300); assert.ok(await conTelefono.isVisible()); await finto((x) => { x.sblocco = 'si'; }); await conTelefono.click(); await p.getByRole('button', { name: 'Chiudi adesso' }).click();
    await finche(pref, (x) => !x.widget && !x.promemoria, 'fuori dall’app non esce più niente'); await finto((x) => { x.sblocco = 'no'; }); await vai(p, '/diario/linea'); await p.getByRole('heading', { name: 'Il diario è chiuso' }).waitFor(); assert.equal(await p.getByText('Belvedere').count(), 0); await finto((x) => { x.sblocco = 'si'; }); await p.getByRole('button', { name: 'Sblocca', exact: true }).click(); await p.locator('.schede').first().waitFor(); await p.getByRole('heading', { name: 'Il diario è chiuso' }).waitFor({ state: 'detached' });
    await vai(p, '/impostazioni'); await p.getByRole('button', { name: 'Togli la chiusura' }).click(); await dentro().getByRole('button', { name: 'Togli', exact: true }).click(); await conTelefono.waitFor(); for (const nome of ['Sulla schermata del telefono', 'Un promemoria al mese']) { const l = p.getByRole('switch', { name: nome }); if (await l.isChecked()) await l.click(); }
  });

  it('scorciatoie dell’icona, widget e file toccati in una chat portano al posto giusto', async () => {
    const arriva = (azione: string): Promise<void> => p.evaluate((a) => { const f = (window as unknown as { finto: Finto }).finto; f.azione = a; f.evento('Telefono', 'arrivo'); }, azione);
    await vai(p, '/impostazioni'); await arriva('collezione'); await finche(() => p.evaluate(() => location.hash), (h) => h === '#/collezione', 'collezione'); await arriva('ricordo'); await finche(() => p.evaluate(() => location.hash), (h) => h === '#/diario/linea', 'linea del tempo'); await arriva('nuovo'); await p.getByRole('dialog').filter({ hasText: 'Una scena da una foto' }).waitFor(); await p.keyboard.press('Escape'); await arriva('riprendi'); await p.waitForSelector('.tela-pagina'); await vai(p, '/');
    await arriva('diario'); await dentro().getByRole('textbox').fill('Scritto dall’icona'); await dentro().getByRole('button', { name: /^(Aggiungi|Salva|Scrivi)/ }).last().click(); await dentro().waitFor({ state: 'detached' }); await vai(p, '/diario/pagine'); await p.getByText('Scritto dall’icona', { exact: false }).first().waitFor();
    // Un progetto salvato come file, toccato dalla chat
    await vai(p, '/editor'); await p.locator('.stampa').first().waitFor(); const n = await p.locator('.stampa').count(); await p.locator('.stampa').first().getByRole('button', { name: /^Azioni/ }).click(); await p.getByRole('menuitem', { name: 'Salva come file' }).click(); const k = (await finche(nomi, (l) => l.some((x) => /^DOCUMENTS\/.*\.lifeframed$/.test(x) && !/Life_is_Framed_\d/.test(x)), 'progetto salvato', 25_000)).find((x) => /^DOCUMENTS\/.*\.lifeframed$/.test(x) && !/Life_is_Framed_\d/.test(x))!; await p.waitForTimeout(400); disco.set('cache/arrivati/regalo', disco.get(k)!);
    await finto((x) => { x.file = { percorso: '/data/cache/arrivati/regalo', nome: 'Regalo.lifeframed' }; x.evento('Telefono', 'arrivo'); }); await p.waitForSelector('.tela-pagina', { timeout: 20_000 }); await vai(p, '/editor'); await finche(() => p.locator('.stampa').count(), (x) => x === n + 1, 'aggiunto ai progetti'); assert.ok(await finto((x) => x.chiamate.some((q) => q.methodName === 'liberaFile')), 'la copia temporanea si toglie');
  });

  it('ciò che si elimina sparisce anche dalla copia; spegnendola o cancellando tutto se ne va', async () => {
    await vai(p, '/impostazioni'); await p.getByRole('switch', { name: 'Sulla schermata del telefono' }).click(); await finche(pref, (x) => x.widget, 'widget acceso'); const mandati = (): Promise<number> => finto((x) => x.chiamate.filter((k) => k.methodName === 'ricordi').length);
    const quante = (await immagini()).length; await vai(p, '/editor'); await p.locator('.stampa').first().waitFor();
    // Un progetto con almeno una foto che non usa nessun altro: solo così, togliendolo, dalla copia deve sparire qualcosa
    const solo = await p.evaluate(() => new Promise<string>((si) => { const r = indexedDB.open('life-is-framed'); r.onsuccess = () => { const q = r.result.transaction('progetti').objectStore('progetti').getAll(); q.onsuccess = () => { const l = (q.result as { id: string; pagine: unknown }[]).map((x) => ({ id: x.id, foto: new Set(JSON.stringify(x.pagine).match(/foto-[a-z0-9]+/g) ?? []) })); si(l.find((x) => [...x.foto].some((f) => l.every((y) => y === x || !y.foto.has(f))))?.id ?? ''); }; }; })); assert.ok(solo, 'serve un progetto con una foto sua');
    await p.locator(`.stampa[data-scelta="${solo}"]`).getByRole('button', { name: /^Azioni/ }).click(); await p.getByRole('menuitem', { name: 'Elimina' }).click(); await p.locator('.avviso', { hasText: 'eliminato' }).waitFor(); const gia = await mandati(); await pausa(); await finche(mandati, (n) => n > gia, 'uscendo, i ricordi sulla schermata del telefono si rifanno subito', 4000); await finche(async () => (await immagini()).length, (n) => n < quante, 'foto del progetto eliminato tolte anche dalla copia', 25_000);
    // La copia, come i backup, non tiene il cestino; ma ciò che si rimette ci torna, foto comprese
    await vai(p, '/impostazioni/eliminati'); await p.getByRole('button', { name: 'Rimetti' }).first().click(); await p.locator('.avviso', { hasText: 'tornato al suo posto' }).waitFor(); await p.waitForTimeout(400); await pausa(); await finche(async () => (await immagini()).length, (n) => n === quante, 'foto del progetto rimesso di nuovo nella copia', 25_000);
    const leva = p.getByRole('switch', { name: /seconda copia/ }).or(p.getByLabel(/seconda copia/)).first(); await vai(p, '/impostazioni/dati'); await leva.click(); await finche(nomi, (n) => !n.some((k) => k.startsWith('DATA/')), 'copia tolta'); await leva.click(); await pausa(); await finche(slot, (x) => x.length === 1, 'riaccesa', 25_000);
    assert.ok(disco.has('RICORDI/elenco.json')); await p.getByRole('button', { name: 'Cancella tutti i dati' }).click(); await dentro().getByRole('textbox').fill('CANCELLA'); await dentro().getByRole('button', { name: 'Cancella tutto' }).click(); await p.locator('.stanza').waitFor({ timeout: 20_000 }); await p.waitForTimeout(600); assert.equal(await dentro().count(), 0, 'niente da riprendere'); assert.ok(!(await nomi()).some((k) => k.startsWith('DATA/'))); assert.ok(!disco.has('RICORDI/elenco.json'), 'sulla schermata del telefono non resta niente');
  });

  it('nessun errore nella console', () => assert.deepEqual(errori, []));
});
