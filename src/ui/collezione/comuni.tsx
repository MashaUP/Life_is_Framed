// Pezzi della Collezione: copertine, moduli di gioco e copia, azioni su una scheda.
import { segnala } from '../assistente/eventi.ts';
import { useMemo, useState, type ReactElement } from 'react';
import { Check, CheckCheck, ChevronDown, Circle, Pause, Play, Plus, Trophy, X } from 'lucide-react';
import { copiePerGioco, doppione, NOMI_POSSESSO, NOMI_STATO, NOMI_VOCE, nuovaCopia, nuovoGioco, possesso, semina, eCompletato } from '../../dati/collezione.ts';
import { metti, scrivi, tutti, type Modifica } from '../../dati/db.ts';
import { dataLunga } from '../../dati/ricordi.ts';
import type { Copia, Franchise, Gioco, StatoGioco, TipoVoce } from '../../dati/tipi-dati.ts';
import { EDIZIONI, NEGOZI, PIATTAFORME, VERSIONE_CATALOGO } from '../../modelli/catalogo.ts';
import { nuovoId } from '../../nucleo/id.ts';
import { eliminaPerOra, segnalaErrore } from '../avvisi.tsx';
import { butta, type Ritocco } from '../../dati/cestino.ts';
import { Area, Campo, CampoEtichette, Finestra, Foto, Menu, ScegliFoto, Scelte, Tendina, Testo } from '../comuni.tsx';
import { Disegno } from '../disegno.tsx';
import { frontespizio } from '../frontespizio.ts';
import { Piede, useModulo } from '../diario/moduli.tsx';
import { cambiaPreferenze, preferenze, useTabella, useTrattieniFoto } from '../usa.ts';
import { eNomeDato, linguaApp, t as tt, tn } from '../../nucleo/lingue.ts';

// ── Catalogo iniziale ───────────────────────────────────────────────────────────────────────────────────────

/** Aggiunge le voci del catalogo mai viste. Si può chiamare quante volte si vuole. */
export async function assicuraCatalogo(): Promise<void> {
  if (preferenze().catalogo >= VERSIONE_CATALOGO) return;
  const s = semina(await tutti('franchise'), await tutti('giochi'), preferenze().catalogo);
  await scrivi([...s.franchise.map((f): Modifica => ({ t: 'franchise', metti: f })), ...s.giochi.map((g): Modifica => ({ t: 'giochi', metti: g }))]);
  cambiaPreferenze({ catalogo: s.versione });
}

export interface Dati { giochi: Gioco[]; copie: Copia[]; franchise: Franchise[]; per: Map<string, Copia[]> }
export function useCollezione(): Dati | null { const giochi = useTabella('giochi'), copie = useTabella('copie'), franchise = useTabella('franchise'); return useMemo(() => (giochi && copie && franchise ? { giochi, copie, franchise: [...franchise].sort((a, b) => a.creato - b.creato), per: copiePerGioco(copie) } : null), [giochi, copie, franchise]); }

// ── Copertine ───────────────────────────────────────────────────────────────────────────────────────────────

/** La copertina messa da chi usa l'app, oppure un frontespizio disegnato da noi: mai copertine ufficiali. */
export function Copertina({ g, className, grande }: { g: Pick<Gioco, 'copertina' | 'titolo' | 'predefinito'>; className?: string; /** Si vede in grande: serve l'immagine intera, non la miniatura. */ grande?: boolean }): ReactElement {
  if (g.copertina) return <span className={`copertina ${className ?? ''}`}><Foto id={g.copertina} alt="" intera={!!grande} /></span>;
  const f = frontespizio(g), titolo = g.titolo.replace(/^Life is Strange: /, '') || 'Senza titolo';
  return <span className={`copertina disegnata ${className ?? ''}`} style={{ background: f.sfondo }} aria-hidden="true"><Disegno chiave={f.disegno} lato={100} spessore={3.6} /><span className="titolo-copertina" style={{ fontSize: `${titolo.length > 34 ? 8.4 : titolo.length > 18 ? 10 : 12.5}cqw` }}>{titolo}</span></span>;
}

/** I nomi corti delle piattaforme, per stare su una copertina. */
const SIGLE: Readonly<Record<string, string>> = { 'PlayStation 5': 'PS5', 'PlayStation 4': 'PS4', 'PlayStation 3': 'PS3', 'Xbox Series X|S': 'Series X|S', 'Nintendo Switch 2': 'Switch 2', 'Nintendo Switch': 'Switch' };
export const sigla = (p: string): string => SIGLE[p] ?? p;
/** Di chi ce l'ha contano le copie; degli altri, dove è uscito. */
export const piattaformeDi = (g: Pick<Gioco, 'piattaforme'>, copie: readonly Copia[]): string[] => (copie.length ? [...new Set(copie.map((c) => c.piattaforma).filter(Boolean))] : g.piattaforme);
export function Sigle({ g, copie, quante = 3 }: { g: Gioco; copie: readonly Copia[]; quante?: number }): ReactElement | null {
  const l = piattaformeDi(g, copie), altre = l.length - quante; return l.length ? <span className={`sigle${copie.length ? ' mie' : ''}`}>{l.slice(0, altre === 1 ? quante + 1 : quante).map((p) => <span key={p} title={p}>{sigla(p)}</span>)}{altre > 1 && <span title={l.slice(quante).join(', ')}>+{altre}</span>}</span> : null;
}

export const SEGNI_STATO: Record<StatoGioco, ReactElement> = { 'non-iniziato': <Circle size={13} />, 'in-corso': <Play size={12} fill="currentColor" />, giocato: <Check size={14} strokeWidth={3} />, completato: <CheckCheck size={14} strokeWidth={2.6} />, 'completato-100': <Trophy size={13} />, abbandonato: <X size={14} strokeWidth={3} />, 'in-pausa': <Pause size={12} fill="currentColor" /> };
/** A che punto è la partita: segno, colore e parole insieme. */
export const Stato = ({ s }: { s: StatoGioco }): ReactElement => <span className="stato" data-stato={s}>{SEGNI_STATO[s]}{NOMI_STATO[s]}</span>;
/** Il menu per cambiare la partita da dove si è, senza aprire la scheda. */
export const CambiaStato = ({ g }: { g: Gioco }): ReactElement => <Menu etichetta={`Partita di «${g.titolo}»: ${NOMI_STATO[g.progresso.stato].toLowerCase()}. Cambia`} className="scelta-stato" voci={(Object.keys(NOMI_STATO) as StatoGioco[]).map((s) => ({ nome: NOMI_STATO[s], icona: SEGNI_STATO[s], fai: () => void segnaStato(g, s) }))}><Stato s={g.progresso.stato} /><ChevronDown size={15} /></Menu>;

export const anno = (g: Pick<Gioco, 'uscita'>): string => g.uscita.slice(0, 4) || 'Data ignota';
export const soldi = (n: number, valuta: string): string => { try { return n.toLocaleString(linguaApp(), { style: 'currency', currency: valuta }); } catch { return `${n.toFixed(2)} ${valuta}`; } };
/** «Copia digitale, completato»: possesso e partita restano due informazioni separate. */
export const inBreve = (g: Gioco, copie: readonly Copia[]): string => `${NOMI_POSSESSO[possesso(g, copie)]}, ${NOMI_STATO[g.progresso.stato].toLowerCase()}`;
export const descriviCopia = (c: Copia): string => `${c.piattaforma || 'Piattaforma non indicata'}, ${c.formato === 'fisico' ? tt('fisica') : tt('digitale')}`;
export const dettagliCopia = (c: Copia): string => [c.edizione && !eNomeDato(c.edizione, 'Standard') ? `edizione ${c.edizione}` : '', c.negozio, c.acquisto ? dataLunga(c.acquisto) : '', c.prezzo !== null ? soldi(c.prezzo, c.valuta) : ''].filter(Boolean).join(', ');

// ── Azioni ──────────────────────────────────────────────────────────────────────────────────────────────────

/** La partita con lo stato nuovo. Le date di inizio e di fine si segnano da sole, se mancano. */
export function conStato(g: Gioco, stato: StatoGioco): Gioco { const oggi = new Date().toLocaleDateString('sv'), p = { ...g.progresso, stato }; if (stato === 'in-corso' && !p.inizio) p.inizio = oggi; if (eCompletato(stato) && !p.fine) p.fine = oggi; return { ...g, progresso: p }; }
export async function segnaStato(g: Gioco, stato: StatoGioco): Promise<void> { try { await metti('giochi', { ...conStato(g, stato), modificato: Date.now() }); if (eCompletato(stato) && !eCompletato(g.progresso.stato)) segnala('gioco', { giocoId: g.id }); } catch (e) { segnalaErrore(e); } }
export async function duplicaGioco(g: Gioco): Promise<Gioco> { const ora = Date.now(), n: Gioco = { ...g, id: nuovoId('gioco'), titolo: `${g.titolo} (copia)`, predefinito: null, creato: ora, modificato: ora }; await metti('giochi', n); return n; }
/** Elimina le schede e le loro copie. I ricordi restano nel Diario, senza collegamento. */
export async function eliminaGiochi(l: readonly Gioco[]): Promise<boolean> {
  if (!l.length) return false; const [copie, ricordi, giochi] = await Promise.all([tutti('copie'), tutti('ricordiGioco'), tutti('giochi')]), via = new Set(l.map((g) => g.id)), ora = Date.now(), sue = copie.filter((c) => via.has(c.giocoId)), uno = l.length === 1 ? l[0]! : null;
  return eliminaPerOra(uno ? (sue.length ? tn(sue.length, '«{2}» eliminato con la sua copia', '«{2}» eliminato con le sue {1} copie', uno.titolo) : `«${uno.titolo}» eliminato`) : `${l.length} giochi eliminati, con le loro copie`, () => butta(l.map((g) => {
    const c = sue.filter((x) => x.giocoId === g.id), r = ricordi.filter((x) => x.giocoId === g.id), figli = giochi.filter((x) => x.madreId === g.id), restano = figli.filter((f) => !via.has(f.id));
    return {
      genere: 'gioco', titolo: g.titolo, foto: g.copertina, via: [{ t: 'giochi', togli: g.id }, ...c.map((x): Modifica => ({ t: 'copie', togli: x.id })), ...r.map((x): Modifica => ({ t: 'ricordiGioco', metti: { ...x, giocoId: null, modificato: ora } })), ...restano.map((f): Modifica => ({ t: 'giochi', metti: { ...f, madreId: null, modificato: ora } }))],
      righe: [{ t: 'giochi', metti: g }, ...c.map((x): Modifica => ({ t: 'copie', metti: x }))], ritocchi: [...r.map((x): Ritocco => ({ t: 'ricordiGioco', id: x.id, campi: { giocoId: g.id }, se: { giocoId: null } })), ...restano.map((f): Ritocco => ({ t: 'giochi', id: f.id, campi: { madreId: g.id }, se: { madreId: null } }))],
    };
  })), 'gioco', l.length);
}
export const eliminaGioco = (g: Gioco): Promise<boolean> => eliminaGiochi([g]);

// ── Moduli ──────────────────────────────────────────────────────────────────────────────────────────────────

const GIORNO = /^\d{4}(-\d{2}(-\d{2})?)?$/;
/** Data anche parziale: «2015», «2015-01» o il giorno esatto. */
export function CampoDataParziale({ nome, valore, cambia }: { nome: string; valore: string; cambia: (v: string) => void }): ReactElement {
  const [t, set] = useState(valore.split('-').reverse().join('/')), leggi = (x: string): string | null => { const p = x.trim().split(/[/.\-\s]+/).filter(Boolean); if (!p.length) return ''; const l = p[0]!.length === 4 ? p : [...p].reverse(), v = l.map((q, i) => (i ? q.padStart(2, '0') : q)).join('-'); if (!GIORNO.test(v)) return null; const [, m, g] = v.split('-'); return (m && (Number(m) < 1 || Number(m) > 12)) || (g && (Number(g) < 1 || Number(g) > 31)) ? null : v; }, e = leggi(t) === null;
  return <Campo nome={nome} errore={e ? 'Scrivi 2015, 01/2015 oppure 30/01/2015' : undefined}><Testo value={t} placeholder="30/01/2015, o solo l’anno" inputMode="numeric" onChange={(x) => { set(x.target.value); const v = leggi(x.target.value); if (v !== null) cambia(v); }} /></Campo>;
}

export function ModuloGioco({ iniziale, nuovo, d, chiudi, dopo }: { iniziale: Gioco; nuovo: boolean; d: Dati; chiudi: () => void; dopo?: (g: Gioco) => void }): ReactElement {
  useTrattieniFoto(); // la copertina appena scelta
  const { v, su, salva, esci } = useModulo('giochi', iniziale, chiudi), doppio = doppione(d.giochi, v.titolo, v.franchiseId, v.id), sviluppatori = [...new Set(d.giochi.flatMap((g) => [g.sviluppatore, g.editore]).filter(Boolean))], madri = d.giochi.filter((g) => g.id !== v.id && !g.madreId && g.franchiseId === v.franchiseId).sort((a, b) => a.uscita.localeCompare(b.uscita)), categorie = [...new Set(d.giochi.flatMap((g) => g.categorie))];
  return (
    <Finestra titolo={nuovo ? 'Nuovo gioco' : 'Modifica la scheda'} nome="gioco" chiudi={esci} piede={<Piede nuovo valido={!!v.titolo.trim()} elimina={() => {}} chiudi={esci} salva={() => void salva().then(() => dopo?.(v))} />}>
      <div className="modulo-gioco"><div className="lato"><Copertina g={v} /><ScegliFoto tipo="copertina" className="p piccolo" dopo={(f) => su({ copertina: f[0]!.id })}>{v.copertina ? 'Cambia' : 'Metti la tua copertina'}</ScegliFoto>{v.copertina && <button type="button" className="p piccolo vuoto" onClick={() => su({ copertina: null })}>Togli</button>}</div>
        <div className="colonna">
          <Campo nome="Titolo" errore={doppio ? `C’è già «${doppio.titolo}» in questa serie` : undefined}><Testo autoFocus={nuovo} value={v.titolo} maxLength={200} onChange={(e) => su({ titolo: e.target.value })} /></Campo>
          <div className="due"><Campo nome="Serie"><Tendina valore={v.franchiseId} voci={d.franchise.map((f) => ({ v: f.id, nome: f.nome }))} cambia={(franchiseId) => su({ franchiseId, madreId: null })} /></Campo><Campo nome="Che cos’è"><Tendina valore={v.tipo} voci={NOMI_VOCE} cambia={(tipo: TipoVoce) => su({ tipo })} /></Campo></div>
          {v.tipo !== 'principale' && madri.length > 0 && <Campo nome="Fa parte di"><Tendina valore={v.madreId ?? ''} voci={[{ v: '', nome: 'Sta in piedi da solo' }, ...madri.map((g) => ({ v: g.id, nome: g.titolo }))]} cambia={(m) => su({ madreId: m || null })} /></Campo>}
          <div className="due"><CampoDataParziale nome="Data di uscita" valore={v.uscita} cambia={(uscita) => su({ uscita })} /><Campo nome="Sviluppatore"><Testo value={v.sviluppatore} list="sviluppatori" onChange={(e) => su({ sviluppatore: e.target.value })} /></Campo></div><datalist id="sviluppatori">{sviluppatori.map((x) => <option key={x} value={x} />)}</datalist>
          <Campo nome="Editore"><Testo value={v.editore} list="sviluppatori" onChange={(e) => su({ editore: e.target.value })} /></Campo>
          <Campo nome="Descrizione"><Area value={tt(v.descrizione)} onChange={(e) => su({ descrizione: e.target.value })} /></Campo>
          <CampoEtichette nome="Piattaforme" valori={v.piattaforme} suggerite={PIATTAFORME} cambia={(piattaforme) => su({ piattaforme })} />
          <CampoEtichette nome="Categorie tue" valori={v.categorie} suggerite={categorie} cambia={(x) => su({ categorie: x })} />
        </div></div>
    </Finestra>
  );
}

export function ModuloCopia({ iniziale, nuovo, titolo, piattaforme, chiudi }: { iniziale: Copia; nuovo: boolean; titolo: string; piattaforme: readonly string[]; chiudi: () => void }): ReactElement {
  const { v, su, salva, elimina, esci } = useModulo('copie', iniziale, chiudi), [prezzo, setPrezzo] = useState(v.prezzo === null ? '' : String(v.prezzo).replace('.', ',')), n = prezzo.trim() ? Number(prezzo.replace(/\./g, prezzo.includes(',') ? '' : '.').replace(',', '.')) : null, sbagliato = n !== null && (!Number.isFinite(n) || n < 0), lista = [...new Set([...piattaforme, ...PIATTAFORME])];
  return (
    <Finestra titolo={nuovo ? `Una copia di «${titolo}»` : 'Modifica la copia'} nome="copia" chiudi={esci} piede={<Piede nuovo={nuovo} valido={!sbagliato} salva={() => void salva()} elimina={() => void elimina(descriviCopia(v))} chiudi={esci} />}>
      <div className="colonna">
        <Scelte etichetta="Formato" valore={v.formato} voci={[{ v: 'fisico', nome: 'Fisica' }, { v: 'digitale', nome: 'Digitale' }]} cambia={(formato) => su({ formato })} />
        <div className="due"><Campo nome="Piattaforma"><Tendina valore={v.piattaforma} voci={[...new Set([v.piattaforma, ...lista])].map((x) => ({ v: x, nome: x }))} cambia={(piattaforma) => su({ piattaforma })} /></Campo><Campo nome="Edizione"><Testo value={v.edizione} list="edizioni" onChange={(e) => su({ edizione: e.target.value })} /></Campo></div><datalist id="edizioni">{EDIZIONI.map((x) => <option key={x} value={x} />)}</datalist>
        <div className="due"><Campo nome="Negozio"><Testo value={v.negozio} list="negozi" onChange={(e) => su({ negozio: e.target.value })} /></Campo><Campo nome="Data di acquisto"><input type="date" className="testo" value={v.acquisto} onChange={(e) => su({ acquisto: e.target.value })} /></Campo></div><datalist id="negozi">{NEGOZI.map((x) => <option key={x} value={x} />)}</datalist>
        <div className="due"><Campo nome="Prezzo pagato (facoltativo)" errore={sbagliato ? 'Scrivi un numero, per esempio 29,90' : undefined}><Testo inputMode="decimal" value={prezzo} placeholder="29,90" onChange={(e) => { const t = e.target.value, x = t.trim() ? Number(t.replace(/\./g, t.includes(',') ? '' : '.').replace(',', '.')) : null; setPrezzo(t); su({ prezzo: x !== null && Number.isFinite(x) && x >= 0 ? Math.round(x * 100) / 100 : null }); }} /></Campo><Campo nome="Valuta"><Tendina valore={v.valuta} voci={['EUR', 'USD', 'GBP', 'CHF', 'JPY'].map((x) => ({ v: x, nome: x }))} cambia={(valuta) => su({ valuta })} /></Campo></div>
        <Campo nome="Note"><Area value={v.note} placeholder="Condizioni, contenuto della confezione, a chi l’hai prestata" onChange={(e) => su({ note: e.target.value })} /></Campo>
      </div>
    </Finestra>
  );
}
export const copiaPer = (g: Gioco): Copia => nuovaCopia(g.id, { piattaforma: g.piattaforme[0] ?? 'PC' });
export const giocoVuoto = (f: string): Gioco => nuovoGioco(f, { uscita: '' });

export function CampiLiberi({ campi, cambia }: { campi: readonly { nome: string; valore: string }[]; cambia: (v: { nome: string; valore: string }[]) => void }): ReactElement {
  const su = (i: number, x: Partial<{ nome: string; valore: string }>): void => cambia(campi.map((c, j) => (j === i ? { ...c, ...x } : c)));
  return <div className="campi-liberi">{campi.map((c, i) => <div key={i} className="riga"><Testo value={c.nome} aria-label="Nome del campo" placeholder="Nome" maxLength={80} onChange={(e) => su(i, { nome: e.target.value })} /><Testo value={c.valore} aria-label={`Valore di ${c.nome || 'questo campo'}`} placeholder="Valore" maxLength={1000} onChange={(e) => su(i, { valore: e.target.value })} /><button type="button" className="pi mini" aria-label={`Togli il campo ${c.nome}`} onClick={() => cambia(campi.filter((_, j) => j !== i))}><X size={16} /></button></div>)}<button type="button" className="p piccolo" onClick={() => cambia([...campi, { nome: '', valore: '' }])}><Plus size={16} />Aggiungi un campo</button></div>;
}

