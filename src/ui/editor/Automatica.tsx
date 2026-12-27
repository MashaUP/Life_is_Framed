// «Fai tu»: la scena composta da sola a partire dalla foto. Un tasto solo, un passo solo nella cronologia, tutto correggibile.
import { useState, type ReactElement } from 'react';
import { Check, Plus, Sparkles, X } from 'lucide-react';
import type { Trovato } from '../../ai/guarda.ts';
import { Interrotto } from '../../ai/tipi.ts';
import { componiScena, conCose, fotoDi, guarda, nomeVisto, SCENA_PRONTA, vista, type OpzioniScena, type Scena } from '../../ai/scena.ts';
import { aggiungi, soggetti, togli } from '../../modelli/operazioni.ts';
import type { ElFoto, Id, Pagina } from '../../nucleo/tipi.ts';
import { avvisa, segnalaErrore } from '../avvisi.tsx';
import { Cursore, Levetta, Scelte } from '../comuni.tsx';
import { motore, permessoAi } from '../occhi.ts';
import { cambiaPreferenze, usePreferenze, useTelefono } from '../usa.ts';
import { t } from '../../nucleo/lingue.ts';
import { Sezione } from './controlli.tsx';
import { useEditore, usePagina, useStato, type Editore } from './stato.ts';


/** Fa un lavoro con l'indicatore e il tasto per interromperlo. */
export async function conAttesa<T>(ed: Editore, testo: string, f: (avanti: (s: string) => void, segnale: AbortSignal) => Promise<T>): Promise<T | null> {
  if (ed.stato.occupato) return null;
  const c = new AbortController(); ed.imposta({ occupato: testo, ferma: () => c.abort() });
  try { return await f((s) => { if (!c.signal.aborted) ed.imposta({ occupato: s }); }, c.signal); } catch (e) { if (e instanceof Interrotto || c.signal.aborted) avvisa('Interrotto. La scena è rimasta com’era.'); else segnalaErrore(e); return null; } finally { ed.imposta({ occupato: null, ferma: null }); }
}

/** Mette nella pagina ciò che è stato composto, senza toccare quello che nel frattempo è cambiato. */
export function applicaScena(ed: Editore, prima: Pagina, s: Scena, nome: string): void {
  const nuovi = s.pagina.elementi.filter((e) => !prima.elementi.some((x) => x.id === e.id));
  ed.modifica(nome, (p) => (p === prima ? s.pagina : aggiungi(p, nuovi)), null, s.creati[0] ? [s.creati[0].id] : []);
}

export async function scenaDaSola(ed: Editore, o: OpzioniScena = SCENA_PRONTA, solo?: readonly Trovato[]): Promise<Scena | null> {
  const prima = ed.pagina, f = fotoDi(prima, ed.fotoAttiva?.id ?? null), chi = motore();
  if (!f?.risorsa || !chi) { avvisa('Aggiungi prima una foto: la scena parte da lì.'); ed.apri('foto'); return null; }
  if (!(await permessoAi())) return null;
  const s = await conAttesa(ed, 'Guardo la foto…', async (avanti, segnale) => componiScena(prima, f, ed.tema, ed.stato.progetto.lingua, o, chi, avanti, segnale, await guarda(f, chi, avanti, segnale), solo));
  if (!s || ed.chiuso) return null;
  if (!s.creati.length) { avvisa('Nella foto ci sono già tutte le cose che riconosco, con nome e azioni.'); return s; }
  applicaScena(ed, prima, s, 'Scena automatica'); ed.usa('seleziona'); ed.scegli([]);
  avvisa(s.creati.length === 1 ? `Fatto: ho messo in scena «${s.creati[0]!.nome}».` : `Fatto: ho messo in scena ${s.creati.map((c) => c.nome).join(', ')}.`, { dura: 9000, azione: { nome: t('Annulla¦passo'), fai: () => ed.annulla() } });
  return s;
}

function Trovati({ f, o }: { f: ElFoto; o: OpzioniScena }): ReactElement | null {
  const ed = useEditore(), p = usePagina(), occupato = useStato((s) => s.occupato), a = vista(f.risorsa), lingua = useStato((s) => s.progetto.lingua);
  if (!a) return null;
  const miei = soggetti(p).filter((s) => s.foto === f.id && s.riquadro), di = (t: Trovato): Id | undefined => miei.find((s) => { const r = s.riquadro!, q = t.riquadro, w = Math.min(r.x + r.w, q.x + q.w) - Math.max(r.x, q.x), h = Math.min(r.y + r.h, q.y + q.h) - Math.max(r.y, q.y); return w > 0 && h > 0 && (w * h) / (r.w * r.h + q.w * q.h - w * h) > 0.35; })?.id;
  return (
    <div className="trovati">
      <h4 className="titoletto">Trovato nella foto</h4>
      {!a.trovati.length && <p className="tenue">Niente che conosco. Indica tu il soggetto con lo strumento Guidata.</p>}
      <div className="gettoni">{conCose(a).map((t, i) => { const id = di(t), nome = nomeVisto(t, lingua); return <button key={i} type="button" className="gettone" aria-pressed={!!id} disabled={!!occupato} title={id ? 'Toccalo per toglierlo dalla scena' : t.suo ? 'Somiglia a quello che hai chiamato così in un’altra foto. Toccalo per metterlo in scena' : `Sicurezza ${Math.round(t.punti * 100)}%. Toccalo per metterlo in scena`} onClick={() => { if (id) ed.modifica(`Togli «${nome}»`, (q) => togli(q, [id, ...q.elementi.filter((e) => e.soggetto === id).map((e) => e.id)]), null, []); else void scenaDaSola(ed, o, [t]); }}>{id ? <Check size={13} /> : <Plus size={13} />}{nome}<small>{t.suo ? t.cosa.nomi[lingua].toLowerCase() : `${Math.round(t.punti * 100)}%`}</small></button>; })}</div>
    </div>
  );
}

/** La sezione in cima al cassetto dei soggetti. */
export function Automatica(): ReactElement {
  const ed = useEditore(), p = usePagina(), { scena } = usePreferenze(), occupato = useStato((s) => s.occupato), f = fotoDi(p, ed.fotoAttiva?.id ?? null), o: OpzioniScena = { ...SCENA_PRONTA, ...scena }, su = (x: Partial<OpzioniScena>): void => cambiaPreferenze({ scena: { ...o, ...x } });
  return (
    <Sezione titolo="Automatico">
      <p className="tenue aiuto">Riconosce le cose nella foto, le ritaglia, disegna i contorni e scrive nomi e azioni. Poi correggi quello che vuoi.</p>
      <button type="button" className="p primo largo" disabled={!f || !!occupato} onClick={() => void scenaDaSola(ed, o)}><Sparkles size={18} />Crea la scena da sola</button>
      {f && <Trovati f={f} o={o} />}
      <Cursore nome="Soggetti al massimo" valore={o.quanti} min={1} max={6} base={SCENA_PRONTA.quanti} cambia={(quanti) => su({ quanti })} />
      <Scelte etichetta="Azioni per soggetto" valore={String(o.azioni)} cambia={(v) => su({ azioni: Number(v) })} voci={['0', '1', '2', '3', '4'].map((v) => ({ v, nome: v === '0' ? 'Niente azioni' : v, titolo: v === '0' ? 'Solo contorno e nome' : v === '1' ? 'Un’azione' : `${v} azioni` }))} />
      <Levetta nome="Scrivi i nomi" attiva={o.nomi} cambia={(nomi) => su({ nomi })} />
    </Sezione>
  );
}

/** Con una foto nuova e nessun soggetto, il primo passo si offre da solo: un tasto sotto la scena, che si può chiudere. */
export function InvitoAutomatico(): ReactElement | null {
  const ed = useEditore(), p = usePagina(), strumento = useStato((s) => s.strumento), occupato = useStato((s) => s.occupato), confronto = useStato((s) => s.confronto), telefono = useTelefono(), aperto = useStato((s) => s.cassetto === 'soggetti' && (!telefono || s.foglio === 'cassetto')), id = useStato((s) => s.progetto.id), [via, setVia] = useState(() => { try { return sessionStorage.getItem('lif:invito') ?? ''; } catch { return ''; } }), { scena } = usePreferenze();
  if (via === id || aperto || (strumento !== 'seleziona' && strumento !== 'guidata') || occupato || confronto || p.modo === 'diario' || p.elementi.some((e) => e.tipo !== 'foto' && e.tipo !== 'overlay') || !fotoDi(p, null) || !motore()) return null;
  const chiudi = (): void => { setVia(id); try { sessionStorage.setItem('lif:invito', id); } catch { /* senza memoria resta chiuso finché l'editor è aperto */ } };
  return <div className="sopra-palco invito-ai"><button type="button" className="p primo" onClick={() => void scenaDaSola(ed, { ...SCENA_PRONTA, ...scena })}><Sparkles size={17} />Crea la scena da sola</button><button type="button" className="pi mini" aria-label="Chiudi il suggerimento" title="Chiudi" onClick={chiudi}><X size={16} /></button></div>;
}
