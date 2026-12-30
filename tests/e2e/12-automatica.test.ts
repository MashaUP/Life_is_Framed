// La scena composta da sola, con le reti neurali vere che girano nel browser: permesso, risultato, correzioni, interruzione, telefono.
import assert from 'node:assert/strict';
import { after, afterEach, before, describe, it } from 'node:test';
import { avvia, finche, FOTO, importa, pulita, scheda, seCade, stato, type Prova, type Scheda } from './aiuti.ts';

let v: Prova, s: Scheda;
const P = (): Scheda['p'] => s.p, crea = (p = P()): ReturnType<Scheda['p']['getByRole']> => p.getByRole('button', { name: 'Crea la scena da sola' }).first(), fine = async (p = P()): Promise<void> => { await p.locator('.occupato').waitFor(); await p.locator('.occupato').waitFor({ state: 'detached', timeout: 90_000 }); };
type El = { id: string; tipo: string; nome: string; soggetto?: string | null; maschera?: string | null; categoria?: string; azioni?: { testo: string }[] };
const elementi = async (p = P()): Promise<El[]> => (await stato(p)).elementi as El[], soggetti = async (p = P()): Promise<El[]> => (await elementi(p)).filter((e) => e.tipo === 'soggetto');

describe('scena automatica', { concurrency: false }, () => {
  afterEach(seCade(P));
  before(async () => { v = await avvia(); s = await scheda(v); });
  after(async () => { await v.chiudi(); });

  it('la prima volta dice che cosa scarica e dove resta la foto; chi rinuncia non scarica niente', async () => {
    const chieste: string[] = []; P().on('request', (r) => { if (/\.onnx|\.wasm/.test(r.url())) chieste.push(r.url()); });
    await importa(P(), FOTO('quaderno')); await crea().click(); const d = P().locator('dialog[open]'); assert.match(await d.innerText(), /30 MB[\s\S]*non vengono inviate a nessuno/); await d.getByRole('button', { name: 'Annulla' }).click(); await P().waitForTimeout(300); assert.deepEqual(chieste, []); assert.equal((await soggetti()).length, 0);
  });
  it('un tasto: riconosce le cose, le ritaglia e scrive nomi e azioni', async () => {
    await crea().click(); await P().getByRole('button', { name: 'Attiva e continua' }).click(); await fine(); const e = await elementi(), so = e.filter((x) => x.tipo === 'soggetto');
    assert.deepEqual(so.map((x) => x.nome).sort(), ['Forbici', 'Libro', 'Tazza']); for (const x of so) { assert.ok(x.maschera, x.nome); assert.ok(e.some((y) => y.tipo === 'etichetta' && y.soggetto === x.id), `nome di ${x.nome}`); assert.equal(e.find((y) => y.tipo === 'prompt' && y.soggetto === x.id)?.azioni?.length, 2, `azioni di ${x.nome}`); }
    assert.ok(await P().getByText(/ho messo in scena/).count());
  });
  it('è un passo solo: «Annulla» toglie tutto e «Ripeti» lo rimette', async () => {
    await P().getByRole('button', { name: 'Annulla', exact: true }).first().click(); assert.equal((await soggetti()).length, 0); await P().getByRole('button', { name: 'Ripeti', exact: true }).click(); assert.equal((await soggetti()).length, 3);
  });
  it('ciò che ha trovato si aggiunge e si toglie con un tocco', async () => {
    const forbici = P().locator('.trovati').getByRole('button', { name: /Forbici/ }); assert.equal(await forbici.getAttribute('aria-pressed'), 'true'); await forbici.click(); assert.ok(!(await elementi()).some((e) => e.nome.includes('Forbici'))); assert.equal(await forbici.getAttribute('aria-pressed'), 'false');
    await forbici.click(); await fine(); assert.ok((await soggetti()).some((e) => e.nome === 'Forbici'));
  });
  it('ripeterla non crea doppioni', async () => { const n = (await soggetti()).length; await crea().click(); await P().getByText(/ci sono già tutte le cose/).waitFor(); assert.equal((await soggetti()).length, n); });
  it('si interrompe davvero, e la scena resta com’era', async () => {
    await importa(await (async () => { await P().evaluate(() => { location.hash = '/'; }); return P(); })(), FOTO('giochi')); await crea().click(); await P().getByRole('button', { name: 'Interrompi' }).click(); await P().getByText(/La scena è rimasta com’era/).waitFor(); assert.equal((await soggetti()).length, 0);
    await crea().click(); await fine(); assert.ok((await soggetti()).some((e) => e.nome === 'Controller')); // dopo un'interruzione si può ricominciare
  });
  it('un soggetto scelto a mano resta suo: riceve il nome e le azioni che mancavano', async () => {
    await P().evaluate(() => { location.hash = '/'; }); await importa(P(), FOTO('gatto'));
    await finche(() => stato(P()), (x) => x.salvataggio === 'salvato', 'salvato'); await crea().click(); await fine(); const [g] = await soggetti(); assert.equal(g?.nome, 'Gatto'); assert.equal(g?.categoria, 'animale');
    // Tolgo nome e azioni: rifacendola tornano sullo stesso soggetto
    await P().evaluate(() => { const { ed } = (window as unknown as { __lif: { ed: { modifica: (n: string, f: (p: { elementi: { tipo: string }[] }) => unknown) => void } } }).__lif; ed.modifica('prova', (p) => ({ ...p, elementi: p.elementi.filter((e) => e.tipo !== 'etichetta' && e.tipo !== 'prompt') })); });
    await crea().click(); const e = await finche(() => elementi(), (l) => l.some((x) => x.tipo === 'prompt'), 'azioni rimesse'), dopo = e.filter((x) => x.tipo === 'soggetto'); assert.equal(dopo.length, 1); assert.equal(dopo[0]!.id, g!.id); assert.equal(dopo[0]!.maschera, g!.maschera); assert.ok(e.some((x) => x.tipo === 'prompt' && x.soggetto === g!.id));
  });
  it('dal telefono: l’invito sta sotto la foto e fa tutto lui', async () => {
    const t = await scheda(v, { w: 390, h: 844, tocco: true }); await importa(t.p, FOTO('caffe')); const f = t.p.getByRole('button', { name: 'Fatto', exact: true }); if (await f.count()) await f.first().tap(); const i = t.p.locator('.invito-ai'); await i.waitFor(); const r = (await i.boundingBox())!; assert.ok(r.x >= 0 && r.x + r.width <= 390, 'dentro lo schermo');
    await i.getByRole('button', { name: 'Crea la scena da sola' }).tap(); await t.p.getByRole('button', { name: 'Attiva e continua' }).tap(); await fine(t.p); assert.equal((await soggetti(t.p))[0]?.nome, 'Caffè'); assert.equal(await i.count(), 0); pulita(t); await t.c.close();
  });
  it('nessun errore nella console, e nessuna foto è uscita', () => { pulita(s); assert.deepEqual(v.fuori.filter((u) => !/raw\.githubusercontent\.com/.test(u)), []); });
});
