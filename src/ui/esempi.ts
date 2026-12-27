// Progetti d'esempio, con foto e selezioni incluse nell'app: servono a capire come sono fatti, e si possono modificare o buttare.
// Le posizioni di nomi e azioni le ha calcolate lo stesso motore dell'editor (scripts/demo.mjs prepara foto e maschere).
import { creaAdesivo, creaCapitolo, creaDialogo, creaEtichetta, creaFoto, creaFumetto, creaHud, creaNota, creaOverlay, creaPagina, creaPrompt, creaScelta, creaSoggetto, creaTesto, misuraPagina, regolazioniBase, stileDiario, stileGioco, stileTesto, temaDi } from '../nucleo/valori.ts';
import type { CategoriaSoggetto, ElFoto, Elemento, Pagina, TipoProgetto, TracciaAudio } from '../nucleo/tipi.ts';
import { nuovoId } from '../nucleo/id.ts';
import { t as tt } from '../nucleo/lingue.ts';
import { programma } from '../esporta/sequenza.ts';
import { avvisa } from './avvisi.tsx';
import { modello } from '../modelli/modelli.ts';
import { azioniIn } from '../modelli/operazioni.ts';
import { ritaglioPer } from '../modelli/pagine.ts';
import { PRESET } from '../modelli/preset.ts';
import { crea } from './nuovi.ts';
import { preferenze } from './usa.ts';

/** «suoni»: ricetta di un suono dell'app, volume, e la scena con cui parte (senza, accompagna tutta la storia). */
export interface Esempio { chiave: string; nome: string; descrizione: string; tipo: TipoProgetto; crea: () => Pagina[]; suoni?: readonly { ricetta: string; volume: number; scena?: number }[] }
type Q4 = readonly [number, number, number, number];
/** id, maschera, nome, categoria, riquadro nella foto, nome (x, y, punta), azioni (x, y), quali azioni, che cosa si vede. */
type Voce = readonly [string, string, string, CategoriaSoggetto, Q4, Q4, readonly [number, number], readonly string[], string];
const t = temaDi('gesso'), preset = (id: string): ElFoto['regolazioni'] => regolazioniBase(PRESET.find((p) => p.id === id)?.valori ?? {});

function scena(foto: string, fw: number, fh: number, rapporto: number, atmosfera: string, nome: string, sopra: (f: ElFoto, w: number, h: number) => Elemento[]): Pagina {
  const m = misuraPagina(rapporto), f = creaFoto({ risorsa: `demo:${foto}`, origine: { w: fw, h: fh }, x: m.w / 2, y: m.h / 2, w: m.w, h: m.h, ritaglio: ritaglioPer(fw, fh, m.w, m.h), principale: true, bloccato: true, regolazioni: preset(atmosfera) });
  return creaPagina({ ...m, nome, elementi: [f, ...sopra(f, m.w, m.h)] });
}
/** Soggetti con nome e azioni, come li crea l'editor. */
const interazioni = (f: ElFoto, voci: readonly Voce[]): Elemento[] => [
  ...voci.map(([id, ma, nome, categoria, [x, y, w, h], , , , descrizione]) => ({ ...creaSoggetto(t, f.id, { nome, maschera: `demo:maschera-${ma}`, riquadro: { x, y, w, h }, categoria, descrizione }), id })),
  ...voci.flatMap(([id, , nome, , , [x, y, px, py], [ax, ay], azioni]) => [creaEtichetta(t, { testo: nome, nome, soggetto: id, x, y, rot: -2, punta: { x: px, y: py }, disposto: true }), creaPrompt(t, { chiavi: azioni, nome: `Azioni di ${nome}`, soggetto: id, x: ax, y: ay, disposto: true })]),
];

export const ESEMPI: readonly Esempio[] = [
  { chiave: 'procione', nome: 'Un incontro', descrizione: 'Un soggetto, il suo nome e tre azioni.', tipo: 'scena', crea: () => [scena('procione', 1024, 768, 4 / 3, 'autunno', 'Incontro', (f) => interazioni(f, [
    ['procione', 'procione', 'Procione', 'animale', [0, 0, 0.921, 0.828], [1140, 1001, -152, -175], [708, 787], ['guarda', 'accarezza', 'parla'], 'Mi guarda come se gli dovessi dei soldi.'],
  ]))] },
  { chiave: 'stanza', nome: 'Una stanza da esplorare', descrizione: 'Cinque oggetti nella stessa foto. Aprila e premi Anteprima.', tipo: 'scena', crea: () => [scena('scrivania', 1600, 1000, 1.6, 'originale', 'Esplorazione', (f) => interazioni(f, [
    ['camera', 's-camera', 'La mia istantanea', 'oggetto', [0.17, 0.685, 0.083, 0.144], [412, 622, -11, 107], [300, 966], ['guarda', 'prendi'], 'Restano tre foto. Meglio non sprecarle.'],
    ['studio', 's-studio', 'La storia che non finisco', 'oggetto', [0.187, 0.079, 0.257, 0.286], [1178, 123, -409, 41], [921, 277], ['esamina'], 'Il finale cambia ogni volta che lo guardo.'],
    ['diario', 's-diario', 'Diario', 'oggetto', [0.345, 0.736, 0.251, 0.157], [952, 677, -33, 107], [806, 1026], ['leggi', 'chiudi'], '7 ottobre. Abbiamo sbagliato strada due volte.'],
    ['libreria', 's-libreria', 'Adesivi e forbici', 'oggetto', [0.598, 0.552, 0.129, 0.3], [1217, 478, -92, 126], [1226, 992], ['usa'], 'Il gatto di carta è venuto storto. Lo tengo.'],
    ['collezione', 's-collezione', 'Giochi', 'oggetto', [0.763, 0.566, 0.164, 0.296], [1551, 493, -25, 138], [1450, 873], ['guarda', 'gioca'], 'Uno di questi l’ho finito tre volte.'],
  ]))] },
  { chiave: 'finestra', nome: 'Tre scene di una storia', descrizione: 'Un titolo da cinema, un dialogo e una pagina di ricordi.', tipo: 'storia', crea: () => [
    scena('finestra', 1440, 960, 16 / 9, 'autunno', 'Titolo', (_, w, h) => [creaOverlay('bande', { x: w / 2, y: h / 2, intensita: 34 }), creaCapitolo(t, 'cinema', { x: w / 2, y: h / 2, w: 1100, numero: 'Capitolo uno', titolo: 'L’ultima luce', sottotitolo: 'Casa sul molo, ottobre' })]),
    scena('gatto', 900, 599, 3 / 2, 'dorata', 'Dialogo', (_, w, h) => [creaDialogo(t, { x: w / 2, y: h - 140, w: 980, battute: [{ id: 'a', chi: 'Io', testo: 'Tu lo sapevi già, vero?', colore: '#c3c6ff', ritratto: null, lato: 'sinistra' }] }), creaHud(t, 'obiettivo', { testo: 'Chiedi al gatto', x: 320, y: 90 }), creaNota(t, { testo: 'Non ha risposto.', x: w * 0.8, y: h * 0.16, w: 340, h: 110, rot: 3, nastro: true, stile: stileDiario(t, 42) }), creaAdesivo(t, { disegno: 'zampa', x: w * 0.93, y: h * 0.3, w: 90, h: 90 })]),
    ...modello('istantanea')!.crea(t, [{ id: 'demo:macchina', w: 1200, h: 800 }]).map((p) => ({ ...p, nome: 'Ricordo' })),
  ] },
  { chiave: 'bivio', nome: 'Due finali', descrizione: 'Due personaggi, una scelta che porta altrove, pioggia e musica. Premi Anteprima e decidi tu.', tipo: 'storia', suoni: [{ ricetta: 'nebbia/1', volume: 0.5 }, { ricetta: 'pioggia/1', volume: 0.35 }, { ricetta: 'scelta/1', volume: 0.8, scena: 2 }], crea: () => {
    const battuta = (lei: boolean, testo: string): { id: string; chi: string; testo: string; colore: string; ritratto: null; lato: 'sinistra' | 'destra' } => ({ id: nuovoId(), chi: lei ? 'Marta' : 'Leo', testo, colore: lei ? '#ffb98a' : '#c3c6ff', ritratto: null, lato: lei ? 'sinistra' : 'destra' });
    const finale = (foto: string, fw: number, fh: number, atmosfera: string, nome: string, testo: string): Pagina => ({ ...scena(foto, fw, fh, 16 / 9, atmosfera, nome, (_, w, h) => [creaOverlay('bande', { x: w / 2, y: h / 2, intensita: 30 }), creaTesto(t, { testo, x: w / 2, y: h * 0.8, w: 1440, stile: { ...stileGioco(t, 58), font: t.fontDiario } })]), durata: 6, poi: 'fine', camera: { come: 'allontana', quanto: 9 } });
    const si = finale('macchina', 1200, 800, 'dorata', 'La verità', 'Siamo partiti prima che smettesse di piovere.'), no = finale('finestra', 1440, 960, 'blu', 'Tutto a posto', 'Marta ha annuito. Il caffè è rimasto lì.');
    return [
      { ...scena('caffe', 900, 600, 16 / 9, 'autunno', 'Titolo', (_, w, h) => [creaOverlay('dissolvenza', { x: w / 2, y: h / 2, intensita: 42, colore: '#0a0e1e' }), creaOverlay('bande', { x: w / 2, y: h / 2, intensita: 34 }), creaCapitolo(t, 'cinema', { x: w / 2, y: h / 2, w: 1100, numero: 'Capitolo due', titolo: 'Il secondo caffè', sottotitolo: 'Domenica, piove' })]), transizione: 'nero', camera: { come: 'avvicina', quanto: 8 } },
      scena('scrivania', 1600, 1000, 16 / 9, 'autunno', 'Al tavolo', (_, w, h) => [creaDialogo(t, { x: w / 2, y: h - 130, w: 1000, opacitaFondo: 0.66, battute: [battuta(true, 'Ne ho fatto uno anche per te.'), battuta(false, 'Grazie. Non dovevi.'), battuta(true, 'Mi dici che cosa è successo?')] })]),
      { ...scena('quaderno', 1200, 800, 16 / 9, 'blu', 'La scelta', (_, w, h) => [creaOverlay('velo', { x: w / 2, y: h / 2, intensita: 34, colore: '#26336e' }), creaHud(t, 'avviso', { testo: 'Marta se lo ricorderà', x: w / 2, y: 100 }), creaScelta(t, { x: w / 2, y: h * 0.74, w: 1000, domanda: 'Che cosa le rispondo?', scelta: -1, opzioni: [{ id: nuovoId(), testo: 'La verità', nota: '', glifo: { genere: 'lettera', valore: 'X' }, icona: null, vai: si.id }, { id: nuovoId(), testo: 'Che è tutto a posto', nota: '', glifo: { genere: 'lettera', valore: 'B' }, icona: null, vai: no.id }] })]), transizione: 'riavvolgi' },
      si, no,
    ];
  } },
  { chiave: 'fumetto', nome: 'Una tavola a fumetti', descrizione: 'Quattro vignette, balloon e una didascalia. Si esporta anche vignetta per vignetta.', tipo: 'tavola', crea: () => modello('fumetto-4')!.crea(t, [{ id: 'demo:caffe', w: 900, h: 600 }, { id: 'demo:gatto', w: 900, h: 599 }, { id: 'demo:finestra', w: 1440, h: 960 }, { id: 'demo:procione', w: 1024, h: 768 }]).map((p) => ({ ...p, elementi: [...p.elementi.filter((e) => e.tipo !== 'fumetto'),
    creaFumetto({ forma: 'didascalia', testo: 'Domenica, ore sette.', colore: '#f8e7a8', x: p.w * 0.2 + 22, y: p.h * 0.055, w: 374, h: 76 }), creaFumetto({ testo: 'Quello era\nil mio posto.', x: p.w * 0.66, y: p.h * 0.1, w: 290, h: 160, coda: { x: 40, y: 150 } }),
    creaFumetto({ forma: 'pensiero', testo: 'C’è qualcuno\nlà fuori…', x: p.w * 0.19, y: p.h * 0.62, w: 300, h: 180, coda: { x: 90, y: 170 } }), creaFumetto({ forma: 'grido', testo: 'BISCOTTI?', stile: stileTesto('bangers-400', 62, '#10131f'), x: p.w * 0.745, y: p.h * 0.88, w: 360, h: 190, coda: { x: -40, y: -160 } })] })) },
  { chiave: 'diario', nome: 'Una pagina di diario', descrizione: 'Istantanee, nastro, disegni e due righe scritte a mano: il resto lo aggiungi tu.', tipo: 'collage', crea: () => modello('scrapbook')!.crea(t, [{ id: 'demo:macchina', w: 1200, h: 800 }, { id: 'demo:caffe', w: 900, h: 600 }, { id: 'demo:giochi', w: 1200, h: 800 }]).map((p) => ({ ...p, nome: 'Domenica', elementi: [...p.elementi.map((e) => (e.tipo === 'testo' ? { ...e, testo: 'domenica 11 ottobre', x: p.w * 0.82 } : e.tipo === 'nota' ? { ...e, testo: 'Lista:\n[x] caffè\n[ ] tornarci', caselle: true, allinea: 'sinistra' as const } : e.tipo === 'adesivo' && e.disegno === 'rondine' ? { ...e, disegno: 'tazza', nome: 'Tazza', y: p.h * 0.87 } : e)), creaTesto(t, { testo: 'Ha piovuto tutto il giorno e non ci è dispiaciuto.', x: p.w * 0.2, y: p.h * 0.725, w: p.w * 0.26, rot: -2, allinea: 'sinistra', stile: stileDiario(t, 44) })] })) },
];

/** Apre una copia dell'esempio. I suoni li calcola l'app in quel momento: la prima volta ci vuole un secondo. */
export async function apriEsempio(chiave: string): Promise<void> {
  const e = ESEMPI.find((x) => x.chiave === chiave)!, pagine = azioniIn(e.crea(), preferenze().lingua); let audio: TracciaAudio[] = [];
  if (e.suoni) {
    avvisa('Preparo i suoni…', { dura: 1800 }); const { prendiPronto } = await import('../esporta/suoni-pronti.ts'), lunga = Math.round(programma(pagine).durata * 100) / 100;
    // Senza suoni la storia si apre lo stesso
    audio = await Promise.all(e.suoni.map(async ({ ricetta, volume, scena: s }): Promise<TracciaAudio> => { const r = await prendiPronto(ricetta), sotto = s === undefined; return { id: nuovoId(), risorsa: r.id, nome: r.nome, genere: sotto ? (ricetta.startsWith('pioggia') ? 'ambiente' : 'musica') : 'effetto', scena: sotto ? null : pagine[s]!.id, inizio: 0, taglio: 0, durata: sotto ? lunga : r.secondi ?? 1, volume, entra: sotto ? 1 : 0, esce: sotto ? 2 : 0, ripeti: sotto }; })).catch(() => []);
  }
  await crea(e.tipo, pagine, { titolo: tt(e.nome), ...(audio.length ? { audio } : {}) });
}
