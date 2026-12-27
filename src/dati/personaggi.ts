// I personaggi delle storie: nome, ritratto e colore si scelgono una volta e valgono in ogni dialogo. Stanno in una riga dell'archivio, come le moodboard, quindi entrano nei backup senza altro.
import { nuovoId } from '../nucleo/id.ts';
import type { Battuta, Elemento, Id, Progetto } from '../nucleo/tipi.ts';
import { aggiornaValore, leggiValore } from './db.ts';

export interface Personaggio { id: Id; nome: string; /** Vuoto: quello del tema. */ colore: string; ritratto: Id | null; descrizione: string; giocoId: Id | null; creato: number; modificato: number }
export const PERSONAGGI = 'personaggi';
const MASSIMO = 300, testo = (v: unknown, max: number): string => (typeof v === 'string' ? v.trim().slice(0, max) : '');
export const nuovoPersonaggio = (x: Partial<Personaggio> = {}): Personaggio => { const ora = Date.now(); return { id: nuovoId('chi'), nome: '', colore: '', ritratto: null, descrizione: '', giocoId: null, creato: ora, modificato: ora, ...x }; };
export function personaggioValido(x: unknown): Personaggio | null {
  const o = x as Record<string, unknown> | null; if (!o || typeof o !== 'object' || typeof o['id'] !== 'string' || !testo(o['nome'], 80)) return null; const n = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : Date.now());
  return { id: o['id'], nome: testo(o['nome'], 80), colore: typeof o['colore'] === 'string' && /^#[0-9a-f]{6}$/i.test(o['colore']) ? o['colore'] : '', ritratto: typeof o['ritratto'] === 'string' && /^((foto|adesivo)-[\w-]+|demo:[a-z-]+)$/.test(o['ritratto']) ? o['ritratto'] : null, descrizione: testo(o['descrizione'], 1000), giocoId: typeof o['giocoId'] === 'string' ? o['giocoId'] : null, creato: n(o['creato']), modificato: n(o['modificato']) };
}
const validi = (v: unknown): Personaggio[] => { const l = (v as { elenco?: unknown } | null | undefined)?.elenco; return (Array.isArray(l) ? l : []).map(personaggioValido).filter((p) => !!p).slice(0, MASSIMO).sort((a, b) => a.nome.localeCompare(b.nome)); };
export const leggiPersonaggi = async (): Promise<Personaggio[]> => validi(await leggiValore<unknown>(PERSONAGGI, null));
export const cambiaPersonaggi = (f: (l: Personaggio[]) => Personaggio[]): Promise<void> => aggiornaValore(PERSONAGGI, (v) => ({ schema: 1, elenco: f(validi(v)) }));
export const salvaPersonaggio = (p: Personaggio): Promise<void> => cambiaPersonaggi((l) => { const n = { ...p, modificato: Date.now() }; return l.some((x) => x.id === p.id) ? l.map((x) => (x.id === p.id ? n : x)) : [...l, n]; });

// ── Chi parla dove ──────────────────────────────────────────────────────────────────────────────────────────

const piatto = (s: string): string => s.trim().toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const stessoNome = (a: string, b: string): boolean => !!a.trim() && piatto(a) === piatto(b);
export const conNome = (l: readonly Personaggio[], nome: string): Personaggio | undefined => l.find((p) => stessoNome(p.nome, nome));
/** Ciò che un personaggio porta in una battuta. */
export const comeParla = (p: Personaggio): Pick<Battuta, 'chi'> & Partial<Pick<Battuta, 'colore' | 'ritratto'>> => ({ chi: p.nome, ...(p.colore ? { colore: p.colore } : {}), ...(p.ritratto ? { ritratto: p.ritratto } : {}) });

export interface Presenza { progetto: Progetto; battute: number; scene: number }
/** I progetti in cui parla, o in cui è il nome di un soggetto. */
export function presenze(progetti: readonly Progetto[], nome: string): Presenza[] {
  return progetti.flatMap((progetto) => { let battute = 0, scene = 0; for (const p of progetto.pagine) { let qui = false; for (const e of p.elementi) { if (e.tipo === 'dialogo') { const n = e.battute.filter((b) => stessoNome(b.chi, nome)).length; battute += n; qui ||= n > 0; } else if (e.tipo === 'soggetto' && stessoNome(e.nome, nome)) qui = true; } if (qui) scene++; } return scene ? [{ progetto, battute, scene }] : []; });
}
/** Chi parla nelle storie e non è ancora tra i personaggi, dal più loquace. */
export function daAggiungere(progetti: readonly Progetto[], l: readonly Personaggio[]): (Pick<Personaggio, 'nome' | 'colore' | 'ritratto'> & { battute: number })[] {
  const m = new Map<string, Pick<Personaggio, 'nome' | 'colore' | 'ritratto'> & { battute: number }>();
  for (const q of progetti) for (const p of q.pagine) for (const e of p.elementi) if (e.tipo === 'dialogo') for (const b of e.battute) { const k = piatto(b.chi); if (!k || conNome(l, b.chi)) continue; const x = m.get(k); if (x) { x.battute++; x.colore ||= b.colore; x.ritratto ??= b.ritratto; } else m.set(k, { nome: b.chi.trim(), colore: b.colore, ritratto: b.ritratto, battute: 1 }); }
  return [...m.values()].sort((a, b) => b.battute - a.battute);
}
/** Lo stesso progetto con nome, colore e ritratto del personaggio in ogni sua battuta. Null se non cambia niente. */
export function conPersonaggio(q: Progetto, prima: string, p: Personaggio): Progetto | null {
  let cambia = false; const x = comeParla(p), dentro = (e: Elemento): Elemento => {
    if (e.tipo === 'dialogo' && e.battute.some((b) => stessoNome(b.chi, prima))) { const battute = e.battute.map((b) => { if (!stessoNome(b.chi, prima)) return b; const n = { ...b, ...x }; if (n.chi !== b.chi || n.colore !== b.colore || n.ritratto !== b.ritratto) cambia = true; return n; }); return { ...e, battute }; }
    return e;
  };
  const pagine = q.pagine.map((g) => ({ ...g, elementi: g.elementi.map(dentro) })); return cambia ? { ...q, pagine } : null;
}
