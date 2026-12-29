// «Questo diventa il mio stile»: l'aspetto di un elemento diventa quello di partenza per gli elementi nuovi, cioè entra nel tema. Le scene già fatte non cambiano.
import type { Elemento, Tema } from '../nucleo/tipi.ts';

/** Che cosa di questo elemento può entrare in un tema, con le parole di chi lo usa; null se non c'è niente. */
export function cheStile(e: Elemento): string | null {
  switch (e.tipo) { case 'soggetto': return 'Contorno'; case 'prompt': return 'Tasti e azioni'; case 'glifo': return 'Tasti'; case 'etichetta': return 'Nomi e frecce'; case 'freccia': return 'Frecce'; case 'testo': return 'Carattere e colore'; case 'nota': return 'Scrittura a mano'; case 'capitolo': return 'Titoli'; case 'dialogo': return 'Dialoghi'; default: return null; }
}
export function temaDa(t: Tema, e: Elemento): Tema {
  switch (e.tipo) {
    case 'soggetto': return { ...t, contorno: { ...e.contorno, visibile: true } };
    case 'prompt': return { ...t, glifo: { ...e.glifo }, fontGioco: e.testo.font, colore: e.testo.colore, fondoPrompt: e.fondo, coloreFondo: e.coloreFondo };
    case 'glifo': return { ...t, glifo: { ...e.stile, dimensione: t.glifo.dimensione } };
    case 'etichetta': return { ...t, fontGioco: e.stile.font, colore: e.stile.colore, spaziatura: e.stile.spaziatura, rinforzo: e.stile.rinforzo, fondoEtichetta: e.fondo, freccia: { ...e.freccia } };
    case 'freccia': { const { forma: _via, ...x } = e.stile; return { ...t, freccia: { ...x, curva: t.freccia.curva } }; }
    case 'testo': return { ...t, fontGioco: e.stile.font, colore: e.stile.colore, spaziatura: e.stile.spaziatura, rinforzo: e.stile.rinforzo };
    case 'nota': return { ...t, fontDiario: e.stile.font, inchiostro: e.stile.colore };
    case 'capitolo': return { ...t, fontTitoli: e.stile.font };
    case 'dialogo': return { ...t, dialogo: e.aspetto, fontGioco: e.stile.font };
    default: return t;
  }
}
