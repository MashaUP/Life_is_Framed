// Le foto dell'archivio viste come una galleria: che cosa sono, dove si usano, come si cercano. L'originale non si tocca mai, qui si leggono e si scrivono solo le note.
import { t } from '../nucleo/lingue.ts';
import type { Id } from '../nucleo/tipi.ts';
import { aggiorna, prendi, scorri, tutti } from './db.ts';
import { eliminati } from './cestino.ts';
import { citate } from './progetti.ts';

export interface VoceFoto { id: Id; w: number; h: number; nome: string; scatto: string; creato: number; byte: number; tag: string[]; descrizione: string; preferita: boolean; tieni: boolean }
export async function elencoFoto(): Promise<VoceFoto[]> {
  const l: VoceFoto[] = [];
  await scorri('risorse', (r) => { if (r.tipo === 'foto') l.push({ id: r.id, w: r.w, h: r.h, nome: r.nome, scatto: r.scatto, creato: r.creato, byte: r.byte, tag: Array.isArray(r.tag) ? r.tag : [], descrizione: r.descrizione ?? '', preferita: r.preferita === true, tieni: r.tieni === true }); });
  return l.sort((a, b) => b.creato - a.creato);
}
export const annotaFoto = (id: Id, x: Partial<Pick<VoceFoto, 'nome' | 'tag' | 'descrizione' | 'preferita' | 'tieni'>>): Promise<void> => aggiorna('risorse', id, (r) => r && { ...r, ...x });
/** Aggiunge etichette a quelle che la foto ha già, senza toccarle. Restituisce come togliere solo queste. */
export async function aggiungiEtichette(id: Id, tag: readonly string[]): Promise<() => Promise<void>> {
  let nuove: string[] = []; const sue = (r: { tag?: string[] }): string[] => (Array.isArray(r.tag) ? r.tag : []);
  await aggiorna('risorse', id, (r) => { nuove = r ? [...new Set(tag)].filter((x) => !sue(r).includes(x)) : []; return r && nuove.length ? { ...r, tag: [...sue(r), ...nuove] } : undefined; });
  return () => aggiorna('risorse', id, (r) => (r && nuove.length ? { ...r, tag: sue(r).filter((x) => !nuove.includes(x)) } : undefined));
}

/** I suoni importati, dal più recente. Si annotano come le foto. */
export interface VoceSuono { id: Id; nome: string; secondi: number; ricetta?: string | undefined; mime: string; creato: number; byte: number; tag: string[]; descrizione: string; preferita: boolean; tieni: boolean }
export async function elencoSuoni(): Promise<VoceSuono[]> {
  const l: VoceSuono[] = [];
  await scorri('risorse', (r) => { if (r.tipo === 'audio') l.push({ id: r.id, nome: r.nome, secondi: r.secondi ?? 0, ricetta: r.ricetta, mime: r.mime, creato: r.creato, byte: r.byte, tag: Array.isArray(r.tag) ? r.tag : [], descrizione: r.descrizione ?? '', preferita: r.preferita === true, tieni: r.tieni === true }); });
  return l.sort((a, b) => b.creato - a.creato);
}

export interface Uso { tipo: 'progetto' | 'diario' | 'ricordo' | 'luogo' | 'gioco' | 'ricordo-gioco' | 'moodboard' | 'libreria' | 'versione' | 'eliminata'; id: Id; titolo: string; vai: string }
/** Per ogni immagine, chi la usa. Una foto può stare in un progetto, in un album e in un ricordo senza essere copiata. */
export async function usiFoto(): Promise<Map<Id, Uso[]>> {
  const m = new Map<Id, Uso[]>(), segna = (v: unknown, u: Uso): void => { const s = new Set<string>(); citate(v, s); for (const id of s) { const l = m.get(id); if (l) { if (!l.some((x) => x.id === u.id && x.tipo === u.tipo)) l.push(u); } else m.set(id, [u]); } };
  const [progetti, diario, ricordi, luoghi, giochi, rg, libreria, versioni, tavole, cestino] = await Promise.all([tutti('progetti'), tutti('diario'), tutti('ricordi'), tutti('luoghi'), tutti('giochi'), tutti('ricordiGioco'), tutti('libreria'), tutti('versioni'), prendi('valori', 'moodboard'), eliminati()]), senza = t('Senza titolo');
  for (const p of progetti) segna([p.pagine, p.audio], { tipo: 'progetto', id: p.id, titolo: p.titolo, vai: `/progetto/${p.id}` }); for (const d of diario) segna(d.fogli, { tipo: 'diario', id: d.id, titolo: d.titolo || senza, vai: `/diario/pagine/${d.id}` });
  for (const r of ricordi) segna(r.foto, { tipo: 'ricordo', id: r.id, titolo: r.titolo || senza, vai: `/diario/linea/${r.id}` }); for (const l of luoghi) segna(l.foto, { tipo: 'luogo', id: l.id, titolo: l.nome, vai: `/diario/luoghi/${l.id}` });
  for (const g of giochi) segna([g.copertina, g.foto, g.schermate], { tipo: 'gioco', id: g.id, titolo: g.titolo, vai: `/collezione/gioco/${g.id}` }); for (const r of rg) segna(r.foto, { tipo: 'ricordo-gioco', id: r.id, titolo: r.titolo || senza, vai: `/diario/giochi/${r.id}` });
  for (const v of libreria) segna(v, { tipo: 'libreria', id: v.id, titolo: v.nome, vai: '/libreria/tuoi' });
  for (const b of ((tavole?.valore as { elenco?: { id: string; nome: string }[] } | undefined)?.elenco ?? [])) segna(b, { tipo: 'moodboard', id: b.id, titolo: b.nome, vai: `/libreria/moodboard/${b.id}` });
  // Una versione vecchia conta solo se nient'altro usa la foto: si dice, così non si elimina per sbaglio
  for (const v of versioni) { const s = new Set<string>(); citate([v.progetto.pagine, v.progetto.audio], s); for (const id of s) if (!m.has(id)) m.set(id, [{ tipo: 'versione', id: v.id, titolo: v.progetto.titolo, vai: `/progetto/${v.progettoId}` }]); }
  // Lo stesso per ciò che sta tra gli eliminati di recente: finché si può rimettere, la sua foto serve
  for (const x of cestino) { const s = new Set<string>(); citate(x.righe, s); for (const id of s) if (!m.has(id)) m.set(id, [{ tipo: 'eliminata', id: x.id, titolo: x.titolo, vai: '/impostazioni/eliminati' }]); }
  return m;
}

export interface FiltroFoto { testo: string; quali: '' | 'usate' | 'libere' | 'preferite' | 'tenute' | 'senza-data'; verso: '' | 'orizzontali' | 'verticali'; anno: string; tag: string }
export const FILTRO_FOTO: FiltroFoto = { testo: '', quali: '', verso: '', anno: '', tag: '' };
export function filtraFoto(l: readonly VoceFoto[], usi: ReadonlyMap<Id, readonly Uso[]>, f: FiltroFoto): VoceFoto[] {
  const parole = f.testo.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return l.filter((x) => (!parole.length || parole.every((p) => `${x.nome} ${x.descrizione} ${x.tag.join(' ')} ${(usi.get(x.id) ?? []).map((u) => u.titolo).join(' ')}`.toLocaleLowerCase().includes(p)))
    && (!f.quali || (f.quali === 'usate' ? usi.has(x.id) : f.quali === 'libere' ? !usi.has(x.id) : f.quali === 'preferite' ? x.preferita : f.quali === 'tenute' ? x.tieni : !x.scatto)) && (!f.verso || (f.verso === 'verticali') === x.h > x.w) && (!f.anno || x.scatto.startsWith(f.anno)) && (!f.tag || x.tag.includes(f.tag)));
}
