// Fabbrica di pagine, elementi e progetti: qui stanno tutti i valori di partenza, così ogni strumento parte già bello.
import { glifiPer, SUGGERITE, testoAzione } from '../modelli/azioni.ts';
import { contornoBase, frecciaBase, glifoBase, temaBase } from '../modelli/temi.ts';
import { nuovoId, nuovoSeme } from './id.ts';
import { t as tt } from './lingue.ts';
import {
  SCHEMA_PROGETTO,
  type Azione, type Base, type CategoriaSoggetto, type Cornice, type DisposizionePrompt, type ElAdesivo, type ElCapitolo, type ElConfronto, type ElDialogo, type ElDisegno, type ElEtichetta,
  type ElFoto, type ElFreccia, type ElFumetto, type ElGlifo, type ElHud, type ElMirino, type ElNota, type ElOverlay, type ElPrompt, type ElScelta, type ElSoggetto, type ElTesto, type Elemento,
  type Id, type Lingua, type Modo, type Pagina, type Progetto, type Punto, type Regolazioni, type Sfondo, type StileFreccia, type StileTesto, type Tema, type TipoCornice, type TipoProgetto,
} from './tipi.ts';

/** Lato corto di ogni pagina, in unità di pagina: stili e spessori valgono allo stesso modo per ogni foto. */
export const LATO = 1080;

export function misuraPagina(rapporto: number): { w: number; h: number } {
  const r = Math.max(0.25, Math.min(4, rapporto || 1));
  return r >= 1 ? { w: Math.round(LATO * r), h: LATO } : { w: LATO, h: Math.round(LATO / r) };
}

export const stileTesto = (font: string, corpo: number, colore: string, x: Partial<StileTesto> = {}): StileTesto => ({
  font, corpo, colore, spaziatura: 0, interlinea: 1.25, rinforzo: 0, maiuscole: false, corsivo: false,
  ombra: { attiva: false, colore: '#05070f', sfoca: 10, dx: 0, dy: 2 }, bordo: { spessore: 0, colore: '#11172b' }, ...x,
});

const OMBRA = { attiva: true, colore: '#05070f', sfoca: 12, dx: 0, dy: 1 };

/** Testo bianco sopra la foto, come le scritte del gioco. */
export const stileGioco = (t: Tema, corpo = 40, x: Partial<StileTesto> = {}): StileTesto => stileTesto(t.fontGioco, corpo, t.colore, { spaziatura: t.spaziatura, rinforzo: t.rinforzo, ombra: OMBRA, ...x });
/** Inchiostro sulla carta. */
export const stileDiario = (t: Tema, corpo = 44, x: Partial<StileTesto> = {}): StileTesto => stileTesto(t.fontDiario, corpo, t.inchiostro, { interlinea: 1.18, ...x });

export const regolazioniBase = (x: Partial<Regolazioni> = {}): Regolazioni => ({
  esposizione: 0, contrasto: 0, saturazione: 0, temperatura: 0, tinta: 0, ombre: 0, luci: 0, neri: 0, dipinto: 0, quadro: 0, quadroDettagli: 50, quadroPennello: 50, quadroTinta: 60, quadroSfondo: 0, matita: 0, filtro: null, filtroForza: 100,
  sfocatura: 0, sfocaturaModo: 'soggetti', fuocoX: 0.5, fuocoY: 0.5, fuocoRaggio: 0.3, fuocoSfuma: 0.35, fuocoSoggetti: [], bloom: 0, morbido: 0, aberrazione: 0, vignetta: 0, grana: 0, ...x,
});

export const senzaRegolazioni = (r: Regolazioni): boolean => {
  const b = regolazioniBase();
  return (Object.keys(b) as (keyof Regolazioni)[]).every((k) => k === 'filtroForza' || k.startsWith('fuoco') || (k !== 'quadro' && k.startsWith('quadro')) || k === 'sfocaturaModo' || r[k] === b[k]);
};

export const corniceBase = (tipo: TipoCornice = 'nessuna', x: Partial<Cornice> = {}): Cornice => ({
  tipo, colore: tipo === 'fumetto' ? '#10131f' : tipo === 'sottile' || tipo === 'angoli' || tipo === 'bordo-mano' || tipo === 'pennello' ? '#ffffff' : '#f4efe6',
  spessore: tipo === 'fumetto' ? 6 : 26, didascalia: '', stileDidascalia: null, nastri: 0, coloreNastro: '#d9c7a3', ombra: tipo === 'nessuna' || tipo === 'fumetto' ? 0 : 60, usura: 0, pila: 0, ...x,
});

export const sfondoBase = (tipo: Sfondo['tipo'] = 'colore', colore = '#0e1428', colore2 = '#2a3157'): Sfondo => ({ tipo, colore, colore2, seme: nuovoSeme() });

const base = (nome: string, x: number, y: number): Base => ({
  id: nuovoId(), nome, x, y, rot: 0, scala: 1, opacita: 1, visibile: true, bloccato: false, gruppo: null, soggetto: null, dietro: null, seme: nuovoSeme(), anima: 'nessuna',
});

type Su<T> = Partial<Omit<T, 'tipo' | 'id'>>;

export const creaFoto = (x: Su<ElFoto> = {}): ElFoto => ({
  ...base('Foto', 0, 0), tipo: 'foto', risorsa: null, w: 800, h: 600, ritaglio: { x: 0, y: 0, w: 1, h: 1 }, giri: 0, specchio: false, origine: { w: 0, h: 0 },
  regolazioni: regolazioniBase(), cornice: corniceBase(), principale: false, inclina: 0, numero: '', segnaposto: 'Aggiungi una foto', ...x,
});

export const creaSoggetto = (t: Tema, foto: Id, x: Su<ElSoggetto> = {}): ElSoggetto => ({
  ...base('Soggetto', 0, 0), tipo: 'soggetto', foto, maschera: null, riquadro: null, mascheraVisibile: false, contorno: { ...t.contorno }, categoria: 'oggetto', descrizione: '', stato: '', ...x,
});

export function creaAzioni(chiavi: readonly string[], lingua: Lingua, aCroce: boolean): Azione[] {
  const g = glifiPer(chiavi.length, aCroce);
  return chiavi.map((k, i) => ({ id: nuovoId(), glifo: g[i] ?? { genere: 'lettera', valore: 'A' }, testo: testoAzione(k, lingua), verbo: k, icona: null }));
}

/** Una cosa che ne indica un'altra con la sua freccia: un nome, oppure dei tasti. */
export type Puntata = ElEtichetta | (ElPrompt & { punta: Punto; freccia: StileFreccia });
export const puntata = (e: Elemento): e is Puntata => e.tipo === 'etichetta' || (e.tipo === 'prompt' && !!e.punta && !!e.freccia);
/** La freccia dei tasti è quella del tema, con la punta grossa e piena. */
export const frecciaTasti = (t: Tema): StileFreccia => ({ ...t.freccia, punta: 'triangolo', grandezza: Math.max(24, t.freccia.grandezza) });

export function creaPrompt(t: Tema, x: Su<ElPrompt> & { chiavi?: readonly string[]; categoria?: CategoriaSoggetto } = {}): ElPrompt {
  const { chiavi, categoria, ...su } = x;
  const disposizione: DisposizionePrompt = su.disposizione ?? 'croce', lingua = su.lingua ?? 'it';
  return {
    ...base('Azioni', 0, 0), tipo: 'prompt', disposizione, lingua, glifo: { ...t.glifo }, testo: stileGioco(t, 38), fondo: t.fondoPrompt, coloreFondo: t.coloreFondo, distanza: 1, attiva: -1,
    azioni: creaAzioni(chiavi ?? SUGGERITE[categoria ?? 'oggetto'].slice(0, 2), lingua, disposizione === 'croce'), ...su,
  };
}

export const creaEtichetta = (t: Tema, x: Su<ElEtichetta> = {}): ElEtichetta => ({
  ...base('Nome', 0, 0), tipo: 'etichetta', testo: 'Nome', descrizione: '', fondo: t.fondoEtichetta, coloreFondo: t.fondoEtichetta === 'nastro' ? '#e3d8c4' : t.coloreFondo,
  stile: t.fondoEtichetta === 'nastro' ? stileGioco(t, 42, { colore: t.inchiostro, ombra: { ...OMBRA, attiva: false } }) : stileGioco(t, 42), stileDescrizione: stileGioco(t, 26),
  sottolinea: false, allinea: 'centro', freccia: { ...t.freccia }, frecciaVisibile: true, punta: { x: 40, y: 130 }, prospettiva: { x: 0, y: 0 }, stato: '', ...x,
});

export const creaTesto = (t: Tema, x: Su<ElTesto> = {}): ElTesto => ({
  ...base('Testo', 0, 0), tipo: 'testo', testo: 'Scrivi qui', stile: stileGioco(t, 44), allinea: 'centro', w: 0, fondo: 'nessuno', coloreFondo: t.coloreFondo, opacitaFondo: 0.7, ...x,
});

export const creaDialogo = (t: Tema, x: Su<ElDialogo> = {}): ElDialogo => ({
  ...base('Dialogo', 0, 0), tipo: 'dialogo', aspetto: t.dialogo, attiva: 0, w: 860, stile: stileGioco(t, 38), stileNome: stileGioco(t, 32, { colore: t.accento }), mostraNome: true, mostraRitratto: false,
  virgolette: t.dialogo === 'sottotitolo', allinea: 'centro', coloreFondo: t.coloreFondo, opacitaFondo: t.dialogo === 'sottotitolo' ? 0 : 0.72,
  battute: [{ id: nuovoId(), chi: '', testo: 'Che bella luce, oggi.', colore: '', ritratto: null, lato: 'sinistra' }], ...x,
});

export const creaScelta = (t: Tema, x: Su<ElScelta> = {}): ElScelta => ({
  ...base('Scelta', 0, 0), tipo: 'scelta', domanda: 'Che cosa faccio?', scelta: 0, disposizione: 'affiancate', w: 900, distanza: 1, stile: stileGioco(t, 42), stileDomanda: stileGioco(t, 34),
  glifo: { ...t.glifo }, fondo: 'pennello', coloreFondo: t.coloreFondo, opacitaFondo: 0.78, coloreScelta: t.accento === '#ffffff' ? '#a5a8ff' : t.accento,
  opzioni: [
    { id: nuovoId(), testo: 'Dire la verità', nota: '', glifo: { genere: 'lettera', valore: 'X' }, icona: null },
    { id: nuovoId(), testo: 'Tenerlo segreto', nota: '', glifo: { genere: 'lettera', valore: 'B' }, icona: null },
  ], ...x,
});
/** Le scelte già fatte, una sotto l'altra, con una spunta o una x e che cosa ne è venuto. È un pezzo solo: righe e segni restano allineati da soli. */
export const creaScelteFatte = (t: Tema, x: Su<ElScelta> = {}): ElScelta => creaScelta(t, {
  nome: 'Scelte fatte', disposizione: 'lista', scelta: -1, domanda: '', fondo: 'nessuno', w: 1000, distanza: 1,
  opzioni: ([['si', 'Hai detto a Leo la verità', 'Da allora vi sentite più spesso.'], ['no', 'Non hai risposto a quel messaggio', 'È ancora lì, segnato come letto.'], ['si', 'Hai aspettato il tramonto', 'Nessuno vi ha chiesto dove eravate.']] as const).map(([esito, testo, nota]) => ({ id: nuovoId(), testo, nota, glifo: null, icona: null, esito })), ...x,
});

export const creaGlifo = (t: Tema, x: Su<ElGlifo> = {}): ElGlifo => ({ ...base('Tasto', 0, 0), tipo: 'glifo', glifo: { genere: 'lettera', valore: 'A' }, stile: { ...t.glifo, dimensione: 84 }, ...x });

export const creaAdesivo = (t: Tema, x: Su<ElAdesivo> = {}): ElAdesivo => ({
  ...base('Adesivo', 0, 0), tipo: 'adesivo', disegno: 'stella', risorsa: null, w: 160, h: 160, colore: t.colore, spessore: 5, riempi: null, bordo: 0, ombra: 0, ...x,
});

export const creaDisegno = (x: Su<ElDisegno> = {}): ElDisegno => ({ ...base('Disegno', 0, 0), tipo: 'disegno', tratti: [], ...x });

export const creaFreccia = (t: Tema, x: Su<ElFreccia> = {}): ElFreccia => ({ ...base('Freccia', 0, 0), tipo: 'freccia', da: { x: -90, y: 40 }, a: { x: 90, y: -30 }, stile: { ...t.freccia, spessore: t.freccia.spessore + 0.5 }, ...x });

export const creaNota = (t: Tema, x: Su<ElNota> = {}): ElNota => ({
  ...base(tt('Biglietto¦foglietto'), 0, 0), tipo: 'nota', carta: 'strappata', colore: '#e8dfd0', testo: 'Ogni scelta lascia un segno.', stile: stileDiario(t, 46), allinea: 'centro', w: 440, h: 170, nastro: false, caselle: false, ...x,
});

export const creaFumetto = (x: Su<ElFumetto> = {}): ElFumetto => ({
  ...base('Fumetto', 0, 0), tipo: 'fumetto', forma: 'parlato', testo: 'Hai sentito anche tu?', stile: stileTesto('comic-neue-700', 34, '#10131f', { interlinea: 1.15 }), w: 330, h: 170, coda: { x: -70, y: 170 }, colore: '#ffffff', bordo: 5, coloreBordo: '#10131f', ...x,
});

/** Alcuni effetti a metà forza quasi non si vedono: partono più decisi. */
const FORZE: Partial<Record<ElOverlay['effetto'], number>> = { graffi: 85, particelle: 80, polvere: 70, vignetta: 65, striscia: 75, bordo: 80, riflesso: 65, pioggia: 60, lampi: 85, neve: 60 };
export const creaOverlay = (effetto: ElOverlay['effetto'], x: Su<ElOverlay> = {}): ElOverlay => ({
  ...base(NOMI_EFFETTI[effetto], 0, 0), tipo: 'overlay', effetto, intensita: FORZE[effetto] ?? 50, direzione: 0, dimensione: 50,
  colore: effetto === 'luce' ? '#ff9a55' : effetto === 'riavvolgi' || effetto === 'scie' ? '#6f8dff' : effetto === 'nebbia' ? '#cfd8ee' : effetto === 'velo' ? '#2c3f8f' : effetto === 'particelle' ? '#ffe2b8' : effetto === 'striscia' ? '#ff5f6d' : effetto === 'riflesso' ? '#ffffff' : effetto === 'pioggia' ? '#d6e2f5' : effetto === 'lampi' ? '#b9c6ff' : effetto === 'neve' ? '#ffffff' : effetto === 'bordo' ? '#0a0c14' : '#000000', ...x,
});

export const NOMI_EFFETTI: Record<ElOverlay['effetto'], string> = {
  vignetta: 'Vignettatura', grana: 'Grana', luce: 'Infiltrazione di luce', polvere: 'Polvere', graffi: 'Graffi', bande: 'Bande nere', nebbia: 'Foschia', velo: 'Velo di colore',
  riavvolgi: 'Riavvolgimento', scie: 'Scie di movimento', distorsione: 'Distorsione', particelle: 'Pulviscolo', doppia: 'Doppia esposizione', pellicola: 'Bordi di pellicola', dissolvenza: 'Dissolvenza', striscia: 'Luce di pellicola', bordo: 'Bordo scuro', riflesso: 'Riflessi sulla stampa', pioggia: 'Pioggia', lampi: 'Lampi', neve: 'Neve',
};

/** «'26 12 28»: anno, mese e giorno come li stampavano le compatte. */
export const dataMacchina = (d = new Date()): string => `'${String(d.getFullYear() % 100).padStart(2, '0')} ${String(d.getMonth() + 1).padStart(2, '0')} ${String(d.getDate()).padStart(2, '0')}`;

export const creaHud = (t: Tema, componente: ElHud['componente'], x: Su<ElHud> = {}): ElHud => ({
  ...base(NOMI_HUD[componente], 0, 0), tipo: 'hud', componente, testo: TESTI_HUD[componente][0], dettaglio: TESTI_HUD[componente][1], icona: TESTI_HUD[componente][2], stile: stileGioco(t, componente === 'obiettivo' ? 34 : 32), colore: componente === 'datario' ? '#ff9b3d' : t.colore, valore: 0.72, w: 520, ...(componente === 'datario' ? { testo: dataMacchina() } : {}), ...x,
});

export const NOMI_HUD: Record<ElHud['componente'], string> = {
  obiettivo: 'Obiettivo', avviso: 'Avviso di conseguenza', spirale: 'Spirale del tempo', salvataggio: 'Salvataggio', messaggio: 'Nuovo messaggio', indicatore: 'Indicatore', orario: 'Data e ora', inventario: 'Oggetti raccolti', datario: 'Data della macchina',
};

const TESTI_HUD: Record<ElHud['componente'], [string, string, string]> = {
  obiettivo: ['Trova un posto tranquillo', 'Obiettivo', 'bussola'],
  avviso: ['Questa scelta lascerà un segno…', '', 'rondine'],
  spirale: ['', '', 'spirale'],
  salvataggio: ['Ricordo salvato', '', 'quaderno'],
  messaggio: ['1 nuovo messaggio', '', 'lettera'],
  indicatore: ['', '', 'occhio'],
  orario: ['Venerdì, 18:42', '7 ottobre', 'orologio'],
  inventario: ['3', 'fotografie', 'fotocamera'],
  datario: ['', '', 'orologio'],
};

export const creaCapitolo = (t: Tema, variante: ElCapitolo['variante'], x: Su<ElCapitolo> = {}): ElCapitolo => {
  const diario = variante === 'diario';
  return {
    ...base(variante === 'luogo' ? 'Luogo' : 'Capitolo', 0, 0), tipo: 'capitolo', variante, numero: variante === 'luogo' ? '' : 'Capitolo uno', titolo: variante === 'luogo' ? 'Il faro' : "La luce d'autunno",
    sottotitolo: variante === 'luogo' ? 'Costa nord, primo mattino' : 'Dove tutto ricomincia', dettaglio: '', allinea: variante === 'luogo' ? 'sinistra' : 'centro', decoro: true, w: 860,
    stile: diario ? stileDiario(t, 104, { font: 'permanent-marker-400' }) : stileTesto(variante === 'luogo' ? t.fontGioco : t.fontTitoli, variante === 'luogo' ? 78 : 104, t.colore, { spaziatura: variante === 'luogo' ? 0.04 : 0.08, ombra: OMBRA, interlinea: 1.1, rinforzo: variante === 'luogo' ? 1 : 0 }),
    stilePiccolo: diario ? stileDiario(t, 44) : stileTesto(variante === 'luogo' ? t.fontGioco : 'josefin-sans-300', variante === 'luogo' ? 34 : 34, t.colore, { spaziatura: variante === 'luogo' ? 0.06 : 0.16, ombra: OMBRA, rinforzo: variante === 'luogo' ? 0.6 : 0.4 }), ...x,
  };
};

export const creaMirino = (w: number, h: number, x: Su<ElMirino> = {}): ElMirino => ({
  ...base('Mirino', w / 2, h / 2), tipo: 'mirino', w: w * 0.9, h: h * 0.9, colore: '#ffffff', spessore: 4, griglia: 'terzi', fuoco: [{ x: 0, y: 0 }], iso: 'ISO 400', tempo: '1/125', diaframma: 'f/2.8', zoom: '1.0×', data: '07.10  18:42', batteria: 0.8,
  esposizione: 0, registra: false, etichetta: '', mostra: { angoli: true, dati: true, esposizione: true, data: true, zoom: false, batteria: true }, aMano: false, ...x,
});

export const creaConfronto = (t: Tema, w: number, h: number, x: Su<ElConfronto> = {}): ElConfronto => ({
  ...base('Confronto', w / 2, h / 2), tipo: 'confronto', prima: null, dopo: null, w, h, disposizione: 'divisa', orientamento: 'verticale', taglio: 0.5, etichettaPrima: 'Prima', etichettaDopo: 'Dopo', stile: stileGioco(t, 40), mostraEtichette: true, linea: 'mano', segni: false, ...x,
});

export const creaPagina = (x: Partial<Pagina> = {}): Pagina => ({
  id: nuovoId(), nome: 'Scena 1', w: 1440, h: LATO, modo: 'gioco', sfondo: sfondoBase(), elementi: [], guide: [], transizione: 'dissolvenza', durata: 4, note: '', data: '', ...x,
});

export const NOMI_TIPO: Record<TipoProgetto, string> = {
  scena: 'Scena', storia: 'Storia', tavola: 'Storyboard', album: 'Album', collage: 'Scrapbook', cartolina: 'Cartolina', muro: 'Muro di foto',
};

export function creaProgetto(tipo: TipoProgetto, x: Partial<Progetto> = {}): Progetto {
  const ora = Date.now();
  return {
    id: nuovoId(), schema: SCHEMA_PROGETTO, tipo, titolo: 'Senza titolo', creato: ora, modificato: ora, revisione: 0, pagine: [creaPagina()], miniatura: null, preferito: false, tema: 'gesso', lingua: 'it',
    data: '', luogo: '', luogoId: null, giocoId: null, descrizione: '', tag: [], profilo: 'originale', ...x,
  };
}

export const temaDi = (id: string, personali: readonly Tema[] = []): Tema => personali.find((t) => t.id === id) ?? temaBase(id);

export const NOMI_MODO: Record<Modo, string> = { gioco: 'In gioco', diario: 'Diario', ibrido: 'Ibrido' };

export { contornoBase, frecciaBase, glifoBase };
