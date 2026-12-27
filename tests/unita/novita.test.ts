// Le parti nuove della 1.3.0 che si provano senza browser: nomi imparati, personaggi, dati da Wikidata, foto HEIC, zoom nitido, «Annulla» che resta.
import './finto.ts';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, describe, it } from 'node:test';
import { capisciMeglio, corretta, type Momento } from '../../src/ai/capisci.ts';
import { COSE } from '../../src/ai/cose.ts';
import { daTesto, firmaDi, inTesto, somiglia } from '../../src/ai/firma.ts';
import { decidi, type Trovato } from '../../src/ai/guarda.ts';
import { eSuo, ritrova, type Noto } from '../../src/ai/impara.ts';
import * as mosse from '../../src/ai/mosse.ts';
import { coseIn, forme, sinonimi } from '../../src/ai/nomi.ts';
import { controlla } from '../../src/ai/strumenti.ts';
import { cambiata } from '../../src/dati/backup.ts';
import { paginaValida } from '../../src/dati/convalida.ts';
import { comeParla, conNome, conPersonaggio, daAggiungere, nuovoPersonaggio, personaggioValido, presenze } from '../../src/dati/personaggi.ts';
import { sullaPagina } from '../../src/disegno/misure.ts';
import { blocchiExif, integrita } from '../../src/immagini/controllo.ts';
import { eHeic } from '../../src/immagini/heic.ts';
import { regola, type Raster } from '../../src/immagini/regola.ts';
import { DISEGNI } from '../../src/modelli/disegni.ts';
import { aggiungi } from '../../src/modelli/operazioni.ts';
import { paginaDaFoto } from '../../src/modelli/pagine.ts';
import { impostaLingua, t, type LinguaApp } from '../../src/nucleo/lingue.ts';
import { casuale } from '../../src/nucleo/rumore.ts';
import { Storia } from '../../src/nucleo/storia.ts';
import { creaDialogo, creaPagina, creaProgetto, creaSoggetto, regolazioniBase, temaDi } from '../../src/nucleo/valori.ts';
import { cercaVoci, leggiRicerca, leggiScheda, primaData } from '../../src/servizi/enciclopedia.ts';
import { ESEMPI } from '../../src/ui/assistente/idee.ts';

const c = (k: string): NonNullable<ReturnType<typeof COSE.get>> => COSE.get(k)!, zona = { x: 0.3, y: 0.3, w: 0.3, h: 0.3 };

describe('riconoscimento: quando non sa, lo dice', () => {
  const d = (k: string, punti: number): Trovato => ({ cosa: c(k), punti, riquadro: zona });
  it('un procione visto come «gatto» diventa «Animale»; un gatto vero resta gatto', () => {
    assert.equal(decidi(d('gatto', 0.67), [{ cosa: c('tasso'), punti: 0.28 }]).cosa.chiave, 'animale'); assert.equal(decidi(d('orso', 0.8), []).cosa.chiave, 'animale');
    assert.equal(decidi(d('gatto', 0.67), [{ cosa: c('gatto'), punti: 0.6 }]).cosa.chiave, 'gatto'); assert.equal(decidi(d('gatto', 0.67), [{ cosa: c('felino'), punti: 0.3 }, { cosa: c('gatto'), punti: 0.2 }]).cosa.chiave, 'gatto'); assert.equal(decidi(d('cane', 0.95), []).cosa.chiave, 'cane', 'molto sicuro: si tiene');
  });
  it('se il secondo modello guarda altro non toglie il nome; giraffe e cavalli li conosce poco', () => { assert.equal(decidi(d('cane', 0.6), [{ cosa: c('pallone'), punti: 0.99 }]).cosa.chiave, 'cane'); assert.equal(decidi(d('giraffa', 0.5), []).cosa.chiave, 'giraffa'); assert.equal(decidi(d('cavallo', 0.8), []).cosa.chiave, 'cavallo'); assert.equal(decidi(d('cavallo', 0.6), []).cosa.chiave, 'animale'); });
});

describe('nomi imparati', () => {
  const caso = casuale(5), prob = (cima: number, r = caso): Float32Array => { const p = Float32Array.from({ length: 1001 }, () => Math.exp(r() * 6 - 9)); for (let i = 0; i < 12; i++) p[(cima + i * 7) % 1001] = Math.exp(r() * 2 - 1); const s = p.reduce((a, b) => a + b, 0); return p.map((v) => v / s); };
  const base = prob(280), quasi = base.map((v) => v * (0.8 + caso() * 0.4)), altra = prob(600), noto = (nome: string, f: Int8Array, chiave = 'cane', categoria: Noto['categoria'] = 'animale'): Noto => ({ id: nome || 'x', nome, chiave, categoria, firma: f, quando: 1 });
  it('la firma sopravvive al salvataggio e distingue le cose', () => { const f = firmaDi(base); assert.equal(f.length, 1001); assert.deepEqual(daTesto(inTesto(f)), f); assert.ok(somiglia(f, firmaDi(quasi)) > 0.95); assert.ok(somiglia(f, firmaDi(altra)) < 0.5); assert.equal(somiglia(f, new Int8Array(3)), 0); });
  it('propone il nome solo a chi somiglia, e mai a una persona', () => {
    const l = [noto('Nebbia', firmaDi(base)), noto('La lampada', firmaDi(altra), 'lampada', 'oggetto')]; assert.equal(ritrova(firmaDi(quasi), 'animale', l)?.nome, 'Nebbia'); assert.equal(ritrova(firmaDi(prob(900)), 'animale', l), null); assert.equal(ritrova(firmaDi(quasi), 'persona', l), null); assert.equal(ritrova(firmaDi(quasi), 'oggetto', l), null, 'un cane non diventa una lampada');
    assert.equal(ritrova(firmaDi(quasi), 'animale', [noto('', firmaDi(quasi)), ...l]), null, 'corretto a mano: qui era un cane qualsiasi');
  });
  it('un nome comune, in qualunque lingua, non è una correzione', () => { for (const n of ['Gatto', 'cat', 'Katze', 'Soggetto 2', 'Qualcosa', 'Animale', ' ', 'x']) assert.equal(eSuo(n), false, n); for (const n of ['Briciola', 'Il gatto di Marta', 'Zia']) assert.equal(eSuo(n), true, n); });
});

describe('personaggi', () => {
  const battuta = (chi: string, testo: string, x = {}): { id: string; chi: string; testo: string; colore: string; ritratto: null; lato: 'sinistra' } => ({ id: testo, chi, testo, colore: '', ritratto: null, lato: 'sinistra' as const, ...x }), p = creaProgetto('storia', { titolo: 'Prova', pagine: [creaPagina({ elementi: [creaDialogo(temaDi('gesso'), { battute: [battuta('Marta', 'uno'), battuta('Leo', 'due', { colore: '#ffb98a' }), battuta('marta ', 'tre')] })] }), creaPagina()] });
  it('si ritrovano anche con maiuscole e spazi diversi', () => { const m = nuovoPersonaggio({ nome: 'Marta', colore: '#e0474f' }); assert.equal(conNome([m], ' MARTA'), m); assert.equal(conNome([m], ''), undefined); assert.deepEqual(presenze([p], 'Marta').map((x) => [x.battute, x.scene]), [[2, 1]]); assert.deepEqual(comeParla(m), { chi: 'Marta', colore: '#e0474f' }); });
  it('chi parla e non è in elenco si propone, il più loquace per primo', () => { assert.deepEqual(daAggiungere([p], []).map((x) => [x.nome, x.battute, x.colore]), [['Marta', 2, ''], ['Leo', 1, '#ffb98a']]); assert.deepEqual(daAggiungere([p], [nuovoPersonaggio({ nome: 'marta' })]).map((x) => x.nome), ['Leo']); });
  it('aggiornare un progetto cambia solo le sue battute, e niente se era già così', () => { const m = nuovoPersonaggio({ nome: 'Marta', colore: '#e0474f' }), q = conPersonaggio(p, 'Marta', m)!; const l = q.pagine[0]!.elementi[0]!; assert.ok(l.tipo === 'dialogo'); assert.deepEqual(l.battute.map((b) => [b.chi, b.colore]), [['Marta', '#e0474f'], ['Leo', '#ffb98a'], ['Marta', '#e0474f']]); assert.equal(conPersonaggio(q, 'Marta', m), null); assert.equal(conPersonaggio(p, 'Nessuno', m), null); });
  it('dall’archivio entra solo ciò che è valido', () => { assert.equal(personaggioValido({ id: 'a', nome: '  ' }), null); assert.equal(personaggioValido('boh'), null); const x = personaggioValido({ id: 'a', nome: 'Leo', colore: 'javascript:1', ritratto: '../x', descrizione: 7 })!; assert.deepEqual([x.colore, x.ritratto, x.descrizione], ['', null, '']); });
});

describe('dati di un gioco da Wikidata', () => {
  const vero = globalThis.fetch, dati = JSON.parse(readFileSync(new URL('../dati/wikidata.json', import.meta.url), 'utf8')) as { cerca: unknown; voce: unknown; nomi: unknown }; let chieste: URL[] = [];
  const finta = (r: (u: URL) => Response): void => { chieste = []; globalThis.fetch = ((u: URL) => { chieste.push(u); return Promise.resolve(r(u)); }) as typeof fetch; }; afterEach(() => { globalThis.fetch = vero; });
  it('cerca con il solo titolo e legge la scheda', async () => {
    finta((u) => Response.json(u.searchParams.get('action') === 'wbsearchentities' ? dati.cerca : u.searchParams.get('props')!.includes('claims') ? dati.voce : dati.nomi)); const l = await cercaVoci('  Life is Strange ', 'it'); assert.deepEqual([l[0]!.id, l[0]!.nome], ['Q18536861', 'Life Is Strange']); assert.equal(chieste.length, 1); assert.equal(chieste[0]!.origin, 'https://www.wikidata.org'); assert.equal(chieste[0]!.searchParams.get('search'), 'Life is Strange');
    const s = await leggiScheda(l[0]!.id, 'it'); assert.equal(s.uscita, '2015-01-30'); assert.ok(s.piattaforme.includes('PC'), s.piattaforme.join()); assert.equal(chieste.length, 3);
  });
  it('date con meno precisione, voci sbagliate e risposte strane', () => {
    const v = (time: string, precision: number, rank = 'normal'): object => ({ rank, mainsnak: { snaktype: 'value', datavalue: { value: { time, precision } } } }); assert.equal(primaData([v('+2018-00-00T00:00:00Z', 9), v('+2019-05-02T00:00:00Z', 11)]), '2018'); assert.equal(primaData([v('+2018-03-00T00:00:00Z', 10)]), '2018-03'); assert.equal(primaData([v('+2001-01-01T00:00:00Z', 11, 'deprecated'), v('+2019-05-02T00:00:00Z', 11)]), '2019-05-02'); assert.equal(primaData([v('+2020-01-01T00:00:00Z', 11), v('+2021-01-01T00:00:00Z', 11, 'preferred')]), '2021-01-01'); assert.equal(primaData('boh'), ''); assert.deepEqual(leggiRicerca({ search: [{ id: 'P31' }, { id: '<b>' }, null, { id: 'Q5' }] }).map((x) => x.id), ['Q5']);
  });
  it('gli errori si dicono in parole', async () => { finta(() => new Response('', { status: 429 })); await assert.rejects(cercaVoci('x', 'it'), /aspettare/); finta(() => Response.json({ error: { code: 'ratelimited' } })); await assert.rejects(cercaVoci('x', 'it'), /ratelimited/); finta(() => Response.json({ entities: { Q1: { claims: {} } } })); await assert.rejects(leggiScheda('Q1', 'it'), /non sembra un gioco/); globalThis.fetch = () => Promise.reject(new TypeError('rete')); await assert.rejects(cercaVoci('x', 'it'), /connessione/); });
});

describe('foto: HEIC e zoom', () => {
  it('una foto HEIC si riconosce dai byte, non dal nome', () => { const h = readFileSync(new URL('../dati/foto.heic', import.meta.url)), j = readFileSync(new URL('../../public/demo/gatto.jpg', import.meta.url)), marca = (m: string, altre = ''): Uint8Array => { const s = `ftyp${m}\0\0\0\0${altre}`, b = new Uint8Array(4 + s.length); b[3] = b.length; for (let i = 0; i < s.length; i++) b[4 + i] = s.charCodeAt(i); return b; }; assert.equal(eHeic(h), true); assert.equal(eHeic(j), false); assert.equal(eHeic(new Uint8Array(4)), false); assert.equal(eHeic(marca('avif', 'mif1miaf')), false); assert.equal(eHeic(marca('mif1', 'heic')), true); assert.equal(eHeic(marca('isom', 'mp42')), false); assert.ok(blocchiExif(h) > 0); assert.equal(integrita(j), 'intera'); });
  it('un pezzo di foto regolato da solo è uguale allo stesso pezzo della foto intera', () => {
    const W = 120, H = 80, r = casuale(3), dati = new Uint8ClampedArray(W * H * 4).map((_, i) => (i % 4 === 3 ? 255 : Math.floor(r() * 256))), v = regolazioniBase({ esposizione: 12, contrasto: 20, saturazione: -15, temperatura: 18, vignetta: 40, grana: 30 }), intera: Raster = { w: W, h: H, dati: dati.slice() }; regola(intera, v, { scala: 0.5, seme: 9 });
    const q = { x: 40, y: 24, w: 48, h: 32 }, pezzo: Raster = { w: q.w, h: q.h, dati: new Uint8ClampedArray(q.w * q.h * 4) }; for (let y = 0; y < q.h; y++) pezzo.dati.set(dati.subarray(((y + q.y) * W + q.x) * 4, ((y + q.y) * W + q.x + q.w) * 4), y * q.w * 4); regola(pezzo, v, { scala: 0.5, seme: 9, parte: { x: q.x, y: q.y, w: W, h: H } });
    let diverso = 0; for (let y = 0; y < q.h; y++) for (let x = 0; x < q.w * 4; x++) diverso = Math.max(diverso, Math.abs(pezzo.dati[y * q.w * 4 + x]! - intera.dati[((y + q.y) * W + q.x) * 4 + x]!)); assert.ok(diverso <= 1, `differenza massima ${diverso}`);
  });
});

describe('le frasi che l’app suggerisce', () => {
  // L'aiuto dell'assistente propone queste frasi in ogni lingua: devono fare la stessa cosa, non solo comparire
  afterEach(() => { impostaLingua('it', null); });
  it('fanno la stessa cosa in tutte e cinque le lingue', () => {
    const scena: Momento = { area: 'editor', aperto: true, foto: 0, soggetti: 1, gioco: false, scene: 6, scelti: 0, ha: ['titolo', 'testo', 'nome'], ultimi: [] }, foto: Momento = { area: '', aperto: false, foto: 5, soggetti: 0, gioco: false }, LIBERI = new Set(['testo', 'umore', 'battute']);
    const fa = (frase: string, m: Momento): string[] => controlla(capisciMeglio(frase, m).passi).map((p) => `${p.strumento} ${JSON.stringify(Object.entries(p.valori).filter(([k]) => !LIBERI.has(k)))}`);
    for (const l of ['en', 'fr', 'de', 'es']) { const d = JSON.parse(readFileSync(new URL(`../../src/lingue/${l}.json`, import.meta.url), 'utf8')) as Record<string, string>; for (const g of ESEMPI) for (const f of g.frasi) { const m = g.nome === 'Con le tue foto' ? foto : scena, it = (impostaLingua('it', null), fa(f, m)); assert.ok(it.length, f); impostaLingua(l as LinguaApp, d); assert.deepEqual(fa(d[f]!, m), it, `${l}: ${d[f]}`); } }
  });
  it('una parola vera non è mai un errore di battitura', () => {
    // Tutti i testi dell'app, in cinque lingue. Se fallisce dopo aver cambiato dei testi: node scripts/lingue/parole.mjs
    const testi = ['en', 'fr', 'de', 'es'].flatMap((l) => Object.entries(JSON.parse(readFileSync(new URL(`../../src/lingue/${l}.json`, import.meta.url), 'utf8')) as Record<string, string>).flat()), parole = new Set(testi.flatMap((x) => x.toLowerCase().match(/\p{L}{5,}/gu) ?? [])); assert.ok(parole.size > 9000); assert.deepEqual([...parole].filter((p) => corretta(p)).slice(0, 12), []);
    assert.equal(corretta('contrno'), 'contorno'); assert.equal(corretta('malinconca'), 'malinconica'); assert.equal(corretta('disolvenza'), 'dissolvenza'); for (const x of ['controlla', 'mentre', 'raccolta', 'vorrei', 'copia', 'durata']) assert.equal(corretta(x), null, x);
  });
  it('le frasi tra virgolette si leggono con le virgolette di ogni lingua', () => { const m: Momento = { area: 'editor', aperto: true, foto: 0, soggetti: 0, gioco: false }; for (const f of ['Marta dice «Ci sei?» e Leo risponde «Arrivo.»', 'Marta says “Ci sei?” and Leo answers “Arrivo.”', 'Marta says "Ci sei?" and Leo answers "Arrivo."', 'Marta sagt „Ci sei?“ und Leo antwortet „Arrivo.“', 'Marta sagt »Ci sei?« und Leo antwortet »Arrivo.«']) assert.deepEqual(capisciMeglio(f, m).passi[0]?.valori['battute'], [{ chi: 'Marta', testo: 'Ci sei?' }, { chi: 'Leo', testo: 'Arrivo.' }], f); });
});

describe('assistente: le cose per nome', () => {
  const m: Momento = { area: 'editor', aperto: true, foto: 0, soggetti: 1, gioco: false, nomi: ['Briciola'] }, fa = (f: string): string => capisciMeglio(f, m).passi.map((p) => `${p.strumento}${JSON.stringify(p.valori)}`).join(' ');
  afterEach(() => { impostaLingua('it', null); });
  // Il nome intero di un disegno, o di una cosa da scegliere, vale quello anche se dentro ci sono parole che da sole vorrebbero dire altro
  const AGGIUNGI: Record<LinguaApp, string> = { it: 'Aggiungi {}', en: 'Add {}', fr: 'Ajoute {}', de: 'Füge {} hinzu', es: 'Añade {}' }, SCEGLI: Record<LinguaApp, string> = { it: 'Seleziona {}', en: 'Select the {}', fr: 'Sélectionne {}', de: 'Wähle {} aus', es: 'Selecciona {}' };
  // Qui vince il comando con lo stesso nome (interfaccia, effetto, cornice, fumetto da scrivere), l'articolo «des» o l'altra cosa che si chiama così
  const ALTRO = new Set(['spirale', 'riavvolgi', 'fumetto', 'fr quadrato', 'de quadrato', 'fr dado', 'de freccia-giro']), OMONIMI = new Set(['it libreria-negozio', 'fr biblioteca', 'es nave', 'es joystick']);
  for (const l of ['it', 'en', 'fr', 'de', 'es'] as const) it(`ogni disegno e ogni cosa si trovano chiamandoli: ${l}`, () => {
    if (l !== 'it') impostaLingua(l, JSON.parse(readFileSync(new URL(`../../src/lingue/${l}.json`, import.meta.url), 'utf8')) as Record<string, string>);
    for (const d of DISEGNI) if (!ALTRO.has(d.chiave) && !ALTRO.has(`${l} ${d.chiave}`)) { const f = AGGIUNGI[l].replace('{}', t(d.nome).toLowerCase()); assert.equal(fa(f), `adesivi{"quali":["${d.chiave}"]}`, f); }
    for (const x of COSE.values()) if (!OMONIMI.has(`${l} ${x.chiave}`)) { const f = SCEGLI[l].replace('{}', x.nomi[l].toLowerCase()), r = capisciMeglio(f, m).passi; assert.deepEqual(r.map((p) => [p.strumento, p.valori['cosa']]), [['soggetto', x.chiave]], f); }
  });
  it('i plurali si riconoscono, le parole che somigliano no', () => {
    assert.deepEqual(['cani', 'lupi', 'orsi', 'navi', 'chiens', 'Hunde', 'mice', 'chevaux'].map((x) => coseIn(x.toLowerCase())[0]), ['cane', 'lupo', 'orso', 'nave', 'cane', 'cane', 'mouse', 'cavallo']); assert.deepEqual(['chi', 'porto', 'manto', 'panna', 'pianto', 'tutte le scene'].map((x) => coseIn(x)[0]), Array(6).fill(undefined)); assert.ok(forme('Macchina fotografica', 'it').includes('macchine fotografiche')); assert.ok(['cane', 'dog', 'dogs', 'hund'].every((x) => sinonimi('cani').includes(x)));
  });
  const FRASI: [string, string][] = [
    ['Aggiungi delle foglie', 'adesivi{"quali":["foglia"]}'], ['Metti un foglio di carta', ''], ['Aggiungi una macchina', ''], ['Trova le foto di aprile', 'cerca{"che":"foto","testo":"aprile"}'], ['Aggiungi l’inventario', 'interfaccia{"pezzi":["inventario"]}'], ['Exporta en alta calidad', 'esporta{}'], ['Fai un contorno al violino', 'soggetto{"cosa":"violino"} contorno{}'], ['Aggiungi un quaderno', 'adesivi{"quali":["quaderno"]}'], ['Metti in stile quaderno', 'modo{"modo":"diario"}'], ['Aggiungi una musica', 'suono{"quale":"ottobre"}'],
    ['Seleziona i cani', 'soggetto{"cosa":"cane","tutti":true}'], ['Seleziona il cane, la barca e il faro', 'soggetto{"cosa":"cane"} soggetto{"cosa":"barca"} soggetto{"cosa":"faro"}'], ['Fai un contorno al gatto e al cane', 'soggetto{"cosa":"gatto"} soggetto{"cosa":"cane"} contorno{}'], ['Fai un contorno bianco al gatto e rosso al cane', 'soggetto{"cosa":"gatto"} contorno{"colore":"#ffffff"} soggetto{"cosa":"cane"} contorno{"colore":"#e0474f"}'], ['Evidenzia il gatto in giallo', 'soggetto{"cosa":"gatto"} contorno{"colore":"#f4c95d"}'], ['Aggiungi un nome al gatto', 'soggetto{"cosa":"gatto","nome":true}'],
    ['Aggiungi un cerchio intorno al gatto', 'adesivi{"quali":["cerchio"],"vicino":"gatto"}'], ['Metti una corona sopra Briciola', 'adesivi{"quali":["corona"],"vicino":"Briciola"}'], ['Aggiungi un fumetto «Miao» a Briciola', 'dialogo{"battute":[{"chi":"","testo":"Miao"}],"aspetto":"fumetto","vicino":"Briciola"}'], ['Crea un fumetto', 'crea{"che":"fumetto"}'], ['Togli il fumetto', 'togli{"che":["dialoghi"]}'], ['Togli la foglia e la stella', 'togli{"che":["adesivi"],"disegni":["foglia","stella"]}'], ['Togli il contorno al gatto', 'togli{"che":["contorni"],"cosa":"gatto"}'], ['Togli i contorni', 'togli{"che":["contorni"]}'],
    // Aggettivi in fila, in italiano e in inglese, dove stanno prima del nome
    ['Fai un contorno bianco, spesso e tratteggiato al gatto', 'soggetto{"cosa":"gatto"} contorno{"colore":"#ffffff","stile":"tratteggio","spessore":"spesso"}'], ['Add a white, thick, dashed outline to the cat', 'soggetto{"cosa":"gatto"} contorno{"colore":"#ffffff","stile":"tratteggio","spessore":"spesso"}'], ['Aggiungi il testo «Ciao» grande, rosso e in alto', 'testo{"testo":"Ciao","colore":"#e0474f","dove":"alto"}'], ['Aggiungi un titolo rosso', 'titolo{"aspetto":"minimo"} ritocca{"che":"titolo","colore":"#e0474f"}'], ['Metti la luna in alto a destra e una candela in basso', 'adesivi{"quali":["luna","candela"]}'],
    // Con una scena davanti si cerca nella foto; le foto si cercano nell'archivio; ciò che non si conosce si dice
    ['Trova il gatto e il cane', 'soggetto{"cosa":"gatto"} soggetto{"cosa":"cane"}'], ['Trova le foto dei cani e dei gatti', 'cerca{"che":"foto","testo":"cani gatti"}'], ['Metti il gatto in primo piano', 'soggetto{"cosa":"gatto"}'], ['Metti il gatto e il cane in evidenza', 'soggetto{"cosa":"gatto"} soggetto{"cosa":"cane"} contorno{}'], ['Seleziona le case', 'soggetto{"chi":"case"}'], ['Seleziona il soggetto principale', 'soggetto{}'], ['Aggiungi un gabbiano', 'adesivi{"quali":["gabbiani"]}'], ['Aggiungi una scena', ''], ['Aggiungi un testo', 'scrivi{"che":"didascalia"}'], ['Rendila calda e luminosa', 'regola{"temperatura":24,"esposizione":14}'], ['Metti una stella sul cane', 'adesivi{"quali":["stella"],"vicino":"cane"}'],
    // «Alla storia» è quella aperta: non se ne crea un'altra
    ['Aggiungi una musica alla storia', 'suono{"quale":"ottobre"}'], ['Aggiungi un titolo alla storia', 'titolo{"aspetto":"minimo"}'], ['Metti una dissolvenza in tutta la storia', 'passaggi{"tipo":"dissolvenza"}'], ['Fanne una storia con una musica triste', 'crea{"che":"storia"} suono{"quale":"ottobre"}'],
  ];
  for (const [f, atteso] of FRASI) it(`${f} → ${atteso || 'niente'}`, () => { assert.equal(fa(f), atteso); });
  it('un adesivo va accanto a ciò che si nomina, il fumetto lo indica, e si toglie solo ciò che si dice', () => {
    const tema = temaDi('gesso'), mano: mosse.Mano = { tema, lingua: 'it', scatto: '', titolo: '', luogo: '' }, p0 = paginaDaFoto({ id: 'foto-provaabcdef', w: 1600, h: 1067 }), s = creaSoggetto(tema, p0.elementi[0]!.id, { riquadro: { x: 0.55, y: 0.45, w: 0.18, h: 0.3 }, maschera: 'masc-prova1234', nome: 'Gatto' }), p = aggiungi(p0, [s]), r = sullaPagina(s, p), nuovi = (q: typeof p): typeof p.elementi => q.elementi.filter((e) => !p.elementi.some((x) => x.id === e.id));
    const [cerchio] = nuovi(mosse.adesivi(p, ['cerchio'], mano, r)), c = sullaPagina(cerchio!, p); assert.ok(c.x < r.x && c.y < r.y && c.x + c.w > r.x + r.w && c.y + c.h > r.y + r.h, 'il cerchio lo circonda');
    const [freccia] = nuovi(mosse.adesivi(p, ['freccia'], mano, r)), a = sullaPagina(freccia!, p); assert.equal(freccia!.rot, 0, 'a sinistra c’è più posto: la freccia guarda a destra'); assert.ok(a.x + a.w <= r.x + 1 && a.x + a.w > r.x - 60);
    const [stella] = nuovi(mosse.adesivi(p, ['stella'], mano, r)), z = sullaPagina(stella!, p); assert.ok(Math.hypot(z.x + z.w / 2 - r.x - r.w / 2, z.y + z.h / 2 - r.y - r.h / 2) < r.w + r.h);
    const q = mosse.fumetti(p, [{ testo: 'Miao' }, { testo: 'Una battuta parecchio più lunga, che va a capo due o tre volte.' }], r), [f1, f2] = nuovi(q) as unknown as { x: number; y: number; w: number; h: number; coda: { x: number; y: number }; tipo: string }[]; assert.ok(paginaValida(structuredClone(q))); assert.equal(f1!.tipo, 'fumetto'); assert.ok(f2!.h > f1!.h && f2!.w <= 470); for (const f of [f1!, f2!]) { const punta = { x: f.x + f.coda.x, y: f.y + f.coda.y }; assert.ok(punta.x >= r.x && punta.x <= r.x + r.w && punta.y >= r.y && punta.y <= r.y + r.h, 'la coda arriva a chi parla'); assert.ok(f.x - f.w / 2 >= 0 && f.x + f.w / 2 <= p.w && f.y - f.h / 2 >= 0 && f.y + f.h / 2 <= p.h, 'dentro la pagina'); }
    const due = mosse.adesivi(p, ['stella', 'foglia'], mano); assert.deepEqual(nuovi(mosse.pulisci(due, ['adesivi'], { disegni: ['foglia'] })).map((e) => (e as { disegno?: string }).disegno), ['stella']); assert.equal(mosse.pulisci(p, ['contorni'], { nomi: ['cane'] }), p); assert.equal((mosse.pulisci(p, ['contorni'], { nomi: ['gatto'] }).elementi.at(-1) as unknown as { contorno: { visibile: boolean } }).contorno.visibile, false);
  });
});

describe('archivio', () => {
  it('«Annulla» riprende dai passi conservati, senza cambiare ciò che si vede', () => { const passo = (n: number): { stato: number; nome: string; quando: number; gruppo: null } => ({ stato: n, nome: `passo ${n}`, quando: n, gruppo: null }), s = new Storia<number>(3); s.riprendi([1, 2, 3].map(passo), 2); assert.equal(s.stato, 3); assert.equal(s.puoAnnullare, true); assert.equal(s.annulla(), 2); assert.equal(s.annulla(), 1); assert.equal(s.puoAnnullare, false); const v = new Storia<number>(9); v.riprendi([passo(7)], 5); assert.equal(v.stato, 9); });
  it('una scheda del catalogo mai toccata non copre quella di un backup', () => { assert.equal(cambiata({ predefinito: 'lis', creato: 500, modificato: 500 }), 0); assert.equal(cambiata({ predefinito: 'lis', creato: 500, modificato: 501 }), 501); assert.equal(cambiata({ predefinito: null, creato: 500, modificato: 500 }), 500); assert.equal(cambiata({ quando: 4 }), 4); assert.equal(cambiata(undefined), 0); });
});
