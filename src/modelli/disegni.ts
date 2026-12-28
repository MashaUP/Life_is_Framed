// Disegni vettoriali originali di Life is Framed (licenza MIT come il codice). Ogni disegno sta in un quadrato 100×100;
// il motore del tratto a mano li ripassa con incertezze diverse a seconda del seme. Nessuno è ricavato da file di un gioco.
//
// Linee: M L H V C Q Z come in SVG, più «E cx cy rx ry» per le ellissi. Il secondo elenco, se c'è, è ciò che si può riempire di colore.

import type { ElAdesivo, Elemento } from '../nucleo/tipi.ts';

export type CategoriaDisegno = 'simboli' | 'oggetti' | 'natura' | 'persone' | 'luoghi' | 'viaggio' | 'segni' | 'frecce';

export interface Disegno {
  chiave: string;
  nome: string;
  categoria: CategoriaDisegno;
  linee: readonly string[];
  pieni?: readonly string[];
  tag?: string;
  /** Proporzioni larghezza/altezza, se non è quadrato. */
  rapporto?: number;
  /** Nasce già pieno di colore. */
  pieno?: boolean;
  /** Quanto è sottile la linea rispetto agli altri disegni: con tanti giri vicini una linea grossa li farebbe diventare uno solo. */
  sottile?: number;
}

export const NOMI_CATEGORIE_DISEGNI: Record<CategoriaDisegno, string> = {
  simboli: 'Simboli', oggetti: 'Oggetti', natura: 'Natura e animali', persone: 'Persone', luoghi: 'Luoghi', viaggio: 'Viaggio', segni: 'Segni e decorazioni', frecce: 'Frecce',
};

const d = (chiave: string, nome: string, categoria: CategoriaDisegno, linee: readonly string[], x: Partial<Disegno> = {}): Disegno => ({ chiave, nome, categoria, linee, ...x });

const specchia = (l: string): string => l.replace(/([MLCQ])([^MLCQZ]*)/g, (_, c: string, n: string) => c + n.trim().split(/[\s,]+/).map(Number).map((v, i) => (i % 2 ? v : 100 - v)).join(' '));
const raggi = (da: number, a: number, n: number, giro = 0, cx = 50, cy = 50): string[] => Array.from({ length: n }, (_, i) => {
  const t = giro + (i / n) * Math.PI * 2;
  return `M${(cx + Math.cos(t) * da).toFixed(1)} ${(cy + Math.sin(t) * da).toFixed(1)} L${(cx + Math.cos(t) * a).toFixed(1)} ${(cy + Math.sin(t) * a).toFixed(1)}`;
});

const CUORE = 'M50 84 C22 62 9 44 14 28 C20 12 42 12 50 33 C58 12 80 12 86 28 C91 44 78 62 50 84 Z';
const STELLA = 'M50 9 L62 37 L92 40 L69 60 L76 90 L50 74 L24 90 L31 60 L8 40 L38 37 Z';
// Una farfalla vista dall'alto, con le ali piene di venature
const ALA_ALTA = 'M48 47 C46 27 27 9 8 13 C3 25 10 40 21 47 C30 52 40 52 48 50 Z', ALA_BASSA = 'M48 53 C36 50 21 55 17 68 C17 81 28 89 36 86 C43 80 47 68 48 57 Z', VENE = ['M47 47 Q30 27 13 17', 'M47 48 Q28 33 9 26', 'M47 49 Q30 40 13 37', 'M47 47 Q38 29 26 16', 'M47 55 Q34 60 20 66', 'M47 56 Q37 67 24 78', 'M47 58 Q42 72 34 84'];
const FARFALLA = [ALA_ALTA, specchia(ALA_ALTA), ALA_BASSA, specchia(ALA_BASSA), ...VENE, ...VENE.map(specchia), 'M50 34 C53 44 53 60 50 73 C47 60 47 44 50 34 Z', 'M50 36 L50 70', 'M50 35 Q45 24 36 17', 'M50 35 Q55 24 64 17'];
const ALA_SU = 'M49 46 C38 22 20 10 9 16 C2 24 6 44 20 52 C30 56 42 54 49 50';
const ALA_GIU = 'M49 53 C36 52 22 58 20 70 C20 84 32 90 40 82 C47 74 49 64 49 57';

export const DISEGNI: readonly Disegno[] = [
  // ── Simboli ──
  d('cuore', 'Cuore', 'simboli', [CUORE], { pieni: [CUORE], tag: 'amore like' }),
  d('stella', 'Stella', 'simboli', [STELLA], { pieni: [STELLA], tag: 'preferito' }),
  d('stella-linea', 'Stella di getto', 'simboli', ['M22 90 L50 8 L80 90 L8 38 L92 36 L22 90']),
  d('asterisco', 'Asterisco', 'simboli', ['M50 14 L50 86', 'M18 32 L82 68', 'M82 32 L18 68']),
  d('spirale', 'Spirale', 'simboli', ['@spirale'], { tag: 'tempo riavvolgi vortice cerchi' }),
  d('occhio', 'Occhio', 'simboli', ['M8 52 Q50 12 92 52 Q50 88 8 52', 'E50 51 16 16', 'E50 51 5 5', 'M26 28 L20 17', 'M50 20 L50 8', 'M74 28 L80 17'], { pieni: ['E50 51 5 5'], tag: 'guarda look' }),
  d('lente', 'Lente', 'simboli', ['E41 41 27 27', 'M61 61 L90 90', 'M26 39 Q29 26 41 25'], { tag: 'esamina cerca' }),
  d('fumetto', 'Fumetto', 'simboli', ['M20 22 Q50 8 80 21 Q95 40 82 58 Q64 72 47 68 L25 88 L31 65 Q8 56 11 38 Q13 28 20 22', 'E34 42 2 2', 'E49 42 2 2', 'E64 42 2 2'], { tag: 'parla speak' }),
  d('domanda', 'Punto di domanda', 'simboli', ['M30 34 Q32 12 53 13 Q74 16 70 37 Q66 50 52 55 L51 70', 'E51 86 3 3'], { pieni: ['E51 86 3 3'] }),
  d('esclamativo', 'Punto esclamativo', 'simboli', ['M51 10 L48 66', 'E48 85 3.5 3.5'], { pieni: ['E48 85 3.5 3.5'], tag: 'attenzione' }),
  d('croce', 'Croce', 'simboli', ['M18 20 L83 81', 'M82 18 L19 83'], { tag: 'no chiudi x' }),
  d('spunta', 'Spunta', 'simboli', ['M12 54 L38 82 L88 16'], { tag: 'sì fatto ok' }),
  d('riavvolgi', 'Riavvolgi', 'simboli', ['M50 26 L50 74 L14 50 Z', 'M88 26 L88 74 L52 50 Z'], { pieni: ['M50 26 L50 74 L14 50 Z', 'M88 26 L88 74 L52 50 Z'], tag: 'rewind indietro tempo' }),
  d('avanti', 'Riproduci', 'simboli', ['M26 16 L84 50 L26 84 Z'], { pieni: ['M26 16 L84 50 L26 84 Z'], tag: 'play' }),
  d('pausa', 'Pausa', 'simboli', ['M34 18 L34 82', 'M66 18 L66 82']),
  d('fulmine', 'Fulmine', 'simboli', ['M60 6 L24 54 L47 54 L37 94 L78 41 L53 41 Z'], { pieni: ['M60 6 L24 54 L47 54 L37 94 L78 41 L53 41 Z'] }),
  d('corona', 'Corona', 'simboli', ['M14 78 L9 30 L33 52 L50 18 L67 52 L91 30 L86 78 Z', 'M16 68 L84 68']),
  d('sorriso', 'Faccina felice', 'simboli', ['E50 50 40 40', 'M36 36 L36 46', 'M64 36 L64 46', 'M28 58 Q50 84 72 58']),
  d('triste', 'Faccina triste', 'simboli', ['E50 50 40 40', 'M36 36 L36 46', 'M64 36 L64 46', 'M30 72 Q50 50 70 72']),
  d('virgolette', 'Virgolette', 'simboli', ['M22 62 Q12 34 34 22', 'M22 62 Q34 64 34 52 Q32 42 20 46', 'M62 62 Q52 34 74 22', 'M62 62 Q74 64 74 52 Q72 42 60 46']),
  d('nota', 'Nota musicale', 'simboli', ['M36 74 L36 22 L78 13 L78 65', 'M36 35 L78 26', 'E27 76 10 8', 'E69 67 10 8'], { pieni: ['E27 76 10 8', 'E69 67 10 8'], tag: 'musica suona' }),
  d('infinito', 'Infinito', 'simboli', ['M50 50 C38 28 10 28 10 50 C10 72 38 72 50 50 C62 28 90 28 90 50 C90 72 62 72 50 50']),
  d('pace', 'Pace', 'simboli', ['E50 50 40 40', 'M50 10 L50 90', 'M50 50 L22 78', 'M50 50 L78 78']),

  // ── Oggetti ──
  d('fotocamera', 'Fotocamera', 'oggetti', ['M10 34 L31 33 L38 20 L63 20 L69 33 L90 34 L90 82 L10 82 Z', 'E50 57 19 19', 'E50 57 10 10', 'E79 43 3 3', 'M16 33 L17 26 L27 26 L28 33'], { tag: 'foto scatta' }),
  d('istantanea', 'Macchina istantanea', 'oggetti', ['M14 42 L23 16 L77 16 L86 42 L86 78 L14 78 Z', 'M14 42 L86 42', 'E50 54 15 15', 'E50 54 7 7', 'M62 23 L75 23 L77 33 L62 33 Z', 'E30 28 4 4', 'M24 78 L25 90 L75 90 L76 78'], { tag: 'polaroid foto' }),
  d('cassetta', 'Musicassetta', 'oggetti', ['M7 22 L93 22 L93 80 L7 80 Z', 'M17 31 L83 31 L83 58 L17 58 Z', 'E35 46 7 7', 'E65 46 7 7', 'M44 42 L56 42 L56 50 L44 50 Z', 'M26 80 L31 67 L69 67 L74 80'], { tag: 'musica nastro', rapporto: 1 }),
  d('disco', 'Vinile', 'oggetti', ['E50 50 42 42', 'E50 50 14 14', 'E50 50 3 3', 'M22 36 Q30 22 44 18', 'M78 64 Q70 78 56 82'], { tag: 'musica' }),
  d('cuffie', 'Cuffie', 'oggetti', ['M17 60 Q12 14 50 14 Q88 14 83 60', 'M15 56 Q7 74 18 88 L30 84 L28 55 Z', 'M85 56 Q93 74 82 88 L70 84 L72 55 Z'], { tag: 'musica ascolta' }),
  d('chitarra', 'Chitarra', 'oggetti', ['M53 47 L80 17 L87 24 L59 54', 'M80 17 L86 7 L96 15 L87 24', 'M55 45 Q46 35 36 43 Q32 50 23 51 Q8 55 9 74 Q13 93 33 91 Q49 88 50 77 Q51 69 58 64 Q66 55 60 50', 'E37 65 8 8', 'M19 73 L29 83'], { tag: 'musica suona' }),
  d('zaino', 'Zaino', 'oggetti', ['M25 36 Q27 14 50 14 Q73 14 75 36 L81 86 Q50 93 19 86 Z', 'M41 15 Q41 4 50 4 Q59 4 59 15', 'M27 38 Q50 50 73 38', 'M31 60 Q50 55 69 60 L71 80 Q50 84 29 80 Z', 'M25 42 Q11 50 15 80', 'M75 42 Q89 50 85 80'], { tag: 'scuola viaggio' }),
  d('quaderno', 'Quaderno', 'oggetti', ['M22 9 L84 11 L82 91 L20 89 Z', ...[20, 32, 44, 56, 68, 80].map((y) => `M14 ${y} Q20 ${y - 6} 28 ${y}`), 'M38 30 L70 31', 'M38 42 L66 43', 'M38 54 L70 55'], { tag: 'diario journal appunti' }),
  d('istantanea-foto', 'Istantanea scarabocchiata', 'oggetti', ['M21 10 L85 17 L77 93 L13 85 Z', 'M30 20 L75 25 L70 71 L24 66 Z', 'M29 34 L41 23 L27 49 L54 25 L27 63 L66 27 L38 65 L72 36 L49 67 L70 50 L60 69'], { pieni: ['M21 10 L85 17 L77 93 L13 85 Z'], tag: 'polaroid foto scatto' }),
  d('mouse-cerchio', 'Mouse nel cerchio', 'oggetti', ['@cerchio', 'M37 44 C36 27 60 23 64 39 L69 59 C71 76 47 81 42 65 Z', 'M37 45 Q50 45 63 38', 'M50 29 L52 43', 'M39 41 L47 30', 'M42 43 L49 33', 'M46 43 L50 37'], { tag: 'clic interagisci' }),
  d('diario-chiuso', 'Diario chiuso', 'oggetti', ['M27 19 L70 9 L88 73 L44 85 Z', 'M27 19 L18 28 L35 94 L44 85', 'M35 94 L79 82 L88 73', 'M38 89 L82 77', 'M39 28 L61 23 L66 41 L44 46 Z', 'M41 38 L51 26', 'M43 44 L59 24', 'M48 45 L63 28', 'M55 43 L65 33'], { pieni: ['M27 19 L70 9 L88 73 L44 85 Z', 'M27 19 L18 28 L35 94 L44 85 Z'], tag: 'libro quaderno memoria' }),
  d('accendino', 'Accendino acceso', 'oggetti', ['M38 55 L67 55 L67 95 L38 95 Z', 'M38 55 L22 48 L30 27 L45 33', 'M44 55 L44 43 L61 43 L61 55', 'E49 49 1.5 1.5', 'E56 49 1.5 1.5', 'M61 47 Q69 44 68 53', 'M52 41 C41 34 47 24 52 12 C55 21 64 29 53 41 Z', 'M52 38 C48 34 50 29 53 24 C56 30 57 34 52 38', 'M44 66 L61 84', 'M44 74 L54 85', 'M51 66 L61 76', ...raggi(30, 42, 11, -2.9, 53, 27).slice(0, 7)], { pieni: ['M38 55 L67 55 L67 95 L38 95 Z', 'M38 55 L22 48 L30 27 L45 33 Z'], tag: 'fiamma fuoco luce' }),
  d('libro', 'Libro aperto', 'oggetti', ['M50 26 Q30 12 8 20 L8 78 Q30 70 50 84 Q70 70 92 78 L92 20 Q70 12 50 26 L50 84', 'M18 34 Q31 30 42 37', 'M18 47 Q31 43 42 50', 'M58 37 Q69 30 82 34', 'M58 50 Q69 43 82 47'], { tag: 'leggi' }),
  d('matita', 'Matita', 'oggetti', ['M14 86 L22 62 L72 12 L88 28 L38 78 Z', 'M22 62 L38 78', 'M63 21 L79 37', 'M14 86 L24 81'], { tag: 'scrivi disegna' }),
  d('lettera', 'Lettera', 'oggetti', ['M8 22 L92 22 L92 80 L8 80 Z', 'M8 22 L50 56 L92 22', 'M8 80 L38 48', 'M92 80 L62 48'], { tag: 'messaggio posta' }),
  d('telefono', 'Telefono', 'oggetti', ['M31 7 L69 7 Q77 7 77 15 L77 85 Q77 93 69 93 L31 93 Q23 93 23 85 L23 15 Q23 7 31 7', 'M23 20 L77 20', 'M23 78 L77 78', 'E50 86 3 3'], { tag: 'messaggio sms' }),
  d('tazza', 'Tazza', 'oggetti', ['M18 38 L24 86 Q44 92 64 86 L70 38', 'E44 38 26 6', 'M70 46 Q90 42 88 58 Q86 72 67 72', 'M34 26 Q29 18 36 9', 'M52 24 Q47 15 54 6'], { tag: 'caffè tè bevi' }),
  d('bicchiere', 'Caffè da asporto', 'oggetti', ['M27 30 L34 92 L66 92 L73 30', 'M22 30 L78 30 L75 19 L25 19 Z', 'M30 48 L70 48 L67 70 L33 70 Z', 'E50 59 6 6'], { tag: 'caffè bevi' }),
  d('lampadina', 'Lampadina', 'oggetti', ['M38 72 Q37 60 27 49 Q15 30 31 16 Q50 3 69 16 Q85 30 73 49 Q63 60 62 72 Z', 'M38 80 L62 80', 'M42 89 L58 89', 'M42 70 L39 42 L50 51 L61 42 L58 70'], { tag: 'idea luce accendi' }),
  d('orologio', 'Orologio', 'oggetti', ['E50 50 41 41', 'M50 24 L50 50 L69 61', 'M50 9 L50 16', 'M50 84 L50 91', 'M9 50 L16 50', 'M84 50 L91 50'], { tag: 'tempo ora aspetta' }),
  d('chiave', 'Chiave', 'oggetti', ['E28 32 19 19', 'E26 30 6 6', 'M42 45 L86 90', 'M70 74 L80 64', 'M80 84 L91 74'], { tag: 'apri segreto' }),
  d('joypad', 'Joypad', 'oggetti', ['M25 32 Q50 24 75 32 Q93 38 94 66 Q92 84 79 80 L64 62 L36 62 L21 80 Q8 84 6 66 Q7 38 25 32', 'M22 48 L38 48', 'M30 40 L30 56', 'E66 42 3 3', 'E75 49 3 3', 'E57 49 3 3', 'E66 56 3 3'], { tag: 'gioco videogioco controller' }),
  d('televisore', 'Televisore', 'oggetti', ['M10 28 L90 28 L90 82 L10 82 Z', 'M18 36 L68 36 L68 74 L18 74 Z', 'M36 10 L50 28 L66 8', 'E79 44 4 4', 'E79 58 4 4', 'M26 82 L22 92', 'M74 82 L78 92'], { tag: 'gioco film' }),
  d('ciak', 'Ciak', 'oggetti', ['M10 40 L90 40 L90 88 L10 88 Z', 'M10 40 L7 24 L86 9 L89 24 Z', 'M26 20 L34 35', 'M46 16 L54 31', 'M66 12 L74 27'], { tag: 'cinema film scena' }),
  d('cinepresa', 'Cinepresa', 'oggetti', ['M8 44 L64 44 L64 86 L8 86 Z', 'E24 28 14 14', 'E50 28 14 14', 'M64 58 L92 46 L92 84 L64 72', 'M16 54 L30 54'], { tag: 'cinema film video' }),
  d('pellicola', 'Pellicola', 'oggetti', ['M6 26 L94 26 L94 76 L6 76 Z', 'M6 37 L94 37', 'M6 65 L94 65', 'M35 37 L35 65', 'M65 37 L65 65', ...[14, 28, 42, 56, 70, 84].flatMap((x) => [`M${x} 31 L${x + 5} 31`, `M${x} 71 L${x + 5} 71`])], { tag: 'cinema foto rullino' }),
  d('sedia', 'Sedia', 'oggetti', ['M26 8 L32 54 L28 92', 'M32 54 L74 54 L77 92', 'M30 74 L75 74', 'M28 26 L56 24 L60 54'], { tag: 'siediti' }),
  d('lampada', 'Lampada', 'oggetti', ['M34 12 L66 12 L82 48 L18 48 Z', 'M50 48 L50 84', 'M30 88 Q50 78 70 88 Z', 'M64 48 L64 62'], { tag: 'luce accendi' }),
  d('occhiali', 'Occhiali', 'oggetti', ['E27 52 18 16', 'E73 52 18 16', 'M45 49 Q50 44 55 49', 'M9 48 L4 40', 'M91 48 L96 40']),
  d('cappello', 'Berretto', 'oggetti', ['M18 62 Q16 20 50 20 Q84 20 82 62', 'M12 62 L88 62 L88 80 L12 80 Z', ...[24, 36, 50, 64, 76].map((x) => `M${x} 64 L${x} 78`), 'E50 14 6 6']),
  d('scarpa', 'Scarpa', 'oggetti', ['M12 28 L12 78 L92 78 Q94 62 74 58 Q58 54 48 28 Z', 'M12 68 L92 70', 'M44 40 L56 36', 'M50 50 L62 45']),
  d('skateboard', 'Skateboard', 'oggetti', ['M6 40 Q10 54 26 54 L74 54 Q90 54 94 40', 'E28 66 7 7', 'E72 66 7 7', 'M28 54 L28 59', 'M72 54 L72 59']),
  d('ciotola', 'Ciotola', 'oggetti', ['E50 46 40 9', 'M10 47 Q16 84 34 84 L66 84 Q84 84 90 47', 'M32 38 Q50 22 68 38'], { tag: 'cibo nutri' }),
  d('dado', 'Dado', 'oggetti', ['M50 8 L88 28 L88 72 L50 92 L12 72 L12 28 Z', 'M12 28 L50 48 L88 28', 'M50 48 L50 92', 'E50 28 3 3', 'E30 58 3 3', 'E70 54 3 3', 'E70 72 3 3'], { tag: 'gioco caso' }),
  d('puntina', 'Puntina', 'oggetti', ['M36 10 L64 10', 'M41 10 L39 40 Q24 48 24 58 L76 58 Q76 48 61 40 L59 10', 'M50 58 L50 94']),
  d('graffetta', 'Graffetta', 'oggetti', ['M66 28 L66 70 Q66 90 48 90 Q30 90 30 70 L30 26 Q30 10 44 10 Q58 10 58 26 L58 66 Q58 74 49 74 Q42 74 42 66 L42 32']),
  d('forbici', 'Forbici', 'oggetti', ['E26 78 13 11', 'E74 78 13 11', 'M34 69 L66 10', 'M66 69 L34 10'], { tag: 'taglia' }),
  d('regalo', 'Regalo', 'oggetti', ['M12 40 L88 40 L88 90 L12 90 Z', 'M50 40 L50 90', 'M50 40 Q24 34 28 18 Q40 8 50 40', 'M50 40 Q76 34 72 18 Q60 8 50 40'], { tag: 'compleanno festa' }),
  d('clessidra', 'Clessidra', 'oggetti', ['M24 8 L76 8', 'M24 92 L76 92', 'M30 9 Q29 34 47 50 Q29 66 30 91', 'M70 9 Q71 34 53 50 Q71 66 70 91', 'M36 28 Q50 34 64 28', 'M37 86 Q50 68 63 86', 'M50 50 L50 68'], { tag: 'tempo attesa' }),
  d('rullino', 'Rullino', 'oggetti', ['M14 32 L52 32 L52 82 L14 82 Z', 'M10 24 L56 24 L56 32 L10 32 Z', 'M10 82 L56 82 L56 90 L10 90 Z', 'M26 24 L26 14 L40 14 L40 24', 'M52 42 L94 42 L94 74 L52 74', ...[61, 72, 83].flatMap((x) => [`M${x} 47 L${x + 5} 47`, `M${x} 69 L${x + 5} 69`]), 'M22 46 L44 46', 'M22 56 L38 56'], { tag: 'foto pellicola analogico' }),
  d('soffietto', 'Fotocamera a soffietto', 'oggetti', ['M8 28 L40 20 L40 88 L8 82 Z', 'M40 28 L50 34 L50 74 L40 80', 'M50 34 L58 39 L58 70 L50 74', 'M58 42 L68 44 L68 66 L58 68', 'E78 55 11 15', 'E78 55 5 7', 'M14 36 L30 32', 'M18 24 L18 14 L32 11 L32 21'], { tag: 'foto antica' }),
  d('giradischi', 'Giradischi', 'oggetti', ['M6 32 L94 32 L94 84 L6 84 Z', 'E41 58 25 20', 'E41 58 8 6.5', 'E41 58 1.6 1.6', 'E80 43 4.5 4.5', 'M80 47 L79 62 L62 70', 'M14 84 L12 91', 'M86 84 L88 91', 'E84 75 3 3'], { tag: 'musica vinile' }),
  d('radio', 'Stereo portatile', 'oggetti', ['M5 34 L95 34 L95 86 L5 86 Z', 'M18 34 L22 15 L78 15 L82 34', 'E25 63 14 14', 'E25 63 5 5', 'E75 63 14 14', 'E75 63 5 5', 'M43 44 L57 44 L57 58 L43 58 Z', 'M43 68 L57 68', 'M43 76 L57 76'], { tag: 'musica boombox' }),
  d('spartito', 'Musica nell’aria', 'oggetti', ['M4 34 Q28 18 50 34 Q74 50 97 32', 'M4 50 Q28 34 50 50 Q74 66 97 48', 'M4 66 Q28 50 50 66 Q74 82 97 64', 'M26 48 L26 20', 'M26 20 L36 26', 'E21 50 5 4', 'M70 66 L70 36', 'M70 36 L84 34 L84 62', 'E65 68 5 4', 'E79 64 5 4'], { rapporto: 1.4, tag: 'note canzone' }),
  d('candela', 'Candela', 'oggetti', ['M35 44 L65 44 L64 90 L36 90 Z', 'M35 44 Q50 50 65 44', 'M50 46 L50 35', 'M50 35 Q37 25 50 7 Q63 25 50 35', 'M43 50 Q42 60 45 68 Q48 60 47 50', 'M22 90 L78 90'], { tag: 'luce compleanno' }),
  d('barattolo', 'Barattolo di lucciole', 'oggetti', ['M29 27 Q18 33 18 46 L20 82 Q22 92 32 92 L68 92 Q78 92 80 82 L82 46 Q82 33 71 27 Z', 'M27 27 L73 27 L73 14 L27 14 Z', ...[[38, 54], [61, 45], [56, 70], [36, 76]].flatMap(([x, y]) => [`E${x} ${y} 2.4 2.4`, `M${x! - 6} ${y! - 6} L${x! - 3} ${y! - 3}`, `M${x! + 6} ${y! - 6} L${x! + 3} ${y! - 3}`])], { tag: 'luce estate sera' }),
  d('ombrello', 'Ombrello', 'oggetti', ['M7 51 Q11 14 50 12 Q89 14 93 51 Q82 43 71 51 Q61 43 50 51 Q39 43 29 51 Q18 43 7 51', 'M50 12 L50 5', 'M50 51 L50 82 Q50 92 41 92 Q32 92 32 82', 'M50 12 Q31 26 29 51', 'M50 12 Q69 26 71 51'], { tag: 'pioggia' }),
  d('felpa', 'Felpa', 'oggetti', ['M35 15 Q50 5 65 15 L88 28 L95 71 L81 75 L77 47 L77 92 L23 92 L23 47 L19 75 L5 71 L12 28 Z', 'M35 15 Q35 36 50 38 Q65 36 65 15', 'M44 37 L42 53', 'M56 37 L58 53', 'M34 66 L66 66 L72 83 L28 83 Z'], { tag: 'vestiti cappuccio' }),
  d('spilla', 'Spilla', 'oggetti', ['E50 50 41 41', 'E50 50 33 33', 'M50 70 C35 58 30 49 32 42 C35 34 46 35 50 44 C54 35 65 34 68 42 C70 49 65 58 50 70 Z'], { tag: 'badge zaino' }),
  d('biglietto', 'Biglietto', 'oggetti', ['M6 28 L94 28 L94 43 Q85 45 85 51 Q85 57 94 59 L94 74 L6 74 L6 59 Q15 57 15 51 Q15 45 6 43 Z', 'M68 33 L68 38', 'M68 45 L68 50', 'M68 57 L68 62', 'M68 68 L68 71', 'M25 43 L56 43', 'M25 52 L49 52', 'M25 61 L56 61'], { rapporto: 1.4, tag: 'concerto cinema ingresso' }),
  d('palloncino', 'Palloncino', 'oggetti', ['M50 66 Q17 53 21 29 Q27 6 50 6 Q73 6 79 29 Q83 53 50 66', 'M50 66 L45 73 L55 73 Z', 'M50 73 Q39 80 51 86 Q58 91 48 97', 'M35 19 Q29 26 30 36'], { tag: 'festa compleanno' }),
  d('aquilone', 'Aquilone', 'oggetti', ['M57 5 L87 35 L52 70 L23 38 Z', 'M57 5 L52 70', 'M23 38 L87 35', 'M52 70 Q37 72 42 82 Q50 90 33 95', 'M37 75 L47 81 L38 86 Z'], { tag: 'vento cielo' }),
  d('torcia', 'Torcia', 'oggetti', ['M5 41 L52 41 L52 61 L5 61 Z', 'M52 41 L68 31 L68 71 L52 61', 'M20 41 L20 61', 'M30 49 L40 49', 'M77 39 L93 30', 'M79 51 L97 51', 'M77 63 L93 72'], { tag: 'luce buio' }),
  d('megafono', 'Megafono', 'oggetti', ['M11 42 L30 42 L76 18 L76 82 L30 58 L11 58 Z', 'M30 42 L30 58', 'M21 58 L27 84 L39 84 L35 61', 'M85 38 L95 32', 'M86 50 L98 50', 'M85 62 L95 68'], { tag: 'voce urla' }),
  d('pennarello', 'Pennarello', 'oggetti', ['M22 60 L62 20 L80 38 L40 78 Z', 'M62 20 L70 11 L89 30 L80 38', 'M22 60 L12 88 L40 78', 'M15 80 L20 85', 'M32 50 L50 68'], { tag: 'scrivi evidenzia' }),
  d('puzzle', 'Tessera di puzzle', 'oggetti', ['M12 34 L35 34 Q28 17 44 15 Q60 17 53 34 L75 34 L75 55 Q91 48 93 63 Q91 78 75 71 L75 92 L12 92 Z'], { tag: 'gioco incastro' }),
  d('pizza', 'Fetta di pizza', 'oggetti', ['M11 22 Q50 5 89 22 L50 95 Z', 'M17 33 Q50 19 83 33', 'E41 45 6 6', 'E61 47 6 6', 'E51 68 5 5'], { tag: 'cibo' }),
  d('ghiacciolo', 'Ghiacciolo', 'oggetti', ['M28 63 L28 28 Q28 7 50 7 Q72 7 72 28 L72 63 Z', 'M42 63 L42 87 Q42 94 50 94 Q58 94 58 87 L58 63', 'M41 25 L41 48', 'M59 25 L59 48'], { tag: 'estate cibo' }),
  d('ciambella', 'Ciambella', 'oggetti', ['E50 50 41 37', 'E50 47 13 10', 'M10 46 Q18 58 29 52 Q39 63 50 57 Q61 67 71 55 Q83 60 90 46', 'M29 29 L35 33', 'M51 20 L55 26', 'M70 31 L75 27', 'M23 42 L27 37', 'M68 43 L74 45'], { tag: 'cibo dolce' }),
  d('lanterna', 'Lanterna', 'oggetti', ['M35 28 L65 28 L72 42 L72 78 L65 88 L35 88 L28 78 L28 42 Z', 'M40 28 L42 18 L58 18 L60 28', 'M42 18 Q50 0 58 18', 'M28 42 L72 42', 'M28 78 L72 78', 'M50 71 Q39 62 50 49 Q61 62 50 71'], { tag: 'luce campeggio' }),
  d('calendario', 'Calendario', 'oggetti', ['M11 20 L89 20 L89 90 L11 90 Z', 'M11 39 L89 39', 'M30 11 L30 27', 'M70 11 L70 27', 'M22 53 L32 53', 'M45 53 L55 53', 'M68 53 L78 53', 'M22 73 L32 73', 'M44 66 L57 80', 'M57 66 L44 80', 'M68 73 L78 73'], { tag: 'data giorno ricorda' }),

  // ── Natura e animali ──
  d('rondine', 'Rondine', 'natura', ['M91 29 C84 24 76 25 70 31 C58 16 36 7 8 7 C28 16 42 28 48 43 C34 53 20 58 5 60 C18 63 29 63 39 60 C33 71 26 79 17 87 C34 81 47 70 55 57 C62 62 68 74 68 94 C76 78 79 60 77 45 C82 41 86 36 91 29 Z', 'M80 30 L81 31'], { pieni: ['M91 29 C84 24 76 25 70 31 C58 16 36 7 8 7 C28 16 42 28 48 43 C34 53 20 58 5 60 C18 63 29 63 39 60 C33 71 26 79 17 87 C34 81 47 70 55 57 C62 62 68 74 68 94 C76 78 79 60 77 45 C82 41 86 36 91 29 Z'], tag: 'uccello libertà marchio' }),
  d('farfalla-tratti', 'Farfalla a tratti', 'natura', FARFALLA, { sottile: 0.62, pieni: [ALA_ALTA, specchia(ALA_ALTA), ALA_BASSA, specchia(ALA_BASSA)], tag: 'insetto conseguenze effetto ali' }),
  d('farfalla', 'Farfalla', 'natura', ['M50 38 L50 74', 'M50 38 Q46 24 37 20', 'M50 38 Q54 24 63 20', ALA_SU, specchia(ALA_SU), ALA_GIU, specchia(ALA_GIU), 'M16 26 Q28 34 44 46', specchia('M16 26 Q28 34 44 46'), 'M28 76 Q34 68 45 58', specchia('M28 76 Q34 68 45 58')], { pieni: [`${ALA_SU} Z`, `${specchia(ALA_SU)} Z`, `${ALA_GIU} Z`, `${specchia(ALA_GIU)} Z`], tag: 'insetto' }),
  d('uccello', 'Passero', 'natura', ['M14 40 Q22 22 40 26 Q50 30 54 42 Q72 46 92 38 Q86 56 72 66 Q56 80 38 74 Q22 68 22 46 L10 42 Z', 'E30 38 2 2', 'M40 52 Q52 66 70 58', 'M42 75 L40 90', 'M52 75 L52 90'], { tag: 'uccellino' }),
  d('gabbiani', 'Gabbiani', 'natura', ['M6 40 Q18 26 28 40 Q38 26 50 38', 'M44 68 Q56 54 66 68 Q76 54 90 66', 'M62 26 Q70 16 77 26 Q84 16 93 24'], { tag: 'mare uccelli' }),
  d('gatto', 'Gatto', 'natura', ['M22 46 L20 12 L40 28 Q50 25 60 28 L80 12 L78 46 Q82 82 50 86 Q18 82 22 46', 'M36 50 L36 57', 'M64 50 L64 57', 'M46 64 L54 64 L50 69 Z', 'M50 69 Q44 77 37 73', 'M50 69 Q56 77 63 73', 'M30 64 L8 60', 'M30 69 L9 74', 'M70 64 L92 60', 'M70 69 L91 74'], { tag: 'animale micio' }),
  d('cane', 'Cane', 'natura', ['M28 30 Q50 18 72 30 Q80 50 72 70 Q50 92 28 70 Q20 50 28 30', 'M28 30 Q10 26 9 48 Q12 64 24 56', 'M72 30 Q90 26 91 48 Q88 64 76 56', 'M38 44 L38 51', 'M62 44 L62 51', 'M43 60 Q50 55 57 60 Q55 68 50 69 Q45 68 43 60', 'M50 69 L50 76', 'M40 76 Q50 84 60 76'], { tag: 'animale' }),
  d('zampa', 'Zampa', 'natura', ['M50 48 Q72 54 74 72 Q70 86 50 80 Q30 86 26 72 Q28 54 50 48', 'E22 44 8 11', 'E40 25 8 12', 'E61 25 8 12', 'E79 44 8 11'], { pieni: ['M50 48 Q72 54 74 72 Q70 86 50 80 Q30 86 26 72 Q28 54 50 48', 'E22 44 8 11', 'E40 25 8 12', 'E61 25 8 12', 'E79 44 8 11'], tag: 'animale accarezza' }),
  d('pesce', 'Pesce', 'natura', ['M8 50 Q34 18 66 48 L92 26 L88 50 L92 74 L66 54 Q34 84 8 50', 'E27 44 3 3', 'M42 34 Q52 50 42 66']),
  d('fiore', 'Margherita', 'natura', [...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2, c = (r: number, s: number): string => `${(50 + Math.cos(a + s) * r).toFixed(1)} ${(34 + Math.sin(a + s) * r).toFixed(1)}`; return `M${c(9, -0.25)} C${c(27, -0.42)} ${c(30, 0.3)} ${c(9, 0.3)}`; }), 'E50 34 7 7', 'M51 58 Q47 76 53 96', 'M50 82 Q62 66 74 72 Q66 86 50 84'], { pieni: ['E50 34 7 7'], tag: 'primavera annusa' }),
  d('foglia', 'Foglia', 'natura', ['M12 88 Q8 30 86 12 Q90 72 34 78 Q24 80 12 88', 'M12 88 Q40 56 72 28', 'M32 66 L30 48', 'M46 53 L46 36', 'M40 58 L58 62', 'M54 45 L70 48'], { tag: 'autunno' }),
  d('piuma', 'Piuma', 'natura', ['M12 92 Q36 58 84 10 Q92 40 66 62 Q48 76 26 76', 'M84 10 Q50 14 34 38 Q24 56 26 76', 'M44 34 L42 52', 'M58 24 L56 40', 'M58 40 L74 42', 'M42 56 L60 60']),
  d('pino', 'Pino', 'natura', ['M50 5 L34 29 L43 28 L26 49 L38 48 L15 74 L46 72 L46 94 L54 94 L54 72 L85 74 L62 48 L74 49 L57 28 L66 29 Z'], { pieni: ['M50 5 L34 29 L43 28 L26 49 L38 48 L15 74 L46 72 L46 94 L54 94 L54 72 L85 74 L62 48 L74 49 L57 28 L66 29 Z'], tag: 'albero bosco' }),
  d('albero', 'Albero', 'natura', ['M45 92 Q48 74 44 60', 'M56 92 Q54 74 57 60', 'M30 62 Q10 60 14 42 Q14 26 32 26 Q38 8 56 10 Q74 12 74 28 Q92 32 86 48 Q84 64 66 62 Q48 70 30 62', 'M50 60 L50 40', 'M50 50 L60 40'], { tag: 'bosco parco' }),
  d('montagna', 'Montagne', 'natura', ['M4 86 L36 22 L54 56 L66 36 L96 86 Z', 'M26 42 L33 49 L39 41 L46 47'], { tag: 'panorama' }),
  d('sole', 'Sole', 'natura', ['E50 50 19 19', ...raggi(28, 42, 10, 0.2)], { pieni: ['E50 50 19 19'], tag: 'estate luce' }),
  d('luna', 'Luna', 'natura', ['M62 10 Q26 18 30 54 Q36 86 72 86 Q46 100 24 76 Q6 50 24 24 Q40 8 62 10'], { pieni: ['M62 10 Q26 18 30 54 Q36 86 72 86 Q46 100 24 76 Q6 50 24 24 Q40 8 62 10'], tag: 'notte' }),
  d('nuvola', 'Nuvola', 'natura', ['M24 74 Q6 72 10 56 Q13 43 28 45 Q31 24 51 25 Q68 26 71 43 Q91 41 91 58 Q91 74 74 74 Z'], { tag: 'cielo ricorda' }),
  d('pioggia', 'Nuvola con la pioggia', 'natura', ['M24 58 Q6 56 10 41 Q13 29 28 31 Q31 11 51 12 Q68 13 71 29 Q91 27 91 43 Q91 58 74 58 Z', 'M28 68 L22 84', 'M44 68 L38 90', 'M60 68 L54 84', 'M76 68 L70 90'], { tag: 'cielo tempo' }),
  d('onda', 'Onde', 'natura', ['M4 40 Q16 20 30 38 Q44 56 56 36 Q68 18 82 36 Q90 46 97 40', 'M4 66 Q16 46 30 64 Q44 82 56 62 Q68 44 82 62 Q90 72 97 66'], { tag: 'mare acqua' }),
  d('tornado', 'Tromba d’aria', 'natura', ['M14 14 Q50 26 88 12', 'M20 26 Q52 38 82 24', 'M28 38 Q54 48 76 36', 'M36 50 Q56 58 70 48', 'M42 62 Q56 68 64 60', 'M46 74 Q54 78 58 72', 'M50 84 Q52 90 48 94'], { tag: 'tempesta' }),
  d('fiocco', 'Fiocco di neve', 'natura', ['M50 8 L50 92', 'M14 29 L86 71', 'M86 29 L14 71', 'M40 16 L50 26 L60 16', 'M40 84 L50 74 L60 84', 'M18 42 L30 38 L26 26', 'M82 58 L70 62 L74 74', 'M82 42 L70 38 L74 26', 'M18 58 L30 62 L26 74'], { tag: 'inverno neve natale' }),
  d('volpe', 'Volpe', 'natura', ['M11 11 L34 31 L66 31 L89 11 L85 52 L50 89 L15 52 Z', 'M15 52 L39 57 L50 78 L61 57 L85 52', 'E36 47 2.4 3', 'E64 47 2.4 3', 'M45 79 L55 79 L50 85 Z', 'M20 21 L29 35', 'M80 21 L71 35'], { tag: 'animale bosco' }),
  d('cervo', 'Cervo', 'natura', ['M34 42 Q50 34 66 42 Q68 64 58 82 Q50 90 42 82 Q32 64 34 42', 'M34 44 Q18 36 9 44 Q16 56 33 52', 'M66 44 Q82 36 91 44 Q84 56 67 52', 'M41 38 Q36 22 22 9', 'M35 23 L23 27', 'M30 16 L34 6', 'M59 38 Q64 22 78 9', 'M65 23 L77 27', 'M70 16 L66 6', 'E42 56 2.2 3', 'E58 56 2.2 3', 'M44 76 Q50 72 56 76 Q50 84 44 76'], { tag: 'animale bosco' }),
  d('coniglio', 'Coniglio', 'natura', ['M38 47 Q25 10 36 7 Q47 7 48 43', 'M62 47 Q75 10 64 7 Q53 7 52 43', 'M50 43 Q77 43 77 67 Q74 91 50 91 Q26 91 23 67 Q23 43 50 43', 'E40 63 2.4 3', 'E60 63 2.4 3', 'M46 73 L54 73 L50 77 Z', 'M50 77 Q46 84 41 80', 'M50 77 Q54 84 59 80'], { tag: 'animale' }),
  d('gufo', 'Gufo', 'natura', ['M22 17 Q50 32 78 17 L81 54 Q81 89 50 93 Q19 89 19 54 Z', 'E37 44 12 12', 'E63 44 12 12', 'E37 44 4 4', 'E63 44 4 4', 'M45 53 L55 53 L50 63 Z', 'M36 72 Q40 78 44 72 Q50 78 56 72 Q60 78 64 72', 'M42 82 Q46 88 50 82 Q54 88 58 82'], { tag: 'animale notte' }),
  d('balena', 'Balena', 'natura', ['M5 58 Q9 30 40 30 Q66 30 76 50 Q80 57 86 52 Q76 40 80 29 Q89 32 90 41 Q93 33 98 34 Q99 50 86 56 Q74 82 42 82 Q12 82 5 58', 'M9 64 Q30 68 50 60', 'M16 71 Q30 74 44 70', 'E24 53 2.2 2.2', 'M36 22 Q34 13 25 10', 'M40 22 Q41 13 50 9'], { tag: 'animale mare' }),
  d('medusa', 'Medusa', 'natura', ['M13 48 Q13 9 50 9 Q87 9 87 48 Q78 57 69 48 Q60 57 50 48 Q40 57 31 48 Q22 57 13 48', 'M27 56 Q19 68 29 78 Q35 86 27 95', 'M43 56 Q37 68 45 78 Q49 86 43 95', 'M58 56 Q64 68 56 78 Q52 86 58 95', 'M73 56 Q81 68 71 78 Q65 86 73 95', 'M29 31 Q35 20 48 18'], { tag: 'animale mare' }),
  d('conchiglia', 'Conchiglia', 'natura', ['M50 82 Q10 66 11 38 Q19 11 50 9 Q81 11 89 38 Q90 66 50 82', 'M50 82 L50 10', 'M48 81 L30 17', 'M52 81 L70 17', 'M46 80 L14 35', 'M54 80 L86 35', 'M39 78 L34 92 L66 92 L61 78'], { tag: 'mare spiaggia' }),
  d('fungo', 'Fungo', 'natura', ['M7 53 Q11 12 50 10 Q89 12 93 53 Q50 63 7 53', 'M36 58 Q40 76 33 91 Q50 96 67 91 Q60 76 64 58', 'E33 33 7 6', 'E60 26 7 6', 'E74 43 5 4', 'E47 46 4 3'], { tag: 'bosco autunno' }),
  d('ape', 'Ape', 'natura', ['E53 58 27 17', 'M41 43 Q45 58 41 73', 'M55 41 Q59 58 55 75', 'M69 45 Q72 58 69 70', 'E23 53 11 11', 'M18 43 Q12 34 6 35', 'M24 42 Q22 31 27 26', 'M46 42 Q34 14 52 10 Q64 20 54 41', 'M60 42 Q62 18 79 18 Q85 32 66 44', 'E19 51 1.8 1.8'], { tag: 'insetto primavera' }),
  d('coccinella', 'Coccinella', 'natura', ['M50 23 Q87 25 87 59 Q84 91 50 93 Q16 91 13 59 Q13 25 50 23', 'M50 23 L50 93', 'M31 28 Q35 9 50 9 Q65 9 69 28', 'E32 48 5.5 5.5', 'E68 48 5.5 5.5', 'E31 71 5.5 5.5', 'E69 71 5.5 5.5', 'M41 11 L33 3', 'M59 11 L67 3'], { tag: 'insetto fortuna' }),
  d('chiocciola', 'Chiocciola', 'natura', ['M6 84 L74 84 Q92 82 90 58 L87 42', 'M87 42 L81 28', 'M87 42 L95 30', 'E80 26 2 2', 'E96 28 2 2', 'M70 84 Q86 50 58 32 Q26 22 18 52 Q18 78 44 80 Q66 76 62 56 Q54 42 40 50 Q34 62 46 66'], { tag: 'animale lentezza' }),
  d('tartaruga', 'Tartaruga', 'natura', ['M15 65 Q17 27 50 27 Q83 27 84 65 Z', 'M84 60 Q90 44 97 54 Q99 67 84 69', 'M24 65 L20 82 L33 82 L35 65', 'M65 65 L67 82 L80 82 L76 65', 'M38 30 L32 48 L44 63', 'M62 30 L68 48 L56 63', 'M32 48 L68 48', 'E93 56 1.6 1.6', 'M15 63 L5 69'], { tag: 'animale lentezza' }),
  d('stella-cadente', 'Stella cadente', 'natura', ['M68 7 L74 22 L91 24 L78 35 L83 51 L68 42 L54 51 L58 35 L46 24 L62 22 Z', 'M50 47 L10 88', 'M42 34 L10 66', 'M62 54 L36 90'], { pieni: ['M68 7 L74 22 L91 24 L78 35 L83 51 L68 42 L54 51 L58 35 L46 24 L62 22 Z'], tag: 'desiderio notte cielo' }),
  d('arcobaleno', 'Arcobaleno', 'natura', ['M12 74 Q14 21 50 20 Q86 21 88 74', 'M24 74 Q26 34 50 33 Q74 34 76 74', 'M36 74 Q37 47 50 46 Q63 47 64 74', 'M3 88 Q3 76 14 78 Q22 69 31 78 Q43 76 42 88 Z', 'M58 88 Q58 76 69 78 Q77 69 86 78 Q98 76 97 88 Z'], { tag: 'cielo pioggia' }),
  d('pianeta', 'Pianeta', 'natura', ['E50 50 27 27', 'M26 60 Q0 80 11 86 Q34 90 73 59 Q100 33 89 24 Q81 19 69 31', 'M35 38 Q46 31 60 34', 'M37 66 Q50 72 62 66'], { tag: 'spazio universo' }),
  d('costellazione', 'Costellazione', 'natura', ['E11 30 3 3', 'E34 18 3 3', 'E52 40 3 3', 'E77 33 3 3', 'E90 58 3 3', 'E66 78 3 3', 'E41 66 3 3', 'M15 28 L30 20', 'M36 21 L50 37', 'M56 39 L73 34', 'M79 36 L88 54', 'M87 60 L69 76', 'M63 76 L45 68', 'M42 62 L51 44'], { pieni: ['E11 30 3 3', 'E34 18 3 3', 'E52 40 3 3', 'E77 33 3 3', 'E90 58 3 3', 'E66 78 3 3', 'E41 66 3 3'], tag: 'stelle notte cielo' }),
  d('goccia', 'Goccia', 'natura', ['M50 7 Q17 48 21 67 Q27 92 50 92 Q73 92 79 67 Q83 48 50 7', 'M33 65 Q35 77 46 81'], { tag: 'acqua lacrima pioggia' }),
  d('quadrifoglio', 'Quadrifoglio', 'natura', ['M50 47 C32 44 23 31 32 21 C41 14 50 25 50 47', 'M50 47 C50 25 59 14 68 21 C77 31 68 44 50 47', 'M50 47 C68 50 77 63 68 73 C59 80 50 69 50 47', 'M50 47 C50 69 41 80 32 73 C23 63 32 50 50 47', 'M52 52 Q58 76 74 94'], { tag: 'fortuna' }),
  d('ramo', 'Ramo', 'natura', ['M8 92 Q44 62 90 10', 'M30 75 Q13 72 10 55 Q27 54 34 71', 'M48 57 Q32 52 31 35 Q48 36 53 52', 'M66 37 Q51 29 53 12 Q68 17 72 30', 'M40 67 Q45 84 62 86 Q61 70 45 62', 'M59 46 Q66 61 83 60 Q80 45 65 40'], { tag: 'foglie natura' }),
  d('cactus', 'Cactus', 'natura', ['M40 68 L40 26 Q40 12 50 12 Q60 12 60 26 L60 68', 'M40 52 L30 52 Q19 52 19 41 L19 35 Q19 29 24 29 Q30 29 30 35 L30 41 L40 41', 'M60 58 L70 58 Q81 58 81 47 L81 40 Q81 34 76 34 Q70 34 70 40 L70 47 L60 47', 'M25 68 L75 68 L69 92 L31 92 Z', 'M50 24 L50 32', 'M50 42 L50 50'], { tag: 'pianta deserto' }),
  d('cristallo', 'Cristalli', 'natura', ['M30 38 L43 9 L56 38 L56 90 L30 90 Z', 'M56 54 L68 28 L82 54 L78 90 L56 90', 'M30 58 L18 44 L9 62 L15 90 L30 90', 'M30 38 L56 38', 'M43 38 L43 90', 'M68 54 L68 90'], { tag: 'gemma magia' }),

  // ── Persone ──
  d('mano', 'Mano', 'persone', ['M36 94 L28 68 Q10 50 16 44 Q23 40 36 54 L32 22 Q33 13 39 14 Q45 15 46 24 L49 46 L50 14 Q52 6 58 8 Q63 10 62 18 L62 46 L68 20 Q71 13 76 16 Q80 19 78 28 L73 52 L82 38 Q87 33 90 38 Q92 42 88 50 L76 76 L72 94'], { tag: 'prendi usa saluta' }),
  d('indica', 'Dito che indica', 'persone', ['M6 40 L56 38 Q64 40 64 46 Q64 52 56 52 L38 53', 'M44 53 Q56 56 54 63 Q52 68 44 67', 'M44 67 Q54 70 51 77 Q48 82 40 80', 'M6 40 Q4 40 4 46 Q5 52 12 52', 'M38 53 Q30 54 30 60 L32 80 Q36 90 52 88 L74 84 L94 86', 'M56 38 L72 30 L94 34'], { tag: 'mano' }),
  d('persona', 'Persona', 'persone', ['E50 25 16 17', 'M16 90 Q18 50 50 50 Q82 50 84 90']),
  d('amici', 'Amici', 'persone', ['E33 32 13 14', 'E67 32 13 14', 'M6 88 Q8 54 33 53 Q46 54 50 64', 'M94 88 Q92 54 67 53 Q54 54 50 64 L50 88'], { tag: 'gruppo insieme' }),
  d('orme', 'Orme', 'persone', ['M26 12 Q38 8 40 26 Q40 40 32 44 Q22 42 20 28 Q20 16 26 12', 'E30 54 7 6', 'M66 36 Q78 34 80 52 Q80 66 72 70 Q62 68 60 54 Q60 40 66 36', 'E71 81 7 6'], { tag: 'segui passi' }),
  d('labbra', 'Bacio', 'persone', ['M8 48 Q26 26 40 30 Q48 32 50 38 Q52 32 60 30 Q74 26 92 48 Q70 78 50 76 Q30 78 8 48', 'M8 48 Q30 46 50 50 Q70 46 92 48'], { tag: 'amore' }),
  d('occhi-chiusi', 'Occhi chiusi', 'persone', ['M6 38 Q24 60 43 38', 'M57 38 Q76 60 94 38', 'M12 48 L5 58', 'M24 52 L22 64', 'M36 48 L41 58', 'M64 48 L59 58', 'M76 52 L78 64', 'M88 48 L95 58'], { rapporto: 1.9, tag: 'dorme sogna' }),

  // ── Luoghi e viaggio ──
  d('porta', 'Porta', 'luoghi', ['M26 92 L26 10 L74 10 L74 92', 'M12 92 L88 92', 'M35 20 L65 20 L65 46 L35 46 Z', 'M35 56 L65 56 L65 82 L35 82 Z', 'E68 52 2 2'], { tag: 'apri entra chiudi' }),
  d('finestra', 'Finestra', 'luoghi', ['M14 10 L86 10 L86 84 L14 84 Z', 'M50 10 L50 84', 'M14 46 L86 46', 'M8 84 L92 84 L92 92 L8 92 Z', 'M22 32 L36 18', 'M58 74 L74 56']),
  d('casa', 'Casa', 'luoghi', ['M10 50 L50 14 L90 50', 'M20 42 L20 90 L80 90 L80 42', 'M42 90 L42 62 L58 62 L58 90', 'M66 26 L66 14 L76 14 L76 36', 'M28 54 L36 54 L36 64 L28 64 Z']),
  d('faro', 'Faro', 'luoghi', ['M40 36 L33 90 L67 90 L60 36', 'M35 36 L65 36 L65 30 L35 30 Z', 'M41 30 L41 17 L59 17 L59 30', 'M38 17 L50 6 L62 17 Z', 'M37 54 L63 54', 'M35 72 L65 72', 'M14 90 Q50 84 88 90', 'M34 20 L14 13', 'M34 25 L12 27', 'M66 20 L86 13', 'M66 25 L88 27'], { tag: 'mare luce' }),
  d('tenda', 'Tenda', 'luoghi', ['M6 86 L50 14 L94 86 Z', 'M50 14 L38 86', 'M50 14 L62 86', 'M44 6 L50 14 L56 6'], { tag: 'campeggio' }),
  d('falo', 'Falò', 'luoghi', ['M50 72 Q26 66 30 46 Q34 34 44 28 Q42 38 50 42 Q48 24 60 10 Q60 30 70 40 Q78 62 50 72', 'M20 92 L80 72', 'M20 72 L80 92'], { tag: 'fuoco campeggio' }),
  d('palazzi', 'Palazzi', 'luoghi', ['M8 92 L8 40 L34 40 L34 92', 'M34 92 L34 12 L66 12 L66 92', 'M66 92 L66 52 L92 52 L92 92', 'M4 92 L96 92', 'M42 24 L48 24', 'M54 24 L60 24', 'M42 38 L48 38', 'M54 38 L60 38', 'M42 52 L48 52', 'M54 52 L60 52', 'M16 54 L24 54', 'M16 68 L24 68', 'M74 64 L84 64', 'M74 78 L84 78'], { tag: 'città' }),
  d('altalena', 'Altalena', 'luoghi', ['M9 94 L25 8 L75 8 L91 94', 'M41 8 L37 62', 'M59 8 L63 62', 'M31 62 L69 62 L69 69 L31 69 Z'], { tag: 'parco infanzia' }),
  d('panchina', 'Panchina', 'luoghi', ['M8 26 L92 26 L92 34 L8 34 Z', 'M8 42 L92 42 L92 50 L8 50 Z', 'M5 62 L95 62 L95 69 L5 69 Z', 'M17 69 L14 92', 'M83 69 L86 92', 'M18 50 L16 62', 'M82 50 L84 62'], { rapporto: 1.3, tag: 'parco siediti aspetta' }),
  d('strada', 'Strada', 'viaggio', ['M42 14 L8 90', 'M58 14 L92 90', 'M50 20 L50 30', 'M50 40 L50 54', 'M50 66 L50 84', 'M4 14 L96 14'], { tag: 'viaggio orizzonte' }),
  d('binari', 'Binari', 'viaggio', ['M42 8 L16 94', 'M58 8 L84 94', 'M38 18 L62 18', 'M34 32 L66 32', 'M29 48 L71 48', 'M23 66 L77 66', 'M15 86 L85 86'], { tag: 'treno ferrovia' }),
  d('mappa', 'Mappa', 'viaggio', ['M8 22 L36 12 L64 24 L92 13 L92 78 L64 89 L36 77 L8 88 Z', 'M36 12 L36 77', 'M64 24 L64 89', 'M17 66 Q24 46 32 54', 'M42 58 Q50 66 58 50', 'M70 38 L82 50', 'M82 38 L70 50'], { tag: 'esplora luogo' }),
  d('bussola', 'Bussola', 'viaggio', ['E50 50 42 42', 'M66 22 L56 56 L34 78 L44 44 Z', 'E50 50 4 4', 'M50 8 L50 15', 'M50 85 L50 92', 'M8 50 L15 50', 'M85 50 L92 50'], { tag: 'esplora direzione' }),
  d('segnaposto', 'Segnaposto', 'viaggio', ['M50 94 Q16 54 20 34 Q24 8 50 8 Q76 8 80 34 Q84 54 50 94', 'E50 35 12 12'], { tag: 'luogo mappa' }),
  d('valigia', 'Valigia', 'viaggio', ['M10 34 L90 34 L90 86 L10 86 Z', 'M36 34 L36 18 L64 18 L64 34', 'M26 34 L26 86', 'M74 34 L74 86', 'M42 58 L58 58'], { tag: 'viaggio' }),
  d('bicicletta', 'Bicicletta', 'viaggio', ['E22 66 18 18', 'E78 66 18 18', 'M22 66 L40 36 L68 36 L78 66', 'M40 36 L52 66 L22 66', 'M52 66 L68 36 L64 22 L76 22', 'M32 30 L46 30']),
  d('furgone', 'Furgone', 'viaggio', ['M6 74 L6 30 Q6 22 14 22 L66 22 L88 48 L94 52 L94 74 Z', 'E26 76 10 10', 'E74 76 10 10', 'M6 48 L88 48', 'M34 22 L34 48', 'M62 22 L62 48'], { tag: 'auto viaggio' }),
  d('aereo', 'Aeroplanino di carta', 'viaggio', ['M6 48 L94 10 L66 86 L44 60 Z', 'M94 10 L44 60 L42 88 L54 72'], { tag: 'viaggio volo messaggio' }),
  d('ancora', 'Ancora', 'viaggio', ['E50 15 8 8', 'M50 23 L50 90', 'M30 36 L70 36', 'M11 58 Q15 89 50 91 Q85 89 89 58', 'M11 58 L5 69', 'M11 58 L22 66', 'M89 58 L95 69', 'M89 58 L78 66'], { tag: 'mare porto' }),
  d('mongolfiera', 'Mongolfiera', 'viaggio', ['M50 67 Q13 49 17 28 Q23 5 50 5 Q77 5 83 28 Q87 49 50 67', 'M50 5 Q30 30 44 64', 'M50 5 Q70 30 56 64', 'M39 62 L42 79', 'M61 62 L58 79', 'M40 79 L60 79 L58 95 L42 95 Z'], { tag: 'cielo volo' }),
  d('barca', 'Barca a vela', 'viaggio', ['M10 70 L90 70 L77 87 L23 87 Z', 'M48 70 L48 7', 'M48 10 L80 60 L48 60', 'M42 20 L17 60 L42 60 Z', 'M3 94 Q14 88 25 94 Q37 99 49 94 Q61 88 73 94 Q85 99 97 94'], { tag: 'mare' }),
  d('cartello', 'Cartello', 'viaggio', ['M44 6 L56 6 L56 95 L44 95 Z', 'M56 16 L84 16 L95 27 L84 38 L56 38', 'M44 46 L16 46 L5 57 L16 68 L44 68', 'M64 27 L80 27', 'M20 57 L36 57'], { tag: 'direzione strada scelta' }),
  d('ruota', 'Ruota panoramica', 'viaggio', ['E50 43 34 34', 'E50 43 4 4', ...raggi(5, 34, 8, 0.39, 50, 43), ...Array.from({ length: 8 }, (_, i) => { const a = 0.39 + (i / 8) * Math.PI * 2; return `E${(50 + Math.cos(a) * 34).toFixed(1)} ${(43 + Math.sin(a) * 34).toFixed(1)} 4.6 4.6`; }), 'M48 47 L26 95', 'M52 47 L74 95', 'M16 95 L84 95'], { tag: 'luna park festa' }),

  // ── Segni e decorazioni ──
  d('raggi', 'Raggi', 'segni', raggi(26, 46, 12, 0.13), { tag: 'attenzione esplosione' }),
  d('raggi-lato', 'Tre segni', 'segni', ['M18 26 L50 40', 'M10 52 L46 52', 'M18 78 L50 64'], { tag: 'attenzione' }),
  d('sottolinea', 'Sottolineatura', 'segni', ['M4 46 Q42 34 96 42', 'M18 62 Q52 52 82 56'], { rapporto: 3.2 }),
  d('sottolinea-mossa', 'Sottolineatura veloce', 'segni', ['M4 40 Q44 26 95 36 Q50 40 22 58 Q50 50 78 54 Q58 58 46 68'], { rapporto: 2.6 }),
  d('ghirigoro', 'Ghirigoro', 'segni', ['M4 56 Q20 20 34 50 Q42 74 28 70 Q20 52 46 44 Q66 40 62 60 Q54 70 52 54 Q58 34 96 48'], { rapporto: 2.2 }),
  d('groviglio', 'Groviglio', 'segni', ['@groviglio'], { tag: 'confusione scarabocchio' }),
  d('scarabocchio', 'Scarabocchio', 'segni', ['M6 58 L30 30 L22 66 L48 30 L40 68 L66 32 L58 70 L82 34 L76 66 L95 44'], { rapporto: 1.8, tag: 'cancella' }),
  d('cerchi', 'Cerchi', 'segni', ['@cerchi'], { sottile: 0.5, tag: 'cerchi veloci evidenzia guarda intorno' }),
  d('cerchio', 'Cerchio', 'segni', ['@cerchio'], { tag: 'evidenzia guarda intorno' }),
  d('ovale', 'Ovale a mano', 'segni', ['@cerchio'], { rapporto: 0.6, tag: 'cerchio evidenzia guarda intorno' }),
  d('freccione-sinistra', 'Freccione a sinistra', 'frecce', ['M94 33 L45 35 L46 13 L5 50 L47 88 L45 66 L94 68 Z', 'M88 63 L80 39 L74 63 L66 40 L60 63 L52 40 L45 60 L38 30 L31 66 L24 41 L17 56'], { rapporto: 1.5, pieni: ['M94 33 L45 35 L46 13 L5 50 L47 88 L45 66 L94 68 Z'], tag: 'precedente indietro sfoglia' }),
  d('freccione-destra', 'Freccione a destra', 'frecce', ['M6 33 L55 35 L54 13 L95 50 L53 88 L55 66 L6 68 Z', 'M12 63 L20 39 L26 63 L34 40 L40 63 L48 40 L55 60 L62 30 L69 66 L76 41 L83 56'], { rapporto: 1.5, pieni: ['M6 33 L55 35 L54 13 L95 50 L53 88 L55 66 L6 68 Z'], tag: 'successiva avanti sfoglia' }),
  d('increspature', 'Cerchi nell’acqua', 'segni', ['M4 50 C10 20 90 18 96 48 C92 82 14 84 4 50', 'M18 50 C26 31 76 30 83 49 C78 70 28 71 18 50', 'M34 50 C38 42 62 41 67 50 C62 59 40 60 34 50'], { rapporto: 2.3, tag: 'acqua onde riflesso lago' }),
  d('buco', 'Passaggio per altrove', 'segni', ['E66 62 24 25', 'M8 22 Q18 42 35 52', 'M24 53 L36 52.5 L32 40'], { pieni: ['E66 62 24 25'], pieno: true, tag: 'buco portale universo freccia' }),
  d('occhio-triangolo', 'Triangolo con l’occhio', 'segni', ['M50 27 L83 88 L17 88 Z', 'M30 70 Q50 48 70 70 Q50 86 30 70 Z', 'E50 69 7.5 7.5', 'E50 69 2.6 2.6', 'M43 45 L58 46', ...raggi(31, 43, 9, -2.88, 50, 44).slice(0, 5), 'M40 81 L45 77', 'M52 82 L55 77', 'M62 81 L64 76'], { tag: 'mistero complotto raggi' }),
  d('a-cerchiata', 'A cerchiata', 'segni', ['@cerchio', 'M24 88 L53 8', 'M51 7 L73 90', 'M10 60 L91 52'], { tag: 'ribelle punk anarchia' }),
  d('quadrato', 'Riquadro', 'segni', ['M12 14 L88 12 L90 87 L11 89 Z']),
  d('angoli', 'Angoli', 'segni', ['M8 30 L8 8 L30 8', 'M70 8 L92 8 L92 30', 'M92 70 L92 92 L70 92', 'M30 92 L8 92 L8 70'], { tag: 'cornice inquadratura' }),
  d('triangolo', 'Triangolo', 'segni', ['M50 10 L92 86 L8 86 Z']),
  d('tratteggio', 'Linea tratteggiata', 'segni', [6, 24, 42, 60, 78].map((x) => `M${x} 50 L${x + 11} 50`), { rapporto: 4 }),
  d('tendina', 'Festone', 'segni', ['M2 20 Q50 46 98 20', 'M12 25 L20 52 L30 32', 'M34 33 L42 60 L52 35', 'M56 35 L64 58 L73 31', 'M76 30 L86 50 L93 23'], { rapporto: 1.8, tag: 'festa' }),
  d('coriandoli', 'Coriandoli', 'segni', ['M14 20 L22 28', 'M44 12 L42 24', 'M74 18 L66 26', 'M88 42 L78 44', 'M22 52 L12 56', 'M54 40 L60 50', 'M36 70 L30 80', 'M70 66 L78 74', 'M54 84 L52 94', 'E32 38 3 3', 'E68 86 3 3', 'E86 64 3 3', 'E12 82 3 3'], { tag: 'festa' }),
  d('cuoricini', 'Cuoricini', 'segni', ['M30 48 C14 36 8 27 11 19 C15 10 26 11 30 21 C34 11 45 10 49 19 C52 27 46 36 30 48 Z', 'M72 40 C61 32 57 26 59 20 C62 14 69 15 72 21 C75 15 82 14 85 20 C87 26 83 32 72 40 Z', 'M62 90 C42 75 35 64 39 54 C44 43 57 45 62 57 C67 45 80 43 85 54 C89 64 82 75 62 90 Z'], { pieni: ['M30 48 C14 36 8 27 11 19 C15 10 26 11 30 21 C34 11 45 10 49 19 C52 27 46 36 30 48 Z', 'M72 40 C61 32 57 26 59 20 C62 14 69 15 72 21 C75 15 82 14 85 20 C87 26 83 32 72 40 Z', 'M62 90 C42 75 35 64 39 54 C44 43 57 45 62 57 C67 45 80 43 85 54 C89 64 82 75 62 90 Z'], tag: 'amore' }),
  d('luccichii', 'Luccichii', 'segni', ['M32 8 Q35 32 58 36 Q35 40 32 64 Q29 40 6 36 Q29 32 32 8 Z', 'M74 42 Q76 58 92 61 Q76 64 74 80 Q72 64 56 61 Q72 58 74 42 Z', 'M40 72 Q41 82 51 84 Q41 86 40 96 Q39 86 29 84 Q39 82 40 72 Z'], { pieni: ['M32 8 Q35 32 58 36 Q35 40 32 64 Q29 40 6 36 Q29 32 32 8 Z', 'M74 42 Q76 58 92 61 Q76 64 74 80 Q72 64 56 61 Q72 58 74 42 Z', 'M40 72 Q41 82 51 84 Q41 86 40 96 Q39 86 29 84 Q39 82 40 72 Z'], tag: 'magia brilla stelle' }),
  d('pensiero', 'Nuvola di pensiero', 'segni', ['M26 60 Q8 60 10 44 Q12 31 27 33 Q29 13 49 13 Q66 13 70 30 Q90 28 91 45 Q91 60 75 60 Z', 'E32 74 7 5.5', 'E20 87 4 3.4'], { tag: 'penso sogno' }),
  d('fascia', 'Nastro per il titolo', 'segni', ['M18 30 L82 30 L82 64 L18 64 Z', 'M18 40 L3 40 L12 56 L3 73 L29 73 L29 64', 'M82 40 L97 40 L88 56 L97 73 L71 73 L71 64'], { rapporto: 2.2, tag: 'titolo banner' }),
  d('graffe', 'Parentesi', 'segni', ['M22 8 Q9 8 12 29 Q14 48 3 50 Q14 52 12 71 Q9 92 22 92', 'M78 8 Q91 8 88 29 Q86 48 97 50 Q86 52 88 71 Q91 92 78 92'], { tag: 'raccoglie insieme' }),
  d('tris', 'Tris', 'segni', ['M36 7 L34 93', 'M66 7 L64 93', 'M7 36 L93 34', 'M7 66 L93 64', 'M13 13 L27 27', 'M27 13 L13 27', 'E50 50 9 9', 'M74 74 L88 88', 'M88 74 L74 88', 'E80 20 8 8'], { tag: 'gioco scuola' }),
  d('lista', 'Lista', 'segni', ['M8 22 L16 31 L30 10', 'M42 21 L92 21', 'M8 52 L16 61 L30 40', 'M42 51 L84 51', 'M11 72 L28 72 L28 89 L11 89 Z', 'M42 81 L90 81'], { tag: 'cose da fare' }),
  d('suono', 'Onda sonora', 'segni', ['M8 42 L8 58', 'M22 30 L22 70', 'M36 16 L36 84', 'M50 34 L50 66', 'M64 22 L64 78', 'M78 36 L78 64', 'M92 44 L92 56'], { rapporto: 1.6, tag: 'voce audio musica' }),
  d('macchia', 'Macchia d’inchiostro', 'segni', ['M50 17 Q70 9 75 28 Q95 30 85 48 Q97 65 78 70 Q76 91 56 82 Q38 97 30 78 Q7 76 17 56 Q5 40 24 34 Q28 11 50 17 Z', 'E10 87 3.4 3.4', 'E91 85 4.4 4.4', 'E89 14 2.8 2.8'], { pieni: ['M50 17 Q70 9 75 28 Q95 30 85 48 Q97 65 78 70 Q76 91 56 82 Q38 97 30 78 Q7 76 17 56 Q5 40 24 34 Q28 11 50 17 Z', 'E10 87 3.4 3.4', 'E91 85 4.4 4.4', 'E89 14 2.8 2.8'], tag: 'inchiostro' }),

  // ── Frecce ──
  d('freccia', 'Freccia', 'frecce', ['M8 52 Q46 46 90 50', 'M66 28 L91 50 L68 74'], { tag: 'destra avanti' }),
  d('freccia-curva', 'Freccia curva', 'frecce', ['M10 78 Q22 22 84 32', 'M62 14 L86 32 L66 54']),
  d('freccia-giu', 'Freccia in giù', 'frecce', ['M50 8 Q46 46 50 88', 'M28 66 L50 90 L74 66']),
  d('freccia-ricciolo', 'Freccia con ricciolo', 'frecce', ['M8 40 Q34 18 48 42 Q56 66 38 66 Q26 58 44 44 Q66 30 88 62', 'M88 36 L89 64 L62 62']),
  d('freccia-tratteggiata', 'Freccia tratteggiata', 'frecce', ['M6 60 L17 57', 'M27 54 L38 51', 'M48 49 L59 47', 'M68 45 L88 42', 'M68 26 L90 42 L72 62']),
  d('freccia-doppia', 'Freccia doppia', 'frecce', ['M12 50 L88 50', 'M32 28 L10 50 L32 72', 'M68 28 L90 50 L68 72']),
  d('freccia-giro', 'Freccia che torna', 'frecce', ['M20 32 Q48 4 77 30 Q95 58 67 80 Q40 94 20 74', 'M10 58 L19 76 L39 70'], { tag: 'indietro ripeti' }),
  d('freccia-scatto', 'Freccia a zigzag', 'frecce', ['M8 84 L34 50 L50 68 L88 18', 'M62 17 L90 16 L88 44'], { tag: 'cresce su' }),
];

const INDICE = new Map(DISEGNI.map((x) => [x.chiave, x]));
export const disegno = (chiave: string | null): Disegno | undefined => (chiave ? INDICE.get(chiave) : undefined);
const GIRI: ReadonlySet<string> = new Set(['cerchi', 'cerchio', 'ovale']);
/** Un segno che si mette intorno a una cosa: si allarga dai lati, senza restare tondo per forza. */
export const eGiro = (e: Elemento): e is ElAdesivo => e.tipo === 'adesivo' && !!e.disegno && GIRI.has(e.disegno);
/** I disegni che si vedono nelle foto ispirate al gioco: stanno in cima agli adesivi, senza doverli cercare tra gli altri. */
export const COME_NEL_GIOCO: readonly string[] = ['cerchi', 'cerchio', 'ovale', 'spirale', 'farfalla-tratti', 'mouse-cerchio', 'diario-chiuso', 'istantanea-foto', 'freccione-sinistra', 'freccione-destra', 'accendino', 'buco', 'occhio-triangolo', 'a-cerchiata', 'freccia-ricciolo'];
