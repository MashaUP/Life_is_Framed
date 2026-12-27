// Le moodboard: tavole dove raccogliere foto, colori, frasi, disegni e link prima di cominciare. Stanno in un'unica riga dell'archivio, quindi entrano nei backup senza altro.
import type { Id } from '../nucleo/tipi.ts';
import { nuovoId } from '../nucleo/id.ts';
import { aggiornaValore, leggiValore } from './db.ts';

export type VoceTavola = { id: Id; largo: boolean } & (
  | { tipo: 'foto'; foto: Id; testo: string } | { tipo: 'colori'; colori: string[]; testo: string } | { tipo: 'frase'; testo: string } | { tipo: 'nota'; testo: string } | { tipo: 'adesivo'; disegno: string } | { tipo: 'link'; indirizzo: string; testo: string }
);
export interface Tavola { id: Id; nome: string; progetti: Id[]; voci: VoceTavola[]; creato: number; modificato: number }
export const MOODBOARD = 'moodboard';
const MASSIMO = 200;
export const nuovaTavola = (nome: string, x: Partial<Tavola> = {}): Tavola => { const ora = Date.now(); return { id: nuovoId('tavola'), nome, progetti: [], voci: [], creato: ora, modificato: ora, ...x }; };

/** Solo http e https: un link raccolto non deve poter eseguire niente. */
export const linkValido = (s: string): string | null => { try { const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(s.trim()) ? s.trim() : `https://${s.trim()}`); return (u.protocol === 'https:' || u.protocol === 'http:') && u.hostname.includes('.') ? u.href.slice(0, 600) : null; } catch { return null; } };
export const eColore = (c: unknown): c is string => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);

function voce(x: unknown): VoceTavola | null {
  const o = x as Record<string, unknown> | null; if (!o || typeof o !== 'object' || typeof o['id'] !== 'string') return null; const s = (k: string, max: number): string => (typeof o[k] === 'string' ? o[k].slice(0, max) : ''), base = { id: o['id'], largo: o['largo'] === true };
  switch (o['tipo']) {
    case 'foto': return typeof o['foto'] === 'string' && /^(foto|demo:)/.test(o['foto']) ? { ...base, tipo: 'foto', foto: o['foto'], testo: s('testo', 300) } : null;
    case 'colori': { const l = (Array.isArray(o['colori']) ? o['colori'] : []).filter(eColore).slice(0, 12); return l.length ? { ...base, tipo: 'colori', colori: l, testo: s('testo', 120) } : null; }
    case 'frase': case 'nota': return s('testo', 2000) ? { ...base, tipo: o['tipo'], testo: s('testo', 2000) } : null;
    case 'adesivo': return s('disegno', 60) ? { ...base, tipo: 'adesivo', disegno: s('disegno', 60) } : null;
    case 'link': { const u = linkValido(s('indirizzo', 600)); return u ? { ...base, tipo: 'link', indirizzo: u, testo: s('testo', 200) } : null; }
    default: return null;
  }
}
export function tavolaValida(x: unknown): Tavola | null {
  const o = x as Record<string, unknown> | null; if (!o || typeof o !== 'object' || typeof o['id'] !== 'string') return null; const n = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : Date.now());
  return { id: o['id'], nome: typeof o['nome'] === 'string' && o['nome'].trim() ? o['nome'].slice(0, 120) : '…', progetti: (Array.isArray(o['progetti']) ? o['progetti'] : []).filter((p): p is string => typeof p === 'string').slice(0, 100), voci: (Array.isArray(o['voci']) ? o['voci'] : []).map(voce).filter((v) => !!v).slice(0, MASSIMO), creato: n(o['creato']), modificato: n(o['modificato']) };
}
const valide = (v: unknown): Tavola[] => { const l = (v as { elenco?: unknown } | null | undefined)?.elenco; return (Array.isArray(l) ? l : []).map(tavolaValida).filter((t) => !!t).sort((a, b) => b.modificato - a.modificato); };
export const leggiTavole = async (): Promise<Tavola[]> => valide(await leggiValore<unknown>(MOODBOARD, null));
export const cambiaTavole = (f: (l: Tavola[]) => Tavola[]): Promise<void> => aggiornaValore(MOODBOARD, (v) => ({ schema: 1, elenco: f(valide(v)) }));
export const salvaTavola = (t: Tavola): Promise<void> => cambiaTavole((l) => { const n = { ...t, modificato: Date.now() }; return l.some((x) => x.id === t.id) ? l.map((x) => (x.id === t.id ? n : x)) : [n, ...l]; });
