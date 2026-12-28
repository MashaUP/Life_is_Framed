// «Foto dipinta» dall'interfaccia: si accende, la foto cambia davvero, il file è uguale a ciò che si vede, e intanto l'editor risponde.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import type { Page } from 'playwright-core';
import { avvia, FOTO, importa, pulita, scarica, scheda, stato, trova, type Prova } from './aiuti.ts';

let v: Prova; before(async () => { v = await avvia(); }); after(async () => { await v.chiudi(); });
const w = (p: Page): ReturnType<Page['locator']> => p.locator('dialog[data-nome=esporta]'), PREDA = 'Anteprima di ciò che verrà esportato';
const pannello = (p: Page): ReturnType<Page['locator']> => p.locator('.foto-dipinta'), pronta = (p: Page): Promise<void> => pannello(p).getByText('La foto è dipinta.', { exact: true }).waitFor({ timeout: 60_000 });
/** Che cosa c'è sulla tela dell'editor: quanta grana fine (media dei salti tra punti vicini) e i punti stessi, in piccolo. */
const guarda = (p: Page, sel = '.tela-pagina'): Promise<{ grana: number; punti: number[] }> => p.evaluate((sel) => {
  const t = document.querySelector<HTMLCanvasElement>(sel)!, c = new OffscreenCanvas(600, Math.round((600 * t.height) / t.width)), g = c.getContext('2d')!; g.drawImage(t, 0, 0, c.width, c.height); const d = g.getImageData(0, 0, c.width, c.height).data; let s = 0, n = 0;
  const x0 = Math.round(c.width * 0.2), x1 = Math.round(c.width * 0.8), y0 = Math.round(c.height * 0.2), y1 = Math.round(c.height * 0.8), punti: number[] = []; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * c.width + x) * 4; s += Math.abs(d[i + 1]! - d[i + 5]!) + Math.abs(d[i + 1]! - d[i + 1 + c.width * 4]!); n++; if (!(x % 6) && !(y % 6)) punti.push(d[i]!, d[i + 1]!, d[i + 2]!); }
  return { grana: s / n, punti };
}, sel);
const diverso = (a: number[], b: number[]): number => a.reduce((s, x, i) => s + Math.abs(x - b[i]!), 0) / a.length;
async function atmosfera(p: Page): Promise<void> { await p.getByRole('button', { name: 'Atmosfera', exact: true }).first().click(); await pannello(p).waitFor(); }

test('si accende con un tocco, dipinge davvero e si spegne senza lasciare tracce', async () => {
  const s = await scheda(v), { p } = s; await importa(p, FOTO('procione')); await atmosfera(p); await p.waitForTimeout(500); const prima = await guarda(p), levetta = pannello(p).getByRole('switch', { name: /Foto dipinta/ });
  await levetta.click(); await pannello(p).getByText('Dipingo la foto…').waitFor();
  // Mentre dipinge l'editor risponde: un cursore si muove subito
  const t = Date.now(); await p.getByRole('slider', { name: 'Esposizione' }).fill('10'); assert.ok(Date.now() - t < 1500, `l’editor è rimasto fermo ${Date.now() - t} ms`); await p.getByRole('slider', { name: 'Esposizione' }).fill('0');
  await pronta(p); await p.waitForTimeout(500); const dopo = await guarda(p); assert.ok(dopo.grana < prima.grana * 0.72, `la grana fine è scesa solo da ${prima.grana.toFixed(1)} a ${dopo.grana.toFixed(1)}`); assert.ok(diverso(prima.punti, dopo.punti) > 6 && diverso(prima.punti, dopo.punti) < 45, `differenza ${diverso(prima.punti, dopo.punti).toFixed(1)}`);
  // Più particolari, più grana; la vecchia versione resta sulla tela finché la nuova non è pronta
  await pannello(p).getByRole('slider', { name: 'Dettagli' }).fill('100'); await p.waitForTimeout(150); await pronta(p); await p.waitForTimeout(500); const fine = await guarda(p); assert.ok(fine.grana > dopo.grana * 1.1, `con più dettagli: ${dopo.grana.toFixed(1)} → ${fine.grana.toFixed(1)}`);
  await levetta.click(); await p.waitForTimeout(500); assert.ok(diverso(prima.punti, (await guarda(p)).punti) < 0.5, 'spenta, la foto non è tornata com’era'); pulita(s); await s.c.close();
});

test('il file esportato è dipinto come l’anteprima, e le atmosfere si sommano', async () => {
  const s = await scheda(v), { p } = s; await importa(p, FOTO('caffe')); await atmosfera(p); await pannello(p).getByRole('switch', { name: /Foto dipinta/ }).click(); await pronta(p);
  await p.locator('.preset').getByRole('button', { name: 'Ora dorata', exact: true }).click(); const r = (await stato(p)).elementi.find((e) => e.tipo === 'foto') as unknown as { regolazioni: { quadro: number; filtro: string } }; assert.equal(r.regolazioni.quadro, 100, 'l’atmosfera ha spento la Foto dipinta'); assert.equal(r.regolazioni.filtro, 'dorata');
  await p.getByRole('button', { name: 'Esporta', exact: true }).first().click(); await w(p).waitFor(); await w(p).getByRole('button', { name: /^PNG/ }).click(); await p.waitForTimeout(1200);
  const f = await scarica(p, () => w(p).locator('footer').getByRole('button', { name: /^Esporta/ }).click()), a = await guarda(p, `[aria-label="${PREDA}"]`), b = await p.evaluate(async (b64) => { const i = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob()), t = document.createElement('canvas'); t.id = 'salvato'; t.width = i.width; t.height = i.height; t.getContext('2d')!.drawImage(i, 0, 0); document.body.append(t); return i.width; }, readFileSync(f.percorso).toString('base64')).then(() => guarda(p, '#salvato'));
  assert.ok(diverso(a.punti, b.punti) < 5, `il file differisce dall’anteprima di ${diverso(a.punti, b.punti).toFixed(1)}`); pulita(s); await s.c.close();
});

test('la preparazione «Dipinto a mano» dipinge, si riapre dipinta, e «Originale» la toglie', async () => {
  const s = await scheda(v), { p } = s; await importa(p, FOTO('gatto')); await atmosfera(p); await p.locator('.preset').getByRole('button', { name: 'Dipinto a mano', exact: true }).click(); await pronta(p); await p.waitForTimeout(400); const uno = await guarda(p);
  await p.getByText('Salvato', { exact: true }).first().waitFor(); await p.reload(); await p.waitForSelector('.tela-pagina'); await atmosfera(p); await pronta(p); await p.waitForTimeout(500); assert.ok(diverso(uno.punti, (await guarda(p)).punti) < 3, 'riaperta è diversa');
  await p.locator('.preset').getByRole('button', { name: 'Originale', exact: true }).click(); await p.waitForTimeout(300); assert.equal(await pannello(p).getByRole('switch', { name: /Foto dipinta/ }).isChecked(), false); assert.equal(trova(await stato(p), 'foto').length, 1); pulita(s); await s.c.close();
});
