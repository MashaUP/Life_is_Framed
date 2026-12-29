// Da una frase a un elenco di passi, senza rete e senza modelli linguistici: solo parole chiave in cinque lingue.
// Funzioni pure. Un passo non fa ancora niente: lo strumento che indica lo controlla, prepara una bozza e la mostra (src/ai/strumenti.ts).
import { TEMI } from '../modelli/temi.ts';
import { PIATTAFORME } from '../modelli/catalogo.ts';
import { linguaApp, mesi, t } from '../nucleo/lingue.ts';
import type { ElOverlay } from '../nucleo/tipi.ts';
import { NOMI_EFFETTI } from '../nucleo/valori.ts';
import { ATMOSFERE, COLORI_DETTI, FORMATI_DETTI, FRASI, INTERI, LESSICO, LINGUE_DETTE, NUMERI, PASSAGGI_DETTI, SUONI_DETTI, UMORI, type Parola } from './lessico.ts';
import { coseIn, disegniIn, paroleDi, paroleNomi, piuDiUno, segna } from './nomi.ts';
import { SCRITTE, VERE } from './parole-vere.ts';
import { dentro, modello, semplice, togliVoci } from './testo.ts';

export { semplice } from './testo.ts';

export interface Passo { strumento: string; valori: Record<string, unknown> }
/** Ciò che si sa del momento in cui arriva la richiesta. */
export interface Momento { /** Area dell'app: «editor» vale solo con un progetto aperto. */ area: string; aperto: boolean; /** Foto allegate alla richiesta. */ foto: number; soggetti: number; /** C'è un gioco davanti. */ gioco: boolean; /** Quante scene ha il progetto aperto. */ scene?: number; /** Quante cose sono selezionate nella scena. */ scelti?: number; /** Di che tipo è, se è una sola. */ scelto?: string | undefined; /** Che cosa c'è già nella scena, con i nomi di «ritocca». */ ha?: readonly string[]; /** Nomi dati dalla persona ai soggetti, qui o in altre foto. */ nomi?: readonly string[]; /** I passi dell'ultima richiesta riuscita: serve a «ancora» e «troppo». */ ultimi?: readonly Passo[] }

// ── Parole ──────────────────────────────────────────────────────────────────────────────────────────────────
// Gli errori di battitura: una parola che non si conosce diventa quella più vicina che si conosce, se differisce di una lettera sola (due nelle parole lunghe) e comincia uguale
let vocaboli: { interi: Set<string>; radici: string[]; vere: Set<string>; perIniziale: Map<string, string[]> } | null = null;
function parolario(): NonNullable<typeof vocaboli> {
  if (vocaboli) return vocaboli; const interi = new Set<string>(), intere = new Set([SCRITTE[linguaApp()], ...Object.values(SCRITTE)].flatMap((l) => l.split(' '))), radici: string[] = [];
  for (const v of [...Object.values(LESSICO), ...Object.values(ATMOSFERE), ...COLORI_DETTI.map(([x]) => x), ...FORMATI_DETTI.map(([x]) => x), ...UMORI.map(([x]) => x), ...SUONI_DETTI.map(([, x]) => x), ...LINGUE_DETTE.map(([, x]) => x), ...CORNICI.map(([x]) => x), ...PASSAGGI_DETTI.map(([x]) => x), ...NUMERI]) for (const x of v.split('|')) { if (x.endsWith('*') && !x.includes(' ')) radici.push(semplice(x.slice(0, -1))); else for (const p of semplice(x.replace(/\*/g, '')).split(' ')) { interi.add(p); if (!x.includes('*')) intere.add(p); } }
  for (const p of paroleNomi()) { interi.add(p); intere.add(p); } for (const p of FRASI.comuni.split(' ')) interi.add(p);
  // Si corregge solo in parole intere e vere, prima quelle della lingua dell'app, dalle più usate: con le sole radici «controlla» diventerebbe «contornla»
  const perIniziale = new Map<string, string[]>(); for (const p of intere) if (p.length > 4) { const k = p[0]!; let l = perIniziale.get(k); if (!l) perIniziale.set(k, l = []); l.push(p); } vocaboli = { interi, radici: radici.filter((x) => x.length > 2), vere: new Set(VERE.split(' ')), perIniziale }; return vocaboli;
}
/** Vero se la parola serve già a capire una richiesta, così com'è. */
export function conosciuta(p: string): boolean { const { interi, radici } = parolario(); return interi.has(p) || radici.some((r) => p.startsWith(r) && p.length - r.length < 7); }
/** Quante lettere bisogna cambiare, aggiungere, togliere o scambiare per passare da una parola all'altra; oltre «max» non si conta. */
export function distanza(a: string, b: string, max = 2): number {
  if (Math.abs(a.length - b.length) > max) return max + 1; let p0: number[] = [], p1 = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const r = [i]; let minimo = i; for (let j = 1; j <= b.length; j++) { const c = a[i - 1] === b[j - 1] ? 0 : 1; let v = Math.min(r[j - 1]! + 1, p1[j]! + 1, p1[j - 1]! + c); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p0[j - 2]! + 1); r.push(v); minimo = Math.min(minimo, v); } if (minimo > max) return max + 1; p0 = p1; p1 = r; } return p1[b.length]!;
}
/** La parola che si conosce più vicina a questa. Può sbagliare: vedi `corretta`. */
export function vicina(parola: string): string | null {
  const p = semplice(parola); if (p.length < 5 || p.includes(' ') || /\d/.test(p) || conosciuta(p)) return null; const max = p.length > 8 ? 2 : 1; let meglio: string | null = null, voto = Infinity;
  // Chi differisce solo nell'ultima lettera non ha sbagliato: ha detto un plurale
  for (const [i, c] of (parolario().perIniziale.get(p[0]!) ?? []).entries()) { if (Math.abs(c.length - p.length) > max || c.slice(0, -1) === p.slice(0, -1) || c.startsWith(p) || p.startsWith(c)) continue; const q = distanza(p, c, max), v = q + (c.at(-1) === p.at(-1) ? 0 : 0.3) + i / 1e5; if (q <= max && v < voto) { voto = v; meglio = c; } }
  return meglio;
}
/** La parola giusta al posto di una scritta male, oppure null. Una parola vera, in una qualsiasi delle cinque lingue, non si tocca. È un'ipotesi: chi la usa controlla che così la frase dica di più. */
export function corretta(parola: string): string | null { return parolario().vere.has(semplice(parola)) ? null : vicina(parola); }
/** Rilegge una frase correggendo le parole sbagliate, e dice quali. I nomi propri e ciò che sta tra virgolette non si toccano. */
export function senzaErrori(frase: string, tranne = ''): { frase: string; corrette: [string, string][] } {
  const corrette: [string, string][] = []; let dentroVirgolette = false;
  const nuova = frase.replace(/[«„“»”"]|[\p{L}’']+/gu, (x, i: number) => { if (/^[«„“»”"]$/.test(x)) { dentroVirgolette = x === '"' || x === '“' ? !dentroVirgolette : x === '«' || x === '„'; return x; } if (dentroVirgolette || (/^\p{Lu}/u.test(x) && (i > 0 || chiParla(`${frase.slice(0, i + x.length)}${/^\s*:|^\s+\p{L}+/u.exec(frase.slice(i + x.length))?.[0] ?? ''}`)))) return x; const c = x === tranne ? null : corretta(x); if (!c) return x; corrette.push([x, c]); return c; }); return { frase: nuova, corrette };
}

/** Parole che dicono com'è o dove sta una cosa, senza dire quale. */
const ASPETTO_VERO = [...COLORI_DETTI.map(([v]) => v), LESSICO.spesso, LESSICO.sottile, LESSICO.luminoso, LESSICO.gesso, LESSICO.schizzo, LESSICO.tratteggio, LESSICO.doppio, FRASI.misure].join('|'), ASPETTO = [ASPETTO_VERO, LESSICO.alto, LESSICO.basso, LESSICO.sinistra, LESSICO.destra, LESSICO.centro, LESSICO.molto, FRASI.servizio].join('|');
const VERBI = [LESSICO.togli, LESSICO.aggiungi, LESSICO.scegli, LESSICO.trova, LESSICO.apri, LESSICO.esporta, LESSICO.organizza, LESSICO.suggerisci, LESSICO.trasforma, LESSICO.sposta, LESSICO.cambia, LESSICO.dire].join('|');
/** Un pezzo di frase: ciò che sta tra una virgola e una «e». */
interface Pezzo { testo: string; citati: string[]; /** Chi dice ciascuna delle frasi citate; vuoto se non si sa. */ chi: string[]; /** Il verbo è «togli», detto qui o nel pezzo prima. */ via: boolean; /** Il verbo è «aggiungi». */ piu: boolean; numero: number | null; /** «Accanto al gatto»: la cosa, o il nome, a cui stare vicino. */ vicino: string | null; /** Continua il pezzo prima: «… e il cane». */ segue: boolean; ha: (...k: Parola[]) => boolean }
interface Frase extends Pezzo { grezza: string; pezzi: Pezzo[]; formato: number | null; /** «Su tutte le scene». */ ovunque: boolean }

const numeroIn = (s: string): number | null => { const c = /(?:^| )(\d{1,4})(?:dd(\d{1,2}))?(?= |$)/.exec(s); if (c) return Number(c[2] ? `${c[1]!}.${c[2]}` : c[1]); const i = NUMERI.findIndex((v, n) => n > 1 && dentro(v, s)); return i > 1 ? i : null; };
const pezzo = (testo: string, citati: string[], chi: string[] = []): Pezzo => ({ testo, citati, chi, via: false, piu: false, numero: numeroIn(testo), vicino: null, segue: false, ha: (...k) => k.some((x) => dentro(LESSICO[x], testo)) });

/** «Marta dice «…»», «Leo: «…»»: il nome appena prima delle virgolette. */
function chiParla(prima: string): string { const m = /(\p{Lu}[\p{L}’']{1,30})(?:\s+(?:dice|risponde|chiede|domanda|says|answers|replies|asks|dit|répond|demande|sagt|antwortet|fragt|responde|pregunta)\s*:?|\s*:)\s*$/u.exec(prima)?.[1] ?? ''; return m && !dentro(`${LESSICO.dialogo}|${LESSICO.sottotitolo}|${LESSICO.testo}|${LESSICO.titolo}|${LESSICO.didascalia}|${LESSICO.scelta}|${LESSICO.aggiungi}`, semplice(m)) ? m : ''; }

export function leggiFrase(grezza: string): Frase {
  const citati: string[] = [], chi: string[] = []; let formato: number | null = null;
  // «così», “così”, "così", „così“, »così« e, con uno spazio intorno, anche 'così'
  let s = grezza.replace(/[«„“”"]([^«»„“”"]{1,300})[»“”"]|»([^«»]{1,300})«|(?<=^|[\s(])['‘]([^'‘’]{2,300})['’](?=$|[\s.,;:!?)])/g, (_, a: string | undefined, b: string | undefined, c: string | undefined, dove: number) => { citati.push((a ?? b ?? c)!.trim()); chi.push(chiParla(grezza.slice(0, dove))); return ` qq${citati.length - 1} `; });
  s = s.replace(/(\d)[.,](\d{1,2})(?!\d|[.,/]\d)/g, '$1dd$2'); // «2,5 secondi» non è un elenco
  s = s.replace(/\b(\d{1,2})\s?[:x×/]\s?(\d{1,2})\b/g, (m, a: string, b: string) => { const r = Number(a) / Number(b); if (!formato && r >= 0.3 && r <= 3.6 && Number(b) > 0) { formato = r; return ' '; } return m; });
  let u = semplice(s.replace(/:\s*(?=qq\d)/g, ' ').replace(/[,;:!?\n]|\.(?=\s|$)/g, ' | ')); for (const [r, v] of INTERI) u = u.replace(r, v);
  if (!['it', 'fr'].includes(linguaApp())) u = u.replace(/(?<= |^)vignettes?(?= |$)/g, 'vignettatura'); // in italiano e in francese è una vignetta di fumetto, nelle altre lingue il bordo scuro della foto
  const ovunque = dentro(LESSICO.ovunque, u); if (ovunque) u = u.replace(new RegExp(`(?: (?:su|in|a|on|to|in|sur|dans|a|auf|bei|en))?${modello(LESSICO.ovunque).source}`, 'gu'), ' ');
  u = u.replace(/\s+/g, ' ').trim();
  const pezzi: Pezzo[] = [], parti: string[] = []; let via = false, piu = false;
  // «Un contorno bianco, spesso e tratteggiato al gatto» è una cosa sola: aggettivi e posti senza un verbo appartengono al pezzo prima; e un pezzo che finora ha solo un verbo e degli aggettivi («add a white, thick outline») aspetta il suo nome
  for (const x of u.split(/ ?\| ?| (?:e|ed|and|et|und|y|poi|then|puis|dann|luego|also|anche|aussi|auch|tambien) /)) {
    const p = x.trim(), prima = parti.at(-1); if (!p) continue; const nudo = togliVoci(p, ASPETTO), verbo = dentro(VERBI, p);
    if (prima !== undefined && !verbo && !/qq\d/.test(p) && (!nudo || (dentro(LESSICO.contorno, prima) && !coseIn(prima).length && dentro(ASPETTO_VERO, p) && !togliVoci(nudo, paroleDi(coseIn(p))).trim()) || !togliVoci(togliVoci(prima, VERBI), ASPETTO))) parti[parti.length - 1] = `${prima} ${p}`; else parti.push(p);
  }
  for (const p of parti) {
    const n = [...p.matchAll(/qq(\d+)/g)].map((m) => Number(m[1])), q = pezzo(p, n.map((i) => citati[i]!), n.map((i) => chi[i]!));
    if (q.ha('togli') && !q.ha('coprire')) via = true; else if (q.ha('aggiungi', 'scegli', 'trasforma', 'suggerisci') || dentro('con|with|avec|mit|con', p)) via = false; // «togli adesivi e scritte»: il verbo vale anche dopo la «e»
    if (via) piu = false; else if (q.ha('aggiungi')) piu = true; else if (q.ha('scegli', 'trasforma')) piu = false;
    q.via = via; q.piu = piu; pezzi.push(q);
  }
  const testo = u.replace(/ ?\| ?/g, ' ');
  return { ...pezzo(testo, citati, chi), grezza, pezzi, formato, ovunque };
}

const primaDi = (voci: readonly (readonly [string, string])[], s: string): string | null => voci.find(([v]) => dentro(v, s))?.[1] ?? null;
export const coloreIn = (s: string): string | null => primaDi(COLORI_DETTI, s);

/** Le atmosfere nominate («nostalgica», «autunnale») → chiavi dei disegni che le raccontano, le più citate per prime. */
export function umoriIn(frase: string): string[] {
  const s = semplice(frase), conto = new Map<string, number>();
  for (const [v, k] of UMORI) if (dentro(v, s)) k.split(' ').forEach((x, i, l) => conto.set(x, (conto.get(x) ?? 0) + 1 + (l.length - i) / (l.length * 2)));
  return [...conto].sort((a, b) => b[1] - a[1]).map(([k]) => k);
}

// ── Passi ───────────────────────────────────────────────────────────────────────────────────────────────────

const passo = (strumento: string, valori: Record<string, unknown> = {}): Passo => ({ strumento, valori: Object.fromEntries(Object.entries(valori).filter(([, v]) => v !== null && v !== undefined && !(Array.isArray(v) && !v.length))) });
const maiuscola = (s: string): string => s.charAt(0).toLocaleUpperCase() + s.slice(1);

/** «Voglio raccontare una giornata al mare come se fosse…» → «Una giornata al mare». */
function argomento(f: Frase): string | null {
  const m = /(?:raccont\p{L}*|narra\p{L}*|tell(?: the story of| about)?|racont\p{L}*|erzähl\p{L}*|cont(?:ar|ame)\p{L}*|cuent\p{L}*|storia (?:di|su|sul|sulla|della|del|dei|delle)|story (?:of|about)|histoire (?:de|sur|d['’])|geschichte (?:über|von)|historia (?:de|sobre))\s+(.+?)(?=\s+(?:con (?:un |una |la |il |della |dei |delle )?(?:music|suon|dissolvenz|passagg|canzon)|with (?:a |some |the )?(?:music|sound|fade|song)|avec (?:une |de la |des )?(?:musi|son|fondu)|mit (?:einer |der )?(?:musik|geräusch|übergäng)|con (?:música|sonido)|come se|come un|come una|as if|as a|like a|comme si|comme un|als ob|als wäre|wie ein|como si|como un|con queste|with these|avec ces|mit diesen|con estas)|[.,;!?]|$)/iu.exec(f.grezza)?.[1]?.trim();
  if (!m || m.length < 4 || m.length > 70 || /^(?:una |a |an |une |eine |una )?(?:storia|story|histoire|geschichte|historia)$/i.test(m) || /^(?:come|as|like|comme|als|wie|como)\s/i.test(m) || dentro(LESSICO.foto, semplice(m))) return null;
  return maiuscola(m.replace(/^(?:la|il|lo|the|le|die|der|das|el)\s+/i, (x) => x));
}

/** Che cosa creare: la prima parola che lo dice. */
const GENERI: readonly (readonly [string, Parola])[] = [['storyboard', 'storyboard'], ['fumetto', 'fumetto'], ['album', 'album'], ['scrapbook', 'scrapbook'], ['cartolina', 'cartolina'], ['muro', 'muro'], ['storia', 'storia']];
const AREE: readonly (readonly [string, Parola])[] = [['automazioni', 'automazioni'], ['impostazioni', 'impostazioni'], ['diario/linea', 'linea'], ['libreria', 'libreria'], ['collezione', 'collezione'], ['diario', 'diario'], ['studio', 'studio'], ['editor', 'editor'], ['editor', 'progetto'], ['', 'home']];
const PER_NOME: Readonly<Record<string, string>> = { gesso: 'gesso', schizzo: 'schizzo', nitido: 'nitido', notte: 'notte', tramonto: 'tramonto', quaderno: 'quaderno' };

const SINONIMI: readonly (readonly [string, string])[] = [['ps5|playstation 5', 'PlayStation 5'], ['ps4|playstation 4', 'PlayStation 4'], ['ps3|playstation 3', 'PlayStation 3'], ['switch 2', 'Nintendo Switch 2'], ['switch', 'Nintendo Switch'], ['series x|series s|xbox series', 'Xbox Series X|S'], ['xbox one', 'Xbox One'], ['xbox 360', 'Xbox 360'], ['steam deck', 'Steam Deck'], ['pc|windows|computer', 'PC'], ['mac|macos', 'macOS'], ['linux', 'Linux'], ['ios|iphone|ipad', 'iOS'], ['android', 'Android']];
/** Una scheda nuova della Collezione, con i soli fatti scritti nella frase. */
function scheda(f: Frase): Passo | null {
  const s = f.grezza, fine = String.raw`(?=\s*(?:[,.;(]|$)|\s+(?:uscit\w*|released|sorti\w*|erschienen|lanzad\w*|per|for|pour|für|para|su|on|sur|auf|en|sviluppat\w*|developed|développ\w*|entwickelt|desarrollad\w*|pubblicat\w*|published|édité|veröffentlicht|publicad\w*|alla|to|à|zu|a|con|with|avec|mit|del|from|de|von|e|and|et|und|y)\s)`;
  const dopo = (r: string): string | null => new RegExp(`(?:${r})\\s+(.{2,80}?)${fine}`, 'iu').exec(s)?.[1]?.trim() ?? null;
  const titolo = f.citati[0] ?? dopo('(?:il gioco|al gioco|il videogioco|the game|the video game|le jeu|das spiel|el juego|el videojuego)(?: chiamato| intitolato| called| named| appelé| namens| llamado)?'); if (!titolo) return null;
  const senza = s.replace(titolo, ' '), sem = ` ${semplice(senza)} `, anno = /\b(19[6-9]\d|20[0-4]\d)\b/.exec(senza)?.[1], uscita = giornoIn(senza) ?? anno ?? null;
  let resto = sem; const piattaforme: string[] = []; for (const [v, nome] of SINONIMI) if (PIATTAFORME.includes(nome) && dentro(v, resto)) { piattaforme.push(nome); resto = resto.replace(modello(v), ' '); }
  const v = /(\d(?:[.,]5)?)\s*(?:\/\s*5|su 5|stell|star|étoile|stern|estrella)/iu.exec(senza)?.[1] ?? /(?:voto|vote|rating|note|bewertung|nota)\s*(?:di|of|de|von)?\s*(\d(?:[.,]5)?)\b/iu.exec(senza)?.[1], voto = v ? Number(v.replace(',', '.')) : null;
  return passo('scheda', { titolo, uscita, sviluppatore: dopo('sviluppat\\w* da|developed by|développé\\w* par|entwickelt von|desarrollad\\w* por'), editore: dopo('pubblicat\\w* da|published by|édité\\w* par|veröffentlicht von|publicad\\w* por'), piattaforme, voto: voto && voto <= 5 ? voto : null, completato: f.ha('completato') || null, formato: f.ha('fisico') ? 'fisico' : f.ha('digitale') ? 'digitale' : null });
}

// ── Ritocchi e montaggio ────────────────────────────────────────────────────────────────────────────────────

const RITOCCHI: readonly (readonly [string, Parola])[] = [['titolo', 'titolo'], ['titolo', 'capitolo'], ['dialogo', 'dialogo'], ['dialogo', 'sottotitolo'], ['nome', 'nome'], ['azioni', 'azioni'], ['scelta', 'scelta'], ['adesivi', 'adesivo'], ['interfaccia', 'interfaccia'], ['interfaccia', 'obiettivo'], ['testo', 'testo'], ['testo', 'didascalia'], ['scelto', 'scelto']];
/** «Sposta il titolo in basso», «ingrandisci le scritte», «il titolo rosso»: lavora su ciò che nella scena c'è già. «prima» è ciò di cui si parlava nel pezzo precedente. */
function ritocco(p: Pezzo, f: Frase, m: Momento, prima: string | null): Passo | null {
  if (p.via || p.ha('movimento', 'coprire', 'disponi', 'contorno', 'sfoca') || (p.ha('scena', 'stile', 'formato') && !p.ha('titolo', 'testo'))) return null;
  const detto = RITOCCHI.find(([, k]) => p.ha(k))?.[0] ?? null, grande = p.ha('ingrandisci'), piccolo = p.ha('rimpicciolisci'), sposta = p.ha('sposta'), verbo = grande || piccolo || sposta || p.ha('cambia') || (p.ha('trasforma') && !!detto), che = detto ?? (verbo && !p.ha('foto', 'sfondo', 'soggetto') ? prima ?? (m.scelti ? 'scelto' : null) : null); if (!che) return null;
  const colore = coloreIn(p.testo), dove = p.ha('alto') ? 'alto' : p.ha('basso') ? 'basso' : p.ha('sinistra') ? 'sinistra' : p.ha('destra') ? 'destra' : p.ha('centro') ? 'centro' : null;
  // «Metti il titolo in alto»: se il titolo c'è già si sposta quello, altrimenti se ne aggiunge uno
  if (!verbo && !(m.ha?.includes(che) && ['titolo', 'dialogo', 'nome', 'azioni', 'scelta'].includes(che) && (dove || colore) && !p.citati.length)) return null;
  const testo = p.ha('cambia') ? p.citati.at(-1) ?? null : null; if (testo && che === 'titolo') return null;
  const percento = p.numero && p.numero <= 150 && /%|per ?cento|percent|prozent|pour ?cent|por ?ciento/i.test(f.grezza) ? p.numero : null, forza = percento ?? (p.ha('molto') ? 60 : p.ha('poco') ? 14 : 30);
  const v = { che, cosa: ['nome', 'azioni'].includes(che) ? coseIn(p.testo)[0] ?? null : null, dove, misura: grande ? forza : piccolo ? -Math.min(80, forza) : null, colore, testo }; return dove || v.misura || colore || testo ? passo('ritocca', v) : null;
}

const SECONDI = 'secondi|sec|second|seconds|seconde|secondes|sekunde|sekunden|segundo|segundos';
/** «5 secondi», «2,5 secondi», «due secondi», «mezzo secondo». */
function secondiIn(s: string): number | null {
  const m = new RegExp(`(?:^| )(\\d{1,3})(?:dd(\\d{1,2}))? (?:${SECONDI})(?= |$)`).exec(s); if (m) return Number(`${m[1]!}.${m[2] ?? '0'}`); if (dentro(FRASI.mezzo, s)) return 0.5;
  const p = new RegExp(`(?:^| )(\\p{L}+) (?:${SECONDI})(?= |$)`, 'u').exec(s)?.[1], i = p ? NUMERI.findIndex((v, n) => n > 0 && dentro(v, p)) : -1; return i > 0 ? i : null;
}
/** «Ogni 3 scene» → 3. */
const ogniIn = (s: string): number | null => { const m = /(?:^| )(?:ogni|every|each|toutes les|tous les|alle|jede|cada) (\p{L}+|\d{1,2}) (?:scene|pagine|foto|scenes|pages|photos|szenen|seiten|fotos|escenas|paginas)(?= |$)/u.exec(s)?.[1], n = m ? Number(m) || NUMERI.findIndex((v) => dentro(v, m)) : 0; return n > 1 ? n : null; };
/** Parole che da sole bastano a dire che in un pezzo c'è anche altro da fare. */
const SOSTANZA: readonly Parola[] = ['contorno', 'soggetto', 'gioco', 'diario', 'ibrido', 'titolo', 'testo', 'didascalia', 'dialogo', 'sottotitolo', 'scelta', 'adesivo', 'interfaccia', 'obiettivo', 'spirale', 'salvataggio', 'messaggio', 'orario', 'inventario', 'avviso', 'mirino', 'cornice', 'movimento', 'comparire', 'storia', 'fumetto', 'storyboard', 'album', 'scrapbook', 'cartolina', 'muro', 'ricordo', 'inDiario', 'sfoca', 'calda', 'fredda', 'chiara', 'scura', 'contrasto', 'vivi', 'grana', 'polvere', 'graffi', 'nebbia', 'luce', 'bande', 'particelle', 'dipinto', 'bianconero', 'cinema', 'palette', 'inquadratura', 'esporta'];
/** Toglie da un pezzo le parole già capite. */
const senza = (p: Pezzo, voci: readonly string[]): Pezzo | null => { const s = voci.reduce(togliVoci, p.testo), q = { ...pezzo(s, p.citati, p.chi), via: p.via, piu: p.piu, vicino: p.vicino, segue: p.segue }; return SOSTANZA.some((k) => q.ha(k)) || /(?:^| )yy/.test(q.testo) ? q : null; };

/** Le richieste su una storia intera (passaggi, durate, capitoli, ordine, suoni) e i ritocchi, pezzo per pezzo. Restituisce anche ciò che resta da capire. */
function montaggio(f: Frase, m: Momento): { ritocchi: Passo[]; film: Passo[]; resto: Frase } {
  const ritocchi: Passo[] = [], film: Passo[] = [], restano: Pezzo[] = [], storia = m.aperto && !m.foto, vale = m.aperto || m.foto > 0 || GENERI.some(([, k]) => f.ha(k)); let parla: string | null = null;
  const niente = f.ha('apri', 'trova', 'esporta', 'aiuto') || (f.ha('libreria', 'collezione', 'doppioni', 'inutili') && !f.ha('aggiungi'));
  for (const p of f.pezzi) {
    if (niente || !vale) { restano.push(p); continue; } const tolte: string[] = [], n = film.length;
    if (p.ha('passaggio')) { film.push(passo('passaggi', { tipo: p.via ? 'taglio' : primaDi(PASSAGGI_DETTI, p.testo) ?? 'dissolvenza', qui: dentro(FRASI.qui, p.testo) || null })); tolte.push(LESSICO.passaggio, ...PASSAGGI_DETTI.map(([v]) => v)); } else {
      const sec = secondiIn(p.testo); if (sec && !p.ha('suono')) { film.push(passo('durata', { secondi: sec, qui: dentro(FRASI.qui, p.testo) || null })); tolte.push(SECONDI); } }
    if (!p.via && (p.ha('capitoli') || (p.ha('capitolo') && p.ha('dividi')))) { film.push(passo('capitoli', { ogni: ogniIn(f.testo) })); tolte.push(LESSICO.capitolo, LESSICO.storia); }
    else if (ogniIn(p.testo) && f.pezzi.some((x) => x.ha('capitoli') || (x.ha('capitolo') && x.ha('dividi')))) continue; // «…, uno ogni 3 scene»: l'ha già detto il pezzo prima
    if (p.ha('inOrdine') && p.ha('scene') && !p.ha('progetto', 'testo', 'adesivo')) { film.push(passo('riordina', { per: p.ha('alContrario') ? 'inverso' : 'data' })); tolte.push(LESSICO.scene, LESSICO.perData); }
    const nota = dentro(FRASI.note, p.testo);
    const quale = SUONI_DETTI.find(([, v]) => dentro(v, p.testo))?.[0];
    if (p.ha('suono') && !nota && !p.ha('adesivo', 'grana') && !(p.ha('foto') && dentro('rumor*|noise*|bruit*|gerausch*|ruido*', p.testo) && !quale)) { // «riduci il rumore della foto» non è un suono
      const piano = dentro(FRASI.piano, p.testo);
      if (p.via) film.push(passo('suono', { togli: true })); else if (p.ha('meno', 'rimpicciolisci') || dentro('alza*|raise*|louder|monte*|lauter|sube*', p.testo)) film.push(passo('suono', { volume: p.ha('meno', 'rimpicciolisci') ? 30 : 100 })); else if (p.ha('aggiungi', 'suggerisci', 'scegli', 'trasforma') || dentro('con|with|avec|mit', p.testo) || p.testo.split(' ').length < 6) film.push(passo('suono', { quale: quale ?? 'ottobre', volume: piano ? 30 : null }));
      if (film.length > n) tolte.push(LESSICO.suono, ...SUONI_DETTI.map(([, v]) => v));
    }
    if (film.length > n) { for (const k of ['storia', 'progetto'] as const) if (storia && giaEsiste(k, p.testo)) tolte.push(LESSICO[k]); /* «una musica alla storia» parla di questa, «fanne una storia con una musica» di una nuova */ const r = senza(p, tolte); if (r) restano.push(r); continue; }
    const r: Passo | null = storia ? ritocco(p, f, m, parla) : null; parla = RITOCCHI.find(([, k]) => p.ha(k))?.[0] ?? (r ? parla : null); if (r) ritocchi.push(r); else restano.push(p);
  }
  return { ritocchi, film, resto: { ...pezzo(restano.map((p) => p.testo).join(' '), f.citati, f.chi), grezza: f.grezza, pezzi: restano, formato: f.formato, ovunque: f.ovunque } };
}
/** Una data intera scritta in uno dei modi soliti: «7 ottobre 2026», «07/10/2026», «2026-10-07». */
function giornoIn(grezza: string): string | null {
  const iso = /\b(\d{4})-(\d{2})-(\d{2})\b/.exec(grezza), gma = /\b(\d{1,2})[/.](\d{1,2})[/.](\d{4})\b/.exec(grezza), nomi = mesi().map(semplice), parole = new RegExp(` (\\d{1,2}) (?:de )?(${nomi.join('|')}) (?:de )?(\\d{4}) `).exec(` ${semplice(grezza)} `), due = (n: string | number): string => String(n).padStart(2, '0');
  return iso ? iso[0] : gma ? `${gma[3]!}-${due(gma[2]!)}-${due(gma[1]!)}` : parole ? `${parole[3]!}-${due(nomi.indexOf(parole[2]!) + 1)}-${due(parole[1]!)}` : null;
}
/** Verbi che fanno nascere un progetto più che un pezzo di scena. */
const CREA = 'crea|creami|creare|fai|fammi|make|create|cree|creer|fais|erstell*|mach|mache|crear|haz';
/** Le richieste corte su una cosa sola: un personaggio, i dati del progetto, i dati di un gioco in rete. */
function singola(f: Frase, m: Momento): Passo[] | null {
  const lingua = LINGUE_DETTE.find(([, v]) => dentro(v, f.testo))?.[0] ?? null;
  if (f.ha('online') && !f.ha('foto', 'esporta') && (f.ha('giochi', 'scheda', 'collezione', 'trova') || m.gioco || f.citati.length > 0)) return [passo('online', { nome: f.citati[0] ?? null })];
  if (f.ha('personaggio') && f.ha('aggiungi', 'salva') && !f.ha('trova')) { const n = f.citati[0] ?? /(?:personaggi\w*|characters?|personnages?|figur\w*|personajes?)\s+(?:di nome |chiamat\w |named |called |nommée? |namens |llamad\w )?(\p{Lu}[\p{L}’']{1,30})/iu.exec(f.grezza)?.[1] ?? null; if (n && /^\p{Lu}/u.test(n)) return [passo('personaggio', { nome: n, colore: coloreIn(semplice(f.grezza.replace(n, ' '))) })]; }
  if (!m.aperto || m.foto) return null; const corta = f.testo.split(' ').length < 10;
  // «Aggiungi un fumetto «Ciao!»» in una scena aperta è una nuvoletta; «crea un fumetto» resta una tavola
  if (f.ha('nuvoletta') || (f.ha('fumetto') && f.ha('aggiungi') && !dentro(CREA, f.testo) && !f.ha('adesivo', 'modello', 'stile', 'cornice', 'foto'))) return f.pezzi.some((p) => p.via) ? null : [passo('dialogo', { battute: f.citati.map((testo) => ({ chi: '', testo })), aspetto: 'fumetto', vicino: f.pezzi.find((p) => p.vicino)?.vicino ?? m.nomi?.find((n) => ` ${f.testo} `.includes(` ${semplice(n)} `)) ?? coseIn(togliVoci(f.testo, `${LESSICO.nuvoletta}|${LESSICO.fumetto}`))[0] ?? null })];
  if (lingua && corta && !f.citati.length && (f.ha('traduci') || (f.ha('azioni', 'progetto', 'testo', 'nome') && !f.ha('suggerisci')))) return [passo('progetto', { lingua })];
  if (corta && f.ha('progetto', 'storia') && f.ha('cambia') && f.citati.length) return [passo('progetto', { titolo: f.citati.at(-1)! })];
  if (corta && f.ha('luogo') && f.citati.length && !f.ha('testo', 'titolo', 'didascalia')) return [passo('progetto', { luogo: f.citati.at(-1)! })];
  const g = giornoIn(f.grezza); if (g && corta && (f.ha('progetto') || (f.ha('cambia') && f.ha('perData')))) return [passo('progetto', { data: g })];
  if (f.ha('quanto') && f.ha('scene', 'storia', 'progetto', 'foto') && !f.ha('giochi', 'collezione', 'aggiungi')) return [passo('informazioni')];
  return null;
}
/** «Ancora», «di più», «un po' meno»: si riparte da ciò che si è appena fatto. Vale solo se la frase non dice altro. */
function seguito(f: Frase, m: Momento): Passo[] {
  const l = (m.ultimi ?? []).filter((p) => p.strumento === 'regola' || p.strumento === 'camera' || (p.strumento === 'ritocca' && p.valori['misura'] !== undefined)); if (!l.length || f.testo.split(' ').length > 5) return [];
  const indietro = f.ha('troppo', 'meno'); if (!indietro && !f.ha('ancora', 'molto', 'poco')) return []; const k = (indietro ? -1 : 1) * (f.ha('poco') || indietro ? 0.5 : 0.8);
  return l.map((p) => (p.strumento === 'regola' ? passo('regola', Object.fromEntries(Object.entries(p.valori).map(([q, v]) => [q, Math.round(Number(v) * k)] as const).filter(([, v]) => v !== 0))) : p.strumento === 'ritocca' ? passo('ritocca', { che: p.valori['che'], misura: Math.round(Number(p.valori['misura']) * k) }) : passo('camera', { ...p.valori, quanto: Math.max(3, Math.min(50, Math.round(Number(p.valori['quanto'] ?? 14) * (indietro ? 0.5 : 1.6)))) })));
}

/** «Un titolo alla storia», «una foto nell'album»: parla di ciò che c'è già, non di crearne uno. */
function giaEsiste(k: Parola, testo: string): boolean {
  const m = modello(LESSICO[k]).exec(testo); return !!m && /(?:^| )(?:alla|nella|della|dalla|sulla|al|nel|del|dal|sul|all|nell|dell|dall|sull|per la|per il|per l|(?:to|in|of|from|for) (?:the|this)|a l|au|dans l[ae]?|de l|du|pour l[ae]?|zur|zum|in d(?:er|ie|as)|aus d(?:er|em)|fur d(?:ie|as)|a la|en la|en el|de la|para (?:la|el)|(?:in|su|per) tutt[ao] (?:la|il)|throughout the|(?:in|for|over) the (?:whole|entire)|dans toute l[ae]?|sur toute l[ae]?|in der ganzen|en toda la|por toda la|en todo el)(?: (?:mia|mio|tua|tuo|my|ma|mon|meine?r?|mi))?$/.test(testo.slice(0, m.index).trim());
}
/** Con una scena davanti «trova il gatto» vuol dire nella foto; «trova le foto dei gatti» nell'archivio. */
const quiDavanti = (f: Frase, m: Momento): boolean => (m.aperto || m.foto > 0) && f.ha('trova') && (f.ha('soggetto') || coseIn(f.testo).length > 0) && !f.ha('foto', 'progetto', 'ricordo', 'diario', 'giochi', 'adesivo', 'album', 'storia', 'collezione', 'libreria', 'modello', 'collegati', 'tutto');
/** Le richieste che riguardano tutta la frase: creare, cercare, mettere in ordine, spostarsi. */
function grande(f: Frase, m: Momento): Passo[] | null {
  const titolo = f.citati[0] ?? null, corta = f.testo.split(' ').length;
  if (f.ha('aiuto') && corta < 9) return [passo('aiuto')];
  if (f.ha('annulla') && corta < 5) return [passo('annulla')];
  if (f.ha('esporta')) return [passo('esporta', { formato: dentro('pdf', f.testo) ? 'pdf' : dentro('video|filmato|mp4|webm', f.testo) ? 'video' : dentro('gif', f.testo) ? 'gif' : dentro('jpg|jpeg', f.testo) ? 'jpeg' : null })];
  if (f.ha('doppioni')) return [passo('doppioni')];
  if (f.ha('modello') && f.ha('suggerisci', 'trova') && !f.ha('scrapbook')) return [passo('modelli')];
  if (f.ha('giochi') && f.ha('aggiungi', 'salva', 'suggerisci') && (f.ha('collezione', 'scheda') || (!m.aperto && f.citati.length > 0)) && !f.ha('pagina', 'ricordo')) { const s = scheda(f); if (s) return [s]; }
  if (f.ha('giochi') && f.ha('pagina', 'ricordo') && f.ha('aggiungi', 'trasforma', 'suggerisci') && !f.ha('trova', 'collegati')) return [passo('pagina-gioco', { nome: titolo })];
  if (f.ha('inDiario') && f.ha('aggiungi', 'salva', 'suggerisci') && !f.ha('modello')) return [passo('diario', { titolo })];
  if (f.ha('inutili')) return [passo('inutili')];
  if (f.ha('organizza') && !(m.aperto && f.ha('disponi', 'testo'))) return [passo('organizza', { che: f.ha('libreria', 'adesivo', 'foto') ? 'libreria' : f.ha('collezione', 'giochi') ? 'collezione' : 'progetti' })];
  if (f.ha('statistiche')) return [passo('statistiche')];
  if (f.ha('recensione') && f.ha('riepilogo', 'suggerisci')) return [passo('recensioni')];
  if (f.ha('riepilogo') || (f.ha('anno') && f.ha('storia', 'album'))) { const a = /\b(20\d\d|19\d\d)\b/.exec(f.testo)?.[1]; return [passo('riepilogo', { anno: a ? Number(a) : null, scorso: dentro('scorso|passato|last year|previous|dernier*|letzt*|vergangen*|pasado', f.testo) || null })]; }
  if (f.ha('mancano') && f.ha('scheda', 'giochi', 'collezione')) return [passo('mancanti')];
  if (f.ha('trova') && !f.ha('suggerisci') && !quiDavanti(f, m)) {
    const che = f.ha('adesivo') ? 'adesivi' : f.ha('ricordo', 'diario') ? 'ricordi' : f.ha('progetto', 'scena', 'storia', 'album') ? 'progetti' : f.ha('foto') ? 'foto' : f.ha('giochi') && !f.ha('collegati') ? 'giochi' : 'tutto';
    // Ciò che resta togliendo le parole di servizio è quello che si cerca
    const resto = f.citati.join(' ') || f.testo.split(' ').filter((x) => x.length > 2 && !(['trova', 'adesivo', 'ricordo', 'progetto', 'foto', 'giochi', 'collegati', 'scena', 'tutto'] as Parola[]).some((k) => dentro(LESSICO[k], x)) && !dentro('che|con|per|nel|nella|nei|del|della|dei|delle|gli|una|uno|tutti|miei|mie|mia|mio|questo|questa|quest|sono|adatti|adatte|adatto|element*|grafic*|the|with|for|about|that|this|all|from|suitable|les|des|avec|pour|dans|mes|qui|cette|une|aux|die|der|das|den|dem|ein|eine|einen|einem|einer|mit|fur|alle|meine|diese*|zum|zur|los|las|con|para|del|mis|este|esta|que', x)).join(' ');
    return [passo('cerca', { che, testo: resto || null, umore: che === 'adesivi' && umoriIn(f.grezza).length ? f.grezza : null, qui: (f.ha('collegati') && (m.gioco || dentro('questo|questa|quest|this|ce|cet|cette|diese*|este|esta', f.testo))) || null })];
  }
  if (f.ha('apri') && corta < 9 && !f.ha('aggiungi')) { const a = AREE.find(([, k]) => f.ha(k)); return [passo('apri', titolo ? { nome: titolo } : a && !/\b(?:project|progetto|projet|projekt|proyecto) \p{L}/u.test(f.testo) ? { dove: a[0] } : { nome: f.grezza.replace(/^\s*\S+\s+(?:il |la |lo |the |le |das |die |el )?(?:progetto |project |projet |projekt |proyecto )?/iu, '').trim() })]; }
  if (f.ha('etichette') && !(m.aperto && m.area === 'editor' && !f.ha('suggerisci') && !f.citati.length)) return [passo('etichetta', { tag: f.citati })];
  if (f.ha('collegati') && f.ha('giochi', 'ricordo', 'collezione', 'progetto') && !f.ha('suggerisci')) return [passo('collega')];

  const plurale = m.foto > 1 || dentro('queste|these|ces|diese|diesen|estas|varie|several|plusieurs|mehrere|varias', f.testo) || (f.numero !== null && f.numero > 1 && f.ha('foto'));
  if (f.ha('stile') && f.numero !== null && f.numero > 1 && f.numero <= 6) return [passo('varianti', { quante: f.numero })];
  if (f.ha('stile') && dentro('varianti|variants|variantes|varianten|alternative|different*|divers*|verschieden*', f.testo)) return [passo('varianti', { quante: 3 })];
  const g = f.pezzi.some((p) => p.via) ? undefined : GENERI.find(([, k]) => f.ha(k) && !giaEsiste(k, f.testo)); // «togli il fumetto» non ne crea uno
  if (g) {
    const [che] = g, simile = m.aperto && !m.foto && !plurale && che === 'scrapbook' && !f.ha('aggiungi') && f.ha('trasforma');
    // «Rendi questa composizione più simile a una pagina di diario»: si cambia la scena aperta, non se ne crea un'altra
    if (!simile) return [passo('crea', { che, titolo: titolo ?? (che === 'storia' ? argomento(f) : null), viaggio: f.ha('viaggio') || null, capitolo: (che === 'storia' && f.ha('capitolo')) || null })];
  }
  if (f.ha('ricordo') && f.ha('aggiungi', 'trasforma', 'suggerisci')) return [passo('ricordo', { titolo })];
  if (f.ha('suggerisci') && !f.citati.length && !f.ha('stile', 'palette', 'inquadratura', 'adesivo')) {
    const che = f.ha('didascalia') ? 'didascalia' : f.ha('descrizione') ? 'descrizione' : f.ha('dialogo', 'sottotitolo') ? 'dialogo' : f.ha('scelta') ? 'scelta' : f.ha('titolo', 'capitolo') ? 'titolo' : null;
    if (che) return [passo('scrivi', { che })];
  }
  return null;
}

/** Quanto spingere una regolazione, da come viene detta. */
const quanto = (p: Pezzo, base: number): number => Math.round(base * (p.ha('meno', 'troppo') ? -1 : 1) * /* «troppo scura» vuol dire schiariscila */ (p.ha('poco') ? 0.5 : p.ha('molto') ? 1.7 : 1));
const TOGLI: readonly (readonly [string, Parola])[] = [['contorni', 'contorno'], ['nomi', 'nome'], ['azioni', 'azioni'], ['dialoghi', 'dialogo'], ['dialoghi', 'sottotitolo'], ['dialoghi', 'nuvoletta'], ['dialoghi', 'fumetto'], ['scelte', 'scelta'], ['adesivi', 'adesivo'], ['interfaccia', 'interfaccia'], ['interfaccia', 'mirino'], ['cornice', 'cornice'], ['effetti', 'effetti'], ['colore', 'colore'], ['testi', 'titolo'], ['testi', 'capitolo'], ['testi', 'testo'], ['tutto', 'tutto']];
const EFFETTI: readonly Parola[] = ['polvere', 'graffi', 'nebbia', 'luce', 'bande', 'particelle', 'riavvolgi', 'striscia', 'bordo', 'riflesso', 'pioggia', 'lampi', 'neve'];
/** Il tempo che fa è anche un disegno e un suono: chi chiede un adesivo, un fiocco o un rumore vuole quelli. */
const CIELO: ReadonlySet<Parola> = new Set(['pioggia', 'lampi', 'neve']);
/** «Fai piovere», «make it snow»: il verbo vale solo se si chiede di farlo. */
const FAR: Partial<Record<Parola, string>> = { pioggia: 'piov*|it rain|pleuvoir|regnen|llover|llueva', neve: 'nevic*|it snow|neiger|schneien|nevar|nieve' };
const eEffetto = (p: Pezzo, e: Parola): boolean => (p.ha(e) || (!!FAR[e] && p.ha('aggiungi', 'trasforma') && dentro(FAR[e], p.testo))) && !(CIELO.has(e) && (p.ha('adesivo', 'suono') || dentro('fiocc*|nuvol*|snowflake*|flocon*|schneeflock*|copo*|cloud*|nuage*|wolke*|nube*|ombrell*|umbrella*|parapluie*|regenschirm*|paragua*', p.testo)));
/** Come si chiamano gli effetti quando li si vuole togliere, oltre al nome che hanno nel cassetto. */
const DETTI: Partial<Record<ElOverlay['effetto'], string>> = {
  vignetta: LESSICO.vignetta, grana: LESSICO.grana, luce: 'luce|luci|infiltrazion*', bande: 'bande|barre nere|strisce nere|bars|bandes|balken|bandas', velo: 'velo|velatura|veil|voile|schleier', scie: 'scie|scia|motion trail*|trails|trainees|bewegungsspur*|estelas', doppia: 'doppia esposizione|double exposure|double exposition|doppelbelichtung|doble exposicion',
  pellicola: 'pellicola|film border*|film edges|bords de pellicule|filmrand*|filmrander|bordes de pelicula', distorsione: 'distorsion*|distortion|verzerrung', dissolvenza: 'dissolvenza|fade|fondu|uberblendung|fundido',
};
/** Gli effetti nominati, uno per uno: «togli il velo e le bande» toglie quei due e lascia gli altri. */
function effettiDetti(p: Pezzo): ElOverlay['effetto'][] {
  const l = (Object.keys(NOMI_EFFETTI) as ElOverlay['effetto'][]).filter((k) => ((EFFETTI as readonly string[]).includes(k) && eEffetto(p, k as Parola)) || (DETTI[k] && dentro(DETTI[k], p.testo)) || [t(NOMI_EFFETTI[k]), NOMI_EFFETTI[k]].some((n) => ` ${p.testo} `.includes(` ${semplice(n)} `) && !(CIELO.has(k as Parola) && !eEffetto(p, k as Parola))));
  // «La luce di pellicola» è una cosa sola, «la cornice pellicola» è una cornice e in francese «vélo» è una bicicletta
  return l.filter((k) => !(k === 'luce' && (l.includes('striscia') || p.ha('calda', 'fredda'))) && !(k === 'pellicola' && (l.includes('striscia') || p.ha('cornice'))) && !(k === 'velo' && linguaApp() === 'fr' && !dentro('voile', p.testo)));
}
const CORNICI: readonly (readonly [string, string])[] = [['polaroid|istantane*|instantane*|sofortbild*|instantanea*', 'polaroid'], ['cartolin*|postcard*|carte postale|postkarte*|postal', 'cartolina'], ['strappat*|torn|ripped|dechir*|gerissen*|rasgad*|roto', 'strappata'], ['nastro|tape|scotch|ruban|klebeband|cinta', 'nastro'], ['pellicola|film|filmstreifen|pelicula', 'pellicola'], ['angolin*|corners|coins|ecken|esquinas', 'angoli'], ['pennello|brush|pinceau|pinsel|pincel', 'pennello'], ['fumetto|comic*|bd', 'fumetto'], ['a mano|hand drawn|a la main|handgezeichnet|dibujad*', 'bordo-mano'], ['sottil*|thin|fine|dunn*|fin*', 'sottile']];
const HUD: readonly Parola[] = ['obiettivo', 'spirale', 'salvataggio', 'messaggio', 'orario', 'inventario', 'avviso', 'datario'];

/** Le richieste sulla scena: ogni pezzo della frase aggiunge i suoi passi. */
function piccola(f: Frase, m: Momento): Passo[] {
  const r: Passo[] = [], regola: Record<string, number> = {}, effetti: string[] = [], hud: string[] = [], togli: string[] = [], adesivi: string[] = [], soloDisegni: string[] = [], soloEffetti: string[] = []; let soloDi: string | null = null, vicino: string | null = null, atmosfera: string | null = null, stileGioco = false, cinema = false, formato = f.formato, capito = false;
  const metti = (k: string, v: number): void => { regola[k] = (regola[k] ?? 0) + v; };
  for (const p of f.pezzi) {
    const quante = (): number => r.length + effetti.length + hud.length + togli.length + soloEffetti.length + adesivi.length + Object.keys(regola).length, prima = quante(), primaAt = atmosfera, dopo = (): boolean => quante() > prima || atmosfera !== primaAt || stileGioco || cinema || !!formato;
    if (p.ha('coprire', 'disponi')) { r.push(passo('disponi')); continue; }
    // Storie in movimento
    if (p.ha('movimento')) {
      const come = p.via ? 'ferma' : dentro('zoom out|allontan*|zoom indietro|dezoom*|zoom arriere|recul*|herauszoom*|weg|alej*|hacia atras', p.testo) ? 'allontana' : dentro('destra|right|droite|rechts|derecha', p.testo) ? 'destra' : dentro('sinistra|left|gauche|links|izquierda', p.testo) ? 'sinistra' : dentro('verso l alto|in su|sale|salga|up|upwards|vers le haut|monte|nach oben|hacia arriba', p.testo) ? 'su' : dentro('verso il basso|in giu|scende|scenda|down|downwards|vers le bas|descend*|nach unten|hacia abajo', p.testo) ? 'giu' : p.ha('inMano') ? 'mano' : 'avvicina';
      r.push(passo('camera', { come, quanto: come === 'ferma' ? null : p.ha('molto') ? 26 : p.ha('poco') ? 7 : null })); capito = true; if (!p.ha('comparire')) continue;
    }
    if (p.ha('comparire') && !p.citati.length) { r.push(passo('comparse')); capito = true; continue; }
    // «Dal tramonto alla notte»: la luce passa da un'atmosfera all'altra mentre la scena va avanti
    if (p.ha('luceCambia', 'lucePassa') && !p.via) { const l = Object.entries(ATMOSFERE).flatMap(([k, v]) => { const i = ` ${p.testo} `.search(modello(v)); return i < 0 ? [] : [{ k, i }]; }).sort((a, b) => a.i - b.i).map((x) => x.k); const verso = l.at(-1) ?? (p.ha('luceCambia') ? 'notte' : null); if (verso) { r.push(passo('luce', { da: l.length > 1 ? l[0] : null, verso })); capito = true; continue; } }
    if (p.via) {
      for (const [che, k] of TOGLI) if (p.ha(k) && !togli.includes(che) && !(che === 'tutto' && togli.length)) togli.push(che); const detti = p.ha('adesivo') ? [] : effettiDetti(p); if (detti.length) { if (!togli.includes('effetti')) togli.push('effetti'); soloEffetti.push(...detti); } // «togli la pioggia» lascia gli altri effetti
      if (detti.includes('pellicola')) { if (!togli.includes('adesivi')) togli.push('adesivi'); soloDisegni.push('pellicola'); } // è anche un disegno: se ne va quello che c'è
      // «Togli il contorno al gatto», «togli la foglia»: solo quello
      const chi = m.nomi?.find((n) => ` ${p.testo} `.includes(` ${semplice(n)} `)) ?? null, quali = disegniIn(p.testo.replace(modello(LESSICO.adesivo), ' ')); if (dopo() && !p.ha('adesivo')) { soloDi ??= p.ha('contorno', 'nome', 'azioni') ? chi ?? coseIn(p.testo)[0] ?? null : null; capito = true; continue; }
      if (quali.length) { if (!togli.includes('adesivi')) togli.push('adesivi'); soloDisegni.push(...quali); } if (dopo()) { capito = true; continue; }
      // «Togli l'atmosfera», «togli il bianco e nero»: la foto torna com'era
      if (!p.citati.length && (dentro('atmosfer*|atmospher*|ambiance|stimmung|preset', p.testo) || Object.values(ATMOSFERE).some((v) => dentro(v, p.testo)))) { if (!togli.includes('colore')) togli.push('colore'); capito = true; continue; }
    }
    const colore = coloreIn(p.testo);
    // Soggetti e contorni
    const cerca = p.ha('trova') && quiDavanti(f, m); if (p.ha('contorno', 'scegli', 'soggetto', 'evidenzia') || (p.ha('linee', 'zigzag') && !p.ha('adesivo')) || p.segue || cerca) {
      const chi = m.nomi?.find((n) => ` ${p.testo} `.includes(` ${semplice(n)} `)) ?? null, cosa = chi ? null : coseIn(p.testo)[0] ?? null, stile = p.ha('gesso') ? 'gesso' : p.ha('schizzo') ? 'schizzo' : p.ha('tratteggio') ? 'tratteggio' : p.ha('doppio') ? 'doppio' : p.ha('luminoso') ? 'alone' : p.ha('ciuffi') ? 'pelo' : p.ha('tondo') ? 'cerchio' : (p.ha('contorno') && p.ha('tanti')) || p.ha('cerchiare') ? 'cerchi' : null, dentroSagoma = p.ha('zigzag') ? 'zigzag' : p.ha('linee') ? (p.ha('gesso') ? 'gesso' : 'linee') : null, spessore = p.ha('sottile') ? 'sottile' : p.ha('spesso') ? 'spesso' : null, conContorno = p.ha('contorno') || !!dentroSagoma || (p.ha('evidenzia') && (!!(cosa || chi) || p.ha('soggetto'))) || (p.segue && !!(colore || stile || spessore) && r.some((x) => x.strumento === 'contorno'));
      // «Seleziona le case»: se non è tra le cose che l'app conosce lo si dice, invece di prendere qualcos'altro
      const resta = !cosa && !chi && p.ha('scegli') ? togliVoci(p.testo, `${LESSICO.scegli}|${LESSICO.soggetto}|${LESSICO.contorno}|${LESSICO.tutto}|${LESSICO.automatica}|${FRASI.generiche}|${ASPETTO}`) : '', ignoto = resta && !resta.includes(' ') && resta.length > 2 && !/\d/.test(resta) ? f.grezza.split(/[^\p{L}]+/u).find((w) => semplice(w) === resta) ?? resta : null;
      // «… al gatto e al cane»: il secondo si sceglie prima di disegnare il contorno, che così vale per tutti e due
      const posto = p.segue && !conContorno ? r.findLastIndex((x) => x.strumento === 'soggetto') + 1 : r.length;
      if (cosa || chi || ((p.ha('scegli') || cerca) && !conContorno)) r.splice(posto, 0, passo('soggetto', { cosa, chi: chi ?? ignoto, tutti: (cosa && piuDiUno(p.testo, cosa, p.numero)) || null, ...(p.ha('nome') ? { nome: true } : {}), ...(p.ha('azioni') ? { azioni: 2 } : {}) }));
      if (conContorno) r.push(passo('contorno', { colore, stile, spessore, dentro: dentroSagoma, dettagli: p.ha('dettagli') || null }));
      if (cosa || chi || conContorno || cerca || p.ha('scegli', 'evidenzia')) { capito = true; continue; }
    }
    // «Aggiungi un nome al gatto», «dai due azioni al cane»
    if (p.piu && p.ha('nome', 'azioni') && !p.ha('adesivo', 'interfaccia')) { const chi = m.nomi?.find((n) => ` ${p.testo} `.includes(` ${semplice(n)} `)) ?? null, cosa = chi ? null : coseIn(p.testo)[0] ?? null; if (chi || cosa) { r.push(passo('soggetto', { cosa, chi, nome: p.ha('nome') || null, azioni: p.ha('azioni') ? Math.min(4, p.numero ?? 2) : null })); if (p.ha('nome') && p.citati.length) r.push(passo('ritocca', { che: 'nome', cosa: cosa ?? chi, testo: p.citati[0] })); capito = true; continue; } }
    // Che linguaggio parla la scena
    if (p.ha('ibrido')) r.push(passo('modo', { modo: 'ibrido' }));
    else if (p.ha('diario', 'scrapbook') && !p.ha('adesivo')) r.push(passo('modo', { modo: 'diario' }));
    else if (p.ha('gioco') && !p.ha('interfaccia') && (p.ha('scena', 'stile', 'trasforma') || dentro('life is strange', p.testo))) stileGioco = true;
    else if (p.ha('scena') && !dentro(FRASI.tra, p.testo) && !(dentro(FRASI.inPiu, p.testo) && !p.ha('gioco')) && (p.ha('trasforma', 'aggiungi') || p.ha('automatica') || p.testo.split(' ').length < 4)) { if (dentro('esplor*|explor*|erkund*', p.testo) || p.ha('gioco')) stileGioco = true; else r.push(passo('scena')); }
    else if (p.ha('automatica') && !p.ha('testo')) r.push(passo('scena'));
    if (dentro('tema|theme|theme|thema', p.testo)) { const k = Object.keys(PER_NOME).find((x) => dentro(`${x.slice(0, 5)}*|${semplice(t(TEMI.find((q) => q.id === x)?.nome ?? x))}`, p.testo)); if (k) { r.push(passo('tema', { tema: k })); capito = true; continue; } }
    // Luce, colore, atmosfera
    if (p.ha('cinema') && !p.ha('cornice')) cinema = true;
    // «Un'istantanea del gatto»: una foto in più, appoggiata sulla scena. «Una cornice da istantanea» invece veste la foto
    if (p.ha('accantoFoto') && !p.ha('cornice', 'trasforma')) { const chi = m.nomi?.find((n) => ` ${p.testo} `.includes(` ${semplice(n)} `)) ?? null; r.push(passo('istantanea', { cosa: chi ? null : coseIn(p.testo)[0] ?? null, chi })); capito = true; continue; }
    const cornice = p.ha('cornice') || dentro('polaroid|istantanea', p.testo) ? primaDi(CORNICI, p.testo) ?? 'sottile' : null; if (cornice && !p.ha('trasforma', 'gioco')) { r.push(passo('cornice', { tipo: cornice, ...(cornice === 'polaroid' || cornice === 'cartolina' ? { consumata: p.ha('consumata') || null, pila: p.ha('pila') || null } : {}) })); capito = true; continue; }
    if (!p.citati.length && !p.ha('adesivo')) for (const [k, v] of Object.entries(ATMOSFERE)) if (!atmosfera && dentro(v, p.testo)) atmosfera = k;
    if (p.ha('sfoca')) metti('sfocatura', quanto(p, 45));
    if (p.ha('calda') && atmosfera !== 'dorata') metti('temperatura', quanto(p, 24)); if (p.ha('fredda') && atmosfera !== 'blu') metti('temperatura', -quanto(p, 22));
    if (p.ha('chiara') || (p.ha('luminoso') && p.ha('trasforma') && !p.ha('titolo', 'testo'))) metti('esposizione', quanto(p, 14)); if (p.ha('scura')) metti('esposizione', -quanto(p, 16));
    if (p.ha('contrasto')) metti('contrasto', quanto(p, 18)); if (p.ha('vivi')) metti('saturazione', quanto(p, 20)); if (p.ha('grana')) metti('grana', quanto(p, 26)); if (p.ha('vignetta') && !p.ha('fumetto')) metti('vignetta', quanto(p, 32));
    for (const e of EFFETTI) if (eEffetto(p, e) && !(e === 'luce' && p.ha('calda'))) effetti.push(e);
    // Scritte
    const dove = p.ha('alto') ? 'alto' : p.ha('basso') ? 'basso' : null, q = p.citati;
    if (p.ha('scelta')) r.push(passo('scelta', { domanda: q.length > 2 || /\?$/.test(q[0] ?? '') ? q[0] : null, opzioni: q.length > 2 || /\?$/.test(q[0] ?? '') ? q.slice(1) : q }));
    else if (p.ha('dialogo', 'sottotitolo', 'dire') && (q.length || p.ha('dialogo', 'sottotitolo'))) { r.push(passo('dialogo', { battute: q.map((testo, i) => ({ chi: p.chi[i] ?? '', testo })), aspetto: p.ha('cinema') ? 'cinema' : p.ha('messaggio') ? 'messaggi' : null })); } else if (p.ha('titolo', 'capitolo')) r.push(passo('titolo', { testo: q[0] ?? null, aspetto: p.ha('cinema') && !p.ha('minimale') ? 'cinema' : p.ha('capitolo') && !p.ha('minimale') ? 'cinema' : 'minimo', dove }), ...(p.piu && (colore || dentro(FRASI.misure, p.testo)) ? [passo('ritocca', { che: 'titolo', colore, misura: dentro(FRASI.misure, p.testo) ? (dentro('piccol*|small|petit*|klein*|pequen*', p.testo) ? -25 : 30) : null })] : []));
    else if (p.ha('testo', 'didascalia', 'suggerisci') && q.length) r.push(passo('testo', { testo: q[0], colore, dove, mano: dentro('a mano|handwritten|a la main|handschrift*|a mano', p.testo) || null }));
    else if (p.piu && p.ha('testo', 'didascalia') && !q.length && !p.ha('adesivo', 'interfaccia')) r.push(passo('scrivi', { che: 'didascalia' })); // «aggiungi un testo», senza dire quale: lo propone
    else if (q.length && p.ha('aggiungi') && !p.ha('adesivo', 'nome')) r.push(passo('testo', { testo: q[0], colore, dove }));
    // Interfaccia di gioco
    if (p.ha('mirino')) r.push(passo('mirino'));
    const h = HUD.filter((k) => p.ha(k) && !(k === 'messaggio' && p.ha('dialogo')) && !(k === 'orario' && !p.ha('aggiungi', 'interfaccia') && f.pezzi.length < 2)); hud.push(...h.filter((k) => !hud.includes(k)));
    if (p.ha('interfaccia') && !h.length) hud.push(...(p.ha('completa') ? ['obiettivo', 'spirale', 'salvataggio', 'inventario'] : ['obiettivo']).filter((k) => !hud.includes(k)));
    // Pagina
    if (!formato) { const x = FORMATI_DETTI.find(([v]) => dentro(v, p.testo)); if (x && !p.ha('dialogo')) formato = x[1]; }
    if (p.ha('palette')) r.push(passo('palette')); if (p.ha('inquadratura') && !formato) r.push(passo('inquadratura'));
    // Disegni: si chiamano per nome, oppure «un adesivo» e basta
    if ((p.ha('adesivo') && !(p.ha('dipinto') && dentro('grafica|graphics|graphismes|grafik', p.testo))) || (p.piu && !dopo()) || /(?:^| )yy/.test(p.testo)) { vicino ??= p.vicino; const d = disegniIn(p.testo.replace(modello(LESSICO.adesivo), ' ')).filter((k) => k !== p.vicino); if (d.length) adesivi.push(...d); else if (p.ha('adesivo')) adesivi.push(...(umoriIn(p.testo).length ? umoriIn(p.testo).slice(0, 3) : ['*'])); }
    if (dopo()) capito = true;
  }
  if (cinema) { effetti.unshift('bande'); if (!atmosfera && !stileGioco) { atmosfera = 'dorata'; delete regola['temperatura']; } }
  const testa: Passo[] = [];
  if (stileGioco) { testa.push(passo('modo', { modo: 'gioco' }), passo('scena')); atmosfera ??= f.ha('dipinto') ? 'dipinto' : 'autunno'; if (!hud.length) hud.push('obiettivo'); }
  if (atmosfera) testa.push(passo('atmosfera', { quale: atmosfera }));
  if (Object.keys(regola).length) testa.push(passo('regola', regola));
  const fine: Passo[] = [];
  if (togli.length) testa.unshift(passo('togli', { che: togli, cosa: soloDi, disegni: [...new Set(soloDisegni)], effetti: [...new Set(soloEffetti)] }));
  if (effetti.length) fine.push(passo('effetto', { quali: [...new Set(effetti)] }));
  if (hud.length) fine.push(passo('interfaccia', { pezzi: hud }));
  if (adesivi.length) fine.push(passo('adesivi', { quali: [...new Set(adesivi)].slice(0, 6), vicino }));
  if (formato) testa.unshift(passo('formato', { rapporto: Number(formato.toFixed(4)) }));
  // Riordinare i testi ha senso solo alla fine
  const l = [...testa, ...r, ...fine], in_fondo = l.filter((x) => x.strumento === 'disponi').slice(0, 1);
  return capito || l.length ? unici([...l.filter((x) => x.strumento !== 'disponi'), ...in_fondo]) : m.aperto || m.foto ? [] : [];
}
/** Lo stesso passo detto due volte resta uno solo. */
const unici = (l: Passo[]): Passo[] => { const v = new Set<string>(); return l.filter((p) => { const k = ['soggetto', 'contorno', 'testo', 'dialogo'].includes(p.strumento) ? JSON.stringify(p) : p.strumento; if (v.has(k)) return false; v.add(k); return true; }); };

/** Prepara la frase prima di leggerla. Tre cose: il nome intero di un disegno (se si aggiunge) o di una cosa (se si sceglie) si segna, così «barattolo di lucciole» non accende le particelle e «aggiungi un quaderno» non cambia modalità; «accanto al gatto» dice dove e non che cosa; «… e il cane» continua ciò che si stava scegliendo. */
function nomina(f: Frase, m: Momento): Frase {
  if (!m.aperto && !m.foto) return f; let testo = f.testo, prima = false; const qui = quiDavanti(f, m);
  const nomeIn = (s: string): string | null => m.nomi?.find((n) => ` ${s} `.includes(` ${semplice(n)} `)) ?? null;
  const pezzi = f.pezzi.map((p) => {
    const solo = (s: string): string => [LESSICO.aggiungi, LESSICO.scegli, LESSICO.alto, LESSICO.basso, LESSICO.sinistra, LESSICO.destra, LESSICO.centro, FRASI.servizio].reduce(togliVoci, s);
    let cose = p.ha('scegli', 'contorno', 'soggetto', 'evidenzia') || (qui && p.ha('trova')); const verbo = cose || p.ha('aggiungi', 'trasforma', 'togli', 'adesivo', 'cambia', 'sposta', 'suggerisci', 'esporta', 'trova', 'apri', 'salva');
    const segue = prima && !verbo && !p.via && !p.citati.length && (!!nomeIn(p.testo) || coseIn(p.testo).length > 0); prima = cose || segue; if (segue) cose = true;
    if (p.via || !(cose || p.piu || p.ha('adesivo'))) return p;
    let q = p.testo, vicino: string | null = null;
    // «Una freccia verso il gatto»: il gatto è il posto, non un secondo adesivo
    const dove = cose ? null : modello(FRASI.accanto).exec(p.testo), coda = dove ? p.testo.slice(dove.index + dove[0].length) : ''; if (dove) { const di = nomeIn(coda) ?? coseIn(coda)[0], capo = p.testo.slice(0, dove.index).trim(); if (di) { vicino = di; if (disegniIn(capo).length || p.ha('nuvoletta', 'fumetto', 'adesivo')) q = capo; } }
    if (!nomeIn(q)) { const s = solo(q); q = segna(cose ? 'cose' : 'disegni', q, [s, togliVoci(s, cose ? `${LESSICO.contorno}|${LESSICO.evidenzia}` : LESSICO.adesivo)], new Set(['spirale', 'riavvolgi', ...(p.ha('adesivo') ? [] : ['pioggia']), ...(p.ha('cornice') ? ['quadrato', 'cornice'] : []), ...(!cose && !p.ha('adesivo') ? ['fumetto'] : [])])); } // la spirale e il riavvolgimento sono anche un pezzo d'interfaccia e un effetto: vincono quelli
    if (q === p.testo && !segue && !vicino) return p; testo = testo.replace(p.testo, q); return { ...pezzo(q, p.citati, p.chi), via: p.via, piu: p.piu && !segue, vicino, segue };
  });
  return { ...pezzo(testo, f.citati, f.chi), grezza: f.grezza, pezzi, formato: f.formato, ovunque: f.ovunque };
}

const DELLA_SCELTA = [LESSICO.ingrandisci, LESSICO.rimpicciolisci, LESSICO.sposta, LESSICO.cambia, LESSICO.togli, LESSICO.scelto, LESSICO.alto, LESSICO.basso, LESSICO.sinistra, LESSICO.destra, LESSICO.centro, LESSICO.poco, LESSICO.molto, LESSICO.meno, LESSICO.troppo, LESSICO.spesso, LESSICO.sottile, ...COLORI_DETTI.map(([v]) => v), FRASI.misure, FRASI.generiche, 'scriv*|write|ecri*|schreib*|escrib*|fallo|falla|make|mach|rends|haz*|piu|more|plus|mehr|mas|colore|color|colour|couleur|farbe|cento|percent|pour|cent|prozent|ciento|verso|towards|vers|nach|hacia', FRASI.servizio];
/** Con una cosa scelta nella scena bastano due parole: «più grande», «rosso», «in alto», «togli». Vale solo se nella frase non si nomina altro. */
function sullaScelta(f: Frase, m: Momento): Passo | null {
  if (!m.aperto || m.foto || !m.scelti || f.ovunque || f.citati.length > 1 || f.testo.split(' ').length > 9 || DELLA_SCELTA.reduce(togliVoci, f.testo.replace(/(?:^| )\d{1,3}(?:dd\d+)?(?= |$)/g, ' ')).trim()) return null;
  if (f.pezzi.some((p) => p.via)) return passo('togli', { che: ['scelto'] });
  const colore = coloreIn(f.testo), spessore = f.ha('sottile') ? 'sottile' : f.ha('spesso') ? 'spesso' : null; if (m.scelto === 'soggetto') return colore || spessore ? passo('contorno', { colore, spessore }) : null; // un soggetto fa parte della foto: se ne cambia il contorno
  const dove = f.ha('alto') ? 'alto' : f.ha('basso') ? 'basso' : f.ha('sinistra') ? 'sinistra' : f.ha('destra') ? 'destra' : f.ha('centro') ? 'centro' : null, piccolo = f.ha('rimpicciolisci') || dentro('piccol*|small|petit*|klein*|pequen*', f.testo), grande1 = !piccolo && (f.ha('ingrandisci') || dentro('grand*|big|large|gros|gross*', f.testo)), verso = (piccolo ? -1 : grande1 ? 1 : 0) * (f.ha('troppo') ? -1 : 1);
  const percento = f.numero && f.numero <= 150 && /%|per ?cento|percent|prozent|pour ?cent|por ?ciento/i.test(f.grezza) ? f.numero : null, misura = verso ? verso * (verso < 0 ? Math.min(80, percento ?? (f.ha('molto') ? 50 : f.ha('poco') ? 12 : 25)) : percento ?? (f.ha('molto') ? 60 : f.ha('poco') ? 14 : 30)) : null, testo = f.citati[0] ?? null;
  return dove || misura || colore || testo ? passo('ritocca', { che: 'scelto', dove, misura, colore, testo }) : null;
}
function interpreta(f: Frase, m: Momento): Passo[] {
  const suLei = sullaScelta(f, m); if (suLei) return [suLei];
  const una = singola(f, m); if (una) return una;
  // «Marta: «Ci sei?» Leo: «Arrivo.»»: quando di ogni frase si sa chi la dice, è un dialogo solo
  if (f.citati.length && f.chi.every(Boolean) && (m.aperto || m.foto)) { const altri = f.pezzi.filter((p) => !p.citati.length && !f.chi.some((c) => p.testo === semplice(c))), g = { ...pezzo(altri.map((p) => p.testo).join(' '), []), grezza: f.grezza, pezzi: altri, formato: f.formato, ovunque: f.ovunque }; return [passo('dialogo', { battute: f.citati.map((testo, i) => ({ chi: f.chi[i]!, testo })), aspetto: f.ha('cinema') ? 'cinema' : f.ha('messaggio') ? 'messaggi' : null }), ...(altri.length ? interpreta(g, m) : [])]; }
  const { ritocchi, film, resto } = montaggio(f, m), base = resto.testo ? grande(resto, m) ?? piccola(resto, m) : [], l = [...base, ...ritocchi, ...unici(film)]; if (l.length) return l; const s = seguito(f, m); if (s.length || m.aperto || m.foto) return s;
  return unici(montaggio(f, { ...m, aperto: true }).film); // senza una storia aperta non si può fare, ma lo dice lo strumento: è meglio di «non ho capito»
}
/** Strumenti che scelgono da un elenco corto: qui una parola corretta non può portare fuori strada. */
const DA_ELENCO = new Set(['cornice', 'atmosfera', 'passaggi', 'suono', 'tema', 'formato', 'contorno', 'camera', 'ritocca', 'durata']);
/** Come «capisci», ma se nella frase c'è qualche parola scritta male prova anche a correggerla: si tiene la correzione solo se così si capisce di più. */
export function capisciMeglio(richiesta: string, m: Momento): { passi: Passo[]; corrette: [string, string][] } {
  const r = richiesta.slice(0, 600), passi = capisci(r, m), c = senzaErrori(r); if (!c.corrette.length) return { passi, corrette: [] };
  const dopo = capisci(c.frase, m), quanti = (p: Passo): number => Object.keys(p.valori).length, uguali = dopo.length === passi.length && dopo.length > 0 && dopo.every((p, i) => p.strumento === passi[i]!.strumento && quanti(p) >= quanti(passi[i]!)), detto = JSON.stringify(dopo);
  const diversi = (l: readonly Passo[]): number => new Set(l.map((p) => p.strumento)).size;
  const meglio = (diversi(dopo) > diversi(passi) && passi.every((p) => dopo.some((q) => q.strumento === p.strumento))) || (uguali && (dopo.some((p, i) => quanti(p) > quanti(passi[i]!)) || (dopo.every((p) => DA_ELENCO.has(p.strumento)) && detto !== JSON.stringify(passi))));
  // Si dicono solo le parole che contano: quelle che, lasciate com'erano, avrebbero cambiato il risultato
  return meglio ? { passi: dopo, corrette: c.corrette.filter(([x]) => JSON.stringify(capisci(senzaErrori(r, x).frase, m)) !== detto) } : { passi, corrette: [] };
}
/** Interpreta una richiesta. Un elenco vuoto vuol dire «non ho capito»: meglio dirlo che tirare a indovinare. */
export function capisci(richiesta: string, m: Momento): Passo[] {
  const f = nomina(leggiFrase(richiesta.slice(0, 600)), m); if (!f.testo) return [];
  const l = interpreta(f, m), DI_TUTTE = new Set(['formato', 'modo', 'scena', 'soggetto', 'contorno', 'atmosfera', 'regola', 'tema', 'cornice', 'testo', 'mirino', 'effetto', 'interfaccia', 'adesivi', 'inquadratura', 'camera', 'comparse', 'disponi', 'togli', 'ritocca', 'luce', 'istantanea']);
  return f.ovunque && m.aperto && !m.foto && l.length && l.every((p) => DI_TUTTE.has(p.strumento)) ? [passo('ovunque'), ...l] : l;
}
