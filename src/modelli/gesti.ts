// Tutti i gesti dell'app, in un elenco solo: che cosa fanno, dove, e quale pulsante fa la stessa cosa. La pagina «Con le dita» e la prova «ogni gesto ha il suo pulsante» leggono da qui.
// Aggiungere un gesto senza dire il suo pulsante non si può: «invece» è obbligatorio (docs/DESIGN.md).
import type { PreferenzeGesti } from '../dati/tipi-dati.ts';

/** Il disegno: quante dita, e come si muovono. */
export type SegnoGesto = 'tocco' | 'doppio' | 'lungo' | 'due' | 'tre' | 'pizzico' | 'gira' | 'lati' | 'sinistra' | 'su' | 'porta';
export interface Gesto { chiave: string; dove: 'scena' | 'comandi' | 'elenchi' | 'storie'; segno: SegnoGesto; nome: string; fa: string; /** Che cosa si tocca per fare la stessa cosa senza il gesto. */ invece: string; /** L'interruttore che lo spegne. */ spegne?: keyof Omit<PreferenzeGesti, 'attesa'> }

export const DOVE_GESTI: Record<Gesto['dove'], string> = { scena: 'Sulla scena', comandi: 'Sui comandi', elenchi: 'Negli elenchi', storie: 'Mentre guardi una storia' };
export const GESTI: readonly Gesto[] = [
  { chiave: 'annulla', dove: 'scena', segno: 'due', nome: 'Un colpetto con due dita', fa: 'Annulla l’ultimo passo.', invece: '«Annulla» in alto.', spegne: 'dita' },
  { chiave: 'ripeti', dove: 'scena', segno: 'tre', nome: 'Un colpetto con tre dita', fa: 'Rimette il passo annullato.', invece: '«Ripeti» in alto.', spegne: 'dita' },
  { chiave: 'pizzico', dove: 'scena', segno: 'pizzico', nome: 'Due dita che si aprono', fa: 'Avvicinano la scena. Sull’elemento scelto lo ingrandiscono e lo girano.', invece: '«Avvicina» e «Allontana» sotto la scena; grandezza e rotazione tra le proprietà.' },
  { chiave: 'doppio', dove: 'scena', segno: 'doppio', nome: 'Due tocchi sulla foto', fa: 'La avvicinano lì dove tocchi; altri due la rimettono intera.', invece: '«Avvicina» e «Adatta» sotto la scena.', spegne: 'ingrandisci' },
  { chiave: 'scrivi', dove: 'scena', segno: 'doppio', nome: 'Due tocchi su un elemento', fa: 'Aprono le sue proprietà, o la tastiera se è un testo.', invece: 'Un tocco, e poi «Modifica» nella barra.' },
  { chiave: 'originale', dove: 'scena', segno: 'lungo', nome: 'Tenere premuta la foto', fa: 'Mostra l’originale finché non alzi il dito.', invece: '«Vedi la foto originale» nel menu.', spegne: 'lungo' },
  { chiave: 'menu', dove: 'scena', segno: 'lungo', nome: 'Tenere premuto un elemento', fa: 'Apre il suo menu: duplica, blocca, porta davanti, elimina.', invece: '«Altro» nella barra sotto la scena.', spegne: 'lungo' },
  { chiave: 'cestino', dove: 'scena', segno: 'porta', nome: 'Trascinare in fondo', fa: 'Un elemento portato sul cestino sparisce.', invece: '«Elimina» nella barra.' },
  { chiave: 'regola', dove: 'scena', segno: 'lati', nome: 'Scorrere sulla foto', fa: 'Con «Regola scorrendo»: di lato cambia il valore, in su e in giù quale.', invece: 'I cursori di Atmosfera.' },
  { chiave: 'foglio', dove: 'comandi', segno: 'su', nome: 'Trascinare il pannello', fa: 'Tre altezze, e giù del tutto lo chiude. Vicino al bordo la scena resta in vista.', invece: 'Un tocco sulla maniglia passa da un’altezza all’altra; la crocetta chiude.' },
  { chiave: 'pezzo', dove: 'comandi', segno: 'porta', nome: 'Tenere premuto un pezzo', fa: 'Lo stacca dal cassetto: portalo dove vuoi sulla scena.', invece: 'Un tocco lo mette da solo in un posto libero.' },
  { chiave: 'prova', dove: 'comandi', segno: 'lungo', nome: 'Tenere premuta un’atmosfera o un contorno', fa: 'Lo prova sulla foto finché non alzi il dito.', invece: 'Un tocco lo mette, «Annulla» lo toglie.', spegne: 'lungo' },
  { chiave: 'storia', dove: 'comandi', segno: 'lungo', nome: 'Tenere premuto «Annulla»', fa: 'Apre il nastro dei passi: scorri e torni a un punto qualsiasi.', invece: '«Passi fatti» nel menu.', spegne: 'lungo' },
  { chiave: 'esporta', dove: 'comandi', segno: 'lungo', nome: 'Tenere premuto «Esporta»', fa: 'Rifà l’ultima esportazione con le stesse scelte.', invece: '«Come l’ultima volta» nella finestra Esporta.', spegne: 'lungo' },
  { chiave: 'nome', dove: 'comandi', segno: 'lungo', nome: 'Tenere premuta un’icona', fa: 'Dice come si chiama, senza farla.', invece: 'I nomi scritti nei menu.', spegne: 'lungo' },
  { chiave: 'pagine', dove: 'comandi', segno: 'porta', nome: 'Tenere premuta una scena della striscia', fa: 'La sposta in un altro punto della storia.', invece: '«Sposta prima» e «Sposta dopo» nel suo menu.' },
  { chiave: 'assistente', dove: 'comandi', segno: 'porta', nome: 'Trascinare il pulsante dell’assistente', fa: 'Lo mette dove non copre niente.', invece: 'La scelta qui sopra.' },
  { chiave: 'tempo', dove: 'comandi', segno: 'pizzico', nome: 'Due dita sulla linea del tempo', fa: 'Nel Montaggio la allargano e la stringono.', invece: '«Ingrandisci il tempo» e «Rimpicciolisci il tempo».' },
  { chiave: 'avviso', dove: 'elenchi', segno: 'lati', nome: 'Buttare via un avviso', fa: 'Di lato o in giù. Ciò che dice resta fatto.', invece: 'La crocetta, o aspettare.' },
  { chiave: 'scegli', dove: 'elenchi', segno: 'lungo', nome: 'Tenere premuta una scheda', fa: 'Comincia a sceglierne tante insieme.', invece: '«Seleziona».', spegne: 'lungo' },
  { chiave: 'riga', dove: 'elenchi', segno: 'sinistra', nome: 'Scorrere una riga', fa: 'Scopre i suoi pulsanti. A sinistra «Elimina», a destra il resto: non fa niente finché non li tocchi.', invece: 'Il cestino e i tre puntini sulla riga.', spegne: 'scorri' },
  { chiave: 'colonne', dove: 'elenchi', segno: 'pizzico', nome: 'Due dita su una griglia', fa: 'Due, tre o cinque colonne.', invece: '«Grandi», «Medie», «Piccole» sotto «Filtri».' },
  { chiave: 'mese', dove: 'elenchi', segno: 'lati', nome: 'Scorrere il calendario', fa: 'Passa al mese prima o dopo.', invece: 'Le frecce accanto al nome del mese.', spegne: 'scorri' },
  { chiave: 'carte', dove: 'elenchi', segno: 'lati', nome: 'Scegliere le foto a carte', fa: 'In «Più foto»: a destra la tieni, a sinistra la salti.', invece: '«Tieni» e «Salta».' },
  { chiave: 'bordi', dove: 'storie', segno: 'tocco', nome: 'Toccare i bordi', fa: 'A destra la scena dopo, a sinistra quella prima.', invece: 'Le frecce in basso.' },
  { chiave: 'ferma', dove: 'storie', segno: 'lungo', nome: 'Tenere premuto', fa: 'Ferma la storia finché non alzi il dito.', invece: 'Il pulsante di pausa.' },
  { chiave: 'barra', dove: 'storie', segno: 'lati', nome: 'Trascinare sulla barra', fa: 'La storia scorre avanti e indietro.', invece: 'Le frecce in basso, scena per scena.' },
  { chiave: 'chiudi', dove: 'storie', segno: 'su', nome: 'Trascinare in giù', fa: 'Chiude l’anteprima.', invece: 'La crocetta in alto.' },
];
