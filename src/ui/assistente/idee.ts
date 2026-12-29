// Suggerimenti rapidi: poche cose che hanno senso proprio adesso. Portano già i passi pronti, così funzionano in ogni lingua e senza motori.
import type { Momento, Passo } from '../../ai/capisci.ts';

export interface Idea { testo: string; passi: readonly Passo[] }
const p = (strumento: string, valori: Record<string, unknown> = {}): Passo => ({ strumento, valori });
export const GIOCO: readonly Passo[] = [p('modo', { modo: 'gioco' }), p('scena'), p('atmosfera', { quale: 'autunno' }), p('interfaccia', { pezzi: ['obiettivo'] })];

export function idee(m: Momento): Idea[] {
  if (m.foto > 0) return [
    ...(m.foto > 1 ? [{ testo: 'Raccontale come una storia', passi: [p('crea', { che: 'storia' })] }, { testo: 'Un album', passi: [p('crea', { che: 'album' })] }, { testo: 'Una tavola a fumetti', passi: [p('crea', { che: 'fumetto' })] }] : [{ testo: 'Una schermata di gioco', passi: GIOCO }, { testo: 'Una cartolina', passi: [p('crea', { che: 'cartolina' })] }]),
    { testo: 'Una pagina di quaderno', passi: [p('crea', { che: 'scrapbook' })] }, { testo: 'Un ricordo nella linea del tempo', passi: [p('ricordo')] },
  ];
  // Con una cosa scelta si parla di lei: si può anche solo scrivere «rosso»
  if (m.aperto && m.scelti && m.scelto !== 'foto') return m.scelto === 'soggetto'
    ? [{ testo: 'Contorno a gesso', passi: [p('contorno', { stile: 'gesso' })] }, { testo: 'Contorno più spesso', passi: [p('contorno', { spessore: 'spesso' })] }, { testo: 'Riempilo di linee', passi: [p('contorno', { dentro: 'linee' })] }, { testo: 'Togli', passi: [p('togli', { che: ['scelto'] })] }]
    : [{ testo: 'Più grande', passi: [p('ritocca', { che: 'scelto', misura: 30 })] }, { testo: 'Più piccolo', passi: [p('ritocca', { che: 'scelto', misura: -25 })] }, { testo: 'In alto', passi: [p('ritocca', { che: 'scelto', dove: 'alto' })] }, { testo: 'In basso', passi: [p('ritocca', { che: 'scelto', dove: 'basso' })] }, { testo: 'Al centro', passi: [p('ritocca', { che: 'scelto', dove: 'centro' })] }, { testo: 'Togli', passi: [p('togli', { che: ['scelto'] })] }];
  const film = (m.scene ?? 0) > 1 ? [{ testo: 'Una musica per la storia', passi: [p('suono', { quale: 'ottobre' })] }, { testo: 'Dividi in capitoli', passi: [p('capitoli')] }] : [];
  if (m.aperto) return m.soggetti
    ? [{ testo: 'Contorno a gesso', passi: [p('contorno', { stile: 'gesso' })] }, { testo: 'Un’istantanea accanto', passi: [p('istantanea')] }, { testo: 'Aggiungi un dialogo', passi: [p('dialogo')] }, { testo: 'Sfoca lo sfondo', passi: [p('regola', { sfocatura: 45 })] }, { testo: 'Tre stili da confrontare', passi: [p('varianti', { quante: 3 })] }, { testo: 'Suggerisci un titolo', passi: [p('scrivi', { che: 'titolo' })] }, { testo: 'Sposta i testi che coprono', passi: [p('disponi')] }, ...film]
    : [{ testo: 'Una schermata di gioco', passi: GIOCO }, { testo: 'Una foto dipinta a mano', passi: [p('atmosfera', { quale: 'dipinto' })] }, { testo: 'Una pagina di diario', passi: [p('modo', { modo: 'diario' })] }, { testo: 'Tre stili da confrontare', passi: [p('varianti', { quante: 3 })] }, { testo: 'Migliora l’inquadratura', passi: [p('inquadratura')] }, { testo: 'I colori della foto', passi: [p('palette')] }, { testo: 'Suggerisci un titolo', passi: [p('scrivi', { che: 'titolo' })] }, ...film];
  if (m.gioco) return [{ testo: 'Cerca i dati online', passi: [p('online')] }, { testo: 'Ricordi di questo gioco', passi: [p('cerca', { che: 'ricordi', qui: true })] }, { testo: 'Che cosa manca nelle schede', passi: [p('mancanti')] }, { testo: 'La Collezione in numeri', passi: [p('statistiche')] }];
  if (m.area === 'collezione') return [{ testo: 'La Collezione in numeri', passi: [p('statistiche')] }, { testo: 'Che cosa manca nelle schede', passi: [p('mancanti')] }, { testo: 'Riassumi le mie recensioni', passi: [p('recensioni')] }, { testo: 'Metti in ordine la Collezione', passi: [p('organizza', { che: 'collezione' })] }];
  if (m.area === 'libreria') return [{ testo: 'Adesivi per una scena nostalgica', passi: [p('cerca', { che: 'adesivi', umore: 'nostalgica' })] }, { testo: 'Adesivi per una notte di stelle', passi: [p('cerca', { che: 'adesivi', umore: 'notte stelle' })] }, { testo: 'Trova i doppioni', passi: [p('doppioni')] }, { testo: 'Foto che non uso', passi: [p('inutili')] }];
  if (m.area === 'diario') return [{ testo: 'Un album dell’ultimo viaggio', passi: [p('crea', { che: 'album', viaggio: true })] }, { testo: 'Il riepilogo dell’anno', passi: [p('riepilogo')] }, { testo: 'Collega i ricordi ai giochi', passi: [p('collega')] }, { testo: 'Proponi le etichette', passi: [p('etichetta')] }];
  return [{ testo: 'Metti in ordine i progetti', passi: [p('organizza', { che: 'progetti' })] }, { testo: 'Un album dell’ultimo viaggio', passi: [p('crea', { che: 'album', viaggio: true })] }, { testo: 'Il riepilogo dell’anno', passi: [p('riepilogo')] }, { testo: 'Trova i doppioni', passi: [p('doppioni')] }];
}

/** Che cosa sa fare, con parole da copiare. Le frasi si possono toccare: finiscono nel campo, da correggere. */
export const ESEMPI: readonly { nome: string; frasi: readonly string[] }[] = [
  { nome: 'Sulla scena aperta', frasi: ['Seleziona il gatto e fai un contorno bianco', 'Aggiungi un cerchio intorno al gatto', 'Riempi il contorno di linee', 'Trasforma la foto in un dipinto', 'Togli il contorno al cane', 'Rendi questa foto una schermata di gioco', 'Versione cinematografica con grana e titolo discreto', 'Sfoca lo sfondo e aggiungi due adesivi', 'Sposta il titolo in basso e ingrandiscilo', 'Prepara tre stili diversi'] },
  { nome: 'Per montare una storia', frasi: ['Metti una dissolvenza tra le scene', 'La luce passa dal tramonto alla notte', 'Ogni scena dura 5 secondi', 'Dividi la storia in capitoli', 'Metti le scene in ordine di data', 'Aggiungi una musica malinconica', 'Quanto dura la storia?'] },
  { nome: 'Con le tue foto', frasi: ['Trasforma queste foto in una storia', 'Crea una pagina di diario con queste immagini', 'Prepara un album del mio ultimo viaggio', 'Fai il riepilogo dell’anno scorso'] },
  { nome: 'Per trovare e mettere in ordine', frasi: ['Trova gli adesivi per una scena autunnale', 'Organizza i miei progetti', 'Trova le foto dei cani', 'Trova le foto doppie', 'Che cosa manca nelle schede dei giochi?'] },
  { nome: 'Per scrivere', frasi: ['Suggerisci un titolo', 'Scrivi una didascalia', 'Marta dice «Ci sei?» e Leo risponde «Arrivo.»', 'Aggiungi un fumetto «Ciao!» al gatto', 'Aggiungi il personaggio «Marta» rosso'] },
];
