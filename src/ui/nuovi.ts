// Creazione dei progetti: da una foto, da un modello pronto o da uno salvato.
import { metti } from '../dati/db.ts';
import { notificaProgetti, rinnova } from '../dati/progetti.ts';
import { rendiPersistente } from '../dati/db.ts';
import { modello, type ModelloPronto } from '../modelli/modelli.ts';
import { azioniIn } from '../modelli/operazioni.ts';
import { paginaDaFoto, riempiPosti, type FotoScelta } from '../modelli/pagine.ts';
import type { VoceDi } from './usa.ts';
import type { Pagina, Progetto, TipoProgetto } from '../nucleo/tipi.ts';
import { creaProgetto, NOMI_TIPO, temaDi } from '../nucleo/valori.ts';
import { segnala } from './assistente/eventi.ts';
import { vai } from './percorso.ts';
import { preferenze, temi } from './usa.ts';

let chiesto = false;
/** Salva un progetto nuovo senza aprirlo: chi sta facendo altro resta dov'è. */
export async function salvaNuovo(tipo: TipoProgetto, pagine: Pagina[], x: Partial<Progetto> = {}): Promise<Progetto> {
  const pr = preferenze(), p = creaProgetto(tipo, { pagine, tema: pr.tema, lingua: pr.lingua, revisione: 1, ...x });
  await metti('progetti', p); notificaProgetti();
  if (!chiesto) { chiesto = true; void rendiPersistente(); } // chiede al browser di non buttare via i dati quando ha poco spazio
  return p;
}
/** Salva un progetto nuovo e lo apre nell'editor. */
export async function crea(tipo: TipoProgetto, pagine: Pagina[], x: Partial<Progetto> = {}, apri?: string, /** Pezzo della Libreria da mettere subito nella scena. */ porta?: string): Promise<Progetto> {
  const p = await salvaNuovo(tipo, pagine, x);
  const q = new URLSearchParams({ ...(apri ? { apri } : {}), ...(porta ? { metti: porta } : {}) }).toString();
  vai(`/progetto/${p.id}${q ? `?${q}` : ''}`);
  return p;
}
const datiDa = (f: readonly FotoScelta[]): Partial<Progetto> => { const s = f.find((x) => x.scatto)?.scatto; return s ? { data: s.slice(0, 10) } : {}; };

/** Lo dice alle automazioni: ne parte una solo se la persona l'ha accesa. */
async function dillo(p: Promise<Progetto>, f: readonly FotoScelta[]): Promise<Progetto> { const x = await p, y = { foto: f, progettoId: x.id }; if (f.length) segnala(f.length > 1 ? 'foto-molte' : 'foto', y); segnala('progetto', y); return x; }

export const daFoto = (f: readonly FotoScelta[]): Promise<Progetto> => dillo(crea(f.length > 1 ? 'storia' : 'scena', f.map((x, i) => paginaDaFoto(x, { nome: `Scena ${i + 1}` })), datiDa(f), 'soggetti'), f);
export const daModello = (chiave: string, f: readonly FotoScelta[], titolo = ''): Promise<Progetto> => { const m = modello(chiave) as ModelloPronto; return dillo(crea(m.tipo, azioniIn(m.crea(temaDi(preferenze().tema, temi()), f), preferenze().lingua), { ...datiDa(f), titolo: titolo || (m.tipo === 'scena' ? 'Senza titolo' : m.tipo === 'tavola' ? m.nome : NOMI_TIPO[m.tipo]) }, m.apri), f); };
export function daModelloMio(v: VoceDi<'modello'>, f: readonly FotoScelta[]): Promise<Progetto> { let r = [...f]; const pagine = rinnova(v.dati.pagine).map((p) => { const x = riempiPosti(p, r); r = x.restano; return x.pagina; }); return dillo(crea(v.dati.tipoProgetto as TipoProgetto, pagine, { ...datiDa(f), tema: v.dati.tema, titolo: v.nome }), f); }
