// Fondamenta delle prove dal vivo: serve la versione costruita (www/), apre Chromium, raccoglie gli errori della pagina.
import assert from 'node:assert/strict';
import { createReadStream, existsSync, mkdtempSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { chromium, firefox, webkit, type Browser, type BrowserContext, type Download, type Locator, type Page } from 'playwright-core';
import { apriChromium } from '../../scripts/browser.mjs';
import { espandi, type Maschera } from '../../src/maschere/maschera.ts';

export const RADICE = resolve(import.meta.dirname, '../..'), WWW = join(RADICE, 'www'), FOTO = (n: string): string => join(RADICE, 'public/demo', `${n}.jpg`);
const TIPI: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.onnx': 'application/octet-stream', '.lfm': 'application/octet-stream', '.txt': 'text/plain' };

/** Con BROWSER=firefox, webkit o edge le stesse prove girano su un altro browser (workflow «Altri browser»). Di serie: Chromium. */
export const MOTORE = process.env.BROWSER ?? 'chromium';
async function apriBrowser(): Promise<Browser> {
  if (MOTORE === 'firefox') return firefox.launch();
  if (MOTORE === 'edge') return chromium.launch({ channel: 'msedge' });
  if (MOTORE !== 'webkit') return await apriChromium() as Browser;
  // In una sessione usa e getta WebKit non salva le immagini nell'archivio: serve un profilo vero, uno per scheda
  const aperti: BrowserContext[] = [];
  return { newContext: async (o: Parameters<Browser['newContext']>[0]) => { const c = await webkit.launchPersistentContext(mkdtempSync(join(tmpdir(), 'lif-')), o); aperti.push(c); return c; }, close: async () => { for (const c of aperti) await c.close().catch(() => {}); } } as unknown as Browser;
}

export interface Prova { base: string; browser: Browser; chiudi: () => Promise<void>; ferma: () => Promise<void>; /** Quante richieste sono uscite verso altri siti. */ fuori: string[] }
/** Piccolo server statico sotto un sottopercorso, come GitHub Pages: scopre subito gli indirizzi assoluti sbagliati. */
export async function avvia(cartella = WWW): Promise<Prova> {
  if (!existsSync(join(cartella, 'index.html'))) throw new Error('Manca www/: esegui prima «npm run build».');
  const s = createServer((r, a) => { const u = decodeURIComponent(new URL(r.url ?? '/', 'http://x').pathname); if (!u.startsWith('/Life_is_Framed/')) { a.writeHead(404).end(); return; } let f = join(cartella, u.slice('/Life_is_Framed/'.length)); if (!f.startsWith(cartella)) { a.writeHead(403).end(); return; } if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html'); if (!existsSync(f)) { a.writeHead(404).end(); return; } a.writeHead(200, { 'content-type': TIPI[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-cache' }); createReadStream(f).pipe(a); });
  await new Promise<void>((si) => s.listen(0, '127.0.0.1', si));
  const porta = (s.address() as { port: number }).port, browser = await apriBrowser();
  const ferma = (): Promise<void> => new Promise((si) => { if (!s.listening) { si(); return; } s.close(() => si()); s.closeAllConnections(); });
  return { base: `http://127.0.0.1:${porta}/Life_is_Framed/`, browser, fuori: [], ferma, chiudi: async () => { await browser.close(); await ferma(); } };
}

export interface Scheda { c: BrowserContext; p: Page; errori: string[] }
export async function scheda(v: Prova, o: { w?: number; h?: number; tocco?: boolean; c?: BrowserContext; sw?: boolean } = {}): Promise<Scheda> {
  const c = o.c ?? await v.browser.newContext({ viewport: { width: o.w ?? 1440, height: o.h ?? 900 }, hasTouch: !!o.tocco, ...(MOTORE === 'firefox' ? {} : { isMobile: !!o.tocco }), deviceScaleFactor: o.tocco ? 2 : 1, locale: 'it-IT', acceptDownloads: true, serviceWorkers: o.sw ? 'allow' : 'block', ...(MOTORE === 'chromium' || MOTORE === 'edge' ? { permissions: ['clipboard-read', 'clipboard-write'] } : {}) });
  const p = await c.newPage(), errori: string[] = [];
  p.setDefaultTimeout(15_000);
  // La rete verso l'esterno non serve alle prove: si blocca e si tiene il conto
  await c.route((u) => !u.href.startsWith(v.base) && /^https?:/.test(u.protocol), (r) => { v.fuori.push(r.request().url()); return r.abort(); });
  p.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|ERR_INTERNET_DISCONNECTED/.test(m.text())) errori.push(m.text()); }); p.on('pageerror', (e) => errori.push(`${e.message}\n${(e.stack ?? '').split('\n').slice(1, 4).join('\n')}`));
  await p.goto(v.base); await p.waitForSelector('#contenuto');
  return { c, p, errori };
}
export const vai = async (p: Page, dove: string): Promise<void> => { await p.evaluate((d) => { location.hash = d; }, dove); await p.waitForTimeout(250); };
export async function scegliFile(p: Page, bottone: Locator, file: string | string[] | { name: string; mimeType: string; buffer: Buffer } | { name: string; mimeType: string; buffer: Buffer }[]): Promise<void> { const [fc] = await Promise.all([p.waitForEvent('filechooser'), bottone.click()]); await fc.setFiles(file as string[]); }
/** Importa una foto dalla Home e aspetta l'editor. */
export async function importa(p: Page, file: string | string[] | { name: string; mimeType: string; buffer: Buffer }): Promise<void> { await scegliFile(p, p.getByRole('button', { name: 'Importa una foto', exact: true }).first(), file as string); await p.waitForSelector('.tela-pagina', { timeout: 30_000 }); await p.waitForTimeout(500); }

export interface Riquadro { x: number; y: number; w: number; h: number }
export const foglio = (p: Page): Promise<Riquadro> => p.evaluate(() => { const r = document.querySelector('.tela-pagina')!.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
export async function trascina(p: Page, a: [number, number], b: [number, number], passi = 12): Promise<void> { await p.mouse.move(...a); await p.mouse.down(); for (let i = 1; i <= passi; i++) await p.mouse.move(a[0] + ((b[0] - a[0]) * i) / passi, a[1] + ((b[1] - a[1]) * i) / passi); await p.mouse.up(); }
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
export async function finche<T>(f: () => Promise<T>, ok: (v: T) => boolean, che: string, ms = 12_000): Promise<T> { const t = Date.now(); for (;;) { const v = await f(); if (ok(v)) return v; if (Date.now() - t > ms) assert.fail(`${che}: non è successo entro ${ms / 1000} s (ultimo valore: ${JSON.stringify(v)?.slice(0, 300)})`); await new Promise((r) => setTimeout(r, 120)); } }
export async function scarica(p: Page, f: () => Promise<unknown>): Promise<{ nome: string; percorso: string; d: Download }> { const [d] = await Promise.all([p.waitForEvent('download', { timeout: 90_000 }), f()]); return { nome: d.suggestedFilename(), percorso: (await d.path())!, d }; }
/** Un backup completo fatto con la 1.0.0: progetti di ogni tipo, diario, luoghi, collezione, una foto con la sua selezione. Non si rigenera: deve riaprirsi con ogni versione futura. */
export const PIENO = join(RADICE, 'tests/dati/backup-schema-1.lifeframed');
/** Ripristina un backup passando dalle Impostazioni, come farebbe chiunque. */
export async function ripristina(p: Page, file = PIENO): Promise<void> { await vai(p, '/impostazioni/dati'); await scegliFile(p, p.getByRole('button', { name: 'Ripristina', exact: true }), file); await p.locator('dialog[open]').getByRole('button', { name: 'Aggiungi ai miei dati' }).click(); await p.locator('dialog[open]').waitFor({ state: 'detached' }); await p.waitForTimeout(400); }
export const pulita = (s: Scheda): void => assert.deepEqual(s.errori, [], 'errori nella console');
