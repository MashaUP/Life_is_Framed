// Font disponibili per i testi della scena. I file stanno in public/font, con licenze che ne permettono la distribuzione (public/font/LICENZE.txt).
import { t } from './lingue.ts';

export type GruppoFont = 'gioco' | 'diario' | 'pennarello' | 'macchina' | 'cinema' | 'fumetto' | 'schermo' | 'personale';

export interface VoceFont {
  chiave: string;
  nome: string;
  famiglia: string;
  file: string;
  peso: number;
  gruppo: GruppoFont;
  licenza: 'OFL 1.1' | 'Apache 2.0' | 'personale';
  /** Correzione verticale: quanto il font sta alto o basso rispetto alla riga, in frazioni del corpo. */
  base?: number;
}

const f = (chiave: string, nome: string, peso: number, gruppo: GruppoFont, apache = false): VoceFont => ({
  chiave: `${chiave}-${peso}`, nome, famiglia: `LF ${nome}${peso !== 400 ? ` ${peso}` : ''}`, file: `${chiave}-${peso}.woff2`, peso, gruppo, licenza: apache ? 'Apache 2.0' : 'OFL 1.1',
});

export const FONT: readonly VoceFont[] = [
  f('coming-soon', 'Coming Soon', 400, 'gioco', true),
  f('zen-kurenaido', 'Zen Kurenaido', 400, 'gioco'),
  f('mali', 'Mali', 300, 'gioco'),
  f('mali', 'Mali', 700, 'gioco'),
  f('short-stack', 'Short Stack', 400, 'gioco'),
  f('fredoka', 'Fredoka', 600, 'gioco'),
  f('patrick-hand', 'Patrick Hand', 400, 'gioco'),
  f('shadows-into-light', 'Shadows Into Light', 400, 'diario'),
  f('indie-flower', 'Indie Flower', 400, 'diario'),
  f('caveat', 'Caveat', 400, 'diario'),
  f('caveat', 'Caveat', 700, 'diario'),
  f('reenie-beanie', 'Reenie Beanie', 400, 'diario'),
  f('kalam', 'Kalam', 300, 'diario'),
  f('over-the-rainbow', 'Over the Rainbow', 400, 'diario'),
  f('la-belle-aurore', 'La Belle Aurore', 400, 'diario'),
  f('homemade-apple', 'Homemade Apple', 400, 'diario', true),
  f('permanent-marker', 'Permanent Marker', 400, 'pennarello', true),
  f('rock-salt', 'Rock Salt', 400, 'pennarello', true),
  f('covered-by-your-grace', 'Covered By Your Grace', 400, 'pennarello'),
  f('special-elite', 'Special Elite', 400, 'macchina', true),
  f('courier-prime', 'Courier Prime', 400, 'macchina'),
  f('josefin-sans', 'Josefin Sans', 300, 'cinema'),
  f('josefin-sans', 'Josefin Sans', 600, 'cinema'),
  f('cormorant-garamond', 'Cormorant Garamond', 400, 'cinema'),
  f('bebas-neue', 'Bebas Neue', 400, 'cinema'),
  f('oswald', 'Oswald', 300, 'cinema'),
  f('bangers', 'Bangers', 400, 'fumetto'),
  f('comic-neue', 'Comic Neue', 400, 'fumetto'),
  f('comic-neue', 'Comic Neue', 700, 'fumetto'),
  f('share-tech-mono', 'Share Tech Mono', 400, 'schermo'),
  f('vt323', 'VT323', 400, 'schermo'),
];

export const NOMI_GRUPPI: Record<GruppoFont, string> = {
  gioco: 'In gioco', diario: 'Diario', pennarello: 'Pennarello', macchina: 'Macchina da scrivere', cinema: 'Titoli', fumetto: t('Fumetto¦tavola'), schermo: 'Schermo', personale: 'I tuoi font',
};

const personali = new Map<string, VoceFont>();
export const registraPersonale = (v: VoceFont): void => { personali.set(v.chiave, v); };
export const dimenticaPersonale = (chiave: string): void => { personali.delete(chiave); };
export const tuttiIFont = (): VoceFont[] => [...FONT, ...personali.values()];

export function font(chiave: string): VoceFont {
  return FONT.find((x) => x.chiave === chiave) ?? personali.get(chiave) ?? FONT[0]!;
}

/** Nome del font come va scritto in ctx.font, con riserve sensate per i caratteri mancanti. */
export const famigliaCss = (chiave: string): string => `"${font(chiave).famiglia}", "LF Patrick Hand", "Segoe Print", "Bradley Hand", cursive`;
