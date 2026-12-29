// Le lezioni e le spiegazioni della prima volta. Le lezioni si fanno sull'app vera: ogni passo indica un comando e va avanti da solo quando lo si usa.
import type { Pagina } from '../../nucleo/tipi.ts';
import { soggetti } from '../../modelli/operazioni.ts';
import { paginaDaFoto } from '../../modelli/pagine.ts';
import { t } from '../../nucleo/lingue.ts';
import { assistenteAperto } from '../assistente/porta.ts';
import { editoreAperto } from '../aperto.ts';
import { apriEsempio } from '../esempi.ts';
import { crea } from '../nuovi.ts';
import { leggi } from '../percorso.ts';

export interface Passo {
  /** Pagina in cui deve stare chi segue: ci si va da soli. */ vai?: string;
  /** Selettore del comando da indicare; il primo che si vede. Senza, la spiegazione sta al centro. */ dove?: string;
  testo: string;
  /** Vero quando il passo è fatto. Senza, si va avanti con il pulsante. */ quando?: () => boolean;
}
export interface Guida { chiave: string; titolo: string; descrizione: string; disegno: string; /** Prepara una scena di prova con la foto d'esempio. */ prova?: () => Promise<unknown>; passi: readonly Passo[] }

const pagina = (): Pagina | null => editoreAperto()?.pagina ?? null, cassetto = (v: string) => (): boolean => editoreAperto()?.stato.cassetto === v, ha = (tipo: string, quanti = 1) => (): boolean => (pagina()?.elementi.filter((e) => e.tipo === tipo).length ?? 0) >= quanti, finestra = (nome: string) => (): boolean => !!document.querySelector(`dialog[open][data-nome="${nome}"]`), aperto = (): boolean => !!editoreAperto(), qui = (r: RegExp) => (): boolean => r.test(leggi());
const fotoSola = (): Promise<unknown> => crea('scena', [paginaDaFoto({ id: 'demo:procione', w: 1024, h: 768 })], { titolo: t('Prova') }), conSoggetto = (): Promise<unknown> => apriEsempio('procione');
/** Il contorno del primo soggetto com'era all'inizio della lezione. */
let contornoPrima = '';
/** «Con le dita»: quanti elementi c'erano, a che ingrandimento, e se l'originale si è visto. */
const dita = { elementi: 0, zoom: 0, visto: false }; const elementi = (): number => pagina()?.elementi.length ?? 0;
const contorno = (): string => { const s = pagina() && soggetti(pagina()!)[0]; return s ? JSON.stringify(s.contorno) : ''; };

export const GUIDE: readonly Guida[] = [
  { chiave: 'importare', titolo: 'Portare dentro una foto', descrizione: 'Da dove si comincia, e dove finisce la foto.', disegno: 'istantanea', passi: [
    { vai: '/', dove: '.benvenuto .p.primo', testo: 'Tocca qui e scegli una foto. Vanno bene JPG, PNG e WebP, anche più d’una insieme.', quando: aperto },
    { dove: '.tela-pagina', testo: 'Eccola. Resta su questo dispositivo, e l’originale nella tua galleria non si tocca.' },
    { dove: '.stato-salva', testo: 'Non c’è un pulsante per salvare: ogni modifica si salva da sola, e qui vedi quando è successo.' } ] },
  { chiave: 'soggetto', titolo: 'Scegliere un soggetto', descrizione: 'Un riquadro intorno, e il bordo si trova da solo.', disegno: 'lente', prova: fotoSola, passi: [
    { dove: '[data-cassetto="soggetti"]', testo: 'Apri «Seleziona»: serve a dire all’app chi è il protagonista.', quando: cassetto('soggetti') },
    { dove: '.tela-pagina', testo: 'Trascina un riquadro intorno al procione, senza badare alla precisione.', quando: () => !!pagina() && soggetti(pagina()!).some((s) => !!s.maschera) },
    { dove: '.cassetto, .barra-strumento', testo: 'Se manca un pezzo usa «Sì, questo» e passaci sopra. Se ce n’è uno di troppo, «No, questo».' } ] },
  { chiave: 'contorno', titolo: 'Disegnare il contorno', descrizione: 'Gesso, schizzo, doppio: il segno intorno alle cose.', disegno: 'cerchi', prova: () => conSoggetto().then(() => { contornoPrima = ''; }), passi: [
    { dove: '.tela-pagina', testo: 'Tocca il procione: compaiono le sue proprietà.', quando: () => { const e = editoreAperto(), si = !!e && e.sceltiEl.some((x) => x.tipo === 'soggetto'); if (si) contornoPrima ||= contorno(); return si; } },
    { dove: '.proprieta, .foglio-basso', testo: 'Qui cambi tratto, spessore, colore e bagliore. Provane uno.', quando: () => !!contornoPrima && contorno() !== contornoPrima },
    { dove: '[data-guida="annulla"], .stato-salva', testo: 'Non ti piace? Si torna indietro quanto vuoi. La foto sotto non è mai cambiata.' } ] },
  { chiave: 'dita', titolo: 'Con le dita', descrizione: 'Tenere premuto, due dita, tre dita: i gesti che fanno risparmiare tempo. Sul telefono o sul tablet.', disegno: 'mano', prova: () => conSoggetto().then(() => { dita.elementi = 0; dita.zoom = 0; dita.visto = false; }), passi: [
    { dove: '.tela-pagina', testo: 'Tieni premuto sullo sfondo della foto: si vede l’originale, finché non alzi il dito.', quando: () => { const s = editoreAperto()?.stato; if (s?.confronto) dita.visto = true; return dita.visto && !s?.confronto; } },
    { dove: '.tela-pagina', testo: 'Adesso tieni premuto sul procione. Si apre il suo menu: tocca «Elimina».', quando: () => { dita.elementi ||= elementi(); return elementi() > 0 && elementi() < dita.elementi; } },
    { dove: '.tela-pagina', testo: 'Un colpetto con due dita, e torna. Con tre dita si rifà quello che hai annullato.', quando: () => elementi() >= dita.elementi },
    { dove: '.tela-pagina', testo: 'Allarga due dita per avvicinarti. Due tocchi veloci rimettono la scena intera.', quando: () => { const z = editoreAperto()?.stato.vista.zoom ?? 0; dita.zoom ||= z; return !!z && Math.abs(z / dita.zoom - 1) > 0.12; } },
    { testo: 'Tutti i gesti, con il loro disegno, stanno in Impostazioni › Con le dita. Lì si spengono, e si sceglie quanto tenere premuto.' } ] },
  { chiave: 'hud', titolo: 'Aggiungere un pezzo di gioco', descrizione: 'Un obiettivo, un messaggio, l’ora: l’interfaccia sopra la foto.', disegno: 'joypad', prova: conSoggetto, passi: [
    { dove: '[data-cassetto="interfaccia"]', testo: 'Apri «Interfaccia».', quando: cassetto('interfaccia') },
    { dove: '.cassetto .pezzi, .cassetto', testo: 'Tocca un pezzo per metterlo sulla scena. L’obiettivo è quello che funziona quasi sempre.', quando: ha('hud') },
    { dove: '.tela-pagina', testo: 'Fai doppio clic sul testo per scriverlo tu, e trascinalo dove non copre niente.' } ] },
  { chiave: 'scena', titolo: 'Montare una scena', descrizione: 'Si parte da un modello già finito e si cambia tutto.', disegno: 'ciak', passi: [
    { vai: '/studio', dove: '.modelli .modello', testo: 'Ogni riquadro è una scena già montata. Toccane una.', quando: () => finestra('modello')() || aperto() },
    { dove: 'dialog[open] footer', testo: 'Scegli una tua foto, oppure comincia senza: la metti dopo.', quando: aperto },
    { dove: '.tela-pagina', testo: 'Ogni pezzo si sposta, si riscrive e si toglie. Premi «Anteprima» per vederla come si vedrà.' } ] },
  { chiave: 'storia', titolo: 'Raccontare una storia', descrizione: 'Più scene in fila, con i loro passaggi.', disegno: 'cinepresa', passi: [
    { vai: '/studio/storie', dove: '.modelli .modello', testo: 'Scegli un punto di partenza. «Storia in quattro scene» è già divisa in momenti.', quando: () => finestra('modello')() || aperto() },
    { dove: 'dialog[open] footer', testo: 'Scegli le foto: ognuna va nella sua scena.', quando: aperto },
    { dove: '.striscia', testo: 'Le scene stanno qui sotto. Trascinale per cambiare ordine, aggiungine con il più.' },
    { dove: '[data-guida="insieme"], .striscia', testo: 'Nella vista d’insieme regoli durata e passaggi. Poi «Anteprima» le fa scorrere.' } ] },
  { chiave: 'album', titolo: 'Comporre un album', descrizione: 'Copertina, pagine e didascalie a mano.', disegno: 'libro', passi: [
    { vai: '/diario', dove: '.gruppi-modelli .sezione:nth-of-type(2) .modello, .modelli .modello', testo: 'Gli album stanno tra i modelli del Diario. Toccane uno.', quando: () => finestra('modello')() || aperto() },
    { dove: 'dialog[open] footer', testo: 'Scegli tutte le foto insieme: le pagine si riempiono da sole.', quando: aperto },
    { dove: '.striscia', testo: 'Aggiungi pagine di tipo diverso con il più: una foto, quattro, foto e racconto.' } ] },
  { chiave: 'diario', titolo: 'Scrivere nel diario', descrizione: 'Una pagina al giorno, o una all’anno.', disegno: 'quaderno', passi: [
    { vai: '/diario/pagine', dove: '[data-guida="scrivi"], .elenco-pagine .p', testo: 'Comincia una pagina nuova.', quando: qui(/^\/diario\/pagine\/.+/) },
    { dove: '.foglio-diario, .pagina-diario, .diario-pagina, main article', testo: 'Scrivi dove vuoi: si salva da sola. Le foto si aggiungono sotto il testo.' },
    { vai: '/diario/linea', dove: '.pagina-area', testo: 'Pagine, ricordi e progetti finiscono tutti qui, in ordine di data.' } ] },
  { chiave: 'collezione', titolo: 'Tenere la Collezione', descrizione: 'I giochi che hai, quelli che hai finito, quelli che vorresti.', disegno: 'disco', passi: [
    { vai: '/collezione', dove: '.griglia-giochi a, .vetrina a.primo, a.voce-gioco, .collezione li a', testo: 'La serie è già in lista. Apri un gioco.', quando: qui(/^\/collezione\/gioco\/.+/) },
    { dove: '.scheda-gioco .corpo-scheda', testo: 'Segna a che punto sei e scrivi che cosa ne pensi. Averlo e averlo giocato sono due cose diverse.' },
    { dove: '.scheda-gioco aside', testo: 'Il voto, e se lo vuoi comprare o giocare. La copertina la metti tu.' } ] },
  { chiave: 'assistente', titolo: 'Farsi aiutare', descrizione: 'Chiedere a parole e guardare prima di applicare.', disegno: 'luccichii', prova: fotoSola, passi: [
    { dove: '[data-guida="assistente"], .nav .apri, .apri-ai', testo: 'Aprilo da qui, oppure con Ctrl+K da qualunque punto.', quando: assistenteAperto },
    { dove: '.assistente .ingresso', testo: 'Scrivi che cosa vuoi come lo diresti a un amico, oppure tocca un suggerimento.', quando: () => !!document.querySelector('.assistente .turno.pronto, .assistente .turno.fatto, .assistente .turno.risposta') },
    { dove: '.assistente .azioni-turno, .assistente .turno', testo: 'Questa è una bozza: finché non premi «Applica» non cambia niente. E dopo c’è «Annulla».' } ] },
];
export const guida = (k: string): Guida | undefined => GUIDE.find((g) => g.chiave === k);

/** Che cosa dire la prima volta che si apre uno strumento o un'area. */
export const SPIEGAZIONI: Readonly<Record<string, { testo: string; guida?: string }>> = {
  soggetti: { testo: 'Qui dici chi è il protagonista. Basta un riquadro: il bordo si trova da solo.', guida: 'soggetto' }, interazioni: { testo: 'Nomi e tasti, come in un gioco. Si attaccano al soggetto e si spostano con lui.', guida: 'contorno' }, testo: { testo: 'Titoli, nomi, capitoli. Tocca un pezzo per metterlo sulla scena, poi scrivici sopra.' },
  dialogo: { testo: 'Battute e scelte. Ogni personaggio può avere nome, colore e ritratto.' }, adesivi: { testo: 'Disegni a gesso. Cercali per nome: mare, notte, gatto.' }, disegna: { testo: 'Disegna a mano libera, con il mouse, il dito o la penna.' }, carta: { testo: 'Biglietti, nastro e fogli strappati: servono a costruire una pagina.' }, interfaccia: { testo: 'Obiettivi, messaggi, inventario. Un pezzo solo basta quasi sempre.', guida: 'hud' },
  foto: { testo: 'Altre foto, cornici e ritaglio. L’originale resta com’è.' }, atmosfera: { testo: 'Comincia da un’atmosfera pronta, poi ritocca la luce.' }, effetti: { testo: 'Polvere, luce, bande da cinema: stanno sopra a tutto. Un tocco li mette, un altro li toglie.' }, pagina: { testo: 'La forma, lo sfondo e il tema di tutta la scena.' }, libreria: { testo: 'Le cose che hai salvato tu: stili, adesivi, raccolte.' },
  studio: { testo: 'Qui si parte da scene già montate. Le foto si mettono dopo, tutto il resto si cambia.', guida: 'scena' }, diario: { testo: 'Cartoline, album e pagine libere. Quello che crei finisce anche nella linea del tempo.', guida: 'album' }, collezione: { testo: 'I tuoi giochi, separando ciò che hai da ciò che hai giocato.', guida: 'collezione' }, copertine: { testo: 'Le copertine le metti tu: copia un’immagine e premi Ctrl+V sopra un gioco, oppure trascinala lì.', guida: 'collezione' }, 'copertine-tocco': { testo: 'Le copertine le metti tu: tocca il segno in alto su un gioco, oppure sceglile tutte insieme.', guida: 'collezione' }, galleria: { testo: 'Tutte le foto che hai importato, con scritto dove le usi. Non si fanno copie.' }, moodboard: { testo: 'Una tavola per raccogliere foto, colori e frasi prima di cominciare. Si collega ai progetti.' }, assistente: { testo: 'Scrivi che cosa vuoi: prepara una bozza e te la mostra.', guida: 'assistente' }, automazioni: { testo: 'Una fila di passi che parte quando succede qualcosa. Nessuna è accesa, finché non la scegli.' },
};
