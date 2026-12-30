// Fondamenta delle prove dal vivo: serve la versione costruita (www/), apre Chromium, raccoglie gli errori della pagina.
import assert from 'node:assert/strict';
import { createReadStream, existsSync, mkdtempSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { chromium, firefox, webkit, type Browser, type BrowserContext, type Download, type Locator, type Page } from 'playwright-core';
import { apriChromium } from '../../scripts/browser.mjs';
import { espandi, type Maschera } from '../../src/maschere/maschera.ts';

/** Con WWW=<cartella> le prove girano su un'altra versione costruita: serve a vedere una prova nuova fallire su quella già pubblicata. */
export const RADICE = resolve(import.meta.dirname, '../..'), WWW = process.env.WWW ? resolve(process.env.WWW) : join(RADICE, 'www'), FOTO = (n: string): string => join(RADICE, 'public/demo', `${n}.jpg`);
const TIPI: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.onnx': 'application/octet-stream', '.lfm': 'application/octet-stream', '.txt': 'text/plain' };

/** Con BROWSER=firefox, webkit o edge le stesse prove girano su un altro browser (workflow «Altri browser»). Di serie: Chromium. */
export const MOTORE = process.env.BROWSER ?? 'chromium';
async function apriBrowser(altri: readonly string[] = []): Promise<Browser> {
  if (MOTORE === 'firefox') return firefox.launch();
  if (MOTORE === 'edge') return chromium.launch({ channel: 'msedge' });
  if (MOTORE !== 'webkit') return await apriChromium(altri.length ? { args: ['--no-sandbox', '--force-color-profile=srgb', ...altri] } : {}) as Browser;
  // In una sessione usa e getta WebKit non salva le immagini nell'archivio: serve un profilo vero, uno per scheda
  const aperti: BrowserContext[] = [];
  return { newContext: async (o: Parameters<Browser['newContext']>[0]) => { const c = await webkit.launchPersistentContext(mkdtempSync(join(tmpdir(), 'lif-')), o); aperti.push(c); return c; }, close: async () => { for (const c of aperti) await c.close().catch(() => {}); } } as unknown as Browser;
}

export interface Prova { base: string; browser: Browser; chiudi: () => Promise<void>; ferma: () => Promise<void>; /** Quante richieste sono uscite verso altri siti. */ fuori: string[] }
/** Piccolo server statico sotto un sottopercorso, come GitHub Pages: scopre subito gli indirizzi assoluti sbagliati. */
export async function avvia(cartella = WWW, /** Opzioni in più per Chromium, per esempio un microfono finto. */ altri: readonly string[] = []): Promise<Prova> {
  if (!existsSync(join(cartella, 'index.html'))) throw new Error('Manca www/: esegui prima «npm run build».');
  const s = createServer((r, a) => { const u = decodeURIComponent(new URL(r.url ?? '/', 'http://x').pathname); if (!u.startsWith('/Life_is_Framed/')) { a.writeHead(404).end(); return; } let f = join(cartella, u.slice('/Life_is_Framed/'.length)); if (!f.startsWith(cartella)) { a.writeHead(403).end(); return; } if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html'); if (!existsSync(f)) { a.writeHead(404).end(); return; } a.writeHead(200, { 'content-type': TIPI[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-cache' }); createReadStream(f).pipe(a); });
  await new Promise<void>((si) => s.listen(0, '127.0.0.1', si));
  const porta = (s.address() as { port: number }).port, browser = await apriBrowser(altri);
  const ferma = (): Promise<void> => new Promise((si) => { if (!s.listening) { si(); return; } s.close(() => si()); s.closeAllConnections(); });
  return { base: `http://127.0.0.1:${porta}/Life_is_Framed/`, browser, fuori: [], ferma, chiudi: async () => { await browser.close(); await ferma(); } };
}

export interface Scheda { c: BrowserContext; p: Page; errori: string[] }
/**
 * Con LENTO=1 le stesse prove girano su un computer affaticato: la pagina ogni tanto si blocca, i fotogrammi arrivano tardi, l'archivio risponde piano. LENTO=2 è il doppio.
 * Una prova che cade solo così scommette sul tempo, e prima o poi cade anche sui server di GitHub: si corregge la prova, o l'app se il difetto è suo.
 */
const LENTO = Number(process.env.LENTO ?? 0);
function affatica(quanto: number): void {
  // L'orologio e l'attesa veri: una prova può metterne di finti
  const ora = performance.now.bind(performance), aspetta = window.setTimeout.bind(window), capita = (q: number): boolean => Math.random() < q, giro = (): void => { if (capita(0.25)) { const fine = ora() + 20 + Math.random() * 300 * quanto; while (ora() < fine) { /* occupato */ } } aspetta(giro, Math.random() * 500); }; aspetta(giro, 50);
  // Un fotogramma in ritardo è in ritardo per tutti: chi disegna e chi guarda restano nell'ordine in cui si sono messi in fila
  const vera = window.requestAnimationFrame.bind(window), fila = new Map<number, FrameRequestCallback>(); let n = 0, chiesto = false;
  const quadro = (q: number): void => { chiesto = false; const fino = n; for (const [id, f] of fila) { if (id > fino) break; fila.delete(id); try { f(q); } catch (e) { reportError(e); } } }, chiedi = (): void => { vera(quadro); };
  window.requestAnimationFrame = (f) => { fila.set(++n, f); if (!chiesto) { chiesto = true; if (capita(0.1)) aspetta(chiedi, Math.random() * 250 * quanto); else chiedi(); } return n; };
  window.cancelAnimationFrame = (id) => { fila.delete(id); };
  for (const nome of ['getAll', 'get'] as const) { const legge = IDBObjectStore.prototype[nome] as (...a: unknown[]) => IDBRequest; (IDBObjectStore.prototype as unknown as Record<string, unknown>)[nome] = function (this: IDBObjectStore, ...a: unknown[]): IDBRequest { if (capita(0.6)) for (let i = 0, k = Math.random() * 300 * quanto; i < k; i++) this.count(); return legge.apply(this, a); }; }
}
interface Lavori { /** Letture e scritture dell'archivio non ancora finite. */ archivio: number }
/** Il tavolo dell'editor segna qui il fotogramma che ha chiesto: finché c'è, ciò che si vede è la scena di prima. */
interface Appiglio { ed?: { tavolo: { rAF: number } | null } }
const pausa = (ms: number): Promise<void> => new Promise((si) => { setTimeout(si, ms); });
/** Aspetta che la pagina abbia finito ciò che ha già cominciato: l'archivio, i pezzi di programma in arrivo, le animazioni brevi, il disegno. Su un computer veloce sono tre fotogrammi, su uno lento quanto serve. */
export async function quiete(p: Page, max = 6000): Promise<void> {
  const fatto = p.evaluate(async (max) => {
    const da = performance.now(), w = window as unknown as { __lavori?: Lavori; __lif?: Appiglio }, disegnato = (): Promise<void> => new Promise((si) => { const t = setTimeout(si, 300); requestAnimationFrame(() => { clearTimeout(t); setTimeout(si); }); });
    for (let fermi = 0; fermi < 3 && performance.now() - da < max;) {
      await disegnato(); const breve = performance.now() - da < 1500 && document.getAnimations().some((a) => a.playState === 'running' && Number.isFinite(Number(a.effect?.getComputedTiming().endTime)));
      fermi = w.__lavori?.archivio || w.__lif?.ed?.tavolo?.rAF || breve || document.querySelector('#contenuto > .attesa') ? 0 : fermi + 1;
    }
  }, max).catch(() => { /* la pagina si sta ricaricando: chi l'ha chiesto aspetta da sé */ });
  await Promise.race([fatto, pausa(max + 1500)]); // con l'orologio finto di una prova i fotogrammi possono non arrivare mai
}
/** Aspetta che la scena sullo schermo sia quella dell'editor: due fotogrammi di fila senza niente da ridisegnare. Da usare prima di guardare la tela. */
export const disegnata = (p: Page): Promise<void> => p.evaluate(async () => { const da = performance.now(); for (let fermi = 0; fermi < 2;) { await new Promise<void>((si) => { requestAnimationFrame(() => setTimeout(si)); }); fermi = (window as unknown as { __lif?: Appiglio }).__lif?.ed?.tavolo?.rAF ? 0 : fermi + 1; if (performance.now() - da > 8000) throw new Error('la scena non finisce di disegnarsi'); } });
/** Una pausa fissa è una scommessa su quanto è veloce il computer: su quelli di GitHub ogni tanto si perdeva. Passato il tempo chiesto si aspetta anche che la pagina abbia finito. Sotto i 100 ms è il ritmo di un gesto, e resta com'è. */
function conCalma(p: Page): void { const vera = p.waitForTimeout.bind(p); p.waitForTimeout = async (ms) => { await vera(ms); if (ms >= 100) await quiete(p); }; }
export async function scheda(v: Prova, o: { w?: number; h?: number; tocco?: boolean; c?: BrowserContext; sw?: boolean; /** Lingua del dispositivo, per esempio «de-DE». */ lingua?: string } = {}): Promise<Scheda> {
  const c = o.c ?? await v.browser.newContext({ viewport: { width: o.w ?? 1440, height: o.h ?? 900 }, hasTouch: !!o.tocco, ...(MOTORE === 'firefox' ? {} : { isMobile: !!o.tocco }), deviceScaleFactor: o.tocco ? 2 : 1, locale: o.lingua ?? 'it-IT', acceptDownloads: true, serviceWorkers: o.sw ? 'allow' : 'block', ...(MOTORE === 'chromium' || MOTORE === 'edge' ? { permissions: ['clipboard-read', 'clipboard-write'] } : {}) });
  await c.addInitScript(() => {
    const l: Lavori = ((window as unknown as { __lavori: Lavori }).__lavori = { archivio: 0 }), vera = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (this: IDBDatabase, ...a: Parameters<IDBDatabase['transaction']>): IDBTransaction { const t = vera.apply(this, a), fine = (): void => { l.archivio--; }; l.archivio++; t.addEventListener('complete', fine); t.addEventListener('abort', fine); return t; };
  });
  if (LENTO) await c.addInitScript(affatica, LENTO);
  const p = await c.newPage(), errori: string[] = [];
  p.setDefaultTimeout(15_000); conCalma(p);
  // La rete verso l'esterno non serve alle prove: si blocca e si tiene il conto
  await c.route((u) => !u.href.startsWith(v.base) && /^https?:/.test(u.protocol), (r) => { v.fuori.push(r.request().url()); return r.abort(); });
  p.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|ERR_INTERNET_DISCONNECTED/.test(m.text())) errori.push(m.text()); }); p.on('pageerror', (e) => errori.push(`${e.message}\n${(e.stack ?? '').split('\n').slice(1, 4).join('\n')}`));
  await p.goto(v.base); await p.waitForSelector('#contenuto');
  return { c, p, errori };
}
/** Apre un'area e aspetta che ci sia davvero: ogni area è un pezzo di programma a parte, e la prima volta si scarica. */
export const vai = async (p: Page, dove: string): Promise<void> => { await p.evaluate((d) => new Promise<void>((si) => { if (location.hash === `#${d}`) { si(); return; } addEventListener('hashchange', () => si(), { once: true }); location.hash = d; }), dove); await p.waitForTimeout(250); await p.locator('#contenuto > .attesa').waitFor({ state: 'detached' }); };
export async function scegliFile(p: Page, bottone: Locator, file: string | string[] | { name: string; mimeType: string; buffer: Buffer } | { name: string; mimeType: string; buffer: Buffer }[]): Promise<void> { const [fc] = await Promise.all([p.waitForEvent('filechooser'), bottone.click()]); await fc.setFiles(file as string[]); }
/** Importa una foto dalla Home e aspetta l'editor. */
export async function importa(p: Page, file: string | string[] | { name: string; mimeType: string; buffer: Buffer }): Promise<void> { await scegliFile(p, p.getByRole('button', { name: 'Importa una foto', exact: true }).first(), file as string); await p.waitForSelector('.tela-pagina', { timeout: 30_000 }); await p.waitForTimeout(500); }

export interface Riquadro { x: number; y: number; w: number; h: number }
/** Dove sta la foto sullo schermo. L'editor sa subito la misura nuova, ma la disegna al fotogramma dopo: chi misura in mezzo trova il posto vecchio, e mette le dita lì. Si aspetta che lo schermo sia d'accordo con l'editor, e fermo. */
export const foglio = (p: Page): Promise<Riquadro> => p.evaluate(async () => {
  const misura = (): Riquadro => { const r = document.querySelector('.tela-pagina')!.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }, vicini = (a: number, b: number): boolean => Math.abs(a - b) < 1.5, da = performance.now(); let prima = misura();
  for (;;) {
    await new Promise<void>((si) => { requestAnimationFrame(() => setTimeout(si)); }); const r = misura(), palco = document.querySelector('.tela-pagina')!.closest('.palco')?.getBoundingClientRect(), ed = palco && (window as unknown as { __lif?: { ed?: { pagina: { w: number }; stato: { vista: { zoom: number; x: number; y: number } } } } }).__lif?.ed, v = ed?.stato.vista;
    if (vicini(r.x, prima.x) && vicini(r.y, prima.y) && vicini(r.w, prima.w) && (!v || (vicini(r.x - palco!.x, v.x) && vicini(r.y - palco!.y, v.y) && vicini(r.w, ed!.pagina.w * v.zoom)))) return r;
    if (performance.now() - da > 8000) throw new Error(`la foto non sta ferma: sullo schermo ${JSON.stringify(r)}, nell'editor ${JSON.stringify(v)}`); prima = r;
  }
});
export async function trascina(p: Page, a: [number, number], b: [number, number], passi = 12): Promise<void> { await p.mouse.move(...a); await p.mouse.down(); for (let i = 1; i <= passi; i++) await p.mouse.move(a[0] + ((b[0] - a[0]) * i) / passi, a[1] + ((b[1] - a[1]) * i) / passi); await p.mouse.up(); }
type Posto = [number, number];
/** Dita vere: più di una insieme, tenute ferme, trascinate, con il tempo che passa. Playwright sa fare solo un tocco alla volta, quindi si parla con il motore di Chromium; negli altri browser queste prove si saltano. */
export interface Dita { colpo: (...dove: Posto[]) => Promise<void>; /** Due tocchi di fila nello stesso punto. */ doppio: (dove: Posto) => Promise<void>; tieni: (dove: Posto, ms?: number, intanto?: () => Promise<void>) => Promise<void>; /** Trascina un dito; «intanto» gira prima di alzarlo. «ms» è quanto dura ogni passo: pochi = un colpo veloce. */ trascina: (da: Posto, a: Posto, o?: { passi?: number; ms?: number; prima?: number; intanto?: () => Promise<void> }) => Promise<void>; /** Due dita: distanza e angolo prima e dopo. */ pizzico: (centro: Posto, da: number, a: number, gradi?: number) => Promise<void> }
export const CON_LE_DITA = MOTORE === 'chromium' || MOTORE === 'edge';
/** Il dito ha il suo orologio: ogni mossa porta scritta l'ora in cui è fatta, e la pagina misura con quella. Se il computer di prova si ferma mezzo secondo a metà di un colpetto, resta un colpetto. */
export async function dita(p: Page): Promise<Dita> {
  let ora = 0; const s = await p.context().newCDPSession(p), manda = async (type: 'touchStart' | 'touchMove' | 'touchEnd', l: readonly Posto[]): Promise<void> => { await s.send('Input.dispatchTouchEvent', { type, touchPoints: l.map(([x, y], id) => ({ x, y, id })), timestamp: ora / 1000 }); };
  const adesso = (): void => { ora = Math.max(ora + 1, Date.now()); }, passa = async (ms: number): Promise<void> => { ora += ms; await pausa(Math.max(0, ora - Date.now())); };
  // Una pressione lunga la conta la pagina, da quando sente il dito: si aspetta che abbia avuto il tempo di accorgersene
  const fermo = async (ms: number): Promise<void> => { await pausa(ms); await p.evaluate(() => new Promise<void>((si) => { setTimeout(si); })); adesso(); };
  return {
    colpo: async (...dove) => { adesso(); await manda('touchStart', dove); await passa(50); await manda('touchEnd', []); },
    doppio: async (dove) => { adesso(); await manda('touchStart', [dove]); await passa(50); await manda('touchEnd', []); await passa(90); await manda('touchStart', [dove]); await passa(50); await manda('touchEnd', []); },
    tieni: async (dove, ms = 700, intanto) => { adesso(); await manda('touchStart', [dove]); await fermo(ms); try { await intanto?.(); } finally { adesso(); await manda('touchEnd', []); } },
    trascina: async (da, a, o = {}) => { const n = o.passi ?? 10; adesso(); await manda('touchStart', [da]); await (o.prima ? fermo(o.prima) : passa(20)); for (let i = 1; i <= n; i++) { await manda('touchMove', [[da[0] + ((a[0] - da[0]) * i) / n, da[1] + ((a[1] - da[1]) * i) / n]]); await passa(o.ms ?? 16); } try { if (o.intanto) { await o.intanto(); adesso(); } } finally { await manda('touchEnd', []); } },
    pizzico: async ([x, y], da, a, gradi = 0) => { const due = (d: number, g: number): Posto[] => { const r = (g * Math.PI) / 180; return [[x - (Math.cos(r) * d) / 2, y - (Math.sin(r) * d) / 2], [x + (Math.cos(r) * d) / 2, y + (Math.sin(r) * d) / 2]]; }; adesso(); await manda('touchStart', due(da, 0)); await passa(30); for (let i = 1; i <= 12; i++) { await manda('touchMove', due(da + ((a - da) * i) / 12, (gradi * i) / 12)); await passa(16); } await manda('touchEnd', []); },
  };
}
/** Il centro di qualcosa sullo schermo, quando ha smesso di muoversi: un pannello che si apre ci mette qualche fotogramma. */
export const centro = async (l: Locator): Promise<Posto> => {
  const r = await l.evaluate(async (e) => { const misura = (): Riquadro => { const q = e.getBoundingClientRect(); return { x: q.x, y: q.y, w: q.width, h: q.height }; }, da = performance.now(); for (let prima = misura(); ;) { await new Promise<void>((si) => { requestAnimationFrame(() => setTimeout(si)); }); const q = misura(); if ((Math.abs(q.x - prima.x) < 0.5 && Math.abs(q.y - prima.y) < 0.5 && q.w === prima.w && q.h === prima.h) || performance.now() - da > 3000) return q; prima = q; } });
  assert.ok(r.w && r.h, 'non si vede'); return [r.x + r.w / 2, r.y + r.h / 2];
};
/** Trascina tra due punti della foto, dati in frazioni. */
export async function sulla(p: Page, a: [number, number], b: [number, number]): Promise<void> { const r = await foglio(p); await trascina(p, [r.x + r.w * a[0], r.y + r.h * a[1]], [r.x + r.w * b[0], r.y + r.h * b[1]]); }

interface El { id: string; tipo: string; nome: string; x: number; y: number; w: number; h: number; maschera: string | null; soggetto: string | null; [k: string]: unknown }
export interface Stato { titolo: string; tipo: string; modo: string; elementi: El[]; pagine: number; indice: number; puoAnnullare: boolean; salvataggio: string }
/** Legge lo stato dell'editor attraverso il gancio delle prove (sola lettura: le azioni passano sempre dall'interfaccia). */
export const stato = (p: Page): Promise<Stato> => p.evaluate(() => { const { ed } = (window as unknown as { __lif: { ed: { pagina: { modo: string; elementi: unknown[] }; stato: { progetto: { titolo: string; tipo: string; pagine: unknown[] }; indice: number; salvataggio: string }; storia: { puoAnnullare: boolean } } } }).__lif; return JSON.parse(JSON.stringify({ titolo: ed.stato.progetto.titolo, tipo: ed.stato.progetto.tipo, modo: ed.pagina.modo, elementi: ed.pagina.elementi, pagine: ed.stato.progetto.pagine.length, indice: ed.stato.indice, puoAnnullare: ed.storia?.puoAnnullare, salvataggio: ed.stato.salvataggio })); }) as Promise<Stato>;
export const trova = (s: Stato, tipo: string): El[] => s.elementi.filter((e) => e.tipo === tipo);
/** Rilegge una maschera dall'archivio del browser, così com'è stata salvata. */
export async function mascheraSalvata(p: Page, id: string): Promise<Maschera> {
  const b64 = await finche(() => p.evaluate((k) => new Promise<string>((si) => { const r = indexedDB.open('life-is-framed'); r.onsuccess = () => { const q = r.result.transaction('risorse').objectStore('risorse').get(k); q.onsuccess = () => { void (async () => { if (!q.result) { si(''); return; } const b = new Uint8Array(await (q.result as { blob: Blob }).blob.arrayBuffer()); let t = ''; for (const x of b) t += String.fromCharCode(x); si(btoa(t)); })(); }; }; }), id), (x) => x !== '', 'maschera nell’archivio');
  return espandi(new Uint8Array(Buffer.from(b64, 'base64')));
}
/** Chiude tutto ciò che sta sopra la pagina: menu, finestre, pannelli, scelte in corso. */
export async function sgombra(p: Page): Promise<void> {
  for (let i = 0; i < 4 && await p.locator('.menu, dialog[open]').count(); i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(200); }
  for (const l of [p.locator('.foglio-ai').getByRole('button', { name: 'Chiudi' }), p.locator('.foglio-basso .fatto'), p.locator('.barra-regola').getByRole('button', { name: 'Fatto' }), p.locator('.barra-scelta').getByRole('button', { name: 'Fatto' })]) if (await l.count()) await l.first().click();
}
/** Per le prove che si passano la stessa pagina, in «afterEach»: se una cade, scrive dov'era e chiude ciò che ha lasciato aperto. Quella dopo parte pulita, e nel registro resta la causa invece di una fila di conseguenze. */
export const seCade = (quale: () => Page) => async (t: unknown): Promise<void> => {
  const { passed, name } = t as { passed?: boolean; name?: string }; if (passed !== false) return; let p: Page; try { p = quale(); } catch { return; /* la pagina non è mai nata */ }
  console.log(`«${name}»: ${await p.evaluate(() => `${location.hash || '#/'}, aperti: ${[...document.querySelectorAll('.menu, dialog[open], .foglio-ai, .foglio-basso, .barra-regola, .barra-scelta, .avviso')].map((e) => `${e.classList[0] ?? e.tagName.toLowerCase()} «${(e.textContent ?? '').trim().slice(0, 40)}»`).join(', ') || 'niente'}`).catch((e: unknown) => (e as Error).message)}`);
  await sgombra(p).catch(() => { /* la prova dopo dirà che cosa manca */ });
};
export async function finche<T>(f: () => Promise<T>, ok: (v: T) => boolean, che: string, ms = 12_000): Promise<T> { const t = Date.now(); for (;;) { const v = await f(); if (ok(v)) return v; if (Date.now() - t > ms) assert.fail(`${che}: non è successo entro ${ms / 1000} s (ultimo valore: ${JSON.stringify(v)?.slice(0, 300)})`); await new Promise((r) => setTimeout(r, 120)); } }
export async function scarica(p: Page, f: () => Promise<unknown>): Promise<{ nome: string; percorso: string; d: Download }> { const [d] = await Promise.all([p.waitForEvent('download', { timeout: 90_000 }), f()]); return { nome: d.suggestedFilename(), percorso: (await d.path())!, d }; }
/** Un backup completo fatto con la 1.0.0: progetti di ogni tipo, diario, luoghi, collezione, una foto con la sua selezione. Non si rigenera: deve riaprirsi con ogni versione futura. */
export const PIENO = join(RADICE, 'tests/dati/backup-schema-1.lifeframed');
/** Ripristina un backup passando dalle Impostazioni, come farebbe chiunque. */
export async function ripristina(p: Page, file = PIENO, dice = (testo: string): string => testo): Promise<void> { await vai(p, '/impostazioni/dati'); await scegliFile(p, p.getByRole('button', { name: dice('Ripristina'), exact: true }), file); await p.locator('dialog[open]').getByRole('button', { name: dice('Aggiungi ai miei dati') }).click(); await p.locator('dialog[open]').waitFor({ state: 'detached' }); await p.waitForTimeout(400); }
/** Le righe di una tabella, lette dal database e non dallo schermo. Di foto e suoni resta il peso, non il contenuto. */
export const tabella = <T = Record<string, unknown>>(p: Page, t: string): Promise<T[]> => p.evaluate((t) => new Promise<unknown[]>((si, no) => { const r = indexedDB.open('life-is-framed'); r.onerror = () => no(r.error); r.onsuccess = () => { const q = r.result.transaction(t).objectStore(t).getAll(); q.onsuccess = () => si(q.result.map((x: unknown) => { const { blob, ...resto } = x as { blob?: Blob }; return JSON.parse(JSON.stringify(blob ? { ...resto, byte: blob.size } : resto)) as unknown; })); }; }), t) as Promise<T[]>;
export const pulita = (s: Scheda): void => assert.deepEqual(s.errori, [], 'errori nella console');

// ── Controlli di ogni schermata ──
export const PAGINE = ['/', '/editor', '/studio', '/studio/cornice', '/studio/storie', '/studio/tavole', '/studio/personaggi', '/diario', '/diario/pagine', '/diario/pagine/d-1', '/diario/linea', '/diario/luoghi', '/diario/muri', '/diario/giochi', '/diario/sfide', '/libreria', '/libreria/foto', '/libreria/suoni', '/libreria/moodboard', '/libreria/pacchetti', '/libreria/esportazioni', '/libreria/contorni', '/libreria/atmosfere', '/libreria/modelli', '/libreria/temi', '/libreria/font', '/libreria/raccolte', '/libreria/tuoi', '/collezione', '/collezione/statistiche', '/collezione/serie', '/collezione/gioco/gioco-lis1', '/collezione/gioco/g-fire', '/impostazioni', '/impostazioni/gesti', '/impostazioni/scorciatoie', '/impostazioni/dati', '/impostazioni/eliminati', '/impostazioni/informazioni', '/scarica', '/assistente', '/assistente/automazioni', '/assistente/foto', '/assistente/cronologia', '/impara'];
/** Cerca nella pagina visibile ciò che esce dai bordi, i testi tagliati nei pulsanti e i controlli senza nome. */
export const guai = (p: Scheda['p']): Promise<string[]> => p.evaluate(() => {
  const g: string[] = [], c = document.getElementById('contenuto')!, W = innerWidth, /** Una fila che si scorre di lato, come i pulsanti in cima a una pagina sul telefono: ciò che resta fuori ci si arriva. */ inFila = (e: Element): Element | null => { for (let x = e.parentElement; x && x !== c; x = x.parentElement) if (x.scrollWidth > x.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(x).overflowX)) return x; return null; }; if (c.scrollWidth > c.clientWidth + 1) g.push(`scorre in orizzontale: ${c.scrollWidth} > ${c.clientWidth}`);
  for (const e of document.querySelectorAll<HTMLElement>('button, a, input, select, textarea, [role=button]')) {
    const r = e.getBoundingClientRect(); if (!r.width || !r.height || e.closest('.stanza-voci') || getComputedStyle(e).visibility === 'hidden') continue; const nome = (e.getAttribute('aria-label') || e.getAttribute('title') || e.textContent || (e as HTMLInputElement).placeholder || (e.closest('label')?.textContent ?? '') || (e.id && document.querySelector(`label[for="${e.id}"]`)?.textContent) || '').trim();
    if (!nome) g.push(`senza nome: ${e.outerHTML.slice(0, 110)}`); const scorre = e.closest('.schede, .gettoni, .gruppi, .striscia, .scorre-x, .cassettiera, table') ?? inFila(e); if (!scorre && (r.right > W + 1 || r.left < -1)) g.push(`fuori dallo schermo: ${nome.slice(0, 40)}`); if ((e.tagName === 'BUTTON' || e.classList.contains('p')) && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow !== 'visible') g.push(`testo tagliato: ${nome.slice(0, 40)}`);
  }
  for (const n of document.querySelectorAll<HTMLElement>('nav.schede')) { const a = n.querySelector('[aria-current]')?.getBoundingClientRect(), r = n.getBoundingClientRect(); if (!a) g.push('nessuna scheda aperta'); else if (a.left < r.left - 2 || a.right > r.right + 2) g.push('la scheda aperta è fuori vista'); }
  for (const d of document.querySelectorAll<HTMLElement>('dialog[open]')) { const r = d.getBoundingClientRect(); if (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > innerHeight + 1) g.push('la finestra esce dallo schermo'); if (W <= 640 && r.width < W - 1) g.push('la finestra non riempie la larghezza'); const t = d.querySelector('h2')?.getBoundingClientRect(); if (t && t.left - r.left < 12) g.push('il titolo della finestra tocca il bordo'); const b = d.querySelector<HTMLElement>('.corpo'); if (b && b.scrollWidth > b.clientWidth + 1) g.push('la finestra scorre in orizzontale'); }
  for (const e of document.querySelectorAll<HTMLElement>('.taglia')) if (e.scrollWidth > e.clientWidth + 1 && e.getBoundingClientRect().width > 1 && /flex|grid/.test(getComputedStyle(e).display)) g.push(`tagliato senza puntini: ${(e.textContent ?? '').slice(0, 40)}`);
  const barra = [...document.querySelectorAll<HTMLElement>('.nav a:not(.marchio) > span:last-child')].map((e) => { const o = document.createRange(); o.selectNodeContents(e); return { nome: e.textContent, r: o.getBoundingClientRect() }; }).filter((x) => x.r.width > 2); for (const [i, x] of barra.entries()) { const y = barra[i + 1]; if (y && Math.abs(x.r.top - y.r.top) < 4 && x.r.right > y.r.left - 1) g.push(`nella barra si toccano «${x.nome}» e «${y.nome}»`); }
  for (const e of document.querySelectorAll<HTMLElement>('h1, h2, h3, p, strong')) { const r = e.getBoundingClientRect(); if (r.width && r.right > W + 2 && !e.closest('.schede, .gettoni, .striscia, table')) g.push(`testo fuori: ${(e.textContent ?? '').slice(0, 40)}`); }
  return g;
});

/** Guarda come la pagina usa lo schermo: larghezza, righe piene, forma delle schede, posto della navigazione. */
export const spazio = (p: Scheda['p']): Promise<string[]> => p.evaluate(() => {
  const g: string[] = [], c = document.getElementById('contenuto')!, m = c.getBoundingClientRect(), a = c.querySelector<HTMLElement>('.pagina-area'), n = document.querySelector('.nav')!.getBoundingClientRect(); if (!a) return ['manca la pagina'];
  if (innerWidth > 820 ? Math.abs(n.right - m.left) > 1 || n.height < innerHeight - 1 || n.width > innerWidth * 0.11 : Math.abs(n.bottom - innerHeight) > 1 || parseFloat(getComputedStyle(a).paddingBottom) < n.height - 1) g.push('la navigazione copre la fine della pagina, o non sta al suo posto');
  const dentro = (e: HTMLElement): [number, number] => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return [r.left + parseFloat(s.paddingLeft), r.left + e.clientWidth - parseFloat(s.paddingRight)]; }, [sx, dx] = dentro(a), usa = (dx - sx) / c.clientWidth; if (usa < 0.9) g.push(`la pagina usa il ${Math.round(usa * 100)}% della larghezza`); if (Math.abs(sx - m.left - (m.left + c.clientWidth - dx)) > 1) g.push('i margini non sono uguali');
  for (const e of a.querySelectorAll<HTMLElement>('.modelli, .stampe, .griglia-voci, .pezzi, .griglia-giochi, .luoghi, .ricordi-gioco, .sfide, .voci-linea, .campioni')) {
    const f = [...e.children] as HTMLElement[], [i, d] = dentro(e), y = f[0]?.offsetTop ?? 0, riga = f.filter((x) => Math.abs(x.offsetTop + x.offsetHeight - y - f[0]!.offsetHeight) < 3 || Math.abs(x.offsetTop - y) < 3); if (!f.length || f.length === riga.length) continue; // una riga sola può restare a metà
    const fine = Math.max(...riga.map((x) => i + x.offsetLeft + x.offsetWidth - f[0]!.offsetLeft)); if (d - fine > 3) g.push(`${e.className}: la riga si ferma ${Math.round(d - fine)} pixel prima`);
  }
  for (const e of a.querySelectorAll('.modello .anteprima')) { const r = e.getBoundingClientRect(); if (Math.abs(r.width / r.height - 1.5) > 0.02) g.push(`anteprima deformata: ${Math.round(r.width)}×${Math.round(r.height)}`); }
  for (const e of a.querySelectorAll<HTMLElement>('.copertina:not(.mini)')) { const [w, h] = [e.offsetWidth, e.offsetHeight]; /* misure prima delle rotazioni: sullo scaffale le scatole sono girate */ if (h && Math.abs(w / h - 0.75) > 0.02) g.push(`copertina deformata: ${w}×${h}`); }
  for (const e of a.querySelectorAll('.modello, .stampa, .tessera-gioco, .luogo, .pezzo, .tessera-voce')) { const r = e.getBoundingClientRect(); if (innerHeight > 600 && r.height > innerHeight * 0.8) g.push(`${e.className} alta ${Math.round(r.height)} su ${innerHeight}`); if (r.width && r.width < 88) g.push(`${e.className} larga solo ${Math.round(r.width)}`); }
  return [...new Set(g)];
});
