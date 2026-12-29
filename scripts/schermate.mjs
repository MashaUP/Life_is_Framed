// Fotografa le schermate vere dell'app, piene di contenuti d'esempio, e le salva in docs/schermate.
// Uso: node scripts/schermate.mjs [numeri separati da virgola]    per esempio: node scripts/schermate.mjs 4,8,39
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createServer } from 'vite';
import { apriChromium } from './browser.mjs';

const RADICE = resolve(import.meta.dirname, '..'), FUORI = join(RADICE, 'docs/schermate'), solo = (process.argv[2] ?? '').split(',').filter(Boolean).map(Number);
mkdirSync(FUORI, { recursive: true });

/** Contenuti inventati, con le foto d'esempio dell'app. Gira nella pagina: usa le stesse funzioni che usa l'app. */
async function semina() {
  const [db, ric, col, val, mod, tipi, cat, es, sf] = await Promise.all(['dati/db', 'dati/ricordi', 'dati/collezione', 'nucleo/valori', 'modelli/modelli', 'nucleo/id', 'modelli/catalogo', 'ui/esempi', 'modelli/sfide'].map((x) => import(`/src/${x}.ts`)));
  await db.svuotaTutto();
  const F = { gatto: [900, 599], caffe: [1200, 800], procione: [1024, 768], macchina: [1200, 800], giochi: [1200, 800], quaderno: [1200, 800], finestra: [1440, 960], scrivania: [1600, 1000] }, foto = (...n) => n.map((x) => ({ id: `demo:${x}`, w: F[x][0], h: F[x][1] })), t = val.temaDi('gesso'), m = [], metti = (t0, v) => { m.push({ t: t0, metti: v }); return v; };
  let quando = Date.now() - 40 * 864e5;
  const progetto = (id, tipo, titolo, pagine, x = {}) => { quando += 1.7 * 864e5; metti('progetti', { ...val.creaProgetto(tipo, { pagine, titolo, tema: 'gesso', lingua: 'it', revisione: 1 }), id, creato: quando, modificato: quando, ...x }); };
  const da = (k, f) => mod.modello(k).crea(t, f), esempio = (k) => es.ESEMPI.find((e) => e.chiave === k).crea();
  progetto('p-vignette', 'tavola', 'Mattina storta', da('fumetto-4', foto('caffe', 'gatto', 'quaderno', 'finestra')), { data: '2026-09-14', tag: ['fumetti'] });
  progetto('p-storyboard', 'tavola', 'Il corto sul faro', da('storyboard-6', foto('finestra', 'macchina', 'quaderno', 'gatto', 'caffe', 'giochi')), { data: '2026-09-20', luogo: 'Trieste', tag: ['corto'] });
  progetto('p-capitolo', 'scena', 'Titoli di testa', da('capitolo-cinema', foto('scrivania')), { data: '2026-09-28' });
  progetto('p-riavvolgi', 'scena', 'La stessa stanza', da('confronto-riavvolgi', foto('scrivania', 'finestra')), { data: '2026-10-02' });
  progetto('p-mirino', 'scena', 'Ultimo scatto', da('mirino', foto('macchina')), { data: '2026-10-04' });
  progetto('p-cinema', 'scena', 'Il bar all’angolo', da('cinema', foto('caffe')), { data: '2026-10-05', luogo: 'Bologna' });
  progetto('p-istantanea', 'cartolina', 'Quel pomeriggio', da('istantanea', foto('finestra')), { data: '2026-10-07', luogo: 'Trieste', preferito: true });
  progetto('p-album', 'album', 'I nostri giorni', da('album', foto('finestra', 'caffe', 'gatto', 'procione', 'macchina', 'quaderno')), { data: '2026-10-11', collezione: 'Autunno' });
  progetto('p-scrapbook', 'collage', 'Tutto sul tavolo', da('scrapbook', foto('gatto', 'macchina', 'quaderno')), { data: '2026-10-18' });
  progetto('p-muro', 'muro', 'La parete', da('muro-parete', foto('procione', 'caffe', 'finestra', 'gatto', 'macchina', 'giochi')), { data: '2026-10-25' });
  progetto('p-scelta', 'scena', 'Dirglielo o no', da('scelta', foto('gatto')), { data: '2026-11-02', tag: ['scelte'] });
  progetto('p-dialogo', 'scena', 'Non mi avevi detto niente', da('conversazione', foto('quaderno')), { data: '2026-11-08' });
  const pausa = da('schermata-completa', foto('caffe')); for (const e of pausa[0].elementi) if (e.tipo === 'etichetta') { e.testo = 'Espresso'; e.nome = 'Espresso'; }
  progetto('p-schermata', 'scena', 'Pausa caffè', pausa, { data: '2026-11-15', luogo: 'Bologna' });
  progetto('p-storia', 'storia', 'L’ultima luce', esempio('finestra'), { data: '2026-11-21', luogo: 'Trieste', preferito: true, collezione: 'Autunno' });
  progetto('p-stanza', 'scena', 'La stanza com’era', esempio('stanza'), { data: '2026-12-06' });
  // Una foto appena selezionata, prima di dire che cos'è
  const appena = esempio('stanza'); appena[0] = { ...appena[0], elementi: appena[0].elementi.filter((e) => e.tipo === 'foto' || e.id === 'camera').map((e) => (e.id === 'camera' ? { ...e, nome: 'Soggetto 1' } : e)) };
  progetto('p-nuovo', 'scena', 'Mercatino', appena, { data: '2026-12-08' });
  progetto('p-incontro', 'scena', 'Un incontro', esempio('procione'), { data: '2026-12-12', tag: ['animali'], preferito: true });

  const luogo = (id, nome, citta, paese, lat, lon, visitato, f, x = {}) => metti('luoghi', ric.nuovoLuogo({ id, nome, citta, paese, lat, lon, visitato, foto: f.map((q) => `demo:${q}`), ...x }));
  luogo('l-molo', 'Molo Audace', 'Trieste', 'Italia', 45.652, 13.766, '2026-10-07', ['finestra', 'macchina'], { descrizione: 'Si cammina dentro il mare senza bagnarsi. In fondo c’è una rosa dei venti.', preferito: true, raccolta: 'Autunno' });
  luogo('l-miradouro', 'Miradouro da Graça', 'Lisbona', 'Portogallo', 38.716, -9.131, '2025-06-21', ['caffe'], { descrizione: 'Un chiosco, due tavolini, tutta la città sotto.', raccolta: 'Viaggi' });
  luogo('l-bar', 'Il bar all’angolo', 'Bologna', 'Italia', 44.494, 11.343, '2026-10-05', ['caffe', 'quaderno'], { descrizione: 'Il tavolo vicino alla finestra è il nostro.' });
  luogo('l-porto', 'Ribeira', 'Porto', 'Portogallo', 41.14, -8.611, '2025-06-25', ['finestra'], { raccolta: 'Viaggi' });
  luogo('l-bosco', 'Il bosco del procione', '', 'Canada', 49.3, -123.1, '2024-08-12', ['procione'], { descrizione: 'Mi ha rubato mezzo panino e poi è rimasto a guardare.', raccolta: 'Viaggi' });
  luogo('l-casa', 'La mia scrivania', '', '', null, null, '', ['scrivania'], { note: 'Senza coordinate: certe cose non serve metterle su una mappa.' });

  const voce = (id, data, titolo, umore, luogoId, posto, decoro, fogli, x = {}) => metti('diario', ric.nuovaVoce({ id, data, titolo, umore, luogoId, luogo: posto, decoro, fogli: fogli.map(([testo, ...f], i) => ({ id: `${id}-${i}`, testo, foto: f.map((q) => `demo:${q}`) })), ...x }));
  voce('d-1', '2026-10-07', 'Fino in fondo al molo', 'Nostalgico', 'l-molo', 'Trieste', 'rondine', [['Abbiamo sbagliato strada due volte e nessuno dei due l’ha detto ad alta voce.\n\nAl molo c’era un signore che pescava con la radio accesa. Ha detto che il mare a ottobre racconta le cose con calma.\n\nHo scattato tre foto. Due sono mosse.', 'finestra', 'macchina'], ['Ho riguardato le foto a casa. Quella mossa è la più bella.', 'quaderno']], { preferito: true, tag: ['mare', 'autunno'] });
  voce('d-2', '2026-11-02', 'Quello che non ho detto', 'Confuso', null, '', 'spirale', [['Potevo rispondere subito. Invece ho guardato il gatto, come se la risposta la sapesse lui.\n\nSe potessi tornare indietro di dieci secondi, li userei tutti.', 'gatto']], { tag: ['scelte'] });
  voce('d-3', '2026-11-15', 'Pioggia e due caffè', 'Sereno', 'l-bar', 'Bologna', 'tazza', [['Siamo rimasti al bar finché non hanno iniziato a mettere le sedie sui tavoli.', 'caffe']]);
  voce('d-4', '2026-12-12', 'Il procione', 'Felice', null, '', 'foglia', [['Ho ritrovato la foto del procione. Gli ho dato un nome, tre azioni e finalmente la parola.', 'procione']], { progettoId: 'p-incontro', tag: ['animali'] });
  voce('d-5', '2025-06-21', 'Lisbona dall’alto', 'Emozionato', 'l-miradouro', 'Lisbona', 'sole', [['Il tram 28 fa più rumore del previsto. La vista vale ogni gradino.', 'caffe']], { tag: ['viaggi'] });

  metti('ricordi', ric.nuovoRicordo({ id: 'r-1', titolo: 'La macchina fotografica del mercatino', data: '2026-09-06', descrizione: 'Dodici euro, un graffio sul lato e ancora tre foto dentro.', foto: ['demo:macchina'], tag: ['oggetti'] }));
  metti('ricordi', ric.nuovoRicordo({ id: 'r-2', titolo: 'Concerto in piazza', data: '2026-07-18', luogo: 'Bologna', descrizione: 'Nessuna foto: avevo le mani occupate ad applaudire.', tag: ['musica'] }));
  metti('ricordi', ric.nuovoRicordo({ id: 'r-3', titolo: 'Prima notte in tenda', data: '2024-08-12', luogo: 'Canada', luogoId: 'l-bosco', descrizione: 'Fuori qualcuno frugava nello zaino.', foto: ['demo:procione'], tag: ['viaggi'] }));

  const s = col.semina([], [], 0), per = new Map(s.giochi.map((g) => [g.predefinito, g])), copia = (g, x) => metti('copie', col.nuovaCopia(g.id, x));
  s.franchise.forEach((f, i) => metti('franchise', { ...f, creato: 1000 + i }));
  const cambia = (k, x) => { const g = per.get(k); if (!g) throw new Error(`Manca «${k}» nel catalogo: ${[...per.keys()].join(' ')}`); Object.assign(g, x, { progresso: { ...g.progresso, ...x.progresso } }); return g; };
  const c = cat.CATALOGO.map((v) => v.chiave), primo = c.find((k) => /^lis$|^lis-?1$|life-is-strange$/.test(k)) ?? c[0], bts = c.find((k) => /before|bts/.test(k)), due = c.find((k) => /(^|-)2$|lis2/.test(k)), tc = c.find((k) => /true|tc$/.test(k)), de = c.find((k) => /double|de$/.test(k)), cap = c.find((k) => /captain|spirit/.test(k)), rem = c.find((k) => /remaster/.test(k));
  const g1 = cambia(primo, { voto: 5, progresso: { stato: 'completato-100', inizio: '2016-02-06', fine: '2016-02-21', ultima: '2026-10-11', note: 'Terza volta. Stavolta ho innaffiato la pianta tutti i giorni.' }, recensione: 'Non è il finale a restarmi addosso, sono i minuti in cui non succede niente e puoi solo sederti ad ascoltare.', categorie: ['narrativi', 'del cuore'], luoghi: ['La stanza', 'Il faro', 'La discarica'], momenti: ['Sedersi sul muretto e aspettare'], foto: ['demo:finestra', 'demo:macchina'] });
  copia(g1, { formato: 'fisico', piattaforma: 'PlayStation 4', edizione: 'Limited', negozio: 'Negozio sotto casa', acquisto: '2016-02-05', prezzo: 39.99 }); copia(g1, { piattaforma: 'PC', negozio: 'Steam', acquisto: '2019-06-27', prezzo: 3.99 });
  const g2 = cambia(bts, { voto: 4.5, progresso: { stato: 'completato', inizio: '2018-03-09', fine: '2018-03-18' }, categorie: ['narrativi'] }); copia(g2, { formato: 'fisico', piattaforma: 'PlayStation 4', edizione: 'Limited', acquisto: '2018-03-09', prezzo: 34.99 });
  const g3 = cambia(due, { voto: 4, progresso: { stato: 'in-corso', inizio: '2026-11-20', ultima: '2026-12-20', note: 'Ferma al terzo episodio.' } }); copia(g3, { piattaforma: 'Nintendo Switch', negozio: 'Nintendo eShop', acquisto: '2026-11-19', prezzo: 13.49 });
  const g4 = cambia(tc, { voto: 4.5, progresso: { stato: 'completato', fine: '2022-01-04' } }); copia(g4, { piattaforma: 'Xbox Series X|S', negozio: 'Microsoft Store', acquisto: '2021-12-24', prezzo: 41.99 });
  if (de) cambia(de, { desiderato: true, vuoleGiocare: true }); if (rem) cambia(rem, { desiderato: true }); if (cap) { const g5 = cambia(cap, { progresso: { stato: 'giocato', fine: '2018-07-01' } }); copia(g5, { piattaforma: 'PC', negozio: 'Steam', prezzo: 0 }); }
  s.giochi.forEach((g, i) => metti('giochi', { ...g, creato: 1000 + i }));
  metti('franchise', { id: 'f-altri', nome: 'Altre avventure', descrizione: 'Giochi da finire in una sera di pioggia.', colore: '#e58f6b', predefinito: null, creato: 5000, modificato: 5000 });
  const altro = (id, titolo, uscita, sviluppatore, x) => metti('giochi', col.nuovoGioco('f-altri', { id, titolo, uscita, sviluppatore, categorie: ['narrativi'], ...x, progresso: { ...col.progressoVuoto(), ...x.progresso } }));
  altro('g-fire', 'Firewatch', '2016-02-09', 'Campo Santo', { voto: 4, piattaforme: ['PC'], progresso: { stato: 'completato', fine: '2020-08-14' } }); copia({ id: 'g-fire' }, { piattaforma: 'PC', negozio: 'GOG', acquisto: '2020-08-10', prezzo: 4.99 });
  altro('g-oxen', 'Oxenfree', '2016-01-15', 'Night School Studio', { piattaforme: ['PC'], vuoleGiocare: true, progresso: { stato: 'non-iniziato' } }); copia({ id: 'g-oxen' }, { piattaforma: 'PC', negozio: 'Epic Games Store', acquisto: '2024-03-28', prezzo: 0 });

  const rg = (id, giocoId, tipo, titolo, testo, data, x = {}) => metti('ricordiGioco', ric.nuovoRicordoGioco({ id, giocoId, tipo, titolo, testo, data, ...x }));
  rg('q-1', g1.id, 'prima-volta', 'Tutto in due notti', 'Avevo un esame il lunedì. Ho finito il gioco la domenica.', '2016-02-21', { conChi: 'Leo, al telefono', voto: 5, foto: ['demo:giochi'] });
  rg('q-2', g1.id, 'scena', 'Il tetto', 'Ho posato il controller e ho aspettato un minuto prima di scegliere.', '2016-02-14', { voto: 5 });
  rg('q-3', g3.id, 'compagnia', 'In treno con Marta', 'Un auricolare a testa e la batteria al sei per cento.', '2026-12-20', { conChi: 'Marta', foto: ['demo:finestra'] });
  rg('q-4', 'g-fire', 'impressione', 'La radio', 'Parlare con qualcuno che non vedi mai.', '2020-08-14', { voto: 4 });

  sf.SFIDE.slice(0, 5).forEach((x, i) => metti('sfideFatte', { id: x.id, fatta: i !== 1, quando: Date.now() - i * 5 * 864e5, progettoId: i === 0 ? 'p-cinema' : null, note: i === 2 ? 'L’ultima battuta l’ha scelta Marta.' : '' }));
  const ora = Date.now(); metti('libreria', { id: 'raccolta-viaggio', nome: 'Per il viaggio', tipo: 'raccolta', dati: { voci: [] }, creato: ora, modificato: ora });
  await db.scrivi(m);
  const ch = await import('/src/dati/personaggi.ts'); for (const x of [{ nome: 'Marta', colore: '#ffb98a', descrizione: 'Arriva sempre dieci minuti prima e dice che è appena arrivata.' }, { nome: 'Leo', colore: '#c3c6ff', descrizione: 'Risponde con una domanda.' }, { nome: 'Briciola', colore: '#f4c95d', ritratto: 'demo:gatto', descrizione: 'Sa già tutto. Non lo dirà.' }, { nome: 'Il procione', colore: '#7fc58a', ritratto: 'demo:procione', descrizione: 'Mi guarda come se gli dovessi dei soldi.' }]) await ch.salvaPersonaggio(ch.nuovoPersonaggio(x));
  const mb = await import('/src/dati/moodboard.ts'), cosa = (tipo, x, largo = false) => ({ id: tipi.nuovoId(), tipo, largo, ...x });
  await mb.salvaTavola({ ...mb.nuovaTavola('Autunno al molo'), progetti: ['p-storia', 'p-istantanea'], voci: [cosa('foto', { foto: 'demo:finestra', testo: 'La luce delle cinque' }, true), cosa('frase', { testo: 'Il mare la sera sembra più vicino' }), cosa('colori', { colori: ['#2b3a67', '#e58f6b', '#f4c95d', '#d8d3c4', '#5f7a8a'], testo: 'Tramonto' }), cosa('foto', { foto: 'demo:macchina', testo: '' }), cosa('adesivo', { disegno: 'rondine' }), cosa('nota', { testo: 'Portare la vecchia istantanea. Luce bassa, niente flash.' }), cosa('foto', { foto: 'demo:quaderno', testo: '' }), cosa('adesivo', { disegno: 'faro' })] });
  return { primo: g1.id, due: g3.id, catalogo: cat.VERSIONE_CATALOGO, id: tipi.nuovoId('x') };
}

const server = await createServer({ root: RADICE, configFile: join(RADICE, 'vite.config.ts'), server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' }); await server.listen();
const U = `http://127.0.0.1:${server.httpServer.address().port}/`, browser = await apriChromium({ env: { ...process.env, LANGUAGE: 'it', LANG: 'it_IT.UTF-8' }, args: ['--no-sandbox', '--force-color-profile=srgb', '--lang=it-IT'] }), errori = [];
const scheda = async (telefono) => {
  const c = await browser.newContext({ viewport: telefono ? { width: 412, height: 892 } : { width: 1440, height: 900 }, deviceScaleFactor: telefono ? 2 : 1, hasTouch: telefono, isMobile: telefono, locale: 'it-IT', reducedMotion: 'reduce' }), p = await c.newPage();
  await c.route((u) => !u.href.startsWith(U) && /^https?:/.test(u.protocol), (r) => r.abort());
  p.on('pageerror', (e) => errori.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errori.push(m.text()); });
  await p.goto(U); await p.waitForSelector('#contenuto'); const d = await p.evaluate(semina);
  await p.evaluate((v) => import('/src/ui/usa.ts').then((m) => m.cambiaPreferenze({ catalogo: v, benvenuto: true, preferiti: ['adesivo:rondine', 'adesivo:faro'], ultimoProgetto: { id: 'p-storia', pagina: 1, chiuso: true, quando: Date.now() } })), d.catalogo); await p.waitForTimeout(400); await p.goto(U); await p.reload(); await p.waitForSelector('#contenuto');
  return { p, d };
};
const { p, d } = await scheda(false), tel = await scheda(true);

const vai = async (q, dove, t = 1400) => { await q.evaluate((x) => { location.hash = x; }, dove); await q.waitForTimeout(t); }, giu = (q, y) => q.evaluate((v) => document.getElementById('contenuto').scrollTo(0, v), y), apri = async (q, id) => { await vai(q, `/progetto/${id}`, 300); await q.waitForSelector('.tela-pagina'); await q.waitForTimeout(1300); };
const cassetto = async (q, n) => { await q.locator('.cassettiera').getByRole('button', { name: n, exact: true }).click(); await q.waitForTimeout(900); };
/** Tocca un punto della scena, in frazioni della pagina. */
const tocca = async (q, x, y) => { const r = await q.locator('.tela-pagina').boundingBox(); await q.mouse.click(r.x + r.width * x, r.y + r.height * y); await q.waitForTimeout(500); };

/** Accende o spegne «Opzioni avanzate» nel pannello del soggetto. */
const avanzate = async (q, si) => { const l = q.getByRole('switch', { name: /Opzioni avanzate/ }); if ((await l.isChecked()) !== si) await l.click(); await q.waitForTimeout(300); };

/** Apre la Collezione in una delle sue quattro viste. */
const vista = async (n) => { await vai(p, '/collezione', 1000); await p.locator('.attrezzi').getByRole('button', { name: n, exact: true }).click(); await p.waitForTimeout(1200); };
/** Aggiunge un suono dell'app, dalla finestra che li elenca. */
const suono = async (q, gruppo, nome) => { const d = q.locator('dialog[data-nome=suoni-app]'); await d.getByRole('button', { name: gruppo, exact: true }).click(); await d.getByRole('button', { name: `Aggiungi «${nome}»` }).click(); await d.getByRole('button', { name: `«${nome}» aggiunto` }).waitFor({ timeout: 30_000 }); };

const LISTA = [
  [1, 'home', p, async () => { await vai(p, '/', 2600); }],
  [2, 'home-telefono', tel.p, async (q) => { await vai(q, '/', 2600); }],
  [3, 'progetti', p, async () => { await vai(p, '/editor', 2600); }],
  [4, 'editor', p, async () => { await apri(p, 'p-incontro'); await tocca(p, 0.45, 0.35); }],
  [5, 'editor-telefono', tel.p, async (q) => { await apri(q, 'p-incontro'); }],
  [6, 'selezione', p, async () => { await apri(p, 'p-dialogo'); await cassetto(p, 'Seleziona'); }],
  [7, 'contorno', p, async () => { await apri(p, 'p-incontro'); await tocca(p, 0.3, 0.3); await avanzate(p, true); await p.getByRole('button', { name: 'Con bagliore' }).click(); await p.locator('.soggetto').getByText('Contorno', { exact: true }).first().evaluate((e) => e.scrollIntoView({ block: 'start' })); await p.waitForTimeout(700); }],
  [8, 'azioni', p, async () => { await apri(p, 'p-incontro'); await tocca(p, 0.3, 0.3); await avanzate(p, true); await p.getByRole('button', { name: 'Tutte le proprietà delle azioni' }).click(); await p.waitForTimeout(600); }],
  [9, 'che-cosa-e', p, async () => { await apri(p, 'p-nuovo'); await tocca(p, 0.21, 0.76); await avanzate(p, false); await p.locator('.soggetto').evaluate((e) => e.scrollIntoView({ block: 'start' })); await p.waitForTimeout(300); }],
  [10, 'piu-soggetti', p, async () => { await apri(p, 'p-stanza'); }],
  [11, 'esplorazione', p, async () => { await apri(p, 'p-stanza'); await p.getByRole('button', { name: 'Anteprima', exact: true }).click(); await p.waitForTimeout(900); const c = await p.locator('.a-tutto-schermo canvas').first().boundingBox(); await p.mouse.move(c.x + c.width * 0.47, c.y + c.height * 0.8, { steps: 4 }); await p.waitForTimeout(900); }],
  [12, 'dialogo', p, async () => { await apri(p, 'p-dialogo'); await tocca(p, 0.5, 0.78); }],
  [13, 'scelta', p, async () => { await apri(p, 'p-scelta'); await tocca(p, 0.3, 0.8); }],
  [14, 'schermata-completa', p, async () => { await apri(p, 'p-schermata'); }],
  [15, 'storia', p, async () => { await apri(p, 'p-storia'); await p.getByRole('button', { name: 'Vista d’insieme' }).click(); await p.waitForTimeout(1400); }],
  [16, 'storyboard', p, async () => { await apri(p, 'p-storyboard'); }],
  [17, 'capitolo', p, async () => { await apri(p, 'p-capitolo'); await tocca(p, 0.5, 0.5); }],
  [18, 'riavvolgi', p, async () => { await apri(p, 'p-riavvolgi'); await tocca(p, 0.5, 0.5); }],
  [19, 'mirino', p, async () => { await apri(p, 'p-mirino'); await tocca(p, 0.03, 0.05); }],
  [20, 'cinema', p, async () => { await apri(p, 'p-cinema'); await cassetto(p, 'Atmosfera'); }],
  [21, 'libreria', p, async () => { await vai(p, '/libreria', 2600); }],
  [22, 'livelli', p, async () => { await apri(p, 'p-schermata'); await p.getByRole('tab', { name: 'Livelli' }).click(); await p.waitForTimeout(500); }],
  [23, 'atmosfere', p, async () => { await vai(p, '/libreria/atmosfere', 2800); }],
  [24, 'diario', p, async () => { await vai(p, '/diario', 2800); }],
  [25, 'cartolina', p, async () => { await apri(p, 'p-istantanea'); }],
  [26, 'album', p, async () => { await apri(p, 'p-album'); await p.getByRole('button', { name: /^Pagina 1/ }).first().click(); await p.waitForTimeout(900); }],
  [27, 'scrapbook', p, async () => { await apri(p, 'p-scrapbook'); await cassetto(p, 'Carta'); }],
  [28, 'pagina-di-diario', p, async () => { await vai(p, '/diario/pagine/d-1', 1800); }],
  [29, 'linea-del-tempo', p, async () => { await vai(p, '/diario/linea', 1800); }],
  [30, 'luoghi', p, async () => { await vai(p, '/diario/luoghi', 1200); await p.getByRole('button', { name: 'Mappa' }).click(); await p.waitForTimeout(1200); }],
  [31, 'muro', p, async () => { await apri(p, 'p-muro'); }],
  [32, 'ricordi-di-gioco', p, async () => { await vai(p, '/diario/giochi', 1800); }],
  [33, 'sfide', p, async () => { await vai(p, '/diario/sfide', 1500); }],
  [34, 'collezione', p, async () => { await vista('Copertine'); }],
  [35, 'gioco', p, async () => { await vai(p, `/collezione/gioco/${d.primo}`, 1500); }],
  [36, 'copia', p, async () => { await vai(p, `/collezione/gioco/${d.due}`, 1200); await p.getByRole('button', { name: /Aggiungi una copia/ }).first().click(); await p.waitForTimeout(600); }],
  [37, 'statistiche', p, async () => { await vai(p, '/collezione/statistiche', 1500); }],
  [38, 'filtri', p, async () => { await vista('Copertine'); await p.getByRole('button', { name: /^Filtri/ }).first().click(); await p.waitForTimeout(600); }],
  [39, 'esporta', p, async () => { await apri(p, 'p-storia'); await p.getByRole('button', { name: 'Esporta', exact: true }).click(); await p.waitForTimeout(1500); }],
  [40, 'sostegno', p, async () => { await vai(p, '/', 1500); await giu(p, 99999); await p.waitForTimeout(1200); }],
  [41, 'impostazioni', p, async () => { await vai(p, '/impostazioni', 1200); }],
  [42, 'app-telefono', tel.p, async (q) => { await vai(q, '/collezione', 1800); }],
  [43, 'assistente', p, async () => { await apri(p, 'p-dialogo'); await p.locator('[data-guida="assistente"]').first().click(); await p.locator('.assistente .ingresso textarea').first().fill('Rendila più cinematografica e aggiungi un titolo'); await p.keyboard.press('Enter'); await p.locator('.assistente .turno.pronto').first().waitFor(); await p.waitForTimeout(1200); }],
  [44, 'montaggio', p, async () => { await p.locator('.assistente [aria-label^="Chiudi"]').first().click().catch(() => {}); await apri(p, 'p-storia'); await p.getByRole('button', { name: 'Montaggio', exact: true }).click(); await p.locator('dialog[data-nome=montaggio] .scena-tempo').first().waitFor(); await p.getByRole('button', { name: 'Aggiungi un suono', exact: true }).click(); await p.getByRole('menuitem', { name: 'Suoni dell’app' }).click(); await suono(p, 'Musica', 'Ottobre'); await suono(p, 'Ambienti', 'Mare'); await p.locator('dialog[data-nome=suoni-app]').getByRole('button', { name: 'Fatto' }).click(); await p.locator('.piste-suoni .suono').nth(1).waitFor(); await p.waitForTimeout(1200); }],
  [45, 'automazioni', p, async () => { await vai(p, '/assistente/automazioni', 1500); }],
  [46, 'moodboard', p, async () => { await vai(p, '/libreria/moodboard', 900); await p.locator('.tavole a').first().click(); await p.waitForTimeout(1500); }],
  [47, 'pacchetti', p, async () => { await vai(p, '/libreria/temi', 700); await p.getByRole('button', { name: 'Personalizza', exact: true }).nth(1).click(); await p.locator('dialog[open]').getByLabel('Nome', { exact: true }).fill('Autunno'); await p.getByRole('button', { name: 'Salva il tema' }).click(); await vai(p, '/libreria/pacchetti', 900); await p.getByRole('button', { name: 'Crea un pacchetto' }).click(); await p.locator('dialog[open]').getByLabel('Nome', { exact: true }).fill('Autunno al molo'); await p.locator('dialog[open]').getByLabel('Chi l’ha fatto').fill('Marta'); await p.locator('dialog .scelta-voci button').first().click(); await p.waitForTimeout(900); }],
  [48, 'scaffale', p, async () => { await vista('Scaffale'); }],
  [49, 'lezioni', p, async () => { await vai(p, '/impara', 1500); }],
  [50, 'stampa', p, async () => { await apri(p, 'p-istantanea'); await p.getByRole('button', { name: 'Esporta', exact: true }).first().click(); await p.locator('dialog label.campo', { hasText: /^Formato/ }).locator('select').selectOption('stampa-foto13'); await p.waitForTimeout(1200); }],
  [51, 'personaggi', p, async () => { await vai(p, '/studio/personaggi', 1600); }],
  [52, 'suoni-dell-app', p, async () => { await vai(p, '/libreria/suoni', 900); await p.getByRole('button', { name: 'Suoni dell’app' }).first().click(); await p.locator('dialog[data-nome=suoni-app]').waitFor(); await p.waitForTimeout(700); }],
  [53, 'due-finali', p, async () => { await vai(p, '/impara', 900); await p.locator('.modelli .modello button', { hasText: 'Due finali' }).click(); await p.waitForSelector('.tela-pagina'); await p.waitForTimeout(800); await p.locator('.striscia li').nth(2).locator('button').first().click(); await p.waitForTimeout(1300); }],
  [54, 'libreria-dei-giochi', p, async () => { await vista('Libreria'); }],
  [55, 'catalogo', p, async () => { await vista('Catalogo'); }],
  [56, 'foto-dipinta', p, async () => { await apri(p, 'p-scelta'); await cassetto(p, 'Atmosfera'); await p.getByRole('button', { name: 'Dipinto a mano' }).first().click(); await p.getByText('La foto è dipinta.').waitFor({ timeout: 60_000 }); await p.waitForTimeout(900); }],
  [57, 'effetti', p, async () => { await apri(p, 'p-incontro'); await cassetto(p, 'Foto'); await p.getByRole('button', { name: /^Istantanea accanto/ }).first().click(); await p.waitForTimeout(700); await tocca(p, 0.3, 0.3); await avanzate(p, true); await p.getByRole('button', { name: 'Linee dentro', exact: true }).click(); await p.waitForTimeout(1200); }],
  [58, 'filmato', p, async () => { await apri(p, 'p-incontro'); await p.getByRole('button', { name: 'Esporta', exact: true }).first().click(); await p.locator('dialog[open]').getByRole('button', { name: /^Video/ }).first().click(); await p.waitForTimeout(3200); }],
  [59, 'con-le-dita', tel.p, async (q) => { await vai(q, '/impostazioni/gesti', 1500); }],
  [60, 'pannello-telefono', tel.p, async (q) => { await apri(q, 'p-incontro'); await cassetto(q, 'Atmosfera'); await q.waitForTimeout(1500); }],
  [61, 'telefono-di-lato', tel.p, async (q) => { await q.setViewportSize({ width: 892, height: 412 }); await apri(q, 'p-schermata'); await cassetto(q, 'Effetti'); await q.waitForTimeout(1500); }],
  [62, 'tema-chiaro', p, async () => { await vai(p, '/impostazioni', 700); await p.getByRole('button', { name: 'Chiari', exact: true }).click(); await vai(p, '/editor', 2200); }],
  [63, 'calendario', p, async () => { await vai(p, '/impostazioni', 700); await p.getByRole('button', { name: 'Scuri', exact: true }).click(); await vai(p, '/diario/linea', 900); await p.getByRole('button', { name: 'Calendario' }).click(); await p.getByRole('button', { name: 'Mese precedente' }).click(); await p.waitForTimeout(1200); }],
  [64, 'eliminati', p, async () => { await vai(p, '/editor', 1200); for (const x of ['Titoli di testa', 'Mercatino']) await p.getByRole('button', { name: `Elimina «${x}»` }).click(); await vai(p, '/impostazioni/eliminati', 1400); }],
  [65, 'cerca-ovunque', p, async () => { await vai(p, '/', 1500); await p.getByRole('button', { name: 'Cerca ovunque' }).first().click(); await p.locator('dialog[open]').getByRole('combobox').fill('trieste'); await p.waitForTimeout(1200); }],
  [66, 'scarica', p, async () => { await vai(p, '/scarica', 1600); }],
];
/** Gli avvisi di prima non c'entrano con la schermata dopo: si vedono solo dove servono. */
const zitti = async (q) => { for (let i = 0; i < 4 && await q.locator('.avviso .chiude').count(); i++) { await q.locator('.avviso .chiude').first().click({ timeout: 1500 }).catch(() => {}); await q.waitForTimeout(250); } };
for (const [n, nome, q, fai] of LISTA) {
  if (solo.length && !solo.includes(n)) continue;
  try { await fai(q); if (n !== 64) await zitti(q); await q.screenshot({ path: join(FUORI, `${String(n).padStart(2, '0')}-${nome}.jpg`), type: 'jpeg', quality: 84 }); await q.keyboard.press('Escape'); await q.waitForTimeout(150); if (q === tel.p && n === 61) await q.setViewportSize({ width: 412, height: 892 }); console.log(`${n} ${nome}`); } catch (e) { console.log(`${n} ${nome}: NON RIUSCITA — ${String(e.message).split('\n')[0]}`); process.exitCode = 1; await q.keyboard.press('Escape').catch(() => {}); }
}
if (errori.length) { console.log(`Errori nella console (${errori.length}):\n${[...new Set(errori)].slice(0, 6).join('\n')}`); process.exitCode = 1; }
await browser.close(); await server.close();
