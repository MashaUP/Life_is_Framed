// Controllo dei dati che arrivano da fuori (backup, progetti condivisi, pacchetti della Libreria). Ciò che manca prende il valore di partenza,
// ciò che ha un tipo sbagliato viene scartato: un file rovinato non deve mai rompere l'app né sostituire dati buoni.
import type { Elemento, Entrata, Foglio, MossaCamera, Pagina, ProfiloEsportazione, Progetto, Punto, Risorsa, Sfida, TipoElemento, TipoProgetto, TipoRisorsa, TracciaAudio, Tratto } from '../nucleo/tipi.ts';
import { SCHEMA_PROGETTO } from '../nucleo/tipi.ts';
import { creaAdesivo, creaCapitolo, creaConfronto, creaDialogo, creaDisegno, creaEtichetta, creaFoto, creaFreccia, creaFumetto, creaGlifo, creaHud, creaMirino, creaNota, creaOverlay, creaPagina, creaProgetto, creaPrompt, creaScelta, creaSoggetto, creaTesto, frecciaTasti, NOMI_EFFETTI, NOMI_HUD, NOMI_TIPO, regolazioniBase, temaDi } from '../nucleo/valori.ts';
import { trattiValidi } from '../nucleo/tratti.ts';
import { nuovaVoce, nuovoLuogo, nuovoRicordo } from './ricordi.ts';
import type { NomeTabella, Tabelle } from './db.ts';
import { leggiFile } from './collezione.ts';
import { FOGLI } from '../esporta/stampa.ts';
import type { StileCopiato, TipoVoceLibreria, VoceLibreria } from './tipi-dati.ts';

type Oggetto = Record<string, unknown>;
const eOggetto = (v: unknown): v is Oggetto => !!v && typeof v === 'object' && !Array.isArray(v);
const VIETATE = new Set(['__proto__', 'constructor', 'prototype']);
/** Campi che possono essere vuoti (null) ma, se ci sono, contengono un nome o un identificativo. */
const SOLO_TESTO = new Set(['risorsa', 'maschera', 'soggetto', 'dietro', 'gruppo', 'disegno', 'miniatura', 'luogoId', 'giocoId', 'progettoId', 'madreId', 'copertina', 'filtro', 'riempi', 'verbo', 'icona', 'ritratto', 'prima', 'dopo']);

/** Campi che nel modello hanno un nome, ma che possono anche essere vuoti: un'azione scritta a mano non ha un verbo, un'immagine importata non è un disegno. */
const ANCHE_VUOTI = new Set(['verbo', 'disegno']);
/** Unisce un dato sconosciuto a un modello buono: tiene i valori del tipo giusto, per gli altri usa quelli di partenza. */
export function completa<T>(base: T, v: unknown, giu = 0, nome = ''): T {
  if (giu > 14) return base;
  if (v === null && ANCHE_VUOTI.has(nome)) return null as T;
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

const fra = (v: unknown, min: number, max: number, base: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : base);
const etichette = (v: unknown): string[] => (Array.isArray(v) ? v.filter((g): g is string => typeof g === 'string' && !!g.trim()).map((g) => g.slice(0, 60)).slice(0, 60) : []);
const parole = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max) : '');
const una = <T extends string>(l: readonly T[], v: unknown): T | null => ((l as readonly unknown[]).includes(v) ? (v as T) : null);
const ENTRATE: readonly Entrata[] = ['sfuma', 'sale', 'cresce', 'scrive', 'disegna'], MOSSE: readonly MossaCamera[] = ['mano', 'ferma', 'avvicina', 'allontana', 'destra', 'sinistra', 'su', 'giu'], SUONI: readonly TracciaAudio['genere'][] = ['voce', 'effetto', 'musica', 'ambiente'];

const t = temaDi('gesso');
const PARTENZA: Record<TipoElemento, (x: Oggetto) => Elemento> = {
  foto: () => creaFoto(), soggetto: () => creaSoggetto(t, ''), prompt: () => creaPrompt(t), etichetta: () => creaEtichetta(t), testo: () => creaTesto(t), dialogo: () => creaDialogo(t), scelta: () => creaScelta(t), glifo: () => creaGlifo(t), adesivo: () => creaAdesivo(t), disegno: () => creaDisegno(), freccia: () => creaFreccia(t),
  nota: () => creaNota(t), fumetto: () => creaFumetto(), overlay: (x) => creaOverlay(typeof x.effetto === 'string' && Object.hasOwn(NOMI_EFFETTI, x.effetto) ? (x.effetto as 'grana') : 'grana'), hud: (x) => creaHud(t, typeof x.componente === 'string' && Object.hasOwn(NOMI_HUD, x.componente) ? (x.componente as 'avviso') : 'avviso'),
  capitolo: () => creaCapitolo(t, 'cinema'), mirino: () => creaMirino(1440, 1080), confronto: () => creaConfronto(t, 1000, 600),
};

const coloreBuono = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{3,8}$/i.test(v);
export function elementoValido(x: unknown): Elemento | null {
  if (!eOggetto(x) || typeof x.tipo !== 'string' || !Object.hasOwn(PARTENZA, x.tipo)) return null;
  const b = PARTENZA[x.tipo as TipoElemento](x), e = completa(b, x);
  // Un tratto è una fila di numeri: x, y e pressione. Se la fila è rovinata il tratto si scarta intero.
  if (e.tipo === 'disegno') e.tratti = e.tratti.flatMap((q) => (eOggetto(q) && Array.isArray(q.punti) && q.punti.length > 2 && q.punti.length % 3 === 0 && q.punti.every((n) => typeof n === 'number' && Number.isFinite(n)) ? [completa({ strumento: 'penna', colore: '#ffffff', spessore: 6, opacita: 1, punti: [0] }, q) as Tratto] : []));
  if (e.tipo === 'foto') { const q = x.prospettiva; delete e.prospettiva; if (eOggetto(q) && typeof q.per === 'string' && typeof q.da === 'string' && Array.isArray(q.angoli) && q.angoli.length === 4 && q.angoli.every((a) => eOggetto(a) && Number.isFinite(a.x) && Number.isFinite(a.y))) e.prospettiva = { per: q.per, da: q.da, w: fra(q.w, 1, 100_000, 1), h: fra(q.h, 1, 100_000, 1), stira: fra(q.stira, -1, 1, 0), angoli: (q.angoli as { x: number; y: number }[]).map((a) => ({ x: fra(a.x, 0, 1, 0), y: fra(a.y, 0, 1, 0) })) as [Punto, Punto, Punto, Punto] }; }
  if (e.tipo === 'foto') { const q = x.cambio; delete e.cambio; if (eOggetto(q) && eOggetto(q.verso)) e.cambio = { verso: completa(regolazioniBase(), q.verso), dopo: fra(q.dopo, 0, 3600, 1), durata: fra(q.durata, 0.05, 600, 3) }; }
  if (e.tipo === 'soggetto') e.contorno.tratti = trattiValidi(e.contorno.tratti);
  if (e.tipo === 'confronto' && e.scorre !== true) delete e.scorre;
  if (e.tipo === 'adesivo' && !coloreBuono(e.tinta)) delete e.tinta;
  if (e.tipo === 'prompt') { const v = x.punta; delete e.punta; if (eOggetto(x.freccia)) e.freccia = completa(frecciaTasti(t), x.freccia); else delete e.freccia; if (e.freccia && eOggetto(v) && Number.isFinite(v.x) && Number.isFinite(v.y)) e.punta = { x: v.x as number, y: v.y as number }; const q = una(['nessuno', 'spenti', 'chiari'] as const, e.altriTasti); if (q) e.altriTasti = q; else delete e.altriTasti; }
  // Un'opzione può non avere un tasto: senza tasto resta senza tasto, invece di prendere quello di partenza
  if (e.tipo === 'scelta') { const righe = Array.isArray(x.opzioni) ? (x.opzioni as unknown[]) : []; e.opzioni = e.opzioni.map(({ esito, ...o }, i) => { const q = una(['si', 'no'] as const, esito), r = righe[i], v = eOggetto(r) && r.glifo === null ? { ...o, glifo: null } : o; return q ? { ...v, esito: q } : v; }); for (const k of ['coloreSi', 'coloreNo'] as const) if (!coloreBuono(e[k])) delete e[k]; }
  if (e.tipo === 'freccia' || e.tipo === 'etichetta') { const f = e.tipo === 'freccia' ? e.stile : e.freccia, q = una(['arco', 'onda', 'ricciolo', 'gomito', 'uncino'] as const, f.forma); if (q) f.forma = q; else delete f.forma; if (f.gesso !== true) delete f.gesso; }
  // Quando compare e quando sparisce, dentro una storia
  delete e.entrata; delete e.uscita; const come = eOggetto(x.entrata) ? una(ENTRATE, x.entrata.come) : null;
  if (come) e.entrata = { come, dopo: fra((x.entrata as Oggetto).dopo, 0, 3600, 0) }; if (eOggetto(x.uscita)) e.uscita = { dopo: fra(x.uscita.dopo, 0, 3600, 4) };
  return Number.isFinite(e.scala) && e.scala > 0 ? e : { ...e, scala: 1 };
}

/** Un suono della storia: senza un file a cui riferirsi non serve. */
function traccia(x: unknown, scene: ReadonlySet<string>): TracciaAudio | null {
  if (!eOggetto(x) || typeof x.id !== 'string' || !x.id || typeof x.risorsa !== 'string' || !/^audio-[a-z0-9-]{6,}$/.test(x.risorsa) || (typeof x.scena === 'string' && !scene.has(x.scena))) return null;
  return { id: x.id, risorsa: x.risorsa, nome: parole(x.nome, 120), genere: una(SUONI, x.genere) ?? 'effetto', scena: typeof x.scena === 'string' ? x.scena : null, inizio: fra(x.inizio, 0, 36000, 0), taglio: fra(x.taglio, 0, 36000, 0), durata: fra(x.durata, 0.05, 36000, 5), volume: fra(x.volume, 0, 2, 1), entra: fra(x.entra, 0, 60, 0), esce: fra(x.esce, 0, 60, 0), ripeti: x.ripeti === true };
}

const TIPI_RISORSA: readonly TipoRisorsa[] = ['audio', 'foto', 'maschera', 'adesivo', 'miniatura', 'font', 'copertina', 'istantanea'];
/** La scheda di una foto o di un suono che arriva da un file. I byte li controlla chi li apre. */
export function risorsaValida(x: unknown): Omit<Risorsa, 'blob' | 'mini'> | null {
  if (!eOggetto(x) || typeof x.id !== 'string' || !/^[a-z]+-[a-z0-9-]{6,}$/.test(x.id)) return null;
  const tipo = una(TIPI_RISORSA, x.tipo); if (!tipo) return null;
  // Solo immagini, suoni, caratteri e maschere: niente che un browser possa eseguire
  const mime = parole(x.mime, 80).toLowerCase(), buono = tipo === 'audio' ? /^(audio|video)\/[\w.+-]+(;.*)?$/.test(mime) : tipo === 'maschera' ? mime === 'application/x-lfm' : tipo === 'font' ? /^(font\/[\w.+-]+|application\/(x-)?font-[\w.+-]+|application\/octet-stream|)$/.test(mime) : /^image\/(?!svg)[\w.+-]+$/.test(mime);
  if (!buono) return null;
  return { id: x.id, tipo, nome: parole(x.nome, 160), mime, w: fra(x.w, 0, 100_000, 0), h: fra(x.h, 0, 100_000, 0), byte: fra(x.byte, 0, 2 ** 40, 0), creato: fra(x.creato, 0, 1e14, Date.now()), scatto: parole(x.scatto, 40),
    ...(typeof x.secondi === 'number' ? { secondi: fra(x.secondi, 0, 36000, 0) } : {}), ...(typeof x.ricetta === 'string' && /^[a-z]{3,20}\/\d{1,6}$/.test(x.ricetta) ? { ricetta: x.ricetta } : {}), ...(Array.isArray(x.tag) ? { tag: etichette(x.tag) } : {}), ...(typeof x.descrizione === 'string' ? { descrizione: parole(x.descrizione, 2000) } : {}), ...(x.preferita === true ? { preferita: true } : {}), ...(x.tieni === true ? { tieni: true } : {}) };
}

export function paginaValida(x: unknown): Pagina | null {
  if (!eOggetto(x)) return null;
  const p = completa(creaPagina(), { ...x, elementi: [] }), el = Array.isArray(x.elementi) ? x.elementi.map(elementoValido).filter((e): e is Elemento => !!e) : [], ids = new Set(el.map((e) => e.id));
  if (p.fermi !== true) delete p.fermi; if (p.rigidi !== true) delete p.rigidi; delete p.camera; delete p.capitolo; const mossa = eOggetto(x.camera) ? una(MOSSE, x.camera.come) : null;
  if (mossa) p.camera = { come: mossa, quanto: fra((x.camera as Oggetto).quanto, 0, 60, 14) }; if (eOggetto(x.capitolo)) p.capitolo = { titolo: parole(x.capitolo.titolo, 120), descrizione: parole(x.capitolo.descrizione, 800) };
  return { ...p, w: Math.min(20000, Math.max(40, p.w)), h: Math.min(20000, Math.max(40, p.h)), elementi: el.map((e) => ({ ...e, soggetto: e.soggetto && ids.has(e.soggetto) ? e.soggetto : null, dietro: e.dietro && ids.has(e.dietro) ? e.dietro : null })) };
}

function sfidaValida(x: unknown): Sfida | null { return eOggetto(x) && typeof x.id === 'string' && x.id && (x.ruolo === 'mia' || x.ruolo === 'ricevuta' || x.ruolo === 'risposta') ? { id: x.id.slice(0, 60), ruolo: x.ruolo, chi: parole(x.chi, 40).trim(), ...(typeof x.da === 'string' && x.da.trim() ? { da: parole(x.da, 40).trim() } : {}), messaggio: parole(x.messaggio, 200).trim() } : null; }
export function progettoValido(x: unknown): Progetto | null {
  if (!eOggetto(x) || typeof x.id !== 'string' || !x.id) return null;
  if (typeof x.schema === 'number' && x.schema > SCHEMA_PROGETTO) throw new Error('Questo progetto è stato creato con una versione più recente di Life is Framed: aggiorna l’app per aprirlo.');
  const p = completa(creaProgetto('scena'), { ...x, pagine: [] }), pagine = Array.isArray(x.pagine) ? x.pagine.map(paginaValida).filter((q): q is Pagina => !!q) : [];
  const scene = new Set(pagine.map((q) => q.id)), suoni = Array.isArray(x.audio) ? x.audio.map((a) => traccia(a, scene)).filter((a): a is TracciaAudio => !!a).slice(0, 200) : []; delete p.audio; if (suoni.length) p.audio = suoni; const cartella = parole(x.cartella, 60).trim(); if (cartella) p.cartella = cartella; else delete p.cartella; const sfida = sfidaValida(x.sfida); if (sfida) p.sfida = sfida; else delete p.sfida;
  // Una scelta porta solo a scene che esistono
  const unite = pagine.map(({ poi, ...q }) => ({ ...q, ...(typeof poi === 'string' && (poi === 'fine' || (scene.has(poi) && poi !== q.id)) ? { poi } : {}), elementi: q.elementi.map((e) => (e.tipo === 'scelta' && e.opzioni.some((o) => o.vai && !scene.has(o.vai)) ? { ...e, opzioni: e.opzioni.map((o) => (o.vai && !scene.has(o.vai) ? { ...o, vai: null } : o)) } : e)) }));
  return { ...p, schema: SCHEMA_PROGETTO, tipo: Object.hasOwn(NOMI_TIPO, p.tipo) ? p.tipo : ('scena' as TipoProgetto), pagine: unite.length ? unite : [creaPagina()] };
}

/** Uno stile copiato: di ogni parte si tiene solo la forma nota. Le proprietà di un tipo di elemento passano dallo stesso controllo dell'elemento intero. */
function stileValido(d: Oggetto): StileCopiato | null {
  const r: StileCopiato = {}, p = creaPrompt(t), q = creaEtichetta(t), f = creaFoto(), se = <K extends keyof StileCopiato>(k: K, base: NonNullable<StileCopiato[K]>): void => { if (eOggetto(d[k])) r[k] = completa(base, d[k]); };
  se('contorno', t.contorno); se('testo', q.stile); se('testo2', q.stile); se('glifo', t.glifo); se('freccia', t.freccia); se('regolazioni', f.regolazioni); se('cornice', f.cornice);
  se('prompt', { disposizione: p.disposizione, fondo: p.fondo, coloreFondo: p.coloreFondo, distanza: p.distanza }); se('etichetta', { fondo: q.fondo, coloreFondo: q.coloreFondo, sottolinea: q.sottolinea });
  const a = d.aspetto; if (eOggetto(a) && eOggetto(a.valori)) { const v = a.valori, e = elementoValido({ ...v, tipo: a.tipo }) as unknown as Oggetto | null; if (e) r.aspetto = { tipo: a.tipo as TipoElemento, valori: Object.fromEntries(Object.keys(v).filter((k) => k in e && k !== 'id' && k !== 'tipo').map((k) => [k, e[k]])) }; }
  if (eOggetto(d.trasforma)) r.trasforma = { rot: fra(d.trasforma.rot, -3600, 3600, 0), scala: fra(d.trasforma.scala, 0.01, 100, 1), opacita: fra(d.trasforma.opacita, 0, 1, 1) };
  return Object.keys(r).length ? r : null;
}

const VOCI: Record<TipoVoceLibreria, (d: Oggetto) => unknown> = {
  adesivo: (d) => (typeof d.risorsa === 'string' && Number(d.w) > 0 && Number(d.h) > 0 ? { ...d, w: Number(d.w), h: Number(d.h) } : null), font: (d) => (typeof d.risorsa === 'string' && typeof d.chiave === 'string' ? d : null), stile: stileValido, preset: (d) => Object.fromEntries(Object.entries(completa(creaFoto().regolazioni, d)).filter(([k]) => k in d)),
  tema: (d) => completa(t, d), interazione: (d) => completa({ categoria: 'oggetto', nome: '', descrizione: '', azioni: creaPrompt(t).azioni, disposizione: 'croce', lingua: 'it', contorno: t.contorno, glifo: t.glifo }, d), raccolta: (d) => ({ voci: Array.isArray(d.voci) ? d.voci.filter((v) => typeof v === 'string') : [] }),
  modello: (d) => { const p = Array.isArray(d.pagine) ? d.pagine.map(paginaValida).filter((q): q is Pagina => !!q) : []; return p.length ? { ...d, pagine: p, tipoProgetto: typeof d.tipoProgetto === 'string' && Object.hasOwn(NOMI_TIPO, d.tipoProgetto) ? d.tipoProgetto : 'scena', tema: typeof d.tema === 'string' ? d.tema : 'gesso' } : null; },
  componente: (d) => { const e = Array.isArray(d.elementi) ? d.elementi.map(elementoValido).filter((q): q is Elemento => !!q) : []; return e.length ? { ...d, elementi: e } : null; },
  profilo: (d) => { const p = completa<ProfiloEsportazione>({ id: '', nome: '', w: 1080, h: 1080, adatta: 'contieni', colore: '#0e1428', formato: 'png', qualita: 92, personale: true }, d), s = d.stampa, foglio = eOggetto(s) ? una(Object.keys(FOGLI) as Foglio[], s.foglio) : null; delete p.stampa; if (foglio) p.stampa = { foglio, punti: fra((s as Oggetto).punti, 72, 600, 300), margine: fra((s as Oggetto).margine, 0, 60, 0) }; return p; },
};
export function voceValida(x: unknown): VoceLibreria | null {
  if (!eOggetto(x) || typeof x.id !== 'string' || typeof x.tipo !== 'string' || !Object.hasOwn(VOCI, x.tipo) || !eOggetto(x.dati)) return null;
  const dati = VOCI[x.tipo as TipoVoceLibreria](x.dati), ora = Date.now();
  return dati ? ({ ...x, nome: typeof x.nome === 'string' && x.nome.trim() ? x.nome.slice(0, 120) : 'Senza nome', creato: Number(x.creato) || ora, modificato: Number(x.modificato) || ora, ...(x.tipo === 'modello' ? { miniatura: typeof x.miniatura === 'string' ? x.miniatura : null } : {}), ...('tag' in x ? { tag: etichette(x.tag) } : {}), ...('preferita' in x ? { preferita: x.preferita === true } : {}), dati } as VoceLibreria) : null;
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
    progetti: passa('progetti', progettoValido), versioni, diario: passa('diario', (x) => completa(nuovaVoce(), x)), ricordi: passa('ricordi', (x) => completa(nuovoRicordo(), x)), luoghi: passa('luoghi', (x) => { const l = completa(nuovoLuogo(), x); return { ...l, visite: (Array.isArray(l.visite) ? l.visite : []).filter((d): d is string => typeof d === 'string' && /^\d{4}(-\d{2}(-\d{2})?)?$/.test(d)).slice(0, 400) }; }), franchise: c.file.franchise, giochi: c.file.giochi, copie: c.file.copie, ricordiGioco: c.file.ricordi, libreria: passa('libreria', voceValida),
    sfide: passa('sfide', (x) => (testo(x.titolo) ? { id: String(x.id), titolo: testo(x.titolo), descrizione: testo(x.descrizione), icona: testo(x.icona) || 'stella', personale: true } : null)), sfideFatte: passa('sfideFatte', (x) => ({ id: String(x.id), fatta: x.fatta === true, quando: Number(x.quando) || 0, progettoId: testo(x.progettoId) || null, note: testo(x.note) })), valori: passa('valori', (x) => ({ id: String(x.id), valore: x.valore })),
  };
  return { righe, scartate };
}
