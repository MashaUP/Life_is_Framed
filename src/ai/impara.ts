// I nomi che la persona ha corretto: «Gatto» diventa «Briciola», e nelle foto dopo si riprova a riconoscerla.
// Di ogni cosa resta una firma: mille numeri piccoli che dicono a che cosa somiglia per la rete neurale. Non è una foto e non esce dal dispositivo. Mai per le persone.
import { aggiornaValore, ascolta, leggiValore } from '../dati/db.ts';
import { nuovoId } from '../nucleo/id.ts';
import { eNomeDato } from '../nucleo/lingue.ts';
import type { CategoriaSoggetto, Id } from '../nucleo/tipi.ts';
import { COSE } from './cose.ts';
import { daTesto, inTesto, somiglia } from './firma.ts';

export interface NomeImparato { id: Id; /** Vuoto: qui il nome comune era giusto, quello imparato no. */ nome: string; /** Che cosa sembrava all'app. */ chiave: string; categoria: CategoriaSoggetto; firma: string; quando: number }
export const IMPARATI = 'nomi-imparati';
const MASSIMO = 200, PER_NOME = 6;

/** Da quanta somiglianza in su il nome si propone. Misurato su 158 foto di 30 soggetti e su 118 razze di cani: a 0,55 un cane diverso prende il nome sbagliato una volta su mille. I gatti si somigliano di più. */
const soglia = (chiave: string): number => (chiave === 'gatto' ? 0.62 : 0.55);
export interface Noto extends Omit<NomeImparato, 'firma'> { firma: Int8Array }
/** Il nome della cosa più simile tra quelle imparate; null se niente somiglia abbastanza. */
export function ritrova(f: Int8Array, categoria: CategoriaSoggetto | null, l: readonly Noto[]): { nome: string; chiave: string; quanto: number } | null {
  if (categoria === 'persona') return null; let meglio: Noto | null = null, v = 0; for (const x of l) { if (categoria && x.categoria !== categoria) continue; const q = somiglia(f, x.firma); if (q > v && q >= soglia(x.chiave)) { v = q; meglio = x; } } return meglio?.nome ? { nome: meglio.nome, chiave: meglio.chiave, quanto: v } : null;
}

const SENZA_NOME = ['Soggetto', 'Soggetto {1}', 'Persona', 'Persona {1}', 'Qualcosa', 'Animale']; let comuni: Set<string> | null = null;
/** Vero se il nome l'ha scelto la persona: non è quello comune della cosa, in nessuna lingua. */
export function eSuo(nome: string): boolean { comuni ??= new Set([...COSE.values()].flatMap((c) => Object.values(c.nomi).map((n) => n.toLowerCase()))); const n = nome.trim(); return n.length > 1 && !comuni.has(n.toLowerCase()) && !SENZA_NOME.some((m) => eNomeDato(n, m)); }

function valido(x: unknown): NomeImparato | null {
  const o = x as Record<string, unknown> | null; if (!o || typeof o !== 'object' || typeof o['id'] !== 'string' || typeof o['nome'] !== 'string' || typeof o['firma'] !== 'string' || !/^[A-Za-z0-9+/]{400,4000}={0,2}$/.test(o['firma'])) return null;
  const categoria = o['categoria'] === 'animale' || o['categoria'] === 'luogo' ? o['categoria'] : 'oggetto'; return { id: o['id'], nome: o['nome'].trim().slice(0, 80), chiave: typeof o['chiave'] === 'string' ? o['chiave'].slice(0, 40) : '', categoria, firma: o['firma'], quando: typeof o['quando'] === 'number' ? o['quando'] : 0 };
}
const validi = (v: unknown): NomeImparato[] => { const l = (v as { elenco?: unknown } | null | undefined)?.elenco; return (Array.isArray(l) ? l : []).map(valido).filter((x) => !!x).slice(0, MASSIMO); };
export const leggiNomi = async (): Promise<NomeImparato[]> => validi(await leggiValore<unknown>(IMPARATI, null));

let noti: readonly Noto[] = [], lettura: Promise<readonly Noto[]> | null = null, sente = false;
const rileggi = (): Promise<readonly Noto[]> => { const l = leggiNomi().then((x) => (noti = x.map((y) => ({ ...y, firma: daTesto(y.firma) })))); lettura = l; l.catch(() => { if (lettura === l) lettura = null; }); return l; };
/** I nomi in memoria. Quando l'archivio cambia si rileggono; nel frattempo chi disegna ha quelli di prima. */
export function caricaNomi(): Promise<readonly Noto[]> { if (!sente) { sente = true; ascolta((e) => { if (e === 'valori') void rileggi().catch(() => { /* ci riprova chi li chiede */ }); }); } return lettura ?? rileggi(); }
export const nomiPronti = (): readonly Noto[] => noti;

/** Aggiunge un esempio. Se la stessa cosa era già in elenco vale l'ultima parola; di ogni nome restano pochi esempi, i più recenti. */
export async function impara(x: { nome: string; chiave: string; categoria: CategoriaSoggetto; firma: Int8Array }): Promise<{ nuovo: boolean }> {
  if (x.categoria === 'persona') return { nuovo: false }; let nuovo = false; const nome = x.nome.trim().slice(0, 80);
  await aggiornaValore(IMPARATI, (v) => { const l = validi(v); nuovo = !!nome && !l.some((y) => y.nome.toLowerCase() === nome.toLowerCase()); const altri = l.filter((y) => somiglia(daTesto(y.firma), x.firma) < 0.98), suoi = altri.filter((y) => y.nome === nome).slice(0, PER_NOME - 1), n: NomeImparato = { id: nuovoId('nome'), nome, chiave: x.chiave, categoria: x.categoria, firma: inTesto(x.firma), quando: Date.now() }; return { schema: 1, elenco: [n, ...altri.filter((y) => y.nome !== nome || suoi.includes(y))].slice(0, MASSIMO) }; });
  return { nuovo };
}
export const dimentica = (nome: string): Promise<void> => aggiornaValore(IMPARATI, (v) => ({ schema: 1, elenco: validi(v).filter((x) => x.nome !== nome) }));
export const dimenticaTutto = (): Promise<void> => aggiornaValore(IMPARATI, () => ({ schema: 1, elenco: [] }));
