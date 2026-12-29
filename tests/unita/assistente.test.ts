// L'assistente senza browser: che cosa capisce, che cosa lascia passare e che cosa costruisce.
import './finto.ts';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { scambia } from '../../src/ai/archivio.ts';
import type { FotoAi } from '../../src/ai/bozza.ts';
import { capisci, capisciMeglio, corretta, distanza, type Momento, type Passo } from '../../src/ai/capisci.ts';
import { componi, inOrdine, periodo, type Genere } from '../../src/ai/componi.ts';
import { battute, descrizioni, didascalie, type Fatti, titoli } from '../../src/ai/frasi.ts';
import { indirizzoServer, leggiJson } from '../../src/ai/motori.ts';
import * as mosse from '../../src/ai/mosse.ts';
import { controlla, dice, schemaPassi, STRUMENTI } from '../../src/ai/strumenti.ts';
import { paginaValida } from '../../src/dati/convalida.ts';
import { senzaFili } from '../../src/maschere/distanza.ts';
import { vuota as creaMaschera } from '../../src/maschere/maschera.ts';
import { paginaDaFoto } from '../../src/modelli/pagine.ts';
import { sullaPagina } from '../../src/disegno/misure.ts';
import { creaEtichetta, creaSoggetto, temaDi } from '../../src/nucleo/valori.ts';

const SCENA: Momento = { area: 'editor', aperto: true, foto: 0, soggetti: 1, gioco: false }, FUORI: Momento = { area: '', aperto: false, foto: 3, soggetti: 0, gioco: false }, tema = temaDi('gesso');
const passi = (frase: string, m: Momento = SCENA): string => capisci(frase, m).map((p) => `${p.strumento}${Object.keys(p.valori).length ? JSON.stringify(p.valori) : ''}`).join(' ');

describe('assistente: dalle parole ai passi', () => {
  const FRASI: [string, string, Momento?][] = [
    ['Seleziona il gatto e crea un contorno bianco.', 'soggetto{"cosa":"gatto"} contorno{"colore":"#ffffff"}'],
    ['Crea un contorno bianco attorno alla persona.', 'soggetto{"cosa":"persona"} contorno{"colore":"#ffffff"}'],
    ['Aggiungi un HUD minimale.', 'interfaccia{"pezzi":["obiettivo"]}'],
    ['Trasforma queste tre fotografie in una storia.', 'crea{"che":"storia"}', FUORI],
    ['Prepara un album del mio ultimo viaggio.', 'crea{"che":"album","viaggio":true}', { ...FUORI, foto: 0 }],
    ['Organizza i miei progetti.', 'organizza{"che":"progetti"}', FUORI],
    ['Trova tutti i ricordi collegati a questo gioco.', 'cerca{"che":"ricordi","qui":true}', { ...FUORI, foto: 0, area: 'collezione', gioco: true }],
    ['Prepara tre stili differenti per questa fotografia.', 'varianti{"quante":3}'],
    ['Rendi questa composizione più simile a una pagina di diario.', 'modo{"modo":"diario"}'],
    ['Realizza una versione cinematografica con grana, luce calda e titolo discreto.', 'atmosfera{"quale":"dorata"} regola{"grana":26} titolo{"aspetto":"minimo"} effetto{"quali":["bande"]}'],
    ['Togli gli adesivi e le scritte', 'togli{"che":["adesivi","testi"]}'], ['formato quadrato', 'formato{"rapporto":1}'], ['taglia in 9:16', 'formato{"rapporto":0.5625}'], ['sfoca lo sfondo', 'regola{"sfocatura":45}'],
    ['Marta dice «Ci sei?»', 'dialogo{"battute":[{"chi":"Marta","testo":"Ci sei?"}]}'], ['scrivi «ti voglio bene» in rosso in basso', 'testo{"testo":"ti voglio bene","colore":"#e0474f","dove":"basso"}'], ['aggiungi una scelta «Resto?» «Sì» «No»', 'scelta{"domanda":"Resto?","opzioni":["Sì","No"]}'],
    ['Fai uno zoom lento', 'camera{"come":"avvicina"}'], ['Aggiungi una panoramica verso destra', 'camera{"come":"destra"}'], ['Allontana la camera, appena', 'camera{"come":"allontana"}'], ['togli lo zoom', 'camera{"come":"ferma"}'], ['Fai comparire una cosa alla volta', 'comparse'], ['Zoom out on all scenes', 'ovunque camera{"come":"allontana"}'], ['Fais apparaître une chose à la fois', 'comparse'], ['Langsame Kamerafahrt nach links', 'camera{"come":"sinistra"}'], ['Selecciona el pan', 'soggetto{"cosa":"pane"}'],
    
    // Gli effetti e i disegni nuovi
    ['dipingi la foto', 'atmosfera{"quale":"dipinto"}'], ['Trasforma la foto con la grafica del gioco', 'modo{"modo":"gioco"} scena atmosfera{"quale":"dipinto"} interfaccia{"pezzi":["obiettivo"]}'], ['Paint the photo', 'atmosfera{"quale":"dipinto"}'], ['Male das Foto wie im Spiel', 'atmosfera{"quale":"dipinto"}'],
    ['Metti le linee dentro al gatto', 'soggetto{"cosa":"gatto"} contorno{"dentro":"linee"}'], ['contorno a zig zag', 'contorno{"dentro":"zigzag"}'], ['Contorno a ciuffi al cane', 'soggetto{"cosa":"cane"} contorno{"stile":"pelo"}'], ['Add hatching to the cat', 'soggetto{"cosa":"gatto"} contorno{"dentro":"linee"}'], ['Hachures sur le chat', 'soggetto{"cosa":"gatto"} contorno{"dentro":"linee"}'], ['contorno con i dettagli', 'contorno{"dettagli":true}'],
    ['Aggiungi un’istantanea del gatto', 'istantanea{"cosa":"gatto"}'], ['cornice da istantanea', 'cornice{"tipo":"polaroid"}'], ['istantanea consumata', 'cornice{"tipo":"polaroid","consumata":true}'], ['Put a polaroid of the dog in the corner', 'istantanea{"cosa":"cane"}'],
    ['aggiungi la pioggia e i lampi', 'effetto{"quali":["pioggia","lampi"]}'], ['Make it snow', 'effetto{"quali":["neve"]}'], ['aggiungi un fiocco di neve', 'adesivi{"quali":["fiocco"]}'], ['un bordo scuro intorno', 'effetto{"quali":["bordo"]}'], ['aggiungi la data arancione', 'interfaccia{"pezzi":["datario"]}'], ['Togli la pioggia', 'togli{"che":["effetti"],"effetti":["pioggia"]}'],
    // Un effetto si toglie per nome, e gli altri restano
    ['togli gli effetti', 'togli{"che":["effetti"]}'], ['togli la pioggia e la neve', 'togli{"che":["effetti"],"effetti":["pioggia","neve"]}'], ['togli la vignettatura', 'togli{"che":["effetti"],"effetti":["vignetta"]}'], ['togli la grana', 'togli{"che":["effetti"],"effetti":["grana"]}'], ['togli il velo e le bande nere', 'togli{"che":["effetti"],"effetti":["velo","bande"]}'], ['togli la luce di pellicola', 'togli{"che":["effetti"],"effetti":["striscia"]}'], ['Remove the rain', 'togli{"che":["effetti"],"effetti":["pioggia"]}'], ['Entferne den Regen', 'togli{"che":["effetti"],"effetti":["pioggia"]}'],
    ['togli la foglia', 'togli{"che":["adesivi"],"disegni":["foglia"]}'], ['togli la vignetta', 'togli{"che":["dialoghi"]}'], ['togli la foto dipinta', 'togli{"che":["colore"]}'], ['togli l’atmosfera', 'togli{"che":["colore"]}'], ['aggiungi la vignettatura', 'regola{"vignetta":32}'], ['togli la pioggia e aggiungi la neve', 'togli{"che":["effetti"],"effetti":["pioggia"]} effetto{"quali":["neve"]}'],
    // Cerchiare una cosa: più giri di penna intorno
    ['cerchia il gatto', 'soggetto{"cosa":"gatto"} contorno{"stile":"cerchi"}'], ['Circle the cat', 'soggetto{"cosa":"gatto"} contorno{"stile":"cerchi"}'], ['Entoure le chat', 'soggetto{"cosa":"gatto"} contorno{"stile":"cerchi"}'], ['Kreise die Katze ein', 'soggetto{"cosa":"gatto"} contorno{"stile":"cerchi"}'], ['Rodea el gato', 'soggetto{"cosa":"gatto"} contorno{"stile":"cerchi"}'], ['disegna dei cerchi intorno al cane', 'adesivi{"quali":["cerchi"],"vicino":"cane"}'],
    ['La luce cambia dal tramonto alla notte', 'luce{"da":"dorata","verso":"notte"}'], ['The light changes to night', 'luce{"verso":"notte"}'], ['Camera a mano', 'camera{"come":"mano"}'], ['Fai in modo che si disegni da sola', 'comparse'],
    ['esporta in pdf', 'esporta{"formato":"pdf"}'], ['riepilogo del 2026', 'riepilogo{"anno":2026}', FUORI], ['trova i doppioni', 'doppioni', FUORI], ['aiuto', 'aiuto'],
    ['Select the dog and add a thick dashed red outline', 'soggetto{"cosa":"cane"} contorno{"colore":"#e0474f","stile":"tratteggio","spessore":"spesso"}'], ['Make it black and white with some grain', 'atmosfera{"quale":"grigio"} regola{"grana":26}'], ['Make a comic with these pictures', 'crea{"che":"fumetto"}', FUORI],
    ['Sélectionne le chat et ajoute un contour blanc', 'soggetto{"cosa":"gatto"} contorno{"colore":"#ffffff"}'], ['Range mes projets', 'organizza{"che":"progetti"}', FUORI],
    ['Wähle die Katze aus und zeichne einen weißen Umriss', 'soggetto{"cosa":"gatto"} contorno{"colore":"#ffffff"}'], ['Erstelle eine Geschichte mit diesen Fotos', 'crea{"che":"storia"}', FUORI],
    ['Selecciona el gato y crea un contorno blanco', 'soggetto{"cosa":"gatto"} contorno{"colore":"#ffffff"}'], ['Busca los recuerdos relacionados con este juego', 'cerca{"che":"ricordi","qui":true}', { ...FUORI, foto: 0, area: 'collezione', gioco: true }],
  ];
  for (const [f, atteso, m] of FRASI) it(f, () => { assert.equal(passi(f, m), atteso); });
  it('una schermata di gioco, senza coprire i soggetti: anche i testi si spostano', () => { assert.deepEqual(capisci('Trasforma questa immagine in una schermata esplorativa, senza coprire i soggetti.', SCENA).map((p) => p.strumento), ['modo', 'scena', 'atmosfera', 'interfaccia', 'disponi']); });
  it('ciò che non capisce non diventa un passo', () => { for (const f of ['asdf qwerty', '', '???', 'il sole è una stella e domani piove']) assert.equal(capisci(f, { ...SCENA, area: '', aperto: false }).filter((p) => p.strumento !== 'cerca').length, 0, f); });
});

describe('assistente: su ciò che è scelto nella scena', () => {
  const CON: Momento = { ...SCENA, scelti: 1, scelto: 'testo' } as Momento, SOGG: Momento = { ...SCENA, scelti: 1, scelto: 'soggetto' } as Momento;
  const FRASI: [string, string, Momento?][] = [
    ['più grande', 'ritocca{"che":"scelto","misura":30}'], ['molto più piccolo', 'ritocca{"che":"scelto","misura":-50}'], ['rosso', 'ritocca{"che":"scelto","colore":"#e0474f"}'], ['spostalo in alto', 'ritocca{"che":"scelto","dove":"alto"}'], ['toglilo', 'togli{"che":["scelto"]}'],
    ['bigger', 'ritocca{"che":"scelto","misura":30}'], ['plus petit', 'ritocca{"che":"scelto","misura":-25}'], ['nach oben', 'ritocca{"che":"scelto","dove":"alto"}'], ['rojo', 'ritocca{"che":"scelto","colore":"#e0474f"}'], ['cambialo in «Ciao»', 'ritocca{"che":"scelto","testo":"Ciao"}'],
    ['rosso e più spesso', 'contorno{"colore":"#e0474f","spessore":"spesso"}', SOGG],
  ];
  for (const [f, atteso, m] of FRASI) it(f, () => { assert.equal(passi(f, m ?? CON), atteso); });
  it('se si nomina altro, vale la frase intera e non la cosa scelta', () => { for (const f of ['aggiungi la pioggia', 'contorno bianco al gatto', 'togli gli adesivi', 'formato quadrato', 'esporta in pdf']) { assert.equal(passi(f, CON), passi(f), f); assert.ok(!passi(f, CON).includes('scelto'), f); } });
  it('senza niente di scelto le stesse due parole non toccano la scena a caso', () => { assert.ok(!passi('più grande').includes('scelto')); assert.ok(!passi('toglilo').includes('scelto')); });
});

describe('assistente: solo strumenti previsti', () => {
  it('scarta strumenti inventati, valori fuori elenco e passi senza il necessario', () => {
    assert.deepEqual(controlla([{ strumento: 'cancellaTutto', valori: {} }, { strumento: 'atmosfera', valori: { quale: 'inventata' } }, { strumento: 'atmosfera', valori: { quale: 'dorata', forza: 900, codice: 'alert(1)' } }, { strumento: 'contorno', valori: { colore: 'red; background:url(x)', stile: 'gesso' } }, null, 'testo', { strumento: 'testo', valori: { testo: '   ' } }]), [{ strumento: 'atmosfera', valori: { quale: 'dorata', forza: 100 } }, { strumento: 'contorno', valori: { stile: 'gesso' } }]);
    assert.deepEqual(controlla('niente'), []); assert.deepEqual(controlla({ passi: [] }), []); assert.equal(controlla(Array.from({ length: 80 }, () => ({ strumento: 'aiuto', valori: {} }))).length, 14);
  });
  it('testi lunghi e caratteri di controllo si tagliano', () => { const [p] = controlla([{ strumento: 'titolo', valori: { testo: `A\u0000\u0007${'b'.repeat(300)}` } }]); assert.equal(String(p!.valori['testo']).length, 80); assert.match(String(p!.valori['testo']), /^Ab+$/); });
  it('nessuno strumento cancella, pubblica o condivide', () => { for (const s of STRUMENTI) assert.doesNotMatch(s.id, /elimin|cancell|pubblic|condivid|carica|invia/); });
  it('ogni passo ha una descrizione leggibile e uno schema per i modelli', () => {
    for (const f of ['Seleziona il gatto e crea un contorno bianco', 'più contrasto', 'cornice polaroid', 'aggiungi una stella', 'togli tutto', 'crea un album']) for (const p of capisci(f, { ...SCENA, foto: 2 })) assert.match(dice(p), /^\p{Lu}.{3,}/u, f);
    const s = JSON.stringify(schemaPassi(STRUMENTI.map((x) => x.id))); for (const x of STRUMENTI) assert.ok(s.includes(`"${x.id}"`)); assert.ok(!s.includes('undefined'));
  });
});

describe('assistente: progetti dalle foto', () => {
  const foto: FotoAi[] = [3, 1, 2].map((g) => ({ id: `foto-prova${g}abcd`, w: 1600, h: g === 2 ? 2400 : 1067, scatto: `2026-08-0${g}T1${g}:20` }));
  it('le mette in ordine di scatto solo se tutte lo dicono', () => { assert.deepEqual(inOrdine(foto).foto.map((x) => x.scatto![9]), ['1', '2', '3']); assert.equal(inOrdine(foto).perData, true); const m = [...foto, { id: 'foto-senzadata0', w: 10, h: 10 }]; assert.equal(inOrdine(m).perData, false); assert.deepEqual(inOrdine(m).foto, m); assert.equal(periodo(foto), 'dal 1 agosto al 3 agosto 2026'); });
  for (const che of ['storia', 'fumetto', 'storyboard', 'album', 'scrapbook', 'cartolina', 'muro'] as Genere[]) it(`${che}: pagine valide, con tutte le foto che ci stanno e nessuna data inventata`, () => {
    const c = componi(che, foto, tema, { titolo: 'Prova', testi: ['uno', '', 'tre'], inventati: false, luogo: '', nomi: [] }), ids = new Set(c.pagine.flatMap((p) => p.elementi.flatMap((e) => (e.tipo === 'foto' && e.risorsa ? [e.risorsa] : []))));
    assert.ok(c.pagine.length > 0); for (const p of c.pagine) assert.ok(paginaValida(structuredClone(p))); if (che !== 'cartolina') assert.equal(ids.size, 3);
    const senza = componi(che, foto.map(({ scatto: _, ...x }) => x), tema, { titolo: 'Prova', testi: [], inventati: false, luogo: '', nomi: [] }); assert.ok(!senza.dati.data, 'una foto senza data non ne riceve una');
  });
});

describe('assistente: testi senza modelli', () => {
  const f: Fatti = { cose: [{ nome: 'Gatto', categoria: 'animale' }], luogo: 'Avezzano', giorno: '2026-10-07', ora: 18, foto: 1, tag: [] }, vuoti: Fatti = { cose: [], luogo: '', giorno: '', ora: null, foto: 1, tag: [] };
  it('ogni proposta dice da dove viene, e senza dati non inventa luoghi né date', () => { for (const g of [titoli, didascalie]) { for (const p of g(f, 3)) assert.ok(['dati', 'visto', 'idea'].includes(p.origine)); for (const p of g(vuoti, 3)) assert.equal(p.origine, 'idea', p.testo); } assert.ok(titoli(f, 1).some((p) => /Avezzano/.test(p.testo))); assert.match(descrizioni(f)[0]!.testo, /gatto/i); for (const p of battute(vuoti, 1)) assert.equal(p.origine, 'idea'); });
});

describe('assistente: le mosse sulla pagina', () => {
  const mano: mosse.Mano = { tema, lingua: 'it', scatto: '2026-10-07T18:42', titolo: '', luogo: '' };
  const pagina = (): ReturnType<typeof paginaDaFoto> => { const p = paginaDaFoto({ id: 'foto-provaabcdef', w: 1600, h: 1067 }), s = creaSoggetto(tema, p.elementi[0]!.id, { riquadro: { x: 600, y: 300, w: 300, h: 400 }, maschera: 'masc-prova1234', nome: 'Gatto' }); return { ...p, elementi: [...p.elementi, { ...s, x: 750, y: 500 }, creaEtichetta(tema, { testo: 'Gatto', soggetto: s.id })] }; };
  it('non toccano la pagina di partenza', () => { const p = pagina(), prima = JSON.stringify(p); mosse.atmosfera(p, 'dorata'); mosse.regola(p, { grana: 20 }); mosse.titolo(p, 'Ciao', 'cinema', 'alto', mano); mosse.pulisci(p, ['tutto']); mosse.interfaccia(p, ['orario'], mano); assert.equal(JSON.stringify(p), prima); });
  it('restano nei limiti e fanno pagine valide', () => { let p = pagina(); for (let i = 0; i < 6; i++) p = mosse.regola(p, { grana: 60, contrasto: 60 }); p = mosse.dialogo(mosse.scelta(mosse.effetto(p, ['polvere', 'bande']), 'Resto?', ['Sì', 'No'], mano), [{ chi: 'Marta', testo: 'Ci sei?' }], 'cinema', mano); assert.ok(paginaValida(structuredClone(p))); const f = p.elementi.find((e) => e.tipo === 'foto')!; assert.ok(f.tipo === 'foto' && Math.abs(f.regolazioni.contrasto) <= 100 && f.regolazioni.grana <= 100); });
  it('l’ora arriva dallo scatto', () => { const h = mosse.interfaccia(pagina(), ['orario'], mano).elementi.at(-1)!; assert.match(JSON.stringify(h), /18:42/); });
  it('togliere tutto lascia la foto', () => { assert.deepEqual(mosse.pulisci(pagina(), ['tutto']).elementi.map((e) => e.tipo), ['foto']); });
});

describe('assistente: motori', () => {
  it('il server è solo https su workers.dev', () => { assert.equal(indirizzoServer(' https://mio.nome.workers.dev/ '), 'https://mio.nome.workers.dev'); for (const u of ['http://mio.workers.dev', 'https://workers.dev.altro.it', 'https://a:b@mio.workers.dev', 'https://example.com', 'javascript:alert(1)', '']) assert.equal(indirizzoServer(u), null, u); });
  it('legge il JSON anche in mezzo al resto', () => { assert.deepEqual(leggiJson('Ecco:\n```json\n{"a":[1,{"b":"}"}]}\n```\nfatto'), { a: [1, { b: '}' }] }); assert.equal(leggiJson('niente'), null); });
});

describe('archivio: unire le foto doppie', () => { it('cambia gli id ovunque compaiano, e solo quelli', () => { const v = { foto: ['a1', 'b2'], dentro: { copertina: 'a1', testo: 'a1 resta così' } }; assert.deepEqual(scambia(v, new Map([['a1', 'c3']])), { foto: ['c3', 'b2'], dentro: { copertina: 'c3', testo: 'a1 resta così' } }); }); });

describe('contorni automatici: senza fili', () => {
  const w = 400, h = 300, disco = (x: number, y: number): boolean => Math.hypot(x - 200, y - 150) < 90, fai = (f: (x: number, y: number) => boolean): ReturnType<typeof creaMaschera> => { const m = creaMaschera(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (f(x, y)) m.dati[y * w + x] = 255; return m; }, area = (m: { dati: Uint8Array }): number => m.dati.reduce((a, v) => a + (v > 127 ? 1 : 0), 0);
  it('toglie un baffo sottile e chiude una fessura', () => { const m = senzaFili(fai((x, y) => (disco(x, y) && !(x === 200 && y < 100)) || (x >= 280 && x < 315 && y >= 149 && y < 152)), 8); assert.equal(m.dati[150 * w + 306], 0); assert.ok(m.dati[80 * w + 200]! > 127); });
  it('lascia una zampa larga e i bordi netti dove sono', () => { const p = fai((x, y) => disco(x, y) || (x > 200 && x < 240 && y > 150 && y < 290)), m = senzaFili(p, 8); assert.ok(m.dati[280 * w + 220]! > 127); assert.ok(Math.abs(area(m) - area(p)) < area(p) * 0.004, `${area(p)} → ${area(m)}`); });
});

describe('assistente: ritocchi, storie, errori di battitura', () => {
  const STORIA: Momento = { ...SCENA, scene: 6, scelti: 0, ha: ['titolo', 'testo', 'nome'], ultimi: [], nomi: ['Briciola'] }, detto = (l: readonly Passo[]): string => controlla([...l]).map((p) => `${p.strumento}${Object.keys(p.valori).length ? JSON.stringify(p.valori) : ''}`).join(' ');
  const FRASI: [string, string, Momento?][] = [
    ['Sposta il titolo in basso e ingrandiscilo', 'ritocca{"che":"titolo","dove":"basso"} ritocca{"che":"titolo","misura":30}'], ['Ingrandisci il titolo del 20%', 'ritocca{"che":"titolo","misura":20}'], ['Metti il titolo in alto', 'ritocca{"che":"titolo","dove":"alto"}'], ['Metti il titolo in alto', 'titolo{"aspetto":"minimo","dove":"alto"}', { ...STORIA, ha: [] }], ['Sposta a destra il nome del gatto', 'ritocca{"che":"nome","cosa":"gatto","dove":"destra"}'],
    ['Make the text bigger', 'ritocca{"che":"testo","misura":30}'], ['Déplace le titre en bas', 'ritocca{"che":"titolo","dove":"basso"}'], ['Verschiebe den Titel nach unten', 'ritocca{"che":"titolo","dove":"basso"}'], ['Mueve el título abajo', 'ritocca{"che":"titolo","dove":"basso"}'], ['Sposta il titolo al centro e sfoca lo sfondo', 'regola{"sfocatura":45} ritocca{"che":"titolo","dove":"centro"}'],
    ['Metti una dissolvenza tra le scene', 'passaggi{"tipo":"dissolvenza"}'], ['Togli le transizioni', 'passaggi{"tipo":"taglio"}'], ['Fai durare questa scena 2,5 secondi', 'durata{"secondi":2.5,"qui":true}'], ['Every scene lasts 3 seconds', 'durata{"secondi":3}'], ['Jede Szene dauert 4 Sekunden', 'durata{"secondi":4}'], ['Dividi la storia in capitoli, uno ogni 3 scene', 'capitoli{"ogni":3}'], ['Teile die Geschichte in Kapitel', 'capitoli'], ['Metti le scene in ordine di data', 'riordina{"per":"data"}'], ['Inverti l’ordine delle scene', 'riordina{"per":"inverso"}'],
    ['Aggiungi una musica malinconica', 'suono{"quale":"ottobre"}'], ['Metti il rumore della pioggia', 'suono{"quale":"pioggia"}'], ['Ajoute une musique triste', 'suono{"quale":"ottobre"}'], ['Togli la musica', 'suono{"togli":true}'], ['Abbassa la musica', 'suono{"volume":30}'], ['Aggiungi una nota musicale', 'adesivi{"quali":["nota"]}'], ['Riduci il rumore della foto', ''],
    ['Chiama il progetto «Casa al mare»', 'progetto{"titolo":"Casa al mare"}'], ['La data del progetto è 7 ottobre 2026', 'progetto{"data":"2026-10-07"}'], ['Metti i tasti in inglese', 'progetto{"lingua":"en"}'], ['Quanto dura la storia?', 'informazioni'], ['Aggiungi il personaggio «Marta» rosso', 'personaggio{"nome":"Marta","colore":"#e0474f"}'], ['Cerca online «Celeste»', 'online{"nome":"Celeste"}', { ...FUORI, foto: 0 }],
    ['Marta dice «Ci sei?» e Leo risponde «Arrivo.»', 'dialogo{"battute":[{"chi":"Marta","testo":"Ci sei?"},{"chi":"Leo","testo":"Arrivo."}]}'], ['Aggiungi un dialogo: «Ci sei?»', 'dialogo{"battute":[{"chi":"","testo":"Ci sei?"}]}'], ['Seleziona Briciola e fai un contorno rosso', 'soggetto{"chi":"Briciola"} contorno{"colore":"#e0474f"}'],
    ['Trasforma queste foto in una storia con una musica malinconica', 'crea{"che":"storia"} suono{"quale":"ottobre"}', FUORI], ['Racconta una giornata al mare con la musica delle onde', 'crea{"che":"storia","titolo":"Una giornata al mare"} suono{"quale":"mare"}', FUORI], ['Metti una musica', 'suono{"quale":"ottobre"}', { ...FUORI, foto: 0 }], ['Trova i giochi con la musica bella', 'cerca{"che":"giochi","testo":"musica bella"}', { ...FUORI, foto: 0 }], ['È troppo scura', 'regola{"esposizione":16}'],
  ];
  for (const [f, attesi, m] of FRASI) it(`«${f}»${m ? `, ${m.aperto ? 'senza titolo' : 'fuori dall’editor'}` : ''}`, () => assert.equal(detto(capisciMeglio(f, m ?? STORIA).passi), attesi));

  it('«ancora» e «troppo» ripartono da ciò che si è appena fatto', () => { const m: Momento = { ...STORIA, ultimi: [{ strumento: 'regola', valori: { contrasto: 18 } }] }; assert.equal(detto(capisci('Ancora un po’', m)), 'regola{"contrasto":9}'); assert.equal(detto(capisci('Too much', m)), 'regola{"contrasto":-9}'); assert.equal(detto(capisci('Meno grana', m)), 'regola{"grana":-26}', 'se la frase dice altro vale quello'); assert.equal(detto(capisci('Ancora un po’', STORIA)), ''); });
  it('una parola scritta male si corregge solo se così si capisce di più', () => {
    const r = capisciMeglio('Seleziona il gatto e fai un contrno bianco', STORIA); assert.equal(detto(r.passi), 'soggetto{"cosa":"gatto"} contorno{"colore":"#ffffff"}'); assert.deepEqual(r.corrette, [['contrno', 'contorno']]); assert.equal(detto(capisciMeglio('cornice poaroid', STORIA).passi), 'cornice{"tipo":"polaroid"}'); assert.equal(detto(capisciMeglio('Metti una disolvenza tra le scene', STORIA).passi), 'passaggi{"tipo":"dissolvenza"}');
    assert.deepEqual(capisciMeglio('Trova le foto in piazza', STORIA), { passi: [{ strumento: 'cerca', valori: { che: 'foto', testo: 'piazza' } }], corrette: [] }, 'non diventa «pizza»'); assert.equal(detto(capisciMeglio('aggiungi il testo «contrno»', STORIA).passi), 'testo{"testo":"contrno"}', 'ciò che è tra virgolette non si tocca'); assert.equal(corretta('gatto'), null); assert.equal(corretta('disolvenza'), 'dissolvenza');
    assert.deepEqual([distanza('contrno', 'contorno'), distanza('gatto', 'gatto'), distanza('ab', 'ba'), distanza('sole', 'montagna')], [1, 0, 1, 3]);
  });
  it('i passi sulla storia accettano solo i loro valori', () => { assert.deepEqual(controlla([{ strumento: 'passaggi', valori: { tipo: 'esplodi' } }, { strumento: 'suono', valori: {} }, { strumento: 'suono', valori: { quale: 'https://x' } }, { strumento: 'ritocca', valori: { che: 'titolo' } }, { strumento: 'progetto', valori: { data: 'domani' } }, { strumento: 'durata', valori: { secondi: 900 } }]), [{ strumento: 'durata', valori: { secondi: 30 } }]); });

  it('ritoccare sposta, ingrandisce e colora senza uscire dalla pagina', () => {
    const p = mosse.titolo(paginaDaFoto({ id: 'foto-a', w: 1600, h: 900 }), 'Casa', 'minimo', 'centro', { tema, lingua: 'it', scatto: '', titolo: '', luogo: '' }), l = mosse.daRitoccare(p, 'titolo', [], null).map((e) => e.id); assert.equal(l.length, 1); assert.deepEqual(mosse.presenti(p), ['titolo']);
    const q = mosse.ritocca(p, l, { dove: 'basso', misura: 40, colore: '#e0474f' }), e = q.elementi.find((x) => x.id === l[0])!, prima = p.elementi.find((x) => x.id === l[0])!, r = sullaPagina(e, q); assert.ok(e.tipo === 'capitolo' && e.stile.colore === '#e0474f'); assert.ok(Math.abs(e.scala / prima.scala - 1.4) < 1e-9); assert.ok(e.y > prima.y && r.y + r.h <= p.h && r.x >= 0 && r.x + r.w <= p.w);
    const g = mosse.ritocca(p, l, { misura: 150 }), w = sullaPagina(g.elementi.find((x) => x.id === l[0])!, g); assert.ok(w.x >= -0.5 && w.x + w.w <= p.w + 0.5 && w.y >= -0.5, 'anche ingrandito resta dentro'); assert.equal(mosse.daRitoccare(p, 'scelta', [], null).length, 0);
  });
  it('tradurre cambia i nomi riconosciuti, non quelli scritti dalla persona', () => { const f = paginaDaFoto({ id: 'foto-a', w: 800, h: 600 }), s = (nome: string): ReturnType<typeof creaSoggetto> => creaSoggetto(tema, f.elementi[0]!.id, { nome }), p = { ...f, elementi: [...f.elementi, s('Gatto'), s('Briciola')] }; assert.deepEqual(mosse.inLingua(p, 'en').elementi.slice(1).map((e) => (e.tipo === 'soggetto' ? e.nome : '')), ['Cat', 'Briciola']); });
});
