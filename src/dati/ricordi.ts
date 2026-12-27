// Linea del tempo: mette in fila progetti, pagine di diario, ricordi e giochi senza copiarne i dati.
import type { Id, Progetto } from '../nucleo/tipi.ts';
import { nuovoId } from '../nucleo/id.ts';
import type { Gioco, Luogo, Ricordo, RicordoGioco, VoceDiario } from './tipi-dati.ts';

export type OrigineRicordo = 'progetto' | 'diario' | 'ricordo' | 'gioco';
export interface VoceLinea { origine: OrigineRicordo; id: Id; titolo: string; data: string; luogo: string; testo: string; foto: Id[]; tag: string[]; giocoId: Id | null; /** Vero se la data è stata dedotta (scatto o creazione) e non scritta a mano. */ stimata: boolean }

export const giorno = (ms: number): string => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const oggi = (): string => giorno(Date.now());
export const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];

/** «7 ottobre 2026», «ottobre 2026» o «2026» a seconda di quanto è precisa la data. */
export function dataLunga(d: string): string { const [a, m, g] = d.split('-'); if (!a) return ''; if (!m) return a; const mese = MESI[Number(m) - 1] ?? ''; return g ? `${Number(g)} ${mese} ${a}` : `${mese} ${a}`; }

export function componiLinea(x: { progetti: readonly Progetto[]; diario: readonly VoceDiario[]; ricordi: readonly Ricordo[]; giochi: readonly RicordoGioco[]; titoli: ReadonlyMap<Id, string> }): VoceLinea[] {
  const v: VoceLinea[] = [
    ...x.progetti.map((p): VoceLinea => ({ origine: 'progetto', id: p.id, titolo: p.titolo, data: p.data || giorno(p.creato), luogo: p.luogo, testo: p.descrizione, foto: p.miniatura ? [p.miniatura] : [], tag: p.tag, giocoId: p.giocoId, stimata: !p.data })),
    ...x.diario.map((d): VoceLinea => ({ origine: 'diario', id: d.id, titolo: d.titolo || 'Senza titolo', data: d.data, luogo: d.luogo, testo: d.fogli.map((f) => f.testo).join(' ').slice(0, 400), foto: d.fogli.flatMap((f) => f.foto).slice(0, 4), tag: d.tag, giocoId: d.giocoId, stimata: false })),
    ...x.ricordi.map((r): VoceLinea => ({ origine: 'ricordo', id: r.id, titolo: r.titolo, data: r.data, luogo: r.luogo, testo: r.descrizione || r.note, foto: r.foto.slice(0, 4), tag: r.tag, giocoId: r.giocoId, stimata: false })),
    ...x.giochi.map((r): VoceLinea => ({ origine: 'gioco', id: r.id, titolo: r.titolo || (r.giocoId ? x.titoli.get(r.giocoId) ?? 'Ricordo di gioco' : 'Ricordo di gioco'), data: r.data || giorno(r.creato), luogo: '', testo: r.testo, foto: r.foto.slice(0, 4), tag: r.tag, giocoId: r.giocoId, stimata: !r.data })),
  ];
  return v.sort((a, b) => b.data.localeCompare(a.data) || a.titolo.localeCompare(b.titolo, 'it'));
}

export interface GruppoLinea { anno: string; mesi: { mese: number; voci: VoceLinea[] }[]; quante: number }
export function raggruppa(v: readonly VoceLinea[]): GruppoLinea[] {
  const anni = new Map<string, Map<number, VoceLinea[]>>();
  for (const x of v) { const a = x.data.slice(0, 4) || 'Senza data', m = Number(x.data.slice(5, 7)) || 0, y = anni.get(a) ?? new Map<number, VoceLinea[]>(), l = y.get(m) ?? []; l.push(x); y.set(m, l); anni.set(a, y); }
  return [...anni].map(([anno, m]) => ({ anno, quante: [...m.values()].reduce((s, l) => s + l.length, 0), mesi: [...m].sort((a, b) => b[0] - a[0]).map(([mese, voci]) => ({ mese, voci })) }));
}

const piatto = (s: string): string => s.toLocaleLowerCase('it').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export function cercaLinea(v: readonly VoceLinea[], f: { testo: string; origini: readonly OrigineRicordo[]; tag: string; conFoto: boolean }): VoceLinea[] {
  const t = piatto(f.testo.trim());
  return v.filter((x) => (!f.origini.length || f.origini.includes(x.origine)) && (!f.tag || x.tag.includes(f.tag)) && (!f.conFoto || x.foto.length > 0) && (!t || piatto(`${x.titolo} ${x.luogo} ${x.testo} ${x.tag.join(' ')} ${dataLunga(x.data)}`).includes(t)));
}

export const titoliGiochi = (g: readonly Gioco[]): Map<Id, string> => new Map(g.map((x) => [x.id, x.titolo]));

// ── Schede nuove ────────────────────────────────────────────────────────────────────────────────────────────

export const nuovaVoce = (x: Partial<VoceDiario> = {}): VoceDiario => { const ora = Date.now(); return { id: nuovoId('diario'), titolo: '', data: oggi(), fogli: [{ id: nuovoId(), testo: '', foto: [] }], luogo: '', luogoId: null, tag: [], umore: '', decoro: 'rondine', giocoId: null, progettoId: null, preferito: false, creato: ora, modificato: ora, ...x }; };
export const nuovoRicordo = (x: Partial<Ricordo> = {}): Ricordo => { const ora = Date.now(); return { id: nuovoId('ricordo'), titolo: '', data: oggi(), luogo: '', luogoId: null, descrizione: '', foto: [], note: '', tag: [], giocoId: null, creato: ora, modificato: ora, ...x }; };
export const nuovoLuogo = (x: Partial<Luogo> = {}): Luogo => { const ora = Date.now(); return { id: nuovoId('luogo'), nome: '', descrizione: '', paese: '', citta: '', lat: null, lon: null, foto: [], visitato: '', note: '', tag: [], preferito: false, raccolta: '', creato: ora, modificato: ora, ...x }; };
export const nuovoRicordoGioco = (x: Partial<RicordoGioco> = {}): RicordoGioco => { const ora = Date.now(); return { id: nuovoId('rg'), giocoId: null, tipo: 'momento', titolo: '', testo: '', data: '', conChi: '', note: '', tag: [], voto: 0, foto: [], creato: ora, modificato: ora, ...x }; };
