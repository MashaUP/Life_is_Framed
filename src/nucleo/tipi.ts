// Modello dati dei progetti grafici. Un solo modello per Editor, Studio e Diario: un progetto è un insieme di pagine,
// una pagina è un elenco di elementi (dal basso verso l'alto). Lo stesso disegnatore li mostra e li esporta.

export const SCHEMA_PROGETTO = 1;

export type Id = string;

export interface Punto { x: number; y: number }
export interface Rett { x: number; y: number; w: number; h: number }

/** Le tre modalità dell'editor: cambiano composizione e linguaggio grafico, non solo i colori. */
export type Modo = 'gioco' | 'diario' | 'ibrido';
export type Lingua = 'it' | 'en' | 'es' | 'fr' | 'de';
export type Animazione = 'nessuna' | 'tremolio' | 'pulsa' | 'galleggia' | 'lampeggia';
export type Allineamento = 'sinistra' | 'centro' | 'destra';

// ── Testo ───────────────────────────────────────────────────────────────────────────────────────────────────

export interface StileTesto {
  font: string;
  corpo: number;
  colore: string;
  /** Spazio tra le lettere, in frazioni del corpo. */
  spaziatura: number;
  interlinea: number;
  /** Ingrossa il tratto dei font sottili (unità di pagina). */
  rinforzo: number;
  maiuscole: boolean;
  corsivo: boolean;
  ombra: Ombra;
  bordo: { spessore: number; colore: string };
}

export interface Ombra { attiva: boolean; colore: string; sfoca: number; dx: number; dy: number }

// ── Contorni ────────────────────────────────────────────────────────────────────────────────────────────────

export type StileContorno = 'pulito' | 'schizzo' | 'doppio' | 'gesso' | 'tratteggio' | 'alone' | 'cerchi' | 'cerchio' | 'pelo';

/** Linee a mano che riempiono la sagoma, come chi colora in fretta con il gesso. */
export interface Tratti {
  tipo: 'linee' | 'zigzag' | 'gesso';
  /** Inclinazione in gradi: 0 orizzontali, 90 verticali. */
  angolo: number;
  /** Quanto sono vicine, 0–100. */
  fitto: number;
  spessore: number;
  opacita: number;
}

export interface Contorno {
  visibile: boolean;
  stile: StileContorno;
  colore: string;
  spessore: number;
  opacita: number;
  /** Bagliore netto intorno alla linea, 0–100. */
  bagliore: number;
  coloreBagliore: string;
  /** Quanto è morbido il bagliore, in unità di pagina. */
  sfoca: number;
  /** Distanza dalla sagoma: positiva fuori, negativa dentro. */
  distanza: number;
  /** Quanto la mano trema, 0–100. */
  tremolio: number;
  /** Quanto si smussano le asperità della maschera, 0–100. */
  leviga: number;
  /** Disegna solo il profilo esterno, senza i buchi interni. */
  soloEsterno: boolean;
  /** Velo di colore dentro la sagoma, 0–1. */
  velo: number;
  coloreVelo: string;
  /** Linee dentro la sagoma. */
  tratti?: Tratti | null;
  /** Quante linee ricavate dalla foto si disegnano dentro la sagoma, 0–100: pieghe, occhi, bordi. */
  interne?: number;
  animato: boolean;
  velocita: number;
}

// ── Fotografia ──────────────────────────────────────────────────────────────────────────────────────────────

export type ModoSfocatura = 'soggetti' | 'radiale' | 'fascia';

export interface Regolazioni {
  esposizione: number;
  contrasto: number;
  saturazione: number;
  temperatura: number;
  tinta: number;
  ombre: number;
  luci: number;
  /** Solleva i neri: l'effetto slavato delle pellicole. */
  neri: number;
  /** Semplifica la foto in pennellate (filtro di Kuwahara), 0–100. */
  dipinto: number;
  /** «Foto dipinta»: quanto la foto diventa un'illustrazione a piani di colore, 0–100. Le quattro voci sotto dicono come. */
  quadro: number;
  quadroDettagli: number;
  quadroPennello: number;
  /** Quanto le ombre si tingono di viola e di bruno. */
  quadroTinta: number;
  /** Quanto si semplifica ciò che sta fuori dai soggetti. */
  quadroSfondo: number;
  /** Disegno a matita, 0–100. */
  matita: number;
  filtro: string | null;
  filtroForza: number;
  sfocatura: number;
  sfocaturaModo: ModoSfocatura;
  fuocoX: number;
  fuocoY: number;
  fuocoRaggio: number;
  fuocoSfuma: number;
  /** Soggetti tenuti a fuoco; vuoto = tutti quelli della foto. */
  fuocoSoggetti: Id[];
  bloom: number;
  morbido: number;
  aberrazione: number;
  vignetta: number;
  grana: number;
}

export type TipoCornice = 'nessuna' | 'polaroid' | 'cartolina' | 'strappata' | 'nastro' | 'sottile' | 'angoli' | 'pellicola' | 'fumetto' | 'pennello' | 'bordo-mano';

export interface Cornice {
  tipo: TipoCornice;
  colore: string;
  spessore: number;
  didascalia: string;
  stileDidascalia: StileTesto | null;
  nastri: number;
  coloreNastro: string;
  ombra: number;
  /** Carta vissuta: macchie, aloni, bordi sporchi, 0–100. */
  usura?: number;
  /** Altre istantanee sotto, un po' storte: 0–3. */
  pila?: number;
}

// ── Elementi ────────────────────────────────────────────────────────────────────────────────────────────────

export interface Base {
  id: Id;
  nome: string;
  /** Centro dell'elemento, in unità di pagina. */
  x: number;
  y: number;
  rot: number;
  scala: number;
  opacita: number;
  visibile: boolean;
  bloccato: boolean;
  gruppo: Id | null;
  /** Soggetto a cui l'elemento appartiene (nome, azioni, freccia). */
  soggetto: Id | null;
  /** Se impostato, l'elemento sta dietro la sagoma di questo soggetto. */
  dietro: Id | null;
  /** Rende ripetibile il tratto a mano: stesso seme, stesso disegno. */
  seme: number;
  anima: Animazione;
  /** Decorazione aggiunta cambiando modalità: sparisce da sola al cambio successivo, se nessuno l'ha toccata. */
  automatico?: boolean;
  /** Posto scelto dall'app: finché nessuno lo sposta, può cambiare da solo per non coprire altri testi. */
  disposto?: boolean;
  /** Nelle storie: come compare e dopo quanti secondi dall'inizio della scena. */
  entrata?: { come: Entrata; dopo: number };
  /** Nelle storie: dopo quanti secondi sparisce. */
  uscita?: { dopo: number };
}
export type Entrata = 'sfuma' | 'sale' | 'cresce' | 'scrive' | 'disegna';

export interface ElFoto extends Base {
  tipo: 'foto';
  risorsa: Id | null;
  w: number;
  h: number;
  /** Parte visibile, normalizzata sulla foto già girata. */
  ritaglio: Rett;
  giri: 0 | 1 | 2 | 3;
  specchio: boolean;
  origine: { w: number; h: number };
  regolazioni: Regolazioni;
  /** Dentro una storia la luce può cambiare: da un certo momento la foto passa piano a queste regolazioni. */
  cambio?: { verso: Regolazioni; dopo: number; durata: number };
  cornice: Cornice;
  /** Foto principale della scena: la prima che riempie la pagina. */
  principale: boolean;
  /** Angolo di taglio per i pannelli inclinati dei fumetti, -30…30. */
  inclina: number;
  /** Numero di scena mostrato nell'angolo (storyboard). */
  numero: string;
  /** Rapporto dello spazio vuoto mostrato quando manca la foto. */
  segnaposto: string;
  /** Se la foto è stata raddrizzata: da quale originale (e quanto era grande), con quali angoli. Vale finché la foto mostrata è «per». */
  prospettiva?: { per: Id; da: Id; w: number; h: number; angoli: [Punto, Punto, Punto, Punto]; stira: number };
}

export type CategoriaSoggetto = 'persona' | 'animale' | 'oggetto' | 'luogo';

export interface ElSoggetto extends Base {
  tipo: 'soggetto';
  foto: Id;
  maschera: Id | null;
  /** Riquadro della sagoma sulla foto, normalizzato: serve a posizionare nome e azioni. */
  riquadro: Rett | null;
  mascheraVisibile: boolean;
  contorno: Contorno;
  categoria: CategoriaSoggetto;
  descrizione: string;
  stato: string;
}

export type GenereGlifo = 'lettera' | 'freccia' | 'icona' | 'tasto' | 'mouse' | 'forma';
export type AspettoGlifo = 'pieno' | 'anello' | 'pulito' | 'tasto' | 'colore';

export interface Glifo { genere: GenereGlifo; valore: string }

export interface StileGlifo {
  aspetto: AspettoGlifo;
  colore: string;
  coloreSegno: string;
  dimensione: number;
}

export interface Azione {
  id: Id;
  glifo: Glifo;
  testo: string;
  /** Chiave nel dizionario delle azioni: permette di cambiare lingua. */
  verbo: string | null;
  icona: string | null;
}

export type DisposizionePrompt = 'croce' | 'lista' | 'riga' | 'arco';
export type FondoPrompt = 'nessuno' | 'striscia' | 'pennello' | 'nastro' | 'carta' | 'riquadro';

export interface ElPrompt extends Base {
  tipo: 'prompt';
  azioni: Azione[];
  disposizione: DisposizionePrompt;
  glifo: StileGlifo;
  testo: StileTesto;
  fondo: FondoPrompt;
  coloreFondo: string;
  distanza: number;
  lingua: Lingua;
  /** Azione evidenziata (indice), -1 nessuna. */
  attiva: number;
  /** A croce: i tasti che non fanno niente non si vedono, si vedono spenti, oppure chiari come gli altri. */
  altriTasti?: 'nessuno' | 'spenti' | 'chiari';
  /** La freccia che parte dai tasti: dove arriva, rispetto al centro e in unità di pagina. Senza, non si vede. */
  punta?: Punto;
  freccia?: StileFreccia;
}

export type PuntaFreccia = 'aperta' | 'piena' | 'triangolo' | 'punto' | 'cerchio' | 'nessuna';
export type FormaFreccia = 'arco' | 'onda' | 'ricciolo' | 'gomito' | 'uncino';

export interface StileFreccia {
  colore: string;
  spessore: number;
  curva: number;
  punta: PuntaFreccia;
  puntaInizio: PuntaFreccia;
  tratteggio: boolean;
  /** Il percorso; senza, un arco. Vale per le frecce libere. */
  forma?: FormaFreccia;
  /** Segno di gesso, granuloso. */
  gesso?: boolean;
  tremolio: number;
  /** Lunghezza della punta. */
  grandezza: number;
}

export interface ElEtichetta extends Base {
  tipo: 'etichetta';
  testo: string;
  descrizione: string;
  stile: StileTesto;
  stileDescrizione: StileTesto;
  fondo: 'nessuno' | 'nastro' | 'carta' | 'riquadro' | 'pennello';
  coloreFondo: string;
  sottolinea: boolean;
  allinea: Allineamento;
  freccia: StileFreccia;
  frecciaVisibile: boolean;
  /** Punta della freccia, rispetto al centro dell'etichetta e senza rotazione. */
  punta: Punto;
  /** Deformazione prospettica: gradi di inclinazione orizzontale e verticale. */
  prospettiva: { x: number; y: number };
  stato: string;
}

export interface ElTesto extends Base {
  tipo: 'testo';
  testo: string;
  stile: StileTesto;
  allinea: Allineamento;
  /** Larghezza massima prima di andare a capo; 0 = nessun limite. */
  w: number;
  fondo: 'nessuno' | 'riquadro' | 'pennello';
  coloreFondo: string;
  opacitaFondo: number;
}

export interface Battuta {
  id: Id;
  chi: string;
  testo: string;
  colore: string;
  ritratto: Id | null;
  lato: 'sinistra' | 'destra';
}

export type StileDialogo = 'sottotitolo' | 'riquadro' | 'cinema' | 'messaggi';

export interface ElDialogo extends Base {
  tipo: 'dialogo';
  aspetto: StileDialogo;
  battute: Battuta[];
  /** Battuta mostrata; -1 = tutte insieme. */
  attiva: number;
  w: number;
  stile: StileTesto;
  stileNome: StileTesto;
  mostraNome: boolean;
  mostraRitratto: boolean;
  virgolette: boolean;
  allinea: Allineamento;
  coloreFondo: string;
  opacitaFondo: number;
}

export interface Opzione { id: Id; testo: string; nota: string; glifo: Glifo | null; icona: string | null; /** Scena a cui porta, quando si guarda la storia. */ vai?: Id | null; /** Com'è andata: una spunta o una x a mano accanto alla scelta, come alla fine di un capitolo. */ esito?: 'si' | 'no' }

export interface ElScelta extends Base {
  tipo: 'scelta';
  domanda: string;
  opzioni: Opzione[];
  scelta: number;
  disposizione: 'affiancate' | 'lista' | 'croce';
  w: number;
  distanza: number;
  stile: StileTesto;
  stileDomanda: StileTesto;
  glifo: StileGlifo;
  fondo: 'nessuno' | 'striscia' | 'riquadro' | 'pennello';
  coloreFondo: string;
  opacitaFondo: number;
  coloreScelta: string;
  /** Colore della spunta e della x di chi ha un esito. Senza, quelli di serie. */
  coloreSi?: string;
  coloreNo?: string;
}

export interface ElGlifo extends Base { tipo: 'glifo'; glifo: Glifo; stile: StileGlifo }

export interface ElAdesivo extends Base {
  tipo: 'adesivo';
  /** Disegno della libreria (chiave) oppure immagine importata (risorsa). */
  disegno: string | null;
  risorsa: Id | null;
  w: number;
  h: number;
  colore: string;
  spessore: number;
  riempi: string | null;
  /** Un'immagine importata si può fare tutta di un colore: così un disegno nero diventa bianco come gli altri. */
  tinta?: string;
  /** Bordo bianco da adesivo fustellato. */
  bordo: number;
  ombra: number;
}

export type StrumentoDisegno = 'penna' | 'matita' | 'pennarello' | 'evidenziatore' | 'gomma';

export interface Tratto {
  strumento: StrumentoDisegno;
  colore: string;
  spessore: number;
  opacita: number;
  /** x, y, pressione ripetuti; coordinate rispetto al centro dell'elemento. */
  punti: number[];
}

export interface ElDisegno extends Base { tipo: 'disegno'; tratti: Tratto[] }

export interface ElFreccia extends Base {
  tipo: 'freccia';
  /** Estremi rispetto al centro. */
  da: Punto;
  a: Punto;
  stile: StileFreccia;
}

export type TipoCarta = 'strappata' | 'righe' | 'quadretti' | 'foglietto' | 'nastro' | 'liscia' | 'etichetta';

export interface ElNota extends Base {
  tipo: 'nota';
  carta: TipoCarta;
  colore: string;
  testo: string;
  stile: StileTesto;
  allinea: Allineamento;
  w: number;
  h: number;
  nastro: boolean;
  /** Righe di testo che iniziano con «[ ]» o «[x]» diventano caselle. */
  caselle: boolean;
}

export type FormaFumetto = 'parlato' | 'pensiero' | 'grido' | 'didascalia';

export interface ElFumetto extends Base {
  tipo: 'fumetto';
  forma: FormaFumetto;
  testo: string;
  stile: StileTesto;
  w: number;
  h: number;
  coda: Punto;
  colore: string;
  bordo: number;
  coloreBordo: string;
}

export type EffettoOverlay =
  | 'vignetta' | 'grana' | 'luce' | 'polvere' | 'graffi' | 'bande' | 'nebbia' | 'velo'
  | 'riavvolgi' | 'scie' | 'distorsione' | 'particelle' | 'doppia' | 'pellicola' | 'dissolvenza' | 'striscia' | 'bordo' | 'riflesso' | 'pioggia' | 'lampi' | 'neve';

export interface ElOverlay extends Base {
  tipo: 'overlay';
  effetto: EffettoOverlay;
  intensita: number;
  colore: string;
  /** Direzione dell'effetto, in gradi. */
  direzione: number;
  dimensione: number;
}

export type ComponenteHud = 'obiettivo' | 'avviso' | 'spirale' | 'salvataggio' | 'messaggio' | 'indicatore' | 'orario' | 'inventario' | 'datario';

export interface ElHud extends Base {
  tipo: 'hud';
  componente: ComponenteHud;
  testo: string;
  dettaglio: string;
  icona: string;
  stile: StileTesto;
  colore: string;
  /** Avanzamento della spirale o dell'indicatore, 0–1. */
  valore: number;
  w: number;
}

export type VarianteCapitolo = 'minimo' | 'cinema' | 'luogo' | 'diario';

export interface ElCapitolo extends Base {
  tipo: 'capitolo';
  variante: VarianteCapitolo;
  numero: string;
  titolo: string;
  sottotitolo: string;
  dettaglio: string;
  stile: StileTesto;
  stilePiccolo: StileTesto;
  allinea: Allineamento;
  decoro: boolean;
  w: number;
}

export interface ElMirino extends Base {
  tipo: 'mirino';
  w: number;
  h: number;
  colore: string;
  spessore: number;
  griglia: 'nessuna' | 'terzi' | 'aurea' | 'centro';
  fuoco: Punto[];
  iso: string;
  tempo: string;
  diaframma: string;
  zoom: string;
  data: string;
  batteria: number;
  esposizione: number;
  registra: boolean;
  etichetta: string;
  mostra: { angoli: boolean; dati: boolean; esposizione: boolean; data: boolean; zoom: boolean; batteria: boolean };
  aMano: boolean;
}

export interface ElConfronto extends Base {
  tipo: 'confronto';
  prima: Id | null;
  dopo: Id | null;
  w: number;
  h: number;
  disposizione: 'divisa' | 'affiancata' | 'sovrapposta';
  orientamento: 'verticale' | 'orizzontale' | 'diagonale';
  taglio: number;
  etichettaPrima: string;
  etichettaDopo: string;
  stile: StileTesto;
  mostraEtichette: boolean;
  linea: 'sottile' | 'mano' | 'strappo' | 'riavvolgi';
  segni: boolean;
  /** Nei video e nell'anteprima la linea passa da sola dalla prima foto alla seconda. */
  scorre?: boolean;
}

export type Elemento =
  | ElFoto | ElSoggetto | ElPrompt | ElEtichetta | ElTesto | ElDialogo | ElScelta | ElGlifo | ElAdesivo | ElDisegno
  | ElFreccia | ElNota | ElFumetto | ElOverlay | ElHud | ElCapitolo | ElMirino | ElConfronto;

export type TipoElemento = Elemento['tipo'];
export type ElementoDi<T extends TipoElemento> = Extract<Elemento, { tipo: T }>;

// ── Pagine e progetti ───────────────────────────────────────────────────────────────────────────────────────

export type TipoSfondo = 'colore' | 'sfumatura' | 'foto' | 'carta' | 'quaderno' | 'sughero' | 'legno' | 'muro' | 'trasparente';

export interface Sfondo { tipo: TipoSfondo; colore: string; colore2: string; seme: number }

export type Transizione = 'taglio' | 'dissolvenza' | 'nero' | 'bianco' | 'scorri' | 'riavvolgi';

export interface Guida { asse: 'x' | 'y'; pos: number }

/** Come si muove l'inquadratura mentre la scena scorre. */
export type MossaCamera = 'mano' | 'ferma' | 'avvicina' | 'allontana' | 'destra' | 'sinistra' | 'su' | 'giu';
export interface Camera { come: MossaCamera; /** Di quanto, in percento. */ quanto: number }

export interface Pagina {
  id: Id;
  nome: string;
  w: number;
  h: number;
  modo: Modo;
  sfondo: Sfondo;
  elementi: Elemento[];
  guide: Guida[];
  transizione: Transizione;
  /** Secondi in cui la scena resta visibile nell'anteprima. */
  durata: number;
  note: string;
  data: string;
  /** I disegni a mano restano fermi anche nei video. */
  fermi?: boolean;
  /** Pagina di diario nata dalla 1.5.0 in poi: i gruppi si sono rimpiccioliti tutti interi, e tornando indietro si fa il contrario. */
  rigidi?: boolean;
  camera?: Camera;
  /** Da questa scena comincia un capitolo della storia. */
  capitolo?: { titolo: string; descrizione: string };
  /** Che cosa segue, quando non è la scena successiva: un'altra scena, oppure la fine della storia. */
  poi?: Id | 'fine';
}

/** Un suono nella storia. L'inizio si conta dalla scena a cui è legato, così segue la scena quando la si sposta; senza scena, dall'inizio di tutto. */
export interface TracciaAudio {
  id: Id; risorsa: Id; nome: string; genere: 'voce' | 'effetto' | 'musica' | 'ambiente'; scena: Id | null;
  inizio: number; /** Secondi saltati all'inizio del file. */ taglio: number; durata: number; volume: number; entra: number; esce: number; ripeti: boolean;
}

export type TipoProgetto = 'scena' | 'storia' | 'tavola' | 'album' | 'collage' | 'cartolina' | 'muro';

export interface Progetto {
  id: Id;
  schema: number;
  tipo: TipoProgetto;
  titolo: string;
  creato: number;
  modificato: number;
  /** Cresce a ogni salvataggio: serve a riconoscere la versione più recente. */
  revisione: number;
  pagine: Pagina[];
  /** Miniatura della prima pagina (risorsa). */
  miniatura: Id | null;
  preferito: boolean;
  tema: Id;
  lingua: Lingua;
  // Dati facoltativi per la linea del tempo
  data: string;
  luogo: string;
  luogoId: Id | null;
  giocoId: Id | null;
  descrizione: string;
  tag: string[];
  profilo: string;
  /** Messo da parte: non compare più tra i progetti, ma resta nella linea del tempo e nel backup. */
  archiviato?: boolean;
  /** Il nome della cartella in cui sta. Le cartelle non sono una tabella a parte: esistono finché un progetto le nomina. */
  cartella?: string;
  /** Vuoto: in corso. */
  stato?: 'finito' | '';
  audio?: TracciaAudio[];
  /** La stessa foto, due scene: a quale sfida appartiene questo progetto. */
  sfida?: Sfida;
}
/** «mia»: la foto l'ho mandata io. «ricevuta»: qualcuno me l'ha mandata, e la scena tocca a me. «risposta»: la scena di un'altra persona, arrivata con un file. */
export interface Sfida { id: Id; ruolo: 'mia' | 'ricevuta' | 'risposta'; /** Di chi è la scena di questo progetto; vuoto finché non si è firmata. */ chi: string; /** Chi ha lanciato la sfida, se l'ho ricevuta. */ da?: string; messaggio: string }

// ── Risorse ─────────────────────────────────────────────────────────────────────────────────────────────────

export type TipoRisorsa = 'audio' | 'foto' | 'maschera' | 'adesivo' | 'miniatura' | 'font' | 'copertina' | 'istantanea';

export interface Risorsa {
  id: Id;
  tipo: TipoRisorsa;
  nome: string;
  mime: string;
  w: number;
  h: number;
  byte: number;
  creato: number;
  /** Data di scatto letta dai metadati, se c'è: «2026-10-07T18:42» o solo il giorno. La posizione non viene mai letta. */
  scatto: string;
  blob: Blob;
  /** Copia piccola per elenchi e griglie. */
  mini?: Blob;
  /** Quanto dura, se è un suono. */
  secondi?: number;
  /** Un suono fatto dall'app: con questo si può rifare identico, se il file non si apre su un altro dispositivo. */
  ricetta?: string;
  // Messi a mano nella Libreria
  tag?: string[];
  descrizione?: string;
  preferita?: boolean;
  /** Resta anche se nessun progetto la usa. */
  tieni?: boolean;
}

// ── Temi ────────────────────────────────────────────────────────────────────────────────────────────────────

export interface Tema {
  id: Id;
  nome: string;
  fontGioco: string;
  fontDiario: string;
  fontTitoli: string;
  colore: string;
  inchiostro: string;
  accento: string;
  rinforzo: number;
  spaziatura: number;
  glifo: StileGlifo;
  contorno: Contorno;
  freccia: StileFreccia;
  fondoPrompt: FondoPrompt;
  fondoEtichetta: ElEtichetta['fondo'];
  coloreFondo: string;
  dialogo: StileDialogo;
}

// ── Esportazione ────────────────────────────────────────────────────────────────────────────────────────────

export type FormatoFile = 'png' | 'jpeg' | 'pdf' | 'video';

export type Foglio = 'a4' | 'a3' | 'a5' | 'lettera' | 'foto10' | 'foto13' | 'foto20' | 'quadrata' | 'fumetto';
export interface Stampa { foglio: Foglio; /** Punti per pollice. */ punti: number; /** Bordo vuoto attorno, in millimetri. */ margine: number }

export interface ProfiloEsportazione {
  id: Id;
  nome: string;
  /** 0 = dimensioni originali della pagina. */
  w: number;
  h: number;
  /** Come si adatta la pagina se le proporzioni sono diverse. */
  adatta: 'contieni' | 'riempi' | 'originale';
  colore: string;
  formato: FormatoFile;
  qualita: number;
  personale: boolean;
  /** Un foglio da stampare: le misure in pixel si calcolano da qui, girate come la pagina. */
  stampa?: Stampa;
}
