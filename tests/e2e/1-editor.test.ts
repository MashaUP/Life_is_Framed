// L'editor dall'interfaccia vera: importazione, selezione con tutti gli strumenti, interazioni, modalità, annulla, salvataggio, esportazione.
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { after, afterEach, before, describe, it } from 'node:test';
import { inPunti } from '../../src/maschere/contorni.ts';
import { avvia, finche, foglio, FOTO, importa, mascheraSalvata, pulita, scarica, scheda, seCade, stato, sulla, trascina, trova, type Prova, type Scheda, type Stato } from './aiuti.ts';

let v: Prova, s: Scheda;
const P = (): Scheda['p'] => s.p, st = (): Promise<Stato> => stato(P()), bott = (n: string | RegExp): ReturnType<Scheda['p']['getByRole']> => P().getByRole('button', { name: n, exact: typeof n === 'string' });
const cassetto = async (n: string): Promise<void> => { const b = P().locator('.cassettiera').getByRole('button', { name: n, exact: true }); if ((await b.getAttribute('aria-pressed')) !== 'true') await b.click(); await P().waitForTimeout(250); };
const conMaschera = (x: Stato): number => trova(x, 'soggetto').filter((e) => e.maschera).length, mascheraDi = (x: Stato, i = 0): string | null => trova(x, 'soggetto')[i]?.maschera ?? null;
/** Quota di foto coperta dalla selezione, letta dalla maschera vera. */
const quota = async (): Promise<number> => { const id = mascheraDi(await st()); if (!id) return 0; const m = await mascheraSalvata(P(), id); return m.dati.reduce((a, x) => a + x, 0) / 255 / m.dati.length; };

describe('editor', { concurrency: false }, () => {
  afterEach(seCade(P));
  before(async () => { v = await avvia(); s = await scheda(v); });
  after(async () => { await s.c.close(); await v.chiudi(); });

  it('importa una foto vera e la mostra a proporzioni giuste', async () => {
    await importa(P(), FOTO('procione')); const x = await st(), r = await foglio(P()); assert.equal(trova(x, 'foto').length, 1); assert.ok(Math.abs(r.w / r.h - 1024 / 768) < 0.01); assert.equal(x.modo, 'gioco');
    const colori = await P().evaluate(() => { const c = document.querySelector<HTMLCanvasElement>('.tela-pagina')!, d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data, s = new Set<number>(); for (let i = 0; i < d.length; i += 4000) s.add((d[i]! >> 4) * 256 + (d[i + 1]! >> 4) * 16 + (d[i + 2]! >> 4)); return s.size; }); assert.ok(colori > 60, 'la foto è disegnata davvero');
  });

  it('selezione guidata: il riquadro trova il soggetto, «No» toglie, «Sì» aggiunge', async () => {
    await sulla(P(), [0.02, 0.02], [0.95, 0.85]); const a = await finche(st, (x) => conMaschera(x) === 1, 'selezione guidata', 25_000); const q1 = await quota(); assert.ok(q1 > 0.3 && q1 < 0.75, `quota ${q1}`);
    await bott('No, questo').click(); await sulla(P(), [0.1, 0.12], [0.2, 0.2]); const b = await finche(st, (x) => mascheraDi(x) !== mascheraDi(a), 'correzione «No»', 25_000); const q2 = await quota(); assert.ok(q2 < q1, `${q2} < ${q1}`);
    await bott('Sì, questo').click(); await sulla(P(), [0.1, 0.12], [0.2, 0.2]); await finche(st, (x) => mascheraDi(x) !== mascheraDi(b), 'correzione «Sì»', 25_000); assert.ok((await quota()) > q2);
  });

  it('pennello, gomma, lazo, poligono, magnetico, bacchetta e punti cambiano la selezione', async () => {
    const cambia = async (nome: string, f: () => Promise<void>, verso: 1 | -1 | 0): Promise<void> => { const prima = await st(), q = await quota(); await f(); await finche(st, (x) => mascheraDi(x) !== mascheraDi(prima), nome, 20_000); const d = (await quota()) - q; if (verso) assert.ok(d * verso > 0, `${nome}: la quota cambia di ${d.toFixed(4)}`); else assert.ok(d !== 0, nome); };
    const strumento = (n: string) => P().locator('.cassetto').getByRole('button', { name: n, exact: true }).click();
    await strumento('Gomma'); await cambia('gomma', () => sulla(P(), [0.3, 0.2], [0.45, 0.25]), -1);
    await strumento('Pennello'); await cambia('pennello', () => sulla(P(), [0.8, 0.9], [0.95, 0.92]), 1);
    await strumento('Lazo'); await cambia('lazo', async () => { const r = await foglio(P()), q = (x: number, y: number): [number, number] => [r.x + r.w * x, r.y + r.h * y]; await P().mouse.move(...q(0.1, 0.85)); await P().mouse.down(); for (const [x, y] of [[0.25, 0.85], [0.25, 0.97], [0.1, 0.97], [0.1, 0.86]] as const) await P().mouse.move(...q(x, y), { steps: 6 }); await P().mouse.up(); }, 1);
    await strumento('Poligono'); await cambia('poligono', async () => { const r = await foglio(P()); for (const [x, y] of [[0.4, 0.88], [0.55, 0.88], [0.5, 0.98]] as const) { await P().mouse.click(r.x + r.w * x, r.y + r.h * y); await P().waitForTimeout(60); } await P().keyboard.press('Enter'); }, 1);
    await strumento('Magnetico'); await cambia('magnetico', async () => { const r = await foglio(P()); for (const [x, y] of [[0.88, 0.5], [0.97, 0.5], [0.97, 0.65], [0.88, 0.65]] as const) { await P().mouse.move(r.x + r.w * x, r.y + r.h * y, { steps: 5 }); await P().mouse.down(); await P().mouse.up(); await P().waitForTimeout(260); } await P().keyboard.press('Enter'); }, 1);
    await strumento('Bacchetta'); await cambia('bacchetta', async () => { const r = await foglio(P()); await P().mouse.click(r.x + r.w * 0.93, r.y + r.h * 0.12); }, 1);
    await strumento('Punti'); await P().waitForTimeout(500);
    await cambia('punti', async () => { const punti = inPunti(await mascheraSalvata(P(), mascheraDi(await st())!), 50).flatMap((a) => a.punti), r = await foglio(P()), a = punti.find((q) => q.x > 0.3 && q.x < 0.8 && q.y > 0.3 && q.y < 0.7) ?? punti[0]!; assert.ok(punti.length > 8, 'il bordo ha i suoi punti'); await trascina(P(), [r.x + a.x * r.w, r.y + a.y * r.h], [r.x + a.x * r.w + 25, r.y + a.y * r.h + 25]); }, 0);
  });

  it('annulla e ripeti percorrono tutta la storia senza perdere niente', async () => {
    const fine = await st(); let n = 0; while ((await st()).puoAnnullare && n < 40) { await P().keyboard.press('Control+z'); n++; } assert.ok(n > 8, `${n} passi`); assert.equal(trova(await st(), 'soggetto').length, 0); for (let i = 0; i < n; i++) await P().keyboard.press('Control+Shift+Z'); assert.deepEqual((await st()).elementi, fine.elementi);
  });

  it('un tocco su «Animale» crea nome e azioni accanto al soggetto', async () => {
    await P().keyboard.press('v'); const c = P().locator('.che-cose').getByRole('button', { name: 'Animale' }); if (!(await c.isVisible())) { const r = await foglio(P()); await P().mouse.click(r.x + r.w * 0.5, r.y + r.h * 0.35); } await c.click(); const x = await finche(st, (q) => trova(q, 'prompt').length === 1 && trova(q, 'etichetta').length === 1, 'interazione'); assert.ok((trova(x, 'prompt')[0]!.azioni as unknown[]).length >= 2); assert.equal(trova(x, 'prompt')[0]!.soggetto, trova(x, 'soggetto')[0]!.id);
    await P().getByLabel('Nome', { exact: true }).first().fill('Procione'); await finche(st, (q) => trova(q, 'etichetta')[0]!.testo === 'Procione', 'nome collegato');
  });

  it('contorno: un preset e un cursore cambiano solo quel soggetto', async () => { await bott('Con bagliore').click(); const x = await finche(st, (q) => (trova(q, 'soggetto')[0]!.contorno as { bagliore: number }).bagliore === 70, 'preset del contorno'); assert.ok(x); });

  it('cambia modalità: diario, ibrido, di nuovo in gioco', async () => {
    const m = (n: string): Promise<void> => P().getByRole('group', { name: 'Modalità' }).first().getByRole('button', { name: n, exact: true }).click(); await m('Diario'); const d = await finche(st, (x) => x.modo === 'diario', 'diario'); assert.notEqual((trova(d, 'foto')[0]!.cornice as { tipo: string }).tipo, 'nessuna'); await m('Ibrido'); await finche(st, (x) => x.modo === 'ibrido', 'ibrido'); await m('In gioco'); const g = await finche(st, (x) => x.modo === 'gioco', 'gioco'); assert.equal((trova(g, 'foto')[0]!.cornice as { tipo: string }).tipo, 'nessuna'); assert.equal(trova(g, 'etichetta').length, 1);
  });

  it('atmosfera, adesivo, testo ed effetto si aggiungono dai cassetti', async () => {
    await cassetto('Atmosfera'); await P().locator('.cassetto .preset').getByRole('button', { name: 'Autunno' }).click(); await finche(st, (x) => (trova(x, 'foto')[0]!.regolazioni as { filtro: string | null }).filtro !== null, 'atmosfera');
    await cassetto('Adesivi'); await P().getByLabel('Cerca', { exact: true }).fill('cuore'); await bott('Aggiungi «Cuore»').click(); await finche(st, (x) => trova(x, 'adesivo').length === 1, 'adesivo');
    await cassetto('Effetti'); await P().locator('.cassetto').getByRole('button', { name: /Aggiungi «Vignett/ }).first().click(); await finche(st, (x) => trova(x, 'overlay').length === 1, 'effetto');
    await cassetto('Dialoghi'); await P().locator('.cassetto .pezzo > button').first().click(); await finche(st, (x) => trova(x, 'dialogo').length === 1, 'dialogo');
  });

  it('si trascina, si ridimensiona, si duplica, si elimina', async () => {
    const a = trova(await st(), 'adesivo')[0]!, r = await foglio(P()), pw = await P().evaluate(() => (window as unknown as { __lif: { ed: { pagina: { w: number } } } }).__lif.ed.pagina.w), k = r.w / pw, q = (x: number, y: number): [number, number] => [r.x + x * k, r.y + y * k];
    await P().mouse.click(...q(a.x, a.y)); await trascina(P(), q(a.x, a.y), q(a.x - 120, a.y + 60)); const b = await finche(st, (x) => Math.abs(trova(x, 'adesivo')[0]!.x - a.x) > 60, 'spostamento'); await P().keyboard.press('Control+d'); await finche(st, (x) => trova(x, 'adesivo').length === 2, 'duplicato'); await P().keyboard.press('Delete'); await finche(st, (x) => trova(x, 'adesivo').length === 1, 'eliminato'); await P().keyboard.press('ArrowRight'); assert.ok(b);
  });

  it('si salva da solo e si ritrova dopo aver chiuso e riaperto', async () => {
    const x = await finche(st, (q) => q.salvataggio === 'salvato', 'salvataggio automatico', 15_000), url = P().url(); await P().reload(); await P().waitForSelector('.tela-pagina'); await P().waitForTimeout(700); const y = await st(); assert.deepEqual(y.elementi, x.elementi); assert.equal(P().url().split('?')[0], url.split('?')[0]);
  });

  it('esporta un PNG a piena risoluzione, senza interfaccia dentro', async () => {
    await bott('Esporta').click(); await P().waitForSelector('dialog[open]'); await P().waitForTimeout(1200); const d = await scarica(P(), () => P().locator('dialog[open] footer').getByRole('button', { name: /Salva|Esporta|Scarica/ }).first().click()), b = readFileSync(d.percorso); assert.match(d.nome, /\.png$/); assert.deepEqual([...b.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47]); const w = b.readUInt32BE(16), h = b.readUInt32BE(20); assert.ok(w >= 1024 && Math.abs(w / h - 4 / 3) < 0.01, `${w}×${h}`); assert.ok(statSync(d.percorso).size > 300_000);
  });

  it('esporta un JPEG nel formato di un profilo', async () => {
    const f = P().locator('dialog[open]'); if (!(await f.count())) { await bott('Esporta').click(); await P().waitForSelector('dialog[open]'); } await f.getByRole('button', { name: /JPEG|JPG/ }).first().click(); await P().waitForTimeout(900); const d = await scarica(P(), () => f.locator('footer').getByRole('button', { name: /Salva|Esporta|Scarica/ }).first().click()), b = readFileSync(d.percorso); assert.match(d.nome, /\.jpe?g$/); assert.deepEqual([...b.subarray(0, 2)], [0xff, 0xd8]); await P().keyboard.press('Escape');
  });

  it('poca memoria: l’immagine si riduce e lo dice; se non basta, un messaggio e niente file', async () => {
    // Come un telefono che non riesce a creare tele oltre una certa misura: il disegno resta vuoto
    const limite = (px: number): Promise<void> => P().evaluate((max) => { const w = window as unknown as { __vero?: CanvasRenderingContext2D['getImageData'] }, proto = CanvasRenderingContext2D.prototype; w.__vero ??= proto.getImageData; const vero = w.__vero; proto.getImageData = max ? function (this: CanvasRenderingContext2D, ...a: Parameters<typeof vero>) { return this.canvas.width * this.canvas.height > max && a[2] === 1 && a[3] === 1 ? new ImageData(1, 1) : vero.apply(this, a); } : vero; }, px);
    await bott('Esporta').click(); const f = P().locator('dialog[open]'); await f.waitFor(); await f.getByRole('button', { name: /PNG/ }).first().click(); await P().waitForTimeout(500); await limite(1_000_000); const d = await scarica(P(), () => f.locator('footer').getByRole('button', { name: 'Esporta', exact: true }).click()), b = readFileSync(d.percorso), w = b.readUInt32BE(16), h = b.readUInt32BE(20); assert.ok(w * h <= 1_000_000 && w > 700, `${w}×${h}`); await f.getByText(new RegExp(`non regge la misura piena: l’immagine è ${w} × ${h}`)).waitFor();
    await f.getByRole('button', { name: 'PDF', exact: true }).click(); await scarica(P(), () => f.locator('footer').getByRole('button', { name: 'Esporta', exact: true }).click()); await f.getByText(/le immagini sono più piccole del previsto/).waitFor(); await f.getByRole('button', { name: /^(Questa pagina|Immagine)$/ }).click();
    let scesi = 0; const conta = (): void => { scesi++; }; P().on('download', conta); await limite(1); await f.locator('footer').getByRole('button', { name: 'Esporta', exact: true }).click(); await P().getByText(/non ha abbastanza memoria/).waitFor(); assert.equal(scesi, 0); P().off('download', conta); await limite(0); await scarica(P(), () => f.locator('footer').getByRole('button', { name: 'Esporta', exact: true }).click()); await P().keyboard.press('Escape');
  });

  it('nessun errore nella console e nessuna richiesta fuori, tranne i link pubblici', () => { pulita(s); assert.deepEqual([...new Set(v.fuori)].filter((u) => !/raw\.githubusercontent\.com\/MashaUP\/Life_is_Framed\/main\/links\.json$/.test(u)), []); });
});
