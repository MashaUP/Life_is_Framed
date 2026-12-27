// Le lingue dell'app. Nel codice i testi si scrivono in italiano e passano da «t»: la frase italiana è la chiave, le traduzioni stanno in src/lingue.
// La lingua si sceglie prima che parta tutto il resto (src/main.tsx) e non cambia più: cambiarla ricarica la pagina. Così anche i cataloghi letti all'avvio sono già tradotti.

export const LINGUE = { it: 'Italiano', en: 'English', fr: 'Français', de: 'Deutsch', es: 'Español' } as const;
export type LinguaApp = keyof typeof LINGUE;
/** Il nome di una lingua detto nella lingua dell'app: «inglese», «anglais». */
export const nomeLingua = (l: LinguaApp): string => { try { return new Intl.DisplayNames([lingua], { type: 'language' }).of(l) ?? LINGUE[l]; } catch { return LINGUE[l]; } };
export const eLingua = (x: unknown): x is LinguaApp => typeof x === 'string' && Object.hasOwn(LINGUE, x);

let lingua: LinguaApp = 'it', dizionario: Readonly<Record<string, string>> | null = null;
/** Per gli strumenti che controllano i dizionari: raccoglie ogni testo chiesto. */
let ascolta: ((testo: string) => void) | null = null;
export const impostaLingua = (l: LinguaApp, d: Readonly<Record<string, string>> | null): void => { lingua = l; dizionario = d; };
export const ascoltaTesti = (f: ((testo: string) => void) | null): void => { ascolta = f; };
/** La lingua dell'interfaccia: serve anche per date, numeri e ordine alfabetico. */
export const linguaApp = (): LinguaApp => lingua;

/** Dopo «¦» c'è una nota per chi traduce, che non si legge mai: serve quando in italiano due cose diverse si dicono allo stesso modo («Annulla» una finestra, «Annulla» un passo). */
const senzaNota = (k: string): string => { const i = k.indexOf('¦'); return i < 0 ? k : k.slice(0, i); };
/** Traduce un testo. I valori prendono il posto di {1}, {2}… nell'ordine in cui arrivano: ogni lingua li può spostare. */
export function t(testo: string, ...valori: readonly (string | number)[]): string {
  ascolta?.(testo); const s = dizionario?.[testo] ?? senzaNota(testo);
  return valori.length ? s.replace(/\{(\d)\}/g, (m, i: string) => String(valori[Number(i) - 1] ?? m)) : s;
}
/** Singolare o plurale secondo la lingua. In entrambe le frasi {1} è il numero, gli altri valori seguono. */
export const tn = (n: number, uno: string, piu: string, ...valori: readonly (string | number)[]): string => { if (ascolta) { ascolta(uno); ascolta(piu); } return t((lingua === 'fr' ? Math.abs(n) < 2 : n === 1) ? uno : piu, numero(n), ...valori); };

/** Un testo per un modello linguistico, non per le persone: resta in inglese in tutte le lingue e non entra nei dizionari. Si usa davanti ai testi tra apici inversi: en`…`. */
export const en = (s: TemplateStringsArray, ...v: readonly (string | number)[]): string => s.reduce((r, x, i) => r + String(v[i - 1] ?? '') + x);

/** Vero se un nome è quello messo dall'app, in qualunque lingua dell'interfaccia sia nato: «Soggetto {1}» riconosce «Soggetto 3». */
export const eNomeDato = (nome: string, modello: string): boolean => [senzaNota(modello), t(modello)].some((m) => new RegExp(`^${m.replace(/[.*+?^$()[\]\\|]/g, '\\$&').replace(/\{\d\}/g, '\\d+')}$`).test(nome));

export const numero = (n: number, o?: Intl.NumberFormatOptions): string => n.toLocaleString(lingua, o);
export const data = (d: Date | number, o: Intl.DateTimeFormatOptions): string => new Date(d).toLocaleDateString(lingua, o);
export const ora = (d: Date | number): string => new Date(d).toLocaleTimeString(lingua, { hour: '2-digit', minute: '2-digit' });
/** Nomi dei mesi, minuscoli dove la lingua li vuole così. */
export const mesi = (): string[] => Array.from({ length: 12 }, (_, i) => new Date(2001, i, 15).toLocaleDateString(lingua, { month: 'long' }));
export const inOrdine = (a: string, b: string): number => a.localeCompare(b, lingua);
