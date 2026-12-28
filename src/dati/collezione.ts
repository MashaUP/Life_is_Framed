// Regole della Collezione: possesso e progresso sono due cose separate. Funzioni pure, provate in tests/unita.
import { CATALOGO, FRANCHISE_BASE, VERSIONE_CATALOGO } from '../modelli/catalogo.ts';
import { nuovoId } from '../nucleo/id.ts';
import type { Copia, Formato, Franchise, Gioco, Progresso, RicordoGioco, StatoGioco, TipoVoce } from './tipi-dati.ts';
import { linguaApp } from '../nucleo/lingue.ts';

export const NOMI_STATO: Record<StatoGioco, string> = {
  'non-iniziato': 'Non iniziato', 'in-corso': 'In corso', giocato: 'Giocato', completato: 'Completato', 'completato-100': 'Completato al 100%', abbandonato: 'Abbandonato', 'in-pausa': 'In pausa',
};
export const NOMI_VOCE: Record<TipoVoce, string> = { principale: 'Gioco principale', prequel: 'Prequel', spinoff: 'Spin-off', espansione: 'Espansione', raccolta: 'Raccolta', remaster: 'Remaster', altro: 'Altro' };

export const progressoVuoto = (): Progresso => ({ stato: 'non-iniziato', inizio: '', fine: '', ultima: '', note: '' });

export const nuovoGioco = (franchiseId: string, x: Partial<Gioco> = {}): Gioco => {
  const ora = Date.now();
  return { id: nuovoId('gioco'), franchiseId, titolo: '', tipo: 'principale', madreId: null, uscita: '', descrizione: '', sviluppatore: '', editore: '', piattaforme: [], copertina: null, categorie: [], campi: [], progresso: progressoVuoto(), voto: 0, recensione: '', note: '', personaggi: [], luoghi: [], momenti: [], foto: [], schermate: [], desiderato: false, vuoleGiocare: false, predefinito: null, creato: ora, modificato: ora, ...x };
};
export const nuovaCopia = (giocoId: string, x: Partial<Copia> = {}): Copia => { const ora = Date.now(); return { id: nuovoId('copia'), giocoId, formato: 'digitale', piattaforma: 'PC', negozio: '', edizione: 'Standard', acquisto: '', prezzo: null, valuta: 'EUR', note: '', creato: ora, modificato: ora, ...x }; };

// ── Possesso ────────────────────────────────────────────────────────────────────────────────────────────────

export type Possesso = 'fisico' | 'digitale' | 'piu-formati' | 'desiderato' | 'non-posseduto';
export const NOMI_POSSESSO: Record<Possesso, string> = { fisico: 'Copia fisica', digitale: 'Copia digitale', 'piu-formati': 'Più formati', desiderato: 'Nei desideri', 'non-posseduto': 'Non posseduto' };

export function possesso(g: Pick<Gioco, 'desiderato'>, copie: readonly Copia[]): Possesso {
  const f = new Set<Formato>(copie.map((c) => c.formato));
  return f.size > 1 ? 'piu-formati' : f.has('fisico') ? 'fisico' : f.has('digitale') ? 'digitale' : g.desiderato ? 'desiderato' : 'non-posseduto';
}

/** Giocato vuol dire che la partita è cominciata, anche se poi è stata lasciata o messa in pausa. */
export const eGiocato = (s: StatoGioco): boolean => s !== 'non-iniziato';
export const eCompletato = (s: StatoGioco): boolean => s === 'completato' || s === 'completato-100';

// ── Statistiche ─────────────────────────────────────────────────────────────────────────────────────────────

export interface Statistiche {
  voci: number; posseduti: number; nonPosseduti: number; giocati: number; completati: number; nonIniziati: number; inCorso: number; desiderati: number; copieFisiche: number; copieDigitali: number;
  piattaforme: { nome: string; quante: number }[]; votoMedio: number | null; votati: number; perStato: { stato: StatoGioco; quanti: number }[]; spesa: { valuta: string; totale: number; copie: number }[];
  /** Posseduti e mai cominciati. */ arretrati: Gioco[]; /** Quanti giochi per ogni stella piena, da 5 a 1. */ perVoto: { stelle: number; giochi: Gioco[] }[];
  perSerie: { id: string; voci: number; posseduti: number; completati: number; voto: number | null; giochi: Gioco[] }[]; /** Dal primo anno all'ultimo, senza buchi. */ perAnno: { anno: number; presi: Gioco[]; finiti: Gioco[] }[];
}

/** L'anno in cui un gioco è entrato in casa: la prima copia comprata. Senza date non si tira a indovinare. */
const annoPreso = (copie: readonly Copia[]): number => { const a = copie.map((c) => Number(c.acquisto.slice(0, 4))).filter((n) => n > 1970); return a.length ? Math.min(...a) : 0; };
function anni(giochi: readonly Gioco[], per: ReadonlyMap<string, readonly Copia[]>): Statistiche['perAnno'] {
  const m = new Map<number, { presi: Gioco[]; finiti: Gioco[] }>(), di = (a: number): { presi: Gioco[]; finiti: Gioco[] } => { let v = m.get(a); if (!v) { v = { presi: [], finiti: [] }; m.set(a, v); } return v; };
  for (const g of giochi) { const a = annoPreso(per.get(g.id) ?? []), f = eCompletato(g.progresso.stato) ? Number(g.progresso.fine.slice(0, 4)) : 0; if (a) di(a).presi.push(g); if (f > 1970) di(f).finiti.push(g); }
  if (!m.size) return []; const fine = Math.max(...m.keys()), inizio = Math.max(Math.min(...m.keys()), fine - 19); return Array.from({ length: fine - inizio + 1 }, (_, i) => ({ anno: inizio + i, ...(m.get(inizio + i) ?? { presi: [], finiti: [] }) }));
}

export function statistiche(giochi: readonly Gioco[], copie: readonly Copia[]): Statistiche {
  const per = copiePerGioco(copie), miei = giochi.filter((g) => (per.get(g.id) ?? []).length > 0), ids = new Set(giochi.map((g) => g.id)), mie = copie.filter((c) => ids.has(c.giocoId)), votati = giochi.filter((g) => g.voto > 0);
  const conta = <K extends string>(x: readonly K[]): Map<K, number> => { const m = new Map<K, number>(); for (const k of x) m.set(k, (m.get(k) ?? 0) + 1); return m; };
  const spesa = new Map<string, { totale: number; copie: number }>();
  for (const c of mie) if (c.prezzo !== null) { const s = spesa.get(c.valuta) ?? { totale: 0, copie: 0 }; s.totale += c.prezzo; s.copie++; spesa.set(c.valuta, s); }
  const stati = conta(giochi.map((g) => g.progresso.stato));
  return {
    voci: giochi.length, posseduti: miei.length, nonPosseduti: giochi.length - miei.length, giocati: giochi.filter((g) => eGiocato(g.progresso.stato)).length, completati: giochi.filter((g) => eCompletato(g.progresso.stato)).length,
    nonIniziati: stati.get('non-iniziato') ?? 0, inCorso: stati.get('in-corso') ?? 0, desiderati: giochi.filter((g) => g.desiderato).length, copieFisiche: mie.filter((c) => c.formato === 'fisico').length, copieDigitali: mie.filter((c) => c.formato === 'digitale').length,
    piattaforme: [...conta(mie.map((c) => c.piattaforma || 'Altro'))].map(([nome, quante]) => ({ nome, quante })).sort((a, b) => b.quante - a.quante || a.nome.localeCompare(b.nome)),
    votoMedio: votati.length ? votati.reduce((s, g) => s + g.voto, 0) / votati.length : null, votati: votati.length,
    perStato: (Object.keys(NOMI_STATO) as StatoGioco[]).map((stato) => ({ stato, quanti: stati.get(stato) ?? 0 })),
    spesa: [...spesa].map(([valuta, s]) => ({ valuta, ...s })),
    arretrati: miei.filter((g) => !eGiocato(g.progresso.stato)), perVoto: [5, 4, 3, 2, 1].map((stelle) => ({ stelle, giochi: votati.filter((g) => Math.max(1, Math.floor(g.voto)) === stelle) })), perAnno: anni(giochi, per),
    perSerie: [...new Set(giochi.map((g) => g.franchiseId))].map((id) => { const l = giochi.filter((g) => g.franchiseId === id), v = l.filter((g) => g.voto > 0); return { id, giochi: l, voci: l.length, posseduti: l.filter((g) => (per.get(g.id) ?? []).length > 0).length, completati: l.filter((g) => eCompletato(g.progresso.stato)).length, voto: v.length ? v.reduce((a, g) => a + g.voto, 0) / v.length : null }; }).sort((a, b) => b.posseduti - a.posseduti || (b.voto ?? 0) - (a.voto ?? 0) || b.voci - a.voci),
  };
}

export function copiePerGioco(copie: readonly Copia[]): Map<string, Copia[]> { const m = new Map<string, Copia[]>(); for (const c of copie) { const l = m.get(c.giocoId); if (l) l.push(c); else m.set(c.giocoId, [c]); } return m; }

// ── Filtri e ordine ─────────────────────────────────────────────────────────────────────────────────────────

export interface Filtri { testo: string; possesso: '' | 'posseduti' | 'non-posseduti'; stato: '' | 'giocati' | 'completati' | 'in-corso' | 'non-iniziati' | 'abbandonati' | 'in-pausa'; formato: '' | Formato; desideri: boolean; daGiocare: boolean; piattaforma: string; edizione: string; voto: number; franchise: string; categoria: string }
export const FILTRI_VUOTI: Filtri = { testo: '', possesso: '', stato: '', formato: '', desideri: false, daGiocare: false, piattaforma: '', edizione: '', voto: 0, franchise: '', categoria: '' };
export const filtriAttivi = (f: Filtri): number => (Object.keys(FILTRI_VUOTI) as (keyof Filtri)[]).filter((k) => k !== 'testo' && f[k] !== FILTRI_VUOTI[k]).length;

const piatto = (s: string): string => s.toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export function filtra(giochi: readonly Gioco[], copie: readonly Copia[], f: Filtri): Gioco[] {
  const per = copiePerGioco(copie), t = piatto(f.testo.trim());
  return giochi.filter((g) => {
    const c = per.get(g.id) ?? [], s = g.progresso.stato;
    if (t && !piatto([g.titolo, g.sviluppatore, ...g.categorie, ...g.personaggi, ...g.luoghi].join(' ')).includes(t)) return false;
    if (f.possesso === 'posseduti' ? !c.length : f.possesso === 'non-posseduti' ? c.length > 0 : false) return false;
    if (f.stato && !{ giocati: eGiocato(s), completati: eCompletato(s), 'in-corso': s === 'in-corso', 'non-iniziati': s === 'non-iniziato', abbandonati: s === 'abbandonato', 'in-pausa': s === 'in-pausa' }[f.stato]) return false;
    if (f.formato && !c.some((x) => x.formato === f.formato)) return false;
    if (f.desideri && !g.desiderato) return false;
    if (f.daGiocare && !g.vuoleGiocare) return false;
    if (f.piattaforma && !(c.length ? c.some((x) => x.piattaforma === f.piattaforma) : g.piattaforme.includes(f.piattaforma))) return false;
    if (f.edizione && !c.some((x) => x.edizione === f.edizione)) return false;
    if (f.voto && g.voto < f.voto) return false;
    if (f.franchise && g.franchiseId !== f.franchise) return false;
    return !(f.categoria && !g.categorie.includes(f.categoria));
  });
}

export type Ordine = 'titolo' | 'uscita' | 'acquisto' | 'completamento' | 'voto' | 'modifica';
export const NOMI_ORDINE: Record<Ordine, string> = { uscita: 'Data di uscita', titolo: 'Titolo', acquisto: 'Data di acquisto', completamento: 'Data di completamento', voto: 'Voto', modifica: 'Modificati di recente' };

export function ordina(giochi: readonly Gioco[], copie: readonly Copia[], o: Ordine, crescente: boolean): Gioco[] {
  const per = copiePerGioco(copie), acquisto = (g: Gioco): string => (per.get(g.id) ?? []).map((c) => c.acquisto).filter(Boolean).sort()[0] ?? '';
  const chiave: Record<Ordine, (g: Gioco) => string | number> = { titolo: (g) => piatto(g.titolo), uscita: (g) => g.uscita, acquisto, completamento: (g) => g.progresso.fine, voto: (g) => g.voto, modifica: (g) => g.modificato };
  const v = chiave[o], segno = crescente ? 1 : -1;
  return [...giochi].sort((a, b) => {
    const x = v(a), y = v(b), vx = x === '' || x === 0, vy = y === '' || y === 0;
    if (vx !== vy) return vx ? 1 : -1; // chi non ha il dato va in fondo, in entrambi i versi
    return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), linguaApp(), { numeric: true })) * segno || piatto(a.titolo).localeCompare(piatto(b.titolo), linguaApp());
  });
}

/** I modi di dividere la Collezione in gruppi. */
export type Gruppi = 'serie' | 'stato' | 'piattaforma' | 'niente';
export const NOMI_GRUPPI: Record<Gruppi, string> = { serie: 'Per serie', stato: 'Per partita', piattaforma: 'Per piattaforma', niente: 'Tutti insieme' };
const PRIMA_GLI_STATI: readonly StatoGioco[] = ['in-corso', 'in-pausa', 'non-iniziato', 'giocato', 'completato', 'completato-100', 'abbandonato'];
export interface GruppoGiochi { chiave: string; nome: string; colore?: string; l: Gioco[] }
/** Divide un elenco già ordinato, tenendo l'ordine dentro ogni gruppo. Chi ha copie su due piattaforme sta in tutte e due. */
export function raggruppa(l: readonly Gioco[], per: Gruppi, copie: readonly Copia[], serie: readonly Franchise[]): GruppoGiochi[] {
  if (per === 'niente') return [{ chiave: 'tutti', nome: '', l: [...l] }];
  if (per === 'serie') return [...serie.map((f) => ({ chiave: f.id, nome: f.nome, colore: f.colore, l: l.filter((g) => g.franchiseId === f.id) })), { chiave: 'senza', nome: 'Senza serie', l: l.filter((g) => !serie.some((f) => f.id === g.franchiseId)) }].filter((x) => x.l.length);
  if (per === 'stato') return PRIMA_GLI_STATI.map((k) => ({ chiave: k, nome: NOMI_STATO[k], l: l.filter((g) => g.progresso.stato === k) })).filter((x) => x.l.length);
  const di = copiePerGioco(copie), piattaforme = new Map<string, Gioco[]>(), senza = l.filter((g) => !di.get(g.id)?.length); for (const g of l) for (const p of new Set((di.get(g.id) ?? []).map((c) => c.piattaforma))) piattaforme.set(p, [...(piattaforme.get(p) ?? []), g]);
  return [...[...piattaforme].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0])).map(([nome, q]) => ({ chiave: `p-${nome}`, nome: nome || 'Altro', l: q })), { chiave: 'desideri', nome: NOMI_POSSESSO.desiderato, l: senza.filter((g) => g.desiderato) }, { chiave: 'nessuna', nome: NOMI_POSSESSO['non-posseduto'], l: senza.filter((g) => !g.desiderato) }].filter((x) => x.l.length);
}

// ── Catalogo iniziale ───────────────────────────────────────────────────────────────────────────────────────

/**
 * Voci del catalogo che mancano. Gli id sono fissi: due schede aperte insieme, o due dispositivi, creano la stessa scheda e non un doppione.
 * Chi ha tolto un gioco a mano non se lo ritrova: si aggiungono solo le voci più nuove della versione già vista.
 */
export function semina(franchise: readonly Franchise[], giochi: readonly Gioco[], vista: number): { franchise: Franchise[]; giochi: Gioco[]; versione: number } {
  if (vista >= VERSIONE_CATALOGO) return { franchise: [], giochi: [], versione: vista };
  const ora = Date.now(), nuovi: Gioco[] = [], fr = franchise.find((x) => x.predefinito === FRANCHISE_BASE.chiave), f: Franchise = fr ?? { id: `franchise-${FRANCHISE_BASE.chiave}`, nome: FRANCHISE_BASE.nome, descrizione: FRANCHISE_BASE.descrizione, colore: FRANCHISE_BASE.colore, predefinito: FRANCHISE_BASE.chiave, creato: ora, modificato: ora };
  const per = new Map(giochi.filter((g) => g.predefinito).map((g) => [g.predefinito!, g.id]));
  for (const v of CATALOGO) {
    if (per.has(v.chiave) || (v.dal ?? 1) <= vista) continue;
    const g = nuovoGioco(f.id, { id: `gioco-${v.chiave}`, titolo: v.titolo, tipo: v.tipo, uscita: v.uscita, sviluppatore: v.sviluppatore, editore: 'Square Enix', piattaforme: [...v.piattaforme], descrizione: v.descrizione, madreId: v.madre ? per.get(v.madre) ?? null : null, predefinito: v.chiave });
    per.set(v.chiave, g.id); nuovi.push(g);
  }
  return { franchise: fr ? [] : [f], giochi: nuovi, versione: VERSIONE_CATALOGO };
}

// ── Esportazione e importazione ─────────────────────────────────────────────────────────────────────────────

export interface FileCollezione { format: 'life-is-framed-collezione'; schema: 1; esportato: string; franchise: Franchise[]; giochi: Gioco[]; copie: Copia[]; ricordi: RicordoGioco[] }

export const componiFile = (franchise: readonly Franchise[], giochi: readonly Gioco[], copie: readonly Copia[], ricordi: readonly RicordoGioco[]): FileCollezione => ({ format: 'life-is-framed-collezione', schema: 1, esportato: new Date().toISOString(), franchise: [...franchise], giochi: [...giochi], copie: [...copie], ricordi: [...ricordi] });

const T = (v: unknown, max = 400): string => (typeof v === 'string' ? v.slice(0, max) : ''), N = (v: unknown, base = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : base), L = (v: unknown, max = 60): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 200).map((x) => x.slice(0, max)) : []);
const data = (v: unknown): string => (typeof v === 'string' && /^\d{4}(?:-\d{2}(?:-\d{2})?)?$/.test(v) ? v : ''), id = (v: unknown): string => (typeof v === 'string' && /^[\w-]{1,80}$/.test(v) ? v : '');
const uno = <K extends string>(v: unknown, ammessi: Record<K, unknown>, base: K): K => (typeof v === 'string' && Object.hasOwn(ammessi, v) ? (v as K) : base);

/** Controlla un file importato campo per campo. Ciò che non è valido viene scartato e contato, mai accettato a occhi chiusi. */
export function leggiFile(x: unknown): { file: FileCollezione; scartati: string[] } {
  const o = x as Partial<Record<keyof FileCollezione, unknown>> | null, scartati: string[] = [];
  if (!o || typeof o !== 'object' || o.format !== 'life-is-framed-collezione') throw new Error('Non è un’esportazione della Collezione di Life is Framed.');
  if (o.schema !== 1) throw new Error('Il file viene da una versione più recente dell’app: aggiornala e riprova.');
  const arr = (v: unknown, nome: string): Record<string, unknown>[] => { if (!Array.isArray(v)) { scartati.push(`manca l’elenco «${nome}»`); return []; } return v.filter((r): r is Record<string, unknown> => !!r && typeof r === 'object'); };
  const franchise = arr(o.franchise, 'franchise').flatMap((r): Franchise[] => { if (!id(r.id) || !T(r.nome).trim()) { scartati.push('un franchise senza nome'); return []; } return [{ id: id(r.id), nome: T(r.nome, 120), descrizione: T(r.descrizione, 4000), colore: /^#[0-9a-f]{6}$/i.test(T(r.colore)) ? T(r.colore) : '#8fa2ff', predefinito: id(r.predefinito) || null, creato: N(r.creato, Date.now()), modificato: N(r.modificato, Date.now()) }]; });
  const fr = new Set(franchise.map((f) => f.id));
  const giochi = arr(o.giochi, 'giochi').flatMap((r): Gioco[] => {
    if (!id(r.id) || !T(r.titolo).trim()) { scartati.push('un gioco senza titolo'); return []; }
    if (!fr.has(id(r.franchiseId))) { scartati.push(`«${T(r.titolo, 60)}»: franchise mancante`); return []; }
    const p = (r.progresso ?? {}) as Record<string, unknown>, voto = Math.max(0, Math.min(5, Math.round(N(r.voto) * 2) / 2));
    return [nuovoGioco(id(r.franchiseId), {
      id: id(r.id), titolo: T(r.titolo, 200), tipo: uno(r.tipo, NOMI_VOCE, 'altro'), madreId: id(r.madreId) || null, uscita: data(r.uscita), descrizione: T(r.descrizione, 8000), sviluppatore: T(r.sviluppatore, 200), editore: T(r.editore, 200), piattaforme: L(r.piattaforme), copertina: id(r.copertina) || null, categorie: L(r.categorie),
      campi: Array.isArray(r.campi) ? r.campi.flatMap((c: unknown) => { const q = c as Record<string, unknown> | null; return q && T(q.nome) ? [{ nome: T(q.nome, 80), valore: T(q.valore, 1000) }] : []; }) : [],
      progresso: { stato: uno(p.stato, NOMI_STATO, 'non-iniziato'), inizio: data(p.inizio), fine: data(p.fine), ultima: data(p.ultima), note: T(p.note, 8000) }, voto, recensione: T(r.recensione, 20000), note: T(r.note, 20000), personaggi: L(r.personaggi, 120), luoghi: L(r.luoghi, 120), momenti: L(r.momenti, 400), foto: L(r.foto).filter(id), schermate: L(r.schermate).filter(id),
      desiderato: r.desiderato === true, vuoleGiocare: r.vuoleGiocare === true, predefinito: id(r.predefinito) || null, creato: N(r.creato, Date.now()), modificato: N(r.modificato, Date.now()),
    })];
  });
  const gi = new Set(giochi.map((g) => g.id));
  for (const g of giochi) if (g.madreId && !gi.has(g.madreId)) g.madreId = null;
  const copie = arr(o.copie, 'copie').flatMap((r): Copia[] => { if (!id(r.id) || !gi.has(id(r.giocoId))) { scartati.push('una copia di un gioco che non c’è'); return []; } const pr = r.prezzo; return [nuovaCopia(id(r.giocoId), { id: id(r.id), formato: r.formato === 'fisico' ? 'fisico' : 'digitale', piattaforma: T(r.piattaforma, 60), negozio: T(r.negozio, 80), edizione: T(r.edizione, 80), acquisto: data(r.acquisto), prezzo: typeof pr === 'number' && pr >= 0 && pr < 1e6 ? pr : null, valuta: /^[A-Z]{3}$/.test(T(r.valuta)) ? T(r.valuta) : 'EUR', note: T(r.note, 4000), creato: N(r.creato, Date.now()), modificato: N(r.modificato, Date.now()) })]; });
  const TIPI: Record<RicordoGioco['tipo'], 1> = { 'prima-volta': 1, scena: 1, personaggio: 1, momento: 1, impressione: 1, compagnia: 1, perche: 1, altro: 1 };
  const ricordi = arr(o.ricordi, 'ricordi').flatMap((r): RicordoGioco[] => (id(r.id) ? [{ id: id(r.id), giocoId: gi.has(id(r.giocoId)) ? id(r.giocoId) : null, tipo: uno(r.tipo, TIPI, 'altro'), titolo: T(r.titolo, 200), testo: T(r.testo, 20000), data: data(r.data), conChi: T(r.conChi, 200), note: T(r.note, 20000), tag: L(r.tag), voto: Math.max(0, Math.min(5, N(r.voto))), foto: L(r.foto).filter(id), creato: N(r.creato, Date.now()), modificato: N(r.modificato, Date.now()) }] : []));
  return { file: { format: 'life-is-framed-collezione', schema: 1, esportato: T(o.esportato, 40), franchise, giochi, copie, ricordi }, scartati };
}

export interface PianoImportazione { franchise: Franchise[]; giochi: Gioco[]; copie: Copia[]; ricordi: RicordoGioco[]; nuovi: number; uniti: number; copieDoppie: number }

/**
 * Unisce un file alla collezione presente. Lo stesso gioco si riconosce da id, chiave di catalogo o titolo uguale nello stesso franchise:
 * vince la scheda modificata più di recente, le copie nuove si aggiungono, quelle identiche no.
 */
export function pianifica(f: FileCollezione, ora: { franchise: readonly Franchise[]; giochi: readonly Gioco[]; copie: readonly Copia[]; ricordi: readonly RicordoGioco[] }): PianoImportazione {
  const mf = new Map<string, string>(), mg = new Map<string, string>(), fuoriF: Franchise[] = [], fuoriG: Gioco[] = [], fuoriC: Copia[] = [], fuoriR: RicordoGioco[] = [];
  let nuovi = 0, uniti = 0, copieDoppie = 0;
  for (const x of f.franchise) { const c = ora.franchise.find((y) => y.id === x.id || (!!x.predefinito && y.predefinito === x.predefinito) || piatto(y.nome) === piatto(x.nome)); mf.set(x.id, c?.id ?? x.id); if (!c) fuoriF.push(x); }
  for (const g of f.giochi) {
    const fr = mf.get(g.franchiseId)!, c = ora.giochi.find((y) => y.id === g.id || (!!g.predefinito && y.predefinito === g.predefinito) || (y.franchiseId === fr && piatto(y.titolo) === piatto(g.titolo)));
    mg.set(g.id, c?.id ?? g.id);
    if (!c) { nuovi++; fuoriG.push({ ...g, franchiseId: fr }); } else if (g.modificato > c.modificato) { uniti++; fuoriG.push({ ...g, id: c.id, franchiseId: c.franchiseId, copertina: g.copertina ?? c.copertina }); }
  }
  for (const g of fuoriG) if (g.madreId) g.madreId = mg.get(g.madreId) ?? g.madreId;
  const impronta = (c: Copia): string => [c.formato, piatto(c.piattaforma), piatto(c.negozio), piatto(c.edizione), c.acquisto, c.prezzo].join('|');
  for (const c of f.copie) { const gid = mg.get(c.giocoId)!; if (ora.copie.some((y) => y.id === c.id || (y.giocoId === gid && impronta(y) === impronta(c)))) { copieDoppie++; continue; } fuoriC.push({ ...c, giocoId: gid }); }
  for (const r of f.ricordi) { const c = ora.ricordi.find((y) => y.id === r.id); if (!c || r.modificato > c.modificato) fuoriR.push({ ...r, giocoId: r.giocoId ? mg.get(r.giocoId) ?? null : null }); }
  return { franchise: fuoriF, giochi: fuoriG, copie: fuoriC, ricordi: fuoriR, nuovi, uniti, copieDoppie };
}

/** Giochi con lo stesso titolo nello stesso franchise: serve per avvisare mentre si scrive. */
export const doppione = (giochi: readonly Gioco[], titolo: string, franchiseId: string, escluso?: string): Gioco | undefined => { const t = piatto(titolo.trim()); return t ? giochi.find((g) => g.id !== escluso && g.franchiseId === franchiseId && piatto(g.titolo) === t) : undefined; };
