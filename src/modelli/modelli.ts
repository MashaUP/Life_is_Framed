// Modelli pronti: composizioni complete da riempire con le proprie foto. Servono allo Studio, al Diario e a «Nuovo progetto».
import { nuovoId } from '../nucleo/id.ts';
import type { Elemento, ElFoto, Pagina, Tema, TipoProgetto } from '../nucleo/tipi.ts';
import {
  corniceBase, creaAdesivo, creaCapitolo, creaConfronto, creaDialogo, creaEtichetta, creaFoto, creaFreccia, creaFumetto, creaHud, creaMirino, creaNota, creaOverlay, creaPagina, creaPrompt, creaScelta, creaTesto, misuraPagina, regolazioniBase, sfondoBase,
  stileDiario, stileGioco, stileTesto,
} from '../nucleo/valori.ts';
import { conFoto, paginaDaFoto, riempiPosti, type FotoScelta } from './pagine.ts';
import { PRESET } from './preset.ts';

export type GruppoModello = 'scene' | 'racconti' | 'tavole' | 'ricordi' | 'album' | 'collage' | 'muri';
export const NOMI_GRUPPI_MODELLI: Record<GruppoModello, string> = { scene: 'Scene di gioco', racconti: 'Storie', tavole: 'Storyboard e fumetti', ricordi: 'Cartoline ricordo', album: 'Album', collage: 'Scrapbook', muri: 'Muri di foto' };

export interface ModelloPronto {
  chiave: string; nome: string; descrizione: string; gruppo: GruppoModello; tipo: TipoProgetto;
  /** Quante foto trovano posto; «n» = quante se ne vogliono. */
  foto: number | 'n';
  /** Proporzioni di partenza della pagina quando non le decide la foto. */
  rapporto: number;
  /** Cassetto dell'editor da aprire subito. */
  apri?: string;
  crea: (t: Tema, foto: readonly FotoScelta[]) => Pagina[];
}

const preset = (id: string): Partial<ElFoto['regolazioni']> => PRESET.find((p) => p.id === id)?.valori ?? {};
const b = (chi: string, testo: string, lato: 'sinistra' | 'destra' = 'sinistra', colore = ''): { id: string; chi: string; testo: string; colore: string; ritratto: null; lato: 'sinistra' | 'destra' } => ({ id: nuovoId(), chi, testo, colore, ritratto: null, lato });

/** Pagina con la foto a tutto campo; senza foto resta il posto da riempire. */
function scena(f: FotoScelta | undefined, rapporto: number, atmosfera: string, sopra: (w: number, h: number) => Elemento[], x: Partial<Pagina> = {}): Pagina {
  const p = f ? paginaDaFoto(f, x) : ((): Pagina => { const m = misuraPagina(rapporto); return creaPagina({ ...m, elementi: [creaFoto({ nome: 'Foto', x: m.w / 2, y: m.h / 2, w: m.w, h: m.h, principale: true, bloccato: true })], ...x }); })();
  return { ...p, elementi: [...p.elementi.map((e) => (e.tipo === 'foto' ? { ...e, regolazioni: regolazioniBase(preset(atmosfera)) } : e)), ...sopra(p.w, p.h)] };
}
const alto = (w: number, h: number): boolean => h > w;
/** Larghezza comoda per i testi larghi, su pagine coricate e in piedi. */
const lar = (w: number, max: number): number => Math.min(max, w * 0.88);

const obiettivo = (t: Tema, w: number, testo = 'Trova un posto tranquillo'): Elemento => creaHud(t, 'obiettivo', { testo, x: Math.min(330, w * 0.3), y: 92 });
const nomeEsempio = (t: Tema, w: number, h: number): Elemento => creaEtichetta(t, { testo: 'Nome', x: w * 0.62, y: h * 0.22, rot: -2, punta: { x: -60, y: 110 }, automatico: true });
const azioniEsempio = (t: Tema, w: number, h: number, chiavi: string[]): Elemento => creaPrompt(t, { chiavi, x: w * 0.68, y: h * 0.62, automatico: true });

const pagina = (rapporto: number, x: Partial<Pagina>, el: (w: number, h: number) => Elemento[]): Pagina => { const m = misuraPagina(rapporto); return creaPagina({ ...m, ...x, elementi: el(m.w, m.h) }); };
const posto = (x: number, y: number, w: number, h: number, piu: Partial<ElFoto> = {}): ElFoto => creaFoto({ x, y, w, h, ...piu });
const carta = (colore = '#ddd2bd', tipo: 'carta' | 'quaderno' = 'carta'): Pagina['sfondo'] => sfondoBase(tipo, colore, '#5e78a8');
/** Versa le foto nei posti di più pagine. */
function versa(pagine: Pagina[], foto: readonly FotoScelta[]): Pagina[] { let r = [...foto]; return pagine.map((p) => { const x = riempiPosti(p, r); r = x.restano; return x.pagina; }); }

const S: ModelloPronto[] = [
  { chiave: 'incontro', nome: 'Incontro', descrizione: 'Un soggetto, il suo nome e due azioni: la schermata più semplice.', gruppo: 'scene', tipo: 'scena', foto: 1, rapporto: 4 / 3, apri: 'soggetti',
    crea: (t, f) => [scena(f[0], 4 / 3, 'autunno', (w, h) => [nomeEsempio(t, w, h), azioniEsempio(t, w, h, ['guarda', 'parla'])])] },
  { chiave: 'esplora', nome: 'Esplora la stanza', descrizione: 'Più oggetti nella stessa foto, ognuno con il suo nome e le sue azioni.', gruppo: 'scene', tipo: 'scena', foto: 1, rapporto: 16 / 9, apri: 'soggetti',
    crea: (t, f) => [scena(f[0], 16 / 9, 'autunno', (w) => [obiettivo(t, w, 'Guardati intorno')], { nome: 'Esplorazione' })] },
  { chiave: 'dialogo', nome: 'Dialogo', descrizione: 'Una battuta in basso, con il nome di chi parla.', gruppo: 'scene', tipo: 'scena', foto: 1, rapporto: 16 / 9, apri: 'dialogo',
    crea: (t, f) => [scena(f[0], 16 / 9, 'autunno', (w, h) => [creaDialogo(t, { x: w / 2, y: h - 130, w: lar(w, 980), aspetto: 'sottotitolo', opacitaFondo: 0, battute: [b('Marta', 'Non mi avevi detto che si vedeva il mare.')] })])] },
  { chiave: 'conversazione', nome: 'Conversazione', descrizione: 'Due persone che si parlano, una battuta dopo l’altra.', gruppo: 'scene', tipo: 'scena', foto: 1, rapporto: 16 / 9, apri: 'dialogo',
    crea: (t, f) => [scena(f[0], 16 / 9, 'autunno', (w, h) => [creaDialogo(t, { x: w / 2, y: h - 190, w: lar(w, 1040), aspetto: 'riquadro', opacitaFondo: 0.7, allinea: 'sinistra', attiva: -1, battute: [b('Marta', 'Torniamo domani?', 'sinistra', '#c3c6ff'), b('Leo', 'Domani, e anche dopodomani.', 'destra', '#ffb98a')] })])] },
  { chiave: 'scelta', nome: 'Scelta', descrizione: 'Il tempo si ferma, due strade davanti.', gruppo: 'scene', tipo: 'scena', foto: 1, rapporto: 16 / 9, apri: 'dialogo',
    crea: (t, f) => [scena(f[0], 16 / 9, 'autunno', (w, h) => [creaScelta(t, { x: w / 2, y: h * 0.76, w: lar(w, 980), ...(alto(w, h) ? { disposizione: 'lista' } : {}) }), creaOverlay('velo', { x: w / 2, y: h / 2, intensita: 34, colore: '#26336e' }), creaOverlay('vignetta', { x: w / 2, y: h / 2, intensita: 58 })].sort((a, z) => (a.tipo === 'overlay' ? 0 : 1) - (z.tipo === 'overlay' ? 0 : 1)))] },
  { chiave: 'schermata-minima', nome: 'Schermata essenziale', descrizione: 'Nome, azioni e obiettivo. Nient’altro.', gruppo: 'scene', tipo: 'scena', foto: 1, rapporto: 16 / 9, apri: 'soggetti',
    crea: (t, f) => [scena(f[0], 16 / 9, 'autunno', (w, h) => [obiettivo(t, w), nomeEsempio(t, w, h), azioniEsempio(t, w, h, ['guarda', 'parla'])])] },
  { chiave: 'schermata-completa', nome: 'Schermata completa', descrizione: 'Tutta l’interfaccia: obiettivo, spirale, dialogo, oggetti, avvisi. Ogni pezzo si può togliere.', gruppo: 'scene', tipo: 'scena', foto: 1, rapporto: 16 / 9, apri: 'interfaccia',
    crea: (t, f) => [scena(f[0], 16 / 9, 'autunno', (w, h) => [obiettivo(t, w), nomeEsempio(t, w, h), azioniEsempio(t, w, h, ['guarda', 'parla', 'scatta']), creaHud(t, 'spirale', { x: w - 110, y: 100 }), creaHud(t, 'salvataggio', { x: w - 210, y: h - 74, stile: stileGioco(t, 26) }), creaHud(t, 'inventario', { x: 170, y: h - 78 }),
      creaDialogo(t, { x: w / 2, y: h - 150, w: lar(w, 820), battute: [b('Marta', 'Aspetta. Voglio ricordarmelo così.')] })])] },
  { chiave: 'capitolo-minimo', nome: 'Capitolo essenziale', descrizione: 'Numero e titolo, al centro, senza fretta.', gruppo: 'scene', tipo: 'scena', foto: 1, rapporto: 16 / 9, apri: 'testo', crea: (t, f) => [scena(f[0], 16 / 9, 'autunno', (w, h) => [creaOverlay('dissolvenza', { x: w / 2, y: h / 2, intensita: 32, colore: '#0a0e1e' }), creaCapitolo(t, 'minimo', { x: w / 2, y: h / 2, w: lar(w, 900) })])] },
  { chiave: 'capitolo-cinema', nome: 'Capitolo da cinema', descrizione: 'Bande nere e titolo largo, come i titoli di testa.', gruppo: 'scene', tipo: 'scena', foto: 1, rapporto: 16 / 9, apri: 'testo', crea: (t, f) => [scena(f[0], 16 / 9, 'dorata', (w, h) => [creaOverlay('dissolvenza', { x: w / 2, y: h / 2, intensita: 24, colore: '#0a0e1e' }), creaOverlay('bande', { x: w / 2, y: h / 2, intensita: 38 }), creaCapitolo(t, 'cinema', { x: w / 2, y: h / 2, w: lar(w, 1100) })])] },
  { chiave: 'capitolo-luogo', nome: 'Arrivo in un luogo', descrizione: 'Il nome del posto in basso a sinistra, con data e ora.', gruppo: 'scene', tipo: 'scena', foto: 1, rapporto: 16 / 9, apri: 'testo', crea: (t, f) => [scena(f[0], 16 / 9, 'autunno', (w, h) => [creaCapitolo(t, 'luogo', { x: Math.min(w * 0.46, 500), y: h - 170, w: lar(w, 800), dettaglio: '7 ottobre, 6:42' })])] },
  { chiave: 'capitolo-diario', nome: 'Apertura da diario', descrizione: 'Il capitolo scritto a pennarello su una pagina di quaderno.', gruppo: 'scene', tipo: 'scena', foto: 1, rapporto: 4 / 3, apri: 'testo',
    crea: (t, f) => versa([pagina(4 / 3, { nome: 'Capitolo', modo: 'diario', sfondo: carta() }, (w, h) => [posto(w * 0.3, h * 0.5, w * 0.42, h * 0.6, { rot: -3, cornice: corniceBase('polaroid', { nastri: 1 }) }), creaCapitolo(t, 'diario', { x: w * 0.74, y: h * 0.42, w: w * 0.44 }), creaAdesivo(t, { nome: 'Rondine', disegno: 'rondine', x: w * 0.82, y: h * 0.74, w: 170, h: 170, colore: t.inchiostro })])], f) },
  { chiave: 'confronto-divisa', nome: 'Prima e dopo', descrizione: 'Due foto divise da una linea tracciata a mano.', gruppo: 'scene', tipo: 'scena', foto: 2, rapporto: 4 / 3, apri: 'foto', crea: (t, f) => [confronto(t, f, 'divisa')] },
  { chiave: 'confronto-affiancata', nome: 'Fianco a fianco', descrizione: 'Le due versioni intere, una accanto all’altra.', gruppo: 'scene', tipo: 'scena', foto: 2, rapporto: 16 / 9, apri: 'foto', crea: (t, f) => [confronto(t, f, 'affiancata')] },
  { chiave: 'confronto-riavvolgi', nome: 'Riavvolgimento', descrizione: 'Il passato e il presente separati da un lampo blu, con i segni del tempo.', gruppo: 'scene', tipo: 'scena', foto: 2, rapporto: 16 / 9, apri: 'effetti', crea: (t, f) => [confronto(t, f, 'riavvolgi')] },
  { chiave: 'mirino', nome: 'Nel mirino', descrizione: 'La scena vista dalla fotocamera: terzi, fuoco, esposizione, data.', gruppo: 'scene', tipo: 'scena', foto: 1, rapporto: 3 / 2, apri: 'interfaccia', crea: (_, f) => [scena(f[0], 3 / 2, 'originale', (w, h) => [creaMirino(w, h, { data: '07.10  18:42' })])] },
  { chiave: 'mirino-video', nome: 'Videocamera', descrizione: 'Il punto rosso che registra e lo zoom, come in un vecchio filmino.', gruppo: 'scene', tipo: 'scena', foto: 1, rapporto: 4 / 3, apri: 'interfaccia', crea: (_, f) => [scena(f[0], 4 / 3, 'vintage', (w, h) => [creaMirino(w, h, { data: '07.10  18:42', registra: true, griglia: 'centro', mostra: { angoli: true, dati: false, esposizione: false, data: true, zoom: true, batteria: true } }), creaOverlay('graffi', { x: w / 2, y: h / 2, intensita: 18 })])] },
  { chiave: 'cinema', nome: 'Foto da cinema', descrizione: 'Solo atmosfera: colore, luce, grana e bande nere.', gruppo: 'scene', tipo: 'scena', foto: 1, rapporto: 16 / 9, apri: 'atmosfera', crea: (_, f) => [scena(f[0], 16 / 9, 'dorata', (w, h) => [creaOverlay('luce', { x: w / 2, y: h / 2, intensita: 48, direzione: -40 }), creaOverlay('bande', { x: w / 2, y: h / 2, intensita: 32 })])] },

  { chiave: 'storia-vuota', nome: 'Una scena per foto', descrizione: 'Scegli le foto: ognuna diventa una scena da raccontare.', gruppo: 'racconti', tipo: 'storia', foto: 'n', rapporto: 16 / 9,
    crea: (_, f) => (f.length ? f : [undefined]).map((x, i) => scena(x, 16 / 9, 'autunno', () => [], { nome: `Scena ${i + 1}` })) },
  { chiave: 'storia-breve', nome: 'Storia in quattro scene', descrizione: 'Un titolo, un incontro, una scelta e ciò che resta.', gruppo: 'racconti', tipo: 'storia', foto: 4, rapporto: 16 / 9,
    crea: (t, f) => [
      scena(f[0], 16 / 9, 'autunno', (w, h) => [creaOverlay('dissolvenza', { x: w / 2, y: h / 2, intensita: 30, colore: '#0a0e1e' }), creaCapitolo(t, 'cinema', { x: w / 2, y: h / 2, w: lar(w, 1100) })], { nome: 'Titolo', transizione: 'nero' }),
      scena(f[1], 16 / 9, 'autunno', (w, h) => [creaDialogo(t, { x: w / 2, y: h - 130, w: lar(w, 980), battute: [b('Marta', 'Pensavo che non saresti venuto.'), b('Leo', 'Anch’io.')] })], { nome: 'Incontro' }),
      scena(f[2], 16 / 9, 'autunno', (w, h) => [creaOverlay('velo', { x: w / 2, y: h / 2, intensita: 34, colore: '#26336e' }), creaScelta(t, { x: w / 2, y: h * 0.76, w: lar(w, 980) })], { nome: 'Scelta', transizione: 'riavvolgi' }),
      scena(f[3], 16 / 9, 'blu', (w, h) => [creaTesto(t, { testo: 'Tutto il resto è venuto dopo.', x: w / 2, y: h - 150, stile: { ...stileGioco(t, 56), font: t.fontDiario } })], { nome: 'Finale', transizione: 'nero', durata: 5 }),
    ] },

  { chiave: 'storyboard-6', nome: 'Storyboard', descrizione: 'Sei riquadri numerati con lo spazio per le note.', gruppo: 'tavole', tipo: 'tavola', foto: 6, rapporto: 297 / 210,
    crea: (t, f) => { const n = Math.max(1, Math.ceil(f.length / 6)); return versa(Array.from({ length: n }, (_, i) => pagina(297 / 210, { nome: `Tavola ${i + 1}`, modo: 'ibrido', sfondo: carta('#e6dcc8') }, (w, h) => griglia(w, h, 3, 2, 62, 46, 74).flatMap((r, j) => [posto(r.x + r.w / 2, r.y + r.h / 2, r.w, r.h, { numero: String(i * 6 + j + 1), cornice: corniceBase('fumetto', { spessore: 4, colore: '#2b3353' }), segnaposto: 'Scena' }), creaTesto(t, { testo: 'Cosa succede qui', x: r.x + r.w / 2, y: r.y + r.h + 36, w: r.w, allinea: 'sinistra', stile: stileTesto('patrick-hand-400', 27, t.inchiostro) })]))), f); } },
  { chiave: 'fumetto-4', nome: 'Fumetto classico', descrizione: 'Quattro vignette pulite, due per riga.', gruppo: 'tavole', tipo: 'tavola', foto: 4, rapporto: 3 / 4,
    crea: (_, f) => versa([pagina(3 / 4, { nome: 'Tavola 1', modo: 'ibrido', sfondo: sfondoBase('colore', '#ffffff') }, (w, h) => [...griglia(w, h, 2, 2, 40, 22, 0).map((r) => posto(r.x + r.w / 2, r.y + r.h / 2, r.w, r.h, { cornice: corniceBase('fumetto') })), creaFumetto({ testo: 'Hai sentito anche tu?', x: w * 0.3, y: 130, coda: { x: 60, y: 150 } }), creaFumetto({ forma: 'didascalia', testo: 'Più tardi…', colore: '#f8e7a8', x: w * 0.18, y: h * 0.53, w: 230, h: 72 })])], f) },
  { chiave: 'fumetto-dinamico', nome: 'Fumetto d’azione', descrizione: 'Vignette inclinate e una grande in mezzo.', gruppo: 'tavole', tipo: 'tavola', foto: 5, rapporto: 2 / 3,
    crea: (_, f) => versa([pagina(2 / 3, { nome: 'Tavola 1', modo: 'ibrido', sfondo: sfondoBase('colore', '#10131f') }, (w, h) => {
      const m = 34, v = 18, W = w - 2 * m, h1 = h * 0.26, h2 = h * 0.4, h3 = h - 2 * m - h1 - h2 - 2 * v, co = corniceBase('fumetto', { colore: '#ffffff', spessore: 5 }), a = (W - v) / 2;
      return [posto(m + a / 2, m + h1 / 2, a, h1, { inclina: 6, cornice: co }), posto(m + a + v + a / 2, m + h1 / 2, a, h1, { inclina: 6, cornice: co }), posto(w / 2, m + h1 + v + h2 / 2, W, h2, { cornice: co }), posto(m + a / 2, h - m - h3 / 2, a, h3, { inclina: -6, cornice: co }), posto(m + a + v + a / 2, h - m - h3 / 2, a, h3, { inclina: -6, cornice: co }), creaFumetto({ forma: 'grido', testo: 'ORA!', stile: stileTesto('bangers-400', 84, '#10131f'), x: w * 0.7, y: h * 0.4, w: 330, h: 210, coda: { x: -190, y: 130 } })];
    })], f) },
  { chiave: 'striscia', nome: 'Striscia', descrizione: 'Tre vignette in fila, per una battuta veloce.', gruppo: 'tavole', tipo: 'tavola', foto: 3, rapporto: 21 / 9, crea: (_, f) => versa([pagina(21 / 9, { nome: 'Striscia', modo: 'ibrido', sfondo: sfondoBase('colore', '#ffffff') }, (w, h) => griglia(w, h, 3, 1, 38, 24, 0).map((r) => posto(r.x + r.w / 2, r.y + r.h / 2, r.w, r.h, { cornice: corniceBase('fumetto') })))], f) },
  { chiave: 'tavola-panorama', nome: 'Panorama e dettagli', descrizione: 'Una foto larga in alto e tre dettagli sotto, con numeri e frecce.', gruppo: 'tavole', tipo: 'tavola', foto: 4, rapporto: 3 / 4,
    crea: (t, f) => versa([pagina(3 / 4, { nome: 'Tavola 1', modo: 'ibrido', sfondo: carta('#e6dcc8') }, (w, h) => { const m = 46, v = 24, W = w - 2 * m, a = (W - 2 * v) / 3, co = corniceBase('fumetto', { spessore: 4, colore: '#2b3353' }); return [posto(w / 2, m + h * 0.27, W, h * 0.54, { numero: '1', cornice: co }), ...[0, 1, 2].map((i) => posto(m + a / 2 + i * (a + v), h * 0.75, a, h * 0.26, { numero: String(i + 2), cornice: co })), creaTesto(t, { testo: 'E poi, guardando meglio…', x: w / 2, y: h * 0.935, stile: stileDiario(t, 54) }), creaFreccia(t, { x: w * 0.2, y: h * 0.585, da: { x: -10, y: -34 }, a: { x: 20, y: 38 }, stile: { ...t.freccia, colore: t.inchiostro } })]; })], f) },

  { chiave: 'istantanea', nome: 'Istantanea', descrizione: 'La foto, la data e due righe scritte a mano.', gruppo: 'ricordi', tipo: 'cartolina', foto: 1, rapporto: 4 / 5,
    crea: (t, f) => versa([pagina(4 / 5, { nome: 'Ricordo', modo: 'diario', sfondo: carta() }, (w, h) => [posto(w * 0.5, h * 0.4, w * 0.72, w * 0.72, { rot: -2.5, cornice: corniceBase('polaroid', { nastri: 1, didascalia: 'quel pomeriggio', stileDidascalia: stileDiario(t, 58) }) }), creaTesto(t, { nome: 'Data', testo: '7 ottobre', x: w * 0.72, y: h * 0.835, rot: -3, stile: stileDiario(t, 44) }), creaTesto(t, { nome: 'Messaggio', testo: 'Faceva freddo e non volevamo tornare a casa.', x: w * 0.42, y: h * 0.91, w: w * 0.68, allinea: 'sinistra', stile: stileDiario(t, 42) }), creaAdesivo(t, { nome: 'Rondine', disegno: 'rondine', x: w * 0.88, y: h * 0.92, w: 110, h: 110, colore: t.inchiostro, spessore: 4 })])], f) },
  { chiave: 'cartolina', nome: 'Cartolina', descrizione: 'Il bordo dentellato, il luogo in grande, un saluto.', gruppo: 'ricordi', tipo: 'cartolina', foto: 1, rapporto: 3 / 2,
    crea: (t, f) => versa([pagina(3 / 2, { nome: 'Cartolina', modo: 'diario', sfondo: carta('#cfc3ac') }, (w, h) => [posto(w / 2, h / 2, w * 0.86, h * 0.82, { rot: 1, cornice: corniceBase('cartolina') }), creaTesto(t, { nome: 'Luogo', testo: 'Saluti dal mare', x: w * 0.38, y: h * 0.78, rot: -4, stile: stileTesto('permanent-marker-400', 92, '#ffffff', { ombra: { attiva: true, colore: '#05070f', sfoca: 12, dx: 0, dy: 3 } }) }), creaNota(t, { testo: 'Ti penso sempre\nquando vedo i gabbiani.', x: w * 0.79, y: h * 0.2, w: 400, h: 150, rot: 4, stile: stileDiario(t, 38) })])], f) },
  { chiave: 'biglietto', nome: 'Ricordo con lettera', descrizione: 'Foto a sinistra, una lettera a righe a destra.', gruppo: 'ricordi', tipo: 'cartolina', foto: 1, rapporto: 16 / 10,
    crea: (t, f) => versa([pagina(16 / 10, { nome: 'Ricordo', modo: 'diario', sfondo: sfondoBase('legno', '#6d4f37') }, (w, h) => [posto(w * 0.28, h * 0.5, w * 0.42, h * 0.72, { rot: -3, cornice: corniceBase('polaroid') }), creaNota(t, { carta: 'righe', colore: '#f3eee2', x: w * 0.74, y: h * 0.5, w: w * 0.42, h: h * 0.8, rot: 1.5, allinea: 'sinistra', nastro: true, testo: 'Caro me del futuro,\n\noggi abbiamo camminato fino al faro.\nNon è successo niente di speciale,\ned è per questo che voglio ricordarlo.', stile: stileDiario(t, 44, { interlinea: 1.3 }) })])], f) },

  { chiave: 'album', nome: 'Album classico', descrizione: 'Copertina e pagine già impaginate, da allungare quanto vuoi.', gruppo: 'album', tipo: 'album', foto: 'n', rapporto: 210 / 297,
    crea: (t, f) => {
      const giro = ['album-2', 'album-1', 'album-4', 'album-testo', 'album-3'], posti: Record<string, number> = { 'album-1': 1, 'album-2': 2, 'album-3': 3, 'album-4': 4, 'album-testo': 1 }, p: Pagina[] = [PAGINE_ALBUM['album-copertina']!(t)]; let q = 1, i = 0;
      while (p.length < 4 || q < f.length) { const k = giro[i++ % giro.length]!; p.push(PAGINE_ALBUM[k]!(t)); q += posti[k]!; }
      return versa(p, f).map((x, n) => ({ ...x, nome: n ? `Pagina ${n}` : 'Copertina' }));
    } },
  { chiave: 'album-viaggio', nome: 'Album di viaggio', descrizione: 'Mappe, tappe e biglietti tra una foto e l’altra.', gruppo: 'album', tipo: 'album', foto: 7, rapporto: 210 / 297, crea: (t, f) => versa([PAGINE_ALBUM['album-copertina']!(t, 'Il viaggio'), PAGINE_ALBUM['album-tappa']!(t), PAGINE_ALBUM['album-3']!(t), PAGINE_ALBUM['album-testo']!(t)], f).map((x, n) => ({ ...x, nome: n ? `Pagina ${n}` : 'Copertina' })) },

  { chiave: 'scrapbook', nome: 'Pagina di quaderno', descrizione: 'Foto sovrapposte, nastro, scarabocchi e pensieri sparsi.', gruppo: 'collage', tipo: 'collage', foto: 3, rapporto: 4 / 3,
    crea: (t, f) => versa([pagina(4 / 3, { nome: 'Scrapbook', modo: 'diario', sfondo: carta('#e4dac6', 'quaderno') }, (w, h) => [posto(w * 0.27, h * 0.36, w * 0.36, h * 0.42, { rot: -6, cornice: corniceBase('polaroid', { nastri: 1 }) }), posto(w * 0.62, h * 0.3, w * 0.3, h * 0.36, { rot: 4, cornice: corniceBase('strappata') }), posto(w * 0.5, h * 0.71, w * 0.34, h * 0.36, { rot: -2, cornice: corniceBase('nastro', { nastri: 4 }) }), creaTesto(t, { testo: 'i giorni migliori', x: w * 0.85, y: h * 0.1, rot: 5, stile: stileDiario(t, 62) }), creaNota(t, { testo: 'Promettiamo\ndi tornarci', x: w * 0.83, y: h * 0.63, w: 300, h: 170, rot: 6, stile: stileDiario(t, 42) }), creaAdesivo(t, { nome: 'Rondine', disegno: 'rondine', x: w * 0.14, y: h * 0.8, w: 150, h: 150, colore: t.inchiostro }), creaAdesivo(t, { nome: 'Stella', disegno: 'stella', x: w * 0.8, y: h * 0.86, w: 90, h: 90, colore: '#c98a3c' }), creaFreccia(t, { x: w * 0.75, y: h * 0.75, da: { x: 40, y: -30 }, a: { x: -70, y: 20 }, stile: { ...t.freccia, colore: t.inchiostro } })])], f) },
  { chiave: 'scrapbook-viaggio', nome: 'Viaggio', descrizione: 'Mappa, biglietti e tre istantanee.', gruppo: 'collage', tipo: 'collage', foto: 3, rapporto: 3 / 4,
    crea: (t, f) => versa([pagina(3 / 4, { nome: 'Viaggio', modo: 'diario', sfondo: carta('#d9cdb4') }, (w, h) => [creaAdesivo(t, { nome: 'Mappa', disegno: 'mappa', x: w * 0.76, y: h * 0.2, w: 380, h: 380, colore: '#7a86b8', spessore: 3, rot: 8, opacita: 0.8 }), posto(w * 0.33, h * 0.27, w * 0.48, h * 0.32, { rot: -4, cornice: corniceBase('polaroid', { didascalia: 'partenza', stileDidascalia: stileDiario(t, 44) }) }), posto(w * 0.66, h * 0.55, w * 0.46, h * 0.28, { rot: 3, cornice: corniceBase('cartolina', { spessore: 20 }) }), posto(w * 0.3, h * 0.79, w * 0.42, h * 0.27, { rot: -2, cornice: corniceBase('strappata') }), creaNota(t, { carta: 'etichetta', colore: '#d8c3a0', testo: 'Binario 3', x: w * 0.79, y: h * 0.77, w: 300, h: 110, rot: -7, stile: stileTesto('special-elite-400', 38, '#4b3a28') }), creaTesto(t, { testo: 'senza orologio', x: w * 0.76, y: h * 0.91, rot: -3, stile: stileDiario(t, 58) }), creaAdesivo(t, { nome: 'Bussola', disegno: 'bussola', x: w * 0.13, y: h * 0.53, w: 140, h: 140, colore: t.inchiostro })])], f) },
  { chiave: 'scrapbook-vuoto', nome: 'Pagina bianca', descrizione: 'Solo la carta: il resto lo metti tu.', gruppo: 'collage', tipo: 'collage', foto: 'n', rapporto: 4 / 3, apri: 'carta', crea: (_, f) => [conLibere(pagina(4 / 3, { nome: 'Scrapbook', modo: 'diario', sfondo: carta() }, () => []), f)] },

  ...([['muro-sughero', 'Bacheca di sughero', 'sughero', '#b98a5a'], ['muro-parete', 'Parete della camera', 'muro', '#8f9fc0'], ['muro-legno', 'Assi di legno', 'legno', '#7a5a40']] as const).map(([chiave, nome, tipo, colore]): ModelloPronto => ({
    chiave, nome, descrizione: tipo === 'sughero' ? 'Foto e biglietti appuntati, come sopra la scrivania.' : tipo === 'muro' ? 'Istantanee attaccate alla parete con il nastro.' : 'Uno sfondo caldo per i ricordi di casa.', gruppo: 'muri', tipo: 'muro', foto: 'n', rapporto: 16 / 9, apri: 'foto',
    crea: (t, f) => [f.length ? conLibere(pagina(16 / 9, { nome: 'Muro', modo: 'diario', sfondo: sfondoBase(tipo, colore) }, () => []), f) : pagina(16 / 9, { nome: 'Muro', modo: 'diario', sfondo: sfondoBase(tipo, colore) }, (w, h) => [...[[0.17, 0.33, -5], [0.42, 0.27, 3], [0.7, 0.36, -2], [0.3, 0.73, 4], [0.6, 0.76, -4]].map(([x, y, rot]) => posto(w * x!, h * y!, 290, 250, { rot: rot!, cornice: corniceBase('polaroid', { nastri: tipo === 'sughero' ? 0 : 1 }) })), ...(tipo === 'sughero' ? [[0.17, 0.33], [0.42, 0.27], [0.7, 0.36], [0.3, 0.73], [0.6, 0.76]].map(([x, y], i) => creaAdesivo(t, { nome: 'Puntina', disegno: 'puntina', x: w * x!, y: h * y! - 158, w: 46, h: 46, colore: ['#e0474f', '#f4c95d', '#8fb7e8', '#7fc58a', '#e0474f'][i]!, spessore: 7 })) : []), creaNota(t, { carta: 'foglietto', colore: '#f4d97a', testo: 'Chiamare\nMarta!', x: w * 0.88, y: h * 0.74, w: 220, h: 210, rot: 6, stile: stileDiario(t, 46) })])],
  })),
];

function confronto(t: Tema, f: readonly FotoScelta[], come: 'divisa' | 'affiancata' | 'riavvolgi'): Pagina {
  const m = misuraPagina(come === 'affiancata' ? (f[0] ? Math.min(2.6, (f[0].w / f[0].h) * 2) : 16 / 9) : f[0] ? f[0].w / f[0].h : 16 / 9), e = creaConfronto(t, m.w, m.h, { prima: f[0]?.id ?? null, dopo: f[1]?.id ?? f[0]?.id ?? null, disposizione: come === 'affiancata' ? 'affiancata' : 'divisa', linea: come === 'riavvolgi' ? 'riavvolgi' : 'mano', segni: come === 'riavvolgi', ...(come === 'riavvolgi' ? { etichettaPrima: 'Allora', etichettaDopo: 'Adesso' } : {}) });
  return creaPagina({ ...m, nome: 'Confronto', elementi: [e, ...(come === 'riavvolgi' ? [creaOverlay('riavvolgi', { x: m.w / 2, y: m.h / 2, intensita: 34 })] : [])] });
}

function griglia(w: number, h: number, col: number, righe: number, bordo: number, spazio: number, sotto: number): { x: number; y: number; w: number; h: number }[] {
  const cw = (w - 2 * bordo - (col - 1) * spazio) / col, ch = (h - 2 * bordo - (righe - 1) * spazio - righe * sotto) / righe;
  return Array.from({ length: col * righe }, (_, i) => ({ x: bordo + (i % col) * (cw + spazio), y: bordo + Math.floor(i / col) * (ch + spazio + sotto), w: cw, h: ch }));
}

/** Sparge foto libere sulla pagina, senza metterle una sopra l'altra. */
export function conLibere(p: Pagina, foto: readonly FotoScelta[]): Pagina {
  const n = foto.length; if (!n) return p;
  const col = Math.max(1, Math.round(Math.sqrt((n * p.w) / p.h))), righe = Math.ceil(n / col), cw = p.w / col, ch = p.h / righe;
  return { ...p, elementi: [...p.elementi, ...foto.map((f, i) => { const r = f.w / f.h, lato = Math.min(cw * 0.74, ch * 0.72 * Math.min(r, 1.4)), w = Math.min(lato, 620), h = w / Math.max(0.7, Math.min(1.6, r)), resto = i >= (righe - 1) * col ? n - (righe - 1) * col : col; return conFoto(posto(((i % col) + 0.5) * (p.w / resto) + ((i * 37) % 23) - 11, (Math.floor(i / col) + 0.5) * ch + ((i * 53) % 29) - 14, w, h, { nome: f.nome || 'Foto', rot: ((i * 47) % 11) - 5, cornice: corniceBase('polaroid', { nastri: 1 }) }), f); })] };
}

const A4 = 210 / 297;
/** Impaginazioni singole per album, da aggiungere una alla volta. */
export const PAGINE_ALBUM: Record<string, (t: Tema, titolo?: string) => Pagina> = {
  'album-copertina': (t, titolo = 'I nostri giorni') => pagina(A4, { nome: 'Copertina', modo: 'diario', sfondo: sfondoBase('legno', '#4a3f5c') }, (w, h) => [creaNota(t, { nome: 'Copertina', carta: 'liscia', colore: '#e7dcc6', testo: '', x: w / 2, y: h / 2, w: w * 0.86, h: h * 0.9 }), posto(w / 2, h * 0.42, w * 0.6, w * 0.52, { cornice: corniceBase('angoli') }), creaTesto(t, { nome: 'Titolo', testo: titolo, x: w / 2, y: h * 0.72, stile: stileTesto('permanent-marker-400', 74, t.inchiostro) }), creaTesto(t, { nome: 'Anno', testo: String(new Date().getFullYear()), x: w / 2, y: h * 0.79, stile: stileDiario(t, 52) })]),
  'album-1': (t) => pagina(A4, { nome: 'Una foto', modo: 'diario', sfondo: carta() }, (w, h) => [posto(w / 2, h * 0.42, w * 0.78, h * 0.58, { cornice: corniceBase('angoli') }), creaTesto(t, { nome: 'Didascalia', testo: 'Una mattina come tante', x: w / 2, y: h * 0.79, w: w * 0.78, stile: stileDiario(t, 54) }), creaTesto(t, { nome: 'Data', testo: 'ottobre', x: w / 2, y: h * 0.855, stile: stileDiario(t, 38, { colore: '#6d7192' }) })]),
  'album-2': (t) => pagina(A4, { nome: 'Due foto', modo: 'diario', sfondo: carta() }, (w, h) => [posto(w * 0.46, h * 0.27, w * 0.72, h * 0.36, { rot: -1.5, cornice: corniceBase('polaroid', { nastri: 1 }) }), posto(w * 0.56, h * 0.71, w * 0.7, h * 0.36, { rot: 1.5, cornice: corniceBase('nastro', { nastri: 4 }) }), creaTesto(t, { nome: 'Didascalia', testo: 'prima di pranzo', x: w * 0.27, y: h * 0.94, rot: -2, stile: stileDiario(t, 46) })]),
  'album-3': (t) => pagina(A4, { nome: 'Tre foto', modo: 'diario', sfondo: carta() }, (w, h) => [posto(w / 2, h * 0.29, w * 0.84, h * 0.42, { cornice: corniceBase('angoli') }), posto(w * 0.28, h * 0.68, w * 0.4, h * 0.27, { cornice: corniceBase('angoli') }), posto(w * 0.72, h * 0.68, w * 0.4, h * 0.27, { cornice: corniceBase('angoli') }), creaTesto(t, { nome: 'Didascalia', testo: 'tutti insieme, per una volta', x: w / 2, y: h * 0.89, stile: stileDiario(t, 50) })]),
  'album-4': (t) => pagina(A4, { nome: 'Quattro foto', modo: 'diario', sfondo: carta() }, (w, h) => [...griglia(w, h * 0.88, 2, 2, 90, 44, 0).map((r, i) => posto(r.x + r.w / 2, r.y + r.h / 2, r.w, r.h, { rot: [-1.5, 1, 1.4, -1][i]!, cornice: corniceBase('polaroid', { spessore: 22 }) })), creaTesto(t, { nome: 'Didascalia', testo: 'nell’ordine sbagliato', x: w / 2, y: h * 0.93, stile: stileDiario(t, 48) })]),
  'album-testo': (t) => pagina(A4, { nome: 'Foto e racconto', modo: 'diario', sfondo: carta('#ddd2bd', 'quaderno') }, (w, h) => [posto(w * 0.5, h * 0.27, w * 0.74, h * 0.38, { rot: -2, cornice: corniceBase('strappata') }), creaTesto(t, { nome: 'Racconto', testo: 'Quel giorno abbiamo sbagliato strada due volte. Nessuno guardava la mappa, e nessuno aveva voglia di guardarla.', x: w * 0.54, y: h * 0.67, w: w * 0.7, allinea: 'sinistra', stile: stileDiario(t, 50, { interlinea: 1.35 }) }), creaAdesivo(t, { nome: 'Rondine', disegno: 'rondine', x: w * 0.8, y: h * 0.9, w: 130, h: 130, colore: t.inchiostro })]),
  'album-tappa': (t) => pagina(A4, { nome: 'Tappa', modo: 'diario', sfondo: carta() }, (w, h) => [creaAdesivo(t, { nome: 'Mappa', disegno: 'mappa', x: w * 0.5, y: h * 0.17, w: 420, h: 420, colore: '#7a86b8', spessore: 3 }), creaTesto(t, { nome: 'Luogo', testo: 'Prima tappa', x: w / 2, y: h * 0.37, stile: stileTesto('permanent-marker-400', 70, t.inchiostro) }), posto(w * 0.32, h * 0.64, w * 0.46, h * 0.36, { rot: -3, cornice: corniceBase('polaroid') }), posto(w * 0.72, h * 0.7, w * 0.42, h * 0.32, { rot: 4, cornice: corniceBase('cartolina', { spessore: 18 }) })]),
};
export const NOMI_PAGINE_ALBUM: Record<string, string> = { 'album-1': 'Una foto', 'album-2': 'Due foto', 'album-3': 'Tre foto', 'album-4': 'Quattro foto', 'album-testo': 'Foto e racconto', 'album-tappa': 'Tappa di viaggio', 'album-copertina': 'Copertina' };

export const MODELLI: readonly ModelloPronto[] = S;
export const modello = (k: string): ModelloPronto | undefined => S.find((m) => m.chiave === k);

