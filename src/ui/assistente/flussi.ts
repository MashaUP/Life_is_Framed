// Fa correre le automazioni: aspetta che la scena sia aperta, controlla le condizioni, prepara la bozza con gli strumenti dell'assistente e avvisa una volta sola.
import { useSyncExternalStore } from 'react';
import { automazioneValida, tocca, valgono, vuoleVedere, type Automazione, type Evento, type Successo } from '../../ai/automazioni.ts';
import { fotoProgetto, immagini } from '../../ai/archivio.ts';
import { fornitori } from '../../ai/fornitori.ts';
import { conCose, guarda } from '../../ai/scena.ts';
import { ascolta, leggiValore, prendi, scriviValore } from '../../dati/db.ts';
import type { ElFoto, Progetto } from '../../nucleo/tipi.ts';
import { creaFoto } from '../../nucleo/valori.ts';
import { t } from '../../nucleo/lingue.ts';
import { annota } from '../../servizi/diagnostica.ts';
import { editoreAperto, quandoCambiaEditore } from '../aperto.ts';
import { avvisa } from '../avvisi.tsx';
import type { FotoLetta } from '../comuni.tsx';
import { leggi } from '../percorso.ts';
import { preferenze } from '../usa.ts';
import * as cervello from './cervello.ts';
import { CASSETTO, inSilenzio, type Fatto } from './eventi.ts';

// ── L'elenco ────────────────────────────────────────────────────────────────────────────────────────────────

const MASSIMO = 40;
let elenco: readonly Automazione[] | null = null; const sentono = new Set<() => void>();
const avvisaTutti = (): void => { for (const f of sentono) f(); };
async function rileggi(): Promise<readonly Automazione[]> { const v = await leggiValore<{ elenco?: unknown } | null>(CASSETTO, null); elenco = (Array.isArray(v?.elenco) ? v.elenco : []).map(automazioneValida).filter((a) => !!a).slice(0, MASSIMO); avvisaTutti(); return elenco; }
ascolta((e) => { if (e === 'valori') void rileggi().catch((x: unknown) => annota(x)); });
const ora = async (): Promise<readonly Automazione[]> => elenco ?? rileggi();
async function scriviTutte(l: readonly Automazione[]): Promise<void> { elenco = l; avvisaTutti(); await scriviValore(CASSETTO, { schema: 1, elenco: l }); }
export async function salvaAutomazione(a: Automazione): Promise<void> { const l = await ora(), v = automazioneValida({ ...a, modificata: Date.now() }); if (!v) throw new Error(t('Questa automazione non è completa.')); if (!l.some((x) => x.id === a.id) && l.length >= MASSIMO) throw new Error(t('Sono già {1}: togline una prima di aggiungerne altre.', MASSIMO)); await scriviTutte(l.some((x) => x.id === a.id) ? l.map((x) => (x.id === a.id ? v : x)) : [v, ...l]); }
export async function togliAutomazione(id: string): Promise<() => Promise<void>> { const prima = await ora(); await scriviTutte(prima.filter((x) => x.id !== id)); return () => scriviTutte(prima); }
export function useAutomazioni(): readonly Automazione[] | null { const v = useSyncExternalStore((f) => { sentono.add(f); if (!elenco) void rileggi().catch((e: unknown) => annota(e)); return () => { sentono.delete(f); }; }, () => elenco); return v; }

// ── Quando succede qualcosa ─────────────────────────────────────────────────────────────────────────────────

let fila: Promise<void> = Promise.resolve();
/** Una alla volta, nell'ordine in cui le cose sono successe. */
export function arriva(x: Fatto): void { fila = fila.then(() => lavora(x)).catch((e: unknown) => annota(e)); }

/** Se il progetto si sta aprendo si aspetta che sia davanti: così i passi lavorano sulla scena vera e un «Annulla» basta. */
async function davanti(id: string | null): Promise<ReturnType<typeof editoreAperto>> {
  const qui = (): ReturnType<typeof editoreAperto> => { const e = editoreAperto(); return e && e.stato.progetto.id === id ? e : null; }; if (!id || qui() || !leggi().startsWith(`/progetto/${id}`)) return qui();
  return new Promise((ok) => { const via = quandoCambiaEditore(() => { if (qui()) fine(); }), fine = (): void => { clearTimeout(limite); via(); ok(qui()); }, limite = setTimeout(fine, 8000); });
}
async function successo(x: Fatto, a: Automazione, progetto: Progetto | null): Promise<Successo> {
  let viste: Successo['viste'] = null; const f = x.foto[0], occhi = fornitori().find((q) => q.riconosci) ?? null;
  if (f && a.vede && vuoleVedere(a) && preferenze().ai && occhi) { const e: ElFoto = { ...creaFoto({ w: f.w, h: f.h }), risorsa: f.id, origine: { w: f.w, h: f.h } }; viste = [...new Set(conCose(await guarda(e, occhi, () => {}, new AbortController().signal)).filter((q) => q.punti > 0.4).map((q) => q.cosa.categoria))]; }
  return { evento: x.evento, foto: x.foto, progetto, giocoId: x.giocoId, viste, adesso: new Date() };
}
async function lavora(x: Fatto): Promise<void> {
  const mie = (await ora()).filter((a) => a.accesa && a.evento === x.evento && a.azioni.length && tocca(a, new Date())); if (!mie.length) return;
  const ed = await davanti(x.progettoId), progetto = ed?.stato.progetto ?? (x.progettoId ? (await prendi('progetti', x.progettoId)) ?? null : null), incerte = x.foto.length ? x.foto.some((f) => !f.w) : !!progetto;
  // Chi dà la notizia può sapere solo di che progetto o di che foto si parla: misure e date si leggono dall'archivio
  const y: Fatto = { ...x, giocoId: x.giocoId ?? progetto?.giocoId ?? null, foto: incerte ? await immagini(x.foto.length ? x.foto.map((f) => f.id) : fotoProgetto(progetto!)) : x.foto };
  for (const a of mie) if (valgono(a, await successo(y, a, progetto))) await avvia(a, y);
}

const lette = (f: Fatto['foto']): FotoLetta[] => f.map((x) => ({ id: x.id, w: x.w, h: x.h, nome: x.nome ?? '', scatto: x.scatto ?? '' }));
/** Esegue un'automazione adesso. «guarda» = l'ha chiesto la persona: si apre il pannello invece di avvisare. */
export async function avvia(a: Automazione, x: Omit<Fatto, 'evento'> & { evento?: Evento }, guardala = false): Promise<void> {
  const ed = editoreAperto(), sulPosto = !!ed && (!x.progettoId || ed.stato.progetto.id === x.progettoId), id = await inSilenzio(() => cervello.chiedi(a.nome || t('Automazione'), sulPosto ? [] : lette(x.foto), a.azioni, { flusso: { id: a.id, nome: a.nome, livello: a.livello, vede: a.vede, scrive: a.scrive }, giocoId: x.giocoId, mostra: guardala })), q = id ? cervello.turno(id) : undefined;
  const ultima = Date.now(), esito = !q ? '' : q.stato === 'errore' ? q.errore : q.stato === 'pronto' ? t('Ha preparato una bozza.') : q.stato === 'consigli' ? t('Ha dato un consiglio.') : q.esito || t('Ha guardato, senza cambiare niente.'); await scriviTutte((await ora()).map((y) => (y.id === a.id ? { ...y, ultima, volte: y.volte + 1, esito } : y)));
  if (guardala || !q) return; const vedi = { nome: t('Guarda'), fai: () => cervello.apri(true) };
  // Un avviso solo, e solo se c'è qualcosa da vedere: gli intoppi restano scritti nella pagina delle automazioni
  if (q.stato === 'pronto') avvisa(t('«{1}»: la bozza è pronta', a.nome), { azione: vedi, dura: 9000 }); else if (q.stato === 'consigli') avvisa(t('«{1}» ha un consiglio', a.nome), { azione: vedi, dura: 7000 }); else if (q.stato === 'fatto' && q.disfa) avvisa(`«${a.nome}»: ${q.esito}`, { azione: { nome: t('Annulla¦passo'), fai: () => void cervello.disfa(q.id) }, dura: 9000 }); else if (q.stato === 'risposta' && q.bozza && (q.bozza.trovate.length || q.bozza.note.some((n) => n.colori))) avvisa(t('«{1}» ha trovato qualcosa', a.nome), { azione: vedi, dura: 7000 });
}
