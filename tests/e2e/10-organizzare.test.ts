// Mettere in ordine una scena, dall'interfaccia: rifinire una selezione, livelli, gruppi, allineamento, profondità, guide, agganci, cronologia.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, afterEach, before, describe, it } from 'node:test';
import { avvia, finche, foglio, FOTO, importa, mascheraSalvata, pulita, scegliFile, scheda, seCade, stato, sulla, trascina, trova, vai, type Prova, type Scheda, type Stato } from './aiuti.ts';

let v: Prova, s: Scheda;
const P = (): Scheda['p'] => s.p, st = (): Promise<Stato> => stato(P()), bott = (n: string | RegExp): ReturnType<Scheda['p']['getByRole']> => P().getByRole('button', { name: n, exact: typeof n === 'string' });
const pannello = (): ReturnType<Scheda['p']['locator']> => P().locator('aside.pannello'), nel = (n: string): ReturnType<Scheda['p']['getByRole']> => pannello().getByRole('button', { name: n, exact: true });
const cassetto = async (n: string): Promise<void> => { const b = P().locator('.cassettiera').getByRole('button', { name: n, exact: true }); if ((await b.getAttribute('aria-pressed')) !== 'true') await b.click(); await P().waitForTimeout(200); };
const scheda3 = (n: 'Proprietà' | 'Livelli' | 'Cronologia'): Promise<void> => pannello().getByRole('tab', { name: n }).click();
const scelti = (): Promise<string[]> => P().evaluate(() => [...(window as unknown as { __lif: { ed: { stato: { scelti: string[] } } } }).__lif.ed.stato.scelti]);
/** Da unità della pagina a punti dello schermo. */
const sullo = async (x: number, y: number): Promise<[number, number]> => { const r = await foglio(P()), k = r.w / (await P().evaluate(() => (window as unknown as { __lif: { ed: { pagina: { w: number } } } }).__lif.ed.pagina.w)); return [r.x + x * k, r.y + y * k]; };
const area = async (id: string): Promise<number> => { const m = await mascheraSalvata(P(), id); return m.dati.reduce((a, x) => a + x, 0) / 255 / m.dati.length; };
const colore = async (x: number, y: number): Promise<number[]> => { await P().waitForTimeout(120); return P().evaluate(([px, py]) => { const c = document.querySelector<HTMLCanvasElement>('.tela-pagina')!, w = (window as unknown as { __lif: { ed: { pagina: { w: number } } } }).__lif.ed.pagina.w, k = c.width / w; return [...c.getContext('2d')!.getImageData(Math.round(px! * k), Math.round(py! * k), 1, 1).data].slice(0, 3); }, [x, y]); };

describe('organizzare una scena', { concurrency: false }, () => {
  afterEach(seCade(P));
  before(async () => { v = await avvia(); s = await scheda(v, { w: 1440, h: 960 }); await importa(P(), FOTO('gatto')); });
  after(async () => { await s.c.close(); await v.chiudi(); });

  it('rifiniture: allarga, stringi, inverti, leviga, sfuma, isole, svuota, e si annulla tutto', async () => {
    await sulla(P(), [0.1, 0.05], [0.9, 0.95]); const uno = (await finche(st, (x) => !!trova(x, 'soggetto')[0]?.maschera, 'selezione', 30_000)), id = (x: Stato): string => trova(x, 'soggetto')[0]!.maschera!, base = await area(id(uno)); assert.ok(base > 0.1 && base < 0.95, `quota ${base}`);
    const fai = async (nome: string): Promise<number> => { const prima = id(await st()); await P().locator('.cassetto').getByRole('button', { name: nome, exact: true }).click(); return area(id(await finche(st, (x) => !!trova(x, 'soggetto')[0]?.maschera && id(x) !== prima, nome, 20_000))); }, annulla = async (): Promise<void> => { await P().keyboard.press('Control+z'); await finche(st, (x) => id(x) === id(uno), 'annullato'); };
    assert.ok((await fai('Allarga')) > base); await annulla(); assert.ok((await fai('Stringi')) < base); await annulla(); assert.ok(Math.abs((await fai('Inverti')) - (1 - base)) < 0.01); await annulla(); for (const n of ['Leviga', 'Sfuma', 'Togli isole e buchi', 'Fai aderire al bordo']) { assert.ok(Math.abs((await fai(n)) - base) < 0.12, n); await annulla(); }
    await P().locator('.cassetto').getByRole('button', { name: 'Svuota', exact: true }).click(); await finche(st, (x) => { const m = trova(x, 'soggetto')[0]; return !m || m.maschera !== id(uno); }, 'svuotata'); await annulla();
  });

  it('duplica soggetto e selezione: due maschere indipendenti', async () => {
    await P().locator('.cassetto').getByRole('button', { name: 'Duplica soggetto e selezione' }).click(); const x = await finche(st, (q) => trova(q, 'soggetto').length === 2, 'duplicato'), [a, b] = trova(x, 'soggetto'); await P().locator('.cassetto').getByRole('button', { name: 'Stringi', exact: true }).click();
    const y = await finche(st, (q) => trova(q, 'soggetto').some((e) => e.maschera && e.maschera !== a!.maschera), 'solo una cambia', 20_000), dopo = trova(y, 'soggetto'); assert.equal(dopo.filter((e) => e.maschera === a!.maschera).length, 1); assert.notEqual(a!.id, b!.id); await P().keyboard.press('Control+z'); await P().keyboard.press('Control+z'); await finche(st, (q) => trova(q, 'soggetto').length === 1, 'di nuovo uno');
  });

  it('livelli: si nascondono, si bloccano, si rinominano e cambiano ordine', async () => {
    await P().keyboard.press('v'); await cassetto('Adesivi'); for (const n of ['Cuore', 'Stella', 'Farfalla']) { await P().getByLabel('Cerca', { exact: true }).fill(n); await bott(`Aggiungi «${n}»`).click(); await P().waitForTimeout(150); } await finche(st, (x) => trova(x, 'adesivo').length === 3, 'tre adesivi'); await scheda3('Livelli');
    const nomi = async (): Promise<string[]> => (await st()).elementi.map((e) => e.nome); await nel('Nascondi «Stella»').click(); await finche(st, (x) => x.elementi.find((e) => e.nome === 'Stella')!.visibile === false, 'nascosto'); await nel('Mostra «Stella»').click(); await nel('Blocca «Cuore»').click(); await finche(st, (x) => x.elementi.find((e) => e.nome === 'Cuore')!.bloccato === true, 'bloccato');
    // Un livello bloccato non si sposta trascinandolo
    const c = (await st()).elementi.find((e) => e.nome === 'Cuore')!; await P().keyboard.press('Escape'); await trascina(P(), await sullo(c.x, c.y), await sullo(c.x + 200, c.y)); assert.equal((await st()).elementi.find((e) => e.nome === 'Cuore')!.x, c.x); await nel('Sblocca «Cuore»').click();
    await pannello().getByRole('button', { name: /^Farfalla/ }).dblclick(); await pannello().getByLabel('Nome del livello').fill('Ali'); await P().keyboard.press('Enter'); await finche(nomi, (l) => l.includes('Ali'), 'rinominato');
    const prima = await nomi(), da = prima.indexOf('Cuore'); await nel('Sposta «Cuore»').focus(); await P().keyboard.press('ArrowUp'); await finche(nomi, (l) => l.indexOf('Cuore') === da + 1, 'salito di uno'); const presa = (await nel('Sposta «Cuore»').boundingBox())!, foto = (await pannello().locator('li', { hasText: 'Foto' }).last().boundingBox())!; await trascina(P(), [presa.x + 8, presa.y + 10], [presa.x + 8, foto.y + foto.height + 6]); await finche(nomi, (l) => l[0] === 'Cuore', 'trascinato in fondo'); await P().keyboard.press('Control+z'); await finche(nomi, (l) => l[0] === 'Foto', 'rimesso a posto');
    const tipo = pannello().getByRole('group', { name: 'Mostra o nascondi per tipo' }).getByRole('button', { name: 'Adesivi' }); await tipo.click(); await finche(st, (x) => trova(x, 'adesivo').every((e) => !e.visibile), 'tutti gli adesivi nascosti'); await tipo.click(); await finche(st, (x) => trova(x, 'adesivo').every((e) => e.visibile), 'di nuovo visibili');
  });

  it('più elementi insieme: allinea, distribuisci, raggruppa, sposta il gruppo, separa', async () => {
    const mettili = async (): Promise<void> => { const l = trova(await st(), 'adesivo'), dove = [[300, 250], [800, 420], [1050, 330]] as const; for (const [i, e] of l.entries()) { await scheda3('Livelli'); await pannello().locator('li', { hasText: e.nome }).locator('.nome-livello').first().click(); await scheda3('Proprietà'); await pannello().getByLabel('X', { exact: true }).fill(String(dove[i]![0])); await pannello().getByLabel('Y', { exact: true }).fill(String(dove[i]![1])); } }; await mettili();
    const l = trova(await st(), 'adesivo'); assert.deepEqual(l.map((e) => [e.x, e.y]), [[300, 250], [800, 420], [1050, 330]]); await scheda3('Livelli'); for (const [i, e] of l.entries()) await pannello().locator('li', { hasText: e.nome }).locator('.nome-livello').first().click({ modifiers: i ? ['Shift'] : [] }); assert.equal((await scelti()).length, 3); await scheda3('Proprietà');
    await nel('Centra in verticale').click(); await finche(st, (x) => { const y = trova(x, 'adesivo').map((e) => Math.round(e.y)); return new Set(y).size === 1; }, 'allineati'); await nel('Distribuisci in orizzontale').click(); const a = await finche(st, (x) => { const q = trova(x, 'adesivo').map((e) => e.x).sort((m, n) => m - n); return Math.abs(q[1]! - q[0]! - (q[2]! - q[1]!)) < 40; }, 'distribuiti'); assert.ok(a);
    await nel('Raggruppa').click(); await finche(st, (x) => new Set(trova(x, 'adesivo').map((e) => e.gruppo)).size === 1 && !!trova(x, 'adesivo')[0]!.gruppo, 'gruppo'); await P().keyboard.press('Escape'); const prima = trova(await st(), 'adesivo'), e = prima[0]!; await P().mouse.click(...(await sullo(e.x, e.y))); assert.equal((await scelti()).length, 3, 'toccandone uno si scelgono tutti');
    await trascina(P(), await sullo(e.x, e.y), await sullo(e.x + 90, e.y + 150)); const dopo = trova(await finche(st, (x) => trova(x, 'adesivo')[0]!.y > e.y + 80, 'gruppo spostato'), 'adesivo'), d = dopo.map((q, i) => [Math.round(q.x - prima[i]!.x), Math.round(q.y - prima[i]!.y)].join()); assert.equal(new Set(d).size, 1, `si muovono insieme: ${d.join(' ')}`);
    await nel('Separa il gruppo').click(); await finche(st, (x) => trova(x, 'adesivo').every((q) => !q.gruppo), 'separati');
  });

  it('dietro al soggetto: la sagoma copre l’adesivo, e solo lì', async () => {
    // Si misura in un punto dentro la selezione e lontano dagli altri elementi: il loro tratto a mano trema in modo casuale e potrebbe passare proprio lì
    const x0 = await st(), so = trova(x0, 'soggetto')[0]!, m = await mascheraSalvata(P(), so.maschera!), f = trova(x0, 'foto')[0]!, dentro = (x: number, y: number): boolean => m.dati[Math.floor(((y - f.y) / f.h + 0.5) * m.h) * m.w + Math.floor(((x - f.x) / f.w + 0.5) * m.w)]! > 200;
    const libero = (x: number, y: number): boolean => x0.elementi.every((e) => e.tipo === 'foto' || e.tipo === 'soggetto' || Math.abs(x - e.x) > (e.w || 320) / 2 + 40 || Math.abs(y - e.y) > (e.h || 260) / 2 + 40);
    const qui = Array.from({ length: 21 * 15 }, (_, i) => [f.x + ((i % 21) - 10) * 40, f.y + (Math.floor(i / 21) - 7) * 40] as const).sort((a, b) => Math.hypot(a[0] - f.x, a[1] - f.y) - Math.hypot(b[0] - f.x, b[1] - f.y)).find(([x, y]) => libero(x, y) && [[0, 0], [-30, 0], [30, 0], [0, -30], [0, 30]].every(([a, b]) => dentro(x + a!, y + b!))); assert.ok(qui, 'c’è un punto libero dentro la selezione');
    await cassetto('Carta'); await P().locator('.cassetto').getByRole('button', { name: 'Aggiungi «Foglio strappato»', exact: true }).click(); await finche(st, (x) => trova(x, 'nota').length === 1, 'foglio'); await scheda3('Proprietà'); await pannello().getByLabel('X', { exact: true }).fill(String(qui[0] + 90)); await pannello().getByLabel('Y', { exact: true }).fill(String(qui[1] + 40)); const davanti = await colore(...qui);
    await pannello().getByLabel('Profondità').selectOption({ label: `Dietro «${so.nome}»` }); await finche(st, (x) => trova(x, 'nota')[0]!.dietro === so.id, 'dietro'); const dietro = await colore(...qui); await nel('Elimina').click(); await finche(st, (x) => trova(x, 'nota').length === 0, 'tolto'); const foto = await colore(...qui);
    const lontani = (a: number[], b: number[]): number => Math.max(...a.map((x, i) => Math.abs(x - b[i]!))); assert.ok(lontani(davanti, foto) > 40, `davanti si vede la carta: ${davanti} contro ${foto}`); assert.ok(lontani(dietro, foto) < 12, `dietro si vede il gatto: ${dietro} contro ${foto}`);
  });

  it('cronologia: ogni passo ha un nome e ci si torna con un clic', async () => {
    await scheda3('Cronologia'); const voci = pannello().locator('.cronologia li button'), n = await voci.count(); assert.ok(n > 12, `${n} passi`); assert.ok((await voci.allInnerTexts()).every((x) => x.trim().length > 5)); const ora = (await st()).elementi; await voci.last().click(); await finche(st, (x) => trova(x, 'soggetto').length === 0, 'all’inizio'); await voci.first().click(); assert.deepEqual((await st()).elementi, ora);
  });

  it('righelli e guide: si creano trascinando, si agganciano, si tolgono', async () => {
    await vai(P(), '/impostazioni'); await P().getByRole('switch', { name: /Mostra i righelli/ }).or(P().getByLabel(/Mostra i righelli/)).first().click(); await P().goBack(); await P().waitForSelector('.tela-pagina'); await P().waitForTimeout(500); const guide = (): Promise<{ asse: string; pos: number }[]> => P().evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __lif: { ed: { pagina: { guide: { asse: string; pos: number }[] } } } }).__lif.ed.pagina.guide)) as { asse: string; pos: number }[]);
    const area = (await P().locator('.palco').first().boundingBox())!, [gx, gy] = await sullo(400, 540); await trascina(P(), [area.x + 6, gy], [gx, gy], 20); const g = (await finche(guide, (l) => l.length === 1, 'guida'))[0]!; assert.equal(g.asse, 'x'); assert.ok(Math.abs(g.pos - 400) < 6, `${g.pos}`);
    const c = trova(await st(), 'adesivo').find((e) => e.nome === 'Cuore')!; await trascina(P(), await sullo(c.x, c.y), await sullo(g.pos + 5, c.y + 40), 25); const dopo = (await st()).elementi.find((e) => e.nome === 'Cuore')!; assert.ok(Math.abs(dopo.x - g.pos) < 0.6, `si aggancia al centro: ${dopo.x} e ${g.pos}`);
    const [x, y] = await sullo(g.pos, 60); await trascina(P(), [x, y], [area.x + 4, y], 20); await finche(guide, (l) => l.length === 0, 'guida tolta');
  });

  it('copia, incolla e taglia: il soggetto si porta dietro selezione, nome e azioni, la foto i suoi soggetti', async () => {
    const gente = (x: Stato): Stato['elementi'] => trova(x, 'soggetto'), seguito = (x: Stato, id: string): string[] => x.elementi.filter((e) => e.soggetto === id && (e.tipo === 'etichetta' || e.tipo === 'prompt')).map((e) => e.tipo).sort(), livello = async (n: string): Promise<void> => { await scheda3('Livelli'); await pannello().locator('li', { hasText: n }).locator('.nome-livello').last().click(); };
    await P().keyboard.press('Escape'); await P().mouse.click(...(await sullo(811, 700))); await scheda3('Proprietà'); await nel('Animale').click(); await P().waitForTimeout(300);
    const x0 = await st(), so = gente(x0)[0]!, suoi = seguito(x0, so.id); assert.equal(gente(x0).length, 1); assert.ok(suoi.includes('prompt') && suoi.includes('etichetta'), `il soggetto ha nome e azioni: ${suoi.join()}`);
    // Copiare non cambia niente; incollare fa una copia completa e indipendente
    await P().keyboard.press('Escape'); await P().mouse.click(...(await sullo(811, 700))); await finche(scelti, (l) => l.length === 1 && l[0] === so.id, 'soggetto scelto'); await P().keyboard.press('Control+c'); await P().waitForTimeout(300); assert.equal((await st()).elementi.length, x0.elementi.length, 'copiare non aggiunge niente');
    await P().keyboard.press('Control+v'); const x1 = await finche(st, (x) => gente(x).length === 2, 'incollato'), copia = gente(x1).find((e) => e.id !== so.id)!; assert.equal(copia.maschera, so.maschera); assert.deepEqual(seguito(x1, copia.id), suoi, 'nome e azioni della copia'); assert.deepEqual(seguito(x1, so.id), suoi, 'quelli di prima restano al loro posto'); await P().keyboard.press('Control+z'); await finche(st, (x) => gente(x).length === 1, 'annullato');
    // La foto si porta i soggetti: anche duplicandola
    for (const come of ['Control+d', 'Control+c']) { await livello('Foto'); await P().keyboard.press(come); if (come === 'Control+c') await P().keyboard.press('Control+v'); const x2 = await finche(st, (x) => trova(x, 'foto').length === trova(x0, 'foto').length + 1 && gente(x).length === 2, `foto e soggetto con ${come}`), n = gente(x2).find((e) => e.id !== so.id)!, f = trova(x2, 'foto').find((e) => !x0.elementi.some((y) => y.id === e.id))!; assert.equal((n as unknown as { foto: string }).foto, f.id); assert.deepEqual(seguito(x2, n.id), suoi); await P().keyboard.press('Control+z'); await finche(st, (x) => gente(x).length === 1, 'annullato'); }
    // Taglia e incolla su un'altra scena
    await livello('Stella'); await P().keyboard.press('Control+x'); await finche(st, (x) => !x.elementi.some((e) => e.nome === 'Stella'), 'tagliata'); await P().keyboard.press('Control+v'); await finche(st, (x) => x.elementi.some((e) => e.nome === 'Stella'), 'incollata'); await P().keyboard.press('Control+z'); await P().keyboard.press('Control+z'); await finche(st, (x) => x.elementi.length === x0.elementi.length, 'come prima');
  });

  it('da una scena sola si continua una storia, e si incolla da una scena all’altra', async () => {
    const tipo = async (): Promise<string> => (await st()).tipo, livello = async (n: string): Promise<void> => { await scheda3('Livelli'); await pannello().locator('.nome-livello', { hasText: new RegExp(`^${n}`) }).first().click(); }; assert.equal(await tipo(), 'scena'); assert.equal(await P().locator('.striscia').count(), 0);
    await livello('Stella'); await P().keyboard.press('Control+c'); await cassetto('Pagina'); await P().locator('.cassetto').getByRole('button', { name: 'Aggiungi una scena' }).click(); await P().getByRole('menuitem', { name: 'Vuota, come questa' }).click(); await finche(st, (x) => x.pagine === 2 && x.indice === 1 && x.tipo === 'storia', 'seconda scena'); await P().locator('.striscia').waitFor();
    await P().keyboard.press('Control+v'); await finche(st, (x) => x.elementi.some((e) => e.nome === 'Stella'), 'stella nella seconda scena');
    // Un soggetto è una parte della sua foto: da solo in un'altra scena non può stare, e lo dice
    await P().locator('.striscia li button').first().click(); await finche(st, (x) => x.indice === 0, 'prima scena'); await livello('Animale'); await P().keyboard.press('Control+c'); await P().locator('.striscia li').nth(1).getByRole('button').first().click(); await finche(st, (x) => x.indice === 1, 'seconda'); const n = (await st()).elementi.length; await P().keyboard.press('Control+v'); await P().getByText('Un soggetto fa parte della sua foto').waitFor(); assert.equal((await st()).elementi.length, n);
    // Con la foto invece arriva tutto: soggetto, nome e azioni, collegati alla foto nuova
    await P().locator('.striscia li button').first().click(); await finche(st, (x) => x.indice === 0, 'prima scena'); await livello('Foto'); await P().keyboard.press('Control+c'); await P().locator('.striscia li').nth(1).getByRole('button').first().click(); await finche(st, (x) => x.indice === 1, 'seconda'); await P().keyboard.press('Control+v'); const y = await finche(st, (x) => trova(x, 'soggetto').length === 1, 'foto con il soggetto'), so = trova(y, 'soggetto')[0]!; assert.ok(trova(y, 'foto').some((f) => f.id === (so as unknown as { foto: string }).foto)); assert.ok(trova(y, 'prompt').some((e) => e.soggetto === so.id));
    for (let i = 0; i < 3; i++) await P().keyboard.press('Control+z'); await finche(st, (x) => x.pagine === 1 && x.tipo === 'scena', 'di nuovo una scena sola');
  });

  it('«Annulla» nell’avviso vale solo per l’ultima azione: dopo un’altra modifica l’avviso sparisce', async () => {
    const so = trova(await st(), 'soggetto')[0]!, avviso = P().locator('.avviso', { hasText: 'eliminato con nome e azioni' }); await P().keyboard.press('Escape'); await P().mouse.click(...(await sullo(811, 700))); await finche(scelti, (l) => l[0] === so.id, 'soggetto scelto'); await P().keyboard.press('Delete'); await avviso.waitFor();
    await cassetto('Adesivi'); await P().getByLabel('Cerca', { exact: true }).fill('Luna'); await bott('Aggiungi «Luna»').click(); await finche(st, (x) => x.elementi.some((e) => e.nome === 'Luna'), 'luna'); await avviso.waitFor({ state: 'detached', timeout: 1500 });
    await P().keyboard.press('Control+z'); await P().keyboard.press('Control+z'); await finche(st, (x) => trova(x, 'soggetto').length === 1, 'tornato'); await P().keyboard.press('Escape');
  });

  it('foto trascinate e incollate: sul foglio si aggiungono, nel resto dell’app aprono una scena', async () => {
    const b64 = readFileSync(FOTO('caffe')).toString('base64'), manda = (come: 'drop' | 'paste', dove: string): Promise<boolean> => P().evaluate(([dati, tipo, sel]) => { const f = new File([Uint8Array.from(atob(dati!), (c) => c.charCodeAt(0))], 'caffe.jpg', { type: 'image/jpeg' }), dt = new DataTransfer(); dt.items.add(f); const e = tipo === 'drop' ? new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }) : new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }); document.querySelector(sel!)!.dispatchEvent(e); return e.defaultPrevented; }, [b64, come, dove] as const);
    const n = trova(await st(), 'foto').length; assert.equal(await manda('drop', '.piano'), true); await finche(st, (x) => trova(x, 'foto').length === n + 1, 'trascinata sul foglio'); assert.equal(await manda('paste', '.piano'), true); await finche(st, (x) => trova(x, 'foto').length === n + 2, 'incollata');
    // Fuori dal foglio il browser non deve aprire il file al posto dell'app
    assert.equal(await manda('drop', '.pannello'), true); await P().waitForTimeout(300); assert.equal(trova(await st(), 'foto').length, n + 2);
    for (const come of ['drop', 'paste'] as const) { await vai(P(), '/'); await P().locator('.stanza').waitFor(); assert.equal(await manda(come, '.stanza'), true); await P().waitForSelector('.tela-pagina'); const x = await finche(st, (q) => trova(q, 'foto').length === 1, come); assert.equal(x.elementi.length, 1); await P().waitForTimeout(300); }
  });

  it('le foto aggiunte a un muro arrivano come istantanee e trovano posto senza coprirsi', async () => {
    await vai(P(), '/diario/muri'); await P().locator('.modello').getByRole('button', { name: /^Assi di legno/ }).first().click(); await scegliFile(P(), P().locator('dialog[open]').getByRole('button', { name: 'Scegli le foto' }), FOTO('caffe')); await P().waitForSelector('.tela-pagina'); await finche(st, (x) => x.tipo === 'muro' && trova(x, 'foto').length === 1, 'muro'); await cassetto('Foto');
    await scegliFile(P(), bott('Aggiungi foto'), ['procione', 'finestra', 'macchina'].map(FOTO)); const l = trova(await finche(st, (x) => trova(x, 'foto').length === 4, 'foto aggiunte'), 'foto'); for (const f of l) assert.equal((f.cornice as { tipo: string }).tipo, 'polaroid');
    const r = l.map((f) => ({ x: f.x - f.w / 2, y: f.y - f.h / 2, w: f.w, h: f.h })); r.forEach((a, i) => { for (const c of r.slice(i + 1)) { const w = Math.min(a.x + a.w, c.x + c.w) - Math.max(a.x, c.x), h = Math.min(a.y + a.h, c.y + c.h) - Math.max(a.y, c.y); assert.ok(w <= 0 || h <= 0 || (w * h) / Math.min(a.w * a.h, c.w * c.h) < 0.35, `foto troppo sovrapposte: ${JSON.stringify([a, c])}`); } });
    await P().keyboard.press('Control+z'); await finche(st, (x) => trova(x, 'foto').length === 1, 'un solo «Annulla» le toglie tutte');
  });

  it('nessun errore nella console', () => pulita(s));
});
