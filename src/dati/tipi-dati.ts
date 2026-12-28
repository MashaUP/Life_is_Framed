// Dati che non sono composizioni grafiche: diario, ricordi, luoghi, collezione, libreria personale.
import type { Contorno, Cornice, Elemento, Id, Pagina, ProfiloEsportazione, Regolazioni, StileFreccia, StileGlifo, StileTesto, Tema, Lingua, Azione, CategoriaSoggetto, DisposizionePrompt, FondoPrompt, ElEtichetta, TipoElemento } from '../nucleo/tipi.ts';

// ── Diario e ricordi ────────────────────────────────────────────────────────────────────────────────────────

export interface FoglioDiario { id: Id; testo: string; foto: Id[] }
export interface VoceDiario {
  id: Id; titolo: string; /** AAAA-MM-GG */ data: string; fogli: FoglioDiario[]; luogo: string; luogoId: Id | null; tag: string[]; umore: string; decoro: string;
  giocoId: Id | null; progettoId: Id | null; preferito: boolean; creato: number; modificato: number;
}
/** Ricordo nella linea del tempo che non nasce da un progetto o dal diario. */
export interface Ricordo { id: Id; titolo: string; data: string; luogo: string; luogoId: Id | null; descrizione: string; foto: Id[]; note: string; tag: string[]; giocoId: Id | null; creato: number; modificato: number; /** Come ci si sentiva, con le parole di chi scrive. */ umore?: string; progettoId?: Id | null }

export interface Luogo {
  id: Id; nome: string; descrizione: string; paese: string; citta: string; lat: number | null; lon: number | null; foto: Id[]; visitato: string; note: string; tag: string[]; preferito: boolean; raccolta: string; creato: number; modificato: number;
  /** Tutte le volte che ci si è stati. «visitato» resta l'ultima, per chi apre il backup con una versione precedente. */ visite?: string[];
}

export interface Sfida { id: Id; titolo: string; descrizione: string; icona: string; personale: boolean }
export interface SfidaFatta { id: Id; fatta: boolean; quando: number; progettoId: Id | null; note: string }

// ── Collezione ──────────────────────────────────────────────────────────────────────────────────────────────

export interface Franchise { id: Id; nome: string; descrizione: string; colore: string; predefinito: string | null; creato: number; modificato: number }

export type TipoVoce = 'principale' | 'prequel' | 'spinoff' | 'espansione' | 'raccolta' | 'remaster' | 'altro';
export type StatoGioco = 'non-iniziato' | 'in-corso' | 'giocato' | 'completato' | 'completato-100' | 'abbandonato' | 'in-pausa';
export type Formato = 'fisico' | 'digitale';

export interface Progresso { stato: StatoGioco; inizio: string; fine: string; ultima: string; note: string }

export interface Gioco {
  id: Id; franchiseId: Id; titolo: string; tipo: TipoVoce; /** Gioco a cui appartiene un'espansione o un'edizione. */ madreId: Id | null;
  /** Data, anche parziale: AAAA, AAAA-MM o AAAA-MM-GG. */
  uscita: string; descrizione: string; sviluppatore: string; editore: string; piattaforme: string[]; copertina: Id | null; categorie: string[]; campi: { nome: string; valore: string }[];
  progresso: Progresso; /** 0 = senza voto, altrimenti 0,5–5. */ voto: number; recensione: string; note: string; personaggi: string[]; luoghi: string[]; momenti: string[]; foto: Id[]; schermate: Id[];
  desiderato: boolean; vuoleGiocare: boolean; /** Chiave del catalogo di partenza, per aggiornarlo senza toccare i dati personali. */ predefinito: string | null; creato: number; modificato: number;
}

export interface Copia {
  id: Id; giocoId: Id; formato: Formato; piattaforma: string; negozio: string; edizione: string; acquisto: string; prezzo: number | null; valuta: string; note: string; creato: number; modificato: number;
}

export interface RicordoGioco {
  id: Id; giocoId: Id | null; tipo: 'prima-volta' | 'scena' | 'personaggio' | 'momento' | 'impressione' | 'compagnia' | 'perche' | 'altro'; titolo: string; testo: string; data: string; conChi: string; note: string; tag: string[]; voto: number; foto: Id[]; creato: number; modificato: number;
}

// ── Libreria personale ──────────────────────────────────────────────────────────────────────────────────────

export interface ModelloInterazione { categoria: CategoriaSoggetto; nome: string; descrizione: string; azioni: Azione[]; disposizione: DisposizionePrompt; lingua: Lingua; contorno: Contorno; glifo: StileGlifo }

/** Stile copiato da un elemento: ogni parte è facoltativa, così si incolla solo ciò che serve. */
export interface StileCopiato {
  contorno?: Contorno; testo?: StileTesto; testo2?: StileTesto; glifo?: StileGlifo; freccia?: StileFreccia; regolazioni?: Regolazioni;
  prompt?: { disposizione: DisposizionePrompt; fondo: FondoPrompt; coloreFondo: string; distanza: number };
  etichetta?: { fondo: ElEtichetta['fondo']; coloreFondo: string; sottolinea: boolean };
  cornice?: Cornice;
  /** Proprietà che hanno senso solo su elementi dello stesso tipo. */
  aspetto?: { tipo: TipoElemento; valori: Record<string, unknown> };
  trasforma?: { rot: number; scala: number; opacita: number };
}

export type TipoVoceLibreria = 'adesivo' | 'interazione' | 'stile' | 'tema' | 'modello' | 'preset' | 'font' | 'componente' | 'raccolta' | 'profilo';
interface VoceBase { id: Id; nome: string; creato: number; modificato: number; tag?: string[]; preferita?: boolean }
export type VoceLibreria = VoceBase & (
  | { tipo: 'adesivo'; dati: { risorsa: Id; w: number; h: number } }
  | { tipo: 'interazione'; dati: ModelloInterazione }
  | { tipo: 'stile'; dati: StileCopiato }
  | { tipo: 'tema'; dati: Tema }
  | { tipo: 'modello'; dati: { pagine: Pagina[]; tipoProgetto: string; tema: Id }; miniatura: Id | null }
  | { tipo: 'preset'; dati: Partial<Regolazioni> }
  | { tipo: 'font'; dati: { risorsa: Id; chiave: string } }
  | { tipo: 'componente'; dati: { elementi: Elemento[] } }
  | { tipo: 'raccolta'; dati: { voci: string[] } }
  | { tipo: 'profilo'; dati: ProfiloEsportazione }
);

// ── Preferenze ──────────────────────────────────────────────────────────────────────────────────────────────

/** L'assistente: quanto fa da solo, che cosa può toccare, chi scrive i testi. */
export interface PreferenzeAssistente {
  acceso: boolean; /** 1 = consiglia, 2 = prepara e mostra, 3 = fa subito ciò che si può annullare. */ livello: 1 | 2 | 3;
  permessi: { scena: boolean; bozze: boolean; ordine: boolean; testi: boolean };
  /** Il motore che scrive: vuoto = nessuno, bastano le parole chiave e le frasi dell'app. */ motore: '' | 'browser' | 'ollama' | 'server'; modello: string; indirizzo: string;
  /** Usa il motore anche per capire le richieste, non solo quando le parole chiave non bastano. */ capisce: boolean; /** Con un motore esterno mostra il testo e chiede, ogni volta. */ chiede: boolean; /** Richieste al giorno, al massimo. */ tetto: number; /** Tiene l'elenco di ciò che ha fatto. */ ricorda: boolean;
}

export interface Preferenze {
  tema: Id; lingua: Lingua; /** Preferiti della libreria: «tipo:chiave». */ preferiti: string[]; recenti: string[]; coloriRecenti: string[];
  scorciatoie: Record<string, string>; aggancia: boolean; guide: boolean; righelli: boolean; ai: boolean; /** Tiene a mente i nomi corretti a mano, per ritrovarli in altre foto. */ nomiMiei: boolean; rete: boolean; /** Solo nell'app Android: una copia dei dati fuori dalla WebView. */ secondaCopia: boolean; animazioni: boolean; manoSinistra: boolean;
  mostraSostegno: boolean; profilo: string; qualita: number; benvenuto: boolean; ultimoProgetto: { id: Id; pagina: number; chiuso: boolean; quando: number } | null; catalogo: number; ultimoBackup: number;
  /** Quanto stanno larghi testi, comandi e schede. */ densita: 'compatta' | 'standard' | 'spaziosa'; /** Colonna di navigazione con le sole icone. */ barraStretta: boolean;
  /** I riquadri della Home: in che ordine, e quali non si mostrano. */ home: { ordine: string[]; spenti: string[] };
  /** Le lezioni finite, le spiegazioni già viste, e se non se ne vogliono più. */ impara: { fatti: string[]; visti: string[]; spento: boolean };
  /** Copertine, libreria con la scheda accanto, scaffale, catalogo. */ vistaCollezione: 'griglia' | 'libreria' | 'scaffale' | 'catalogo'; gruppiCollezione: 'serie' | 'stato' | 'piattaforma' | 'niente'; /** Larghezza delle copertine in pixel; 0 = la decide lo schermo. */ latoCopertine: number; /** Come si compone da sola una scena: quanti soggetti, nomi, azioni. */ scena: { quanti: number; nomi: boolean; azioni: number }; assistente: PreferenzeAssistente; ordineCollezione: { per: 'titolo' | 'uscita' | 'acquisto' | 'completamento' | 'voto' | 'modifica'; crescente: boolean };
}
