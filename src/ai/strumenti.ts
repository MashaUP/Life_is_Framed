// L'elenco chiuso di ciò che l'assistente può fare. Un passo arriva da una frase, da un'automazione o da un modello linguistico:
// qui si controlla che lo strumento esista, che i valori siano quelli previsti e che ci sia il permesso. Tutto il resto si scarta.
import { NOMI_EFFETTI, NOMI_HUD, NOMI_MODO } from '../nucleo/valori.ts';
import { SUONI_PRONTI, suonoPronto } from '../dati/sintesi.ts';
import { disegno } from '../modelli/disegni.ts';
import { PRESET } from '../modelli/preset.ts';
import { TEMI } from '../modelli/temi.ts';
import { FORMATI } from '../modelli/pagine.ts';
import { data, en, LINGUE, nomeLingua, t, tn } from '../nucleo/lingue.ts';
import type { ElHud, ElOverlay, Lingua, Modo } from '../nucleo/tipi.ts';
import type { Passo } from './capisci.ts';
import { COSE } from './cose.ts';

/** Le famiglie di permessi: si accendono e si spengono nelle impostazioni dell'assistente. */
export type Permesso = 'scena' | 'bozze' | 'ordine' | 'testi';
export const NOMI_PERMESSI: Record<Permesso, { nome: string; spiega: string }> = {
  scena: { nome: 'Cambiare la scena aperta', spiega: 'Contorni, luce, testi, adesivi. Un solo «Annulla» toglie tutto.' },
  bozze: { nome: 'Creare progetti e ricordi', spiega: 'Storie, album, tavole e ricordi nuovi. Quelli che hai già non si toccano.' },
  ordine: { nome: 'Mettere in ordine', spiega: 'Etichette, archivio, collegamenti tra ricordi e giochi. Prima vedi l’elenco.' },
  testi: { nome: 'Suggerire testi', spiega: 'Titoli, didascalie, dialoghi. Sono proposte, e si riconoscono come tali.' },
};

type Campo =
  | { t: 'testo'; max: number } | { t: 'numero'; da: number; a: number; intero?: true } | { t: 'si' } | { t: 'colore' } | { t: 'uno'; di: readonly string[] } | { t: 'elenco'; di: readonly string[] | null; max: number } | { t: 'battute'; max: number };
/** Dove agisce: sulla pagina, sulla storia intera, creando qualcosa di nuovo, sull'archivio, o solo mostrando. */
export type Dove = 'pagina' | 'storia' | 'nuovo' | 'archivio' | 'mostra';

export interface Strumento {
  id: string; nome: string; dove: Dove; permesso: Permesso | null;
  /** Guarda la foto con le reti neurali del dispositivo. */
  guarda?: true;
  campi: Readonly<Record<string, Campo>>;
  /** Il passo in parole, con i suoi valori. */
  dice: (v: Record<string, unknown>) => string;
  /** Spiegazione per i modelli linguistici, in inglese: consumano meno e la capiscono tutti. */
  per: string;
  /** Il cassetto dove la stessa cosa si fa a mano. */
  mano?: string;
}

const ATMOSFERE = PRESET.map((p) => p.id), EFFETTI = ['polvere', 'graffi', 'nebbia', 'luce', 'bande', 'particelle', 'riavvolgi', 'vignetta', 'velo', 'pellicola', 'scie', 'striscia', 'bordo', 'riflesso', 'pioggia', 'lampi', 'neve'] as const, PEZZI = Object.keys(NOMI_HUD) as ElHud['componente'][];
export const REGOLE = ['esposizione', 'contrasto', 'saturazione', 'temperatura', 'ombre', 'luci', 'neri', 'dipinto', 'matita', 'sfocatura', 'bloom', 'morbido', 'vignetta', 'grana'] as const;
const NOMI_REGOLE: Record<(typeof REGOLE)[number], [string, string]> = { esposizione: [t('più luce'), t('meno luce')], contrasto: [t('più contrasto'), t('meno contrasto')], saturazione: [t('colori più vivi'), t('colori più spenti')], temperatura: [t('luce più calda'), t('luce più fredda')], ombre: [t('ombre più chiare'), t('ombre più scure')], luci: [t('luci più forti'), t('luci più morbide')], neri: [t('neri più slavati'), t('neri più profondi')], dipinto: [t('più pittura'), t('meno pittura')], matita: [t('più matita'), t('meno matita')], sfocatura: [t('sfondo sfocato'), t('sfondo più nitido')], bloom: [t('luce diffusa'), t('meno luce diffusa')], morbido: [t('più morbida'), t('più nitida')], vignetta: [t('bordi più scuri'), t('bordi più chiari')], grana: [t('più grana'), t('meno grana')] };
export const GENERI = { storia: 'Storia', fumetto: t('Fumetto¦tavola'), storyboard: 'Storyboard', album: 'Album', scrapbook: 'Pagina di quaderno', cartolina: 'Cartolina', muro: 'Muro di foto' } as const;
export const TOGLI = { contorni: t('i contorni'), nomi: t('i nomi'), azioni: t('le azioni'), dialoghi: t('i dialoghi'), scelte: t('le scelte'), adesivi: t('gli adesivi'), interfaccia: t('l’interfaccia'), cornice: t('la cornice'), effetti: t('gli effetti'), colore: t('i colori cambiati'), testi: t('i testi'), tutto: t('tutto tranne la foto'), scelto: t('ciò che hai scelto') } as const;
/** Ciò che si può ritoccare con una frase. */
export const RITOCCABILI = { titolo: t('il titolo'), testo: t('i testi'), dialogo: t('il dialogo'), nome: t('i nomi'), azioni: t('le azioni'), scelta: t('la scelta'), adesivi: t('gli adesivi'), interfaccia: t('l’interfaccia'), scelto: t('ciò che hai scelto') } as const;
export const DOVE = { alto: t('in alto'), basso: t('in basso'), sinistra: t('a sinistra'), destra: t('a destra'), centro: t('al centro') } as const;
export const PASSAGGI = { dissolvenza: t('dissolvenza'), taglio: t('taglio netto'), nero: t('passa dal nero'), bianco: t('passa dal bianco'), scorri: t('scorri'), riavvolgi: t('riavvolgimento') } as const;
const COLORI: Readonly<Record<string, string>> = { '#ffffff': t('bianco'), '#10131f': t('nero'), '#e0474f': t('rosso'), '#ffb98a': t('arancione'), '#f4c95d': t('giallo'), '#7fc58a': t('verde'), '#8fb7e8': t('azzurro'), '#6f8dff': t('blu'), '#a5a8ff': t('lilla'), '#ff94a4': t('rosa'), '#bac3e0': t('grigio'), '#f4efe6': t('panna') };
const colore = (v: unknown): string => (typeof v === 'string' ? COLORI[v] ?? v : ''), citato = (v: unknown): string => (typeof v === 'string' && v ? ` «${v.length > 60 ? `${v.slice(0, 58)}…` : v}»` : ''), elenco = (l: readonly string[]): string => l.join(', ');
const cosaIn = (k: unknown, l: Lingua): string => COSE.get(String(k))?.nomi[l].toLowerCase() ?? '';
let lingua: Lingua = 'it';
/** Una cosa riconosciuta si dice nella lingua dei nomi; il nome dato dalla persona resta com'è. */
const nomeCosa = (k: unknown): string => cosaIn(k, lingua) || String(k), accanto = (k: unknown): string => (k ? ` (${t('accanto a: {1}', nomeCosa(k))})` : '');
/** La lingua dei nomi nelle descrizioni dei passi. */
export const linguaPassi = (l: Lingua): void => { lingua = l; };

const s = (id: string, nome: string, dove: Dove, permesso: Permesso | null, per: string, campi: Strumento['campi'], dice: Strumento['dice'], x: Partial<Strumento> = {}): Strumento => ({ id, nome, dove, permesso, per, campi, dice, ...x });

export const STRUMENTI: readonly Strumento[] = [
  // ── Sulla scena ──
  s('ovunque', 'Tutte le scene', 'pagina', 'scena', en`Apply the steps that follow to every page of the open project, not only to the current one.`, {}, () => 'Su tutte le scene del progetto'),
  s('formato', 'Formato', 'pagina', 'scena', en`Change the page aspect ratio (width/height) by cropping the photo.`, { rapporto: { t: 'numero', da: 0.3, a: 3.6 } }, (v) => { const f = FORMATI.find((x) => Math.abs(x.rapporto - Number(v['rapporto'])) < 0.01); return `Formato ${f ? f.nome.toLowerCase() : Number(v['rapporto']).toFixed(2)}`; }, { mano: 'pagina' }),
  s('modo', 'Linguaggio della scena', 'pagina', 'scena', en`Switch the visual language: gioco = narrative game screenshot, diario = handwritten journal page, ibrido = both.`, { modo: { t: 'uno', di: ['gioco', 'diario', 'ibrido'] } }, (v) => `Modalità ${NOMI_MODO[v['modo'] as Modo].toLowerCase()}`, { mano: 'pagina' }),
  s('scena', 'Scena automatica', 'pagina', 'scena', en`Recognize the things in the photo, cut them out, outline them and add names and actions.`, { quanti: { t: 'numero', da: 1, a: 6, intero: true }, azioni: { t: 'numero', da: 0, a: 4, intero: true }, nomi: { t: 'si' } }, () => 'Riconosco le cose nella foto, le ritaglio e scrivo nomi e azioni', { guarda: true, mano: 'soggetti' }),
  s('soggetto', 'Scelta del soggetto', 'pagina', 'scena', en`Find and cut out one thing in the photo. cosa = key of the thing (Italian, e.g. gatto, cane, persona, tazza) or empty for the main subject. chi = a name the user gave to it. tutti = every one of them, not only the clearest.`, { cosa: { t: 'testo', max: 30 }, chi: { t: 'testo', max: 60 }, tutti: { t: 'si' }, nome: { t: 'si' }, azioni: { t: 'numero', da: 0, a: 4, intero: true } }, (v) => (v['chi'] ? t('Cerco «{1}»', String(v['chi'])) : v['cosa'] ? (v['tutti'] ? `Cerco e ritaglio: ${cosaIn(v['cosa'], lingua)} (tutti)` : `Cerco e ritaglio: ${cosaIn(v['cosa'], lingua)}`) : 'Cerco e ritaglio il soggetto principale'), { guarda: true, mano: 'soggetti' }),
  s('contorno', 'Contorno', 'pagina', 'scena', en`Style the outline of the selected subject, or of all subjects. dentro = hand-drawn lines filling the silhouette; dettagli = trace the inner folds too; cerchi = several circles around it, cerchio = one, pelo = furry.`, { colore: { t: 'colore' }, stile: { t: 'uno', di: ['pulito', 'schizzo', 'doppio', 'gesso', 'tratteggio', 'alone', 'cerchi', 'cerchio', 'pelo'] }, spessore: { t: 'uno', di: ['sottile', 'spesso'] }, dentro: { t: 'uno', di: ['linee', 'zigzag', 'gesso'] }, dettagli: { t: 'si' } }, (v) => `Contorno${v['colore'] ? ` ${colore(v['colore'])}` : ''}${v['stile'] ? `, ${({ pulito: t('pulito'), schizzo: t('a schizzo'), doppio: t('doppio'), gesso: t('a gesso'), tratteggio: t('tratteggiato'), alone: t('luminoso'), cerchi: t('a cerchi'), cerchio: t('un cerchio intorno'), pelo: t('a ciuffi') }[String(v['stile'])] ?? '')}` : ''}${v['spessore'] ? `, ${v['spessore'] === 'spesso' ? t('spesso') : t('sottile¦tratto')}` : ''}${v['dentro'] ? `, ${{ linee: t('con le linee dentro'), zigzag: t('con uno zig zag dentro'), gesso: t('con il gesso dentro') }[String(v['dentro'])] ?? ''}` : ''}${v['dettagli'] ? `, ${t('con i dettagli')}` : ''}`, { guarda: true, mano: 'interazioni' }),
  s('atmosfera', 'Atmosfera', 'pagina', 'scena', en`Apply a ready photographic mood to the photo.`, { quale: { t: 'uno', di: ATMOSFERE }, forza: { t: 'numero', da: 10, a: 100, intero: true } }, (v) => `Atmosfera «${PRESET.find((p) => p.id === v['quale'])?.nome ?? ''}»`, { mano: 'atmosfera' }),
  s('regola', 'Luce e colore', 'pagina', 'scena', en`Nudge photo adjustments by the given amounts, -60..60. sfocatura blurs the background.`, Object.fromEntries(REGOLE.map((k) => [k, { t: 'numero', da: -60, a: 60, intero: true } as const])), (v) => { const l = REGOLE.filter((k) => typeof v[k] === 'number' && v[k] !== 0).map((k) => NOMI_REGOLE[k][Number(v[k]) > 0 ? 0 : 1]); return `Luce e colore: ${elenco(l)}`; }, { mano: 'atmosfera' }),
  s('tema', 'Tema', 'pagina', 'scena', en`Apply a theme (fonts, buttons, outlines).`, { tema: { t: 'uno', di: TEMI.map((x) => x.id) } }, (v) => `Tema «${TEMI.find((x) => x.id === v['tema'])?.nome ?? ''}»`, { mano: 'pagina' }),
  s('cornice', 'Cornice', 'pagina', 'scena', en`Put a frame around the photo. consumata = worn, stained paper; pila = other prints show underneath.`, { consumata: { t: 'si' }, pila: { t: 'si' }, tipo: { t: 'uno', di: ['nessuna', 'polaroid', 'cartolina', 'strappata', 'nastro', 'sottile', 'angoli', 'pellicola', 'fumetto', 'pennello', 'bordo-mano'] } }, (v) => `Cornice: ${({ nessuna: t('nessuna'), polaroid: t('istantanea'), cartolina: t('cartolina'), strappata: t('bordo strappato'), nastro: t('fissata con il nastro'), sottile: t('bordo sottile'), angoli: t('angolini da album'), pellicola: t('pellicola'), fumetto: t('vignetta'), pennello: t('pennellata'), 'bordo-mano': t('bordo a mano') }[String(v['tipo'])] ?? '')}${v['consumata'] ? `, ${t('consumata')}` : ''}${v['pila'] ? `, ${t('con altre foto sotto')}` : ''}`, { mano: 'foto' }),
  s('istantanea', 'Istantanea accanto', 'pagina', 'scena', en`Lay an instant photo with a close-up of the subject on a free corner of the scene. cosa / chi as in soggetto; empty = the main subject.`, { cosa: { t: 'testo', max: 30 }, chi: { t: 'testo', max: 60 } }, (v) => (v['chi'] || v['cosa'] ? t('Un’istantanea accanto, con il primo piano: {1}', v['chi'] ? String(v['chi']) : cosaIn(v['cosa'], lingua)) : 'Un’istantanea accanto, con il primo piano del soggetto'), { mano: 'foto' }),
  s('luce', 'La luce cambia', 'pagina', 'scena', en`While the scene plays in a story or video, the photo slowly passes from one mood to another. da = the mood at the start (optional), verso = the mood at the end.`, { da: { t: 'uno', di: ATMOSFERE }, verso: { t: 'uno', di: ATMOSFERE } }, (v) => (v['da'] ? t('La luce passa da «{1}» a «{2}»', PRESET.find((p) => p.id === v['da'])?.nome ?? '', PRESET.find((p) => p.id === v['verso'])?.nome ?? '') : t('La luce passa a «{1}»', PRESET.find((p) => p.id === v['verso'])?.nome ?? ''))),
  s('titolo', 'Titolo', 'pagina', 'scena', en`Add a title over the scene. testo empty = suggest one.`, { testo: { t: 'testo', max: 80 }, aspetto: { t: 'uno', di: ['minimo', 'cinema', 'luogo', 'diario'] }, dove: { t: 'uno', di: ['alto', 'basso', 'centro'] } }, (v) => (v['testo'] ? `Titolo${citato(v['testo'])}` : 'Titolo, con un testo da rivedere'), { mano: 'testo' }),
  s('testo', 'Testo', 'pagina', 'scena', en`Add a short text over the scene.`, { testo: { t: 'testo', max: 300 }, colore: { t: 'colore' }, dove: { t: 'uno', di: ['alto', 'basso', 'centro'] }, mano: { t: 'si' } }, (v) => `Testo${citato(v['testo'])}`, { mano: 'testo' }),
  s('dialogo', 'Dialogo', 'pagina', 'scena', en`Add dialogue lines (chi = speaker, may be empty). aspetto fumetto = speech balloons; vicino = the thing or person the balloon points to.`, { battute: { t: 'battute', max: 8 }, aspetto: { t: 'uno', di: ['sottotitolo', 'riquadro', 'cinema', 'messaggi', 'fumetto'] }, vicino: { t: 'testo', max: 60 } }, (v) => { const b = (v['battute'] as { testo: string }[] | undefined) ?? []; if (v['aspetto'] === 'fumetto') return `Fumetto${citato(b[0]?.testo)}${accanto(v['vicino'])}`; return b.length ? tn(b.length, 'Dialogo di una battuta', 'Dialogo di {1} battute') : 'Dialogo, con una battuta da rivedere'; }, { mano: 'dialogo' }),
  s('scelta', 'Scelta', 'pagina', 'scena', en`Add a choice: a question and 2-4 options.`, { domanda: { t: 'testo', max: 90 }, opzioni: { t: 'elenco', di: null, max: 4 } }, (v) => `Scelta${citato(v['domanda'])}`, { mano: 'dialogo' }),
  s('mirino', 'Mirino', 'pagina', 'scena', en`Overlay a camera viewfinder.`, {}, () => 'Mirino della fotocamera, con la data dello scatto se c’è', { mano: 'interfaccia' }),
  s('effetto', 'Effetti', 'pagina', 'scena', en`Overlay visual effects.`, { quali: { t: 'elenco', di: EFFETTI, max: 4 } }, (v) => `Effetti: ${elenco((v['quali'] as ElOverlay['effetto'][]).map((k) => NOMI_EFFETTI[k].toLowerCase()))}`, { mano: 'effetti' }),
  s('interfaccia', 'Interfaccia di gioco', 'pagina', 'scena', en`Add game-like interface pieces.`, { pezzi: { t: 'elenco', di: PEZZI, max: 6 } }, (v) => `Interfaccia: ${elenco((v['pezzi'] as ElHud['componente'][]).map((k) => NOMI_HUD[k].toLowerCase()))}`, { mano: 'interfaccia' }),
  s('adesivi', 'Adesivi', 'pagina', 'scena', en`Add hand-drawn stickers near the edges. quali = keys, or * to let the app choose. vicino = put them next to this thing or person; a circle goes around it, an arrow points to it.`, { quali: { t: 'elenco', di: null, max: 6 }, vicino: { t: 'testo', max: 60 } }, (v) => { const l = (v['quali'] as string[]).filter((k) => k !== '*'); return l.length ? `Adesivi: ${elenco(l.map((k) => disegno(k)?.nome.toLowerCase() ?? k))}${accanto(v['vicino'])}` : 'Qualche adesivo che c’entri con la foto'; }, { mano: 'adesivi' }),
  s('inquadratura', 'Inquadratura', 'pagina', 'scena', en`Suggest a better crop with the subject on the thirds.`, {}, () => 'Inquadratura: porto il soggetto su un terzo della foto', { guarda: true, mano: 'foto' }),
  s('camera', 'Movimento di camera', 'pagina', 'scena', en`Move the camera slowly over the photo while the scene plays in a story or video. quanto = percent.`, { come: { t: 'uno', di: ['ferma', 'avvicina', 'allontana', 'destra', 'sinistra', 'su', 'giu', 'mano'] }, quanto: { t: 'numero', da: 3, a: 50, intero: true } }, (v) => ({ ferma: t('La camera resta ferma'), avvicina: t('La camera si avvicina piano'), allontana: t('La camera si allontana piano'), destra: t('La camera scorre verso destra'), sinistra: t('La camera scorre verso sinistra'), su: t('La camera sale'), giu: t('La camera scende'), mano: t('La camera si muove appena, come tenuta in mano') }[String(v['come'])] ?? '')),
  s('comparse', 'Una cosa alla volta', 'pagina', 'scena', en`While the scene plays in a story or video, make the things on it appear one after the other.`, {}, () => 'Nella storia le cose compaiono una alla volta'),
  s('disponi', 'Posto dei testi', 'pagina', 'scena', en`Move names, actions and dialogue so they do not cover each other or the subjects.`, {}, () => 'Sposto i testi perché non coprano i soggetti', { mano: 'pagina' }),
  s('ritocca', 'Ritocco', 'pagina', 'scena', en`Change what is already on the scene: move it (dove), resize it (misura = percent, negative makes it smaller), recolor it or rewrite it. cosa = only the name or actions of that thing.`, { che: { t: 'uno', di: Object.keys(RITOCCABILI) }, cosa: { t: 'testo', max: 30 }, dove: { t: 'uno', di: Object.keys(DOVE) }, misura: { t: 'numero', da: -80, a: 150, intero: true }, colore: { t: 'colore' }, testo: { t: 'testo', max: 300 } }, (v) => { const n = Number(v['misura'] ?? 0); return t('Ritocco {1}: {2}', `${RITOCCABILI[v['che'] as keyof typeof RITOCCABILI]}${v['cosa'] ? ` (${cosaIn(v['cosa'], lingua)})` : ''}`, elenco([v['dove'] ? DOVE[v['dove'] as keyof typeof DOVE] : '', n > 0 ? t('più grande del {1}%', n) : n < 0 ? t('più piccolo del {1}%', -n) : '', v['colore'] ? colore(v['colore']) : '', v['testo'] ? citato(v['testo']).trim() : ''].filter(Boolean))); }),
  s('togli', 'Pulizia', 'pagina', 'scena', en`Remove things from the scene. cosa = only the outline, name and actions of that thing or person; disegni = only these stickers; effetti = only these effects; scelto = what the user has selected.`, { che: { t: 'elenco', di: Object.keys(TOGLI), max: 6 }, cosa: { t: 'testo', max: 60 }, disegni: { t: 'elenco', di: null, max: 6 }, effetti: { t: 'elenco', di: Object.keys(NOMI_EFFETTI), max: 8 } }, (v) => { const solo = [v['cosa'] ? nomeCosa(v['cosa']) : '', ...((v['disegni'] as string[] | undefined) ?? []).map((k) => disegno(k)?.nome.toLowerCase() ?? k), ...((v['effetti'] as ElOverlay['effetto'][] | undefined) ?? []).map((k) => NOMI_EFFETTI[k].toLowerCase())].filter(Boolean); return `Tolgo ${elenco((v['che'] as (keyof typeof TOGLI)[]).map((k) => TOGLI[k]))}${solo.length ? ` (${elenco(solo)})` : ''}`; }, { mano: 'pagina' }),
  s('varianti', 'Varianti', 'pagina', 'scena', en`Prepare several different looks of the same scene to choose from.`, { quante: { t: 'numero', da: 2, a: 6, intero: true } }, (v) => tn(Number(v['quante']) || 3, '{1} variante', '{1} varianti da confrontare'), { mano: 'atmosfera' }),
  s('modelli', 'Modelli adatti', 'mostra', null, en`Suggest ready-made layouts that suit the photos.`, {}, () => 'Propongo i modelli che stanno bene con queste foto'),
  s('palette', 'Colori della foto', 'mostra', null, en`Extract the main colors of the photo.`, {}, () => 'Trovo i colori della foto'),
  s('scrivi', 'Testi suggeriti', 'mostra', 'testi', en`Suggest texts.`, { che: { t: 'uno', di: ['titolo', 'didascalia', 'descrizione', 'dialogo', 'scelta'] } }, (v) => ({ titolo: t('Propongo qualche titolo'), didascalia: t('Propongo qualche didascalia'), descrizione: t('Propongo una descrizione'), dialogo: t('Propongo qualche battuta'), scelta: t('Propongo qualche scelta') }[String(v['che'])] ?? '')),

  // ── Sulla storia intera ──
  s('passaggi', 'Passaggi', 'storia', 'scena', en`Set how every scene of the open story changes into the next one. qui = only the current scene.`, { tipo: { t: 'uno', di: Object.keys(PASSAGGI) }, qui: { t: 'si' } }, (v) => (v['qui'] ? t('Dopo questa scena: {1}', PASSAGGI[v['tipo'] as keyof typeof PASSAGGI]) : t('Tra una scena e l’altra: {1}', PASSAGGI[v['tipo'] as keyof typeof PASSAGGI]))),
  s('durata', 'Durata delle scene', 'storia', 'scena', en`Set how many seconds each scene of the story lasts. qui = only the current scene.`, { secondi: { t: 'numero', da: 0.5, a: 30 }, qui: { t: 'si' } }, (v) => { const n = Number(v['secondi']); return v['qui'] ? tn(n, 'Questa scena dura un secondo', 'Questa scena dura {1} secondi') : tn(n, 'Ogni scena dura un secondo', 'Ogni scena dura {1} secondi'); }),
  s('capitoli', 'Capitoli', 'storia', 'scena', en`Divide the story into chapters: one per day of the photos, or one every N scenes (ogni).`, { ogni: { t: 'numero', da: 2, a: 50, intero: true } }, (v) => (v['ogni'] ? t('Un capitolo ogni {1} scene', Number(v['ogni'])) : 'Divido la storia in capitoli')),
  s('riordina', 'Ordine delle scene', 'storia', 'scena', en`Sort the scenes by the date the photos were taken, or reverse their order.`, { per: { t: 'uno', di: ['data', 'inverso'] } }, (v) => (v['per'] === 'inverso' ? 'Metto le scene nell’ordine opposto' : 'Metto le scene in ordine di data')),
  s('suono', 'Suoni della storia', 'storia', 'scena', en`Add a sound or music made by the app to the story (quale), change the volume of what is there (volume, percent), or remove every sound (togli).`, { quale: { t: 'uno', di: SUONI_PRONTI.map((x) => x.chiave) }, volume: { t: 'numero', da: 5, a: 100, intero: true }, togli: { t: 'si' } }, (v) => (v['togli'] ? 'Tolgo i suoni dalla storia' : v['quale'] ? t('Suono: «{1}»', suonoPronto(String(v['quale']))?.nome ?? '') : t('Volume dei suoni al {1}%', Number(v['volume'])))),
  s('progetto', 'Dati del progetto', 'storia', 'scena', en`Set the data of the open project: title, place, date (YYYY-MM-DD), language of buttons and recognized names. Only with values the user wrote.`, { titolo: { t: 'testo', max: 120 }, luogo: { t: 'testo', max: 120 }, data: { t: 'testo', max: 10 }, lingua: { t: 'uno', di: Object.keys(LINGUE) } }, (v) => t('Dati del progetto: {1}', elenco([v['titolo'] ? citato(v['titolo']).trim() : '', v['luogo'] ? String(v['luogo']) : '', /^\d{4}-\d\d-\d\d$/.test(String(v['data'] ?? '')) ? data(new Date(`${String(v['data'])}T12:00`), { day: 'numeric', month: 'long', year: 'numeric' }) : '', v['lingua'] ? nomeLingua(v['lingua'] as Lingua) : ''].filter(Boolean)))),
  s('informazioni', 'Com’è fatto il progetto', 'mostra', null, en`Say how many scenes, seconds, photos, sounds and characters the open project has.`, {}, () => 'Guardo com’è fatto questo progetto'),

  // ── Cose nuove ──
  s('crea', 'Progetto nuovo', 'nuovo', 'bozze', en`Create a new project from the attached photos.`, { che: { t: 'uno', di: Object.keys(GENERI) }, titolo: { t: 'testo', max: 80 }, viaggio: { t: 'si' }, capitolo: { t: 'si' } }, (v) => `${t(GENERI[v['che'] as keyof typeof GENERI])}${citato(v['titolo'])}${v['viaggio'] ? `, ${t('con le foto dell’ultimo viaggio')}` : ''}`),
  s('ricordo', 'Ricordo', 'nuovo', 'bozze', en`Save the attached photos as a memory in the timeline.`, { titolo: { t: 'testo', max: 80 } }, (v) => `Ricordo nella linea del tempo${citato(v['titolo'])}`),
  s('diario', 'Pagina di diario', 'nuovo', 'bozze', en`Write a new page in the user's diary with the photos, their date and place. Not a graphic composition.`, { titolo: { t: 'testo', max: 80 } }, (v) => `Pagina nel diario${citato(v['titolo'])}`),
  s('pagina-gioco', 'Pagina del gioco', 'nuovo', 'bozze', en`Make an illustrated page about one game of the collection, using only what the user wrote about it.`, { nome: { t: 'testo', max: 80 } }, (v) => (v['nome'] ? `Pagina dei ricordi di${citato(v['nome'])}` : 'Pagina dei ricordi di questo gioco')),
  s('scheda', 'Scheda di un gioco', 'archivio', 'bozze', en`Prepare a new game card for the collection using only the facts in the request.`, { titolo: { t: 'testo', max: 120 }, uscita: { t: 'testo', max: 10 }, sviluppatore: { t: 'testo', max: 80 }, editore: { t: 'testo', max: 80 }, piattaforme: { t: 'elenco', di: null, max: 6 }, voto: { t: 'numero', da: 0.5, a: 5 }, completato: { t: 'si' }, formato: { t: 'uno', di: ['fisico', 'digitale'] } }, (v) => `Scheda di${citato(v['titolo'])}`),
  s('personaggio', 'Personaggio', 'archivio', 'bozze', en`Save a character with a name and a color: they are used every time the character speaks.`, { nome: { t: 'testo', max: 80 }, colore: { t: 'colore' } }, (v) => `Personaggio${citato(v['nome'])}${v['colore'] ? `, ${colore(v['colore'])}` : ''}`),
  s('riepilogo', 'Riepilogo dell’anno', 'nuovo', 'bozze', en`Build an album that sums up one year.`, { anno: { t: 'numero', da: 1950, a: 2200, intero: true }, scorso: { t: 'si' } }, (v) => (v['anno'] ? `Riepilogo del ${String(v['anno'])}` : v['scorso'] ? 'Riepilogo dell’anno scorso' : 'Riepilogo dell’anno')),

  // ── Archivio ──
  s('cerca', 'Ricerca', 'mostra', null, en`Search projects, memories, games, photos or the sticker library.`, { che: { t: 'uno', di: ['tutto', 'adesivi', 'ricordi', 'progetti', 'foto', 'giochi'] }, testo: { t: 'testo', max: 80 }, umore: { t: 'testo', max: 300 }, qui: { t: 'si' } }, (v) => { const c = ({ tutto: t('ovunque'), adesivi: t('nella Libreria'), ricordi: t('tra i ricordi'), progetti: t('tra i progetti'), foto: t('tra le foto'), giochi: t('tra i giochi') }[String(v['che'])] ?? t('ovunque')); return v['qui'] ? `Cerco ${c} ciò che è collegato a questo gioco` : `Cerco ${c}${citato(v['testo'])}`; }),
  s('organizza', 'Ordine', 'archivio', 'ordine', en`Propose how to tidy up.`, { che: { t: 'uno', di: ['progetti', 'libreria', 'collezione'] } }, (v) => ({ progetti: t('Metto in ordine i progetti'), libreria: t('Metto in ordine la Libreria'), collezione: t('Metto in ordine la Collezione') }[String(v['che'])] ?? '')),
  s('etichetta', 'Etichette', 'archivio', 'ordine', en`Add tags to the selected projects or memories.`, { tag: { t: 'elenco', di: null, max: 6 } }, (v) => { const l = (v['tag'] as string[] | undefined) ?? []; return l.length ? `Etichette: ${elenco(l)}` : 'Propongo le etichette che mancano'; }),
  s('collega', 'Collegamenti', 'archivio', 'ordine', en`Link memories and projects to the games they mention.`, {}, () => 'Collego ricordi e progetti ai giochi che nominano'),
  s('doppioni', 'Doppioni', 'mostra', null, en`Find photos saved twice.`, {}, () => 'Cerco le foto salvate due volte'),
  s('inutili', 'Foto non usate', 'mostra', null, en`Find photos no project or memory uses.`, {}, () => 'Cerco le foto che nessuno usa più'),
  s('mancanti', 'Schede incomplete', 'mostra', null, en`List what is missing in the game cards.`, {}, () => 'Guardo che cosa manca nelle schede dei giochi'),
  s('statistiche', 'Numeri della Collezione', 'mostra', null, en`Describe the game collection in numbers.`, {}, () => 'Racconto la Collezione in numeri'),
  s('recensioni', 'Le tue recensioni', 'mostra', 'testi', en`Sum up the personal reviews.`, {}, () => 'Riassumo le tue recensioni'),

  s('online', 'Dati di un gioco in rete', 'mostra', null, en`Open the online search (Wikidata) for one game of the collection. The user decides whether to search and what to keep.`, { nome: { t: 'testo', max: 80 } }, (v) => (v['nome'] ? `Apro la ricerca online per${citato(v['nome'])}` : 'Apro la ricerca online per questo gioco')),

  // ── App ──
  s('apri', 'Vai', 'mostra', null, en`Open an area of the app or a project by name.`, { dove: { t: 'uno', di: ['', 'editor', 'studio', 'diario', 'diario/linea', 'libreria', 'collezione', 'impostazioni', 'automazioni'] }, nome: { t: 'testo', max: 80 } }, (v) => (v['nome'] ? `Apro${citato(v['nome'])}` : 'Ti porto lì')),
  s('esporta', 'Esportazione', 'mostra', null, en`Open the export window.`, { formato: { t: 'uno', di: ['png', 'jpeg', 'pdf', 'video', 'gif'] } }, () => 'Apro l’esportazione: scegli tu dove salvare'),
  s('annulla', t('Annulla¦passo'), 'mostra', null, en`Undo the last change.`, {}, () => 'Torno indietro di un passo'),
  s('aiuto', 'Aiuto', 'mostra', null, en`Explain what the assistant can do.`, {}, () => 'Ti dico che cosa so fare'),
];
const INDICE = new Map(STRUMENTI.map((x) => [x.id, x]));
export const strumento = (id: string): Strumento | undefined => INDICE.get(id);

const ripulisci = (v: string): string => [...v].filter((c) => c >= ' ' || c === '\n').join('').trim();
function campo(c: Campo, v: unknown): unknown {
  switch (c.t) {
    case 'testo': return typeof v === 'string' && ripulisci(v) ? ripulisci(v).slice(0, c.max) : undefined;
    case 'numero': { const n = typeof v === 'string' && v.trim() ? Number(v) : v; if (typeof n !== 'number' || !Number.isFinite(n)) return undefined; const x = Math.max(c.da, Math.min(c.a, n)); return c.intero ? Math.round(x) : x; }
    case 'si': return typeof v === 'boolean' ? v : undefined;
    case 'colore': return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : undefined;
    case 'uno': return typeof v === 'string' && c.di.includes(v) ? v : undefined;
    case 'elenco': { const l = (Array.isArray(v) ? v : typeof v === 'string' ? [v] : []).filter((x): x is string => typeof x === 'string').map(ripulisci).filter((x) => x && (!c.di || c.di.includes(x))).map((x) => x.slice(0, 80)); return l.length ? [...new Set(l)].slice(0, c.max) : undefined; }
    case 'battute': { const l = (Array.isArray(v) ? v : []).flatMap((x: unknown) => { const o = x as { chi?: unknown; testo?: unknown } | null, testo = typeof o?.testo === 'string' ? ripulisci(o.testo).slice(0, 220) : ''; return testo ? [{ chi: typeof o?.chi === 'string' ? ripulisci(o.chi).slice(0, 40) : '', testo }] : []; }).slice(0, c.max); return l.length ? l : undefined; }
  }
}
/** I campi senza i quali il passo non vuol dire niente. */
const SERVONO: Readonly<Record<string, readonly string[]>> = { formato: ['rapporto'], modo: ['modo'], atmosfera: ['quale'], tema: ['tema'], cornice: ['tipo'], testo: ['testo'], effetto: ['quali'], interfaccia: ['pezzi'], adesivi: ['quali'], togli: ['che'], scrivi: ['che'], crea: ['che'], cerca: ['che'], organizza: ['che'], scheda: ['titolo'], camera: ['come'], ritocca: ['che'], passaggi: ['tipo'], durata: ['secondi'], riordina: ['per'], personaggio: ['nome'] };
/** Passi che da soli non dicono niente: ci vuole almeno uno di questi valori. */
const ALMENO: Readonly<Record<string, readonly string[]>> = { ritocca: ['dove', 'misura', 'colore', 'testo'], suono: ['quale', 'volume', 'togli'], progetto: ['titolo', 'luogo', 'data', 'lingua'] };

/** Tiene solo i passi validi, con i soli valori previsti. Ciò che non torna sparisce, senza eccezioni. */
export function controlla(passi: unknown, max = 14): Passo[] {
  if (!Array.isArray(passi)) return [];
  return passi.slice(0, max).flatMap((x: unknown): Passo[] => {
    const p = x as { strumento?: unknown; valori?: unknown } | null, st = typeof p?.strumento === 'string' ? INDICE.get(p.strumento) : undefined; if (!st) return [];
    const da = p!.valori && typeof p!.valori === 'object' && !Array.isArray(p!.valori) ? (p!.valori as Record<string, unknown>) : {}, valori: Record<string, unknown> = {};
    for (const [k, c] of Object.entries(st.campi)) { if (!Object.hasOwn(da, k)) continue; const v = campo(c, da[k]); if (v !== undefined) valori[k] = v; }
    if ((SERVONO[st.id] ?? []).some((k) => valori[k] === undefined) || (st.id === 'regola' && !Object.values(valori).some(Boolean)) || (ALMENO[st.id] && !ALMENO[st.id]!.some((k) => valori[k]))) return [];
    if (st.id === 'progetto' && valori['data'] !== undefined && !/^\d{4}-\d\d-\d\d$/.test(String(valori['data']))) { delete valori['data']; if (!Object.keys(valori).length) return []; }
    if (st.id === 'adesivi') { const l = (valori['quali'] as string[]).filter((k) => k === '*' || disegno(k)); if (!l.length) return []; valori['quali'] = l; }
    if (st.id === 'togli' && valori['disegni']) { const l = (valori['disegni'] as string[]).filter((k) => disegno(k)); if (l.length) valori['disegni'] = l; else delete valori['disegni']; }
    if ((st.id === 'soggetto' || st.id === 'ritocca') && valori['cosa'] !== undefined && !COSE.has(String(valori['cosa']))) delete valori['cosa'];
    return [{ strumento: st.id, valori }];
  });
}
export const dice = (p: Passo): string => strumento(p.strumento)?.dice(p.valori) ?? p.strumento;

/** Lo schema JSON dei passi, per i modelli che sanno rispettarne uno. */
export function schemaPassi(quali: readonly string[]): object {
  const di = (c: Campo): object => { switch (c.t) { case 'testo': return { type: 'string' }; case 'numero': return { type: c.intero ? 'integer' : 'number', minimum: c.da, maximum: c.a }; case 'si': return { type: 'boolean' }; case 'colore': return { type: 'string', pattern: '^#[0-9a-f]{6}$' }; case 'uno': return { type: 'string', enum: c.di }; case 'elenco': return { type: 'array', items: c.di ? { type: 'string', enum: c.di } : { type: 'string' } }; case 'battute': return { type: 'array', items: { type: 'object', properties: { chi: { type: 'string' }, testo: { type: 'string' } }, required: ['testo'], additionalProperties: false } }; } };
  return { type: 'object', properties: { passi: { type: 'array', items: { anyOf: STRUMENTI.filter((x) => quali.includes(x.id)).map((x) => ({ type: 'object', properties: { strumento: { type: 'string', enum: [x.id] }, valori: { type: 'object', properties: Object.fromEntries(Object.entries(x.campi).map(([k, c]) => [k, di(c)])), required: SERVONO[x.id] ?? [], additionalProperties: false } }, required: ['strumento', 'valori'], additionalProperties: false })) } }, risposta: { type: 'string' } }, required: ['passi', 'risposta'], additionalProperties: false };
}
