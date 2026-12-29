// Fa i file: immagini, PDF, video, storie interattive. Lavora fuori dalla finestra «Esporta», che si può chiudere senza fermare niente.
import { nomeFile } from '../../dati/backup.ts';
import { segnaEsportazione } from '../../dati/esportazioni.ts';
import { creaZip } from '../../dati/zip.ts';
import { esportaFotogrammi, esportaGif, esportaImmagine, esportaPannelli, esportaPdf, esportaVideo, foglioStoria, type Note } from '../../esporta/esporta.ts';
import type { Contenitore } from '../../esporta/contenitori.ts';
import { storiaInUnFile } from '../../esporta/interattiva.ts';
import { disponi, scalaOriginale } from '../../esporta/rendi.ts';
import { haSalti, percorso } from '../../esporta/sequenza.ts';
import { haTempi, perFilmato } from '../../modelli/comparse.ts';
import { nelFormato, nelNome } from '../../modelli/formati.ts';
import { comeNata } from '../../modelli/nascita.ts';
import { PROFILI } from '../../modelli/profili.ts';
import type { Pagina, ProfiloEsportazione, Progetto } from '../../nucleo/tipi.ts';
import { tieniAcceso } from '../../servizi/acceso.ts';
import { annota } from '../../servizi/diagnostica.ts';
import { nativo } from '../../servizi/piattaforma.ts';
import { salvaFile } from '../../servizi/salva.ts';
import { segnala } from '../assistente/eventi.ts';
import { avvisa, conferma, segnalaErrore } from '../avvisi.tsx';
import { apriLavoro, chiudiLavoro, inLavoro, segnaLavoro, type FileFatto } from '../lavori.ts';
import { fruscio } from '../suonini.ts';
import { cambiaPreferenze, preferenze } from '../usa.ts';
import { segnaUso } from '../usi.ts';
import { CHE, type Cosa, type Rifai } from './rifai.ts';

/** Tutto ciò che si è scelto nella finestra. */
export interface Scelte {
  progetto: Progetto; indice: number; cosa: Cosa; prof: ProfiloEsportazione; nome: string; trasparente: boolean; lati: { video: number; gif: number; fotogrammi: number }; ritmi: { gif: number; fotogrammi: number }; tipoFoto: 'jpeg' | 'png'; secondi: number;
  conNote: boolean; segui: boolean; fermi: boolean | null; disegna: boolean; tipo: Contenitore | null; /** I rapporti da fare insieme. */ formati: readonly string[]; /** Gli stati della scena, per raccontare com'è nata. */ passi: readonly Pagina[]; dalVivo: boolean;
}
export const NOMI_COSA: Record<Cosa, string> = { pagina: 'l’immagine', tutte: 'le immagini', formati: 'i formati', pdf: 'il PDF', foglio: 'lo storyboard', pannelli: 'le vignette', video: 'il video', gif: 'la GIF', fotogrammi: 'i fotogrammi', nascita: 'il video di com’è nata', interattiva: 'la storia interattiva' };
type Prodotto = { blob: Blob; nome: string; w?: number; h?: number } & Note;

export const paginaDi = (x: Pick<Scelte, 'progetto' | 'indice'>): Pagina => x.progetto.pagine[x.indice] ?? x.progetto.pagine[0]!;
/** Le scene da riprendere: tutte, quelle del percorso scelto, o i passi di com'è nata. */
export function sceneDi(x: Scelte): Pagina[] {
  const { pagine } = x.progetto; if (x.cosa === 'nascita') return comeNata(x.passi, paginaDi(x)); const scene = pagine.length < 2 ? [paginaDi(x)] : haSalti(pagine) && x.segui ? percorso(pagine) : pagine;
  return perFilmato(scene, { fermi: x.fermi, disegna: x.disegna, ...(pagine.length > 1 ? {} : { durata: x.secondi }) });
}

const zip = async (f: readonly { blob: Blob; nome: string }[]): Promise<Blob> => new Blob(creaZip(await Promise.all(f.map(async (x) => ({ nome: x.nome, dati: new Uint8Array(await x.blob.arrayBuffer()) })))) as BlobPart[], { type: 'application/zip' });
async function produci(x: Scelte, segno: (fatto: number, tot: number) => void, ferma: AbortSignal): Promise<Prodotto[]> {
  const { progetto, indice, prof, cosa } = x, p = paginaDi(x), molte = progetto.pagine.length > 1, note: Note = { ridotta: false, mancano: 0 }, base = nomeFile(x.nome || 'Life is Framed'), ext = prof.formato === 'png' ? 'png' : 'jpg', passo = (fatto: number, tot: number): void => { ferma.throwIfAborted(); segno(fatto, tot); };
  /** Nel browser più immagini diventano un solo ZIP; sul telefono vanno tutte in galleria. */
  const impacca = async (f: Prodotto[]): Promise<Prodotto[]> => (nativo || f.length < 2 ? f : [{ blob: await zip(f), nome: `${base}.zip`, ridotta: f.some((y) => y.ridotta), mancano: Math.max(...f.map((y) => y.mancano)) }]);
  const film = (): Pagina[] => sceneDi(x);
  switch (cosa) {
    case 'pagina': { const r = await esportaImmagine(p, prof, x.trasparente); return [{ blob: r.blob, nome: `${base}${molte ? `_${String(indice + 1).padStart(2, '0')}` : ''}.${ext}`, w: r.w, h: r.h, ridotta: r.resa.ridotta, mancano: r.resa.mancano.length }]; }
    case 'tutte': { const f: Prodotto[] = []; for (const [i, q] of progetto.pagine.entries()) { const r = await esportaImmagine(q, prof, x.trasparente); f.push({ blob: r.blob, nome: `${base}_${String(i + 1).padStart(2, '0')}.${ext}`, ridotta: r.resa.ridotta, mancano: r.resa.mancano.length }); passo(i + 1, progetto.pagine.length); } return impacca(f); }
    case 'formati': { const f: Prodotto[] = [], intero: ProfiloEsportazione = { ...prof, w: 0, h: 0, adatta: 'originale' }; delete intero.stampa; for (const [i, k] of x.formati.entries()) { const r = await esportaImmagine(nelFormato(p, k), intero, x.trasparente); f.push({ blob: r.blob, nome: `${base}_${nelNome(k)}.${ext}`, w: r.w, h: r.h, ridotta: r.resa.ridotta, mancano: r.resa.mancano.length }); passo(i + 1, x.formati.length); } return impacca(f); }
    case 'pdf': return [{ blob: await esportaPdf(progetto.pagine, prof, progetto.titolo, passo, note), nome: `${base}.pdf`, ...note }];
    case 'foglio': return [{ blob: await foglioStoria(progetto.pagine, progetto.titolo, x.conNote, passo, note), nome: `${base}_storyboard.png`, ...note }];
    case 'pannelli': return impacca((await esportaPannelli(p, prof, note)).map((y) => ({ blob: y.blob, nome: `${base}_${y.nome}.${ext}`, ...note })));
    case 'video': case 'nascita': { const r = await esportaVideo(film(), { lato: x.lati.video, ...(cosa === 'video' ? { secondi: x.secondi } : {}), audio: cosa === 'video' ? progetto.audio ?? [] : [], tipo: x.tipo ?? undefined, avanti: segno, ferma, note, intoppo: annota }); return [{ blob: r.blob, nome: `${base}${cosa === 'nascita' ? '_nascita' : ''}.${r.estensione}`, ...note }]; }
    case 'gif': return [{ blob: await esportaGif(film(), { lato: x.lati.gif, secondi: x.secondi, fps: x.ritmi.gif, avanti: segno, ferma, note }), nome: `${base}.gif`, ...note }];
    case 'fotogrammi': { const f = await esportaFotogrammi(film(), { lato: x.lati.fotogrammi, secondi: x.secondi, fps: x.ritmi.fotogrammi, formato: x.tipoFoto, avanti: segno, ferma, note }); return [{ blob: await zip(f.map((y) => ({ blob: y.blob, nome: `${base}_${y.nome}.${x.tipoFoto === 'png' ? 'png' : 'jpg'}` }))), nome: `${base}_fotogrammi.zip`, ...note }]; }
    case 'interattiva': return [{ blob: await storiaInUnFile(progetto, x.nome || progetto.titolo, passo, note), nome: `${base}.html`, ...note }];
  }
}

/** Le scelte con cui si parte: quelle dell'esportazione da ripetere, quelle dell'ultima volta, oppure le solite. */
export function partenza(progetto: Progetto, indice: number, profili: readonly ProfiloEsportazione[], passi: readonly Pagina[], rifai?: Rifai | null, ultima = false): Scelte {
  const u = ultima ? preferenze().esporta : null, molte = progetto.pagine.length > 1, q = progetto.pagine[indice] ?? progetto.pagine[0]!, voluta = rifai?.cosa ?? u?.cosa, buona = CHE.find((c) => c === voluta && (molte || !['tutte', 'foglio', 'interattiva'].includes(c)) && (progetto.tipo === 'tavola' || c !== 'pannelli')), b = profili.find((x) => x.id === progetto.profilo) ?? profili.find((x) => x.id === preferenze().profilo) ?? PROFILI[0]!;
  return {
    progetto, indice, passi, cosa: buona ?? 'pagina', prof: rifai?.prof ?? u?.prof ?? { ...b, qualita: b.personale ? b.qualita : preferenze().qualita }, nome: progetto.titolo, trasparente: u?.trasparente ?? false, lati: u?.lati ?? { video: 1280, gif: 480, fotogrammi: 1920 }, ritmi: u?.ritmi ?? { gif: 10, fotogrammi: 24 }, tipoFoto: u?.tipoFoto ?? 'jpeg',
    secondi: q.camera || haTempi(q) || q.elementi.some((e) => (e.tipo === 'foto' && e.cambio) || (e.tipo === 'confronto' && e.scorre)) ? Math.max(1, Math.min(20, Math.round(q.durata))) : 6, // una scena già montata dura quanto si è deciso nel montaggio
    conNote: true, segui: true, fermi: null, disegna: !molte, tipo: null, formati: preferenze().formati, dalVivo: false,
  };
}
/** Le scelte da ritrovare la prossima volta, e quelle con cui parte «Esporta» tenuto premuto. */
export const ricordaScelte = (x: Scelte): void => cambiaPreferenze({ profilo: x.prof.personale || PROFILI.some((y) => y.id === x.prof.id) ? x.prof.id : preferenze().profilo, qualita: x.prof.qualita, ...(x.formati.length ? { formati: [...x.formati] } : {}), esporta: { cosa: x.cosa, prof: x.prof, trasparente: x.trasparente, lati: x.lati, ritmi: x.ritmi, tipoFoto: x.tipoFoto } });

export interface InCorso { id: number; /** I file, o null se è stata fermata o non è riuscita. */ fine: Promise<FileFatto[] | null> }
/** Comincia un'esportazione. «salva» falso prepara il file senza scriverlo: serve a condividerlo. */
export function esporta(x: Scelte, salva: boolean): InCorso {
  const c = new AbortController(), film = x.cosa === 'video' || x.cosa === 'gif' || x.cosa === 'fotogrammi' || x.cosa === 'nascita', id = apriLavoro({ titolo: x.progetto.titolo, che: NOMI_COSA[x.cosa], fatto: 0, tot: 1, dalVivo: film && x.dalVivo, inFondo: false, ferma: () => c.abort() }), lascia = film ? tieniAcceso() : () => {}, sullo = (): boolean => inLavoro().find((l) => l.id === id)?.inFondo ?? false;
  const fai = async (): Promise<FileFatto[] | null> => {
    try {
      const f = await produci(x, (fatto, tot) => segnaLavoro(id, { fatto, tot }), c.signal); c.signal.throwIfAborted();
      // Un file senza una foto non si salva di nascosto: prima lo si dice, e decide chi esporta
      if (f.some((y) => y.mancano) && !(await conferma({ titolo: 'Nel file manca qualcosa', testo: 'Una foto, una selezione o un suono di questo progetto non è più su questo dispositivo: il file uscirebbe senza. Se ce l’hai ancora, aggiungila di nuovo e poi esporta.', si: 'Salva lo stesso', no: 'Non salvare' }))) return null;
      let dove = ''; if (salva) for (const y of f) dove = (await salvaFile(y.blob, y.nome)).dove;
      ricordaScelte(x); segnaUso('esporta'); if (salva) { fruscio('carta'); avvisa(sullo() ? `«${x.progetto.titolo}» è pronto. Salvato in ${dove}` : `Salvato in ${dove}`); } segnala('esportato', { progettoId: x.progetto.id });
      const d = disponi(paginaDi(x), x.prof, scalaOriginale(paginaDi(x)));
      void segnaEsportazione({ progettoId: x.progetto.id, titolo: x.progetto.titolo, nome: f[0]!.nome, cosa: x.cosa, w: f[0]!.w ?? (x.cosa === 'pdf' ? d.w : 0), h: f[0]!.h ?? (x.cosa === 'pdf' ? d.h : 0), byte: f.reduce((s, y) => s + y.blob.size, 0), dove, prof: ['pagina', 'tutte', 'pdf', 'pannelli', 'formati'].includes(x.cosa) ? x.prof : null }).catch((e: unknown) => annota(e));
      return f.map((y) => ({ ...y, dove }));
    } catch (e) { if ((e as Error).name !== 'AbortError') segnalaErrore(e, 'Esportazione non riuscita.', () => { esporta(x, salva); inFondo(id); }); return null; } finally { lascia(); chiudiLavoro(id); }
  };
  return { id, fine: fai() };
}
/** Chiudendo la finestra il lavoro va avanti: da lì in poi si vede in una riga. */
export const inFondo = (id: number | null): void => { for (const l of inLavoro()) if (!l.inFondo && (id === null || l.id >= id)) segnaLavoro(l.id, { inFondo: true }); };
