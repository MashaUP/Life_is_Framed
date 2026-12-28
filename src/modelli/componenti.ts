// Catalogo dei pezzi pronti: ciò che si trascina sulla scena. Lo usano i cassetti dell'editor e la Libreria.
// Ogni voce crea elementi normali, tutti modificabili uno per uno.
import { nuovoId } from '../nucleo/id.ts';
import { linguaApp, t as tt } from '../nucleo/lingue.ts';
import type { Cornice, Elemento, ElFreccia, ElNota, Glifo, Tema, TipoCarta, TipoCornice, Lingua } from '../nucleo/tipi.ts';
import {
  creaAdesivo, creaCapitolo, creaDialogo, creaEtichetta, creaFreccia, creaFumetto, creaGlifo, creaHud, creaMirino, creaNota, creaOverlay, creaPrompt, creaScelta, creaScelteFatte, creaTesto, NOMI_EFFETTI, NOMI_HUD, stileDiario, stileGioco, stileTesto,
} from '../nucleo/valori.ts';
import { AZIONI, GLIFI, testoAzione } from './azioni.ts';
import { DISEGNI, disegno, NOMI_CATEGORIE_DISEGNI } from './disegni.ts';

export type GruppoComponente = 'azioni' | 'tasti' | 'etichette' | 'testi' | 'dialoghi' | 'scelte' | 'hud' | 'capitoli' | 'carta' | 'adesivi' | 'frecce' | 'fumetti' | 'effetti' | 'cornici';
export const NOMI_COMPONENTI: Record<GruppoComponente, string> = {
  azioni: 'Azioni', tasti: 'Tasti', etichette: 'Nomi ed etichette', testi: 'Testi', dialoghi: 'Dialoghi', scelte: 'Scelte', hud: 'Interfaccia di gioco', capitoli: 'Titoli e luoghi', carta: 'Carta e nastro', adesivi: 'Adesivi', frecce: 'Frecce', fumetti: 'Fumetti', effetti: 'Effetti', cornici: 'Cornici',
};

export interface Componente { chiave: string; nome: string; gruppo: GruppoComponente; sezione?: string; tag?: string; crea: (t: Tema, lingua: Lingua) => Elemento[]; /** Le cornici non si aggiungono: vestono la foto scelta. */ cornice?: TipoCornice; /** Che cos'ha di diverso questa cornice da quella di serie. */ con?: Partial<Cornice>; /** L'effetto che accende: con lo stesso tocco si spegne. */ effetto?: keyof typeof NOMI_EFFETTI; /** Colore di sfondo dell'anteprima, se il pezzo è scuro. */ chiaro?: boolean }

const c = (chiave: string, nome: string, gruppo: GruppoComponente, crea: Componente['crea'], x: Partial<Componente> = {}): Componente => ({ chiave, nome, gruppo, crea, ...x });
const b = (chi: string, testo: string, lato: 'sinistra' | 'destra' = 'sinistra', colore = ''): { id: string; chi: string; testo: string; colore: string; ritratto: null; lato: 'sinistra' | 'destra' } => ({ id: nuovoId(), chi, testo, colore, ritratto: null, lato });
const L = (valore: string): Glifo => ({ genere: 'lettera', valore });

const azioni: Componente[] = [
  ...AZIONI.map((a) => c(`azione:${a.chiave}`, a.testi[linguaApp()], 'azioni', (t, l) => [creaPrompt(t, { nome: testoAzione(a.chiave, l), chiavi: [a.chiave], disposizione: 'riga', lingua: l })], { sezione: 'Una sola azione', tag: Object.values(a.testi).join(' ') })),
  c('azioni:croce-2', 'Due azioni a croce', 'azioni', (t, l) => [creaPrompt(t, { chiavi: ['guarda', 'parla'], lingua: l })], { sezione: 'Più azioni' }),
  c('azioni:croce-3', 'Tre azioni a croce', 'azioni', (t, l) => [creaPrompt(t, { chiavi: ['guarda', 'accarezza', 'parla'], lingua: l })], { sezione: 'Più azioni' }),
  c('azioni:croce-4', 'Quattro azioni a croce', 'azioni', (t, l) => [creaPrompt(t, { chiavi: ['guarda', 'usa', 'scatta', 'lascia'], lingua: l })], { sezione: 'Più azioni' }),
  c('azioni:spenti', 'Con gli altri tasti spenti', 'azioni', (t, l) => { const p = creaPrompt(t, { chiavi: ['scatta', 'guarda'], lingua: l, altriTasti: 'spenti', distanza: 0.92 }); return [{ ...p, azioni: p.azioni.map((a, i) => ({ ...a, glifo: L(i ? 'Y' : 'X') })) }]; }, { sezione: 'Più azioni', tag: 'controller joypad grigi' }),
  c('azioni:forme', 'Con le forme del controller', 'azioni', (t, l) => { const p = creaPrompt(t, { chiavi: ['scatta', 'guarda'], lingua: l, altriTasti: 'chiari', distanza: 0.92 }); return [{ ...p, azioni: p.azioni.map((a, i) => ({ ...a, glifo: { genere: 'forma' as const, valore: i ? 'triangolo' : 'quadrato' } })) }]; }, { sezione: 'Più azioni', tag: 'controller joypad triangolo quadrato cerchio croce' }),
  c('azioni:mouse', 'Sopra e sotto il mouse', 'azioni', (t, l) => [creaPrompt(t, { chiavi: ['guarda', 'parla'], disposizione: 'arco', lingua: l, azioni: [{ id: nuovoId(), glifo: { genere: 'freccia', valore: 'su' }, testo: testoAzione('guarda', l), verbo: 'guarda', icona: null }, { id: nuovoId(), glifo: { genere: 'freccia', valore: 'giu' }, testo: testoAzione('parla', l), verbo: 'parla', icona: null }] })], { sezione: 'Più azioni', tag: 'pc computer clic' }),
  c('azioni:lista-3', 'Elenco di azioni', 'azioni', (t, l) => [creaPrompt(t, { chiavi: ['guarda', 'leggi', 'raccogli'], disposizione: 'lista', lingua: l })], { sezione: 'Più azioni' }),
  c('azioni:arco-4', 'Azioni intorno al mouse', 'azioni', (t, l) => [creaPrompt(t, { chiavi: ['guarda', 'esamina', 'usa', 'scatta'], disposizione: 'arco', lingua: l })], { sezione: 'Più azioni', tag: 'pc computer' }),
  c('azioni:riga-2', 'Azioni in riga', 'azioni', (t, l) => [creaPrompt(t, { chiavi: ['scatta', 'riavvolgi'], disposizione: 'riga', fondo: 'striscia', lingua: l })], { sezione: 'Più azioni' }),
  c('azioni:tastiera', 'Azioni da tastiera', 'azioni', (t, l) => { const p = creaPrompt(t, { chiavi: ['guarda', 'usa'], disposizione: 'lista', lingua: l }); return [{ ...p, azioni: p.azioni.map((a, i) => ({ ...a, glifo: { genere: 'tasto', valore: i ? 'F' : 'E' } })) }]; }, { sezione: 'Più azioni', tag: 'pc tasti' }),
];

const etichette: Componente[] = [
  c('etichetta:nome', 'Nome con freccia', 'etichette', (t) => [creaEtichetta(t, { testo: 'Nome' })], { tag: 'personaggio' }),
  c('etichetta:oggetto', 'Oggetto', 'etichette', (t) => [creaEtichetta(t, { testo: 'Vecchia radio', stile: stileGioco(t, 34), freccia: { ...t.freccia, spessore: 3.5 } })]),
  c('etichetta:descrizione', 'Nome e descrizione', 'etichette', (t) => [creaEtichetta(t, { testo: 'Finestra', descrizione: 'Da qui si vede tutto il porto.' })]),
  c('etichetta:stato', 'Nome con stato', 'etichette', (t) => [creaEtichetta(t, { testo: 'Diario', stato: 'Nuovo' })], { tag: 'nuovo visto importante' }),
  c('etichetta:tratteggiata', 'Linea tratteggiata', 'etichette', (t) => [creaEtichetta(t, { testo: 'Impronte', freccia: { ...t.freccia, tratteggio: true, punta: 'punto' } })]),
  c('etichetta:nastro', 'Su nastro di carta', 'etichette', (t) => [creaEtichetta(t, { testo: 'Con mia sorella', fondo: 'nastro', coloreFondo: '#e3d8c4', stile: stileDiario(t, 42), freccia: { ...t.freccia, colore: t.colore } })], { tag: 'diario' }),
  c('etichetta:prospettiva', 'In prospettiva', 'etichette', (t) => [creaEtichetta(t, { testo: 'Via del Mare', prospettiva: { x: 14, y: -10 }, sottolinea: true })], { tag: 'muro strada inclinata' }),
  c('etichetta:nota', 'Annotazione', 'etichette', (t) => [creaEtichetta(t, { testo: 'proprio qui!', stile: { ...stileGioco(t, 44), font: t.fontDiario }, rot: -6, freccia: { ...t.freccia, curva: 0.45, tremolio: 40 } })]),
  c('etichetta:marcatore', 'Segnaposto', 'etichette', (t) => [creaAdesivo(t, { nome: 'Segnaposto', disegno: 'segnaposto', w: 78, h: 78, spessore: 6, anima: 'galleggia' })], { tag: 'punto luogo marcatore' }),
];

const testi: Componente[] = [
  c('testo:libero', 'Testo', 'testi', (t) => [creaTesto(t)]),
  c('testo:mano', 'Scritto a mano', 'testi', (t) => [creaTesto(t, { testo: 'una giornata così', stile: { ...stileGioco(t, 64), font: t.fontDiario }, rot: -3 })], { tag: 'corsivo' }),
  c('testo:titolo', 'Titolo sottile', 'testi', (t) => [creaTesto(t, { testo: 'Settembre', stile: stileTesto(t.fontTitoli, 96, t.colore, { spaziatura: 0.14, ombra: { attiva: true, colore: '#05070f', sfoca: 14, dx: 0, dy: 2 } }) })]),
  c('testo:pennarello', 'Pennarello', 'testi', (t) => [creaTesto(t, { testo: 'NON DIMENTICARE', stile: stileTesto('permanent-marker-400', 62, t.colore), rot: -4 })]),
  c('testo:macchina', 'Macchina da scrivere', 'testi', (t) => [creaTesto(t, { testo: '7 ottobre, ore 18:42', stile: stileTesto('special-elite-400', 38, t.colore) })]),
  c('testo:riquadro', 'Pensiero', 'testi', (t) => [creaTesto(t, { testo: 'Forse dovrei tornare indietro.', fondo: 'pennello', stile: { ...stileGioco(t, 38), corsivo: true } })], { tag: 'monologo' }),
];

const dialoghi: Componente[] = [
  c('dialogo:sottotitolo', 'Sottotitolo', 'dialoghi', (t) => [creaDialogo(t, { aspetto: 'sottotitolo', opacitaFondo: 0, virgolette: true, battute: [b('', 'Che bella luce, oggi.')] })]),
  c('dialogo:nome', 'Chi parla, e cosa dice', 'dialoghi', (t) => [creaDialogo(t, { aspetto: 'sottotitolo', opacitaFondo: 0, battute: [b('Marta', 'Non mi avevi detto che si vedeva il mare.')] })], { tag: 'personaggio' }),
  c('dialogo:riquadro', 'Riquadro di dialogo', 'dialoghi', (t) => [creaDialogo(t, { aspetto: 'riquadro', opacitaFondo: 0.72, allinea: 'sinistra', battute: [b('Marta', 'Se restiamo ancora un po’, vediamo accendersi il faro.')] })]),
  c('dialogo:ritratto', 'Con ritratto', 'dialoghi', (t) => [creaDialogo(t, { aspetto: 'riquadro', opacitaFondo: 0.72, allinea: 'sinistra', mostraRitratto: true, battute: [b('Marta', 'Scatta adesso, prima che cambi la luce!')] })], { tag: 'foto faccia' }),
  c('dialogo:due', 'Conversazione a due', 'dialoghi', (t) => [creaDialogo(t, { aspetto: 'riquadro', opacitaFondo: 0.72, allinea: 'sinistra', attiva: -1, battute: [b('Marta', 'Torniamo domani?', 'sinistra', '#c3c6ff'), b('Leo', 'Domani, e anche dopodomani.', 'destra', '#ffb98a')] })]),
  c('dialogo:sequenza', 'Più battute, una alla volta', 'dialoghi', (t) => [creaDialogo(t, { battute: [b('Marta', 'Hai sentito?'), b('Leo', 'Era il vento.'), b('Marta', 'Il vento non sa il mio nome.')] })], { tag: 'sequenza anteprima' }),
  c('dialogo:cinema', 'Cinematografico', 'dialoghi', (t) => [creaDialogo(t, { aspetto: 'cinema', opacitaFondo: 0.7, w: 1100, battute: [b('', 'Certe estati finiscono in un pomeriggio.')] })]),
  c('dialogo:messaggi', 'Messaggi sul telefono', 'dialoghi', (t) => [creaDialogo(t, { aspetto: 'messaggi', w: 520, attiva: -1, allinea: 'sinistra', stile: stileTesto('patrick-hand-400', 32, '#ffffff'), battute: [b('Leo', 'Dove sei?', 'sinistra'), b('Io', 'Al molo. Porta la macchina fotografica!', 'destra')] })], { tag: 'sms chat' }),
];

const op = (testo: string, g: string, nota = '', icona: string | null = null): { id: string; testo: string; nota: string; glifo: Glifo; icona: string | null } => ({ id: nuovoId(), testo, nota, glifo: L(g), icona });
const scelte: Componente[] = [
  c('scelta:due', 'Due strade', 'scelte', (t) => [creaScelta(t)]),
  c('scelta:lista', 'Tre risposte', 'scelte', (t) => [creaScelta(t, { disposizione: 'lista', scelta: 1, domanda: 'Come rispondo?', opzioni: [op('Hai ragione.', 'X'), op('Non ne sono sicura.', 'Y'), op('Cambiamo argomento?', 'B')] })]),
  c('scelta:croce', 'Quattro opzioni a croce', 'scelte', (t) => [creaScelta(t, { disposizione: 'croce', scelta: -1, domanda: '', w: 760, opzioni: [op('Entrare', 'Y'), op('Bussare', 'X'), op('Aspettare', 'B'), op('Andarsene', 'A')] })]),
  c('scelta:icone', 'Con icone e conseguenze', 'scelte', (t) => [creaScelta(t, { fondo: 'riquadro', scelta: -1, opzioni: [op('Tenere la lettera', 'X', 'Nessuno lo saprà', 'lettera'), op('Restituirla', 'B', 'Marta capirà', 'cuore')] })]),
  c('scelta:esiti', 'Scelte fatte, con spunta e x', 'scelte', (t) => [creaScelteFatte(t)], { tag: 'fine capitolo riepilogo tick spunta croce sì no conseguenze' }),
];

const CARTE: readonly [TipoCarta, string, string, Partial<ElNota>][] = [
  ['strappata', 'Foglio strappato', '#e8dfd0', {}], ['righe', 'Pagina a righe', '#f3eee2', { w: 420, h: 300, testo: 'Cose da ricordare:\nil rumore del mare,\nil freddo alle mani.', allinea: 'sinistra' }], ['quadretti', 'Pagina a quadretti', '#eef0ea', { w: 380, h: 280 }], ['foglietto', 'Foglietto adesivo', '#f4d97a', { w: 260, h: 250, testo: 'Tornare qui!', rot: -4 }],
  ['liscia', 'Cartoncino', '#e3d3b8', { w: 380, h: 220 }], ['etichetta', 'Cartellino', '#d8c3a0', { w: 330, h: 130, testo: 'Estate' }], ['nastro', 'Striscia di nastro', '#d9c7a3', { w: 300, h: 74, testo: '' }],
];
const carta: Componente[] = [
  ...CARTE.map(([k, nome, colore, x]) => c(`carta:${k}`, nome, 'carta', (t) => [creaNota(t, { nome, carta: k, colore, ...x })], { chiaro: true })),
  c('carta:nastro-azzurro', 'Nastro azzurro', 'carta', (t) => [creaNota(t, { nome: 'Nastro', carta: 'nastro', colore: '#9fc3d9', testo: '', w: 260, h: 68, rot: -6 })]),
  c('carta:nastro-rosa', 'Nastro rosa', 'carta', (t) => [creaNota(t, { nome: 'Nastro', carta: 'nastro', colore: '#e5a9b4', testo: '', w: 260, h: 68, rot: 5 })]),
  c('carta:nastro-scuro', 'Nastro da pacchi', 'carta', (t) => [creaNota(t, { nome: 'Nastro', carta: 'nastro', colore: '#b08a5a', testo: '', w: 280, h: 78 })]),
  c('carta:elenco', 'Elenco con caselle', 'carta', (t) => [creaNota(t, { nome: 'Elenco', carta: 'righe', colore: '#f3eee2', w: 430, h: 330, allinea: 'sinistra', caselle: true, testo: '[x] Pellicola\n[x] Quaderno\n[ ] Coraggio' })], { chiaro: true, tag: 'lista cose da fare' }),
  c('carta:fissata', 'Biglietto con nastro', 'carta', (t) => [creaNota(t, { nastro: true, testo: 'Un giorno riderò\ndi tutto questo.', w: 430, h: 200, rot: 2 })], { chiaro: true }),
];

const FRECCE: readonly [string, string, Partial<ElFreccia['stile']>, Partial<ElFreccia>][] = [
  ['curva', 'Freccia curva', { curva: 0.5 }, {}], ['dritta', 'Freccia dritta', { curva: 0 }, { da: { x: -110, y: 0 }, a: { x: 110, y: 0 } }], ['tratteggiata', 'Tratteggiata', { tratteggio: true, curva: 0.35 }, {}], ['piena', 'Punta piena', { punta: 'piena', curva: 0.2, spessore: 6 }, {}],
  ['grande', 'Punta grande', { punta: 'triangolo', curva: 0.34, spessore: 3.6, grandezza: 26 }, {}], ['onda', 'A onda', { forma: 'onda', punta: 'triangolo', spessore: 3.6, grandezza: 23 }, { da: { x: -130, y: 30 }, a: { x: 130, y: -20 } }], ['ricciolo', 'Con un ricciolo', { forma: 'ricciolo', punta: 'triangolo', curva: 0.3, spessore: 3.6, grandezza: 23 }, { da: { x: -130, y: 30 }, a: { x: 130, y: 0 } }], ['gomito', 'A gomito', { forma: 'gomito', punta: 'triangolo', spessore: 3.6, grandezza: 23 }, { da: { x: -100, y: -60 }, a: { x: 80, y: 70 } }],
  ['uncino', 'Uncino', { forma: 'uncino', curva: -0.24, spessore: 4.5, grandezza: 24 }, { da: { x: -60, y: 90 }, a: { x: 110, y: 10 } }], ['gesso', 'Di gesso', { gesso: true, curva: -0.42, spessore: 13, grandezza: 46, tremolio: 30 }, { da: { x: -110, y: 90 }, a: { x: 90, y: -50 } }],
  ['doppia', 'Due punte', { puntaInizio: 'aperta', curva: 0.3 }, {}], ['linea', 'Linea con punto', { punta: 'punto', curva: 0.12 }, {}], ['cerchio', 'Linea con cerchio', { punta: 'cerchio', curva: 0.25 }, {}], ['mano', 'Molto incerta', { tremolio: 70, curva: 0.7, spessore: 5 }, {}],
];
// Parole da attaccare come adesivi: chiave, testo, carattere, grandezza, inclinazione, colore (vuoto = quello del tema)
const SCRITTE: readonly [string, string, 'diario' | 'marcatore' | 'gioco' | 'macchina' | 'fumetto', number, number, string?][] = [
  ['wow', tt('wow!'), 'marcatore', 92, -8, '#f4c95d'], ['no', tt('NO.'), 'marcatore', 104, 5, '#e0474f'], ['si', tt('sì!'), 'diario', 104, -6, '#7fc58a'], ['boh', tt('boh'), 'diario', 88, 4], ['ricorda', tt('ricorda!'), 'diario', 78, -4, '#ffb98a'], ['mai-piu', tt('mai più'), 'marcatore', 74, 3], ['ancora', tt('ancora'), 'diario', 84, -3],
  ['noi', tt('noi due'), 'diario', 80, -5, '#ff94a4'], ['amici', tt('amici veri'), 'diario', 72, 3], ['famiglia', tt('casa'), 'diario', 88, -2], ['qui', tt('sono qui'), 'gioco', 66, 2], ['ti-vedo', tt('ti vedo'), 'gioco', 64, -3], ['mi-manchi', tt('mi manchi'), 'diario', 74, -4, '#a5a8ff'], ['per-sempre', tt('per sempre'), 'diario', 76, 2],
  ['estate', tt('estate'), 'diario', 96, -5, '#f4c95d'], ['inverno', tt('inverno'), 'diario', 88, 3, '#8fb7e8'], ['notte', tt('tardi, di notte'), 'gioco', 58, -2], ['oggi', tt('oggi'), 'marcatore', 86, -3], ['un-giorno', tt('un giorno…'), 'diario', 78, 3], ['quel-giorno', tt('quel giorno lì'), 'diario', 68, -3], ['prima', tt('prima'), 'macchina', 60, 0], ['dopo', tt('dopo'), 'macchina', 60, 0],
  ['ascolta', tt('ascolta'), 'gioco', 66, -4], ['respira', tt('respira'), 'diario', 82, 2, '#8fe3bb'], ['corri', tt('corri!'), 'fumetto', 96, -7, '#ffb98a'], ['aspetta', tt('aspetta…'), 'gioco', 64, 2], ['importante', tt('IMPORTANTE'), 'marcatore', 60, -3, '#e0474f'], ['segreto', tt('segreto'), 'macchina', 58, 4], ['continua', tt('continua…'), 'diario', 74, -2], ['fine', tt('fine'), 'diario', 96, 0], ['grazie', tt('grazie'), 'diario', 84, -4, '#ff94a4'], ['che-giornata', tt('che giornata!'), 'diario', 70, 3],
];
const CARATTERI = { diario: '', marcatore: 'permanent-marker-400', gioco: '', macchina: 'special-elite-400', fumetto: 'bangers-400' } as const;
const scritte: Componente[] = SCRITTE.map(([k, testo, come, lato, rot, colore]) => c(`scritta:${k}`, testo.charAt(0).toLocaleUpperCase() + testo.slice(1), 'adesivi', (t) => [creaTesto(t, { nome: testo, testo, rot, stile: { ...stileGioco(t, lato), ...(come === 'diario' ? { font: t.fontDiario } : CARATTERI[come] ? { font: CARATTERI[come] } : {}), ...(colore ? { colore } : {}) } })], { sezione: 'Parole scritte a mano', tag: 'scritta parola testo' }));

const frecce: Componente[] = [
  ...FRECCE.map(([k, nome, s, x]) => c(`freccia:${k}`, nome, 'frecce', (t) => { const f = creaFreccia(t, { nome, ...x }); return [{ ...f, stile: { ...f.stile, ...s } }]; })),
  c('freccia:mossa', 'Freccia che si muove', 'frecce', (t) => [creaFreccia(t, { nome: 'Freccia animata', anima: 'galleggia' })], { tag: 'animata' }),
];

const fumetti: Componente[] = [
  c('fumetto:parlato', 'Parlato', 'fumetti', () => [creaFumetto()]), c('fumetto:pensiero', 'Pensiero', 'fumetti', () => [creaFumetto({ forma: 'pensiero', testo: 'E se avessi detto di no?' })]),
  c('fumetto:grido', 'Grido', 'fumetti', () => [creaFumetto({ forma: 'grido', testo: 'CORRI!', stile: stileTesto('bangers-400', 62, '#10131f'), w: 320, h: 190 })]),
  c('fumetto:didascalia', 'Didascalia', 'fumetti', () => [creaFumetto({ forma: 'didascalia', testo: 'Intanto, dall’altra parte della città…', colore: '#f8e7a8', w: 430, h: 92 })]),
  c('fumetto:suono', 'Rumore', 'fumetti', (t) => [creaTesto(t, { nome: 'Rumore', testo: 'CLICK!', rot: -9, stile: stileTesto('bangers-400', 110, '#f4c95d', { bordo: { spessore: 7, colore: '#10131f' } }) })], { tag: 'onomatopea' }),
];

const cornici: Componente[] = ([['nessuna', 'Senza cornice'], ['polaroid', 'Istantanea'], ['cartolina', 'Cartolina'], ['strappata', 'Bordo strappato'], ['nastro', 'Fissata con nastro'], ['angoli', 'Angolini da album'], ['pellicola', 'Pellicola'], ['pennello', 'Fondo a pennellate'], ['bordo-mano', 'Cornice disegnata'], ['sottile', 'Filo sottile'], ['fumetto', 'Vignetta']] as [TipoCornice, string][])
  .flatMap(([k, nome]) => [c(`cornice:${k}`, nome, 'cornici', () => [], { cornice: k }), ...(k === 'polaroid' ? [c('cornice:consumata', 'Istantanea consumata', 'cornici', () => [], { cornice: k, con: { usura: 72 }, tag: 'vecchia sporca macchiata rovinata' }), c('cornice:pila', 'Pila di istantanee', 'cornici', () => [], { cornice: k, con: { pila: 3 }, tag: 'mazzo foto sotto' })] : [])]);

const NOMI_TASTI: Record<string, string> = { 'freccia:su': 'Freccia in su', 'freccia:giu': 'Freccia in giù', 'freccia:sinistra': 'Freccia a sinistra', 'freccia:destra': 'Freccia a destra', 'freccia:croce': 'Croce direzionale', 'mouse:sinistro': 'Clic sinistro', 'mouse:destro': 'Clic destro', 'mouse:centro': 'Rotella del mouse', 'mouse:muovi': 'Muovi il mouse' };
/** Come si chiama un tasto quando sta da solo: le lettere del controller restano lettere, quelle della tastiera si distinguono. */
export const nomeTasto = (g: Glifo): string => NOMI_TASTI[`${g.genere}:${g.valore}`] ?? (g.genere === 'tasto' ? `Tasto ${g.valore}` : disegno(g.valore)?.nome ?? g.valore);

export const COMPONENTI: readonly Componente[] = [
  ...azioni,
  ...GLIFI.flatMap((g) => g.glifi.map((x) => c(`tasto:${x.genere}:${x.valore}`, nomeTasto(x), 'tasti', (t) => [creaGlifo(t, { nome: x.genere === 'lettera' ? `Tasto ${x.valore}` : nomeTasto(x), glifo: x })], { sezione: g.gruppo }))),
  ...etichette, ...testi, ...dialoghi, ...scelte,
  ...(Object.keys(NOMI_HUD) as (keyof typeof NOMI_HUD)[]).map((k) => c(`hud:${k}`, NOMI_HUD[k], 'hud', (t) => [creaHud(t, k)])),
  c('hud:conseguenza', 'Conseguenza con la farfalla', 'hud', (t) => [creaHud(t, 'avviso', { nome: 'Avviso di conseguenza', testo: 'Questa scelta avrà conseguenze…', icona: 'farfalla-tratti' })], { tag: 'farfalla effetto azione scelta avviso' }),
  c('hud:tieni-premuto', 'Tieni premuto per riavvolgere', 'hud', (t) => [creaTesto(t, { nome: 'Suggerimento', testo: 'Tieni premuto [L2] per riavvolgere\nIntanto, tieni premuto [R2] per andare più veloce', allinea: 'sinistra', stile: stileGioco(t, 34) })], { tag: 'riavvolgi rewind tempo suggerimento' }),
  c('hud:sfoglia', 'Precedente, successiva, indietro', 'hud', (t) => { const gruppo = nuovoId('gruppo'); return ['Precedente', 'Successiva', 'Indietro'].map((testo, i) => creaTesto(t, { nome: testo, testo, gruppo, x: (i - 1) * 215, stile: stileGioco(t, 34) })); }, { tag: 'sfoglia album comandi foto' }),
  c('hud:bivio', 'Due strade e il mouse', 'hud', (t, l) => [creaPrompt(t, { nome: 'Bivio', disposizione: 'arco', lingua: l, distanza: 1.15, testo: stileGioco(t, 60), azioni: ['ENTRA', 'RESTA FUORI'].map((testo, i) => ({ id: nuovoId(), glifo: { genere: 'freccia' as const, valore: i ? 'destra' : 'sinistra' }, testo, verbo: null, icona: null })) })], { tag: 'scelta mouse decidi' }),
  c('hud:mirino', 'Mirino della fotocamera', 'hud', () => [creaMirino(1440, 1080)], { tag: 'camera fotocamera' }),
  c('capitolo:minimo', 'Capitolo essenziale', 'capitoli', (t) => [creaCapitolo(t, 'minimo')]), c('capitolo:cinema', 'Capitolo da cinema', 'capitoli', (t) => [creaCapitolo(t, 'cinema')]),
  c('capitolo:luogo', 'Nome del luogo', 'capitoli', (t) => [creaCapitolo(t, 'luogo')]), c('capitolo:diario', 'Apertura da diario', 'capitoli', (t) => [creaCapitolo(t, 'diario')], { chiaro: true }),
  ...carta,
  ...DISEGNI.map((d) => c(`adesivo:${d.chiave}`, d.nome, 'adesivi', (t) => { const r = d.rapporto ?? 1; return [creaAdesivo(t, { nome: d.nome, disegno: d.chiave, ...(d.pieno ? { riempi: t.colore } : {}), w: r >= 1 ? 160 * Math.min(1.8, r) : 160 * r, h: r >= 1 ? (160 * Math.min(1.8, r)) / r : 160 })]; }, { sezione: NOMI_CATEGORIE_DISEGNI[d.categoria], ...(d.tag ? { tag: d.tag } : {}) })),
  ...scritte, ...frecce, ...fumetti,
  ...(Object.keys(NOMI_EFFETTI) as (keyof typeof NOMI_EFFETTI)[]).map((k) => c(`effetto:${k}`, NOMI_EFFETTI[k], 'effetti', () => [creaOverlay(k)], { effetto: k })),
  ...cornici,
];
const INDICE = new Map(COMPONENTI.map((x) => [x.chiave, x]));
export const componente = (k: string): Componente | undefined => INDICE.get(k);

const semplice = (t: string): string => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export function cercaComponenti(testo: string, gruppi?: readonly GruppoComponente[]): Componente[] {
  const parole = semplice(testo).split(/\s+/).filter(Boolean);
  return COMPONENTI.filter((x) => (!gruppi || gruppi.includes(x.gruppo)) && (!parole.length || parole.every((p) => semplice(`${x.nome} ${x.tag ?? ''} ${x.sezione ?? ''} ${NOMI_COMPONENTI[x.gruppo]}`).includes(p))));
}
