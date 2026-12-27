// Disegni vettoriali originali di Life is Framed (licenza MIT come il codice). Ogni disegno sta in un quadrato 100×100;
// il motore del tratto a mano li ripassa con incertezze diverse a seconda del seme. Nessuno è ricavato da file di un gioco.
//
// Linee: M L H V C Q Z come in SVG, più «E cx cy rx ry» per le ellissi. Il secondo elenco, se c'è, è ciò che si può riempire di colore.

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
const ALA_SU = 'M49 46 C38 22 20 10 9 16 C2 24 6 44 20 52 C30 56 42 54 49 50';
const ALA_GIU = 'M49 53 C36 52 22 58 20 70 C20 84 32 90 40 82 C47 74 49 64 49 57';

export const DISEGNI: readonly Disegno[] = [
  // ── Simboli ──
  d('cuore', 'Cuore', 'simboli', [CUORE], { pieni: [CUORE], tag: 'amore like' }),
  d('stella', 'Stella', 'simboli', [STELLA], { pieni: [STELLA], tag: 'preferito' }),
  d('stella-linea', 'Stella di getto', 'simboli', ['M22 90 L50 8 L80 90 L8 38 L92 36 L22 90']),
  d('asterisco', 'Asterisco', 'simboli', ['M50 14 L50 86', 'M18 32 L82 68', 'M82 32 L18 68']),
  d('spirale', 'Spirale', 'simboli', ['@spirale'], { tag: 'tempo riavvolgi vortice' }),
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

  // ── Natura e animali ──
  d('rondine', 'Rondine', 'natura', ['M91 29 C84 24 76 25 70 31 C58 16 36 7 8 7 C28 16 42 28 48 43 C34 53 20 58 5 60 C18 63 29 63 39 60 C33 71 26 79 17 87 C34 81 47 70 55 57 C62 62 68 74 68 94 C76 78 79 60 77 45 C82 41 86 36 91 29 Z', 'M80 30 L81 31'], { pieni: ['M91 29 C84 24 76 25 70 31 C58 16 36 7 8 7 C28 16 42 28 48 43 C34 53 20 58 5 60 C18 63 29 63 39 60 C33 71 26 79 17 87 C34 81 47 70 55 57 C62 62 68 74 68 94 C76 78 79 60 77 45 C82 41 86 36 91 29 Z'], tag: 'uccello libertà marchio' }),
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
  d('pioggia', 'Pioggia', 'natura', ['M24 58 Q6 56 10 41 Q13 29 28 31 Q31 11 51 12 Q68 13 71 29 Q91 27 91 43 Q91 58 74 58 Z', 'M28 68 L22 84', 'M44 68 L38 90', 'M60 68 L54 84', 'M76 68 L70 90'], { tag: 'cielo tempo' }),
  d('onda', 'Onde', 'natura', ['M4 40 Q16 20 30 38 Q44 56 56 36 Q68 18 82 36 Q90 46 97 40', 'M4 66 Q16 46 30 64 Q44 82 56 62 Q68 44 82 62 Q90 72 97 66'], { tag: 'mare acqua' }),
  d('tornado', 'Tromba d’aria', 'natura', ['M14 14 Q50 26 88 12', 'M20 26 Q52 38 82 24', 'M28 38 Q54 48 76 36', 'M36 50 Q56 58 70 48', 'M42 62 Q56 68 64 60', 'M46 74 Q54 78 58 72', 'M50 84 Q52 90 48 94'], { tag: 'tempesta' }),
  d('fiocco', 'Fiocco di neve', 'natura', ['M50 8 L50 92', 'M14 29 L86 71', 'M86 29 L14 71', 'M40 16 L50 26 L60 16', 'M40 84 L50 74 L60 84', 'M18 42 L30 38 L26 26', 'M82 58 L70 62 L74 74', 'M82 42 L70 38 L74 26', 'M18 58 L30 62 L26 74'], { tag: 'inverno neve natale' }),

  // ── Persone ──
  d('mano', 'Mano', 'persone', ['M36 94 L28 68 Q10 50 16 44 Q23 40 36 54 L32 22 Q33 13 39 14 Q45 15 46 24 L49 46 L50 14 Q52 6 58 8 Q63 10 62 18 L62 46 L68 20 Q71 13 76 16 Q80 19 78 28 L73 52 L82 38 Q87 33 90 38 Q92 42 88 50 L76 76 L72 94'], { tag: 'prendi usa saluta' }),
  d('indica', 'Dito che indica', 'persone', ['M6 40 L56 38 Q64 40 64 46 Q64 52 56 52 L38 53', 'M44 53 Q56 56 54 63 Q52 68 44 67', 'M44 67 Q54 70 51 77 Q48 82 40 80', 'M6 40 Q4 40 4 46 Q5 52 12 52', 'M38 53 Q30 54 30 60 L32 80 Q36 90 52 88 L74 84 L94 86', 'M56 38 L72 30 L94 34'], { tag: 'mano' }),
  d('persona', 'Persona', 'persone', ['E50 25 16 17', 'M16 90 Q18 50 50 50 Q82 50 84 90']),
  d('amici', 'Amici', 'persone', ['E33 32 13 14', 'E67 32 13 14', 'M6 88 Q8 54 33 53 Q46 54 50 64', 'M94 88 Q92 54 67 53 Q54 54 50 64 L50 88'], { tag: 'gruppo insieme' }),
  d('orme', 'Orme', 'persone', ['M26 12 Q38 8 40 26 Q40 40 32 44 Q22 42 20 28 Q20 16 26 12', 'E30 54 7 6', 'M66 36 Q78 34 80 52 Q80 66 72 70 Q62 68 60 54 Q60 40 66 36', 'E71 81 7 6'], { tag: 'segui passi' }),
  d('labbra', 'Bacio', 'persone', ['M8 48 Q26 26 40 30 Q48 32 50 38 Q52 32 60 30 Q74 26 92 48 Q70 78 50 76 Q30 78 8 48', 'M8 48 Q30 46 50 50 Q70 46 92 48'], { tag: 'amore' }),

  // ── Luoghi e viaggio ──
  d('porta', 'Porta', 'luoghi', ['M26 92 L26 10 L74 10 L74 92', 'M12 92 L88 92', 'M35 20 L65 20 L65 46 L35 46 Z', 'M35 56 L65 56 L65 82 L35 82 Z', 'E68 52 2 2'], { tag: 'apri entra chiudi' }),
  d('finestra', 'Finestra', 'luoghi', ['M14 10 L86 10 L86 84 L14 84 Z', 'M50 10 L50 84', 'M14 46 L86 46', 'M8 84 L92 84 L92 92 L8 92 Z', 'M22 32 L36 18', 'M58 74 L74 56']),
  d('casa', 'Casa', 'luoghi', ['M10 50 L50 14 L90 50', 'M20 42 L20 90 L80 90 L80 42', 'M42 90 L42 62 L58 62 L58 90', 'M66 26 L66 14 L76 14 L76 36', 'M28 54 L36 54 L36 64 L28 64 Z']),
  d('faro', 'Faro', 'luoghi', ['M40 36 L33 90 L67 90 L60 36', 'M35 36 L65 36 L65 30 L35 30 Z', 'M41 30 L41 17 L59 17 L59 30', 'M38 17 L50 6 L62 17 Z', 'M37 54 L63 54', 'M35 72 L65 72', 'M14 90 Q50 84 88 90', 'M34 20 L14 13', 'M34 25 L12 27', 'M66 20 L86 13', 'M66 25 L88 27'], { tag: 'mare luce' }),
  d('tenda', 'Tenda', 'luoghi', ['M6 86 L50 14 L94 86 Z', 'M50 14 L38 86', 'M50 14 L62 86', 'M44 6 L50 14 L56 6'], { tag: 'campeggio' }),
  d('falo', 'Falò', 'luoghi', ['M50 72 Q26 66 30 46 Q34 34 44 28 Q42 38 50 42 Q48 24 60 10 Q60 30 70 40 Q78 62 50 72', 'M20 92 L80 72', 'M20 72 L80 92'], { tag: 'fuoco campeggio' }),
  d('palazzi', 'Palazzi', 'luoghi', ['M8 92 L8 40 L34 40 L34 92', 'M34 92 L34 12 L66 12 L66 92', 'M66 92 L66 52 L92 52 L92 92', 'M4 92 L96 92', 'M42 24 L48 24', 'M54 24 L60 24', 'M42 38 L48 38', 'M54 38 L60 38', 'M42 52 L48 52', 'M54 52 L60 52', 'M16 54 L24 54', 'M16 68 L24 68', 'M74 64 L84 64', 'M74 78 L84 78'], { tag: 'città' }),
  d('strada', 'Strada', 'viaggio', ['M42 14 L8 90', 'M58 14 L92 90', 'M50 20 L50 30', 'M50 40 L50 54', 'M50 66 L50 84', 'M4 14 L96 14'], { tag: 'viaggio orizzonte' }),
  d('binari', 'Binari', 'viaggio', ['M42 8 L16 94', 'M58 8 L84 94', 'M38 18 L62 18', 'M34 32 L66 32', 'M29 48 L71 48', 'M23 66 L77 66', 'M15 86 L85 86'], { tag: 'treno ferrovia' }),
  d('mappa', 'Mappa', 'viaggio', ['M8 22 L36 12 L64 24 L92 13 L92 78 L64 89 L36 77 L8 88 Z', 'M36 12 L36 77', 'M64 24 L64 89', 'M17 66 Q24 46 32 54', 'M42 58 Q50 66 58 50', 'M70 38 L82 50', 'M82 38 L70 50'], { tag: 'esplora luogo' }),
  d('bussola', 'Bussola', 'viaggio', ['E50 50 42 42', 'M66 22 L56 56 L34 78 L44 44 Z', 'E50 50 4 4', 'M50 8 L50 15', 'M50 85 L50 92', 'M8 50 L15 50', 'M85 50 L92 50'], { tag: 'esplora direzione' }),
  d('segnaposto', 'Segnaposto', 'viaggio', ['M50 94 Q16 54 20 34 Q24 8 50 8 Q76 8 80 34 Q84 54 50 94', 'E50 35 12 12'], { tag: 'luogo mappa' }),
  d('valigia', 'Valigia', 'viaggio', ['M10 34 L90 34 L90 86 L10 86 Z', 'M36 34 L36 18 L64 18 L64 34', 'M26 34 L26 86', 'M74 34 L74 86', 'M42 58 L58 58'], { tag: 'viaggio' }),
  d('bicicletta', 'Bicicletta', 'viaggio', ['E22 66 18 18', 'E78 66 18 18', 'M22 66 L40 36 L68 36 L78 66', 'M40 36 L52 66 L22 66', 'M52 66 L68 36 L64 22 L76 22', 'M32 30 L46 30']),
  d('furgone', 'Furgone', 'viaggio', ['M6 74 L6 30 Q6 22 14 22 L66 22 L88 48 L94 52 L94 74 Z', 'E26 76 10 10', 'E74 76 10 10', 'M6 48 L88 48', 'M34 22 L34 48', 'M62 22 L62 48'], { tag: 'auto viaggio' }),
  d('aereo', 'Aeroplanino di carta', 'viaggio', ['M6 48 L94 10 L66 86 L44 60 Z', 'M94 10 L44 60 L42 88 L54 72'], { tag: 'viaggio volo messaggio' }),

  // ── Segni e decorazioni ──
  d('raggi', 'Raggi', 'segni', raggi(26, 46, 12, 0.13), { tag: 'attenzione esplosione' }),
  d('raggi-lato', 'Tre segni', 'segni', ['M18 26 L50 40', 'M10 52 L46 52', 'M18 78 L50 64'], { tag: 'attenzione' }),
  d('sottolinea', 'Sottolineatura', 'segni', ['M4 46 Q42 34 96 42', 'M18 62 Q52 52 82 56'], { rapporto: 3.2 }),
  d('sottolinea-mossa', 'Sottolineatura veloce', 'segni', ['M4 40 Q44 26 95 36 Q50 40 22 58 Q50 50 78 54 Q58 58 46 68'], { rapporto: 2.6 }),
  d('ghirigoro', 'Ghirigoro', 'segni', ['M4 56 Q20 20 34 50 Q42 74 28 70 Q20 52 46 44 Q66 40 62 60 Q54 70 52 54 Q58 34 96 48'], { rapporto: 2.2 }),
  d('groviglio', 'Groviglio', 'segni', ['@groviglio'], { tag: 'confusione scarabocchio' }),
  d('scarabocchio', 'Scarabocchio', 'segni', ['M6 58 L30 30 L22 66 L48 30 L40 68 L66 32 L58 70 L82 34 L76 66 L95 44'], { rapporto: 1.8, tag: 'cancella' }),
  d('cerchio', 'Cerchio', 'segni', ['@cerchio']),
  d('cerchi', 'Cerchi veloci', 'segni', ['@cerchi'], { tag: 'evidenzia guarda' }),
  d('quadrato', 'Riquadro', 'segni', ['M12 14 L88 12 L90 87 L11 89 Z']),
  d('angoli', 'Angoli', 'segni', ['M8 30 L8 8 L30 8', 'M70 8 L92 8 L92 30', 'M92 70 L92 92 L70 92', 'M30 92 L8 92 L8 70'], { tag: 'cornice inquadratura' }),
  d('triangolo', 'Triangolo', 'segni', ['M50 10 L92 86 L8 86 Z']),
  d('tratteggio', 'Linea tratteggiata', 'segni', [6, 24, 42, 60, 78].map((x) => `M${x} 50 L${x + 11} 50`), { rapporto: 4 }),
  d('tendina', 'Festone', 'segni', ['M2 20 Q50 46 98 20', 'M12 25 L20 52 L30 32', 'M34 33 L42 60 L52 35', 'M56 35 L64 58 L73 31', 'M76 30 L86 50 L93 23'], { rapporto: 1.8, tag: 'festa' }),
  d('coriandoli', 'Coriandoli', 'segni', ['M14 20 L22 28', 'M44 12 L42 24', 'M74 18 L66 26', 'M88 42 L78 44', 'M22 52 L12 56', 'M54 40 L60 50', 'M36 70 L30 80', 'M70 66 L78 74', 'M54 84 L52 94', 'E32 38 3 3', 'E68 86 3 3', 'E86 64 3 3', 'E12 82 3 3'], { tag: 'festa' }),

  // ── Frecce ──
  d('freccia', 'Freccia', 'frecce', ['M8 52 Q46 46 90 50', 'M66 28 L91 50 L68 74'], { tag: 'destra avanti' }),
  d('freccia-curva', 'Freccia curva', 'frecce', ['M10 78 Q22 22 84 32', 'M62 14 L86 32 L66 54']),
  d('freccia-giu', 'Freccia in giù', 'frecce', ['M50 8 Q46 46 50 88', 'M28 66 L50 90 L74 66']),
  d('freccia-ricciolo', 'Freccia con ricciolo', 'frecce', ['M8 40 Q34 18 48 42 Q56 66 38 66 Q26 58 44 44 Q66 30 88 62', 'M88 36 L89 64 L62 62']),
  d('freccia-tratteggiata', 'Freccia tratteggiata', 'frecce', ['M6 60 L17 57', 'M27 54 L38 51', 'M48 49 L59 47', 'M68 45 L88 42', 'M68 26 L90 42 L72 62']),
  d('freccia-doppia', 'Freccia doppia', 'frecce', ['M12 50 L88 50', 'M32 28 L10 50 L32 72', 'M68 28 L90 50 L68 72']),
];

const INDICE = new Map(DISEGNI.map((x) => [x.chiave, x]));
export const disegno = (chiave: string | null): Disegno | undefined => (chiave ? INDICE.get(chiave) : undefined);
