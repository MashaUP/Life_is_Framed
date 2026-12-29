// La Collezione vista in quattro modi (copertine, libreria, scaffale, catalogo) e le proprie copertine: scelte, trascinate, incollate, tante insieme.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import type { Locator, Page } from 'playwright-core';
import { avvia, finche, FOTO, guai, pulita, scegliFile, scheda, spazio, tabella, vai, type Prova } from './aiuti.ts';

let v: Prova; before(async () => { v = await avvia(); }); after(() => v?.chiudi());
const bott = (p: Page, n: string | RegExp): Locator => p.getByRole('button', typeof n === 'string' ? { name: n, exact: true } : { name: n });
const finestra = (p: Page): Locator => p.locator('dialog[open]').last();
/** Sceglie una vista: sul telefono sta con i filtri e l’ordine, dietro un pulsante solo. */
const vista = async (p: Page, x: string): Promise<void> => { const dietro = !(await bott(p, x).count()); if (dietro) await bott(p, /^Filtri/).first().click(); await bott(p, x).click(); if (dietro) { await bott(finestra(p) as unknown as Page, 'Fatto').click(); await finestra(p).waitFor({ state: 'detached' }); } };
interface Gioco { id: string; titolo: string; copertina: string | null; voto: number; desiderato: boolean; progresso: { stato: string } }
const giochi = (p: Page): Promise<Gioco[]> => tabella<Gioco>(p, 'giochi'), gioco = async (p: Page, id: string): Promise<Gioco> => (await giochi(p)).find((x) => x.id === id)!;
const immagine = (nome: string, foto = 'gatto'): { name: string; mimeType: string; buffer: Buffer } => ({ name: nome, mimeType: 'image/jpeg', buffer: readFileSync(FOTO(foto)) });
const tessera = (p: Page, id: string): Locator => p.locator(`.tessera-gioco[data-gioco="${id}"]`);
/** Quanti giochi diversi si vedono, in qualunque vista. */
const quanti = (p: Page): Promise<number> => p.evaluate(() => new Set([...document.querySelectorAll('.tessera-gioco, .voce-gioco, .mensole > li, .tabella-giochi tbody tr:not(.testa-gruppo)')].map((e) => (e as HTMLElement).dataset['gioco'] ?? e.querySelector('a, strong')!.textContent)).size);

/** Mette nell'archivio qualche copia, stato e voto, come farebbe una collezione già cominciata. */
const riempi = (p: Page): Promise<void> => p.evaluate(() => new Promise<void>((si) => { const r = indexedDB.open('life-is-framed'); r.onsuccess = () => {
  const t = r.result.transaction(['giochi', 'copie'], 'readwrite'), g = t.objectStore('giochi'), c = t.objectStore('copie'), stati: Record<string, [string, number]> = { 'gioco-lis1': ['completato-100', 5], 'gioco-bts': ['completato', 4.5], 'gioco-lis2': ['in-corso', 4], 'gioco-truecolors': ['in-pausa', 3], 'gioco-spirit': ['giocato', 0] };
  const q = g.getAll(); q.onsuccess = () => { for (const x of q.result as { id: string; progresso: object }[]) { const s = stati[x.id]; if (s) g.put({ ...x, progresso: { ...x.progresso, stato: s[0] }, voto: s[1] }); else if (x.id === 'gioco-reunion') g.put({ ...x, desiderato: true }); } };
  const copie: [string, string, string, string, number | null, string][] = [['gioco-lis1', 'fisico', 'PlayStation 4', 'Limited', 29.9, '2016-01-22'], ['gioco-lis1', 'digitale', 'PC', 'Standard', 4.99, '2015-10-20'], ['gioco-bts', 'fisico', 'PlayStation 4', 'Standard', 19.5, '2018-03-10'], ['gioco-lis2', 'fisico', 'PlayStation 4', 'Standard', 24.5, '2020-02-04'], ['gioco-truecolors', 'fisico', 'PlayStation 5', 'Standard', 39.99, '2022-11-25'], ['gioco-spirit', 'digitale', 'PC', 'Standard', null, '']];
  for (const [i, [giocoId, formato, piattaforma, edizione, prezzo, acquisto]] of copie.entries()) c.put({ id: `copia-${i}`, giocoId, formato, piattaforma, negozio: '', edizione, acquisto, prezzo, valuta: 'EUR', note: '', creato: i, modificato: i }); t.oncomplete = () => { r.result.close(); si(); };
}; }));
async function apri(o: Parameters<typeof scheda>[1] = {}, piena = true): Promise<{ s: Awaited<ReturnType<typeof scheda>>; p: Page }> { const s = await scheda(v, o), { p } = s; await vai(p, '/collezione'); await p.locator('.tessera-gioco').first().waitFor(); if (piena) { await riempi(p); await p.reload(); await p.locator('.tessera-gioco').first().waitFor(); } return { s, p }; }
/** Fa arrivare un file come se fosse stato trascinato sopra l'elemento, oppure incollato. */
const porta = async (l: Locator, come: 'trascina' | 'incolla', f: { name: string; buffer: Buffer }[]): Promise<void> => { await l.evaluate((e, { come, file }) => { const d = new DataTransfer(); for (const x of file) d.items.add(new File([Uint8Array.from(atob(x.b), (c) => c.charCodeAt(0))], x.n, { type: 'image/jpeg' })); if (come === 'incolla') { e.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); return; } for (const q of ['dragover', 'drop']) e.dispatchEvent(new DragEvent(q, { dataTransfer: d, bubbles: true, cancelable: true })); }, { come, file: f.map((x) => ({ n: x.name, b: x.buffer.toString('base64') })) }); };

describe('quattro viste', () => {
  it('si apre sulla griglia di copertine grandi, ognuna con titolo, piattaforma e stato', async () => {
    const { s, p } = await apri({ w: 1440, h: 900 }); assert.equal(await bott(p, 'Copertine').getAttribute('aria-pressed'), 'true'); const l = await p.locator('.tessera-gioco').evaluateAll((l) => l.map((e) => ({ titolo: e.querySelector('strong')!.textContent, stato: e.querySelector('.stato')?.textContent ?? '', sigle: [...e.querySelectorAll('.sigle > span')].map((x) => x.textContent), w: e.querySelector('.copertina')!.getBoundingClientRect().width })));
    assert.equal(l.length, 10); for (const x of l) { assert.ok(x.titolo && x.stato && x.sigle.length, JSON.stringify(x)); assert.ok(x.w >= 200, `«${x.titolo}» è larga ${x.w}`); } const di = (t: string): (typeof l)[number] => l.find((x) => x.titolo === t)!; assert.deepEqual([di('Life is Strange').stato, di('Life is Strange').sigle], ['Completato al 100%', ['PS4', 'PC']], 'le piattaforme delle proprie copie'); assert.equal(di('Life is Strange 2').stato, 'In corso');
    // La grandezza si sceglie, e resta
    await p.getByLabel('Grandezza delle copertine').fill('340'); const larga = await p.locator('.tessera-gioco .copertina').first().evaluate((e) => e.getBoundingClientRect().width); assert.ok(larga > l[0]!.w + 40, `${l[0]!.w} → ${larga}`); await p.waitForTimeout(300); await p.reload(); await p.locator('.tessera-gioco').first().waitFor(); assert.ok(Math.abs(await p.locator('.tessera-gioco .copertina').first().evaluate((e) => e.getBoundingClientRect().width) - larga) < 1); pulita(s); await s.c.close();
  });

  it('gli stessi giochi in ogni vista, con gli stessi filtri; la vista scelta resta', async () => {
    const { s, p } = await apri(); for (const x of ['Libreria', 'Scaffale', 'Catalogo', 'Copertine']) { await bott(p, x).click(); await finche(() => quanti(p), (n) => n === 10, x); } await bott(p, 'Posseduti').click(); for (const x of ['Libreria', 'Scaffale', 'Catalogo']) { await bott(p, x).click(); await finche(() => quanti(p), (n) => n === 5, `${x}, posseduti`); }
    await p.waitForTimeout(300); await p.reload(); await p.locator('.tabella-giochi').waitFor(); assert.equal(await bott(p, 'Catalogo').getAttribute('aria-pressed'), 'true'); pulita(s); await s.c.close();
  });

  it('chi usava «Elenco» o «Dettagli» ritrova il catalogo e la libreria', async () => {
    const { s, p } = await apri({}, false); /* Il primo avvio scrive le sue preferenze: si aspetta che abbia finito */ await finche(() => tabella<{ id: string; valore?: { catalogo?: number } }>(p, 'valori'), (l) => (l.find((x) => x.id === 'preferenze')?.valore?.catalogo ?? 0) > 0, 'preferenze scritte'); for (const [prima, dove] of [['elenco', '.catalogo'], ['dettagli', '.libreria-giochi'], ['scaffale', '.scaffalatura'], ['griglia', '.tessera-gioco']] as const) { await p.evaluate((vista) => new Promise<void>((si) => { const r = indexedDB.open('life-is-framed'); r.onsuccess = () => { const t = r.result.transaction('valori', 'readwrite'), o = t.objectStore('valori'), q = o.get('preferenze'); q.onsuccess = () => o.put({ id: 'preferenze', valore: { ...(q.result as { valore?: object } | undefined)?.valore, vistaCollezione: vista } }); t.oncomplete = () => { r.result.close(); si(); }; }; }), prima); await p.reload(); await p.locator(dove).first().waitFor(); } pulita(s); await s.c.close();
  });

  it('si dividono per serie, partita, piattaforma o niente', async () => {
    const { s, p } = await apri(), titoli = (): Promise<string[]> => p.locator('.titolo-serie').evaluateAll((l) => l.map((e) => e.childNodes[e.childNodes.length - 2]!.textContent!)); assert.deepEqual(await titoli(), [], 'una serie sola non ha bisogno del titolo'); await p.getByLabel('Dividi i giochi').selectOption('stato'); const st = await finche(titoli, (l) => l.length > 3, 'per partita'); assert.ok(st.includes('In corso') && st.includes('Completato al 100%'), st.join()); await p.getByLabel('Dividi i giochi').selectOption('piattaforma'); const pi = await finche(titoli, (l) => l.some((x) => x.includes('PlayStation 4')), 'per piattaforma'); assert.ok(pi.some((x) => x.includes('PlayStation 5')), pi.join()); await p.getByLabel('Dividi i giochi').selectOption('niente'); await finche(titoli, (l) => !l.length, 'tutti insieme'); assert.equal(await quanti(p), 10); pulita(s); await s.c.close();
  });

  it('libreria: il gioco scelto si guarda e si segna da lì, anche con le frecce', async () => {
    const { s, p } = await apri(); await bott(p, 'Libreria').click(); const vetrina = p.locator('.vetrina'); await vetrina.getByRole('heading', { name: 'Life is Strange 2', exact: true }).waitFor(); /* Si apre su quello in corso */ await p.locator('.voce-gioco', { hasText: 'Before the Storm' }).click(); await vetrina.getByRole('heading', { name: 'Life is Strange: Before the Storm' }).waitFor(); await vetrina.getByText('10 marzo 2018, 19,50').waitFor();
    await vetrina.getByRole('button', { name: /^Partita/ }).click(); await p.getByRole('menuitem', { name: 'In pausa', exact: true }).or(p.getByRole('menuitemradio', { name: 'In pausa', exact: true })).first().click(); await finche(() => gioco(p, 'gioco-bts'), (g) => g.progresso.stato === 'in-pausa', 'stato cambiato'); await vetrina.getByRole('button', { name: 'Nei desideri' }).click(); await finche(() => gioco(p, 'gioco-bts'), (g) => g.desiderato, 'nei desideri'); assert.equal((await gioco(p, 'gioco-bts')).voto, 4.5);
    const scelto = (): Promise<string | null> => p.locator('.voce-gioco[aria-current] strong').textContent(), prima = await scelto(); await p.locator('.voce-gioco[aria-current]').focus(); await p.keyboard.press('ArrowDown'); const dopo = await finche(scelto, (x) => x !== prima, 'freccia giù'); await vetrina.getByRole('heading', { name: dopo!, exact: true }).waitFor(); await p.keyboard.press('ArrowUp'); await finche(scelto, (x) => x === prima, 'freccia su');
    // Aprendo la scheda e tornando, il gioco scelto è ancora quello
    await vetrina.getByRole('link', { name: 'Apri la scheda', exact: true }).click(); await p.locator('.scheda-gioco').waitFor(); await p.goBack(); await vetrina.getByRole('heading', { name: 'Life is Strange: Before the Storm' }).waitFor(); pulita(s); await s.c.close();
  });

  it('scaffale: un ripiano per piattaforma, una scatola per copia, le edizioni speciali in vetrina', async () => {
    const { s, p } = await apri(); await bott(p, 'Scaffale').click(); const ripiani = await finche(() => p.locator('.ripiano').evaluateAll((l) => l.map((e) => [e.querySelector('.targhetta')!.firstChild!.textContent, e.querySelectorAll('li').length] as const)), (l) => l.length === 4, 'ripiani'); assert.deepEqual(ripiani, [['PlayStation 4', 3], ['PlayStation 5', 1], ['In digitale', 1], ['Posti ancora vuoti', 5]]); assert.deepEqual(await p.locator('.teca .targa').allTextContents(), ['Limited']); const l = p.locator('.mensole a').first(); await l.focus(); await p.keyboard.press('Enter'); await p.locator('.scheda-gioco').waitFor(); pulita(s); await s.c.close();
  });

  it('catalogo: copie, acquisti e totali; un tocco sulla colonna mette in ordine', async () => {
    const { s, p } = await apri(); await bott(p, 'Catalogo').click(); const primo = (): Promise<string | null> => p.locator('.tabella-giochi tbody strong').first().textContent(); await p.locator('tfoot').getByText('10 giochi, 6 copie. Spesi 118,88 €.').waitFor(); const riga = p.locator('.tabella-giochi tbody tr').first(); assert.match((await riga.innerText()).replace(/\s+/g, ' '), /Life is Strange .*2015.*Completato al 100%.*PS4 fisica Limited.*PC digitale.*22\/01\/2016.*20\/10\/2015.*29,90 €.*4,99 €/);
    await p.locator('thead').getByRole('button', { name: 'Voto' }).click(); await finche(primo, (t) => t === 'Life is Strange', 'dal voto più alto'); assert.equal(await p.locator('thead th[aria-sort]').getAttribute('aria-sort'), 'descending'); await p.locator('thead').getByRole('button', { name: 'Titolo' }).click(); await finche(primo, (t) => t === 'Farewell', 'per titolo'); await p.locator('thead').getByRole('button', { name: 'Titolo' }).click(); await finche(primo, (t) => t === 'Wavelengths', 'al contrario'); pulita(s); await s.c.close();
  });

  it('ogni vista sta nello schermo, dal telefono al monitor largo', async () => {
    for (const o of [{ w: 360, h: 760, tocco: true }, { w: 820, h: 1100, tocco: true }, { w: 1024, h: 768 }, { w: 1440, h: 900 }, { w: 2560, h: 1300 }]) { const { s, p } = await apri(o); for (const x of ['Copertine', 'Libreria', 'Scaffale', 'Catalogo']) { await vista(p, x); await p.waitForTimeout(350); assert.deepEqual([...await guai(p), ...await spazio(p)], [], `${x} a ${o.w}`); } if (o.w === 360) { await vista(p, 'Libreria'); await p.locator('.voce-gioco').first().click(); await p.locator('.scheda-gioco').waitFor(); } pulita(s); await s.c.close(); }
  });
});

describe('le proprie copertine', () => {
  it('una sola: scelta, trascinata sopra o incollata; si annulla, e il resto della scheda non si tocca', async () => {
    const { s, p } = await apri(), id = 'gioco-bts', q = tessera(p, id); await q.locator('.quadro-gioco').hover(); await scegliFile(p, q.getByRole('button', { name: /^Metti la tua copertina/ }), immagine('una foto.jpg')); await q.locator('.copertina img').waitFor(); const una = (await gioco(p, id)).copertina; assert.ok(una); await p.getByText('«Life is Strange: Before the Storm» ha la sua copertina').waitFor();
    // Annullando torna quella disegnata, ma il voto messo nel frattempo resta
    await p.evaluate((id) => new Promise<void>((si) => { const r = indexedDB.open('life-is-framed'); r.onsuccess = () => { const t = r.result.transaction('giochi', 'readwrite'), o = t.objectStore('giochi'), q = o.get(id); q.onsuccess = () => o.put({ ...(q.result as object), voto: 2 }); t.oncomplete = () => { r.result.close(); si(); }; }; }), id); await p.locator('.avviso').getByRole('button', { name: 'Annulla' }).click(); await q.locator('.copertina.disegnata').waitFor(); const g = await gioco(p, id); assert.deepEqual([g.copertina, g.voto], [null, 2]);
    await porta(tessera(p, 'gioco-lis2'), 'trascina', [immagine('altra.jpg', 'procione')]); await tessera(p, 'gioco-lis2').locator('.copertina img').waitFor(); await tessera(p, 'gioco-farewell').locator('.quadro-gioco').hover(); await porta(p.locator('body'), 'incolla', [immagine('incollata.png', 'caffe')]); await tessera(p, 'gioco-farewell').locator('.copertina img').waitFor();
    assert.equal((await tabella(p, 'progetti')).length, 0, 'nessuna scena aperta per sbaglio'); assert.equal((await giochi(p)).filter((x) => x.copertina).length, 2); pulita(s); await s.c.close();
  });

  it('tante insieme: ognuna trova il suo gioco dal nome, quella che non si capisce si sceglie', async () => {
    const { s, p } = await apri(); await scegliFile(p, bott(p, 'Le tue copertine'), [immagine('Life is Strange True Colors (PS5) cover.jpg'), immagine('before_the_storm-front.jpg', 'procione'), immagine('IMG_2044.jpg', 'caffe')]); const w = finestra(p), scelte = (): Promise<string[]> => w.locator('select').evaluateAll((l) => l.map((e) => (e as HTMLSelectElement).value)); assert.deepEqual(await scelte(), ['gioco-truecolors', 'gioco-bts', '']); await w.getByText(/Per qualche immagine il nome non dice/).waitFor(); await bott(p, 'Metti 2 copertine').waitFor(); assert.deepEqual(await guai(p), []);
    await w.getByLabel('Gioco di «IMG_2044.jpg»').selectOption('gioco-wavelengths'); await w.getByRole('button', { name: 'Metti 3 copertine' }).click(); await p.locator('dialog[open]').waitFor({ state: 'detached' }); await p.getByText('3 copertine messe').waitFor(); assert.deepEqual((await giochi(p)).filter((x) => x.copertina).map((x) => x.id).sort(), ['gioco-bts', 'gioco-truecolors', 'gioco-wavelengths']); await finche(() => p.locator('.tessera-gioco .copertina img').count(), (n) => n === 3, 'si vedono');
    // Trascinate insieme nella pagina: la stessa finestra
    await porta(p.locator('.gruppi-giochi'), 'trascina', [immagine('Double Exposure.jpg'), immagine('Life is Strange 2.jpg', 'procione')]); await finestra(p).waitFor(); assert.deepEqual(await scelte(), ['gioco-doubleexposure', 'gioco-lis2']); await finestra(p).locator('footer').getByRole('button', { name: 'Annulla' }).click(); assert.equal((await giochi(p)).filter((x) => x.copertina).length, 3); assert.equal((await tabella(p, 'progetti')).length, 0); pulita(s); await s.c.close();
  });

  it('nella scheda del gioco: trascinata, cambiata e tolta, senza perdere quello che si sta scrivendo', async () => {
    const { s, p } = await apri(); await vai(p, '/collezione/gioco/gioco-lis1'); const q = p.locator('.scheda-gioco .quadro-gioco'); await q.waitFor(); await p.getByLabel('Recensione').fill('Scritta un attimo prima'); await porta(q, 'trascina', [immagine('mia.jpg')]); await q.locator('img').waitFor(); await finche(() => gioco(p, 'gioco-lis1'), (g) => !!g.copertina, 'salvata'); assert.equal((await tabella<{ id: string; recensione: string }>(p, 'giochi')).find((x) => x.id === 'gioco-lis1')!.recensione, 'Scritta un attimo prima'); const una = (await gioco(p, 'gioco-lis1')).copertina; await p.locator('h1').click(); await porta(p.locator('body'), 'incolla', [immagine('incollata.jpg', 'caffe')]); await finche(() => gioco(p, 'gioco-lis1'), (g) => !!g.copertina && g.copertina !== una, 'cambiata incollando');
    await bott(p, 'Azioni sul gioco').click(); await p.getByRole('menuitem', { name: 'Togli la copertina' }).click(); await finche(() => gioco(p, 'gioco-lis1'), (g) => g.copertina === null, 'tolta'); await q.locator('.copertina.disegnata').waitFor(); assert.equal((await tabella(p, 'progetti')).length, 0); pulita(s); await s.c.close();
  });

  it('da un’altra pagina web può arrivare solo l’indirizzo: l’app non lo segue, e dice come fare', async () => {
    const { s, p } = await apri(), prima = p.url(), lascia = (tipo: string, testo: string): Promise<boolean> => tessera(p, 'gioco-lis1').evaluate((e, [t, x]) => { const d = new DataTransfer(); d.setData(t!, x!); e.dispatchEvent(new DragEvent('dragover', { dataTransfer: d, bubbles: true, cancelable: true })); return !e.dispatchEvent(new DragEvent('drop', { dataTransfer: d, bubbles: true, cancelable: true })); }, [tipo, testo]); assert.ok(await lascia('text/uri-list', 'https://esempio.invalid/copertina.jpg'), 'il browser non deve aprire l’indirizzo'); await p.getByText(/Da quella pagina arriva solo l’indirizzo/).waitFor(); assert.equal(p.url(), prima); assert.equal((await gioco(p, 'gioco-lis1')).copertina, null); assert.deepEqual(v.fuori.filter((u) => u.includes('esempio.invalid')), [], 'nessuna richiesta fuori'); pulita(s); await s.c.close();
  });

  it('un file che non è un’immagine lo dice, e la copertina resta quella di prima', async () => {
    const { s, p } = await apri(), q = tessera(p, 'gioco-lis1'); await q.locator('.quadro-gioco').hover(); await scegliFile(p, q.getByRole('button', { name: /^Metti la tua copertina/ }), { name: 'finta.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('non sono un’immagine') }); await p.locator('.avviso.errore').waitFor(); assert.equal((await gioco(p, 'gioco-lis1')).copertina, null); await s.c.close();
  });
});
