// Backup e ripristino: tutto l'archivio o un solo progetto in un file ZIP con estensione .lifeframed. Resta sul dispositivo, lo sposta chi usa l'app.
import type { Progetto, Risorsa } from '../nucleo/tipi.ts';
import { nuovoId } from '../nucleo/id.ts';
import { prendi, scrivi, TABELLE, tutti, type Modifica, type NomeTabella, type Tabelle } from './db.ts';
import { righeValide } from './convalida.ts';
import { citate, migra, notificaProgetti, risorseDi, trattieniFoto } from './progetti.ts';
import type { VoceLibreria } from './tipi-dati.ts';
import { creaZip, leggiZip, type FileZip } from './zip.ts';

export const FORMATO = 'life-is-framed';
export const SCHEMA_BACKUP = 1;
const DATI = TABELLE.filter((t) => t !== 'risorse');

export interface Manifesto { format: string; schema: number; tipo: 'completo' | 'progetto' | 'libreria'; app: string; creato: string; conteggi: Partial<Record<NomeTabella, number>>; risorse: (Omit<Risorsa, 'blob' | 'mini'> & { file: string; mini: string | null })[] }

const testo = (x: unknown): Uint8Array => new TextEncoder().encode(JSON.stringify(x));
const byte = async (b: Blob): Promise<Uint8Array> => new Uint8Array(await b.arrayBuffer());
const pulito = (s: string): string => s.normalize('NFC').replace(/[^\p{L}\p{N} _.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Senza titolo';
export const nomeFile = (s: string): string => pulito(s).replace(/ /g, '_');

export type DatiArchivio = Partial<{ [T in NomeTabella]: Tabelle[T][] }>;
/** L'indice di un backup: da dove viene, quante righe ha, e di ogni immagine tutto tranne i byte. */
export function manifesto(tipo: Manifesto['tipo'], versione: string, dati: DatiArchivio, risorse: readonly Risorsa[]): Manifesto {
  const conteggi: Manifesto['conteggi'] = {};
  for (const t of DATI) if (dati[t]) conteggi[t] = dati[t].length;
  return { format: FORMATO, schema: SCHEMA_BACKUP, tipo, app: versione, creato: new Date().toISOString(), conteggi, risorse: risorse.map(({ blob: _byte, mini, ...resto }) => ({ ...resto, file: `risorse/${resto.id}`, mini: mini ? mini.type : null })) };
}

async function impacchetta(tipo: Manifesto['tipo'], versione: string, dati: DatiArchivio, ids: readonly string[], avanti?: (fatte: number, tot: number) => void): Promise<Blob> {
  const file: FileZip[] = [], risorse: Risorsa[] = [];
  let n = 0;
  for (const id of ids) {
    const r = await prendi('risorse', id);
    avanti?.(++n, ids.length);
    if (!r) continue;
    file.push({ nome: `risorse/${id}`, dati: await byte(r.blob) });
    if (r.mini) file.push({ nome: `risorse/${id}.mini`, dati: await byte(r.mini) });
    risorse.push(r);
  }
  return new Blob(creaZip([{ nome: 'manifesto.json', dati: testo(manifesto(tipo, versione, dati, risorse)) }, { nome: 'dati.json', dati: testo(dati) }, ...file]) as BlobPart[], { type: 'application/zip' });
}

/** Tutte le righe dell'archivio e le immagini che citano. */
export async function raccogli(senza: readonly NomeTabella[] = []): Promise<{ dati: DatiArchivio; ids: string[] }> {
  const dati: DatiArchivio = {}, ids = new Set<string>();
  for (const t of DATI) if (!senza.includes(t)) { const v = await tutti(t); (dati as Record<string, unknown>)[t] = v; citate(v, ids); }
  return { dati, ids: [...ids] };
}

export async function backupCompleto(versione: string, avanti?: (fatte: number, tot: number) => void): Promise<Blob> { const { dati, ids } = await raccogli(); return impacchetta('completo', versione, dati, ids, avanti); }

export async function backupProgetto(p: Progetto, versione: string): Promise<Blob> {
  const r = risorseDi(p.pagine);
  return impacchetta('progetto', versione, { progetti: [p] }, [...r.immagini, ...r.maschere, ...(p.miniatura ? [p.miniatura] : [])]);
}

/** Che cosa c'è dentro, in parole: «3 progetti, 12 foto». */
export const NOMI_DATI: Partial<Record<NomeTabella, [string, string]>> = { progetti: ['progetto', 'progetti'], diario: ['pagina di diario', 'pagine di diario'], ricordi: ['ricordo', 'ricordi'], luoghi: ['luogo', 'luoghi'], giochi: ['gioco', 'giochi'], copie: ['copia', 'copie'], ricordiGioco: ['ricordo di gioco', 'ricordi di gioco'], libreria: ['cosa nella Libreria', 'cose nella Libreria'], sfide: ['sfida tua', 'sfide tue'] };
export const inParole = (c: Manifesto['conteggi']): string => (Object.entries(c) as [NomeTabella, number][]).filter(([t, n]) => n && NOMI_DATI[t]).map(([t, n]) => `${n} ${NOMI_DATI[t]![n === 1 ? 0 : 1]}`).join(', ');

/** Pacchetto della Libreria: adesivi, temi, modelli e raccolte, con le immagini e i font che usano. */
export async function backupLibreria(voci: readonly VoceLibreria[], versione: string): Promise<Blob> { const ids = new Set<string>(); citate(voci, ids); return impacchetta('libreria', versione, { libreria: [...voci] }, [...ids]); }

export interface Anteprima { tipo: Manifesto['tipo']; creato: string; app: string; conteggi: Manifesto['conteggi']; foto: number; /** Righe non valide, lasciate fuori. */ scartate: number; applica: (come: 'unisci' | 'sostituisci') => Promise<{ scritti: number; progettoId: string | null }> }

/** Apre un backup, lo controlla tutto e dice cosa contiene. Non scrive niente finché non si conferma. */
export async function leggiBackup(f: Blob): Promise<Anteprima> {
  const z = await leggiZip(await byte(f)), leggi = (n: string): unknown => { const d = z.get(n); if (!d) throw new Error(`Nel backup manca «${n}»`); return JSON.parse(new TextDecoder().decode(d)); };
  const m = leggi('manifesto.json') as Manifesto; controlla(m);
  return anteprima(m, leggi('dati.json'), (n) => Promise.resolve(z.get(n) as BlobPart | undefined));
}

function controlla(m: Manifesto): void {
  if (m?.format !== FORMATO) throw new Error('Non è un backup di Life is Framed.');
  if (m.schema > SCHEMA_BACKUP) throw new Error('Il backup viene da una versione più recente dell’app: aggiornala e riprova.');
}

/** Controlla indice e righe, e prende le immagini da dove sono: lo ZIP, o i file della seconda copia nell'app Android. */
export async function anteprima(m: Manifesto, grezzi: unknown, file: (nome: string) => Promise<BlobPart | undefined>): Promise<Anteprima> {
  controlla(m);
  if (!grezzi || typeof grezzi !== 'object') throw new Error('Il backup è vuoto o rovinato.');
  const { righe: dati, scartate } = righeValide(grezzi as Record<string, unknown>), righe = <T extends NomeTabella>(t: T): Tabelle[T][] => (dati[t] ?? []) as Tabelle[T][];
  const conteggi: Manifesto['conteggi'] = Object.fromEntries(DATI.map((t) => [t, righe(t).length]).filter(([, n]) => n)), risorse: Risorsa[] = [];
  for (const r of Array.isArray(m.risorse) ? m.risorse : []) {
    const d = typeof r.id === 'string' ? await file(r.file) : undefined; if (!d) continue;
    const { file: _f, mini, ...resto } = r, q = mini ? await file(`${r.file}.mini`) : undefined;
    risorse.push({ ...resto, blob: new Blob([d], { type: r.mime }), ...(q && mini ? { mini: new Blob([q], { type: mini }) } : {}) });
  }
  const progetti = righe('progetti').map((p) => migra(p));
  return {
    tipo: m.tipo, creato: String(m.creato ?? ''), app: String(m.app ?? ''), conteggi, scartate, foto: risorse.filter((r) => r.tipo === 'foto').length,
    applica: async (come) => {
      let progettoId: string | null = null, scritti = 0;
      const mod: Modifica[] = [];
      if (come === 'sostituisci') for (const t of TABELLE) for (const x of await tutti(t)) mod.push({ t, togli: (x as { id: string }).id } as Modifica);
      if (m.tipo === 'progetto') {
        // Un progetto importato arriva sempre come copia: non sovrascrive quello che c'è già.
        for (const p of progetti) { const c = await prendi('progetti', p.id), n: Progetto = c ? { ...p, id: nuovoId(), titolo: `${p.titolo} (importato)`, revisione: 0 } : p; mod.push({ t: 'progetti', metti: n }); progettoId = n.id; scritti++; }
      } else {
        for (const t of DATI) for (const x of t === 'progetti' ? progetti : righe(t)) {
          if (come === 'unisci') { const c = (await prendi(t, (x as { id: string }).id)) as { modificato?: number } | undefined, mio = c?.modificato ?? (c ? Infinity : 0); if (c && mio >= ((x as { modificato?: number }).modificato ?? 0)) continue; }
          mod.push({ t, metti: x } as Modifica); scritti++;
        }
      }
      // Prima le foto, poi i dati che le citano: se manca lo spazio, ciò che c'era non viene toccato.
      const via = mod.filter((x) => 'togli' in x), su = mod.filter((x) => 'metti' in x);
      const lascia = await trattieniFoto(); // finché mancano i dati, le foto appena scritte sembrano di nessuno
      try {
        for (let i = 0; i < risorse.length; i += 12) await scrivi(risorse.slice(i, i + 12).map((r): Modifica => ({ t: 'risorse', metti: r })));
        const nuove = new Set(risorse.map((r) => r.id));
        await scrivi([...via.filter((x) => !(x.t === 'risorse' && 'togli' in x && nuove.has(x.togli))), ...su]);
      } finally { lascia(); }
      notificaProgetti();
      return { scritti, progettoId };
    },
  };
}
