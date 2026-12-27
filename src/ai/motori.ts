// I motori che scrivono. Sono tutti facoltativi: senza, l'assistente capisce le richieste con le parole chiave e propone testi già pronti.
// Ricevono solo testo: la richiesta e un elenco di fatti (nomi di cose, date, titoli). Le foto non partono mai, con nessuno di loro.
import { numero, t } from '../nucleo/lingue.ts';

export type IdMotore = 'browser' | 'ollama' | 'server';
export interface Impostazioni { motore: IdMotore | ''; /** Solo per Ollama. */ modello: string; /** Indirizzo di Ollama o del proprio server. */ indirizzo: string }
export interface Domanda { sistema: string; testo: string; /** Schema JSON della risposta. */ schema?: object; max?: number }
export interface Risposta { testo: string; modello: string; /** Unità di testo lette e scritte, se il motore le dice. */ entrata: number | null; uscita: number | null }
export interface Stato { pronto: boolean; /** Perché no, o che cosa succede al primo uso. */ nota: string; modelli?: string[] }
export interface Motore { id: IdMotore; nome: string; /** «esterno» = il testo esce dal dispositivo. */ dove: 'dispositivo' | 'esterno'; descrizione: string; stato: (i: Impostazioni) => Promise<Stato>; chiedi: (d: Domanda, i: Impostazioni, segnale: AbortSignal, avanti?: (s: string) => void) => Promise<Risposta> }

export const OLLAMA = 'http://localhost:11434';
const LIMITE = 90_000;
/** Il codice d'accesso al proprio server resta solo in questa finestra: chiusa la scheda, si riscrive. */
const CASSETTO = 'lif:codice-server';
export const codiceServer = (): string => { try { return sessionStorage.getItem(CASSETTO) ?? ''; } catch { return ''; } };
export const metteCodice = (c: string): void => { try { if (c) sessionStorage.setItem(CASSETTO, c); else sessionStorage.removeItem(CASSETTO); } catch { /* senza memoria di sessione si riscrive */ } };

/** Una richiesta con un tempo massimo e messaggi che dicono che cosa fare. */
async function rete(url: string, o: RequestInit, segnale: AbortSignal | null, nome: string, limite = LIMITE): Promise<unknown> {
  const c = new AbortController(), timer = setTimeout(() => c.abort(), limite), ferma = (): void => c.abort(); segnale?.addEventListener('abort', ferma, { once: true });
  try {
    const r = await fetch(url, { ...o, signal: c.signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' });
    if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? t('{1} non accetta la richiesta: controlla il codice d’accesso e l’indirizzo permesso.', nome) : r.status === 429 ? t('{1} chiede di aspettare: troppe richieste. Riprova tra un minuto.', nome) : r.status === 404 ? t('{1} risponde, ma non trova il modello o l’indirizzo.', nome) : t('{1} ha risposto con un errore ({2}).', nome, r.status));
    return await r.json();
  } catch (e) {
    if (segnale?.aborted) throw e;
    if (c.signal.aborted) throw new Error(t('{1} non ha risposto in {2} secondi.', nome, Math.round(limite / 1000)), { cause: e });
    if (e instanceof TypeError) throw new Error(t('Non riesco a raggiungere {1}. È acceso, e permette questo indirizzo?', nome), { cause: e });
    throw e;
  } finally { clearTimeout(timer); segnale?.removeEventListener('abort', ferma); }
}
const intero = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.round(v) : null);

// ── Il modello dentro il browser ────────────────────────────────────────────────────────────────────────────

interface Sessione { prompt: (s: string, o?: { responseConstraint?: object; signal?: AbortSignal }) => Promise<string>; destroy?: () => void; contextUsage?: number }
interface ModelloDelBrowser { availability: (o?: object) => Promise<string>; create: (o?: object) => Promise<Sessione> }
const delBrowser = (): ModelloDelBrowser | null => (globalThis as { LanguageModel?: ModelloDelBrowser }).LanguageModel ?? null;
/** Le lingue che Chrome dichiara di saper scrivere (documentazione di ottobre 2026). In italiano ci prova, ma senza promesse. */
const LINGUE_BROWSER: ReadonlySet<string> = new Set(['en', 'es', 'de', 'fr', 'ja']);
const opzioni = (): object => { const l = document.documentElement.lang; return LINGUE_BROWSER.has(l) ? { expectedInputs: [{ type: 'text', languages: ['en', l] }], expectedOutputs: [{ type: 'text', languages: [l] }] } : {}; };

const browser: Motore = {
  id: 'browser', nome: 'Il modello del browser', dove: 'dispositivo',
  descrizione: 'Chrome 148 o più recente, su un computer con abbastanza memoria, ha già dentro un modello che scrive. Gira qui: il testo non esce dal dispositivo.',
  stato: async () => {
    const m = delBrowser(); if (!m) return { pronto: false, nota: 'Questo browser non ha un modello suo.' };
    const s = await m.availability(opzioni()).catch(() => 'unavailable'), it = LINGUE_BROWSER.has(document.documentElement.lang) ? '' : ` ${t('Il browser non dichiara ancora questa lingua: qualche risposta può arrivare in inglese.')}`;
    return s === 'unavailable' ? { pronto: false, nota: 'Il browser ce l’avrebbe, ma non per questo dispositivo: servono spazio libero e una scheda video capace.' } : { pronto: true, nota: s === 'available' ? `${t('Pronto.')}${it}` : `${t('Al primo uso il browser scarica il suo modello: sono diversi gigabyte, meglio con una rete senza limiti.')}${it}` };
  },
  chiedi: async (d, _, segnale, avanti) => {
    const m = delBrowser(); if (!m) throw new Error(t('Questo browser non ha un modello suo.'));
    const s = await m.create({ ...opzioni(), initialPrompts: [{ role: 'system', content: d.sistema }], signal: segnale, monitor: (x: EventTarget) => x.addEventListener('downloadprogress', (e) => avanti?.(t('Il browser scarica il suo modello: {1}%', numero(Math.round(((e as Event & { loaded: number }).loaded || 0) * 100))))) });
    try { const testo = await s.prompt(d.testo, { ...(d.schema ? { responseConstraint: d.schema } : {}), signal: segnale }); return { testo, modello: 'browser', entrata: null, uscita: null }; } finally { s.destroy?.(); }
  },
};

// ── Ollama, sul proprio computer ────────────────────────────────────────────────────────────────────────────

const locale = (u: string): boolean => { try { const h = new URL(u).hostname; return h === 'localhost' || h === '127.0.0.1' || h === '[::1]'; } catch { return false; } };
const casa = (i: Impostazioni): string => (locale(i.indirizzo) ? i.indirizzo : OLLAMA).replace(/\/+$/, '');
const ollama: Motore = {
  id: 'ollama', nome: 'Ollama su questo computer', dove: 'dispositivo',
  descrizione: 'Un programma gratuito che fa girare modelli aperti sul tuo computer. L’app gli parla solo a questo indirizzo, che è il computer stesso.',
  stato: async (i) => {
    try { const r = (await rete(`${casa(i)}/api/tags`, {}, null, 'Ollama', 4000)) as { models?: { name?: unknown }[] }, modelli = (r.models ?? []).map((m) => m.name).filter((n): n is string => typeof n === 'string'); return modelli.length ? { pronto: true, nota: 'Pronto.', modelli } : { pronto: false, nota: 'Ollama è acceso ma non ha modelli: scaricane uno, per esempio con «ollama pull gemma3».', modelli }; } catch (e) { return { pronto: false, nota: (e as Error).message }; }
  },
  chiedi: async (d, i, segnale) => {
    const modello = i.modello || (await ollama.stato(i)).modelli?.[0]; if (!modello) throw new Error(t('Ollama non ha ancora modelli.'));
    const r = (await rete(`${casa(i)}/api/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: modello, stream: false, messages: [{ role: 'system', content: d.sistema }, { role: 'user', content: d.testo }], ...(d.schema ? { format: d.schema } : {}), options: { num_predict: d.max ?? 700 } }) }, segnale, 'Ollama')) as { message?: { content?: unknown }; prompt_eval_count?: unknown; eval_count?: unknown };
    if (typeof r.message?.content !== 'string') throw new Error(t('Ollama ha risposto in un modo che non capisco.'));
    return { testo: r.message.content, modello, entrata: intero(r.prompt_eval_count), uscita: intero(r.eval_count) };
  },
};

// ── Il proprio server ───────────────────────────────────────────────────────────────────────────────────────

/** Solo https, e solo indirizzi che le regole della pagina lasciano raggiungere (vedi REGOLE in vite.config.ts). */
export const indirizzoServer = (s: string): string | null => { try { const u = new URL(s.trim()); return u.protocol === 'https:' && !u.username && !u.password && (u.hostname.endsWith('.workers.dev') || u.hostname === 'workers.dev') ? `${u.origin}${u.pathname.replace(/\/+$/, '')}` : null; } catch { return null; } };
const server: Motore = {
  id: 'server', nome: 'Il tuo server', dove: 'esterno',
  descrizione: 'Un piccolo programma tuo su Cloudflare Workers, con la cartella «server» già pronta. La chiave del servizio resta lì: l’app conosce solo l’indirizzo e un codice che scegli tu.',
  stato: async (i) => { const u = indirizzoServer(i.indirizzo); if (!u) return { pronto: false, nota: 'Scrivi l’indirizzo del tuo server: comincia con https:// e finisce con workers.dev.' }; if (!codiceServer()) return { pronto: false, nota: 'Scrivi il codice d’accesso. Resta solo in questa finestra: chiusa la scheda, si riscrive.' }; try { const r = (await rete(u, { headers: { Authorization: `Bearer ${codiceServer()}` } }, null, t('Il tuo server'), 8000)) as { modello?: unknown }; return { pronto: true, nota: 'Pronto.', ...(typeof r.modello === 'string' ? { modelli: [r.modello] } : {}) }; } catch (e) { return { pronto: false, nota: (e as Error).message }; } },
  chiedi: async (d, i, segnale) => {
    const u = indirizzoServer(i.indirizzo); if (!u || !codiceServer()) throw new Error(t('Al tuo server mancano l’indirizzo o il codice d’accesso.'));
    const r = (await rete(u, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${codiceServer()}` }, body: JSON.stringify({ sistema: d.sistema, testo: d.testo, schema: d.schema, max: d.max ?? 700 }) }, segnale, t('Il tuo server'))) as { testo?: unknown; modello?: unknown; entrata?: unknown; uscita?: unknown };
    if (typeof r.testo !== 'string') throw new Error(t('Il tuo server ha risposto in un modo che non capisco.'));
    return { testo: r.testo, modello: typeof r.modello === 'string' ? r.modello.slice(0, 80) : '', entrata: intero(r.entrata), uscita: intero(r.uscita) };
  },
};

export const MOTORI: readonly Motore[] = [browser, ollama, server];
export const motore = (id: string): Motore | undefined => MOTORI.find((m) => m.id === id);

/** Il primo oggetto JSON nella risposta: alcuni modelli ci mettono intorno due parole o i segni del codice. */
export function leggiJson(s: string): unknown {
  const a = s.indexOf('{'); if (a < 0) return null;
  for (let b = s.lastIndexOf('}'); b > a; b = s.lastIndexOf('}', b - 1)) { try { return JSON.parse(s.slice(a, b + 1)) as unknown; } catch { /* prova un pezzo più corto */ } }
  return null;
}
