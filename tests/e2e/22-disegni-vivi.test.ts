// Gli effetti presi dalle foto in stile gioco e le animazioni dei video, provati dai pulsanti veri: cornici, effetti, contorni, cerchi, istantanea accanto, PNG propri, disegni che si fanno da soli.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import type { Page } from 'playwright-core';
import { leggiZip } from '../../src/dati/zip.ts';
import { avvia, finche, FOTO, importa, pulita, scarica, scegliFile, scheda, stato, trova, vai, type Prova } from './aiuti.ts';

let v: Prova; before(async () => { v = await avvia(); }); after(async () => { await v.chiudi(); });
const w = (p: Page): ReturnType<Page['locator']> => p.locator('dialog[data-nome=esporta]');

interface Confronto { /** Quanta parte dei punti è cambiata in modo evidente. */ quota: number; luce: [number, number]; /** Quanti punti quasi bianchi in ciascuna. */ bianchi: [number, number] }
/** Confronta due immagini nel browser, alla stessa misura. */
const confronta = (p: Page, a: Uint8Array, b: Uint8Array, soglia = 36): Promise<Confronto> => p.evaluate(async ({ a, b, soglia }) => {
  const leggi = async (x: string): Promise<Uint8ClampedArray> => { const i = await createImageBitmap(await (await fetch(`data:image/png;base64,${x}`)).blob()), c = new OffscreenCanvas(480, 320), g = c.getContext('2d')!; g.drawImage(i, 0, 0, 480, 320); return g.getImageData(0, 0, 480, 320).data; };
  const q = await leggi(a), r = await leggi(b), luce: [number, number] = [0, 0], bianchi: [number, number] = [0, 0]; let n = 0; for (let i = 0; i < q.length; i += 4) { if (Math.abs(q[i]! - r[i]!) + Math.abs(q[i + 1]! - r[i + 1]!) + Math.abs(q[i + 2]! - r[i + 2]!) > soglia) n++; for (const [k, d] of [q, r].entries()) { luce[k]! += (d[i]! + d[i + 1]! + d[i + 2]!) / 3; if (d[i]! > 225 && d[i + 1]! > 225 && d[i + 2]! > 225) bianchi[k]!++; } }
  const tot = q.length / 4; return { quota: n / tot, luce: [luce[0] / tot, luce[1] / tot], bianchi };
}, { a: Buffer.from(a).toString('base64'), b: Buffer.from(b).toString('base64'), soglia });
/** La pagina com'è adesso nell'editor, senza maniglie. */
async function vista(p: Page): Promise<Uint8Array> { await p.keyboard.press('Escape'); await p.mouse.move(4, 4); await p.waitForTimeout(450); return p.locator('.tela-pagina').first().screenshot(); }
async function esempio(p: Page, nome: string): Promise<void> { await vai(p, '/editor'); await p.locator('.modelli').first().waitFor(); await p.getByRole('button', { name: new RegExp(`^${nome}`) }).first().click(); await p.waitForSelector('.tela-pagina'); await p.waitForTimeout(700); }
const cassetto = async (p: Page, nome: string): Promise<void> => { await p.getByRole('button', { name: nome, exact: true }).first().click(); await p.locator('.pezzi').first().waitFor(); };

test('ogni cornice si vede tutta dentro la pagina anche con la foto a pagina piena', async () => {
  const s = await scheda(v), { p } = s; await importa(p, FOTO('gatto')); await cassetto(p, 'Foto'); const nuda = await vista(p);
  const nomi = await p.locator('.gruppo-pezzi', { has: p.getByRole('button', { name: 'Senza cornice', exact: true }) }).getByRole('button').evaluateAll((l) => l.filter((x) => !x.classList.contains('cuore')).map((x) => x.getAttribute('aria-label')!)); assert.ok(nomi.length >= 11, nomi.join());
  for (const n of nomi.filter((x) => x !== 'Senza cornice')) {
    await p.getByRole('button', { name: n, exact: true }).first().click(); const c = await confronta(p, nuda, await vista(p)); assert.ok(c.quota > 0.012, `«${n}» non si vede: cambia solo lo ${(c.quota * 100).toFixed(2)}% della pagina`);
    // La foto resta sul foglio, con tutta la sua cornice
    const e = trova(await stato(p), 'foto')[0]! as unknown as { x: number; y: number; w: number; h: number; scala: number }, t = await p.evaluate(() => { const { ed } = (window as unknown as { __lif: { ed: { pagina: { w: number; h: number } } } }).__lif; return { w: ed.pagina.w, h: ed.pagina.h }; }); assert.ok(e.x - (e.w * e.scala) / 2 >= -1 && e.x + (e.w * e.scala) / 2 <= t.w + 1 && e.y - (e.h * e.scala) / 2 >= -1 && e.y + (e.h * e.scala) / 2 <= t.h + 1, `«${n}» finisce fuori`);
  }
  await p.getByRole('button', { name: 'Senza cornice', exact: true }).first().click(); assert.ok((await confronta(p, nuda, await vista(p))).quota < 0.002, 'tolta la cornice torna tutto com’era'); for (const n of ['Istantanea consumata', 'Pila di istantanee']) assert.ok(nomi.includes(n), n); pulita(s); await s.c.close();
});

test('ogni effetto si vede sulla foto', async () => {
  const s = await scheda(v), { p } = s; await importa(p, FOTO('procione')); await cassetto(p, 'Effetti'); const nuda = await vista(p), nomi = await p.locator('.pezzi').getByRole('button', { name: /^Aggiungi «/ }).evaluateAll((l) => l.map((x) => x.getAttribute('aria-label')!));
  assert.ok(nomi.length >= 21, `${nomi.length} effetti: ${nomi.join()}`); for (const n of ['Pioggia', 'Lampi', 'Neve']) assert.ok(nomi.some((x) => x.includes(n)), n);
  // Pioggia, neve, polvere e graffi cadono ogni volta in un punto diverso. Il più leggero è «Polvere»: su 120 disposizioni cambia dall'1,42 al 2,05% della foto. L'1% sta sotto a tutte, e resta lontano dallo zero di un effetto che non si disegna
  for (const n of nomi) { await p.locator('.pezzi').getByRole('button', { name: n, exact: true }).first().click(); const c = await confronta(p, nuda, await vista(p), 12); assert.ok(c.quota > 0.01, `${n} non si vede: cambia solo lo ${(c.quota * 100).toFixed(2)}% della foto`); await p.keyboard.press('Control+z'); await p.waitForTimeout(200); }
  assert.equal(trova(await stato(p), 'overlay').length, 0); pulita(s); await s.c.close();
});

test('contorni: linee dentro la sagoma, zig zag, ciuffi, cerchi', async () => {
  const s = await scheda(v), { p } = s; await esempio(p, 'Un incontro'); await p.evaluate(() => { const { ed } = (window as unknown as { __lif: { ed: { pagina: { elementi: { id: string; tipo: string }[] }; scegli: (l: string[]) => void } } }).__lif; ed.scegli([ed.pagina.elementi.find((e) => e.tipo === 'soggetto')!.id]); }); await p.locator('.contorni-pronti').waitFor();
  const di = async (): Promise<Record<string, unknown>> => trova(await stato(p), 'soggetto')[0]!['contorno'] as Record<string, unknown>, foto = async (): Promise<Uint8Array> => { await p.waitForTimeout(450); return p.locator('.tela-pagina').first().screenshot(); }; const prima = await foto();
  for (const [n, prova] of [['Linee dentro', (c) => (c['tratti'] as { tipo: string }).tipo === 'linee'], ['Scarabocchiato', (c) => (c['tratti'] as { tipo: string }).tipo === 'zigzag'], ['Gesso pieno', (c) => (c['tratti'] as { tipo: string }).tipo === 'gesso'], ['A ciuffi', (c) => c['stile'] === 'pelo' && !c['tratti']], ['Con i dettagli', (c) => Number(c['interne']) > 0], ['Cerchi', (c) => c['stile'] === 'cerchi']] as [string, (c: Record<string, unknown>) => boolean][]) {
    const b = p.locator('.contorni-pronti').getByRole('button', { name: n, exact: true }); await b.click(); await finche(() => b.getAttribute('aria-pressed'), (x) => x === 'true', `«${n}» acceso`); assert.ok(prova(await di()), n); assert.ok((await confronta(p, prima, await foto())).quota > 0.004, `«${n}» non si vede`);
  }
  // Le linee dentro riempiono davvero la sagoma, e l'inclinazione si cambia con il cursore
  await p.locator('.contorni-pronti').getByRole('button', { name: 'Linee dentro', exact: true }).click(); const a = await confronta(p, prima, await foto()); assert.ok(a.bianchi[1] > a.bianchi[0] * 1.15, `${a.bianchi.join(' → ')}`);
  await p.getByRole('switch', { name: /^Opzioni avanzate/ }).click(); const dritte = await foto(); await p.getByRole('slider', { name: 'Inclinazione' }).fill('130'); await finche(async () => Number((((await di())['tratti']) as { angolo: number }).angolo), (x) => x === 130, 'inclinazione'); assert.ok((await confronta(p, dritte, await foto())).quota > 0.004, 'girando le linee il disegno cambia'); pulita(s); await s.c.close();
});

test('«Cerchi» sono più giri intorno alla stessa cosa', async () => {
  const s = await scheda(v), { p } = s; await importa(p, FOTO('procione')); await cassetto(p, 'Adesivi'); await p.getByPlaceholder('Cerca').fill('cerchi'); await p.locator('.pezzi').getByRole('button', { name: 'Aggiungi «Cerchi»', exact: true }).click(); const e = trova(await stato(p), 'adesivo')[0]!; assert.equal(e['disegno'], 'cerchi');
  // Nasce già grande abbastanza da girare intorno a qualcosa. Si ingrandisce ancora un po’ e si contano i tratti bianchi che una riga incontra passando in mezzo: due per giro
  await p.getByLabel('Scala %').fill('190'); await p.keyboard.press('Enter'); await p.keyboard.press('Escape'); await p.waitForTimeout(500); await p.mouse.move(4, 4); const img = await p.locator('.tela-pagina').first().screenshot(), q = trova(await stato(p), 'adesivo')[0]!, riga = await p.evaluate(async ({ x, cx, cy }) => { const i = await createImageBitmap(await (await fetch(`data:image/png;base64,${x}`)).blob()), c = new OffscreenCanvas(i.width, i.height), g = c.getContext('2d')!; g.drawImage(i, 0, 0); let meglio = 0; for (const dy of [-0.06, -0.03, 0, 0.03, 0.06]) { const d = g.getImageData(0, Math.round((cy + dy) * i.height), i.width, 1).data; let n = 0, on = false; for (let k = 0; k < i.width; k++) { const b = d[k * 4]! > 238 && d[k * 4 + 1]! > 238 && d[k * 4 + 2]! > 238; if (b && !on) n++; on = b; } meglio = Math.max(meglio, n); } return meglio + (cx ? 0 : 0); }, { x: img.toString('base64'), cx: 1, cy: await p.evaluate((y) => y / (window as unknown as { __lif: { ed: { pagina: { h: number } } } }).__lif.ed.pagina.h, q.y) });
  assert.ok(riga >= 5, `una riga ne incontra solo ${riga}: sembrano un cerchio solo`); pulita(s); await s.c.close();
});

test('istantanea accanto: il primo piano del soggetto in un angolo, storto e intero', async () => {
  const s = await scheda(v), { p } = s; await esempio(p, 'Un incontro'); const prima = await vista(p); await p.getByRole('button', { name: 'Foto', exact: true }).first().click(); await p.getByRole('button', { name: 'Istantanea accanto' }).first().click(); await finche(async () => trova(await stato(p), 'foto').length, (n) => n === 2, 'una foto in più');
  const f = trova(await stato(p), 'foto')[1]! as unknown as { rot: number; risorsa: string; cornice: { tipo: string }; ritaglio: { w: number; h: number } }; assert.equal(f.cornice.tipo, 'polaroid'); assert.ok(Math.abs(f.rot) >= 5); assert.ok(f.ritaglio.w < 0.9); assert.equal(f.risorsa, (trova(await stato(p), 'foto')[0]! as unknown as { risorsa: string }).risorsa); assert.ok((await confronta(p, prima, await vista(p))).quota > 0.05); pulita(s); await s.c.close();
});

test('i tuoi PNG: lo sfondo se ne va da solo, e se serve si rimette', async () => {
  const s = await scheda(v), { p } = s; await importa(p, FOTO('gatto')); await cassetto(p, 'Adesivi');
  // Un disegno nero su foglio bianco, fatto qui
  const png = Buffer.from(await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 400; c.height = 300; const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, 400, 300); g.strokeStyle = '#000'; g.lineWidth = 12; g.beginPath(); g.arc(200, 150, 70, 0, 7); g.stroke(); return c.toDataURL('image/png').split(',')[1]!; }), 'base64');
  await scegliFile(p, p.getByRole('button', { name: 'Aggiungi i tuoi PNG' }), { name: 'Anello.png', mimeType: 'image/png', buffer: png }); await p.getByText('Adesivo aggiunto, senza lo sfondo.').waitFor();
  const a = trova(await stato(p), 'adesivo')[0]! as unknown as { w: number; h: number; risorsa: string; nome: string }; assert.equal(a.nome, 'Anello'); assert.ok(Math.abs(a.w / a.h - 1) < 0.05, `senza margini l’anello è tondo: ${a.w} × ${a.h}`); const nero = await vista(p);
  await p.locator('.pezzi').getByRole('button', { name: 'Aggiungi «Anello»' }).waitFor(); await p.getByRole('button', { name: 'Tieni lo sfondo' }).click(); await finche(async () => (trova(await stato(p), 'adesivo')[0]! as unknown as { risorsa: string }).risorsa, (x) => x !== a.risorsa, 'torna l’immagine intera'); const c = await confronta(p, nero, await vista(p)); assert.ok(c.bianchi[1] > c.bianchi[0] + 400, 'il foglio bianco si rivede');
  await p.keyboard.press('Control+z'); await finche(async () => (trova(await stato(p), 'adesivo')[0]! as unknown as { risorsa: string }).risorsa, (x) => x === a.risorsa, 'annulla');
  // Tutto di un colore: il disegno nero diventa bianco
  await p.evaluate(() => { const { ed } = (window as unknown as { __lif: { ed: { pagina: { elementi: { id: string; tipo: string }[] }; scegli: (l: string[]) => void } } }).__lif; ed.scegli([ed.pagina.elementi.find((e) => e.tipo === 'adesivo')!.id]); }); await p.getByRole('switch', { name: /^Tutto di un colore/ }).click(); const b = await confronta(p, nero, await vista(p)); assert.ok(b.bianchi[1] > b.bianchi[0] + 100, `${b.bianchi.join(' → ')}`); pulita(s); await s.c.close();
});

/** I fotogrammi del filmato, uno per immagine: stessa strada di video e GIF, senza la compressione. */
async function fotogrammi(p: Page, secondi: number, alSecondo: string): Promise<Uint8Array[]> {
  await p.getByRole('button', { name: 'Esporta', exact: true }).first().click(); await w(p).waitFor(); await w(p).getByRole('button', { name: 'Fotogrammi', exact: true }).click(); await w(p).getByRole('slider', { name: 'Durata' }).fill(String(secondi)); await w(p).getByLabel('Lato lungo').selectOption('1280'); await w(p).getByLabel('Fotogrammi al secondo').selectOption(alSecondo); await w(p).getByRole('button', { name: /^PNG/ }).click();
  const f = await scarica(p, () => w(p).locator('footer').getByRole('button', { name: /^Esporta/ }).click()), z = await leggiZip(new Uint8Array(readFileSync(f.percorso))); return [...z].sort(([a], [b]) => a.localeCompare(b)).map(([, x]) => x);
}

test('nel filmato i disegni si fanno da soli e poi restano vivi; con le levette spente è tutto fermo', async () => {
  const s = await scheda(v), { p } = s; await esempio(p, 'Un incontro'); const f = await fotogrammi(p, 5, '5'); assert.equal(f.length, 25);
  const inizio = await confronta(p, f[0]!, f.at(-1)!); assert.ok(inizio.quota > 0.008 && inizio.bianchi[1] > inizio.bianchi[0] + 300, `all’inizio non c’è ancora niente di disegnato: ${JSON.stringify(inizio)}`);
  let sale = 0; for (let i = 2; i < 20; i += 3) if ((await confronta(p, f[i - 2]!, f[i]!)).bianchi[1] > (await confronta(p, f[i - 2]!, f[i]!)).bianchi[0]) sale++; assert.ok(sale >= 3, `i segni arrivano un po’ alla volta: ${sale}`);
  const vivi = await confronta(p, f[21]!, f[22]!), vivi2 = await confronta(p, f[21]!, f[23]!); assert.ok(Math.max(vivi.quota, vivi2.quota) > 0.002, 'a disegno finito il tratto continua a tremare');
  // Spente le due levette ogni istante è uguale, ed è uguale alla fine di prima
  await w(p).getByRole('switch', { name: /^Disegni vivi/ }).click(); await w(p).getByRole('switch', { name: /^Si disegna da sola/ }).click(); const g = await scarica(p, () => w(p).locator('footer').getByRole('button', { name: /^Esporta/ }).click()), z = [...await leggiZip(new Uint8Array(readFileSync(g.percorso)))].map(([, x]) => x); assert.ok(z.every((x) => Buffer.compare(Buffer.from(x), Buffer.from(z[0]!)) === 0), 'fermo vuol dire fermo'); assert.ok((await confronta(p, z[0]!, f.at(-1)!)).quota < 0.03);
  await w(p).getByRole('button', { name: 'Chiudi' }).first().click(); await w(p).waitFor({ state: 'detached' }); assert.ok(trova(await stato(p), 'soggetto').every((e) => !e['entrata']), 'il progetto non è cambiato'); pulita(s); await s.c.close();
});

test('la luce cambia: dal montaggio al filmato', async () => {
  const s = await scheda(v), { p } = s; await esempio(p, 'Un incontro'); await p.getByRole('button', { name: 'Esporta', exact: true }).first().click(); await w(p).waitFor(); await w(p).getByRole('button', { name: 'GIF', exact: true }).click(); await w(p).getByRole('button', { name: 'Tempi, camera e suoni' }).click(); const m = p.locator('dialog[data-nome=montaggio]'); await m.waitFor();
  await m.getByLabel('La luce cambia').selectOption({ label: 'Notte' }); await m.getByRole('slider', { name: 'Comincia dopo' }).fill('0.5'); await m.getByRole('slider', { name: 'In quanto tempo' }).fill('2'); await p.keyboard.press('Escape'); await m.waitFor({ state: 'detached' }); assert.ok((trova(await stato(p), 'foto')[0]! as unknown as { cambio?: { dopo: number; durata: number } }).cambio!.durata === 2);
  const f = await fotogrammi(p, 4, '1'), c = await confronta(p, f[0]!, f.at(-1)!); assert.ok(c.luce[1] < c.luce[0] - 12, `diventa notte: ${c.luce.map(Math.round).join(' → ')}`); const meta = await confronta(p, f[0]!, f[2]!); assert.ok(meta.luce[1] < meta.luce[0] - 4 && meta.luce[1] > c.luce[1] + 1, `e ci arriva piano: ${meta.luce.map(Math.round).join(' → ')} → ${Math.round(c.luce[1])}`); pulita(s); await s.c.close();
});

test('l’anteprima del filmato si muove, si ferma e riparte', async () => {
  const s = await scheda(v), { p } = s; await esempio(p, 'Un incontro'); await p.getByRole('button', { name: 'Esporta', exact: true }).first().click(); await w(p).waitFor(); await w(p).getByRole('button', { name: 'GIF', exact: true }).click(); const t = w(p).getByRole('img', { name: 'Anteprima del filmato' }), foto = (): Promise<Uint8Array> => t.screenshot(); await t.waitFor(); await p.waitForTimeout(500);
  const a = await foto(); await p.waitForTimeout(1700); const b = await foto(); assert.ok((await confronta(p, a, b)).quota > 0.004, 'si muove'); await w(p).getByRole('button', { name: 'Ferma l’anteprima' }).click(); await p.mouse.move(4, 4); await p.waitForTimeout(500); const c = await foto(); await p.waitForTimeout(600); assert.ok((await confronta(p, c, await foto())).quota < 0.0005, 'ferma'); await w(p).getByRole('button', { name: 'Riproduci l’anteprima' }).click(); await p.waitForTimeout(700); assert.ok((await confronta(p, c, await foto())).quota > 0.001, 'riparte'); pulita(s); await s.c.close();
});
