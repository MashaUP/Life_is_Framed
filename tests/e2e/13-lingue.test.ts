// L'app in cinque lingue: quale parte, come si cambia, che non resti niente in italiano e che i testi più lunghi stiano al loro posto.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { avvia, FOTO, guai, PAGINE, pulita, RADICE, ripristina, scegliFile, scheda, spazio, stato, vai, type Prova, type Scheda } from './aiuti.ts';

type L = 'en' | 'fr' | 'de' | 'es';
const D = Object.fromEntries((['en', 'fr', 'de', 'es'] as const).map((l) => [l, JSON.parse(readFileSync(join(RADICE, `src/lingue/${l}.json`), 'utf8'))])) as Record<L, Record<string, string>>;
let v: Prova;
before(async () => { v = await avvia(); });
after(async () => { await v.chiudi(); });
const lingua = (s: Scheda): Promise<string> => s.p.evaluate(() => document.documentElement.lang), titolo = (s: Scheda): Promise<string> => s.p.locator('.benvenuto p').first().innerText();

describe('lingue', { concurrency: false }, () => {
  it('parte nella lingua del dispositivo; se non la conosce, in inglese', async () => {
    for (const [dispositivo, l] of [['it-IT', 'it'], ['en-GB', 'en'], ['fr-CA', 'fr'], ['de-AT', 'de'], ['es-MX', 'es'], ['pl-PL', 'en']] as const) { const s = await scheda(v, { lingua: dispositivo }); assert.equal(await lingua(s), l, dispositivo); assert.equal(await titolo(s), l === 'it' ? 'Le tue foto, come scene di un’avventura.' : D[l]['Le tue foto, come scene di un’avventura.'], dispositivo); pulita(s); await s.c.close(); }
  });
  it('si sceglie dalla Home o dalle Impostazioni, resta scelta e vale anche per le azioni nuove', async () => {
    const s = await scheda(v), { p } = s; await p.getByRole('combobox', { name: 'Lingua dell’app' }).selectOption('de'); await p.waitForFunction(() => document.documentElement.lang === 'de'); await p.reload(); assert.equal(await lingua(s), 'de'); assert.equal(await titolo(s), D.de['Le tue foto, come scene di un’avventura.']);
    await vai(p, '/impostazioni'); const c = p.locator('main, #contenuto').getByRole('combobox', { name: D.de['Lingua dell’app']!, exact: true }).first(); await c.waitFor(); const voci = await c.locator('option').evaluateAll((o) => o.map((x) => x.textContent)); assert.deepEqual(voci, ['Italiano', 'English', 'Français', 'Deutsch', 'Español']); assert.equal(await p.getByLabel(D.de['Lingua delle azioni']!).inputValue(), 'de'); // le azioni dei progetti nuovi vanno con l'app finché non le si separa
    await p.getByLabel(D.de['Lingua delle azioni']!).selectOption('en'); await c.selectOption('es'); await p.waitForFunction(() => document.documentElement.lang === 'es'); await vai(p, '/impostazioni'); assert.equal(await p.getByLabel(D.es['Lingua delle azioni']!).inputValue(), 'en'); pulita(s); await s.c.close();
  });
  it('anche il messaggio di mancato avvio è nella lingua giusta', async () => {
    const s = await scheda(v, { lingua: 'es-ES' }), p = await s.c.newPage(); await p.route(/assets\/index-.*\.js$/, (r) => r.fulfill({ status: 404, body: '' })); await p.goto(v.base); assert.match(await p.getByRole('alert').innerText(), /La app no se ha iniciado[\s\S]*Recargar/); await s.c.close();
  });
  it('una scena fatta in un’altra lingua ha nomi, categoria e azioni in quella lingua', async () => {
    const s = await scheda(v, { lingua: 'fr-FR' }), { p } = s; await scegliFile(p, p.getByRole('button', { name: D.fr['Importa una foto']!, exact: true }).first(), FOTO('gatto')); await p.waitForSelector('.tela-pagina'); await p.waitForTimeout(500);
    await p.getByRole('button', { name: D.fr['Crea la scena da sola']! }).first().click(); await p.getByRole('button', { name: D.fr['Attiva e continua']! }).click(); await p.locator('.occupato').waitFor(); await p.locator('.occupato').waitFor({ state: 'detached', timeout: 90_000 });
    const e = (await stato(p)).elementi as { tipo: string; nome: string; azioni?: { testo: string }[] }[]; assert.equal(e.find((x) => x.tipo === 'soggetto')?.nome, 'Chat'); assert.deepEqual(e.find((x) => x.tipo === 'prompt')?.azioni?.map((a) => a.testo), ['Caresser', 'Regarder']); pulita(s); await s.c.close();
  });
  it('«Annulla» un passo e «Annulla» una finestra sono due parole diverse', async () => {
    for (const [dispositivo, passo, finestra, immagine] of [['en-GB', 'Undo', 'Cancel', 'en'], ['de-DE', 'Rückgängig', 'Abbrechen', 'de'], ['es-ES', 'Deshacer', 'Cancelar', 'es']] as const) {
      const s = await scheda(v, { lingua: dispositivo }), { p } = s; await scegliFile(p, p.getByRole('button', { name: D[immagine]['Importa una foto']!, exact: true }).first(), FOTO('gatto')); await p.waitForSelector('.tela-pagina'); await p.locator('[data-cassetto=adesivi]').click(); await p.locator('.cassetto .pezzi button').first().click(); await p.waitForTimeout(300);
      assert.equal(await p.locator('[data-guida="annulla"]').getAttribute('aria-label'), passo); await p.keyboard.press('Delete'); await p.locator('.avvisi, [role=status]').getByRole('button', { name: passo, exact: true }).first().click(); await p.waitForTimeout(200); assert.equal((await stato(p)).elementi.length, 2, 'l’adesivo è tornato');
      await vai(p, '/collezione'); await p.getByRole('button', { name: D[immagine]['Aggiungi un gioco']! }).first().click(); await p.locator('dialog[open]').getByRole('button', { name: finestra, exact: true }).waitFor(); pulita(s); await s.c.close(); }
  });
  it('anche i modelli e gli esempi hanno le azioni nella lingua dell’app', async () => {
    const s = await scheda(v, { lingua: 'es-ES' }), { p } = s, azioni = async (): Promise<string[]> => ((await stato(p)).elementi as { tipo: string; azioni?: { testo: string }[] }[]).filter((e) => e.tipo === 'prompt').flatMap((e) => e.azioni!.map((a) => a.testo));
    await vai(p, '/impara'); const b = p.locator('.modelli .modello button', { hasText: D.es['Un incontro']! }).first(); await b.scrollIntoViewIfNeeded(); await b.click(); await p.waitForSelector('.tela-pagina'); await p.waitForTimeout(300); assert.deepEqual(await azioni(), ['Mirar', 'Acariciar', 'Hablar']);
    await vai(p, '/studio'); const m = p.locator('.modelli .modello button', { has: p.locator('strong', { hasText: D.es['Schermata essenziale']! }) }).first(); await m.scrollIntoViewIfNeeded(); await m.click(); await p.locator('dialog[open]').getByRole('button', { name: D.es['Inizia senza foto']! }).click(); await p.waitForSelector('.tela-pagina'); await p.waitForTimeout(300); assert.deepEqual(await azioni(), ['Mirar', 'Hablar']); pulita(s); await s.c.close();
  });
  it('nessun testo dell’interfaccia resta fuori dai dizionari', async () => {
    // Al posto delle traduzioni ogni testo torna tra ⟦ ⟧: ciò che si legge senza parentesi non passa dal dizionario
    const s = await scheda(v), { p } = s, finto = Object.fromEntries(Object.keys(D.en).map((k) => [k, `⟦${k}⟧`])); await p.route(/assets\/en-.*\.js$/, (r) => r.fulfill({ contentType: 'text/javascript', body: `export default ${JSON.stringify(finto)}` })); await p.evaluate(() => localStorage.setItem('lif-lingua', 'en')); await p.reload(); await p.locator('.stanza').waitFor();
    const fuori = new Set<string>(), propri = /^(Life is (Framed|Strange).*|(Farewell|Wavelengths|The Awesome Adventures).*|Ko-fi|Discord|GitHub|Italiano|English|Français|Deutsch|Español|PDF|PNG|JPEG|ISO.*|(PC|PS\d|macOS|Linux|iOS|Android|Stadia|Series X\|S|Switch( 2)?|PlayStation.*|Xbox.*|Nintendo.*)(, .*)?|Home|[A-Z]{2}|MB|KB)$/u;
    const guarda = async (): Promise<void> => { for (const t of await p.evaluate(() => { const f: string[] = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) { const e = n.parentElement!, r = e.getBoundingClientRect(); if (r.width && r.height && !e.closest('script, style, noscript, .stanza-voci')) f.push((n.textContent ?? '').trim()); } for (const e of document.querySelectorAll('[title],[aria-label],[placeholder]')) for (const a of ['title', 'aria-label', 'placeholder']) f.push(e.getAttribute(a) ?? ''); return f; })) { const resto = t.replace(/⟦.*⟧|⟦.*$|^[^⟦]*⟧/gsu, '').trim(); if (/\p{L}{2}/u.test(resto) && !propri.test(resto) && !/^#|Alt|^\p{Lu}[\p{L} ’-]+$/u.test(resto)) fuori.add(resto); } };
    for (const d of ['/', '/editor', '/studio', '/studio/storie', '/studio/tavole', '/studio/personaggi', '/diario', '/diario/pagine', '/diario/linea', '/diario/luoghi', '/diario/muri', '/diario/giochi', '/diario/sfide', '/libreria', '/libreria/contorni', '/libreria/atmosfere', '/libreria/temi', '/libreria/raccolte', '/libreria/tuoi', '/collezione', '/collezione/statistiche', '/impostazioni', '/impostazioni/dati', '/impostazioni/informazioni']) { await vai(p, d); await p.locator('#contenuto .pagina-area').waitFor(); await p.waitForTimeout(250); await guarda(); if (d === '/collezione') for (const i of [1, 2, 3, 0]) { await p.locator('.attrezzi .scelte button').nth(i).click(); await p.waitForTimeout(300); await guarda(); } }
    assert.deepEqual([...fuori].filter((x) => !/^(December|November|October|\d)/.test(x)), []); pulita(s); await s.c.close();
  });
  it('nel telefono più piccolo la barra in basso, i personaggi e i suoni dell’app si leggono in ogni lingua', async () => {
    const male: string[] = []; for (const [l, dispositivo] of [['de', 'de-DE'], ['fr', 'fr-FR'], ['es', 'es-ES'], ['en', 'en-US']] as const) {
      const s = await scheda(v, { w: 320, h: 568, tocco: true, lingua: dispositivo }), { p } = s, dove = async (che: string): Promise<void> => { for (const g of await guai(p)) male.push(`${l} ${che}: ${g}`); };
      await vai(p, '/studio/personaggi'); await p.waitForTimeout(250); await dove('personaggi'); await p.getByRole('button', { name: D[l]['Nuovo personaggio']! }).first().click(); await p.waitForTimeout(250); await dove('personaggio'); await p.keyboard.press('Escape');
      await vai(p, '/libreria/suoni'); await p.waitForTimeout(250); await dove('suoni'); await p.getByRole('button', { name: D[l]['Suoni dell’app']! }).first().click(); for (const g of ['Musica', 'Ambienti', 'Effetti']) { await p.locator('dialog[open]').getByRole('button', { name: D[l][g]!, exact: true }).click(); await p.waitForTimeout(200); await dove(g);
        const sopra = await p.evaluate(() => { const f: string[] = []; for (const li of document.querySelectorAll<HTMLElement>('.suoni-app li')) { const q = [...li.querySelectorAll<HTMLElement>('strong, .minuto, button')].map((e) => ({ e, r: e.getBoundingClientRect() })).filter((x) => x.r.width > 2); for (const [i, a] of q.entries()) for (const b of q.slice(i + 1)) if (Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left) > 1 && Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top) > 1) f.push(`${a.e.textContent || a.e.ariaLabel} sopra ${b.e.textContent || b.e.ariaLabel}`); const s = li.querySelector('strong')!; if (s.scrollWidth > s.clientWidth + 1) f.push(`nome tagliato: ${s.textContent}`); } return f; }); male.push(...sopra.map((x) => `${l} ${g}: ${x}`)); } pulita(s); await s.c.close(); }
    assert.deepEqual(male, []);
  });
  for (const [l, dispositivo] of [['de', 'de-DE'], ['fr', 'fr-FR'], ['es', 'es-ES'], ['en', 'en-US']] as const) it(`i testi in ${l} stanno al loro posto, dal telefono al monitor`, async () => {
    const male: string[] = []; for (const [w, h, tocco] of [[360, 640, true], [820, 1180, true], [1280, 720, false], [1920, 1080, false]] as const) {
      const s = await scheda(v, { w, h, tocco, lingua: dispositivo }); await ripristinaIn(s, l); for (const d of PAGINE) { await vai(s.p, d); await s.p.locator('#contenuto .pagina-area').waitFor(); await s.p.waitForTimeout(180); for (const g of [...await guai(s.p), ...await spazio(s.p)]) male.push(`${w}×${h} ${d}: ${g}`); }
      await vai(s.p, '/progetto/p-storia'); await s.p.waitForSelector('.tela-pagina'); await s.p.waitForTimeout(400); for (const g of await guai(s.p)) male.push(`${w}×${h} editor: ${g}`); const n = await s.p.locator('.cassettiera button').count(); for (let i = 0; i < n; i++) { await s.p.locator('.cassettiera button').nth(i).click(); await s.p.waitForTimeout(140); for (const g of await guai(s.p)) male.push(`${w}×${h} cassetto ${i}: ${g}`); } pulita(s); await s.c.close(); }
    assert.deepEqual([...new Set(male)], []);
  });
});

/** Il backup di prova si riapre anche quando i tasti hanno altri nomi. */
async function ripristinaIn(s: Scheda, l: L): Promise<void> { await ripristina(s.p, undefined, (t) => D[l][t] ?? t); }
