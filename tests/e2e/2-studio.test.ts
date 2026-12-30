// Studio: modelli, dialoghi, scelte, più soggetti, esplorazione, storie a più scene, storyboard, PDF, ZIP, video, stile, versioni.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, afterEach, before, describe, it } from 'node:test';
import { leggiZip } from '../../src/dati/zip.ts';
import { avvia, finche, foglio, FOTO, importa, pulita, scarica, scegliFile, scheda, seCade, stato, sulla, trascina, trova, vai, type Prova, type Scheda, type Stato } from './aiuti.ts';

let v: Prova, s: Scheda;
const P = (): Scheda['p'] => s.p, st = (): Promise<Stato> => stato(P()), bott = (n: string | RegExp): ReturnType<Scheda['p']['getByRole']> => P().getByRole('button', { name: n, exact: typeof n === 'string' }), dentro = (): ReturnType<Scheda['p']['locator']> => P().locator('dialog[open]');
/** Apre un modello dallo Studio (o da un'altra griglia) con le foto date. */
async function modello(dove: string, nome: string, foto: string[]): Promise<void> {
  await vai(P(), dove); await P().locator('.modello').getByRole('button', { name: new RegExp(`^${nome}: `) }).click(); if (foto.length) await scegliFile(P(), dentro().getByRole('button', { name: /^Scegli/ }), foto.map(FOTO)); else await dentro().getByRole('button', { name: 'Inizia senza foto' }).click();
  await P().waitForSelector('.tela-pagina'); await P().waitForTimeout(600);
}
const cassetto = async (n: string): Promise<void> => { const b = P().locator('.cassettiera').getByRole('button', { name: n, exact: true }); if ((await b.getAttribute('aria-pressed')) !== 'true') await b.click(); await P().waitForTimeout(250); };
const esporta = async (scheda: string): Promise<void> => { await bott('Esporta').click(); await dentro().waitFor(); await dentro().getByRole('button', { name: scheda, exact: true }).click(); await P().waitForTimeout(900); };
const salva = (): Promise<{ nome: string; percorso: string }> => scarica(P(), () => dentro().locator('footer').getByRole('button', { name: 'Esporta' }).click());

describe('studio', { concurrency: false }, () => {
  afterEach(seCade(P));
  before(async () => { v = await avvia(); s = await scheda(v); });
  after(async () => { await s.c.close(); await v.chiudi(); });

  it('dialogo: dal modello alla battuta scritta a mano', async () => {
    await modello('/studio', 'Dialogo', ['gatto']); const x = await st(), d = trova(x, 'dialogo')[0]!; assert.ok(d); const r = await foglio(P()), k = r.w / await P().evaluate(() => (window as unknown as { __lif: { ed: { pagina: { w: number } } } }).__lif.ed.pagina.w);
    await P().mouse.click(r.x + d.x * k, r.y + d.y * k); const campo = P().getByLabel('Proprietà e livelli').locator('textarea').first(); await campo.fill('Tu lo sapevi già, vero?'); await finche(st, (q) => ((trova(q, 'dialogo')[0]!.battute as { testo: string }[])[0]!).testo === 'Tu lo sapevi già, vero?', 'battuta');
  });

  it('un modello aperto e chiuso senza toccarlo ha la sua miniatura', async () => { await modello('/studio', 'Schermata essenziale', ['caffe']); await bott('Chiudi l’editor').click(); await finche(() => P().evaluate(() => location.hash), (h) => h.startsWith('#/studio'), 'si torna da dove si era partiti'); const senza = await finche(() => P().evaluate(() => new Promise<number>((si) => { const r = indexedDB.open('life-is-framed'); r.onsuccess = () => { const q = r.result.transaction('progetti').objectStore('progetti').getAll(); q.onsuccess = () => si((q.result as { miniatura: string | null }[]).filter((p) => !p.miniatura).length); }; })), (n) => n === 0, 'miniature'); assert.equal(senza, 0); await vai(P(), '/editor'); await P().waitForTimeout(500); assert.equal(await P().locator('.stampa .senza').count(), 0); });

  it('scelta: due strade, ognuna con il suo tasto', async () => { await modello('/studio', 'Scelta', ['caffe']); const x = trova(await st(), 'scelta')[0]!; assert.equal((x.opzioni as unknown[]).length, 2); });

  it('schermata completa: tutti i pezzi dell’interfaccia, ognuno da togliere', async () => { await modello('/studio', 'Schermata completa', ['procione']); const x = await st(); assert.ok(trova(x, 'hud').length >= 3); assert.equal(trova(x, 'dialogo').length, 1); await bott('Livelli').or(P().getByRole('tab', { name: 'Livelli' })).first().click(); assert.ok((await P().locator('.livelli li, .livello').count()) >= x.elementi.length - 1); });

  it('più soggetti nella stessa foto, ognuno con nome e azioni proprie', async () => {
    await vai(P(), '/'); await scegliFile(P(), P().getByRole('button', { name: 'Importa una foto', exact: true }).first(), FOTO('macchina')); await P().waitForSelector('.tela-pagina'); await P().waitForTimeout(600);
    for (const [i, [a, b, che]] of ([[[0.28, 0.28], [0.69, 0.92], 'Oggetto'], [[0.52, 0.2], [0.93, 0.5], 'Oggetto']] as [[number, number], [number, number], string][]).entries()) { if (i) await P().locator('.cassetto').getByRole('button', { name: 'Nuovo' }).click(); await sulla(P(), a, b); await finche(st, (x) => trova(x, 'soggetto').filter((e) => e.maschera).length === i + 1, `soggetto ${i + 1}`, 30_000); await P().locator('.che-cose').getByRole('button', { name: che }).click(); await finche(st, (x) => trova(x, 'prompt').length === i + 1, `azioni ${i + 1}`); }
    const x = await st(), ids = trova(x, 'soggetto').map((e) => e.id); assert.deepEqual(trova(x, 'prompt').map((e) => e.soggetto).sort(), [...ids].sort()); assert.notEqual(trova(x, 'soggetto')[0]!.maschera, trova(x, 'soggetto')[1]!.maschera);
  });

  it('un soggetto diventa un adesivo trasparente nella Libreria', async () => { await bott('Fanne un adesivo').click(); await P().getByText(/adesivo/i).first().waitFor(); await vai(P(), '/libreria/tuoi'); await P().locator('.tessera-voce').first().waitFor(); assert.ok((await P().locator('.tessera-voce').count()) >= 1); });

  it('esplorazione: passando su un oggetto compaiono contorno e azioni', async () => {
    await vai(P(), '/studio'); await P().getByRole('button', { name: /^Una stanza da esplorare/ }).click();
    await P().waitForSelector('.tela-pagina'); await P().waitForTimeout(900); const x = await st(); assert.ok(trova(x, 'soggetto').length >= 4); await bott('Anteprima').click(); await P().waitForTimeout(900);
    const tela = P().locator('.a-tutto-schermo canvas').first(), c = (await tela.boundingBox())!, conta = (): Promise<number> => tela.evaluate((t: HTMLCanvasElement) => { const d = t.getContext('2d')!.getImageData(0, 0, t.width, t.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i]! > 248 && d[i + 1]! > 248 && d[i + 2]! > 248) n++; return n; });
    await P().mouse.move(c.x + c.width * 0.5, c.y + c.height * 0.45); await P().waitForTimeout(500); const prima = await conta(), q = trova(x, 'soggetto')[0]!.riquadro as unknown as { x: number; y: number; w: number; h: number }; await P().mouse.move(c.x + c.width * (q.x + q.w / 2), c.y + c.height * (q.y + q.h / 2), { steps: 4 }); await P().waitForTimeout(600); assert.ok((await conta()) > prima + 200, 'contorno e scritte bianche compaiono'); await P().keyboard.press('Escape');
  });

  it('esplorazione: dall’oggetto si arriva alle sue azioni passando dal vuoto, e si premono', async () => {
    const x = await st(), pagina = await P().evaluate(() => { const q = (window as unknown as { __lif: { ed: { pagina: { w: number; h: number } } } }).__lif.ed.pagina; return { w: q.w, h: q.h }; }); await bott('Anteprima').click(); await P().waitForTimeout(900); const tela = (await P().locator('.a-tutto-schermo canvas').first().boundingBox())!, k = Math.min(tela.width / pagina.w, tela.height / pagina.h), da = { x: tela.x + (tela.width - pagina.w * k) / 2, y: tela.y + (tela.height - pagina.h * k) / 2 };
    for (const nome of ['La storia che non finisco', 'Diario']) {
      const s = trova(x, 'soggetto').find((e) => e.nome === nome)!, r = s.riquadro as unknown as { x: number; y: number; w: number; h: number }, az = trova(x, 'prompt').find((e) => e.soggetto === s.id) as unknown as { x: number; y: number };
      await P().mouse.move(da.x + (r.x + r.w / 2) * pagina.w * k, da.y + (r.y + r.h / 2) * pagina.h * k, { steps: 3 }); await P().locator('.a-tutto-schermo .nascosto[aria-live]', { hasText: nome }).waitFor({ state: 'attached' }); await P().mouse.move(da.x + az.x * k, da.y + az.y * k, { steps: 30 }); await P().waitForTimeout(120); assert.ok(await P().locator('.a-tutto-schermo .nascosto[aria-live]', { hasText: nome }).count(), `«${nome}» resta acceso`);
      // Il centro del gruppo può stare tra due tasti: ci si sposta finché il puntatore dice che si può premere
      let px = az.x; for (; px > az.x - 160; px -= 10) { await P().mouse.move(da.x + px * k, da.y + az.y * k); await P().waitForTimeout(40); if (await P().locator('.a-tutto-schermo canvas').first().evaluate((e: HTMLElement) => e.style.cursor === 'pointer')) break; }
      await P().mouse.down(); await P().mouse.up(); await P().locator('.voce-scena').waitFor(); assert.ok(await P().locator('.a-tutto-schermo .nascosto[aria-live]', { hasText: nome }).count()); await P().mouse.click(tela.x + 8, tela.y + 8); await P().locator('.voce-scena').waitFor({ state: 'detached' });
    }
    await P().keyboard.press('Escape');
  });

  it('storia a più scene: aggiungi, duplica, sposta, elimina', async () => {
    await modello('/studio/storie', 'Una scena per foto', ['procione', 'caffe', 'gatto']); assert.equal((await st()).pagine, 3); await bott('Aggiungi una scena').click(); if (await P().locator('.menu').count()) await P().locator('.menu button').first().click(); await finche(st, (x) => x.pagine === 4, 'scena aggiunta');
    const menu = async (voce: string): Promise<void> => { await P().getByRole('button', { name: /^Azioni su «/ }).first().click(); await P().getByRole('menuitem', { name: voce }).click(); }; await menu('Duplica'); await finche(st, (x) => x.pagine === 5, 'scena duplicata'); await menu('Elimina'); if (await dentro().count()) await dentro().getByRole('button', { name: 'Elimina' }).click(); await finche(st, (x) => x.pagine === 4, 'scena eliminata');
    await P().getByRole('button', { name: /^Scena 1, 1 di/ }).click(); assert.equal((await st()).indice, 0); await menu('Sposta dopo'); await finche(st, (x) => x.indice === 1, 'scena spostata');
  });

  it('vista d’insieme: nome, note e durata di ogni scena, senza niente sovrapposto', async () => {
    await bott('Vista d’insieme').click(); await dentro().waitFor(); await P().waitForTimeout(400); const righe = dentro().locator('.insieme > li'); assert.equal(await righe.count(), 4); for (let i = 0; i < 4; i++) { const [q, n] = [await righe.nth(i).locator('.quadro').boundingBox(), await righe.nth(i).getByLabel('Note').boundingBox()]; assert.ok(q!.width > 180 && n!.width > 260, `riga ${i + 1}: ${q!.width} e ${n!.width}`); assert.ok(q!.x + q!.width <= n!.x, 'miniatura e note affiancate'); }
    await righe.first().getByLabel('Nome').fill('Arrivo'); await righe.first().getByLabel('Note').fill('Si sente il mare.'); await dentro().getByRole('button', { name: 'Fatto' }).click(); await dentro().waitFor({ state: 'detached' }); assert.equal(await P().evaluate(() => (window as unknown as { __lif: { ed: { stato: { progetto: { pagine: { nome: string; note: string }[] } } } } }).__lif.ed.stato.progetto.pagine.map((p) => p.nome + p.note)[0]), 'ArrivoSi sente il mare.');
  });

  it('anteprima della storia: si scorre con i tasti e si chiude', async () => { await bott('Anteprima').click(); await P().locator('.a-tutto-schermo').waitFor(); await bott('Pausa').click(); await bott('Scena successiva').click(); await P().waitForTimeout(300); await P().screenshot(); await bott('Chiudi l’anteprima').click(); await P().locator('.a-tutto-schermo').waitFor({ state: 'detached' });
    // Tasto indietro di Android: chiude l'anteprima e lascia l'editor dov'è
    await bott('Anteprima').click(); await P().locator('.a-tutto-schermo').waitFor(); assert.equal(await P().evaluate(() => document.dispatchEvent(new CustomEvent('indietro', { cancelable: true }))), false); await P().locator('.a-tutto-schermo').waitFor({ state: 'detached' }); assert.ok(await P().locator('.tela-pagina').isVisible()); });

  it('PDF con tutte le scene, immagini in ZIP, storyboard su un foglio', async () => {
    await esporta('PDF'); const f = readFileSync((await salva()).percorso).toString('latin1'); assert.ok(f.startsWith('%PDF-')); assert.equal(f.match(/\/Type\s*\/Page\b/g)!.length, 4);
    if (!(await dentro().count())) await esporta('Tutte'); else await dentro().getByRole('button', { name: 'Tutte', exact: true }).click(); const z = await salva(); assert.match(z.nome, /\.zip$/); const l = await leggiZip(new Uint8Array(readFileSync(z.percorso))); assert.equal(l.size, 4); for (const d of l.values()) assert.ok(d.length > 5000);
    if (!(await dentro().count())) await esporta('Storyboard'); else await dentro().getByRole('button', { name: 'Storyboard', exact: true }).click(); const b = readFileSync((await salva()).percorso); assert.ok(b.length > 20_000); if (await dentro().count()) await P().keyboard.press('Escape');
    // Le note delle scene finiscono sul foglio solo se si vuole
    await bott('Vista d’insieme').click(); await dentro().getByLabel('Note', { exact: true }).first().fill('Qui comincia a piovere'); await dentro().getByRole('button', { name: 'Fatto', exact: true }).click(); await esporta('Storyboard'); const con = readFileSync((await salva()).percorso); await dentro().getByText('Scrivi anche le note').click(); const senza = readFileSync((await salva()).percorso); await dentro().getByText('Scrivi anche le note').click(); const dinuovo = readFileSync((await salva()).percorso); assert.ok(!con.equals(senza), 'con e senza note'); assert.ok(con.equals(dinuovo), 'e di nuovo con'); await P().keyboard.press('Escape');
  });

  it('video della storia', async () => { await esporta('Video'); const d = await salva(); assert.match(d.nome, /\.(webm|mp4)$/); const b = readFileSync(d.percorso); assert.ok(b.length > 50_000, `${b.length} byte`); assert.ok(b.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])) || b.subarray(4, 8).toString() === 'ftyp'); if (await dentro().count()) await P().keyboard.press('Escape'); });

  it('«Ferma» interrompe davvero l’esportazione, qualunque sia il formato', async () => {
    let scaricati = 0; const conta = (): void => { scaricati++; }; P().on('download', conta);
    await P().evaluate(() => { const w = window as unknown as { __toBlob: typeof HTMLCanvasElement.prototype.toBlob }, vero = HTMLCanvasElement.prototype.toBlob; w.__toBlob = vero; HTMLCanvasElement.prototype.toBlob = function (f, ...x) { vero.call(this, (b) => { setTimeout(() => f(b), 500); }, ...x); }; });
    for (const n of ['Questa pagina', 'Tutte', 'PDF', 'Storyboard']) { if (!(await dentro().count())) await esporta(n); else await dentro().getByRole('button', { name: n, exact: true }).click(); await dentro().getByRole('button', { name: /^Esporta/ }).click(); await dentro().getByRole('button', { name: 'Ferma', exact: true }).click(); await dentro().getByRole('button', { name: 'Esporta', exact: true }).waitFor({ timeout: 4000 }); await P().waitForTimeout(700); assert.equal(scaricati, 0, `${n}: fermato, ma il file è arrivato lo stesso`); }
    await P().evaluate(() => { HTMLCanvasElement.prototype.toBlob = (window as unknown as { __toBlob: typeof HTMLCanvasElement.prototype.toBlob }).__toBlob; }); P().off('download', conta);
  });

  it('condividi dal browser: se il permesso scade mentre si prepara il file, al secondo tocco parte subito', async () => {
    if (await dentro().count()) await P().keyboard.press('Escape');
    await P().evaluate(() => { const w = window as unknown as { __inviati: string[]; __resi: number }; w.__inviati = []; w.__resi = 0; let scaduto = true; Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true }); Object.defineProperty(navigator, 'share', { configurable: true, value: (d: ShareData) => { if (scaduto) { scaduto = false; return Promise.reject(new DOMException('Must be handling a user gesture', 'NotAllowedError')); } w.__inviati.push(`${d.files![0]!.name} ${d.files![0]!.type}`); return Promise.resolve(); } }); const vero = HTMLCanvasElement.prototype.toBlob; HTMLCanvasElement.prototype.toBlob = function (...x) { w.__resi++; vero.apply(this, x); }; });
    const letto = (): Promise<{ inviati: string[]; resi: number }> => P().evaluate(() => { const w = window as unknown as { __inviati: string[]; __resi: number }; return { inviati: w.__inviati, resi: w.__resi }; });
    await esporta('Questa pagina'); await dentro().getByRole('button', { name: 'Condividi', exact: true }).click(); await P().getByText('tocca di nuovo «Condividi»').waitFor(); const uno = await letto(); assert.equal(uno.inviati.length, 0); assert.equal(await P().locator('.avviso.errore').count(), 0, 'non è un errore');
    await dentro().getByRole('button', { name: 'Condividi', exact: true }).click(); const due = await finche(letto, (x) => x.inviati.length === 1, 'condivisa'); assert.match(due.inviati[0]!, /\.(jpg image\/jpeg|png image\/png)$/); assert.equal(due.resi, uno.resi, 'non la prepara una seconda volta'); await P().keyboard.press('Escape');
  });

  it('storyboard e fumetto: vignette riempite, pannelli separati', async () => { await modello('/studio/tavole', 'Fumetto classico', ['procione', 'caffe', 'gatto']); const x = await st(); assert.ok(trova(x, 'foto').length >= 4); assert.equal(trova(x, 'foto').filter((e) => e.risorsa).length, 3); await esporta('Vignette'); const z = await salva(), l = await leggiZip(new Uint8Array(readFileSync(z.percorso))); assert.ok(l.size >= 4, `${l.size} vignette`); await P().keyboard.press('Escape'); });
  it('riquadri: spazio, margine e bordo si cambiano tutti insieme, le foto non si deformano', async () => {
    interface Riquadro { x: number; y: number; w: number; h: number; origine: { w: number; h: number }; ritaglio: { w: number; h: number }; cornice: { tipo: string; spessore: number; colore: string }; risorsa: string | null }
    const foto = async (): Promise<Riquadro[]> => trova(await st(), 'foto') as unknown as Riquadro[], vuoto = (l: Riquadro[]): number => Math.round(l[1]!.x - l[1]!.w / 2 - l[0]!.x - l[0]!.w / 2), cursore = (n: string): ReturnType<Scheda['p']['getByRole']> => P().locator('.cassetto').getByRole('slider', { name: n, exact: true });
    await cassetto('Pagina'); const prima = await foto(); assert.equal(prima.length, 4); assert.equal(vuoto(prima), 22); assert.equal(await cursore('Spazio tra i riquadri').inputValue(), '22');
    await cursore('Spazio tra i riquadri').fill('60'); let l = await finche(foto, (x) => vuoto(x) === 60, 'spazio'); assert.ok(Math.abs(l[0]!.x - l[0]!.w / 2 - 40) < 0.6, 'il margine non cambia'); await cursore('Margine del foglio').fill('90'); l = await finche(foto, (x) => Math.abs(x[0]!.x - x[0]!.w / 2 - 90) < 1, 'margine'); assert.equal(vuoto(l), 60);
    for (const r of l) if (r.risorsa) assert.ok(Math.abs((r.origine.w * r.ritaglio.w) / (r.origine.h * r.ritaglio.h) / (r.w / r.h) - 1) < 0.01, 'foto deformata');
    // Il primo riquadro va dopo: la foto cambia posto con il suo ritaglio
    const ordine = P().locator('.cassetto .foto-pagina'), file = (x: Riquadro[]): (string | null)[] => [...x].sort((a, b) => Math.round((a.y - b.y) / 200) || a.x - b.x).map((r) => r.risorsa), [a, b] = file(l); await ordine.getByRole('button', { name: 'Riquadro 1', exact: true }).click(); await P().locator('.cassetto').getByRole('button', { name: 'Dopo', exact: true }).click(); l = await finche(foto, (x) => file(x)[0] === b && file(x)[1] === a, 'riquadro dopo'); assert.equal(vuoto([...l].sort((p, q) => Math.round((p.y - q.y) / 200) || p.x - q.x)), 60); assert.equal(await ordine.getByRole('button', { name: 'Riquadro 2', exact: true }).getAttribute('aria-pressed'), 'true');
    await cursore('Spessore del bordo').fill('18'); await finche(foto, (x) => x.every((r) => r.cornice.spessore === 18), 'bordo'); for (let i = 0; i < 4; i++) await P().keyboard.press('Control+z'); await finche(foto, (x) => JSON.stringify(x) === JSON.stringify(prima), 'quattro passi annullati');
  });

  it('capitolo, riavvolgi, mirino e modelli del diario si aprono e si salvano', async () => { for (const [d, n, f] of [['/studio', 'Capitolo da cinema', ['gatto']], ['/studio', 'Riavvolgimento', ['gatto', 'caffe']], ['/diario', 'Istantanea', ['caffe']], ['/diario', 'Album classico', ['caffe', 'gatto']], ['/diario/muri', 'Parete della camera', ['caffe', 'gatto']], ['/studio', 'Nel mirino', ['gatto']], ['/studio', 'Foto da cinema', ['caffe']]] as [string, string, string[]][]) { await vai(P(), d); await P().locator('.modello').first().waitFor(); const b = P().locator('.modello').getByRole('button', { name: new RegExp(`^${n}`) }).first(); if (!(await b.count())) { assert.fail(`modello «${n}» non trovato in ${d}: ${(await P().locator('.modello strong').allTextContents()).join(', ')}`); } await b.click(); await scegliFile(P(), dentro().getByRole('button', { name: /^Scegli/ }), f.map(FOTO)); await P().waitForSelector('.tela-pagina'); await finche(st, (x) => x.salvataggio === 'salvato', n, 15_000); } });

  it('ogni effetto cambia davvero l’immagine, e «Annulla» la riporta com’era', async () => {
    await vai(P(), '/'); await importa(P(), FOTO('caffe')); await P().waitForTimeout(700); const foto = (): Promise<number[]> => P().locator('.tela-pagina').evaluate((t) => { const k = t as HTMLCanvasElement, d = k.getContext('2d')!.getImageData(0, 0, k.width, k.height).data, r: number[] = []; for (let i = 0; i < d.length; i += 4 * 97) r.push(d[i]!, d[i + 1]!, d[i + 2]!); return r; }), diversi = (a: number[], b: number[]): number => a.filter((x, i) => Math.abs(x - b[i]!) > 5).length / a.length;
    const prima = await foto(), fermi: string[] = []; await P().locator('.cassettiera').getByRole('button', { name: 'Effetti', exact: true }).click(); const tutti = P().locator('.cassetto').getByRole('button', { name: /^Aggiungi «/ }), nomi = await tutti.evaluateAll((l) => l.map((x) => x.getAttribute('aria-label')!)); assert.ok(nomi.includes('Aggiungi «Distorsione»') && nomi.includes('Aggiungi «Pioggia»'), nomi.join()); assert.equal(nomi.length, 21);
    for (const n of nomi) { await P().locator('.cassetto').getByRole('button', { name: n, exact: true }).click(); await finche(st, (x) => trova(x, 'overlay').length === 1, n); await P().waitForTimeout(420); const q = diversi(prima, await foto()); if (q < 0.003) fermi.push(`${n}: ${(q * 100).toFixed(2)}%`); await P().keyboard.press('Control+z'); await finche(st, (x) => trova(x, 'overlay').length === 0, `annulla ${n}`); }
    assert.deepEqual(fermi, []); await P().waitForTimeout(300); assert.ok(diversi(prima, await foto()) < 0.001, 'com’era prima');
  });
  it('prima e dopo: la foto di partenza e la scena con la stessa inquadratura, in un progetto a parte', async () => {
    await vai(P(), '/'); await importa(P(), FOTO('caffe')); await cassetto('Atmosfera'); await P().locator('.cassetto').getByRole('button', { name: 'Bianco e nero', exact: true }).click(); await finche(st, (x) => x.salvataggio === 'salvato' && x.puoAnnullare, 'bianco e nero'); const scena = P().url();
    await bott('Altro').click(); await P().getByRole('menuitem', { name: 'Prima e dopo: foto e scena' }).click(); const x = await finche(st, (q) => trova(q, 'confronto').length === 1, 'confronto', 20_000), c = trova(x, 'confronto')[0]!; assert.match(String(c.prima), /^istantanea-/); assert.match(String(c.dopo), /^istantanea-/); assert.notEqual(P().url(), scena); await P().getByLabel('Proprietà e livelli').getByText('Posizione del taglio').waitFor(); await P().waitForTimeout(900);
    /** Quanto è colorata una metà del foglio: a sinistra la foto, a destra la scena in bianco e nero. */
    const colore = (da: number, a: number): Promise<number> => P().locator('.tela-pagina').evaluate((t, [x0, x1]) => { const k = t as HTMLCanvasElement, d = k.getContext('2d')!.getImageData(Math.round(k.width * x0!), Math.round(k.height * 0.3), Math.round(k.width * (x1! - x0!)), Math.round(k.height * 0.4)).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += Math.abs(d[i]! - d[i + 2]!); return s / (d.length / 4); }, [da, a]); const sin = await colore(0.05, 0.45), des = await colore(0.55, 0.95); assert.ok(sin > 40 && des < 6, `colore a sinistra ${sin.toFixed(1)}, a destra ${des.toFixed(1)}`);
    await esporta('Immagine'); const f = await salva(); assert.ok(readFileSync(f.percorso).length > 50_000); await P().keyboard.press('Escape'); await P().goto(scena); await P().waitForSelector('.tela-pagina'); await P().waitForTimeout(500); assert.equal(trova(await st(), 'foto').length, 1, 'la scena di partenza è rimasta com’era');
  });
  it('chi sceglie un’animazione la vede subito sul foglio, e può fermarla', async () => {
    const vista = (): Promise<number> => P().locator('.tela-pagina').evaluate((t) => { const k = t as HTMLCanvasElement, d = k.getContext('2d')!.getImageData(0, 0, k.width, k.height).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (Math.imul(h, 31) + d[i]!) | 0; return h; }), mossa = async (): Promise<boolean> => { const a = await vista(); await P().waitForTimeout(450); return a !== await vista(); };
    assert.equal(await P().getByRole('button', { name: /le animazioni$/ }).count(), 0, 'senza niente che si muova il comando non c’è'); await P().locator('.cassettiera').getByRole('button', { name: 'Adesivi', exact: true }).click(); await P().locator('.cassetto').getByRole('button', { name: /^Aggiungi «Farfalla»/ }).click(); await finche(st, (x) => trova(x, 'adesivo').length === 1, 'farfalla'); await P().waitForTimeout(300);
    // Un disegno a mano è vivo nei filmati: mentre si lavora resta fermo finché non lo si chiede
    await P().getByRole('button', { name: 'Vedi le animazioni' }).waitFor(); assert.equal(await mossa(), false);
    await P().locator('aside.pannello select').filter({ hasText: 'Galleggia' }).selectOption('galleggia'); await P().getByRole('button', { name: 'Ferma le animazioni' }).waitFor(); assert.equal(await mossa(), true);
    await P().getByRole('button', { name: 'Ferma le animazioni' }).click(); await P().waitForTimeout(200); assert.equal(await mossa(), false); await P().getByRole('button', { name: 'Vedi le animazioni' }).waitFor();
  });
  it('copia e incolla lo stile tra due testi, solo le parti scelte', async () => {
    await modello('/studio', 'Dialogo', ['gatto']); await cassetto('Testo'); await P().locator('.cassetto .pezzo > button').first().click(); await finche(st, (x) => x.elementi.length >= 3, 'primo testo'); const pan = P().getByLabel('Proprietà e livelli'), primo = (await P().evaluate(() => (window as unknown as { __lif: { ed: { stato: { scelti: string[] } } } }).__lif.ed.stato.scelti))[0]!;
    await pan.getByRole('button', { name: 'Colore #ffb98a' }).first().click(); await bott('Copia stile').click(); await P().locator('.cassetto .pezzo > button').first().click(); await P().waitForTimeout(300); await bott('Incolla stile…').click(); await dentro().getByRole('button', { name: /^Applica/ }).click(); const x = await st(), nuovo = x.elementi.at(-1)!, vecchio = x.elementi.find((e) => e.id === primo)!; assert.notEqual(nuovo.id, primo); assert.equal((nuovo.stile as { colore: string }).colore, (vecchio.stile as { colore: string }).colore); assert.notEqual(nuovo.x + nuovo.y, vecchio.x + vecchio.y);
  });

  it('si disegna a mano libera e si ritaglia la foto', async () => {
    await cassetto('Disegna'); const d = P().getByRole('button', { name: 'Disegna a mano libera' }); if (await d.count()) await d.click(); await sulla(P(), [0.2, 0.3], [0.6, 0.4]); await sulla(P(), [0.3, 0.5], [0.6, 0.6]); await finche(st, (x) => (trova(x, 'disegno')[0]?.tratti as unknown[] | undefined)?.length === 2, 'due tratti nello stesso disegno');
    await P().keyboard.press('v'); await cassetto('Foto'); await P().locator('.cassetto').getByRole('button', { name: 'Ritaglia' }).click(); await P().waitForTimeout(400); const r = await foglio(P()), prima = trova(await st(), 'foto')[0]!; await trascina(P(), [r.x + 4, r.y + 4], [r.x + r.w * 0.2, r.y + r.h * 0.2]); await P().waitForTimeout(200); const fatto = P().getByRole('button', { name: /^(Fatto|Applica)/ }).first(); if (await fatto.count()) await fatto.click(); else await P().keyboard.press('Enter');
    await finche(st, (x) => JSON.stringify(trova(x, 'foto')[0]!.ritaglio) !== JSON.stringify(prima.ritaglio), 'ritaglio');
  });

  it('dialoghi e composizioni si conservano tra i propri pezzi e si riusano in un’altra scena', async () => {
    const scelti = (): Promise<number> => P().evaluate(() => (window as unknown as { __lif: { ed: { stato: { scelti: string[] } } } }).__lif.ed.stato.scelti.length), pan = P().getByLabel('Proprietà e livelli'), conserva = async (nome: string): Promise<void> => { await pan.getByRole('button', { name: 'Salva tra i tuoi pezzi' }).click(); await dentro().locator('input').fill(nome); await dentro().getByRole('button', { name: 'Salva', exact: true }).click(); await P().getByText(`«${nome}» è tra i tuoi pezzi`).waitFor(); };
    await modello('/studio', 'Dialogo', ['gatto']); const d = trova(await st(), 'dialogo')[0]!, r = await foglio(P()), k = r.w / await P().evaluate(() => (window as unknown as { __lif: { ed: { pagina: { w: number } } } }).__lif.ed.pagina.w); await P().mouse.click(r.x + d.x * k, r.y + d.y * k); await pan.locator('textarea').first().fill('Lo dico ogni volta.'); await conserva('La mia battuta');
    // Più pezzi insieme diventano un gruppo solo
    await cassetto('Carta'); await P().locator('.cassetto').getByRole('button', { name: 'Aggiungi «Cartoncino»' }).click(); await cassetto('Adesivi'); await P().getByLabel('Cerca', { exact: true }).fill('Puntina'); await bott('Aggiungi «Puntina»').click(); await finche(st, (x) => trova(x, 'nota').length === 1 && trova(x, 'adesivo').length === 1, 'biglietto e puntina'); await pan.getByRole('tab', { name: 'Livelli' }).click(); await pan.locator('li', { hasText: 'Cartoncino' }).locator('.nome-livello').first().click(); await pan.locator('li', { hasText: 'Puntina' }).locator('.nome-livello').first().click({ modifiers: ['Shift'] }); await finche(scelti, (n) => n === 2, 'due scelti'); await pan.getByRole('tab', { name: 'Proprietà' }).click(); await conserva('Biglietto appuntato');
    // In un'altra scena: il dialogo sta nel suo cassetto, la composizione in quello della carta
    await vai(P(), '/'); await importa(P(), FOTO('caffe')); await P().keyboard.press('v'); await cassetto('Dialoghi'); await P().locator('.cassetto').getByRole('button', { name: 'Aggiungi «La mia battuta»' }).click(); const x = await finche(st, (q) => trova(q, 'dialogo').length === 1, 'dialogo riusato'); assert.equal((trova(x, 'dialogo')[0]!.battute as { testo: string }[])[0]!.testo, 'Lo dico ogni volta.');
    await cassetto('Carta'); await P().locator('.cassetto').getByRole('button', { name: 'Aggiungi «Biglietto appuntato»' }).click(); const y = await finche(st, (q) => trova(q, 'nota').length === 1 && trova(q, 'adesivo').length === 1, 'composizione riusata'); assert.ok(trova(y, 'nota')[0]!.gruppo); assert.equal(trova(y, 'nota')[0]!.gruppo, trova(y, 'adesivo')[0]!.gruppo);
    await vai(P(), '/libreria/tuoi'); await P().getByRole('button', { name: 'Apri «La mia battuta»' }).waitFor(); await P().getByRole('button', { name: 'Apri «Biglietto appuntato»' }).waitFor(); await vai(P(), '/'); await modello('/studio', 'Dialogo', ['gatto']);
  });

  it('salva come modello e riusalo; torna a una versione precedente', async () => {
    const altro = async (n: string | RegExp): Promise<void> => { await bott('Altro').click(); await P().getByRole('menuitem', { name: n }).click(); }; await altro('Salva come modello'); await dentro().locator('input').first().fill('Il mio dialogo'); await dentro().getByRole('button', { name: /Salva/ }).last().click(); await P().waitForTimeout(500);
    await altro('Versioni precedenti'); await dentro().waitFor(); await P().keyboard.press('Escape'); await vai(P(), '/libreria/modelli'); await P().getByRole('button', { name: 'Il mio dialogo', exact: true }).first().waitFor(); await vai(P(), '/studio'); await P().getByRole('button', { name: 'Il mio dialogo', exact: true }).first().click(); await dentro().getByRole('button', { name: 'Inizia senza foto' }).click(); await P().waitForSelector('.tela-pagina'); await P().waitForTimeout(500); assert.ok(trova(await st(), 'dialogo').length === 1);
  });

  it('nessun errore nella console', () => pulita(s));
});
