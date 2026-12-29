// Backup e ripristino: tutto l'archivio o un solo progetto in un file ZIP con estensione .lifeframed. Resta sul dispositivo, lo sposta chi usa l'app.
import type { Progetto, Risorsa } from '../nucleo/tipi.ts';
import { nuovoId } from '../nucleo/id.ts';
import { prendi, scorri, scrivi, TABELLE, tutti, type Modifica, type NomeTabella, type Tabelle } from './db.ts';
import { progettoValido, righeValide, risorsaValida } from './convalida.ts';
import { CESTINO } from './cestino.ts';
import { CRONOLOGIA } from './cronologia.ts';
import { citate, migra, notificaProgetti, risorseDi, trattieniFoto } from './progetti.ts';
import { misureScritte } from '../immagini/controllo.ts';
import { contenutoGiusto, infoValida, LIMITI, type InfoPacchetto } from './pacchetti.ts';
import type { VoceLibreria } from './tipi-dati.ts';
import { creaZip, leggiZip, type FileZip } from './zip.ts';
import { tn } from '../nucleo/lingue.ts';

export const FORMATO = 'life-is-framed';
export const SCHEMA_BACKUP = 1;
const TUTTI_I_DATI = TABELLE.filter((t) => t !== 'risorse');

export interface Manifesto { format: string; schema: number; tipo: 'completo' | 'parziale' | 'progetto' | 'libreria'; app: string; creato: string; conteggi: Partial<Record<NomeTabella, number>>; /** Solo nei pacchetti da condividere: chi l'ha fatto e come si può usare. */ pacchetto?: InfoPacchetto; risorse: (Omit<Risorsa, 'blob' | 'mini'> & { file: string; mini: string | null })[] }

const testo = (x: unknown): Uint8Array => new TextEncoder().encode(JSON.stringify(x));
const byte = async (b: Blob): Promise<Uint8Array> => new Uint8Array(await b.arrayBuffer());
const pulito = (s: string): string => s.normalize('NFC').replace(/[^\p{L}\p{N} _.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Senza titolo';
export const nomeFile = (s: string): string => pulito(s).replace(/ /g, '_');

export type DatiArchivio = Partial<{ [T in NomeTabella]: Tabelle[T][] }>;
/** L'indice di un backup: da dove viene, quante righe ha, e di ogni immagine tutto tranne i byte. */
export function manifesto(tipo: Manifesto['tipo'], versione: string, dati: DatiArchivio, risorse: readonly Risorsa[]): Manifesto {
  const conteggi: Manifesto['conteggi'] = {};
  for (const t of TUTTI_I_DATI) if (dati[t]) conteggi[t] = dati[t].length;
  return { format: FORMATO, schema: SCHEMA_BACKUP, tipo, app: versione, creato: new Date().toISOString(), conteggi, risorse: risorse.map(({ blob: _byte, mini, ...resto }) => ({ ...resto, file: `risorse/${resto.id}`, mini: mini ? mini.type : null })) };
}

async function impacchetta(tipo: Manifesto['tipo'], versione: string, dati: DatiArchivio, ids: readonly string[], avanti?: (fatte: number, tot: number) => void, pacchetto?: InfoPacchetto): Promise<Blob> {
  const file: FileZip[] = [], risorse: Risorsa[] = [];
  let n = 0;
  for (const id of ids) {
    const r = await prendi('risorse', id);
    avanti?.(++n, ids.length);
    if (!r) continue;
    file.push({ nome: `risorse/${id}`, dati: await byte(r.blob) });
    if (r.mini) file.push({ nome: `risorse/${id}.mini`, dati: await byte(r.mini) });
    if (!pacchetto) { risorse.push(r); continue; }
    const { tag: _tag, descrizione: _descrizione, preferita: _preferita, tieni: _tieni, ...resto } = r; // in un file da dare ad altri non viaggiano gli appunti di chi l'ha fatto
    risorse.push({ ...resto, nome: r.tipo === 'foto' ? '' : r.nome, scatto: '' });
  }
  return new Blob(creaZip([{ nome: 'manifesto.json', dati: testo({ ...manifesto(tipo, versione, dati, risorse), ...(pacchetto ? { pacchetto } : {}) }) }, { nome: 'dati.json', dati: testo(dati) }, ...file]) as BlobPart[], { type: 'application/zip' });
}

/** Appunti che valgono solo su questo dispositivo: gli eliminati di recente, ciò che l'assistente ha fatto, quanto lo si è usato, dove sono finiti i file esportati. */
const SOLO_QUI = new Set(['assistente-storia', 'assistente-consumi', 'ultimo-giorno', 'esportazioni', 'cartella', 'cartella-stato']);
/** Tutte le righe dell'archivio e le immagini che citano. */
export async function raccogli(senza: readonly NomeTabella[] = [], tenute = true): Promise<{ dati: DatiArchivio; ids: string[] }> {
  const dati: DatiArchivio = {}, ids = new Set<string>();
  for (const t of TUTTI_I_DATI) if (!senza.includes(t)) { const v = t === 'valori' ? (await tutti('valori')).filter((x) => !SOLO_QUI.has(x.id) && !x.id.startsWith(CRONOLOGIA) && !x.id.startsWith(CESTINO)) : await tutti(t); (dati as Record<string, unknown>)[t] = v; citate(v, ids); }
  if (tenute) await scorri('risorse', (r) => { if (r.tieni) ids.add(r.id); }); // le foto tenute nella Libreria, anche se nessuno le usa
  return { dati, ids: [...ids] };
}

export async function backupCompleto(versione: string, avanti?: (fatte: number, tot: number) => void): Promise<Blob> { const { dati, ids } = await raccogli(); return impacchetta('completo', versione, dati, ids, avanti); }

/** Le parti dell'archivio che si possono salvare da sole. */
export type Parte = 'progetti' | 'diario' | 'collezione' | 'libreria' | 'preferenze';
const PARTI: Record<Parte, readonly NomeTabella[]> = { progetti: ['progetti', 'versioni'], diario: ['diario', 'ricordi', 'luoghi', 'sfide', 'sfideFatte'], collezione: ['franchise', 'giochi', 'copie', 'ricordiGioco'], libreria: ['libreria'], preferenze: ['valori'] };
export async function backupParziale(parti: readonly Parte[], versione: string, avanti?: (fatte: number, tot: number) => void): Promise<Blob> { const tenute = new Set(parti.flatMap((p) => PARTI[p])), { dati, ids } = await raccogli(TUTTI_I_DATI.filter((t) => !tenute.has(t)), parti.includes('libreria')); return impacchetta('parziale', versione, dati, ids, avanti); }

/** Controlla l'archivio senza toccarlo: immagini citate che non ci sono più, progetti che non si aprono. */
export interface Controllo { progetti: number; immagini: number; mancano: { dove: string; quante: number; vai: string }[]; rotti: string[] }
export async function controllaArchivio(): Promise<Controllo> {
  const ci = new Set<string>(); let immagini = 0; await scorri('risorse', (r) => { ci.add(r.id); if (r.blob?.size) immagini++; else ci.delete(r.id); });
  const r: Controllo = { progetti: 0, immagini, mancano: [], rotti: [] }, guarda = (v: unknown, dove: string, vai: string): void => { const s = new Set<string>(); citate(v, s); const n = [...s].filter((id) => !ci.has(id) && !id.startsWith('miniatura-') && !id.startsWith('istantanea-')).length; if (n) r.mancano.push({ dove, quante: n, vai }); };
  for (const p of await tutti('progetti')) { r.progetti++; try { if (!progettoValido(structuredClone(p))) throw new Error('vuoto'); } catch { r.rotti.push(p.titolo || p.id); continue; } guarda([p.pagine, p.audio], p.titolo, `/progetto/${p.id}`); }
  for (const d of await tutti('diario')) guarda(d.fogli, d.titolo, `/diario/pagine/${d.id}`); for (const x of await tutti('ricordi')) guarda(x.foto, x.titolo, `/diario/linea/${x.id}`); for (const l of await tutti('luoghi')) guarda(l.foto, l.nome, `/diario/luoghi/${l.id}`);
  for (const g of await tutti('giochi')) guarda([g.copertina, g.foto, g.schermate], g.titolo, `/collezione/gioco/${g.id}`); for (const x of await tutti('ricordiGioco')) guarda(x.foto, x.titolo, `/diario/giochi/${x.id}`); for (const v of await tutti('libreria')) guarda(v, v.nome, '/libreria/tuoi');
  return r;
}

export async function backupProgetto(p: Progetto, versione: string): Promise<Blob> {
  const r = risorseDi(p.pagine);
  return impacchetta('progetto', versione, { progetti: [p] }, [...r.immagini, ...r.maschere, ...new Set((p.audio ?? []).map((a) => a.risorsa)), ...(p.miniatura ? [p.miniatura] : [])]);
}

/** Che cosa c'è dentro, in parole: «3 progetti, 12 foto». */
export const NOMI_DATI: Partial<Record<NomeTabella, (n: number) => string>> = {
  progetti: (n) => tn(n, '{1} progetto', '{1} progetti'), diario: (n) => tn(n, '{1} pagina di diario', '{1} pagine di diario'), ricordi: (n) => tn(n, '{1} ricordo', '{1} ricordi'), luoghi: (n) => tn(n, '{1} luogo', '{1} luoghi'), giochi: (n) => tn(n, '{1} gioco', '{1} giochi'), copie: (n) => tn(n, '{1} copia', '{1} copie'),
  ricordiGioco: (n) => tn(n, '{1} ricordo di gioco', '{1} ricordi di gioco'), libreria: (n) => tn(n, '{1} cosa nella Libreria', '{1} cose nella Libreria'), sfide: (n) => tn(n, '{1} sfida tua', '{1} sfide tue'),
};
export const inParole = (c: Manifesto['conteggi']): string => (Object.entries(c) as [NomeTabella, number][]).filter(([k, n]) => n && NOMI_DATI[k]).map(([k, n]) => NOMI_DATI[k]!(n)).join(', ');

/** Pacchetto della Libreria: adesivi, temi, modelli e raccolte, con le immagini e i font che usano. */
export async function backupLibreria(voci: readonly VoceLibreria[], versione: string, pacchetto?: InfoPacchetto): Promise<Blob> { const ids = new Set<string>(); citate(voci, ids); return impacchetta('libreria', versione, { libreria: [...voci] }, [...ids], undefined, pacchetto); }

/** Gli elenchi che stanno in un valore solo. */
const ELENCHI: Record<string, readonly string[]> = { moodboard: ['elenco'], personaggi: ['elenco'], 'nomi-imparati': ['elenco'], automazioni: ['elenco'], pacchetti: ['presi', 'miei'] };
/** Unisce due elenchi riga per riga: di ogni cosa resta la più recente. Le automazioni nuove arrivano spente: si accendono guardandole. Null se non cambia niente. */
export function unisciValori(id: string, mio: unknown, suo: unknown): Record<string, unknown> | null {
  const campi = ELENCHI[id], a = mio as Record<string, unknown> | null, b = suo as Record<string, unknown> | null; if (!campi || !a || !b || typeof a !== 'object' || typeof b !== 'object') return null;
  const quando = (x: Record<string, unknown>): number => Number(x['modificato'] ?? x['modificata'] ?? x['quando']) || 0, righe = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && typeof (x as { id?: unknown }).id === 'string') : []); let cambia = false; const r: Record<string, unknown> = { ...a };
  for (const c of campi) { const l = righe(a[c]); for (const x of righe(b[c])) { const i = l.findIndex((y) => y['id'] === x['id']); if (i < 0) { l.push(id === 'automazioni' ? { ...x, accesa: false } : x); cambia = true; } else if (quando(x) > quando(l[i]!)) { l[i] = id === 'automazioni' ? { ...x, accesa: l[i]!['accesa'] === true } : x; cambia = true; } } r[c] = l; }
  return cambia ? r : null;
}

/** Quando una riga è stata cambiata da chi usa l'app. Le schede del catalogo iniziale nascono da sole il giorno in cui si apre la Collezione: finché nessuno le tocca valgono meno di qualunque altra, anche se sono più recenti. */
export function cambiata(x: unknown): number { const o = x as { modificato?: number; creato?: number; quando?: number; predefinito?: string | null } | null | undefined; return o ? (o.predefinito && o.modificato === o.creato ? 0 : o.modificato ?? o.quando ?? 0) : 0; }

export interface Anteprima { tipo: Manifesto['tipo']; creato: string; app: string; conteggi: Manifesto['conteggi']; foto: number; /** Righe non valide, lasciate fuori. */ scartate: number; pacchetto: InfoPacchetto | null; /** Le cose della Libreria che ci sono dentro, con le immagini e i font che usano: per guardarle prima di importarle. */ libreria: readonly VoceLibreria[]; risorse: readonly Risorsa[]; /** «solo»: della Libreria, prende queste e basta. */ applica: (come: 'unisci' | 'sostituisci', solo?: ReadonlySet<string>) => Promise<{ scritti: number; progettoId: string | null }> }

/** Apre un backup, lo controlla tutto e dice cosa contiene. Non scrive niente finché non si conferma. */
export async function leggiBackup(f: Blob, limiti?: typeof LIMITI): Promise<Anteprima> {
  if (limiti && f.size > limiti.file) throw new Error('Il file è troppo grande per essere un pacchetto.');
  const z = await leggiZip(await byte(f), limiti), leggi = (n: string): unknown => { const d = z.get(n); if (!d) throw new Error(`Nel backup manca «${n}»`); return JSON.parse(new TextDecoder().decode(d)); };
  const m = leggi('manifesto.json') as Manifesto; controlla(m);
  return anteprima(m, leggi('dati.json'), (n) => Promise.resolve(z.get(n) as BlobPart | undefined), limiti);
}

function controlla(m: Manifesto): void {
  if (m?.format !== FORMATO) throw new Error('Non è un backup di Life is Framed.');
  if (m.schema > SCHEMA_BACKUP) throw new Error('Il backup viene da una versione più recente dell’app: aggiornala e riprova.');
}

/** Controlla indice e righe, e prende le immagini da dove sono: lo ZIP, o i file della seconda copia nell'app Android. */
export async function anteprima(m: Manifesto, grezzi: unknown, file: (nome: string) => Promise<BlobPart | undefined>, limiti?: typeof LIMITI): Promise<Anteprima> {
  controlla(m);
  if (!grezzi || typeof grezzi !== 'object') throw new Error('Il backup è vuoto o rovinato.');
  // Un pacchetto porta solo pezzi della Libreria e un progetto solo il progetto: qualunque altra cosa ci sia dentro (preferenze, indirizzi, collezione) non si guarda nemmeno
  const DATI = m.tipo === 'libreria' ? (['libreria'] as const) : m.tipo === 'progetto' ? (['progetti'] as const) : TUTTI_I_DATI, soli = Object.fromEntries(DATI.map((t) => [t, (grezzi as Record<string, unknown>)[t]]));
  const { righe: dati, scartate } = righeValide(soli), righe = <T extends NomeTabella>(t: T): Tabelle[T][] => (dati[t] ?? []) as Tabelle[T][];
  const conteggi: Manifesto['conteggi'] = Object.fromEntries(DATI.map((t) => [t, righe(t).length]).filter(([, n]) => n)), risorse: Risorsa[] = [];
  if (limiti && righe('libreria').length > limiti.voci) throw new Error('Dentro ci sono troppi pezzi per un pacchetto solo.');
  let finte = 0;
  for (const r of Array.isArray(m.risorse) ? m.risorse : []) {
    const buona = risorsaValida(r); if (!buona || typeof r.file !== 'string') continue; const d = await file(r.file); if (!d) continue;
    // Quello che arriva da altri si controlla anche dentro: dichiara un'immagine e contiene altro, oppure è un'immagine smisurata
    if (limiti && d instanceof Uint8Array) { const q = misureScritte(d); if (!contenutoGiusto(d, buona.tipo) || (q && q.w * q.h > limiti.pixel)) { finte++; continue; } }
    const mini = typeof r.mini === 'string' && /^image\/(jpeg|png|webp)$/.test(r.mini) ? r.mini : null, q = mini ? await file(`${r.file}.mini`) : undefined;
    risorse.push({ ...buona, blob: new Blob([d], { type: buona.mime }), ...(q && mini ? { mini: new Blob([q], { type: mini }) } : {}) });
  }
  const progetti = righe('progetti').map((p) => migra(p));
  return {
    tipo: m.tipo, creato: String(m.creato ?? ''), app: String(m.app ?? ''), conteggi, scartate: scartate + finte, pacchetto: infoValida(m.pacchetto), libreria: righe('libreria'), risorse, foto: risorse.filter((r) => r.tipo === 'foto').length,
    applica: async (come, solo) => {
      let progettoId: string | null = null, scritti = 0;
      const mod: Modifica[] = [];
      if (come === 'sostituisci') for (const t of TABELLE) for (const x of await tutti(t)) mod.push({ t, togli: (x as { id: string }).id } as Modifica);
      if (m.tipo === 'progetto') {
        // Un progetto importato arriva sempre come copia: non sovrascrive quello che c'è già.
        for (const p of progetti) { const c = await prendi('progetti', p.id), n: Progetto = c ? { ...p, id: nuovoId(), titolo: `${p.titolo} (importato)`, revisione: 0 } : p; mod.push({ t: 'progetti', metti: n }); progettoId = n.id; scritti++; }
      } else {
        for (const t of DATI) for (const x of t === 'progetti' ? progetti : righe(t)) {
          if (solo && t === 'libreria' && !solo.has((x as { id: string }).id)) continue;
          if (come === 'unisci' && t === 'valori') { const v = x as Tabelle['valori'], c = await prendi('valori', v.id); if (c) { const n = unisciValori(v.id, c.valore, v.valore); if (n) { mod.push({ t: 'valori', metti: { ...c, valore: n } }); scritti++; } continue; } }
          if (come === 'unisci') { const c = await prendi(t, (x as { id: string }).id); if (c && (!('modificato' in c || 'quando' in c) || cambiata(c) >= cambiata(x))) continue; }
          mod.push({ t, metti: x } as Modifica); scritti++;
        }
      }
      // Prima le foto, poi i dati che le citano: se manca lo spazio, ciò che c'era non viene toccato.
      const via = mod.filter((x) => 'togli' in x), su = mod.filter((x) => 'metti' in x);
      const lascia = await trattieniFoto(); // finché mancano i dati, le foto appena scritte sembrano di nessuno
      try {
        const servono = solo ? new Set<string>() : null; if (servono) for (const x of su) if ('metti' in x) citate(x.metti, servono);
        // Aggiungendo, una foto che c'è già resta com'è: è la stessa, e qui può avere nome, etichette e note più nuovi. Le miniature invece si rifanno.
        const cisono = new Set<string>(); if (come === 'unisci') for (const r of risorse) if (r.tipo !== 'miniatura' && r.tipo !== 'istantanea' && (await prendi('risorse', r.id))?.blob?.size) cisono.add(r.id);
        const prese = risorse.filter((r) => !cisono.has(r.id) && (!servono || servono.has(r.id)));
        for (let i = 0; i < prese.length; i += 12) await scrivi(prese.slice(i, i + 12).map((r): Modifica => ({ t: 'risorse', metti: r })));
        const nuove = new Set(prese.map((r) => r.id));
        await scrivi([...via.filter((x) => !(x.t === 'risorse' && 'togli' in x && nuove.has(x.togli))), ...su]);
      } finally { lascia(); }
      notificaProgetti();
      return { scritti, progettoId };
    },
  };
}
