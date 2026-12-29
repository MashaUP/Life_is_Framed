// Dal telefono al monitor grande: niente esce dallo schermo, ogni controllo ha un nome, e l'editor si usa davvero con le dita.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { avvia, finche, foglio, FOTO, guai, importa, PAGINE, pulita, ripristina, scarica, scheda, spazio, stato, trova, vai, type Prova, type Scheda } from './aiuti.ts';

let v: Prova;
// Fuori dai gruppi: così se ne può lanciare anche uno solo
before(async () => { v = await avvia(); });
after(async () => { await v.chiudi(); });
describe('ogni schermata a ogni misura', { concurrency: false }, () => {
  for (const [nome, w, h, tocco] of [['telefono minuscolo', 320, 568, true], ['telefono piccolo', 360, 640, true], ['telefono', 390, 844, true], ['telefono in orizzontale', 844, 390, true], ['tablet', 820, 1180, true], ['tablet in orizzontale', 1024, 768, false], ['portatile piccolo', 1280, 720, false], ['portatile', 1366, 768, false], ['portatile grande', 1600, 900, false], ['monitor', 1920, 1080, false], ['monitor grande', 2560, 1440, false]] as const) it(`${nome} (${w}×${h})`, async () => {
    const s = await scheda(v, { w, h, tocco }), trovati: string[] = []; await ripristina(s.p); for (const d of PAGINE) { await vai(s.p, d); await s.p.locator('#contenuto .pagina-area').waitFor(); await s.p.waitForTimeout(260); for (const g of [...await guai(s.p), ...await spazio(s.p)]) trovati.push(`${d}: ${g}`); } // Le finestre più dense
    for (const [d, bottone] of [['/collezione/gioco/gioco-lis1', 'Aggiungi una copia'], ['/collezione/gioco/gioco-lis1', 'Modifica la scheda'], ['/diario/linea', 'Aggiungi un ricordo'], ['/diario/luoghi', 'Aggiungi un luogo'], ['/libreria/temi', 'Personalizza'], ['/impostazioni/dati', 'Cancella tutti i dati']] as const) { await vai(s.p, d); await s.p.getByRole('button', { name: bottone, exact: true }).first().click(); await s.p.locator('dialog[open]').waitFor(); await s.p.waitForTimeout(350); for (const g of await guai(s.p)) trovati.push(`${bottone}: ${g}`); await s.p.keyboard.press('Escape'); await s.p.locator('dialog[open]').waitFor({ state: 'detached' }); }
    await vai(s.p, '/progetto/p-storia'); await s.p.waitForSelector('.tela-pagina'); await s.p.waitForTimeout(500); for (const g of await guai(s.p)) trovati.push(`editor: ${g}`);
    for (const bottone of ['Esporta', 'Vista d’insieme']) { await s.p.getByRole('button', { name: bottone, exact: true }).first().click(); await s.p.locator('dialog[open]').waitFor(); await s.p.waitForTimeout(500); for (const g of await guai(s.p)) trovati.push(`${bottone}: ${g}`); await s.p.keyboard.press('Escape'); await s.p.locator('dialog[open]').waitFor({ state: 'detached' }); }
    assert.deepEqual([...new Set(trovati)], []); pulita(s); await s.c.close();
  });

  it('Home: titolo e tasti stanno sul muro libero, dal tablet alla TV', async () => {
    // Nel disegno largo (2100 × 1000) la prima foto appesa comincia al 31% della larghezza. Se la scena è troppo alta il disegno viene tagliato ai lati e il testo le finisce sopra
    const male: string[] = []; for (const [w, h] of [[912, 1368], [1024, 768], [1040, 992], [1024, 1366], [1180, 820], [1280, 1024], [1280, 800], [1366, 1024], [1920, 1080], [2560, 1440]] as const) {
      const s = await scheda(v, { w, h }); await vai(s.p, '/'); await s.p.waitForTimeout(400);
      const x = await s.p.evaluate(() => { const st = document.querySelector('.stanza')!.getBoundingClientRect(), l: number[] = []; for (const e of document.querySelectorAll('.benvenuto h1, .benvenuto p, .benvenuto button, .benvenuto a')) { const g = document.createRange(); g.selectNodeContents(e); for (const r of e.matches('h1, p') ? g.getClientRects() : [e.getBoundingClientRect()]) if (r.width) l.push(r.right - st.left); } return { w: st.width, h: st.height, testo: Math.max(...l) }; });
      const vede = Math.min(1, x.w / x.h / 2.1), da = Math.max(0, Math.min(1 - vede, 0.62 - vede / 2)), foto = ((0.311 - da) / vede) * x.w; if (x.testo > foto) male.push(`${w}×${h}: il testo arriva a ${Math.round(x.testo)}, la foto comincia a ${Math.round(foto)}`); await s.c.close();
    }
    assert.deepEqual(male, []);
  });

  it('Home: nome e azioni di ogni oggetto si leggono, a qualunque misura', async () => {
    // Le azioni di alcuni oggetti hanno un posto fisso: con una finestra larga e bassa il nome finiva sotto
    const male: string[] = []; for (const [w, h] of [[360, 640], [390, 844], [820, 1180], [1024, 768], [1280, 720], [1280, 1024], [1366, 768], [1600, 900], [1609, 816], [1707, 830], [1920, 950], [1920, 1080], [2560, 1280], [2560, 1440], [3440, 1440]] as const) {
      const s = await scheda(v, { w, h, tocco: w < 900 }); await s.p.waitForFunction(() => !!(window as { __lifStanza?: unknown }).__lifStanza); await s.p.waitForTimeout(700);
      const l = await s.p.evaluate(() => { type R = { x: number; y: number; w: number; h: number }; type E = { id: string; tipo: string; soggetto?: string; testo?: string }; const { pagina: p, misura } = (window as unknown as { __lifStanza: { pagina: { w: number; h: number; elementi: E[] }; misura: (e: E, p: unknown) => R } }).__lifStanza, fuori: string[] = []; for (const s of p.elementi.filter((e) => e.tipo === 'soggetto')) { const di = (t: string): R | null => { const e = p.elementi.find((x) => x.tipo === t && x.soggetto === s.id); return e ? misura({ ...e, frecciaVisibile: false } as E, p) : null; }, n = di('etichetta'), a = di('prompt'); if (!n || !a) { fuori.push(`${s.id}: manca nome o azioni`); continue; } const c = Math.max(0, Math.min(n.x + n.w, a.x + a.w) - Math.max(n.x, a.x)) * Math.max(0, Math.min(n.y + n.h, a.y + a.h) - Math.max(n.y, a.y)); if (c > n.w * n.h * 0.04) fuori.push(`${s.id}: il nome sta sotto le azioni`); for (const [k, r] of [['nome', n], ['azioni', a]] as const) if (r.x < -4 || r.y < -4 || r.x + r.w > p.w + 4 || r.y + r.h > p.h + 4) fuori.push(`${s.id}: ${k} fuori dalla scena`); } return fuori; });
      for (const x of l) male.push(`${w}×${h} ${x}`); await s.c.close();
    }
    assert.deepEqual(male, []);
  });

  it('Home: dall’oggetto si arriva alle sue azioni senza che spariscano per strada, anche passando sopra altri oggetti', async () => {
    // Uscendo dalla sagoma si spegneva tutto: le azioni lontane dall'oggetto non si potevano raggiungere
    for (const [w, h] of [[1707, 831], [1280, 720]] as const) {
      const s = await scheda(v, { w, h }), { p } = s; const pronta = async (): Promise<void> => { await vai(p, '/'); await p.waitForFunction(() => !!(window as { __lifStanza?: unknown }).__lifStanza); await p.waitForTimeout(500); }; await pronta();
      const leggi = (): Promise<{ id: string; x: number; y: number; ax: number; ay: number }[]> => p.evaluate(() => { type R = { x: number; y: number; w: number; h: number }; type E = { id: string; tipo: string; soggetto?: string }; const { pagina: q, misura } = (window as unknown as { __lifStanza: { pagina: { w: number; elementi: E[] }; misura: (e: E, p: unknown) => R } }).__lifStanza, c = document.querySelectorAll('.veduta canvas')[1]!.getBoundingClientRect(), k = c.width / q.w; return q.elementi.filter((e) => e.tipo === 'soggetto').map((e) => { const m = misura(e, q), n = misura(q.elementi.find((x) => x.tipo === 'prompt' && x.soggetto === e.id)!, q); return { id: e.id, x: c.left + (m.x + m.w / 2) * k, y: c.top + (m.y + m.h / 2) * k, ax: c.left + (n.x + n.w * 0.88) * k, ay: c.top + (n.y + n.h / 2) * k }; }); });
      const cammina = async (a: { x: number; y: number }, b: { x: number; y: number }, passi = 18): Promise<void> => { for (let i = 1; i <= passi; i++) { await p.mouse.move(a.x + ((b.x - a.x) * i) / passi, a.y + ((b.y - a.y) * i) / passi); await p.waitForTimeout(24); } };
      const l = await leggi(); assert.equal(l.length, 6);
      for (const o of l.filter((x) => ['studio', 'libreria', 'collezione', 'diario'].includes(x.id))) { await pronta(); await p.mouse.move(o.x, Math.max(6, o.y)); await p.waitForTimeout(120); await cammina({ x: o.x, y: o.y }, { x: o.ax, y: o.ay }); await p.mouse.click(o.ax, o.ay); await p.waitForTimeout(250); const d = await p.evaluate(() => location.hash); assert.ok(d.startsWith(`#/${o.id}`), `${w}×${h}, ${o.id}: dopo il clic sull’azione l’indirizzo è «${d}»`); }
      // Fermarsi su un altro oggetto lo accende: la prima azione è la sua
      await pronta(); const a = l.find((x) => x.id === 'libreria')!, b = l.find((x) => x.id === 'collezione')!; await p.mouse.move(a.x, a.y); await p.waitForTimeout(100); await cammina(a, b); await p.waitForTimeout(450); await p.mouse.click(b.x, b.y); await p.waitForTimeout(250); assert.match(await p.evaluate(() => location.hash), /^#\/collezione/);
      pulita(s); await s.c.close();
    }
  });

  it('più lo schermo è largo, più schede stanno in una riga, tutte di buona misura', async () => {
    const s = await scheda(v, { w: 1280, h: 720 }), { p } = s; await ripristina(p);
    for (const [d, scelta] of [['/studio', '.modelli'], ['/editor', '.stampe'], ['/libreria/atmosfere', '.griglia-voci']] as const) {
      await vai(p, d); await p.locator(scelta).first().waitFor(); const viste: { w: number; colonne: number; scheda: number }[] = [];
      for (const [w, h] of [[390, 844], [820, 1180], [1280, 720], [1600, 900], [1920, 1080], [2560, 1440]] as const) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(250); viste.push({ w, ...(await p.locator(scelta).first().evaluate((e) => ({ colonne: getComputedStyle(e).gridTemplateColumns.split(' ').length, scheda: Math.round(e.firstElementChild!.getBoundingClientRect().width) }))) }); }
      for (let i = 1; i < viste.length; i++) assert.ok(viste[i]!.colonne >= viste[i - 1]!.colonne, `${d}: ${JSON.stringify(viste)}`);
      assert.ok(viste.at(-1)!.colonne >= 6 && viste[2]!.colonne >= 4, `${d}: ${JSON.stringify(viste)}`); for (const x of viste.slice(1)) assert.ok(x.scheda >= 235 && x.scheda <= 460, `${d}: a ${x.w} una scheda è larga ${x.scheda}`);
    }
    pulita(s); await s.c.close();
  });

  it('una pagina vuota mette l’invito al centro dello spazio che resta', async () => {
    const male: string[] = []; for (const [w, h] of [[390, 844], [1366, 768], [1920, 1080], [2560, 1440]] as const) {
      const s = await scheda(v, { w, h }), { p } = s; for (const d of ['/editor', '/diario/pagine', '/diario/luoghi', '/diario/giochi', '/libreria/raccolte', '/libreria/tuoi']) {
        await vai(p, d); await p.locator('.invito').waitFor(); await p.waitForTimeout(150);
        const x = await p.evaluate(() => { const c = document.getElementById('contenuto')!.getBoundingClientRect(), i = document.querySelector('.vuoto-largo, .pagina-area > .invito')!.getBoundingClientRect(), f = [...document.querySelectorAll('.invito > *, .vuoto-largo > section')].map((e) => e.getBoundingClientRect()), su = Math.min(...f.map((r) => r.top)), giu = Math.max(...f.map((r) => r.bottom)), prima = Math.max(...[...document.querySelectorAll('.testata, .schede')].map((e) => e.getBoundingClientRect().bottom)); const barra = document.querySelector('.nav')!.getBoundingClientRect(), fondo = barra.width > innerWidth * 0.9 ? barra.top : c.bottom /* sul telefono la barra sta sopra la pagina */; return { lato: Math.abs((Math.min(...f.map((r) => r.left)) + Math.max(...f.map((r) => r.right))) / 2 - (c.left + c.right) / 2), sopra: su - prima, sotto: fondo - giu, scorre: i.bottom > c.bottom + 60 }; });
        if (x.lato > 6) male.push(`${d} ${w}: spostato di ${Math.round(x.lato)} di lato`); if (!x.scorre && Math.abs(x.sopra - x.sotto) > 70) male.push(`${d} ${w}: ${Math.round(x.sopra)} sopra e ${Math.round(x.sotto)} sotto`);
      } await s.c.close();
    }
    assert.deepEqual(male, []);
  });

  it('il nome di un’icona compare dentro la finestra, anche se è stretta', async () => {
    const male: string[] = []; for (const [w, h] of [[420, 800], [700, 700], [1280, 720]] as const) {
      const s = await scheda(v, { w, h }), { p } = s; await importa(p, FOTO('gatto')); const l = p.locator('.cassettiera button:visible'), n = await l.count(); for (let i = 0; i < n; i++) { const b = l.nth(i); await p.mouse.move(w / 2, h / 2); await b.scrollIntoViewIfNeeded(); await b.hover(); await p.waitForTimeout(430); const t = await p.evaluate(() => { const e = document.querySelector('.suggerisci'); if (!e) return null; const r = e.getBoundingClientRect(); return { testo: e.textContent, x: r.left, y: r.top, dx: r.right, giu: r.bottom }; }); if (t && (t.x < 0 || t.y < 0 || t.dx > w || t.giu > h)) male.push(`${w}×${h}: «${t.testo}» da ${Math.round(t.x)},${Math.round(t.y)} a ${Math.round(t.dx)},${Math.round(t.giu)}`); } await s.c.close();
    }
    assert.deepEqual(male, []);
  });

  it('nell’editor il foglio tiene la sua forma e riempie il posto che ha', async () => {
    const s = await scheda(v, { w: 1280, h: 720 }), { p } = s; await importa(p, FOTO('procione')); const forma = await p.evaluate(() => { const q = (window as unknown as { __lif: { ed: { pagina: { w: number; h: number } } } }).__lif.ed.pagina; return q.w / q.h; });
    for (const [w, h] of [[1280, 720], [1366, 768], [1600, 900], [1920, 1080], [2560, 1440], [1024, 768]] as const) {
      await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(450); const r = await foglio(p), q = (await p.locator('.palco').boundingBox())!, lati = (await p.locator('.pannello').boundingBox())!;
      assert.ok(Math.abs(r.w / r.h - forma) < 0.01, `${w}×${h}: foglio ${r.w}×${r.h}`); assert.ok(r.x >= q.x && r.y >= q.y && r.x + r.w <= q.x + q.width && r.y + r.h <= q.y + q.height, `${w}×${h}: il foglio esce dal suo posto`); assert.ok(Math.max(r.w / q.width, r.h / q.height) > 0.8, `${w}×${h}: il foglio è piccolo`); assert.ok(q.width > w * 0.4 && lati.width >= 260 && Math.abs(lati.x + lati.width - w) < 1, `${w}×${h}: palco ${q.width}, pannello ${lati.width}`);
    }
    pulita(s); await s.c.close();
  });

  it('la barra si stringe alle sole icone: i nomi compaiono passandoci sopra e la scelta resta', async () => {
    const s = await scheda(v, { w: 1366, h: 768 }), { p } = s, largo = (): Promise<number> => p.locator('.nav').evaluate((e) => e.getBoundingClientRect().width), prima = await largo(); await p.getByRole('button', { name: 'Stringi la barra' }).click(); await finche(largo, (x) => x < prima - 20, 'più stretta'); await vai(p, '/studio'); await p.locator('.modello').first().waitFor(); assert.deepEqual([...await guai(p), ...await spazio(p)], []);
    const studio = p.locator('.nav').getByRole('link', { name: 'Diario', exact: true }); await studio.hover(); const s1 = p.locator('.suggerisci'); await s1.waitFor(); assert.equal(await s1.textContent(), 'Diario'); const [a, b] = [(await studio.boundingBox())!, (await s1.boundingBox())!]; assert.ok(b.x >= a.x + a.width - 2 && Math.abs(b.y + b.height / 2 - a.y - a.height / 2) < 4, 'il nome sta di fianco alla sua icona'); await p.mouse.move(700, 400); await s1.waitFor({ state: 'detached' });
    await p.keyboard.press('Tab'); await p.reload(); await p.waitForSelector('.nav'); assert.ok((await largo()) < prima - 20, 'resta stretta alla riapertura'); await p.getByRole('button', { name: 'Allarga la barra' }).click(); await finche(largo, (x) => Math.abs(x - prima) < 1, 'come prima'); pulita(s); await s.c.close();
  });

  it('la densità stringe o allarga testi, comandi e schede, senza rompere le pagine', async () => {
    const s = await scheda(v, { w: 1600, h: 900 }), { p } = s, misure = async (): Promise<number[]> => { await vai(p, '/studio'); await p.locator('.modello').first().waitFor(); return p.evaluate(() => [parseFloat(getComputedStyle(document.querySelector('.modello strong')!).fontSize), document.querySelector('.schede a')!.getBoundingClientRect().height, getComputedStyle(document.querySelector('.modelli')!).gridTemplateColumns.split(' ').length]); }; await ripristina(p); const m = await misure(), trovati: string[] = [];
    for (const [nome, verso] of [['Compatta', -1], ['Spaziosa', 1]] as const) { await vai(p, '/impostazioni'); await p.getByRole('group', { name: 'Densità' }).getByRole('button', { name: nome }).click(); const x = await misure(); assert.ok((x[0]! - m[0]!) * verso > 0.8 && (x[1]! - m[1]!) * verso > 2, `${nome}: ${x} contro ${m}`); for (const d of PAGINE) { await vai(p, d); await p.locator('.pagina-area').waitFor(); await p.waitForTimeout(120); for (const g of [...await guai(p), ...await spazio(p)]) trovati.push(`${nome} ${d}: ${g}`); } }
    assert.deepEqual([...new Set(trovati)], []); pulita(s); await s.c.close();
  });

  it('anche in una finestra bassa si raggiungono tutte le aree', async () => {
    for (const [w, h] of [[844, 390], [1280, 480], [1280, 620]] as const) { const s = await scheda(v, { w, h }); const fuori = await s.p.evaluate(() => [...document.querySelectorAll<HTMLElement>('.nav a:not(.marchio)')].filter((e) => { const r = e.getBoundingClientRect(); return r.bottom > innerHeight + 1 || r.top < -1 || r.height < 40; }).map((e) => e.textContent)); assert.deepEqual(fuori, [], `${w}×${h}`); await s.c.close(); }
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
  /** Il comando che ha il fuoco: nome, se si vede quale è e se sta in una finestra. */
  const fuoco = (p: Scheda['p']): Promise<{ nome: string; segnato: boolean; finestra: boolean }> => p.evaluate(() => { const e = document.activeElement as HTMLElement; if (e === document.body) return { nome: '', segnato: false, finestra: false }; const c = getComputedStyle(e), d = getComputedStyle(e, '::after'); return { nome: (e.getAttribute('aria-label') || e.textContent || (e as HTMLInputElement).placeholder || '').trim(), segnato: (c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0) || c.boxShadow !== 'none' || (c.borderTopStyle === 'solid' && c.borderTopColor === 'rgb(169, 172, 255)') || (d.content !== 'none' && d.opacity === '1'), finestra: !!e.closest('dialog') }; });
  const finoA = async (p: Scheda['p'], nome: RegExp, passi = 120): Promise<void> => { for (let i = 0; i < passi; i++) { await p.keyboard.press('Tab'); const f = await fuoco(p); assert.ok(f.segnato || f.nome === '', `non si vede dove si è: ${f.nome}`); if (nome.test(f.nome)) return; } assert.fail(`con il tasto Tab non si arriva a ${nome}`); };

  it('una scena dal modello all’immagine, con la sola tastiera', async () => {
    const s = await scheda(v), { p } = s; await finoA(p, /^Studio$/); await p.keyboard.press('Enter');
    // Si aspetta lo Studio dal suo titolo: i riquadri dei modelli ci sono già nella Home, e su un computer lento i 120 Tab finivano prima che la pagina si aprisse
    await p.getByRole('heading', { name: 'Monta una scena' }).waitFor(); await finoA(p, /^Dialogo: /); await p.keyboard.press('Enter'); await p.locator('dialog[open]').waitFor(); await p.waitForTimeout(300);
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
    // Da un menu si elimina senza domande, perché si può annullare; ciò che non torna indietro invece lo chiede, e rinunciando il fuoco torna al comando
    await vai(p, '/collezione'); await finoA(p, /^Azioni su /); await p.keyboard.press('Enter'); await finoA(p, /^Elimina$/, 12); await p.keyboard.press('Enter'); await p.locator('.avviso', { hasText: 'eliminato' }).waitFor(); assert.equal(await p.locator('dialog[open]').count(), 0);
    await vai(p, '/impostazioni/eliminati'); await finoA(p, /^Butta davvero «/); await p.keyboard.press('Enter'); await p.locator('dialog[open]').waitFor(); assert.equal((await fuoco(p)).nome, 'Annulla', 'una conferma pericolosa non parte già pronta'); await p.keyboard.press('Enter'); await p.locator('dialog[open]').waitFor({ state: 'detached' }); assert.match((await fuoco(p)).nome, /^Butta davvero «/); pulita(s); await s.c.close();
  });
  it('chi clicca sulla scena e poi usa una scorciatoia non si ritrova un bordo intorno', async () => {
    const s = await scheda(v), { p } = s; await importa(p, FOTO('caffe')); const r = await foglio(p); await p.mouse.click(r.x + r.w / 2, r.y + r.h / 2); await p.keyboard.press('v'); await p.keyboard.press('ArrowRight'); const f = await fuoco(p); assert.match(f.nome, /^Scena/); assert.equal(f.segnato, false); pulita(s); await s.c.close();
  });
  it('una scena si esplora con la tastiera, e dai comandi si torna indietro', async () => {
    const s = await scheda(v), { p } = s; await ripristina(p); await vai(p, '/progetto/p-stanza'); await p.waitForSelector('.tela-pagina'); await p.waitForTimeout(700); const quanti = trova(await stato(p), 'soggetto').filter((e) => e.maschera).length; assert.ok(quanti > 2);
    await p.locator('.avviso').first().waitFor({ state: 'detached', timeout: 15_000 }); await finoA(p, /^Anteprima$/); await p.keyboard.press('Enter'); const tutto = p.locator('.a-tutto-schermo'); await tutto.waitFor(); const voce = async (): Promise<string> => ((await tutto.locator('.nascosto').textContent()) ?? '').split('.')[0]!, sentiti: string[] = [];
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
