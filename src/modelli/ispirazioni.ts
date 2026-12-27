// Le idee della Home. Partono tutte da qualcosa che c'è già nell'app: un modello, una richiesta all'assistente, un'altra pagina. Nessuna ha bisogno della rete.
import type { Passo } from '../ai/capisci.ts';

export interface Ispirazione { chiave: string; titolo: string; testo: string; disegno: string; /** Apre un modello. */ modello?: string; /** Chiede all'assistente, con le foto che si scelgono. */ chiedi?: { frase: string; passi: readonly Passo[]; piu?: true }; vai?: string }
const p = (strumento: string, valori: Record<string, unknown> = {}): Passo => ({ strumento, valori });

export const ISPIRAZIONI: readonly Ispirazione[] = [
  { chiave: 'schermata', titolo: 'E se fosse un gioco?', testo: 'Prendi una foto qualunque e falla diventare una schermata da esplorare.', disegno: 'joypad', chiedi: { frase: 'Rendi questa foto una schermata di gioco', passi: [p('modo', { modo: 'gioco' }), p('scena'), p('atmosfera', { quale: 'autunno' }), p('interfaccia', { pezzi: ['obiettivo'] })] } },
  { chiave: 'due', titolo: 'Quello che non si sono detti', testo: 'Due persone, poche battute. La cosa importante resta fuori.', disegno: 'fumetto', modello: 'conversazione' },
  { chiave: 'oggi', titolo: 'La pagina di oggi', testo: 'Tre foto, un pezzo di nastro e una frase storta.', disegno: 'quaderno', modello: 'scrapbook' },
  { chiave: 'primo-gioco', titolo: 'Il gioco che ti è rimasto addosso', testo: 'Scrivi dov’eri quando l’hai finito e che cosa hai fatto dopo.', disegno: 'cuffie', vai: '/diario/giochi' },
  { chiave: 'prima-dopo', titolo: 'Com’era, com’è', testo: 'Lo stesso posto in due momenti, divisi da una linea tracciata a mano.', disegno: 'riavvolgi', modello: 'confronto-divisa' },
  { chiave: 'tre-foto', titolo: 'Tre foto bastano', testo: 'Sceglile e basta: l’ordine, il titolo e i passaggi li prepara l’assistente.', disegno: 'ciak', chiedi: { frase: 'Trasforma queste foto in una storia', passi: [p('crea', { che: 'storia' })], piu: true } },
  { chiave: 'notte', titolo: 'Fai scendere la notte', testo: 'Una foto di giorno, il buio intorno, una luce accesa da qualche parte.', disegno: 'luna', chiedi: { frase: 'Fai diventare notte questa foto', passi: [p('atmosfera', { quale: 'notte' }), p('effetto', { quali: ['luce'] })] } },
  { chiave: 'oggetti', titolo: 'Cinque cose sulla scrivania', testo: 'Dai un nome e un’azione a ciò che hai davanti adesso.', disegno: 'lente', modello: 'esplora' },
  { chiave: 'titoli', titolo: 'Titoli di testa', testo: 'La tua settimana, ma con le bande nere e la musica che parte.', disegno: 'cinepresa', modello: 'capitolo-cinema' },
  { chiave: 'vignette', titolo: 'Quattro vignette e un finale', testo: 'Una cosa piccola che è andata storta, raccontata come si deve.', disegno: 'ghirigoro', modello: 'fumetto-4' },
  { chiave: 'lettera', titolo: 'Una lettera da non spedire', testo: 'La foto a sinistra, a destra quello che avresti voluto scrivere.', disegno: 'lettera', modello: 'biglietto' },
  { chiave: 'muro', titolo: 'Il muro sopra il letto', testo: 'Gesso, istantanee e disegni attaccati dove capita.', disegno: 'istantanea', modello: 'muro-gesso' },
  { chiave: 'playlist', titolo: 'La colonna sonora di questo mese', testo: 'Cinque canzoni, una copertina, le cuffie disegnate accanto.', disegno: 'cassetta', modello: 'scrapbook-playlist' },
  { chiave: 'campo', titolo: 'Diario di campo', testo: 'Una passeggiata raccontata da chi si ferma a guardare le foglie.', disegno: 'foglia', modello: 'scrapbook-bosco' },
  { chiave: 'filmino', titolo: 'Filmino delle vacanze', testo: 'Il punto rosso, lo zoom al massimo e nessuno che sa di essere ripreso.', disegno: 'rullino', modello: 'mirino-video' },
  { chiave: 'cielo', titolo: 'Unisci i puntini', testo: 'Una notte, qualche costellazione inventata e il titolo sotto le stelle.', disegno: 'costellazione', modello: 'cielo-disegnato' },
  { chiave: 'viaggio', titolo: 'Il viaggio, tappa per tappa', testo: 'Mappe, biglietti e le foto che di solito restano nel telefono.', disegno: 'mappa', modello: 'album-viaggio' },
  { chiave: 'indietro', titolo: 'Torna indietro di un minuto', testo: 'Il momento prima e il momento dopo, separati da un lampo.', disegno: 'spirale', modello: 'confronto-riavvolgi' },
  { chiave: 'stili', titolo: 'La stessa foto, tre volte', testo: 'Tre stili diversi da confrontare. Tieni quello che ti somiglia.', disegno: 'cerchi', chiedi: { frase: 'Prepara tre stili diversi per questa foto', passi: [p('varianti', { quante: 3 })] } },
  { chiave: 'moodboard', titolo: 'Raccogli prima di fare', testo: 'Colori, foto, frasi: mettile su una tavola e lascia che si parlino.', disegno: 'graffetta', vai: '/libreria/moodboard' },
  { chiave: 'finale', titolo: 'Fine del capitolo', testo: 'Le scelte che hai fatto, una sotto l’altra. Anche quelle piccole.', disegno: 'spunta', modello: 'capitolo-fine' },
];
/** Tre idee alla volta. Cambiano ogni giorno, non a ogni apertura; «Altre idee» va avanti senza ripetersi. */
export function ideeDi(giorno: Date, salta = 0, quante = 3): Ispirazione[] { const g = Math.floor((Date.UTC(giorno.getFullYear(), giorno.getMonth(), giorno.getDate()) - Date.UTC(giorno.getFullYear(), 0, 0)) / 86_400_000), n = ISPIRAZIONI.length; return Array.from({ length: quante }, (_, i) => ISPIRAZIONI[((g * 5 + salta) * quante + i * 1) % n]!).filter((x, i, l) => l.indexOf(x) === i); }
