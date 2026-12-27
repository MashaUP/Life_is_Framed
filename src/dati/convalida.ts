// Controllo dei dati che arrivano da fuori (backup, progetti condivisi, pacchetti della Libreria). Ciò che manca prende il valore di partenza,
// ciò che ha un tipo sbagliato viene scartato: un file rovinato non deve mai rompere l'app né sostituire dati buoni.
import type { Elemento, Pagina, Progetto, TipoElemento, TipoProgetto, Tratto } from '../nucleo/tipi.ts';
import { SCHEMA_PROGETTO } from '../nucleo/tipi.ts';
import { creaAdesivo, creaCapitolo, creaConfronto, creaDialogo, creaDisegno, creaEtichetta, creaFoto, creaFreccia, creaFumetto, creaGlifo, creaHud, creaMirino, creaNota, creaOverlay, creaPagina, creaProgetto, creaPrompt, creaScelta, creaSoggetto, creaTesto, NOMI_EFFETTI, NOMI_HUD, NOMI_TIPO, temaDi } from '../nucleo/valori.ts';
import { nuovaVoce, nuovoLuogo, nuovoRicordo } from './ricordi.ts';
import type { NomeTabella, Tabelle } from './db.ts';
import { leggiFile } from './collezione.ts';
import type { TipoVoceLibreria, VoceLibreria } from './tipi-dati.ts';

type Oggetto = Record<string, unknown>;
const eOggetto = (v: unknown): v is Oggetto => !!v && typeof v === 'object' && !Array.isArray(v);
const VIETATE = new Set(['__proto__', 'constructor', 'prototype']);
/** Campi che possono essere vuoti (null) ma, se ci sono, contengono un nome o un identificativo. */
const SOLO_TESTO = new Set(['risorsa', 'maschera', 'soggetto', 'dietro', 'gruppo', 'disegno', 'miniatura', 'luogoId', 'giocoId', 'progettoId', 'madreId', 'copertina', 'filtro', 'riempi', 'verbo', 'icona', 'ritratto', 'prima', 'dopo']);

/** Unisce un dato sconosciuto a un modello buono: tiene i valori del tipo giusto, per gli altri usa quelli di partenza. */
export function completa<T>(base: T, v: unknown, giu = 0, nome = ''): T {
  if (giu > 14) return base;
  if ((base === null || base === undefined) && SOLO_TESTO.has(nome)) return (typeof v === 'string' ? v : base) as T;
  if (base === null || base === undefined) return (v === undefined || typeof v === 'function' ? base : v) as T;
  if (typeof base === 'number') return (typeof v === 'number' && Number.isFinite(v) ? v : base) as T;
  if (typeof base === 'string' || typeof base === 'boolean') return (typeof v === typeof base ? v : base) as T;
  if (Array.isArray(base)) return (Array.isArray(v) ? (base.length ? v.map((x) => completa(base[0] as unknown, x, giu + 1)) : v.filter((x) => x !== null && x !== undefined)) : base) as T;
  if (!eOggetto(v)) return base;
  const o: Oggetto = { ...(base as Oggetto) };
  for (const [k, x] of Object.entries(v)) if (!VIETATE.has(k)) o[k] = k in o ? completa(o[k], x, giu + 1, k) : x;
  return o as T;
}

const t = temaDi('gesso');
const PARTENZA: Record<TipoElemento, (x: Oggetto) => Elemento> = {
  foto: () => creaFoto(), soggetto: () => creaSoggetto(t, ''), prompt: () => creaPrompt(t), etichetta: () => creaEtichetta(t), testo: () => creaTesto(t), dialogo: () => creaDialogo(t), scelta: () => creaScelta(t), glifo: () => creaGlifo(t), adesivo: () => creaAdesivo(t), disegno: () => creaDisegno(), freccia: () => creaFreccia(t),
  nota: () => creaNota(t), fumetto: () => creaFumetto(), overlay: (x) => creaOverlay(typeof x.effetto === 'string' && Object.hasOwn(NOMI_EFFETTI, x.effetto) ? (x.effetto as 'grana') : 'grana'), hud: (x) => creaHud(t, typeof x.componente === 'string' && Object.hasOwn(NOMI_HUD, x.componente) ? (x.componente as 'avviso') : 'avviso'),
  capitolo: () => creaCapitolo(t, 'cinema'), mirino: () => creaMirino(1440, 1080), confronto: () => creaConfronto(t, 1000, 600),
};

export function elementoValido(x: unknown): Elemento | null {
  if (!eOggetto(x) || typeof x.tipo !== 'string' || !Object.hasOwn(PARTENZA, x.tipo)) return null;
  const b = PARTENZA[x.tipo as TipoElemento](x), e = completa(b, x);
  // Un tratto è una fila di numeri: x, y e pressione. Se la fila è rovinata il tratto si scarta intero.
  if (e.tipo === 'disegno') e.tratti = e.tratti.flatMap((q) => (eOggetto(q) && Array.isArray(q.punti) && q.punti.length > 2 && q.punti.length % 3 === 0 && q.punti.every((n) => typeof n === 'number' && Number.isFinite(n)) ? [completa({ strumento: 'penna', colore: '#ffffff', spessore: 6, opacita: 1, punti: [0] }, q) as Tratto] : []));
  return Number.isFinite(e.scala) && e.scala > 0 ? e : { ...e, scala: 1 };
}

export function paginaValida(x: unknown): Pagina | null {
  if (!eOggetto(x)) return null;
  const p = completa(creaPagina(), { ...x, elementi: [] }), el = Array.isArray(x.elementi) ? x.elementi.map(elementoValido).filter((e): e is Elemento => !!e) : [], ids = new Set(el.map((e) => e.id));
  return { ...p, w: Math.min(20000, Math.max(40, p.w)), h: Math.min(20000, Math.max(40, p.h)), elementi: el.map((e) => ({ ...e, soggetto: e.soggetto && ids.has(e.soggetto) ? e.soggetto : null, dietro: e.dietro && ids.has(e.dietro) ? e.dietro : null })) };
}

export function progettoValido(x: unknown): Progetto | null {
  if (!eOggetto(x) || typeof x.id !== 'string' || !x.id) return null;
  if (typeof x.schema === 'number' && x.schema > SCHEMA_PROGETTO) throw new Error('Questo progetto è stato creato con una versione più recente di Life is Framed: aggiorna l’app per aprirlo.');
  const p = completa(creaProgetto('scena'), { ...x, pagine: [] }), pagine = Array.isArray(x.pagine) ? x.pagine.map(paginaValida).filter((q): q is Pagina => !!q) : [];
  return { ...p, schema: SCHEMA_PROGETTO, tipo: Object.hasOwn(NOMI_TIPO, p.tipo) ? p.tipo : ('scena' as TipoProgetto), pagine: pagine.length ? pagine : [creaPagina()] };
}

const VOCI: Record<TipoVoceLibreria, (d: Oggetto) => unknown> = {
  adesivo: (d) => (typeof d.risorsa === 'string' && Number(d.w) > 0 && Number(d.h) > 0 ? d : null), font: (d) => (typeof d.risorsa === 'string' && typeof d.chiave === 'string' ? d : null), stile: (d) => d, preset: (d) => Object.fromEntries(Object.entries(completa(creaFoto().regolazioni, d)).filter(([k]) => k in d)),
  tema: (d) => completa(t, d), interazione: (d) => completa({ categoria: 'oggetto', nome: '', descrizione: '', azioni: creaPrompt(t).azioni, disposizione: 'croce', lingua: 'it', contorno: t.contorno, glifo: t.glifo }, d), raccolta: (d) => ({ voci: Array.isArray(d.voci) ? d.voci.filter((v) => typeof v === 'string') : [] }),
  modello: (d) => { const p = Array.isArray(d.pagine) ? d.pagine.map(paginaValida).filter((q): q is Pagina => !!q) : []; return p.length ? { ...d, pagine: p, tipoProgetto: typeof d.tipoProgetto === 'string' && Object.hasOwn(NOMI_TIPO, d.tipoProgetto) ? d.tipoProgetto : 'scena', tema: typeof d.tema === 'string' ? d.tema : 'gesso' } : null; },
  componente: (d) => { const e = Array.isArray(d.elementi) ? d.elementi.map(elementoValido).filter((q): q is Elemento => !!q) : []; return e.length ? { ...d, elementi: e } : null; },
  profilo: (d) => completa({ id: '', nome: '', w: 1080, h: 1080, adatta: 'contieni', colore: '#0e1428', formato: 'png', qualita: 92, personale: true }, d),
};
export function voceValida(x: unknown): VoceLibreria | null {
  if (!eOggetto(x) || typeof x.id !== 'string' || typeof x.tipo !== 'string' || !Object.hasOwn(VOCI, x.tipo) || !eOggetto(x.dati)) return null;
  const dati = VOCI[x.tipo as TipoVoceLibreria](x.dati), ora = Date.now();
  return dati ? ({ ...x, nome: typeof x.nome === 'string' && x.nome.trim() ? x.nome.slice(0, 120) : 'Senza nome', creato: Number(x.creato) || ora, modificato: Number(x.modificato) || ora, ...(x.tipo === 'modello' ? { miniatura: typeof x.miniatura === 'string' ? x.miniatura : null } : {}), dati } as VoceLibreria) : null;
}

/** Controlla tutte le righe di un backup, tabella per tabella. Le righe non valide vengono contate, non importate. */
export function righeValide(dati: Record<string, unknown>): { righe: Partial<{ [T in NomeTabella]: Tabelle[T][] }>; scartate: number } {
  let scartate = 0;
  const lista = (n: string): Oggetto[] => { const v = dati[n]; if (!Array.isArray(v)) return []; const ok = v.filter((x): x is Oggetto => eOggetto(x) && typeof x.id === 'string' && x.id !== ''); scartate += v.length - ok.length; return ok; };
  const passa = <T>(n: string, f: (x: Oggetto) => T | null): T[] => lista(n).flatMap((x) => { let r: T | null = null; try { r = f(x); } catch (e) { if (/versione più recente/.test((e as Error).message)) throw e; } if (r === null) { scartate++; return []; } return [r]; });
  const c = leggiFile({ format: 'life-is-framed-collezione', schema: 1, franchise: lista('franchise'), giochi: lista('giochi'), copie: lista('copie'), ricordi: lista('ricordiGioco') }); scartate += c.scartati.length;
  const versioni = passa('versioni', (x) => { const p = progettoValido(x.progetto); return p && typeof x.progettoId === 'string' ? { id: String(x.id), progettoId: x.progettoId, quando: Number(x.quando) || 0, progetto: p } : null; });
  const testo = (v: unknown): string => (typeof v === 'string' ? v : '');
  const righe: Partial<{ [T in NomeTabella]: Tabelle[T][] }> = {
    progetti: passa('progetti', progettoValido), versioni, diario: passa('diario', (x) => completa(nuovaVoce(), x)), ricordi: passa('ricordi', (x) => completa(nuovoRicordo(), x)), luoghi: passa('luoghi', (x) => completa(nuovoLuogo(), x)), franchise: c.file.franchise, giochi: c.file.giochi, copie: c.file.copie, ricordiGioco: c.file.ricordi, libreria: passa('libreria', voceValida),
    sfide: passa('sfide', (x) => (testo(x.titolo) ? { id: String(x.id), titolo: testo(x.titolo), descrizione: testo(x.descrizione), icona: testo(x.icona) || 'stella', personale: true } : null)), sfideFatte: passa('sfideFatte', (x) => ({ id: String(x.id), fatta: x.fatta === true, quando: Number(x.quando) || 0, progettoId: testo(x.progettoId) || null, note: testo(x.note) })), valori: passa('valori', (x) => ({ id: String(x.id), valore: x.valore })),
  };
  return { righe, scartate };
}
