// Il frontespizio disegnato dei giochi senza copertina: un colore e un segno nostri, mai copertine ufficiali.
import type { Gioco } from '../dati/tipi-dati.ts';

const DISEGNI_GIOCO: Record<string, string> = { lis1: 'fotocamera', bts: 'pioggia', farewell: 'casa', spirit: 'fulmine', lis2: 'zaino', truecolors: 'fiore', wavelengths: 'cuffie', remastered: 'infinito', doubleexposure: 'luna', reunion: 'amici' };
const ALTRI = ['joypad', 'stella', 'montagna', 'onda', 'faro', 'bussola', 'spirale', 'dado', 'palazzi', 'uccello'];
const TINTE = [['#22356e', '#b98577'], ['#35295f', '#8578cf'], ['#1c4757', '#7fb3ad'], ['#532a49', '#dd9468'], ['#24345f', '#86aede'], ['#41335a', '#cd7f98'], ['#1f453f', '#a2bf79'], ['#4b3a2c', '#d4ac74'], ['#2a2f55', '#a9acff'], ['#5a3140', '#f0b08a']] as const;

export function frontespizio(g: Pick<Gioco, 'titolo' | 'predefinito'>): { sfondo: string; disegno: string } {
  const n = [...(g.predefinito ?? g.titolo)].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7), t = TINTE[n % TINTE.length]!;
  return { sfondo: `linear-gradient(168deg, ${t[0]} 28%, ${t[1]})`, disegno: (g.predefinito && DISEGNI_GIOCO[g.predefinito]) || ALTRI[n % ALTRI.length]! };
}
