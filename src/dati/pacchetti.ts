// Pacchetti creativi: adesivi, temi, atmosfere, modelli, stili e font raccolti in un file da scambiare. Dentro ci sono solo dati, mai codice:
// il file si apre, si controlla pezzo per pezzo, si guarda, e solo dopo si sceglie che cosa tenere.
import { t } from '../nucleo/lingue.ts';
import type { Id, TipoRisorsa } from '../nucleo/tipi.ts';
import { aggiornaValore, leggiValore } from './db.ts';

export const LICENZE = { cc0: t('Uso libero, anche senza citare l’autore'), 'cc-by': t('Uso libero, citando l’autore'), personale: t('Solo per uso personale'), altra: t('Altro: lo dice la descrizione') } as const;
export type Licenza = keyof typeof LICENZE;
export interface InfoPacchetto { id: Id; nome: string; autore: string; descrizione: string; licenza: Licenza; versione: string }
/** Un pacchetto già importato: serve a ritrovare da dove viene un pezzo, e a toglierli tutti insieme. */
export interface PacchettoPreso extends InfoPacchetto { quando: number; voci: Id[] }

/** Oltre queste misure non è un pacchetto: è un errore, o un file fatto apposta per riempire la memoria. */
export const LIMITI = { file: 150 * 1024 * 1024, aperto: 400 * 1024 * 1024, quanti: 3000, voci: 1000, /** Pixel di un'immagine sola: un file piccolissimo può aprirsi in una tela enorme. */ pixel: 60e6 } as const;

const riga = (v: unknown, max: number): string => (typeof v === 'string' ? [...v].filter((c) => c >= ' ' || c === '\n').join('').trim().slice(0, max) : '');
export function infoValida(x: unknown): InfoPacchetto | null {
  const o = x as Record<string, unknown> | null; if (!o || typeof o !== 'object' || !riga(o['nome'], 80) || typeof o['id'] !== 'string' || !/^[\w-]{4,80}$/.test(o['id'])) return null;
  return { id: o['id'], nome: riga(o['nome'], 80), autore: riga(o['autore'], 80), descrizione: riga(o['descrizione'], 1000), licenza: typeof o['licenza'] === 'string' && Object.hasOwn(LICENZE, o['licenza']) ? (o['licenza'] as Licenza) : 'altra', versione: /^\d{1,4}(\.\d{1,4}){0,2}$/.test(String(o['versione'])) ? String(o['versione']) : '1.0' };
}
/** Vero se la prima versione è più nuova della seconda. */
export function piuNuova(a: string, b: string): boolean { const [x, y] = [a, b].map((v) => v.split('.').map(Number)); for (let i = 0; i < 3; i++) if ((x![i] ?? 0) !== (y![i] ?? 0)) return (x![i] ?? 0) > (y![i] ?? 0); return false; }

/** Un pacchetto fatto qui: con questo se ne prepara la versione dopo senza ricominciare. */
export interface PacchettoMio extends InfoPacchetto { quando: number; voci: Id[] }
export interface Pacchetti { presi: PacchettoPreso[]; miei: PacchettoMio[] }

const CHIAVE = 'pacchetti';
function validi(x: unknown): Pacchetti {
  const v = x as { presi?: unknown; miei?: unknown } | null | undefined;
  const righe = (l: unknown): PacchettoPreso[] => (Array.isArray(l) ? l : []).flatMap((x: unknown): PacchettoPreso[] => { const i = infoValida(x), o = x as Record<string, unknown>; return i ? [{ ...i, quando: Number(o['quando']) || 0, voci: (Array.isArray(o['voci']) ? o['voci'] : []).filter((k): k is string => typeof k === 'string').slice(0, LIMITI.voci) }] : []; });
  return { presi: righe(v?.presi), miei: righe(v?.miei) };
}
export const leggiPacchetti = async (): Promise<Pacchetti> => validi(await leggiValore<unknown>(CHIAVE, null));
const cambia = (f: (p: Pacchetti) => Partial<Pacchetti>): Promise<void> => aggiornaValore(CHIAVE, (v) => { const p = validi(v); return { schema: 1, ...p, ...f(p) }; });
const conUno = <T extends PacchettoPreso>(l: readonly T[], x: T): T[] => [x, ...l.filter((y) => y.id !== x.id)];
/** Segna che cosa si è preso. Importandone un'altra versione, i pezzi di prima restano nell'elenco. */
export const segnaPreso = (i: InfoPacchetto, voci: readonly Id[]): Promise<void> => cambia((p) => ({ presi: conUno(p.presi, { ...i, quando: Date.now(), voci: [...new Set([...(p.presi.find((x) => x.id === i.id)?.voci ?? []), ...voci])] }) }));
export const segnaMio = (i: InfoPacchetto, voci: readonly Id[]): Promise<void> => cambia((p) => ({ miei: conUno(p.miei, { ...i, quando: Date.now(), voci: [...voci] }) }));
export const scordaPacchetto = (che: keyof Pacchetti, id: Id): Promise<void> => cambia((p) => ({ [che]: p[che].filter((x) => x.id !== id) }));
/** La versione dopo: 1.0 → 1.1, 2.9 → 2.10. */
export const versioneDopo = (v: string): string => { const p = v.split('.').map(Number); return `${p[0] ?? 1}.${(p[1] ?? 0) + 1}`; };

/** I primi byte dicono che cos'è davvero un file. Si guarda la famiglia, non il formato esatto: una foto PNG chiamata «.jpg» resta una foto, una pagina web chiamata «.png» no. */
export function contenutoGiusto(b: Uint8Array, tipo: TipoRisorsa): boolean {
  const s = (da: number, v: string): boolean => [...v].every((c, i) => b[da + i] === c.charCodeAt(0)), h = (...v: number[]): boolean => v.every((x, i) => b[i] === x);
  if (tipo === 'maschera') return s(0, 'LFM1');
  if (tipo === 'font') return h(0, 1, 0, 0) || ['OTTO', 'true', 'ttcf', 'wOFF', 'wOF2'].some((v) => s(0, v));
  if (tipo === 'audio') return s(0, 'ID3') || (b[0] === 0xff && (b[1]! & 0xe0) === 0xe0) || (s(0, 'RIFF') && s(8, 'WAVE')) || s(0, 'OggS') || s(0, 'fLaC') || s(4, 'ftyp') || h(0x1a, 0x45, 0xdf, 0xa3);
  return h(0xff, 0xd8, 0xff) || h(0x89, 0x50, 0x4e, 0x47) || (s(0, 'RIFF') && s(8, 'WEBP')) || s(0, 'GIF8') || s(0, 'BM') || s(4, 'ftyp') || h(0xff, 0x0a) || s(4, 'JXL ');
}
