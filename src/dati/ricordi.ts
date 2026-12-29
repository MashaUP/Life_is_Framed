// Linea del tempo: mette in fila progetti, pagine di diario, ricordi e giochi senza copiarne i dati.
import type { Id, Progetto } from '../nucleo/tipi.ts';
import { nuovoId } from '../nucleo/id.ts';
import { aggiorna, metti, tutti } from './db.ts';
import type { Gioco, Luogo, Ricordo, RicordoGioco, VoceDiario } from './tipi-dati.ts';
import { data, linguaApp } from '../nucleo/lingue.ts';

export type OrigineRicordo = 'progetto' | 'diario' | 'ricordo' | 'gioco';
export interface VoceLinea { origine: OrigineRicordo; id: Id; titolo: string; data: string; luogo: string; testo: string; foto: Id[]; tag: string[]; giocoId: Id | null; progettoId: Id | null; umore: string; /** Vero se la data è stata dedotta (scatto o creazione) e non scritta a mano. */ stimata: boolean }

export const giorno = (ms: number): string => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const oggi = (): string => giorno(Date.now());

/** «07/10/2026», per le tabelle. */
export function dataCorta(d: string): string { const [a, m, g] = d.split('-'); return a && m && g ? data(new Date(Number(a), Number(m) - 1, Number(g)), { day: '2-digit', month: '2-digit', year: 'numeric' }) : dataLunga(d); }
/** «7 ottobre 2026», «ottobre 2026» o «2026» a seconda di quanto è precisa la data. */
export function dataLunga(d: string): string { const [a, m, g] = d.split('-'); if (!a) return ''; if (!m) return a; return data(new Date(Number(a), Number(m) - 1, Number(g) || 1), { ...(g ? { day: 'numeric' as const } : {}), month: 'long', year: 'numeric' }); }

export function componiLinea(x: { progetti: readonly Progetto[]; diario: readonly VoceDiario[]; ricordi: readonly Ricordo[]; giochi: readonly RicordoGioco[]; titoli: ReadonlyMap<Id, string> }): VoceLinea[] {
  const v: VoceLinea[] = [
    ...x.progetti.map((p): VoceLinea => ({ origine: 'progetto', id: p.id, titolo: p.titolo, data: p.data || giorno(p.creato), luogo: p.luogo, testo: p.descrizione, foto: p.miniatura ? [p.miniatura] : [], tag: p.tag, giocoId: p.giocoId, progettoId: p.id, umore: '', stimata: !p.data })),
    ...x.diario.map((d): VoceLinea => ({ origine: 'diario', id: d.id, titolo: d.titolo || 'Senza titolo', data: d.data, luogo: d.luogo, testo: d.fogli.map((f) => f.testo).join(' ').slice(0, 400), foto: d.fogli.flatMap((f) => f.foto).slice(0, 4), tag: d.tag, giocoId: d.giocoId, progettoId: d.progettoId, umore: d.umore, stimata: false })),
    ...x.ricordi.map((r): VoceLinea => ({ origine: 'ricordo', id: r.id, titolo: r.titolo, data: r.data, luogo: r.luogo, testo: r.descrizione || r.note, foto: r.foto.slice(0, 4), tag: r.tag, giocoId: r.giocoId, progettoId: r.progettoId ?? null, umore: r.umore ?? '', stimata: false })),
    ...x.giochi.map((r): VoceLinea => ({ origine: 'gioco', id: r.id, titolo: r.titolo || (r.giocoId ? x.titoli.get(r.giocoId) ?? 'Ricordo di gioco' : 'Ricordo di gioco'), data: r.data || giorno(r.creato), luogo: '', testo: r.testo, foto: r.foto.slice(0, 4), tag: r.tag, giocoId: r.giocoId, progettoId: null, umore: '', stimata: !r.data })),
  ];
  return v.sort((a, b) => b.data.localeCompare(a.data) || a.titolo.localeCompare(b.titolo, linguaApp()));
}

export interface GruppoLinea { anno: string; mesi: { mese: number; voci: VoceLinea[] }[]; quante: number }
export function raggruppa(v: readonly VoceLinea[]): GruppoLinea[] {
  const anni = new Map<string, Map<number, VoceLinea[]>>();
  for (const x of v) { const a = x.data.slice(0, 4) || 'Senza data', m = Number(x.data.slice(5, 7)) || 0, y = anni.get(a) ?? new Map<number, VoceLinea[]>(), l = y.get(m) ?? []; l.push(x); y.set(m, l); anni.set(a, y); }
  return [...anni].map(([anno, m]) => ({ anno, quante: [...m.values()].reduce((s, l) => s + l.length, 0), mesi: [...m].sort((a, b) => b[0] - a[0]).map(([mese, voci]) => ({ mese, voci })) }));
}

const piatto = (s: string): string => s.toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export interface FiltriLinea { testo: string; origini: readonly OrigineRicordo[]; tag: string; conFoto: boolean; anno?: string; /** Da 1 a 12; 0 = tutti. */ mese?: number; luogo?: string; giocoId?: Id | ''; progettoId?: Id | ''; umore?: string }
export const FILTRI_LINEA: FiltriLinea = { testo: '', origini: [], tag: '', conFoto: false, anno: '', mese: 0, luogo: '', giocoId: '', progettoId: '', umore: '' };
/** Quanti filtri sono accesi, oltre alla ricerca e al tipo che si vedono già. */
export const quantiFiltri = (f: FiltriLinea): number => [f.tag, f.conFoto, f.anno, f.mese, f.luogo, f.giocoId, f.progettoId, f.umore].filter(Boolean).length;
export function cercaLinea(v: readonly VoceLinea[], f: FiltriLinea): VoceLinea[] {
  const t = piatto(f.testo.trim());
  return v.filter((x) => (!f.origini.length || f.origini.includes(x.origine)) && (!f.tag || x.tag.includes(f.tag)) && (!f.conFoto || x.foto.length > 0) && (!f.anno || x.data.startsWith(f.anno)) && (!f.mese || Number(x.data.slice(5, 7)) === f.mese) && (!f.luogo || piatto(x.luogo) === piatto(f.luogo)) && (!f.giocoId || x.giocoId === f.giocoId) && (!f.progettoId || x.progettoId === f.progettoId) && (!f.umore || piatto(x.umore) === piatto(f.umore)) && (!t || piatto(`${x.titolo} ${x.luogo} ${x.testo} ${x.tag.join(' ')} ${x.umore} ${dataLunga(x.data)}`).includes(t)));
}

export const titoliGiochi = (g: readonly Gioco[]): Map<Id, string> => new Map(g.map((x) => [x.id, x.titolo]));

// ── Schede nuove ────────────────────────────────────────────────────────────────────────────────────────────

export const nuovaVoce = (x: Partial<VoceDiario> = {}): VoceDiario => { const ora = Date.now(); return { id: nuovoId('diario'), titolo: '', data: oggi(), fogli: [{ id: nuovoId(), testo: '', foto: [] }], luogo: '', luogoId: null, tag: [], umore: '', decoro: 'rondine', giocoId: null, progettoId: null, preferito: false, creato: ora, modificato: ora, ...x }; };
/** «Una riga al volo»: finisce in fondo alla pagina di quel giorno, la più recente se ce n'è più d'una. Se non c'è, nasce adesso. Restituisce quale pagina è. */
export async function scriviAlVolo(testo: string, foto: readonly Id[], giorno: string): Promise<Id> {
  const v = (await tutti('diario')).filter((x) => x.data === giorno).sort((a, b) => b.modificato - a.modificato)[0];
  if (!v) { const n = nuovaVoce({ data: giorno, fogli: [{ id: nuovoId(), testo, foto: [...foto] }] }); await metti('diario', n); return n.id; }
  await aggiorna('diario', v.id, (x) => { if (!x) return undefined; const ultimo = x.fogli.at(-1) ?? { id: nuovoId(), testo: '', foto: [] }, sotto = { ...ultimo, testo: [ultimo.testo.trimEnd(), testo].filter(Boolean).join('\n\n'), foto: [...ultimo.foto, ...foto.filter((f) => !ultimo.foto.includes(f))] }; return { ...x, fogli: [...x.fogli.slice(0, -1), sotto], modificato: Date.now() }; });
  return v.id;
}
export const nuovoRicordo = (x: Partial<Ricordo> = {}): Ricordo => { const ora = Date.now(); return { id: nuovoId('ricordo'), titolo: '', data: oggi(), luogo: '', luogoId: null, descrizione: '', foto: [], note: '', tag: [], giocoId: null, umore: '', progettoId: null, creato: ora, modificato: ora, ...x }; };
export const nuovoLuogo = (x: Partial<Luogo> = {}): Luogo => { const ora = Date.now(); return { id: nuovoId('luogo'), nome: '', descrizione: '', paese: '', citta: '', lat: null, lon: null, foto: [], visitato: '', note: '', tag: [], preferito: false, raccolta: '', visite: [], creato: ora, modificato: ora, ...x }; };
/** Le volte in cui si è stati in un posto, dalla prima all'ultima. Le schede di prima avevano una data sola. */
export const visiteDi = (l: Luogo): string[] => [...new Set([...(l.visite ?? []), l.visitato].filter((d) => /^\d{4}(-\d{2}(-\d{2})?)?$/.test(d)))].sort();
export const nuovoRicordoGioco = (x: Partial<RicordoGioco> = {}): RicordoGioco => { const ora = Date.now(); return { id: nuovoId('rg'), giocoId: null, tipo: 'momento', titolo: '', testo: '', data: '', conChi: '', note: '', tag: [], voto: 0, foto: [], creato: ora, modificato: ora, ...x }; };
