// Progetti d'esempio, con foto e selezioni incluse nell'app: servono a capire come sono fatti, e si possono modificare o buttare.
// Le posizioni di nomi e azioni le ha calcolate lo stesso motore dell'editor (scripts/demo.mjs prepara foto e maschere).
import { creaAdesivo, creaCapitolo, creaDialogo, creaEtichetta, creaFoto, creaHud, creaNota, creaOverlay, creaPagina, creaPrompt, creaSoggetto, misuraPagina, regolazioniBase, stileDiario, temaDi } from '../nucleo/valori.ts';
import type { CategoriaSoggetto, ElFoto, Elemento, Pagina, TipoProgetto } from '../nucleo/tipi.ts';
import { modello } from '../modelli/modelli.ts';
import { ritaglioPer } from '../modelli/pagine.ts';
import { PRESET } from '../modelli/preset.ts';
import { crea } from './nuovi.ts';

export interface Esempio { chiave: string; nome: string; descrizione: string; tipo: TipoProgetto; crea: () => Pagina[] }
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
    ['camera', 's-camera', 'La mia istantanea', 'oggetto', [0.17, 0.685, 0.083, 0.144], [412, 622, -11, 107], [262, 966], ['guarda', 'prendi'], 'Restano tre foto. Meglio non sprecarle.'],
    ['studio', 's-studio', 'La storia che non finisco', 'oggetto', [0.187, 0.079, 0.257, 0.286], [1123, 123, -354, 41], [921, 277], ['esamina'], 'Il finale cambia ogni volta che lo guardo.'],
    ['diario', 's-diario', 'Diario', 'oggetto', [0.345, 0.736, 0.251, 0.157], [952, 677, -33, 107], [806, 1026], ['leggi', 'chiudi'], '7 ottobre. Abbiamo sbagliato strada due volte.'],
    ['libreria', 's-libreria', 'Adesivi e forbici', 'oggetto', [0.598, 0.552, 0.129, 0.3], [1217, 478, -92, 126], [1226, 992], ['usa'], 'Il gatto di carta è venuto storto. Lo tengo.'],
    ['collezione', 's-collezione', 'Giochi', 'oggetto', [0.763, 0.566, 0.164, 0.296], [1551, 493, -25, 138], [1511, 873], ['guarda', 'gioca'], 'Uno di questi l’ho finito tre volte.'],
  ]))] },
  { chiave: 'finestra', nome: 'Tre scene di una storia', descrizione: 'Un titolo da cinema, un dialogo e una pagina di ricordi.', tipo: 'storia', crea: () => [
    scena('finestra', 1440, 960, 16 / 9, 'autunno', 'Titolo', (_, w, h) => [creaOverlay('bande', { x: w / 2, y: h / 2, intensita: 34 }), creaCapitolo(t, 'cinema', { x: w / 2, y: h / 2, w: 1100, numero: 'Capitolo uno', titolo: 'L’ultima luce', sottotitolo: 'Casa sul molo, ottobre' })]),
    scena('gatto', 900, 599, 3 / 2, 'dorata', 'Dialogo', (_, w, h) => [creaDialogo(t, { x: w / 2, y: h - 140, w: 980, battute: [{ id: 'a', chi: 'Io', testo: 'Tu lo sapevi già, vero?', colore: '#c3c6ff', ritratto: null, lato: 'sinistra' }] }), creaHud(t, 'obiettivo', { testo: 'Chiedi al gatto', x: 320, y: 90 }), creaNota(t, { testo: 'Non ha risposto.', x: w * 0.8, y: h * 0.16, w: 340, h: 110, rot: 3, nastro: true, stile: stileDiario(t, 42) }), creaAdesivo(t, { disegno: 'zampa', x: w * 0.93, y: h * 0.3, w: 90, h: 90 })]),
    ...modello('istantanea')!.crea(t, [{ id: 'demo:macchina', w: 1200, h: 800 }]).map((p) => ({ ...p, nome: 'Ricordo' })),
  ] },
];
export async function apriEsempio(chiave: string): Promise<void> { const e = ESEMPI.find((x) => x.chiave === chiave)!; await crea(e.tipo, e.crea(), { titolo: e.nome }); }
