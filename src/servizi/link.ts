// Link esterni (Ko-fi, Discord, GitHub). I valori di serie viaggiano con l'app; se la rete è permessa si legge links.json dal repository,
// così un indirizzo si cambia senza pubblicare una versione nuova.
import serie from '../../links.json' with { type: 'json' };

export const REPO = 'MashaUP/Life_is_Framed';
const GREZZO = `https://raw.githubusercontent.com/${REPO}/main`;

export type NomeLink = 'github' | 'discord' | 'kofi' | 'documentation' | 'changelog' | 'bugs' | 'ideas';
export interface Voce { url: string; enabled: boolean; label: string }
export interface Links { revision: number; links: Record<NomeLink, Voce> }

const HOST = ['github.com', 'discord.gg', 'discord.com', 'ko-fi.com', 'mashaup.github.io'];
const PROPRI: Partial<Record<string, readonly string[]>> = { github: ['github.com'], discord: ['discord.gg', 'discord.com'], kofi: ['ko-fi.com'] };

export const DI_SERIE: Links = { revision: serie.revision, links: serie.links };

export function urlValido(nome: string, url: unknown): url is string {
  if (typeof url !== 'string' || url.length > 300) return false;
  try { const u = new URL(url); return u.protocol === 'https:' && !u.username && (PROPRI[nome] ?? HOST).includes(u.hostname); } catch { return false; }
}

/** Ogni voce si controlla da sola: una sbagliata resta al valore di serie, le altre valgono lo stesso. */
export function convalida(x: unknown): Links {
  const o = x as { schemaVersion?: unknown; project?: unknown; revision?: unknown; links?: Record<string, Partial<Voce> | undefined> } | null, links = { ...DI_SERIE.links };
  if (!o || o.schemaVersion !== 1 || o.project !== 'life-is-framed' || !o.links || typeof o.links !== 'object') return DI_SERIE;
  for (const k of Object.keys(links) as NomeLink[]) { const v = o.links[k]; if (v && urlValido(k, v.url) && typeof v.enabled === 'boolean') links[k] = { url: v.url, enabled: v.enabled, label: typeof v.label === 'string' && v.label.length <= 60 ? v.label : links[k].label }; }
  return { revision: Number.isInteger(o.revision) ? (o.revision as number) : DI_SERIE.revision, links };
}

const CHIAVE = 'lif:links', OGNI = 12 * 3600_000;
let ora: Links = (() => { try { const s = JSON.parse(localStorage.getItem(CHIAVE) ?? 'null') as { dati?: unknown } | null; return s?.dati ? convalida(s.dati) : DI_SERIE; } catch { return DI_SERIE; } })();
const ascoltatori = new Set<() => void>();
export const linkOra = (): Links => ora;
export const quandoCambianoLink = (f: () => void): (() => void) => { ascoltatori.add(f); return () => { ascoltatori.delete(f); }; };

export async function prendiJson(nome: string): Promise<unknown> {
  const r = await fetch(`${GREZZO}/${nome}`, { credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(12_000) });
  if (r.status === 404) throw new Error('Non trovo il file sul repository: forse è privato o la versione non è ancora pubblicata.');
  if (r.status === 403 || r.status === 429) throw new Error('GitHub ha ricevuto troppe richieste da questa rete. Riprova tra qualche minuto.');
  if (!r.ok) throw new Error(`GitHub ha risposto ${r.status}. Riprova più tardi.`);
  return r.json();
}

/** Rilegge i link al massimo ogni dodici ore. Se la rete non c'è restano gli ultimi validi. */
export async function aggiornaLink(forza = false): Promise<void> {
  try {
    const s = JSON.parse(localStorage.getItem(CHIAVE) ?? 'null') as { quando?: number } | null;
    if (!forza && s?.quando && Date.now() - s.quando < OGNI) return;
    const dati = await prendiJson('links.json');
    ora = convalida(dati); localStorage.setItem(CHIAVE, JSON.stringify({ quando: Date.now(), dati }));
    for (const f of ascoltatori) f();
  } catch { /* niente rete: si tengono quelli che ci sono */ }
}
