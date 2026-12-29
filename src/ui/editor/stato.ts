// Stato dell'editor: progetto, cronologia, selezione, strumenti e salvataggio automatico. Un oggetto solo, fuori da React:
// i componenti si iscrivono alla parte che li riguarda e il resto non si ridisegna.
import { conTratto } from '../../modelli/mio-tratto.ts';
import { createContext, useContext, useSyncExternalStore } from 'react';
import { conservaCronologia, sfoltisciCronologie, type Istante } from '../../dati/cronologia.ts';
import { ConflittoProgetto, conservaVersione, inMano, rinnovaElementi, rinnovaTutto, salvaProgetto } from '../../dati/progetti.ts';
import { attendiScritture, perEditor, prendiMaschera, registraMaschera, salvaTela } from '../../dati/risorse.ts';
import { metti, prendi, togli as togliRiga } from '../../dati/db.ts';
import type { StileCopiato } from '../../dati/tipi-dati.ts';
import { sullaPagina, sullaSagoma } from '../../disegno/misure.ts';
import { disegnaPagina } from '../../disegno/pagina.ts';
import { creaTela } from '../../disegno/tela.ts';
import { riquadroMaschera, type Maschera, type Unione } from '../../maschere/maschera.ts';
import { azioniDi, cambia, daCopiare, disponiAzioni, disponiNome, nomeDi, soggetti, togli, trova, aggiungi, animati, muovi, risistema, type OpzioniInterazione } from '../../modelli/operazioni.ts';
import { nuovoId } from '../../nucleo/id.ts';
import { Storia, type Passo } from '../../nucleo/storia.ts';
import type { ElFoto, ElSoggetto, Elemento, Id, Pagina, Progetto, StrumentoDisegno, Tema } from '../../nucleo/tipi.ts';
import { creaSoggetto, temaDi } from '../../nucleo/valori.ts';
import { avvisa, segnalaErrore } from '../avvisi.tsx';
import { cambiaPreferenze, conMovimento, preferenze, TELEFONO, temi } from '../usa.ts';
import { fruscio } from '../suonini.ts';
import { segnaUso } from '../usi.ts';
import { vibra } from '../tatto.ts';
import { t } from '../../nucleo/lingue.ts';
import type { Tavolo } from './tavolo.ts';

export type Strumento = 'seleziona' | 'mano' | 'guidata' | 'pennello' | 'gomma' | 'lazo' | 'magnetico' | 'poligono' | 'punti' | 'bacchetta' | 'cerchia' | 'disegna' | 'ritaglia' | 'fuoco' | 'regola' | 'timbro' | 'contagocce';
export const DI_MASCHERA: ReadonlySet<Strumento> = new Set<Strumento>(['guidata', 'pennello', 'gomma', 'lazo', 'magnetico', 'poligono', 'punti', 'bacchetta', 'cerchia']);
export type NomeCassetto = 'cerca' | `raccolta-${string}` | 'soggetti' | 'interazioni' | 'testo' | 'dialogo' | 'adesivi' | 'disegna' | 'interfaccia' | 'carta' | 'foto' | 'atmosfera' | 'effetti' | 'pagina' | 'libreria';
export type Scheda = 'proprieta' | 'livelli' | 'cronologia';
export type Salvataggio = 'salvato' | 'attesa' | 'salvo' | 'errore' | 'conflitto';

export interface Stato {
  progetto: Progetto;
  indice: number;
  scelti: readonly Id[];
  strumento: Strumento;
  cassetto: NomeCassetto | null;
  scheda: Scheda;
  /** Sul telefono: quale delle tre parti delle proprietà si vede. */
  parte: 'contenuto' | 'stile' | 'posizione';
  /** Sul telefono: il foglio aperto dal basso. */
  foglio: 'cassetto' | 'proprieta' | 'livelli' | 'cronologia' | null;
  salvataggio: Salvataggio;
  errore: string;
  passo: number;
  passi: number;
  vista: { zoom: number; x: number; y: number };
  adatta: boolean;
  pennello: { dimensione: number; durezza: number; pressione: boolean };
  matita: { strumento: StrumentoDisegno; colore: string; spessore: number; opacita: number };
  maschera: { unione: Unione; tolleranza: number; contigua: boolean; guida: 'riquadro' | 'si' | 'no'; vista: 'velo' | 'nero' | 'nessuna'; dettaglio: number; /** Cerchiando una cosa: un giro solo, o più d'uno. */ giri: 'uno' | 'tanti' };
  occupato: string | null;
  /** Come interrompere il lavoro in corso, quando si può. */
  ferma: (() => void) | null;
  confronto: boolean;
  anima: boolean;
  /** Vero mentre un cursore o un elemento viene trascinato. */
  gesto: boolean;
  /** Ogni tocco aggiunge o toglie, come con Maiusc: lo accende «Scegline altre». */
  sceglie: boolean;
  /** Che cosa è appena successo, a parole: sta per qualche secondo al posto di «Salvato», e lo leggono i lettori di schermo. */
  detto: { testo: string; quando: number } | null;
  /** Una pagina di prova, che non entra nella cronologia: si vede finché si tiene premuto un contorno o un'atmosfera. */
  prova: Pagina | null;
  /** L'elemento in cui si sta scrivendo direttamente sulla scena. */
  scrive: Id | null;
  /** Il cestino che compare in basso mentre si trascina un elemento con il dito. */
  cestino: 'no' | 'pronto' | 'sopra';
  /** La regolazione della foto che si cambia scorrendoci sopra. */
  regola: string;
  /** Ciò che il timbro ripete, e quante copie ha già lasciato. */
  timbro: { base: readonly Elemento[]; giro: string; n: number } | null;
  /** Due strade aperte dalla stessa scena: qui sta quella in cui adesso non ci si trova. */
  bivio: { altra: Istante; nomi: [string, string]; qui: 0 | 1 } | null;
  /** Cambia quando si copia qualcosa, così i pulsanti «Incolla» se ne accorgono. */
  copiati: number;
  /** «Registra i passi»: il punto della cronologia da cui si è cominciato. */
  registra: Passo<Istante> | null;
}

const contorni = (p: Pagina): number => p.elementi.filter((e) => e.tipo === 'soggetto' && !!e.maschera && e.contorno.visibile).length;
/** Strumenti che si posano da soli appena si fa altro: valgono per ciò che è scelto adesso. */
export const DI_PASSAGGIO: ReadonlySet<Strumento> = new Set<Strumento>(['ritaglia', 'regola', 'timbro', 'contagocce']);

export class Editore {
  stato: Stato;
  readonly storia: Storia<Istante>;
  private readonly sentono = new Set<() => void>();
  private revisione: number;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private inCorso: Promise<void> | null = null;
  private salvato: Progetto;
  private versioneFatta = 0;
  private apertura: Progetto;
  private miniatura = { mia: null as Id | null, quando: 0 };
  chiuso = false;
  /** Il piano di lavoro montato in questo momento. */
  tavolo: Tavolo | null = null;
  /** Appunti interni all'editor: elementi copiati e stile copiato. */
  static appunti: { elementi: Elemento[]; volte: number } | null = null;
  static stile: { nome: string; stile: StileCopiato } | null = null;

  constructor(p: Progetto, indice = 0, /** I passi dell'ultima volta, se il progetto è rimasto com'era. */ prima: { passi: readonly Passo<Istante>[]; indice: number } | null = null) {
    const i = Math.max(0, Math.min(p.pagine.length - 1, indice));
    this.storia = new Storia<Istante>({ progetto: p, indice: i });
    if (prima) this.storia.riprendi(prima.passi, prima.indice);
    this.revisione = p.revisione; this.salvato = p; this.apertura = p;
    this.stato = {
      progetto: p, indice: i, scelti: [], strumento: 'seleziona', cassetto: null, scheda: 'proprieta', parte: 'contenuto', foglio: null, salvataggio: 'salvato', errore: '', passo: this.storia.posizione, passi: this.storia.elenco.length, vista: { zoom: 1, x: 0, y: 0 }, adatta: true,
      pennello: { dimensione: 60, durezza: 70, pressione: true }, matita: { strumento: 'penna', colore: '#ffffff', spessore: 7, opacita: 1 }, maschera: { unione: 'aggiungi', tolleranza: 24, contigua: true, guida: 'riquadro', vista: 'velo', dettaglio: 50, giri: 'tanti' },
      occupato: null, ferma: null, confronto: false, anima: false, gesto: false, sceglie: false, detto: null, prova: null, scrive: null, cestino: 'no', regola: 'esposizione', timbro: null, bivio: null, copiati: 0, registra: null,
    };
  }

  iscrivi = (f: () => void): (() => void) => { this.sentono.add(f); return () => { this.sentono.delete(f); }; };
  imposta(x: Partial<Stato>): void { this.stato = { ...this.stato, ...x }; for (const f of this.sentono) f(); }

  get pagina(): Pagina { return this.stato.progetto.pagine[this.stato.indice]!; }
  /** Il tema del progetto, con la mano di chi disegna se l'ha registrata (Impostazioni › Con le dita). */
  get tema(): Tema { return conTratto(temaDi(this.stato.progetto.tema, temi()), preferenze().tratto); }
  get telefono(): boolean { return matchMedia(TELEFONO).matches; }
  get sceltiEl(): Elemento[] { const s = new Set(this.stato.scelti); return this.pagina.elementi.filter((e) => s.has(e.id)); }
  /** L'unico elemento scelto, se è uno solo. */
  get scelto(): Elemento | undefined { return this.stato.scelti.length === 1 ? trova(this.pagina, this.stato.scelti[0]) : undefined; }

  // ── Modifiche ──────────────────────────────────────────────────────────────────────────────────────────

  /** Toglie l'avviso con «Annulla» dell'ultima eliminazione: dopo un'altra azione annullerebbe quella sbagliata. */
  private congeda: () => void = () => {};
  /** Le eliminazioni fatte di fila: l'avviso è uno solo e «Annulla» torna a prima di tutte. */
  private fila: { da: Passo<Istante>; n: number } | null = null;
  private applica(progetto: Progetto, indice: number, nome: string, gruppo: string | null, scelti?: readonly Id[]): void {
    const prima = this.stato.progetto.pagine[this.stato.indice], ora = progetto.pagine[indice];
    this.storia.aggiungi({ progetto, indice }, nome, gruppo);
    this.dopo(progetto, indice, scelti);
    if (prima && ora && prima !== ora && contorni(ora) > (prima.id === ora.id ? contorni(prima) : Infinity)) fruscio('matita');
    // Chi sceglie un'animazione la vuole vedere: il foglio si mette in moto. Si ferma con il pulsante accanto allo zoom.
    if (prima && ora && prima.id === ora.id && prima !== ora && !this.stato.anima && animati(ora).some((x) => !animati(prima).includes(x)) && conMovimento()) this.imposta({ anima: true });
  }
  private dopo(progetto: Progetto, indice: number, scelti: readonly Id[] = this.stato.scelti): void {
    this.congeda(); this.fila = null;
    const i = Math.max(0, Math.min(progetto.pagine.length - 1, indice)), vivi = new Set(progetto.pagine[i]!.elementi.map((e) => e.id));
    this.imposta({ progetto, indice: i, prova: null, scrive: this.stato.scrive && vivi.has(this.stato.scrive) ? this.stato.scrive : null, scelti: scelti.every((x) => vivi.has(x)) ? scelti : scelti.filter((x) => vivi.has(x)), passo: this.storia.posizione, passi: this.storia.elenco.length, salvataggio: this.stato.salvataggio === 'conflitto' ? 'conflitto' : 'attesa' });
    this.programma();
  }

  /** Cambia la pagina corrente. Con un gruppo, le modifiche ravvicinate diventano un solo passo di «Annulla». */
  modifica(nome: string, f: (p: Pagina) => Pagina, gruppo: string | null = null, scelti?: readonly Id[]): void {
    const { progetto, indice } = this.stato, p = progetto.pagine[indice]!, n = f(p);
    if (n === p) { if (scelti) this.scegli(scelti); return; }
    const pagine = [...progetto.pagine]; pagine[indice] = n;
    this.applica({ ...progetto, pagine }, indice, nome, gruppo ? `${gruppo}@${p.id}` : null, scelti);
  }
  modificaProgetto(nome: string, f: (p: Progetto) => Progetto, indice = this.stato.indice, gruppo: string | null = null): void {
    const n = f(this.stato.progetto);
    if (n !== this.stato.progetto) this.applica(n, indice, nome, gruppo, indice === this.stato.indice ? undefined : []);
  }
  /** Cambia gli elementi dati (o quelli scelti). */
  cambia<T extends Elemento = Elemento>(nome: string, f: (e: T) => T, gruppo: string | null = null, ids: readonly Id[] = this.stato.scelti): void { this.modifica(nome, (p) => cambia(p, ids, (e) => f(e as T)), gruppo ? `${gruppo}:${ids.join()}` : null); }

  annulla(): void { if (!this.storia.puoAnnullare) return; const dove = this.storia.elenco[this.storia.posizione]!.stato.indice, n = this.storia.prossimoAnnulla, s = this.storia.annulla(); this.dopo(s.progetto, dove < s.progetto.pagine.length ? dove : s.indice); this.di(`Annullato: ${n}`); segnaUso('annulla'); vibra('passo'); }
  /** Come «Annulla», ma senza dirlo: serve a chi rifà subito la stessa cosa in un altro modo. */
  disfa(): void { if (this.storia.puoAnnullare) { const dove = this.passoOra.stato.indice, s = this.storia.annulla(); this.dopo(s.progetto, dove < s.progetto.pagine.length ? dove : s.indice); } }
  ripeti(): void { if (!this.storia.puoRipetere) return; const n = this.storia.prossimoRipeti, s = this.storia.ripeti(); this.dopo(s.progetto, s.indice); this.di(`Ripetuto: ${n}`); vibra('passo'); }
  /** Torna a un punto qualsiasi della cronologia. «zitto» mentre si riavvolge con il dito: si parla solo alla fine. */
  vaiA(i: number, x: { zitto?: boolean; /** La pagina da mostrare: di solito quella dove è successo il passo. */ dove?: number } = {}): void { const n = this.storia.elenco[i]?.nome; if (!n || i === this.storia.posizione) return; const s = this.storia.vai(i); this.dopo(s.progetto, x.dove !== undefined && x.dove < s.progetto.pagine.length ? x.dove : s.indice); if (!x.zitto) this.di(i ? `Tornato a: ${n}` : 'Tornato all’inizio'); }
  /** Dice che cosa è successo, per qualche secondo e senza coprire niente. */
  di(testo: string): void { this.imposta({ detto: { testo, quando: Date.now() } }); }
  /** Fa vedere una modifica senza farla: finché non la si conferma la cronologia non ne sa niente. */
  prova(f: ((p: Pagina) => Pagina) | null): void { const n = f ? f(this.pagina) : null; if (n !== this.stato.prova) this.imposta({ prova: n }); }

  scegli(ids: readonly Id[]): void {
    const s = this.stato;
    if (ids.length === s.scelti.length && ids.every((x, i) => x === s.scelti[i])) return;
    this.imposta({ scelti: ids, ...(ids.length && s.scheda === 'cronologia' ? { scheda: 'proprieta' as const } : {}) });
  }
  /** Sceglie un elemento con il suo gruppo. */
  tocca(id: Id, aggiunge: boolean, soloLui = false): void {
    const e = trova(this.pagina, id);
    if (!e) return;
    const suoi = e.gruppo && !soloLui ? this.pagina.elementi.filter((x) => x.gruppo === e.gruppo).map((x) => x.id) : [id];
    if (!aggiunge) { this.scegli(suoi); return; }
    const s = new Set(this.stato.scelti), tutti = suoi.every((x) => s.has(x));
    for (const x of suoi) if (tutti) s.delete(x); else s.add(x);
    this.scegli([...s]);
  }

  vaiPagina(i: number): void { if (i !== this.stato.indice && this.stato.progetto.pagine[i]) this.imposta({ indice: i, scelti: [], prova: null, scrive: null, sceglie: false, timbro: null, strumento: DI_MASCHERA.has(this.stato.strumento) || DI_PASSAGGIO.has(this.stato.strumento) ? 'seleziona' : this.stato.strumento }); }
  usa(strumento: Strumento, x: Partial<Stato> = {}): void { this.imposta({ strumento, scrive: null, ...(strumento === 'seleziona' ? { timbro: null } : { sceglie: false }), ...x }); }
  /** Apre (o chiude) un cassetto; sul telefono diventa un foglio dal basso. */
  apri(c: NomeCassetto | null, resta = false): void {
    const s = this.stato, chiudi = !resta && s.cassetto === c && (!this.telefono || s.foglio === 'cassetto');
    if (c && !chiudi) segnaUso('cassetto', c);
    const strumento: Strumento = c === 'disegna' && !chiudi ? 'disegna' : DI_PASSAGGIO.has(s.strumento) || s.strumento === 'disegna' || (DI_MASCHERA.has(s.strumento) && c !== 'soggetti') || s.strumento === 'fuoco' ? 'seleziona' : s.strumento;
    this.imposta({ cassetto: chiudi ? null : c, foglio: chiudi || !c ? null : 'cassetto', strumento, prova: null, scrive: null });
  }

  // ── Due strade ─────────────────────────────────────────────────────────────────────────────────────────

  /** «Provo un'altra strada»: da qui in poi si lavora sulla seconda, e la prima resta com'è finché non si sceglie. */
  apriBivio(): void { if (!this.stato.bivio) this.imposta({ bivio: { altra: { progetto: this.stato.progetto, indice: this.stato.indice }, nomi: ['Com’era', 'La prova'], qui: 1 }, foglio: null }); }
  /** Passa all'altra strada. È un passo come gli altri: «Annulla» riporta indietro. */
  cambiaStrada(): void { const b = this.stato.bivio; if (!b) return; const ora = { progetto: this.stato.progetto, indice: this.stato.indice }; this.imposta({ bivio: { ...b, altra: ora, qui: b.qui ? 0 : 1 } }); this.applica(b.altra.progetto, b.altra.indice, 'Cambia strada', null, []); }
  /** Si tiene la strada dove ci si trova. L'altra non si butta: resta tra le versioni precedenti. */
  async scegliStrada(quale: 0 | 1): Promise<void> { const b = this.stato.bivio; if (!b) return; if (quale !== b.qui) this.cambiaStrada(); await this.conservaBivio(); }
  private async conservaBivio(): Promise<void> { const b = this.stato.bivio; if (!b) return; this.imposta({ bivio: null }); if (b.altra.progetto !== this.stato.progetto) await conservaVersione({ ...b.altra.progetto, revisione: this.revisione }); }

  // ── Elementi ───────────────────────────────────────────────────────────────────────────────────────────

  metti(nome: string, nuovi: readonly Elemento[]): void { this.modifica(nome, (p) => this.risistema(aggiungi(p, nuovi)), null, nuovi.map((e) => e.id)); if (this.stato.strumento !== 'seleziona') this.usa('seleziona'); }
  elimina(ids: readonly Id[] = this.stato.scelti, zitto = false): void {
    const p = this.pagina, via = ids.filter((id) => { const e = trova(p, id); return e && !e.bloccato; }), fermi = ids.length - via.length;
    if (!via.length) { if (fermi) avvisa('È bloccato: sbloccalo dai livelli per eliminarlo.'); return; }
    const uno = trova(p, via[0]), prima = this.fila, da = prima?.da ?? this.passoOra, n = (prima?.n ?? 0) + via.length; if (prima) this.congeda = () => {}; // l'avviso di prima resta dov'è e conta anche questa
    this.modifica(via.length > 1 ? `Elimina ${via.length} elementi` : `Elimina «${uno?.nome ?? ''}»`, (q) => togli(q, via), null, []);
    if (zitto) return; vibra('via'); segnaUso('elimina'); this.annullabile(n > 1 ? `${n} elementi eliminati` : uno?.tipo === 'soggetto' ? `«${uno.nome}» eliminato con nome e azioni.` : `«${uno?.nome ?? ''}» eliminato`, da, !!prima); this.fila = { da, n };
  }
  /** Un avviso con «Annulla» che torna al passo «da». Qualunque altra modifica lo fa sparire: annullerebbe quella sbagliata. */
  annullabile(testo: string, da: Passo<Istante>, tutto = false): void {
    this.congeda = avvisa(testo, { chiave: 'editor', azione: { nome: tutto ? 'Annulla tutto' : t('Annulla¦passo'), fai: () => { this.congeda = () => {}; const nome = this.storia.prossimoAnnulla, dove = this.passoOra.stato.indice; this.vaiA(Math.max(0, this.storia.elenco.indexOf(da)), { zitto: true, dove }); this.di(`Annullato: ${nome}`); segnaUso('annulla'); } } });
  }
  /** Com'era questa pagina, passo dopo passo, fino ad adesso. */
  get passiPagina(): Pagina[] { const id = this.pagina.id; return this.storia.elenco.slice(0, this.storia.posizione + 1).flatMap((x) => x.stato.progetto.pagine.find((p) => p.id === id) ?? []); }
  /** Il passo in cui ci si trova: serve a tornarci, anche se nel frattempo i più vecchi sono usciti dalla cronologia. */
  get passoOra(): Passo<Istante> { return this.storia.elenco[this.storia.posizione]!; }
  copia(taglia = false): void {
    const el = daCopiare(this.pagina, this.stato.scelti);
    if (!el.length) return;
    Editore.appunti = { elementi: el, volte: 0 }; this.imposta({ copiati: this.stato.copiati + 1 });
    if (taglia) this.elimina(undefined, true); else avvisa(el.length > 1 ? `${el.length} elementi copiati` : 'Copiato');
  }
  incolla(): void {
    const a = Editore.appunti;
    if (!a) return;
    const vivi = new Set(this.pagina.elementi.map((e) => e.id)), copiati = new Set(a.elementi.map((e) => e.id));
    // Un soggetto è una parte della sua foto: si incolla dove la foto c'è, o insieme a lei
    const buoni = a.elementi.filter((e) => e.tipo !== 'soggetto' || copiati.has(e.foto) || vivi.has(e.foto)), qui = new Set([...vivi, ...buoni.map((e) => e.id)]);
    if (!buoni.length || (buoni.length < a.elementi.length && buoni.every((e) => e.soggetto && !qui.has(e.soggetto)))) { avvisa('Un soggetto fa parte della sua foto: copia la foto, oppure selezionalo di nuovo qui.'); return; }
    a.volte++; const d = 34 * a.volte;
    // I collegamenti a soggetti che in questa pagina non ci sono si sciolgono
    const el = rinnovaElementi(buoni.map((e) => ({ ...e, soggetto: e.soggetto && qui.has(e.soggetto) ? e.soggetto : null, dietro: e.dietro && qui.has(e.dietro) ? e.dietro : null, bloccato: false, ...(e.tipo === 'foto' && vivi.has(e.id) ? { principale: false } : {}) }) as Elemento));
    this.metti(el.length > 1 ? `Incolla ${el.length} elementi` : 'Incolla', el.map((e) => (e.tipo === 'soggetto' ? e : muovi(e, d, d, true))));
  }
  duplica(): void {
    const p = this.pagina, s = this.scelto;
    if (s?.tipo === 'soggetto') { // la copia ha la sua maschera, indipendente dall'originale
      const n: ElSoggetto = { ...s, id: nuovoId(), nome: `${s.nome} 2` };
      this.modifica('Duplica soggetto', (q) => ({ ...q, elementi: q.elementi.flatMap((e) => (e.id === s.id ? [e, n] : [e])) }), null, [n.id]); return;
    }
    const el = daCopiare(p, this.stato.scelti);
    if (!el.length) return;
    const n = rinnovaElementi(el).map((e) => (e.tipo === 'soggetto' ? e : muovi({ ...e, bloccato: false, ...(e.tipo === 'foto' ? { principale: false } : {}) } as Elemento, 34, 34, true)));
    this.metti(el.length > 1 ? `Duplica ${el.length} elementi` : `Duplica «${el[0]!.nome}»`, n);
  }

  /** Strumenti per disporre nomi e azioni senza coprire il resto. */
  opzioniInterazione(s: ElSoggetto): OpzioniInterazione { return { tema: this.tema, lingua: this.stato.progetto.lingua, misura: sullaPagina, dentro: sullaSagoma(this.pagina, s, perEditor.maschera(s.maschera)) }; }
  /** Sposta ciò che l'app ha disposto da sola quando si coprirebbe con qualcos'altro. */
  risistema = (p: Pagina, daCapo = false): Pagina => risistema(p, { tema: this.tema, lingua: this.stato.progetto.lingua, misura: sullaPagina, dentroDi: (s) => sullaSagoma(p, s, perEditor.maschera(s.maschera)) }, daCapo);
  /** Rimette nome e azioni nel posto migliore vicino al soggetto. */
  disponi(id: Id): void {
    this.modifica('Riposiziona nome e azioni', (p) => {
      const s = trova(p, id); if (s?.tipo !== 'soggetto') return p;
      const o = this.opzioniInterazione(s), n = nomeDi(p, s), a = azioniDi(p, s); let q = p;
      if (n) q = cambia(q, [n.id], () => disponiNome(q, s, n, o));
      if (a) q = cambia(q, [a.id], () => disponiAzioni(q, s, a, o));
      return q;
    });
  }

  // ── Maschere ───────────────────────────────────────────────────────────────────────────────────────────

  /** Foto su cui si sta selezionando. */
  get fotoAttiva(): ElFoto | undefined {
    const e = this.scelto, p = this.pagina;
    if (e?.tipo === 'foto' && e.risorsa) return e;
    if (e?.tipo === 'soggetto') { const f = trova(p, e.foto); if (f?.tipo === 'foto') return f; }
    if (e?.soggetto) { const s = trova(p, e.soggetto), f = s?.tipo === 'soggetto' ? trova(p, s.foto) : undefined; if (f?.tipo === 'foto') return f; }
    const foto = p.elementi.filter((x): x is ElFoto => x.tipo === 'foto' && !!x.risorsa && x.visibile);
    return foto.find((f) => f.principale) ?? foto[foto.length - 1];
  }
  /** Soggetto di cui si sta modificando la maschera: quello scelto, oppure nessuno (il prossimo tratto ne crea uno). */
  get soggettoAttivo(): ElSoggetto | undefined {
    const e = this.scelto;
    if (e?.tipo === 'soggetto') return e;
    if (e?.soggetto) { const s = trova(this.pagina, e.soggetto); if (s?.tipo === 'soggetto') return s; }
    return undefined;
  }
  /** Assegna una maschera al soggetto attivo o ne crea uno nuovo. Una maschera vuota non crea niente. «come» veste il soggetto che nasce. */
  mettiMaschera(m: Maschera, nome: string, foto: ElFoto, come: Partial<Pick<ElSoggetto, 'contorno' | 'seme'>> & { passo?: string } = {}): Id | null {
    const s = this.soggettoAttivo, r = riquadroMaschera(m);
    if (!r) {
      if (!s) { avvisa('Non c’è niente nella selezione. Prova a ripassare il soggetto con il pennello.'); return null; }
      this.cambia<ElSoggetto>(nome, (e) => ({ ...e, maschera: null, riquadro: null }), null, [s.id]); return s.id;
    }
    const id = registraMaschera(m);
    void attendiScritture().catch((e: unknown) => segnalaErrore(e, 'La selezione non è stata salvata.'));
    if (s) { this.cambia<ElSoggetto>(nome, (e) => ({ ...e, maschera: id, riquadro: r.riquadro }), null, [s.id]); return s.id; }
    const n = soggetti(this.pagina).length + 1, nuovo = creaSoggetto(this.tema, foto.id, { nome: `Soggetto ${n}`, maschera: id, riquadro: r.riquadro, ...(come.contorno ? { contorno: come.contorno } : {}), ...(come.seme ? { seme: come.seme } : {}) });
    this.modifica(come.passo ?? 'Nuovo soggetto', (p) => { const i = p.elementi.findIndex((e) => e.id === foto.id), ult = p.elementi.reduce((a, e, j) => (e.tipo === 'soggetto' && e.foto === foto.id ? j : a), i); return { ...p, elementi: [...p.elementi.slice(0, ult + 1), nuovo, ...p.elementi.slice(ult + 1)] }; }, null, [nuovo.id]);
    return nuovo.id;
  }
  async mascheraDi(s: ElSoggetto | undefined): Promise<Maschera | null> { return s?.maschera ? prendiMaschera(s.maschera) : null; }

  // ── Salvataggio ────────────────────────────────────────────────────────────────────────────────────────

  private programma(): void { clearTimeout(this.timer); if (!this.chiuso) this.timer = setTimeout(() => { void this.salva(); }, 700); }

  /** Salva ora. Le chiamate ravvicinate si accodano: resta sempre scritta l'ultima versione. */
  salva(): Promise<void> {
    clearTimeout(this.timer);
    if (this.inCorso) return this.inCorso.then(() => (this.stato.progetto !== this.salvato && this.stato.salvataggio !== 'errore' ? this.salva() : undefined));
    if (this.stato.progetto === this.salvato) { if (this.stato.salvataggio !== 'conflitto' && this.stato.salvataggio !== 'salvato') this.imposta({ salvataggio: 'salvato', errore: '' }); return Promise.resolve(); }
    if (this.stato.salvataggio === 'conflitto') return Promise.resolve();
    this.inCorso = this.scrivi().finally(() => { this.inCorso = null; });
    return this.inCorso;
  }
  private async scrivi(): Promise<void> {
    const p = this.stato.progetto;
    this.imposta({ salvataggio: 'salvo' });
    try {
      if (Date.now() - this.versioneFatta > 4 * 60_000) { await conservaVersione({ ...(this.versioneFatta ? this.salvato : this.apertura), revisione: this.revisione }); this.versioneFatta = Date.now(); }
      const mini = this.chiuso || Date.now() - this.miniatura.quando > 5000 ? await this.faiMiniatura(p) : null, vecchia = this.miniatura.mia;
      if (mini) { this.miniatura = { mia: mini, quando: Date.now() }; this.minId = mini; }
      const n = await salvaProgetto({ ...p, revisione: this.revisione, miniatura: this.minId ?? p.miniatura });
      this.revisione = n.revisione; this.salvato = p; await this.conservaPassi(n);
      if (mini && vecchia) void togliRiga('risorse', vecchia).catch(() => {});
      if (this.stato.progetto === p) this.imposta({ salvataggio: 'salvato', errore: '' }); else { this.imposta({ salvataggio: 'attesa', errore: '' }); this.programma(); }
    } catch (e) {
      if (e instanceof ConflittoProgetto) this.imposta({ salvataggio: 'conflitto', errore: e.message });
      else { this.imposta({ salvataggio: 'errore', errore: (e as Error).message }); segnalaErrore(e); }
    }
  }
  private passiFatti = { quando: 0, costo: 0, volte: 0 };
  /** Gli ultimi passi vanno nell'archivio insieme al progetto. Se scriverli costa, non lo si fa a ogni salvataggio. */
  private async conservaPassi(n: Progetto): Promise<void> {
    const f = this.passiFatti, t = performance.now(); if (this.storia.elenco.length < 2 || (f.costo > 40 && !this.chiuso && document.visibilityState === 'visible' && t - f.quando < 20_000)) return;
    try { await conservaCronologia(n, this.storia.elenco, this.storia.posizione); if (!f.volte++) await sfoltisciCronologie(); } catch { /* senza posto si perde solo «Annulla» alla prossima apertura: il progetto è già al sicuro */ }
    f.costo = performance.now() - t; f.quando = performance.now();
  }
  private minId: Id | null = null;
  private async faiMiniatura(p: Progetto): Promise<Id | null> {
    try { const q = p.pagine[0]!, k = 840 / Math.max(q.w, q.h), t = creaTela(q.w * k, q.h * k); disegnaPagina(t.g, q, { k, risorse: perEditor, finale: true }); const r = await salvaTela(t.tela, 'miniatura', '', 'image/jpeg'); t.tela.width = 0; return r.id; } catch { return null; }
  }
  /** Dopo un conflitto: tiene il proprio lavoro in un progetto nuovo. */
  async salvaCopia(): Promise<Id> {
    const p = this.stato.progetto, ora = Date.now(), c: Progetto = { ...p, id: nuovoId(), titolo: `${p.titolo} (copia)`, revisione: 1, creato: ora, modificato: ora, ...rinnovaTutto(p) };
    await attendiScritture(); await metti('progetti', c); this.salvato = p; return c.id;
  }
  segnaPosizione(): void { cambiaPreferenze({ ultimoProgetto: { id: this.stato.progetto.id, pagina: this.stato.indice, chiuso: this.chiuso, quando: Date.now() } }); }
  async chiudi(): Promise<void> { if (this.chiuso) return; this.chiuso = true; this.congeda(); this.miniatura.quando = 0; await this.conservaBivio().catch(() => { /* il progetto si salva lo stesso */ }); await this.salva(); await this.primaMiniatura().catch(() => {}); this.segnaPosizione(); }
  /** Un progetto aperto da un modello e chiuso senza toccare niente non è mai stato salvato da qui: la miniatura si fa adesso, senza cambiare la data. */
  private async primaMiniatura(): Promise<void> {
    if (this.minId || this.stato.progetto.miniatura) return;
    const mini = await this.faiMiniatura(this.stato.progetto), q = mini ? await prendi('progetti', this.stato.progetto.id) : undefined;
    if (mini && q && !q.miniatura && q.revisione === this.revisione) await metti('progetti', { ...q, miniatura: mini });
  }
  get daSalvare(): boolean { return this.stato.progetto !== this.salvato; }
}

export const CtxEditor = createContext<Editore | null>(null);
export function useEditore(): Editore { const e = useContext(CtxEditor); if (!e) throw new Error('Manca l’editor'); return e; }
/** Legge una parte dello stato. La funzione deve restituire un valore già esistente nello stato, non un oggetto nuovo. */
export function useStato<T>(f: (s: Stato) => T): T { const e = useEditore(); return useSyncExternalStore(e.iscrivi, () => f(e.stato)); }
export const usePagina = (): Pagina => useStato((s) => s.progetto.pagine[s.indice]!);
/** Elementi scelti sulla pagina corrente. */
export function useScelti(): Elemento[] { const p = usePagina(), s = useStato((x) => x.scelti); return p.elementi.filter((e) => s.includes(e.id)); }
inMano.add(() => Editore.appunti);
