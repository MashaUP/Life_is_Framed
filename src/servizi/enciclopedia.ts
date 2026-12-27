// I dati di un gioco da Wikidata, un archivio libero (CC0) scritto da volontari. Facoltativo: parte solo da un pulsante, manda solo il titolo cercato e non cambia niente da sé.
// Forma delle risposte vista sul servizio vero il 27 dicembre 2026 (tests/dati/wikidata.json). Niente immagini: le copertine hanno i loro diritti.
import { PIATTAFORME } from '../modelli/catalogo.ts';
import { t } from '../nucleo/lingue.ts';
import type { Lingua } from '../nucleo/tipi.ts';

const BASE = 'https://www.wikidata.org/w/api.php';
export const paginaDi = (id: string): string => `https://www.wikidata.org/wiki/${id}`;
export class ErroreRete extends Error {}

async function chiedi(p: Record<string, string>): Promise<Record<string, unknown>> {
  const u = new URL(BASE); for (const [k, v] of Object.entries({ ...p, format: 'json', origin: '*' })) u.searchParams.set(k, v);
  let r: Response; try { r = await fetch(u, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(12_000) }); } catch (e) { throw new ErroreRete((e as Error).name === 'TimeoutError' ? t('Wikidata non risponde. Riprova più tardi.') : t('Non riesco a raggiungere Wikidata: controlla la connessione.'), { cause: e }); }
  if (r.status === 429 || r.status === 503) throw new ErroreRete(t('Wikidata ha troppo da fare e chiede di aspettare. Riprova tra qualche minuto.')); if (!r.ok) throw new ErroreRete(t('Wikidata ha risposto con un errore ({1}).', r.status));
  const x = (await r.json()) as Record<string, unknown>; if (x['error']) throw new ErroreRete(t('Wikidata ha risposto con un errore ({1}).', String((x['error'] as { code?: string }).code ?? ''))); return x;
}

export interface VoceTrovata { id: string; nome: string; spiega: string }
const riga = (v: unknown, max = 200): string => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
export function leggiRicerca(x: Record<string, unknown>): VoceTrovata[] { return (Array.isArray(x['search']) ? x['search'] : []).flatMap((y: unknown): VoceTrovata[] => { const o = y as { id?: unknown; label?: unknown; description?: unknown } | null; return typeof o?.id === 'string' && /^Q\d{1,12}$/.test(o.id) ? [{ id: o.id, nome: riga(o.label) || o.id, spiega: riga(o.description) }] : []; }); }
export const cercaVoci = async (titolo: string, lingua: Lingua): Promise<VoceTrovata[]> => leggiRicerca(await chiedi({ action: 'wbsearchentities', search: titolo.trim().slice(0, 120), language: lingua, uselang: lingua, type: 'item', limit: '12' }));

/** Le proprietà che servono: sviluppatore, editore, piattaforma, serie, genere, data di uscita. */
const CHE = { sviluppatore: 'P178', editore: 'P123', piattaforme: 'P400', serie: 'P179', generi: 'P136' } as const, USCITA = 'P577';
interface Affermazione { rank?: string; mainsnak?: { snaktype?: string; datavalue?: { value?: { id?: string; time?: string; precision?: number } } } }
export interface Scheda { id: string; titolo: string; descrizione: string; uscita: string; sviluppatore: string; editore: string; piattaforme: string[]; serie: string; generi: string[] }
/** Quelle segnate come migliori, se ci sono; mai quelle segnate come sbagliate. */
const buone = (l: unknown): Affermazione[] => { const v = (Array.isArray(l) ? (l as Affermazione[]) : []).filter((a) => a && a.rank !== 'deprecated' && a.mainsnak?.snaktype === 'value'), m = v.filter((a) => a.rank === 'preferred'); return m.length ? m : v; };
const cose = (l: unknown): string[] => buone(l).flatMap((a) => { const id = a.mainsnak!.datavalue?.value?.id; return id && /^Q\d+$/.test(id) ? [id] : []; });
/** «+2015-01-30T00:00:00Z» con precisione 11 = giorno, 10 = mese, 9 = anno. Di più date vale la prima. */
export function primaData(l: unknown): string { return buone(l).flatMap((a) => { const v = a.mainsnak!.datavalue?.value, m = /^\+(\d{4})-(\d{2})-(\d{2})T/.exec(v?.time ?? ''); return m ? [(v!.precision ?? 0) >= 11 ? `${m[1]}-${m[2]}-${m[3]}` : v!.precision === 10 ? `${m[1]}-${m[2]}` : m[1]!] : []; }).sort()[0] ?? ''; }

const COME_QUI: Record<string, string> = { 'microsoft windows': 'PC', windows: 'PC', 'xbox series x': 'Xbox Series X|S', 'xbox series x/s': 'Xbox Series X|S', 'xbox series x and series s': 'Xbox Series X|S', 'xbox series x e series s': 'Xbox Series X|S', 'mac os x': 'macOS', 'os x': 'macOS', 'google stadia': 'Stadia' };
const piattaforma = (n: string): string => COME_QUI[n.toLowerCase()] ?? PIATTAFORME.find((p) => p.toLowerCase() === n.toLowerCase()) ?? n;
type Nomi = Record<string, { value?: string } | undefined>;
const nome = (e: unknown, l: Lingua): string => { const n = (e as { labels?: Nomi } | undefined)?.labels ?? {}; return riga(n[l]?.value ?? n['en']?.value ?? n['mul']?.value, 120); };

export async function leggiScheda(id: string, lingua: Lingua): Promise<Scheda> {
  const e = ((await chiedi({ action: 'wbgetentities', ids: id, props: 'labels|descriptions|claims', languages: `${lingua}|en|mul`, languagefallback: '1' }))['entities'] as Record<string, { claims?: Record<string, unknown>; descriptions?: Nomi }> | undefined)?.[id], c = e?.claims ?? {}, per = Object.fromEntries(Object.entries(CHE).map(([k, p]) => [k, cose(c[p])])) as Record<keyof typeof CHE, string[]>, ids = [...new Set(Object.values(per).flat())].slice(0, 50);
  if (!primaData(c[USCITA]) && !per.sviluppatore.length && !per.piattaforme.length) throw new ErroreRete(t('Questa voce non sembra un gioco: non dice quando è uscito, chi l’ha fatto o su che cosa gira.'));
  const n = ids.length ? ((await chiedi({ action: 'wbgetentities', ids: ids.join('|'), props: 'labels', languages: `${lingua}|en|mul`, languagefallback: '1' }))['entities'] as Record<string, unknown>) : {}, dette = (l: string[]): string[] => [...new Set(l.map((x) => nome(n[x], lingua)).filter(Boolean))];
  return { id, titolo: nome(e, lingua), descrizione: riga(e?.descriptions?.[lingua]?.value, 300), uscita: primaData(c[USCITA]), sviluppatore: dette(per.sviluppatore).join(', ').slice(0, 120), editore: dette(per.editore).slice(0, 2).join(', ').slice(0, 120), piattaforme: [...new Set(dette(per.piattaforme).map(piattaforma))].slice(0, 16), serie: dette(per.serie)[0] ?? '', generi: dette(per.generi).slice(0, 6) };
}
