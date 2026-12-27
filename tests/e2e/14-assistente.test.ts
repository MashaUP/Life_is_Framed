// L'assistente e le automazioni dall'interfaccia vera: che cosa capisce, che cosa cambia e quando, che cosa succede quando qualcosa va storto.
// Il motore che scrive è simulato (Ollama risponde solo su questo computer): si prova ciò che gli si manda, e le risposte sbagliate, lente o assenti.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { Page, Route } from 'playwright-core';
import { avvia, finche, FOTO, importa, pulita, scegliFile, scheda, stato, trova, vai, type Prova } from './aiuti.ts';

let v: Prova; before(async () => { v = await avvia(); }); after(() => v?.chiudi());
const apri = async (p: Page): Promise<void> => { if (await p.locator('.assistente').count()) return; await p.locator('[data-guida="assistente"], .nav .apri').first().click(); await p.locator('.assistente textarea').waitFor(); };
const turno = (p: Page): ReturnType<Page['locator']> => p.locator('.turno').last();
const fermo = (p: Page, ms = 60_000): Promise<unknown> => p.waitForFunction(() => !!document.querySelector('.turno') && !document.querySelector('.turno.lavora'), null, { timeout: ms });
async function chiedi(p: Page, testo: string): Promise<void> { await apri(p); const n = await p.locator('.turno').count(); await p.locator('.assistente textarea').fill(testo); await p.keyboard.press('Enter'); await p.waitForFunction((k) => document.querySelectorAll('.turno').length > k, n); await fermo(p); }
const grana = async (p: Page): Promise<number> => (trova(await stato(p), 'foto')[0] as unknown as { regolazioni: { grana: number } }).regolazioni.grana;

describe('assistente', () => {
  it('una richiesta diventa una bozza: niente cambia finché non si applica, e un solo «Annulla» toglie tutto', async () => {
    const s = await scheda(v), { p } = s; await importa(p, FOTO('gatto')); const prima = await stato(p);
    await chiedi(p, 'Versione cinematografica con grana e titolo «Ultima luce»'); assert.deepEqual((await stato(p)).elementi, prima.elementi, 'la bozza non tocca la scena'); assert.ok(await turno(p).locator('.passi li, ul li').count() >= 2, 'si vedono i passi');
    await turno(p).getByRole('button', { name: 'Applica', exact: true }).click(); const dopo = await finche(() => stato(p), (x) => x.elementi.length > prima.elementi.length, 'la bozza applicata'); assert.ok(await grana(p) > 0); assert.ok(dopo.elementi.some((e) => JSON.stringify(e).includes('Ultima luce')));
    await p.locator('[data-guida="annulla"]').click(); await finche(() => stato(p), (x) => x.elementi.length === prima.elementi.length, 'tutto annullato in un colpo'); assert.equal(await grana(p), 0);
    pulita(s); await s.c.close();
  });

  it('un passo si toglie dalla bozza prima di applicarla', async () => {
    const s = await scheda(v), { p } = s; await importa(p, FOTO('finestra')); await chiedi(p, 'aggiungi grana e un titolo «Via»'); const passi = turno(p).getByRole('checkbox'); assert.equal(await passi.count(), 2); await turno(p).getByRole('checkbox', { name: /^Titolo/ }).click(); await fermo(p); await p.waitForTimeout(300); await turno(p).getByRole('button', { name: 'Applica', exact: true }).click(); await finche(() => grana(p), (x) => x > 0, 'la grana'); assert.ok(!JSON.stringify((await stato(p)).elementi).includes('Via'));
    pulita(s); await s.c.close();
  });

  it('ciò che non capisce lo dice, senza cambiare niente', async () => {
    const s = await scheda(v), { p } = s; await importa(p, FOTO('gatto')); const prima = await stato(p); await chiedi(p, 'zzz qqq blabla'); await turno(p).getByText(/Non ho capito/).waitFor(); assert.deepEqual((await stato(p)).elementi, prima.elementi); assert.equal(await turno(p).getByRole('button', { name: 'Applica', exact: true }).count(), 0); pulita(s); await s.c.close();
  });

  it('se la scena cambia nel frattempo, la bozza si rifà invece di sovrascrivere', async () => {
    const s = await scheda(v), { p } = s; await importa(p, FOTO('gatto')); await chiedi(p, 'aggiungi un titolo «Prova»'); await p.keyboard.press('Escape'); await p.locator('[data-cassetto=adesivi]').click(); await p.locator('.cassetto .pezzi button').first().click(); await finche(() => stato(p), (x) => x.elementi.length === 2, 'un adesivo a mano');
    await apri(p); await turno(p).getByRole('button', { name: 'Applica', exact: true }).click(); await p.waitForTimeout(600); const b = turno(p).getByRole('button', { name: 'Applica', exact: true }); if (await b.count()) { await p.getByText(/ho rifatto la bozza/).first().waitFor(); await b.click(); }
    const x = await finche(() => stato(p), (y) => JSON.stringify(y.elementi).includes('Prova'), 'il titolo'); assert.ok(x.elementi.some((e) => e.tipo === 'adesivo'), 'l’adesivo messo a mano è ancora lì'); pulita(s); await s.c.close();
  });

  it('i tre livelli: consiglia soltanto, mostra, fa subito', async () => {
    const s = await scheda(v), { p } = s; await importa(p, FOTO('gatto')); const dove = await p.evaluate(() => location.hash.slice(1)), livello = async (n: string): Promise<void> => { await vai(p, '/assistente'); await p.getByRole('radio', { name: new RegExp(n) }).click(); await vai(p, dove); await p.waitForSelector('.tela-pagina'); await p.waitForTimeout(300); };
    await livello('Consiglia'); await chiedi(p, 'aggiungi grana'); assert.equal(await turno(p).getByRole('button', { name: 'Applica', exact: true }).count(), 0); await turno(p).getByText(/consiglio soltanto/).waitFor(); assert.equal(await grana(p), 0);
    await livello('Fa subito'); await chiedi(p, 'aggiungi grana'); await finche(() => grana(p), (x) => x > 0, 'applicata da sola'); await turno(p).getByRole('button', { name: 'Annulla', exact: true }).click(); await finche(() => grana(p), (x) => x === 0, 'annullata dal riquadro'); pulita(s); await s.c.close();
  });

  it('da più foto a una storia nuova, in ordine di scatto e senza inventare date', async () => {
    const s = await scheda(v), { p } = s; await apri(p); await scegliFile(p, p.getByRole('button', { name: 'Aggiungi foto alla richiesta' }), [FOTO('gatto'), FOTO('caffe'), FOTO('procione')]); await p.locator('.assistente .allegate img').nth(2).waitFor();
    await chiedi(p, 'Trasforma queste foto in una storia'); await turno(p).getByText(/quando sono state scattate|ordine/).first().waitFor(); await turno(p).getByRole('button', { name: 'Crea', exact: true }).click(); await p.waitForSelector('.tela-pagina'); const x = await finche(() => stato(p), (y) => y.pagine >= 3, 'la storia'); assert.equal(x.tipo, 'storia'); pulita(s); await s.c.close();
  });

  it('interrompere lascia tutto com’era', async () => {
    const s = await scheda(v), { p } = s; await p.route('http://localhost:11434/**', (r) => (r.request().url().endsWith('/api/tags') ? r.fulfill({ json: { models: [{ name: 'gemma3' }] } }) : undefined /* non risponde mai */));
    await vai(p, '/assistente'); await p.locator('label.campo', { hasText: /^Motore/ }).locator('select').selectOption('ollama'); await p.getByText('Fagli capire ogni richiesta').click(); await p.waitForTimeout(300); await vai(p, '/'); await importa(p, FOTO('gatto')); const prima = await stato(p); await apri(p); await p.locator('.assistente textarea').fill('fai qualcosa di bello'); await p.keyboard.press('Enter'); await p.getByRole('button', { name: 'Interrompi' }).click(); await turno(p).getByText(/non è cambiato niente/).waitFor(); assert.deepEqual((await stato(p)).elementi, prima.elementi); pulita(s); await s.c.close();
  });

  it('la cronologia si legge, si cancella voce per voce o tutta, e si può spegnere', async () => {
    const s = await scheda(v), { p } = s; await importa(p, FOTO('gatto')); await chiedi(p, 'aggiungi grana'); await turno(p).getByRole('button', { name: 'Applica', exact: true }).click(); await finche(() => grana(p), (x) => x > 0, 'la grana'); await chiedi(p, 'più contrasto'); await turno(p).getByRole('button', { name: 'Lascia perdere' }).click(); await p.waitForTimeout(400);
    await vai(p, '/assistente/cronologia'); await finche(() => p.locator('.storia-ai li').count(), (n) => n === 2, 'due voci'); await p.getByText('Lasciato perdere').first().waitFor(); await p.getByRole('button', { name: /^Togli «più contrasto»/ }).click(); await finche(() => p.locator('.storia-ai li').count(), (n) => n === 1, 'una voce');
    await p.getByRole('button', { name: 'Svuota', exact: true }).click(); await p.locator('dialog[open]').getByRole('button', { name: 'Svuota', exact: true }).click(); await p.getByText('Ancora niente da raccontare').waitFor(); await p.getByText('Tieni questo elenco').click(); await p.waitForTimeout(200); await vai(p, '/collezione'); await chiedi(p, 'La Collezione in numeri'); await vai(p, '/assistente/cronologia'); await p.waitForTimeout(400); assert.equal(await p.locator('.storia-ai li').count(), 0); pulita(s); await s.c.close();
  });

  it('spento, sparisce da tutta l’app; l’editor resta completo', async () => {
    const s = await scheda(v), { p } = s; await vai(p, '/assistente'); await p.getByText('Assistente acceso').click(); await p.waitForTimeout(300); await vai(p, '/'); assert.equal(await p.locator('.nav .apri').count(), 0); await importa(p, FOTO('gatto')); assert.equal(await p.locator('[data-guida="assistente"]').count(), 0); await p.keyboard.press('Control+k'); await p.waitForTimeout(300); assert.equal(await p.locator('.assistente').count(), 0); await p.keyboard.press('Escape'); await p.locator('[data-cassetto=adesivi]').click(); await p.locator('.cassetto .pezzi button').first().click(); await finche(() => stato(p), (x) => x.elementi.length === 2, 'si lavora a mano'); pulita(s); await s.c.close();
  });
});

describe('motori che scrivono', () => {
  const con = async (rispondi: (r: Route, corpo: { messages?: { role: string; content: string }[]; images?: unknown }) => Promise<void> | void, tag: (r: Route) => Promise<void> = (r) => r.fulfill({ json: { models: [{ name: 'gemma3' }] } })): Promise<{ s: Awaited<ReturnType<typeof scheda>>; corpi: string[] }> => {
    const s = await scheda(v), corpi: string[] = []; await s.p.route('http://localhost:11434/**', async (r) => { if (r.request().url().endsWith('/api/tags')) { await tag(r); return; } const t = r.request().postData() ?? ''; corpi.push(t); await rispondi(r, JSON.parse(t) as never); });
    await vai(s.p, '/assistente'); await s.p.locator('label.campo', { hasText: /^Motore/ }).locator('select').selectOption('ollama'); return { s, corpi };
  };
  const ok = (x: unknown): unknown => ({ message: { role: 'assistant', content: typeof x === 'string' ? x : JSON.stringify(x) }, prompt_eval_count: 120, eval_count: 30, done: true });

  it('capisce una frase libera; parte solo testo, mai una foto; ciò che non è previsto si scarta', async () => {
    const { s, corpi } = await con((r) => r.fulfill({ json: ok({ passi: [{ strumento: 'regola', valori: { grana: 25 } }, { strumento: 'cancella_tutto', valori: {} }, { strumento: 'titolo', valori: { testo: 'x'.repeat(5000) } }] }) })), { p } = s;
    await p.getByText('Pronto.').waitFor(); await vai(p, '/'); await importa(p, FOTO('gatto')); await chiedi(p, 'dammi quell’aria da vecchio nastro ritrovato in soffitta'); await turno(p).getByRole('button', { name: 'Applica', exact: true }).click(); await finche(() => grana(p), (x) => x > 0, 'la grana chiesta dal motore');
    assert.ok(corpi.length >= 1); for (const c of corpi) { assert.doesNotMatch(c, /"images"|data:image|base64|blob:/); assert.ok(c.length < 40_000, `${c.length} caratteri`); } await vai(p, '/assistente'); await p.getByText(/richiest[ae]/).first().waitFor(); pulita(s); await s.c.close();
  });

  it('risposta senza senso, errore, troppe richieste, spento: lo dice e la scena resta com’è', async () => {
    for (const [nome, f, dice] of [['non è JSON', (r: Route) => r.fulfill({ json: ok('certo! ecco fatto, buona giornata') }), /non capisco|Non ho capito/], ['errore 500', (r: Route) => r.fulfill({ status: 500, body: 'boom' }), /errore|Non ho capito/], ['429', (r: Route) => r.fulfill({ status: 429, body: '' }), /troppe richieste|aspettare/], ['403', (r: Route) => r.fulfill({ status: 403, body: '' }), /non accetta la richiesta/], ['spento', (r: Route) => r.abort(), /Non riesco a raggiungere/]] as const) {
      const { s } = await con((r) => f(r)), { p } = s; await vai(p, '/'); await importa(p, FOTO('gatto')); const prima = await stato(p); await chiedi(p, 'dammi quell’aria da vecchio nastro ritrovato in soffitta'); await turno(p).getByText(dice).first().waitFor({ timeout: 20_000 }).catch(async () => assert.fail(`${nome}: «${await turno(p).innerText()}»`)); assert.deepEqual((await stato(p)).elementi, prima.elementi, nome); await s.c.close();
    }
  });

  it('un motore che non risponde: dopo un minuto e mezzo si smette di aspettare, e si può riprovare', async () => {
    let muto = true; const { s, corpi } = await con(async (r) => { if (muto) { await new Promise(() => {}); return; } await r.fulfill({ json: ok({ passi: [{ strumento: 'regola', valori: { grana: 25 } }] }) }); }), { p } = s; await p.getByText('Pronto.').waitFor(); await vai(p, '/'); await importa(p, FOTO('gatto')); await p.clock.install(); await apri(p); await p.locator('.assistente textarea').fill('dammi quell’aria da vecchio nastro ritrovato in soffitta'); await p.keyboard.press('Enter'); await finche(() => Promise.resolve(corpi.length), (n) => n === 1, 'la richiesta partita'); await p.clock.runFor(60_000); assert.equal(await p.locator('.turno.lavora').count(), 1, 'dopo un minuto aspetta ancora'); await p.clock.runFor(31_000); await turno(p).getByText(/non ha risposto in 90 secondi/).waitFor(); assert.equal(await grana(p), 0);
    muto = false; await p.clock.resume(); await turno(p).getByRole('button', { name: /Riprova|Rifai/ }).click(); await turno(p).getByRole('button', { name: 'Applica', exact: true }).click(); await finche(() => grana(p), (x) => x > 0, 'al secondo tentativo'); await s.c.close();
  });

  it('raggiunto il limite del giorno il motore non si chiama più, e le parole chiave continuano', async () => {
    const { s, corpi } = await con((r) => r.fulfill({ json: ok({ passi: [], risposta: 'Non so.' }) })), { p } = s; await p.getByText('Pronto.').waitFor(); await p.evaluate(() => new Promise<void>((si) => { const r = indexedDB.open('life-is-framed'); r.onsuccess = () => { const o = new Date(), g = `${o.getFullYear()}-${String(o.getMonth() + 1).padStart(2, '0')}-${String(o.getDate()).padStart(2, '0')}`, t = r.result.transaction('valori', 'readwrite'); t.objectStore('valori').put({ id: 'assistente-consumi', valore: [{ giorno: g, motore: 'ollama', richieste: 60, entrata: 0, uscita: 0 }] }); t.oncomplete = () => si(); }; }));
    await vai(p, '/'); await importa(p, FOTO('gatto')); await chiedi(p, 'dammi quell’aria da vecchio nastro ritrovato in soffitta'); await turno(p).getByText(/raggiunto il limite di 60 richieste/).waitFor(); assert.equal(corpi.length, 0, 'nessuna richiesta è partita'); await chiedi(p, 'aggiungi grana'); await turno(p).getByRole('button', { name: 'Applica', exact: true }).click(); await finche(() => grana(p), (x) => x > 0, 'le parole chiave'); await s.c.close();
  });

  it('al proprio server si manda solo dopo aver visto il testo e detto di sì; il codice non resta salvato', async () => {
    const s = await scheda(v), { p } = s, corpi: string[] = [], chi: string[] = []; await p.route('https://prova.workers.dev/**', async (r) => { const q = r.request(); chi.push(q.headers()['authorization'] ?? ''); if (q.method() !== 'POST') { await r.fulfill({ json: { modello: 'finto' }, headers: { 'access-control-allow-origin': '*' } }); return; } corpi.push(q.postData() ?? ''); await r.fulfill({ json: { testo: JSON.stringify({ passi: [{ strumento: 'regola', valori: { grana: 25 } }] }), modello: 'finto', entrata: 10, uscita: 5 }, headers: { 'access-control-allow-origin': '*' } }); });
    await vai(p, '/assistente'); await p.locator('label.campo', { hasText: /^Motore/ }).locator('select').selectOption('server'); await p.locator('dialog[open]').getByText(/Le foto non partono mai/).waitFor(); await p.locator('dialog[open]').getByRole('button', { name: 'Usalo' }).click(); await p.getByText(/Scrivi l’indirizzo del tuo server/).waitFor(); await p.getByLabel('Indirizzo', { exact: true }).fill('https://prova.workers.dev'); await p.keyboard.press('Tab'); await p.getByText(/Scrivi il codice d’accesso/).waitFor(); await p.getByLabel('Codice d’accesso').fill('codice-lungo-di-prova'); await p.keyboard.press('Tab'); await p.getByText('Pronto.').waitFor(); assert.equal(chi.at(-1), 'Bearer codice-lungo-di-prova');
    await vai(p, '/'); await importa(p, FOTO('gatto')); await apri(p); const manda = async (): Promise<void> => { await p.locator('.assistente textarea').fill('dammi quell’aria da vecchio nastro ritrovato in soffitta'); await p.keyboard.press('Enter'); await p.locator('dialog[open]').getByText(/Esce solo il testo qui sotto, nessuna foto/).waitFor(); assert.ok(await p.locator('dialog[open]').getByText(/vecchio nastro ritrovato/).count(), 'si vede ciò che parte'); };
    await manda(); await p.locator('dialog[open]').getByRole('button', { name: 'Non mandare' }).click(); await fermo(p); await turno(p).getByText(/Non ho mandato niente/).waitFor(); assert.equal(corpi.length, 0); await manda(); await p.locator('dialog[open]').getByRole('button', { name: 'Manda', exact: true }).click(); await fermo(p); await turno(p).getByRole('button', { name: 'Applica', exact: true }).click(); await finche(() => grana(p), (x) => x > 0, 'la grana dal server'); assert.equal(corpi.length, 1); assert.doesNotMatch(corpi[0]!, /data:image|base64|blob:|codice-lungo/);
    const salvato = await p.evaluate(async () => { const db = await new Promise<IDBDatabase>((si) => { const r = indexedDB.open('life-is-framed'); r.onsuccess = () => si(r.result); }), l = await new Promise<unknown[]>((si) => { const q = db.transaction('valori').objectStore('valori').getAll(); q.onsuccess = () => si(q.result as unknown[]); }); return JSON.stringify(l) + JSON.stringify({ ...localStorage }); }); assert.doesNotMatch(salvato, /codice-lungo/, 'il codice non sta né nell’archivio né in localStorage'); pulita(s); await s.c.close();
  });

  it('senza modelli o senza programma lo stato lo dice, e le parole chiave funzionano lo stesso', async () => {
    const { s } = await con((r) => r.abort(), (r) => r.fulfill({ json: { models: [] } })), { p } = s; await p.getByText(/non ha modelli/).waitFor(); await vai(p, '/'); await importa(p, FOTO('gatto')); await chiedi(p, 'aggiungi grana'); await turno(p).getByRole('button', { name: 'Applica', exact: true }).click(); await finche(() => grana(p), (x) => x > 0, 'le parole chiave bastano'); await s.c.close();
  });
});

describe('automazioni', () => {
  const aggiungi = (p: Page, nome: string): Promise<void> => p.locator('.pronte li', { hasText: nome }).getByRole('button', { name: 'Usala' }).click();

  it('una automazione prepara la bozza quando succede la cosa; spenta non fa niente', async () => {
    const s = await scheda(v), { p } = s; await vai(p, '/assistente/automazioni'); await aggiungi(p, 'Storia dalle foto'); await p.waitForTimeout(300); await vai(p, '/'); await importa(p, [FOTO('gatto'), FOTO('procione'), FOTO('caffe')]);
    await p.getByText(/la bozza è pronta/).waitFor({ timeout: 30_000 }); await p.getByRole('button', { name: 'Guarda', exact: true }).click(); await turno(p).getByRole('button', { name: 'Crea', exact: true }).click(); await finche(() => stato(p), (x) => x.pagine >= 3, 'la storia'); await p.getByRole('button', { name: 'Chiudi l’assistente' }).click();
    await vai(p, '/assistente/automazioni'); await p.locator('.automazioni li', { hasText: 'Storia dalle foto' }).getByRole('switch').first().click({ force: true }); await p.waitForTimeout(300); await vai(p, '/'); await importa(p, [FOTO('gatto'), FOTO('procione'), FOTO('caffe')]); await p.waitForTimeout(1500); assert.equal(await p.getByText(/la bozza è pronta/).count(), 0); pulita(s); await s.c.close();
  });

  it('si costruisce, si cambia a parole, si prova, si elimina con «Annulla»; resta dopo il ricaricamento', async () => {
    const s = await scheda(v), { p } = s; await vai(p, '/assistente/automazioni'); await p.getByRole('button', { name: 'Nuova automazione' }).click(); const d = p.locator('dialog[open]'); await d.getByLabel(/Nome|Come la chiami/).first().fill('Vecchia pellicola'); await d.getByLabel('Oppure scrivilo a parole').fill('un po’ di grana'); await d.locator('form button').last().click(); await d.locator('.lista-passi li').first().waitFor(); await d.getByRole('button', { name: 'Salva', exact: true }).click(); await d.waitFor({ state: 'detached' });
    await p.reload(); await p.waitForSelector('.automazioni li'); await p.getByText('Vecchia pellicola').first().waitFor(); const riga = p.locator('.automazioni li', { hasText: 'Vecchia pellicola' }); await riga.getByRole('button', { name: /^Azioni/ }).click(); await p.getByRole('menuitem', { name: 'Elimina' }).click(); await finche(() => riga.count(), (n) => n === 0, 'eliminata'); await p.locator('.avviso', { hasText: 'Vecchia pellicola' }).getByRole('button', { name: 'Annulla' }).click(); await finche(() => riga.count(), (n) => n === 1, 'tornata'); pulita(s); await s.c.close();
  });

  it('un lavoro su più foto: gruppi per giorno, si crea e si annulla tutto insieme', async () => {
    const s = await scheda(v), { p } = s; await vai(p, '/assistente/foto'); await scegliFile(p, p.getByRole('button', { name: 'Importa foto' }).first(), [FOTO('gatto'), FOTO('procione'), FOTO('caffe')]); const no = p.getByRole('button', { name: /Non adesso|Annulla/ }); await p.waitForTimeout(500); if (await p.locator('dialog[open]').count()) await no.first().click(); await p.waitForFunction(() => !document.querySelector('.al-lavoro'), null, { timeout: 60_000 });
    await p.getByRole('button', { name: /^Crea \d/ }).click(); await p.getByRole('button', { name: 'Annulla tutto' }).waitFor({ timeout: 30_000 }); await p.waitForTimeout(300); const conta = (): Promise<number> => p.evaluate(() => new Promise<number>((si) => { const r = indexedDB.open('life-is-framed'); r.onsuccess = () => { const q = r.result.transaction('progetti').objectStore('progetti').count(); q.onsuccess = () => si(q.result); }; })); assert.ok(await conta() >= 1); await p.getByRole('button', { name: 'Annulla tutto' }).click(); await finche(conta, (n) => n === 0, 'tutto annullato'); pulita(s); await s.c.close();
  });
});
