// Dal telefono al monitor grande: niente esce dallo schermo, ogni controllo ha un nome, e l'editor si usa davvero con le dita.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { avvia, finche, foglio, FOTO, importa, pulita, ripristina, scarica, scheda, stato, trova, vai, type Prova, type Scheda } from './aiuti.ts';

let v: Prova;
const PAGINE = ['/', '/editor', '/studio', '/studio/storie', '/studio/tavole', '/diario', '/diario/pagine', '/diario/pagine/d-1', '/diario/linea', '/diario/luoghi', '/diario/muri', '/diario/giochi', '/diario/sfide', '/libreria', '/libreria/contorni', '/libreria/atmosfere', '/libreria/modelli', '/libreria/temi', '/libreria/font', '/libreria/raccolte', '/libreria/tuoi', '/collezione', '/collezione/statistiche', '/collezione/serie', '/collezione/gioco/gioco-lis1', '/collezione/gioco/g-fire', '/impostazioni', '/impostazioni/scorciatoie', '/impostazioni/dati', '/impostazioni/informazioni'];
/** Cerca nella pagina visibile ciò che esce dai bordi, i testi tagliati nei pulsanti e i controlli senza nome. */
const guai = (p: Scheda['p']): Promise<string[]> => p.evaluate(() => {
  const g: string[] = [], c = document.getElementById('contenuto')!, W = innerWidth; if (c.scrollWidth > c.clientWidth + 1) g.push(`scorre in orizzontale: ${c.scrollWidth} > ${c.clientWidth}`);
  for (const e of document.querySelectorAll<HTMLElement>('button, a, input, select, textarea, [role=button]')) {
    const r = e.getBoundingClientRect(); if (!r.width || !r.height || e.closest('.stanza-voci') || getComputedStyle(e).visibility === 'hidden') continue; const nome = (e.getAttribute('aria-label') || e.getAttribute('title') || e.textContent || (e as HTMLInputElement).placeholder || (e.closest('label')?.textContent ?? '') || (e.id && document.querySelector(`label[for="${e.id}"]`)?.textContent) || '').trim();
    if (!nome) g.push(`senza nome: ${e.outerHTML.slice(0, 110)}`); const scorre = e.closest('.schede, .gettoni, .gruppi, .striscia, .scorre-x, .cassettiera, table'); if (!scorre && (r.right > W + 1 || r.left < -1)) g.push(`fuori dallo schermo: ${nome.slice(0, 40)}`); if ((e.tagName === 'BUTTON' || e.classList.contains('p')) && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow !== 'visible') g.push(`testo tagliato: ${nome.slice(0, 40)}`);
  }
  for (const n of document.querySelectorAll<HTMLElement>('nav.schede')) { const a = n.querySelector('[aria-current]')?.getBoundingClientRect(), r = n.getBoundingClientRect(); if (!a) g.push('nessuna scheda aperta'); else if (a.left < r.left - 2 || a.right > r.right + 2) g.push('la scheda aperta è fuori vista'); }
  for (const d of document.querySelectorAll<HTMLElement>('dialog[open]')) { const r = d.getBoundingClientRect(); if (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > innerHeight + 1) g.push('la finestra esce dallo schermo'); if (W <= 640 && r.width < W - 1) g.push('la finestra non riempie la larghezza'); const t = d.querySelector('h2')?.getBoundingClientRect(); if (t && t.left - r.left < 12) g.push('il titolo della finestra tocca il bordo'); const b = d.querySelector<HTMLElement>('.corpo'); if (b && b.scrollWidth > b.clientWidth + 1) g.push('la finestra scorre in orizzontale'); }
  for (const e of document.querySelectorAll<HTMLElement>('h1, h2, h3, p, strong')) { const r = e.getBoundingClientRect(); if (r.width && r.right > W + 2 && !e.closest('.schede, .gettoni, .striscia, table')) g.push(`testo fuori: ${(e.textContent ?? '').slice(0, 40)}`); }
  return g;
});

describe('ogni schermata a ogni misura', { concurrency: false }, () => {
  before(async () => { v = await avvia(); });
  for (const [nome, w, h, tocco] of [['telefono piccolo', 360, 640, true], ['telefono', 390, 844, true], ['telefono in orizzontale', 844, 390, true], ['tablet', 820, 1180, true], ['tablet in orizzontale', 1024, 768, false], ['portatile', 1366, 768, false], ['monitor', 1920, 1080, false], ['monitor grande', 2560, 1440, false]] as const) it(`${nome} (${w}×${h})`, async () => {
    const s = await scheda(v, { w, h, tocco }), trovati: string[] = []; await ripristina(s.p); for (const d of PAGINE) { await vai(s.p, d); await s.p.waitForTimeout(260); for (const g of await guai(s.p)) trovati.push(`${d}: ${g}`); } // Le finestre più dense
    for (const [d, bottone] of [['/collezione/gioco/gioco-lis1', 'Aggiungi una copia'], ['/collezione/gioco/gioco-lis1', 'Modifica la scheda'], ['/diario/linea', 'Aggiungi un ricordo'], ['/diario/luoghi', 'Aggiungi un luogo'], ['/libreria/temi', 'Personalizza'], ['/impostazioni/dati', 'Cancella tutti i dati']] as const) { await vai(s.p, d); await s.p.getByRole('button', { name: bottone, exact: true }).first().click(); await s.p.locator('dialog[open]').waitFor(); await s.p.waitForTimeout(350); for (const g of await guai(s.p)) trovati.push(`${bottone}: ${g}`); await s.p.keyboard.press('Escape'); await s.p.locator('dialog[open]').waitFor({ state: 'detached' }); }
    await vai(s.p, '/progetto/p-storia'); await s.p.waitForSelector('.tela-pagina'); await s.p.waitForTimeout(500); for (const g of await guai(s.p)) trovati.push(`editor: ${g}`);
    for (const bottone of ['Esporta', 'Vista d’insieme']) { await s.p.getByRole('button', { name: bottone, exact: true }).first().click(); await s.p.locator('dialog[open]').waitFor(); await s.p.waitForTimeout(500); for (const g of await guai(s.p)) trovati.push(`${bottone}: ${g}`); await s.p.keyboard.press('Escape'); await s.p.locator('dialog[open]').waitFor({ state: 'detached' }); }
    assert.deepEqual([...new Set(trovati)], []); pulita(s); await s.c.close();
  });
});

describe('editor con le dita', { concurrency: false }, () => {
  let s: Scheda, dito: (punti: [number, number][]) => Promise<void>;
  before(async () => {
    s = await scheda(v, { w: 390, h: 844, tocco: true }); const cdp = await s.c.newCDPSession(s.p);
    dito = async (punti) => { const [a, ...r] = punti; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a![0], y: a![1] }] }); for (const [x, y] of r) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  });
  after(async () => { await s.c.close(); });
  const linea = (a: [number, number], b: [number, number]): [number, number][] => Array.from({ length: 13 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / 12, a[1] + ((b[1] - a[1]) * i) / 12]);

  it('importa, seleziona trascinando il dito, crea nome e azioni', async () => {
    await importa(s.p, FOTO('procione')); const r = await foglio(s.p); assert.ok(r.w > 340, 'la foto riempie la larghezza'); await dito(linea([r.x + r.w * 0.03, r.y + r.h * 0.03], [r.x + r.w * 0.94, r.y + r.h * 0.86])); await finche(() => stato(s.p), (x) => trova(x, 'soggetto').some((e) => e.maschera), 'selezione con il dito', 30_000); await s.p.getByRole('button', { name: 'Nome e azioni', exact: true }).tap(); await s.p.locator('.che-cose').getByRole('button', { name: 'Animale' }).tap(); await finche(() => stato(s.p), (x) => trova(x, 'prompt').length === 1, 'interazione');
  });
  it('due dita ingrandiscono la scena', async () => {
    const r = await foglio(s.p), c = await s.c.newCDPSession(s.p), cx = r.x + r.w / 2, cy = r.y + r.h / 2, z = (): Promise<number> => s.p.evaluate(() => (window as unknown as { __lif: { ed: { stato: { vista: { zoom: number } } } } }).__lif.ed.stato.vista.zoom), prima = await z(), pt = (d: number): { x: number; y: number; id: number }[] => [{ x: cx - d, y: cy, id: 1 }, { x: cx + d, y: cy, id: 2 }];
    await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(40) }); for (let d = 45; d <= 110; d += 8) await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(d) }); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await finche(z, (x) => x > prima * 1.6, 'ingrandimento');
  });
  it('i pannelli salgono dal basso, un adesivo si aggiunge, si esporta', async () => {
    await s.p.locator('.cassettiera').getByRole('button', { name: 'Adesivi', exact: true }).tap(); await s.p.getByRole('button', { name: /^Aggiungi «Cuore»/ }).tap(); await finche(() => stato(s.p), (x) => trova(x, 'adesivo').length === 1, 'adesivo'); const g = await guai(s.p); assert.deepEqual(g.filter((x) => /fuori|tagliato|nome/.test(x)), []); await s.p.keyboard.press('Escape'); const chiudi = s.p.getByRole('button', { name: /^Chiudi il (pannello|cassetto)/ }).first(); if (await chiudi.count()) await chiudi.tap();
    await s.p.getByRole('button', { name: 'Esporta', exact: true }).tap(); await s.p.locator('dialog[open]').waitFor(); await s.p.waitForTimeout(900); const d = await scarica(s.p, () => s.p.locator('dialog[open] footer').getByRole('button', { name: 'Esporta' }).tap()); assert.match(d.nome, /\.png$/);
  });
  it('la barra mostra il cassetto aperto, e un tasto toccato non resta acceso', async () => {
    const barra = s.p.locator('.cassettiera'), tasto = (n: string): ReturnType<typeof barra.getByRole> => barra.getByRole('button', { name: n, exact: true }), sfondo = (n: string): Promise<string> => tasto(n).evaluate((e) => getComputedStyle(e).backgroundColor), aperti = s.p.locator('.foglio-basso');
    await vai(s.p, '/diario/muri'); await s.p.locator('.modello').getByRole('button', { name: /^Parete della camera/ }).first().tap(); await s.p.locator('dialog[open]').getByRole('button', { name: 'Inizia senza foto' }).tap(); await aperti.waitFor(); await s.p.waitForTimeout(400); assert.equal(await tasto('Foto').getAttribute('aria-pressed'), 'true');
    const [b, t] = [(await barra.boundingBox())!, (await tasto('Foto').boundingBox())!]; assert.ok(t.x >= b.x - 1 && t.x + t.width <= b.x + b.width + 1, 'il cassetto aperto si vede nella barra'); await tasto('Foto').tap(); await aperti.waitFor({ state: 'detached' });
    await tasto('Testo').tap(); await aperti.waitFor(); await tasto('Testo').tap(); await aperti.waitFor({ state: 'detached' }); assert.equal(await sfondo('Testo'), await sfondo('Dialoghi'), 'chiuso il cassetto, il suo tasto si spegne');
  });
  it('nessun errore nella console', () => pulita(s));
});

describe('senza mouse, senza movimento', { concurrency: false }, () => {
  after(async () => { await v.chiudi(); });
  /** Il comando che ha il fuoco: nome, se si vede quale è e se sta in una finestra. */
  const fuoco = (p: Scheda['p']): Promise<{ nome: string; segnato: boolean; finestra: boolean }> => p.evaluate(() => { const e = document.activeElement as HTMLElement; if (e === document.body) return { nome: '', segnato: false, finestra: false }; const c = getComputedStyle(e), d = getComputedStyle(e, '::after'); return { nome: (e.getAttribute('aria-label') || e.textContent || (e as HTMLInputElement).placeholder || '').trim(), segnato: (c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0) || c.boxShadow !== 'none' || (c.borderTopStyle === 'solid' && c.borderTopColor === 'rgb(169, 172, 255)') || (d.content !== 'none' && d.opacity === '1'), finestra: !!e.closest('dialog') }; });
  const finoA = async (p: Scheda['p'], nome: RegExp, passi = 120): Promise<void> => { for (let i = 0; i < passi; i++) { await p.keyboard.press('Tab'); const f = await fuoco(p); assert.ok(f.segnato || f.nome === '', `non si vede dove si è: ${f.nome}`); if (nome.test(f.nome)) return; } assert.fail(`con il tasto Tab non si arriva a ${nome}`); };

  it('una scena dal modello all’immagine, con la sola tastiera', async () => {
    const s = await scheda(v), { p } = s; await finoA(p, /^Studio$/); await p.keyboard.press('Enter'); await p.locator('.modello').first().waitFor(); await finoA(p, /^Dialogo: /); await p.keyboard.press('Enter'); await p.locator('dialog[open]').waitFor(); await p.waitForTimeout(300);
    // Nella finestra il fuoco non esce, Esc la chiude e si torna da dove si era partiti
    for (let i = 0; i < 12; i++) { await p.keyboard.press('Tab'); const f = await fuoco(p); assert.ok(f.finestra || f.nome.startsWith('Life is Framed') || f.nome === '', `il fuoco è uscito dalla finestra: ${f.nome}`); } await p.keyboard.press('Escape'); await p.locator('dialog[open]').waitFor({ state: 'detached' }); assert.match((await fuoco(p)).nome, /^Dialogo: /);
    await p.keyboard.press('Enter'); await finoA(p, /^Inizia senza foto$/); await p.keyboard.press('Enter'); await p.waitForSelector('.tela-pagina'); await p.waitForTimeout(500);
    const n = (await stato(p)).elementi.length; await finoA(p, /^Adesivi$/); await p.keyboard.press('Enter'); await finoA(p, /^Aggiungi «Cuore»/); await p.keyboard.press('Enter'); const uno = (await finche(() => stato(p), (x) => x.elementi.length === n + 1, 'adesivo')).elementi.at(-1)!;
    // F6 salta tra le zone: dal cassetto alla scena, poi alle proprietà, poi alla barra in alto
    await p.keyboard.press('F6'); const f = await fuoco(p); assert.match(f.nome, /^Scena/); assert.ok(f.segnato, 'chi arriva con la tastiera vede di essere sulla scena');
    await p.keyboard.press('ArrowRight'); await p.keyboard.press('Shift+ArrowDown'); await finche(() => stato(p), (x) => { const e = x.elementi.find((y) => y.id === uno.id)!; return Math.round(e.x - uno.x) === 1 && Math.round(e.y - uno.y) === 10; }, 'spostato con le frecce');
    await p.keyboard.press('F6'); assert.equal((await fuoco(p)).nome, 'Proprietà'); await p.keyboard.press('Shift+F6'); assert.match((await fuoco(p)).nome, /^Scena/); await p.keyboard.press('Enter'); await finche(() => p.evaluate(() => !!document.activeElement?.closest('.pannello')), (x) => x, 'Invio porta alle proprietà');
    await p.keyboard.press('F6'); await finoA(p, /^Esporta$/, 12); await p.keyboard.press('Enter'); await p.locator('dialog[open]').waitFor(); await p.waitForTimeout(700); await finoA(p, /^Esporta$/); const d = await scarica(p, () => p.keyboard.press('Enter')); assert.match(d.nome, /\.(png|jpg)$/); pulita(s); await s.c.close();
  });
  it('aprendo un modulo si scrive subito, chiudendolo si torna al comando di partenza', async () => {
    const s = await scheda(v), { p } = s; await vai(p, '/diario/linea'); await finoA(p, /^Aggiungi un ricordo$/); await p.keyboard.press('Enter'); await p.locator('dialog[open]').waitFor(); await p.keyboard.type('Il primo bagno'); assert.equal(await p.locator('dialog[open]').getByLabel('Titolo', { exact: true }).inputValue(), 'Il primo bagno'); await p.keyboard.press('Control+a'); await p.keyboard.press('Delete'); await p.keyboard.press('Escape'); await p.locator('dialog[open]').waitFor({ state: 'detached' }); assert.equal((await fuoco(p)).nome, 'Aggiungi un ricordo');
    // Da un menu: conferma, rinuncia, e il fuoco torna al menu
    await vai(p, '/collezione'); await finoA(p, /^Azioni su /); await p.keyboard.press('Enter'); await finoA(p, /^Elimina$/, 12); await p.keyboard.press('Enter'); await p.locator('dialog[open]').waitFor(); assert.equal((await fuoco(p)).nome, 'Annulla', 'una conferma pericolosa non parte già pronta'); await p.keyboard.press('Enter'); await p.locator('dialog[open]').waitFor({ state: 'detached' }); assert.match((await fuoco(p)).nome, /^Azioni su /); pulita(s); await s.c.close();
  });
  it('chi clicca sulla scena e poi usa una scorciatoia non si ritrova un bordo intorno', async () => {
    const s = await scheda(v), { p } = s; await importa(p, FOTO('caffe')); const r = await foglio(p); await p.mouse.click(r.x + r.w / 2, r.y + r.h / 2); await p.keyboard.press('v'); await p.keyboard.press('ArrowRight'); const f = await fuoco(p); assert.match(f.nome, /^Scena/); assert.equal(f.segnato, false); pulita(s); await s.c.close();
  });
  it('una scena si esplora con la tastiera, e dai comandi si torna indietro', async () => {
    const s = await scheda(v), { p } = s; await ripristina(p); await vai(p, '/progetto/p-stanza'); await p.waitForSelector('.tela-pagina'); await p.waitForTimeout(700); const quanti = trova(await stato(p), 'soggetto').filter((e) => e.maschera).length; assert.ok(quanti > 2);
    await finoA(p, /^Anteprima$/); await p.keyboard.press('Enter'); const tutto = p.locator('.a-tutto-schermo'); await tutto.waitFor(); const voce = async (): Promise<string> => ((await tutto.locator('.nascosto').textContent()) ?? '').split('.')[0]!, sentiti: string[] = [];
    // Tab passa da un soggetto all'altro, poi ai comandi; da lì si torna alla scena senza finire nell'editor che sta dietro
    for (let i = 0; i < quanti; i++) { await p.keyboard.press('Tab'); sentiti.push(await voce()); } assert.equal(new Set(sentiti).size, quanti, sentiti.join(', ')); for (const nome of ['Esplora', 'Guarda', 'Chiudi l’anteprima']) { await p.keyboard.press('Tab'); assert.equal((await fuoco(p)).nome, nome); } await p.keyboard.press('Tab'); assert.equal((await fuoco(p)).nome, 'Anteprima'); await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Shift+Tab');
    for (let i = 0; i < quanti + 4 && (await fuoco(p)).nome !== 'Guarda'; i++) await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Enter'); await tutto.getByRole('button', { name: 'Pausa' }).waitFor(); await p.keyboard.press('Escape'); await tutto.waitFor({ state: 'detached' }); assert.equal((await fuoco(p)).nome, 'Anteprima'); pulita(s); await s.c.close();
  });
  it('chi chiede meno movimento al sistema non ne trova', async () => {
    const c = await v.browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1280, height: 800 }, locale: 'it-IT' }), s = await scheda(v, { c }), { p } = s; await ripristina(p);
    const mosse = (): Promise<string[]> => p.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && Number(a.effect?.getComputedTiming().activeDuration) > 50).map((a) => (a as CSSAnimation).animationName ?? 'transizione'));
    for (const d of ['/', '/studio', '/diario', '/collezione', '/progetto/p-storia']) { await vai(p, d); await p.waitForTimeout(400); assert.deepEqual(await mosse(), [], d); }
    // Una storia si apre in pausa: parte solo con «Riproduci»
    await p.getByRole('button', { name: 'Anteprima', exact: true }).click(); await p.locator('.a-tutto-schermo').waitFor(); await p.getByRole('button', { name: 'Riproduci', exact: true }).waitFor(); const scatto = (): Promise<string> => p.locator('.a-tutto-schermo canvas').first().evaluate((e) => (e as HTMLCanvasElement).toDataURL('image/jpeg', 0.5)); await p.waitForTimeout(600); const a = await scatto(); await p.waitForTimeout(900); assert.equal(await scatto(), a, 'la scena sta ferma'); await p.getByRole('button', { name: 'Riproduci', exact: true }).click(); await p.waitForTimeout(3500); assert.notEqual(await scatto(), a, 'e parte se lo si chiede'); pulita(s); await s.c.close();
  });
});
