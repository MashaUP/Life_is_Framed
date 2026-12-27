// La bozza: tutto ciò che una richiesta cambierebbe, tenuto da parte finché non si dice di sì. Gli strumenti scrivono solo qui.
import type { Modifica } from '../dati/db.ts';
import type { Personaggio } from '../dati/personaggi.ts';
import type { Ricordo, VoceDiario } from '../dati/tipi-dati.ts';
import type { Id, Pagina, Progetto, TipoProgetto } from '../nucleo/tipi.ts';
import type { FotoScelta } from '../modelli/pagine.ts';
import type { Origine, Proposta } from './frasi.ts';

/** Una riga che spiega qualcosa: ciò che si è trovato, da dove viene un testo, che cosa non si è potuto fare. */
export interface Nota { testo: string; origine?: Origine; colori?: string[]; avverte?: true }
export type TipoTrovata = 'modello' | 'progetto' | 'ricordo' | 'diario' | 'gioco' | 'foto' | 'pezzo' | 'luogo' | 'ricordo-gioco';
export interface Trovata { tipo: TipoTrovata; id: string; titolo: string; sotto: string; foto?: Id | null; /** Dove porta. */ vai?: string }
/** Una modifica all'archivio, da accettare o scartare una per una. */
export interface Cambio { id: string; titolo: string; che: string; mod: readonly Modifica[]; acceso: boolean; /** Non si torna indietro da sola: chiede sempre conferma. */ definitiva?: true }
export type GenereTesto = 'titolo' | 'didascalia' | 'descrizione' | 'dialogo' | 'scelta';
export interface Proposte { che: GenereTesto; voci: (Proposta & { opzioni?: string[] })[]; scelta: number }

export interface Bozza {
  /** «aperta» = la pagina davanti, «nuovo» = pagine che ancora non esistono, «niente» = si guarda e basta. */
  come: 'aperta' | 'nuovo' | 'niente';
  /** Con «aperta»: le pagine sono tutte quelle del progetto, non solo quella davanti. */
  tutte: boolean;
  /** I passi sulla scena valgono per tutte le pagine, non solo per quella davanti. */
  ovunque: boolean;
  pagine: Pagina[];
  /** Dati del progetto da cambiare: titolo, luogo, data, lingua. */
  progetto: Partial<Pick<Progetto, 'titolo' | 'luogo' | 'data' | 'lingua'>> | null;
  /** Suoni dell'app da aggiungere: il file si prepara solo quando si applica. */
  suoni: { ricetta: string; volume: number }[];
  /** Volume nuovo per i suoni che ci sono già, da 0 a 1. */
  volume: number | null;
  /** Via tutti i suoni che c'erano. */
  zitto: boolean;
  personaggio: Personaggio | null;
  tema: Id | null;
  nuovo: { tipo: TipoProgetto; dati: Partial<Progetto> } | null;
  ricordo: Ricordo | null;
  /** Una pagina nuova del diario. */
  voce: VoceDiario | null;
  varianti: { nome: string; pagina: Pagina }[];
  variante: number;
  cambi: Cambio[];
  trovate: Trovata[];
  /** Titolo dell'elenco di ciò che si è trovato. */
  elenco: string;
  proposte: Proposte | null;
  note: Nota[];
  vai: string | null;
  /** Dove si vede il risultato, una volta applicato. */
  dopo: string | null;
  /** Le foto da portare in un modello proposto. */
  foto: FotoAi[];
  comando: 'annulla' | 'esporta' | 'aiuto' | 'pulizia' | null;
  formato: string;
  /** I soggetti scelti dai passi già fatti: i successivi lavorano su di loro. */
  suoi: Id[];
  /** Il passo prima ha scelto un soggetto: il prossimo si aggiunge, non lo sostituisce. */
  altri: boolean;
}
export const bozzaVuota = (): Bozza => ({ come: 'niente', tutte: false, ovunque: false, progetto: null, suoni: [], volume: null, zitto: false, personaggio: null, voce: null, pagine: [], tema: null, nuovo: null, ricordo: null, varianti: [], variante: 0, cambi: [], trovate: [], elenco: '', proposte: null, note: [], vai: null, dopo: null, foto: [], comando: null, formato: '', suoi: [], altri: false });
/** Una foto con cui lavorare, con la sua data se il file la dice. */
export type FotoAi = FotoScelta & { scatto?: string };
/** Vero se c'è qualcosa da applicare; altrimenti è solo una risposta. */
export const daApplicare = (b: Bozza): boolean => b.come !== 'niente' || !!b.ricordo || !!b.voce || !!b.personaggio || b.varianti.length > 0 || b.cambi.length > 0 || !!b.proposte;
