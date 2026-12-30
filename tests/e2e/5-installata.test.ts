// App installata: senza rete, aggiornamento, foto condivise dal telefono, regole di sicurezza della pagina.
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, afterEach, before, describe, it } from 'node:test';
import { avvia, finche, FOTO, importa, pulita, scarica, scheda, seCade, stato, sulla, trova, vai, WWW, type Prova, type Scheda } from './aiuti.ts';

let v: Prova, s: Scheda, copia = '';
const P = (): Scheda['p'] => s.p, bott = (n: string | RegExp): ReturnType<Scheda['p']['getByRole']> => P().getByRole('button', { name: n, exact: typeof n === 'string' });
const swPronto = (): Promise<boolean> => P().evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return !!r?.active && !r.installing; });

describe('installata e senza rete', { concurrency: false }, () => {
  afterEach(seCade(P));
  before(async () => { copia = mkdtempSync(join(tmpdir(), 'lif-www-')); cpSync(WWW, copia, { recursive: true }); v = await avvia(copia); s = await scheda(v, { sw: true }); });
  after(async () => { await s.c.close(); await v.chiudi(); rmSync(copia, { recursive: true, force: true }); });

  it('manifest e icone completi', async () => {
    const m = JSON.parse(readFileSync(join(WWW, 'manifest.webmanifest'), 'utf8')) as { icons: { src: string; sizes: string; purpose: string }[]; start_url: string; display: string; share_target: { action: string } }; assert.equal(m.display, 'standalone'); for (const i of m.icons) assert.ok(readFileSync(join(WWW, i.src)).length > 500, i.src); assert.ok(m.icons.some((i) => i.purpose === 'maskable' && i.sizes === '512x512'));
    const c = await s.c.newCDPSession(P()), e = await c.send('Page.getInstallabilityErrors') as { installabilityErrors: { errorId: string }[] }; assert.deepEqual(e.installabilityErrors.map((x) => x.errorId).filter((x) => x !== 'in-incognito'), []);
  });
  it('dopo la prima visita funziona a server spento: tutte le aree, foto, selezione, esportazione', async () => {
    await finche(swPronto, (x) => x, 'service worker', 30_000); await P().reload(); await P().locator('.stanza').waitFor(); await v.ferma(); await P().reload(); await P().locator('.stanza').waitFor();
    for (const [d, q] of [['/studio', '.modello'], ['/diario/luoghi', '.schede'], ['/libreria', '.pezzo'], ['/collezione', '.tessera-gioco'], ['/impostazioni/dati', '.barra-avanti']] as const) { await vai(P(), d); await P().locator(q).first().waitFor(); } await vai(P(), '/'); await importa(P(), FOTO('gatto')); await sulla(P(), [0.1, 0.05], [0.9, 0.95]); await finche(() => stato(P()), (x) => trova(x, 'soggetto').some((e) => e.maschera), 'selezione senza rete', 30_000);
    await bott('Esporta').click(); await P().waitForTimeout(1000); const d = await scarica(P(), () => P().locator('dialog[open] footer').getByRole('button', { name: 'Esporta' }).click()); assert.match(d.nome, /\.png$/); await P().keyboard.press('Escape');
  });
  it('foto mandate dal menu «Condividi» del telefono', async () => {
    const r = await P().evaluate(async (b64) => { const d = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), f = new FormData(); f.append('foto', new File([d], 'condivisa.jpg', { type: 'image/jpeg' })); const x = await fetch('./condividi', { method: 'POST', body: f, redirect: 'manual' }); return x.type; }, readFileSync(FOTO('caffe')).toString('base64')); assert.equal(r, 'opaqueredirect'); await vai(P(), '/condivise'); await P().getByRole('heading', { name: 'Dove metto questa foto?' }).waitFor(); await P().getByRole('button', { name: /^Una scena nuova/ }).click(); await P().waitForSelector('.tela-pagina'); await finche(() => stato(P()), (x) => trova(x, 'foto')[0]?.nome === 'condivisa' || trova(x, 'foto').length === 1, 'foto condivisa importata');
  });
  it('una versione nuova si annuncia, si installa a comando e non tocca i dati', async () => {
    const w = await avvia(copia), q = await scheda(w, { sw: true }); await finche(() => q.p.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.active), (x) => x, 'prima versione', 30_000); await q.p.reload(); await q.p.locator('.stanza').waitFor(); await importa(q.p, FOTO('caffe')); await finche(() => stato(q.p), (x) => x.salvataggio === 'salvato', 'salvato'); await vai(q.p, '/');
    writeFileSync(join(copia, 'index.html'), readFileSync(join(copia, 'index.html'), 'utf8').replace('<title>Life is Framed</title>', '<title>Life is Framed</title><meta name="prova" content="nuova">')); writeFileSync(join(copia, 'sw.js'), readFileSync(join(copia, 'sw.js'), 'utf8').replace(/"lif-\d+\.\d+\.\d+-[0-9a-f]+"/, '"lif-99.0.0-prova"')); await q.p.reload(); await q.p.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.update()); await q.p.getByText('È pronta una versione nuova').waitFor({ timeout: 30_000 }); assert.equal(await q.p.locator('meta[name=prova]').count(), 0, 'non si aggiorna da sola');
    await q.p.getByRole('button', { name: 'Ricarica e aggiorna' }).click(); await finche(() => q.p.locator('meta[name=prova]').count().catch(() => 0), (n) => n === 1, 'versione nuova attiva', 30_000); await vai(q.p, '/editor'); await q.p.locator('.stampa').first().waitFor(); assert.equal(await q.p.locator('.stampa').count(), 1); const c = await q.p.evaluate(() => caches.keys()); assert.deepEqual(c.filter((k) => /^lif-\d/.test(k)), ['lif-99.0.0-prova'], 'la memoria vecchia è stata tolta'); await q.c.close(); await w.chiudi();
  });
  it('se l’app non parte lo dice: file mancante, browser vecchio, WebView vecchia', async () => {
    const c = await v.browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', locale: 'it-IT' });
    const w = await avvia(), apri = async (prepara: (p: Awaited<ReturnType<typeof c.newPage>>) => Promise<unknown>): Promise<string> => { const p = await c.newPage(); await prepara(p); await p.goto(w.base); const t = await p.getByRole('alert').innerText(); await p.close(); return t; };
    assert.match(await apri((p) => p.route(/assets\/index-.*\.js$/, (r) => r.fulfill({ status: 404, body: '' }))), /L’app non è partita[\s\S]*Ricarica/);
    const vecchia = (p: Awaited<ReturnType<typeof c.newPage>>): Promise<unknown> => p.route(/assets\/index-.*\.js$/, (r) => r.fulfill({ contentType: 'text/javascript', body: 'questo ?? non ?. è codice' }));
    assert.match(await apri(async (p) => { await vecchia(p); await p.addInitScript(() => { delete (CanvasRenderingContext2D.prototype as { roundRect?: unknown }).roundRect; }); }), /Il browser è troppo vecchio[\s\S]*Chrome o Edge 111/);
    assert.match(await apri(async (p) => { await vecchia(p); await p.addInitScript(() => { delete (CanvasRenderingContext2D.prototype as { roundRect?: unknown }).roundRect; Object.assign(window, { Capacitor: {} }); }); }), /Android System WebView/);
    // Quando l'app parte, il messaggio non compare e la rotellina se ne va
    const p = await c.newPage(); await p.goto(w.base); await p.locator('.stanza').waitFor(); assert.equal(await p.locator('[data-avvio]').count(), 0); await c.close(); await w.chiudi();
  });
  it('la pagina non può parlare con altri siti', async () => { const m = await P().locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content'); assert.equal(/connect-src ([^;]+)/.exec(m!)![1]!.trim(), "'self' blob: data: https://raw.githubusercontent.com https://www.wikidata.org http://localhost:11434 http://127.0.0.1:11434 https://*.workers.dev"); assert.match(m!, /default-src 'self'/); const r = await P().evaluate(() => fetch('https://example.com/').then(() => 'passata', () => 'bloccata')); assert.equal(r, 'bloccata'); });
  it('nessun errore nella console', () => { s.errori = s.errori.filter((e) => !/Content Security Policy|example\.com|ERR_CONNECTION_REFUSED/.test(e)); pulita(s); });
});
