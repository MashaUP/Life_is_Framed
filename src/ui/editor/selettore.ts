// Strumenti di selezione del soggetto: pennello, gomma, lazo, lazo magnetico, poligono, punti, bacchetta e ricerca guidata.
// Si lavora sempre su una copia della maschera; quando si alza il dito la copia diventa la nuova maschera del soggetto.
import { misuraMaschera, componi, copia, inverti, passata, riempiPoligono, vuota, type Maschera, type PuntoPennello, type Unione } from '../../maschere/maschera.ts';
import { daPunti, inPunti, type Anello } from '../../maschere/contorni.ts';
import { ragnatela, strada, type CampoBordi, type Ragnatela } from '../../maschere/forbici.ts';
import * as lavoro from '../../maschere/lavoro.ts';
import { matriceDi } from '../../disegno/contorno.ts';
import { giriIntorno, LARGHI_GIRI } from '../../nucleo/tratto.ts';
import { creaTela, type Tela } from '../../disegno/tela.ts';
import { perEditor, pixelFoto } from '../../dati/risorse.ts';
import { conPronto, CONTORNI_PRONTI } from '../../modelli/contorni.ts';
import { distanzaSegmento, ellisse, limita } from '../../nucleo/geometria.ts';
import { applica, fattore, inversa, per } from '../../nucleo/matrice.ts';
import { daFoto, disegnaRitaglio } from '../../disegno/foto.ts';
import type { ElFoto, Id, Punto, Rett } from '../../nucleo/tipi.ts';
import type { FornitoreAi } from '../../ai/fornitori.ts';
import { avvisa, segnalaErrore } from '../avvisi.tsx';
import { DI_MASCHERA, type Strumento } from './stato.ts';
import type { Gesto, Tavolo } from './tavolo.ts';

export type Rifinitura = 'aderisci' | 'leviga' | 'allarga' | 'stringi' | 'sfuma' | 'pulisci' | 'inverti' | 'svuota';
const NOMI: Record<Rifinitura, string> = { aderisci: 'Fai aderire al bordo', leviga: 'Leviga la selezione', allarga: 'Allarga la selezione', stringi: 'Stringi la selezione', sfuma: 'Sfuma la selezione', pulisci: 'Togli isole e buchi', inverti: 'Inverti la selezione', svuota: 'Svuota la selezione' };

interface Indicazione { riquadro: Rett | null; si: Maschera | null; no: Maschera | null }

export class Selettore {
  private readonly t: Tavolo;
  private str: Strumento | null = null;
  private chiave = '';
  private m: Maschera | null = null;
  private tinta: Tela | null = null;
  private percorso: Punto[] = [];
  private anteprima: Punto[] = [];
  private ragna: Ragnatela | null = null;
  private campo: { foto: Id; c: CampoBordi } | null = null;
  private anelli: Anello[] | null = null;
  private puntoScelto: { a: number; i: number } | null = null;
  private riq: Rett | null = null;
  private segno: { punti: PuntoPennello[]; si: boolean } | null = null;
  private giro: { r: Rett; seme: number } | null = null;
  private readonly indicazioni = new Map<string, Indicazione>();
  private nostra: Id | null = null;
  cursore: string | null = null;

  constructor(t: Tavolo) { this.t = t; }
  private get ed(): Tavolo['ed'] { return this.t.ed; }

  /** L'editor è cambiato: si ricarica la maschera se il soggetto o lo strumento non sono più gli stessi. */
  cambiato(): void {
    const s = this.ed.stato.strumento;
    if (!DI_MASCHERA.has(s)) { if (this.str) { this.azzera(); this.str = null; this.chiave = ''; this.m = null; if (this.tinta) { this.tinta.width = 0; this.tinta = null; } } return; }
    if (s !== this.str) { this.str = s; this.azzera(); this.anelli = null; this.chiave = ''; }
    const f = this.ed.fotoAttiva, so = this.ed.soggettoAttivo, k = `${f?.risorsa ?? ''}|${so?.id ?? ''}|${so?.maschera ?? ''}|${s === 'punti' ? this.ed.stato.maschera.dettaglio : ''}`;
    if (k === this.chiave) return;
    this.chiave = k; this.carica(so?.maschera ?? null, f);
    if (s === 'magnetico' && f?.risorsa) void this.preparaBordi(f);
  }
  /** È arrivata una risorsa che si stava aspettando. */
  arrivata(): void { const so = this.ed.soggettoAttivo; if (this.str && so?.maschera && !this.m) this.carica(so.maschera, this.ed.fotoAttiva); }
  private carica(id: Id | null, f: ElFoto | undefined): void {
    this.m = id ? perEditor.maschera(id) : null; this.tingi(this.m, f);
    if (this.str === 'punti' && !(id && id === this.nostra && this.anelli)) { this.anelli = this.m ? inPunti(this.m, this.ed.stato.maschera.dettaglio) : null; this.puntoScelto = null; }
  }
  private azzera(): void { this.percorso = []; this.anteprima = []; this.ragna = null; this.riq = null; this.segno = null; this.giro = null; this.cursore = null; }

  // ── Coordinate ─────────────────────────────────────────────────────────────────────────────────────────

  private misura(f: ElFoto): { w: number; h: number } { return misuraMaschera(f.origine.w, f.origine.h); }
  private inMaschera(f: ElFoto, q: Punto): Punto { const d = this.misura(f), u = applica(inversa(per(matriceDi(f), daFoto(f))), q); return { x: u.x * d.w, y: u.y * d.h }; }
  private inPagina(f: ElFoto, p: Punto): Punto { const d = this.misura(f); return applica(per(matriceDi(f), daFoto(f)), { x: p.x / d.w, y: p.y / d.h }); }
  /** Pixel di maschera per pixel dello schermo. */
  private grana(f: ElFoto): number { const d = this.misura(f), k = fattore(per(matriceDi(f), daFoto(f))); return Math.sqrt(d.w * d.h) / (k * this.ed.stato.vista.zoom); }

  // ── Colore sopra la selezione ──────────────────────────────────────────────────────────────────────────

  private tingi(m: Maschera | null, f?: ElFoto, r?: Rett): void {
    const d = m ?? (f ? this.misura(f) : null);
    if (!d) { this.tinta = null; return; }
    if (!this.tinta || this.tinta.width !== d.w || this.tinta.height !== d.h) { this.tinta = creaTela(d.w, d.h).tela; r = undefined; }
    const g = this.tinta.getContext('2d')!;
    if (!m) { g.clearRect(0, 0, d.w, d.h); return; }
    const q = r ?? { x: 0, y: 0, w: m.w, h: m.h };
    if (q.w < 1 || q.h < 1) return;
    const i = g.createImageData(q.w, q.h);
    for (let y = 0, j = 0; y < q.h; y++) for (let x = 0, k = (y + q.y) * m.w + q.x; x < q.w; x++, k++, j += 4) { i.data[j] = 128; i.data[j + 1] = 133; i.data[j + 2] = 255; i.data[j + 3] = m.dati[k]!; }
    g.putImageData(i, q.x, q.y);
  }

  // ── Gesti ──────────────────────────────────────────────────────────────────────────────────────────────

  private unione(e: { shiftKey: boolean; altKey: boolean }): Unione { return e.altKey ? 'togli' : e.shiftKey ? 'aggiungi' : this.ed.stato.maschera.unione; }

  inizia(q: Punto, e: PointerEvent): Gesto | null {
    const { ed } = this, f = ed.fotoAttiva, s = ed.stato;
    if (!f) { avvisa('Aggiungi prima una foto alla pagina.'); return null; }
    if (s.occupato) return null;
    switch (s.strumento) {
      case 'pennello': case 'gomma': return this.pennella(f, q, e, (s.strumento === 'pennello') !== e.altKey);
      case 'lazo': return this.lazo(f, q);
      case 'poligono': case 'magnetico': return this.punteggia(f, q);
      case 'punti': return this.trascinaPunto(f, q, e);
      case 'bacchetta': void this.bacchetta(f, q, this.unione(e)); return null;
      case 'cerchia': return this.cerchia(f, q);
      case 'guidata': return s.maschera.guida === 'riquadro' ? this.riquadro(f, q) : this.indica(f, q, e, s.maschera.guida === 'si');
      default: return null;
    }
  }

  private punto(f: ElFoto, q: Punto, e: PointerEvent): PuntoPennello { const { pennello } = this.ed.stato, k = e.pointerType === 'pen' && pennello.pressione ? 0.3 + 0.7 * e.pressure : 1; return { ...this.inMaschera(f, q), r: Math.max(0.6, (pennello.dimensione / 2) * k * this.grana(f)) }; }

  private pennella(f: ElFoto, q: Punto, e: PointerEvent, mette: boolean): Gesto | null {
    if (!mette && !this.m) { avvisa('Non c’è ancora una selezione da cancellare: scegli prima un soggetto.'); return null; }
    const d = this.misura(f), v = this.m ? copia(this.m) : vuota(d.w, d.h), duro = this.ed.stato.pennello.durezza / 100;
    if (!this.m) this.tingi(null, f);
    let u = this.punto(f, q, e);
    this.tingi(v, f, passata(v, u, u, duro, mette));
    return {
      muovi: (_, ev) => { for (const c of ev.getCoalescedEvents?.() ?? [ev]) { const p = this.punto(f, this.t.aPagina(this.t.suPalco(c)), c); this.tingi(v, f, passata(v, u, p, duro, mette)); u = p; } },
      fine: () => this.conferma(v, mette ? 'Pennello' : 'Gomma', f), annulla: () => this.tingi(this.m, f),
    };
  }

  private lazo(f: ElFoto, q: Punto): Gesto {
    this.percorso = [this.inMaschera(f, q)];
    const min = 2 * this.grana(f);
    return {
      muovi: (_, ev) => { for (const c of ev.getCoalescedEvents?.() ?? [ev]) { const p = this.inMaschera(f, this.t.aPagina(this.t.suPalco(c))), u = this.percorso[this.percorso.length - 1]!; if (Math.hypot(p.x - u.x, p.y - u.y) >= min) this.percorso.push(p); } },
      fine: (_, ev) => this.chiudiPercorso(f, this.unione(ev), 'Lazo'), annulla: () => { this.percorso = []; },
    };
  }

  /** Cerchiare una cosa: si trascina intorno, e i giri si vedono subito. Ne nasce un soggetto come gli altri: ha un nome, delle azioni, e il cerchio si può cambiare in un altro contorno. */
  private cerchia(f: ElFoto, a: Punto): Gesto {
    const seme = 1 + Math.floor(Math.random() * 99_000), { zoom } = this.ed.stato.vista;
    return {
      cursore: 'crosshair',
      muovi: (b, e) => { // con Alt si parte dal centro, con Maiusc il cerchio è tondo
        let w = Math.abs(b.x - a.x), h = Math.abs(b.y - a.y); if (e.shiftKey) w = h = Math.max(w, h);
        const cx = e.altKey ? a.x : a.x + (Math.sign(b.x - a.x) * w) / 2, cy = e.altKey ? a.y : a.y + (Math.sign(b.y - a.y) * h) / 2, k = (e.altKey ? 2 : 1) / LARGHI_GIRI; this.giro = { seme, r: { x: cx - (w * k) / 2, y: cy - (h * k) / 2, w: w * k, h: h * k } };
      },
      fine: () => {
        const g = this.giro; this.giro = null; if (!g || g.r.w * zoom < 14 || g.r.h * zoom < 14) { avvisa('Trascina intorno alla cosa da cerchiare.'); return; }
        const { ed } = this, d = this.misura(f), m = vuota(d.w, d.h), { r } = g, stile = ed.stato.maschera.giri === 'uno' ? 'cerchio' : 'cerchi', x = CONTORNI_PRONTI.find((c) => c.chiave === stile)!.x;
        riempiPoligono(m, ellisse(r.x + r.w / 2, r.y + r.h / 2, r.w / 2, r.h / 2, 72).map((p) => this.inMaschera(f, p)), true);
        // Ogni giro è una cosa nuova: non si somma a quella scelta prima
        ed.scegli([]); const id = ed.mettiMaschera(m, 'Cerchia', f, { passo: 'Cerchia', seme: g.seme, contorno: conPronto(ed.tema.contorno, { ...x, distanza: 0 }) }); if (id) { ed.usa('seleziona'); ed.scegli([id]); if (!ed.telefono) ed.imposta({ scheda: 'proprieta' }); }
      },
      annulla: () => { this.giro = null; },
    };
  }

  /** Poligono e lazo magnetico: un tocco per ogni punto, doppio tocco (o il primo punto) per chiudere. */
  private punteggia(f: ElFoto, q: Punto): Gesto {
    const p = this.inMaschera(f, q), primo = this.percorso[0];
    if (primo && this.percorso.length > 2) { const a = this.t.aSchermo(this.inPagina(f, primo)), b = this.t.aSchermo(q); if (Math.hypot(a.x - b.x, a.y - b.y) < (this.t.puntatore.tipo === 'touch' ? 26 : 12)) { this.segui(f, primo); this.chiudiPercorso(f, this.ed.stato.maschera.unione, this.str === 'poligono' ? 'Poligono' : 'Lazo magnetico'); return { muovi: () => {} }; } }
    if (!this.percorso.length) { this.percorso = [p]; this.rilancia(p); return { muovi: (z) => { if (this.percorso.length === 1) { const n = this.inMaschera(f, z); this.anteprima = this.str === 'poligono' ? [n] : this.fino(n); } }, fine: (z) => { const n = this.inMaschera(f, z), a = this.percorso[0]!; if (Math.hypot(n.x - a.x, n.y - a.y) > 14 * this.grana(f)) this.segui(f, n); this.anteprima = []; } }; }
    this.anteprima = this.str === 'poligono' ? [p] : this.fino(p);
    return { muovi: (z) => { const n = this.inMaschera(f, z); this.anteprima = this.str === 'poligono' ? [n] : this.fino(n); }, fine: (z) => { this.segui(f, this.inMaschera(f, z)); this.anteprima = []; } };
  }
  private fino(p: Punto): Punto[] { return this.ragna ? strada(this.ragna, p) : [p]; }
  private segui(_: ElFoto, p: Punto): void { if (this.str === 'magnetico' && this.ragna) { this.percorso.push(...this.fino(p).slice(1)); this.rilancia(this.percorso[this.percorso.length - 1]!); } else this.percorso.push(p); }
  private rilancia(p: Punto): void { this.ragna = this.str === 'magnetico' && this.campo ? ragnatela(this.campo.c, p, 230) : null; }
  private async preparaBordi(f: ElFoto): Promise<void> {
    if (this.campo?.foto === f.risorsa) return;
    this.ed.imposta({ occupato: 'Leggo i bordi della foto…' });
    try { this.campo = { foto: f.risorsa!, c: await lavoro.bordi(await pixelFoto(f.risorsa!, f.origine.w, f.origine.h)) }; if (this.percorso.length) this.rilancia(this.percorso[this.percorso.length - 1]!); } catch (e) { segnalaErrore(e); } finally { this.ed.imposta({ occupato: null }); }
  }
  /** Movimento senza tasto premuto: aggiorna la linea che segue il mouse. */
  sorvola(q: Punto): void {
    const f = this.ed.fotoAttiva; if (!f) return;
    if ((this.str === 'poligono' || this.str === 'magnetico') && this.percorso.length) { const p = this.inMaschera(f, q); this.anteprima = this.str === 'poligono' ? [p] : this.fino(p); }
    this.cursore = this.str === 'punti' ? (this.puntoA(f, q) ? 'move' : this.latoA(f, q) ? 'copy' : 'default') : null;
  }
  doppio(q: Punto): void {
    const f = this.ed.fotoAttiva; if (!f) return;
    if (this.str === 'punti') { const p = this.puntoA(f, q); if (p) this.togliPunto(f, p); return; }
    if ((this.str === 'poligono' || this.str === 'magnetico') && this.percorso.length > 2) this.chiudiPercorso(f, this.ed.stato.maschera.unione, this.str === 'poligono' ? 'Poligono' : 'Lazo magnetico');
  }
  /** Tasti usati dagli strumenti a punti. Restituisce vero se il tasto è servito. */
  tasto(k: string): boolean {
    const f = this.ed.fotoAttiva; if (!f || !this.str) return false;
    if (k === 'Enter' && this.percorso.length > 2) { this.chiudiPercorso(f, this.ed.stato.maschera.unione, 'Poligono'); return true; }
    if ((k === 'Backspace' || k === 'Delete') && this.percorso.length) { if (this.str === 'magnetico') this.percorso.length = Math.max(1, this.percorso.length - 40); else this.percorso.pop(); if (this.percorso.length) this.rilancia(this.percorso[this.percorso.length - 1]!); this.anteprima = []; this.t.aggiorna(false); return true; }
    if ((k === 'Backspace' || k === 'Delete') && this.str === 'punti' && this.puntoScelto) { this.togliPunto(f, this.puntoScelto); return true; }
    return false;
  }
  interrompi(): boolean { if (!this.percorso.length && !this.segno && !this.riq && !this.giro) return false; this.azzera(); this.t.aggiorna(false); return true; }
  get inSospeso(): boolean { return this.percorso.length > 0; }

  private chiudiPercorso(f: ElFoto, u: Unione, nome: string): void {
    const p = this.percorso, d = this.misura(f); this.azzera();
    if (p.length < 3) return;
    const poli = vuota(d.w, d.h); riempiPoligono(poli, p, true);
    this.conferma(this.m ? componi(this.m, poli, u) : poli, nome, f);
  }

  // ── Ricerca guidata ────────────────────────────────────────────────────────────────────────────────────

  private riquadro(f: ElFoto, q: Punto): Gesto {
    const d = this.misura(f), n = (z: Punto): Punto => { const p = this.inMaschera(f, z); return { x: limita(p.x / d.w, 0, 1), y: limita(p.y / d.h, 0, 1) }; }, a = n(q);
    return {
      muovi: (z) => { const b = n(z); this.riq = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) }; },
      fine: (_, ev) => { const r = this.riq; this.riq = null; if (!r || r.w < 0.015 || r.h < 0.015) { avvisa('Trascina un riquadro intorno al soggetto.'); return; } void this.cerca(f, { riquadro: r, si: null, no: null }, ev.shiftKey, true); },
      annulla: () => { this.riq = null; },
    };
  }
  private indica(f: ElFoto, q: Punto, e: PointerEvent, si: boolean): Gesto {
    const d = this.misura(f), chi = this.ed.soggettoAttivo?.id ?? '', prima = this.indicazioni.get(chi) ?? { riquadro: null, si: null, no: null }, mio = prima[si ? 'si' : 'no'], v = mio ? copia(mio) : vuota(d.w, d.h);
    let u = this.punto(f, q, e); this.segno = { punti: [u], si }; passata(v, u, u, 0.9, true);
    return {
      muovi: (_, ev) => { for (const c of ev.getCoalescedEvents?.() ?? [ev]) { const p = this.punto(f, this.t.aPagina(this.t.suPalco(c)), c); passata(v, u, p, 0.9, true); u = p; this.segno?.punti.push(p); } },
      fine: () => { this.segno = null; const altro = prima[si ? 'no' : 'si']; void this.cerca(f, { ...prima, [si ? 'si' : 'no']: v, [si ? 'no' : 'si']: altro ? componi(altro, v, 'togli') : null }, true, false); },
      annulla: () => { this.segno = null; },
    };
  }
  /** Cerca il bordo del soggetto con le indicazioni date. Un riquadro nuovo crea un soggetto nuovo, i tratti correggono quello scelto. */
  private async cerca(f: ElFoto, ind: Indicazione, stesso: boolean, nuovo: boolean): Promise<void> {
    const { ed } = this, so = ed.soggettoAttivo, aggiunge = stesso && nuovo && !!this.m;
    ed.imposta({ occupato: 'Cerco il bordo…' });
    try {
      const px = await pixelFoto(f.risorsa!, f.origine.w, f.origine.h), trovata = await lavoro.guidato(px, { riquadro: ind.riquadro, si: ind.si, no: ind.no, partenza: nuovo ? null : this.m });
      if (ed.chiuso) return;
      const m = aggiunge ? componi(this.m!, trovata, 'aggiungi') : trovata;
      if (nuovo && !stesso && so?.maschera) ed.scegli([]);
      const id = ed.mettiMaschera(m, nuovo ? 'Selezione guidata' : 'Correggi la selezione', f);
      if (id) this.indicazioni.set(id, ind);
    } catch (e) { segnalaErrore(e, 'La ricerca del bordo non è riuscita.'); } finally { ed.imposta({ occupato: null }); }
  }
  /** Selezione automatica facoltativa. */
  async automatica(chi: FornitoreAi): Promise<void> {
    const { ed } = this, f = ed.fotoAttiva; if (!f?.risorsa || ed.stato.occupato) return;
    const c = new AbortController(); ed.imposta({ occupato: 'Cerco il soggetto…', ferma: () => c.abort() });
    try { const px = await pixelFoto(f.risorsa, f.origine.w, f.origine.h), m = await chi.trova(px, ed.soggettoAttivo?.riquadro ?? null, (fase) => ed.imposta({ occupato: fase }), c.signal); if (!ed.chiuso) ed.mettiMaschera(m, 'Selezione automatica', f); } catch (e) { if (!c.signal.aborted) segnalaErrore(e); } finally { ed.imposta({ occupato: null, ferma: null }); }
  }

  private async bacchetta(f: ElFoto, q: Punto, u: Unione): Promise<void> {
    const p = this.inMaschera(f, q), d = this.misura(f), { maschera } = this.ed.stato;
    if (p.x < 0 || p.y < 0 || p.x >= d.w || p.y >= d.h) return;
    this.ed.imposta({ occupato: 'Seleziono i colori simili…' });
    try { const m = await lavoro.bacchettaMagica(await pixelFoto(f.risorsa!, f.origine.w, f.origine.h), Math.floor(p.x), Math.floor(p.y), maschera.tolleranza, maschera.contigua); this.conferma(this.m ? componi(this.m, m, u) : m, 'Bacchetta', f); } catch (e) { segnalaErrore(e); } finally { this.ed.imposta({ occupato: null }); }
  }

  async rifinisci(quale: Rifinitura, forza = 1): Promise<void> {
    const f = this.ed.fotoAttiva, m = this.m; if (!f || !m || this.ed.stato.occupato) return;
    this.ed.imposta({ occupato: 'Rifinisco…' });
    try {
      let n: Maschera;
      switch (quale) {
        case 'aderisci': n = await lavoro.aderisciBordo(await pixelFoto(f.risorsa!, f.origine.w, f.origine.h), m, Math.max(m.w, m.h) / (110 / forza), 0.75); break;
        case 'leviga': n = await lavoro.levigaMaschera(m, 4 * forza); break;
        case 'allarga': n = await lavoro.dilataMaschera(m, 3 * forza); break;
        case 'stringi': n = await lavoro.dilataMaschera(m, -3 * forza); break;
        case 'sfuma': n = await lavoro.sfumaMaschera(m, 3 * forza); break;
        case 'pulisci': n = await lavoro.pulisciMaschera(m); break;
        case 'inverti': n = inverti(m); break;
        case 'svuota': n = vuota(m.w, m.h); break;
      }
      this.anelli = null; this.conferma(n, NOMI[quale], f);
    } catch (e) { segnalaErrore(e); } finally { this.ed.imposta({ occupato: null }); }
  }

  // ── Punti ──────────────────────────────────────────────────────────────────────────────────────────────

  private suSchermo(f: ElFoto, p: Punto): Punto { return this.t.aSchermo(applica(per(matriceDi(f), daFoto(f)), p)); }
  private puntoA(f: ElFoto, q: Punto): { a: number; i: number } | null {
    const s = this.t.aSchermo(q); let best: { a: number; i: number } | null = null, d = this.t.puntatore.tipo === 'touch' ? 22 : 9;
    this.anelli?.forEach((an, a) => an.punti.forEach((p, i) => { const z = this.suSchermo(f, p), x = Math.hypot(z.x - s.x, z.y - s.y); if (x < d) { d = x; best = { a, i }; } }));
    return best;
  }
  private latoA(f: ElFoto, q: Punto): { a: number; i: number } | null {
    const s = this.t.aSchermo(q); let best: { a: number; i: number } | null = null, d = this.t.puntatore.tipo === 'touch' ? 16 : 7;
    this.anelli?.forEach((an, a) => an.punti.forEach((p, i) => { const x = distanzaSegmento(s, this.suSchermo(f, p), this.suSchermo(f, an.punti[(i + 1) % an.punti.length]!)); if (x < d) { d = x; best = { a, i }; } }));
    return best;
  }
  private trascinaPunto(f: ElFoto, q: Punto, e: PointerEvent): Gesto | null {
    if (!this.anelli || !this.m) { avvisa('Scegli prima un soggetto: i punti si modificano su una selezione che c’è già.'); return null; }
    const prima = this.anelli, inv = inversa(per(matriceDi(f), daFoto(f))), n = (z: Punto): Punto => { const u = applica(inv, z); return { x: limita(u.x, 0, 1), y: limita(u.y, 0, 1) }; };
    let p = this.puntoA(f, q);
    if (p && e.altKey) { this.togliPunto(f, p); return null; }
    if (!p) { const l = this.latoA(f, q); if (!l) { this.puntoScelto = null; return null; } this.anelli = prima.map((an, a) => (a === l.a ? { ...an, punti: [...an.punti.slice(0, l.i + 1), n(q), ...an.punti.slice(l.i + 1)] } : an)); p = { a: l.a, i: l.i + 1 }; }
    this.puntoScelto = p; const { a, i } = p, base = this.anelli; let mosso = this.anelli !== prima;
    return { cursore: 'move', muovi: (z) => { mosso = true; const v = n(z); this.anelli = base.map((an, x) => (x === a ? { ...an, punti: an.punti.map((w, y) => (y === i ? v : w)) } : an)); }, fine: () => { if (mosso) this.daAnelli(f, prima); }, annulla: () => { this.anelli = prima; } };
  }
  private togliPunto(f: ElFoto, p: { a: number; i: number }): void { const prima = this.anelli; if (!prima) return; this.anelli = prima.map((an, a) => (a === p.a ? { ...an, punti: an.punti.filter((_, i) => i !== p.i) } : an)).filter((an) => an.punti.length > 2); this.puntoScelto = null; this.daAnelli(f, prima); }
  /** Porta nella maschera solo la differenza tra i punti di prima e quelli di adesso: i dettagli altrove restano com'erano. */
  private daAnelli(f: ElFoto, prima: readonly Anello[]): void {
    const d = this.misura(f), a = daPunti(prima, d.w, d.h), b = daPunti(this.anelli!, d.w, d.h), n = copia(this.m!);
    for (let i = 0; i < n.dati.length; i++) { const x = a.dati[i]!, y = b.dati[i]!; if (y > x) n.dati[i] = Math.max(n.dati[i]!, y); else if (y < x) n.dati[i] = Math.min(n.dati[i]!, y); }
    this.conferma(n, 'Modifica i punti', f, true);
  }

  private conferma(m: Maschera, nome: string, f: ElFoto, tieni = false): void {
    if (!tieni) this.nostra = null;
    const prima = this.anelli, id = this.ed.mettiMaschera(m, nome, f);
    if (tieni && id) { const so = this.ed.soggettoAttivo; this.nostra = so?.maschera ?? null; this.anelli = prima; }
    if (!id) this.tingi(this.m, f);
    this.t.aggiorna();
  }

  // ── Aiuti visivi ───────────────────────────────────────────────────────────────────────────────────────

  disegna(g: CanvasRenderingContext2D): void {
    const { ed, t } = this, f = ed.fotoAttiva, s = ed.stato, v = s.vista; if (!f) return;
    if (this.giro) { const { r, seme } = this.giro, stile = s.maschera.giri === 'uno' ? 'cerchio' : 'cerchi', l = giriIntorno(r, stile, 0, seme), w = (CONTORNI_PRONTI.find((c) => c.chiave === stile)!.x.spessore ?? 5) * v.zoom; g.save(); g.lineJoin = 'round'; g.lineCap = 'round'; for (const [spesso, colore] of [[w + 2.5, 'rgba(9,13,28,.4)'], [w, '#ffffff']] as const) { g.beginPath(); l.forEach((p, i) => { const a = t.aSchermo(p); if (i) g.lineTo(a.x, a.y); else g.moveTo(a.x, a.y); }); g.lineWidth = spesso; g.strokeStyle = colore; g.stroke(); } g.restore(); return; }
    if (s.strumento === 'cerchia') return;
    if (this.tinta && s.maschera.vista !== 'nessuna' && (this.m || this.t.puntatore.dentro)) {
      const fm = matriceDi(f), scala = (): void => { g.translate(v.x, v.y); g.scale(v.zoom, v.zoom); g.transform(fm[0], fm[1], fm[2], fm[3], fm[4], fm[5]); };
      g.save();
      if (s.maschera.vista === 'nero') { scala(); g.fillStyle = 'rgba(6,8,18,.86)'; g.fillRect(-f.w / 2, -f.h / 2, f.w, f.h); g.globalCompositeOperation = 'destination-out'; disegnaRitaglio(g, this.tinta, f); } else { g.globalAlpha = 0.46; scala(); disegnaRitaglio(g, this.tinta, f); }
      g.restore();
    }
    const linea = (p: readonly Punto[], chiusa: boolean, colore: string, w: number): void => { if (p.length < 2) return; g.beginPath(); p.forEach((x, i) => { const a = t.aSchermo(this.inPagina(f, x)); if (i) g.lineTo(a.x, a.y); else g.moveTo(a.x, a.y); }); if (chiusa) g.closePath(); g.lineWidth = w + 2; g.strokeStyle = 'rgba(9,13,28,.7)'; g.stroke(); g.lineWidth = w; g.strokeStyle = colore; g.stroke(); };
    g.lineJoin = 'round'; g.lineCap = 'round';
    if (this.percorso.length) {
      linea([...this.percorso, ...this.anteprima], s.strumento === 'lazo', '#ffffff', 1.5);
      if (s.strumento !== 'lazo') { const nodi = s.strumento === 'poligono' ? this.percorso : [this.percorso[0]!]; nodi.forEach((p, i) => { const a = t.aSchermo(this.inPagina(f, p)); g.beginPath(); g.arc(a.x, a.y, i ? 3 : 6, 0, Math.PI * 2); g.fillStyle = i ? '#fff' : '#ffb98a'; g.fill(); g.lineWidth = 1; g.strokeStyle = '#0e1428'; g.stroke(); }); }
    }
    if (this.riq) { const d = this.misura(f), r = this.riq; linea([[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]) => ({ x: (r.x + r.w * x!) * d.w, y: (r.y + r.h * y!) * d.h })), true, '#ffffff', 1.5); }
    if (this.segno) { g.strokeStyle = this.segno.si ? 'rgba(143,227,187,.85)' : 'rgba(255,148,164,.85)'; g.lineWidth = s.pennello.dimensione; g.beginPath(); this.segno.punti.forEach((p, i) => { const a = t.aSchermo(this.inPagina(f, p)); if (i) g.lineTo(a.x, a.y); else { g.moveTo(a.x, a.y); g.lineTo(a.x + 0.01, a.y); } }); g.stroke(); }
    if (s.strumento === 'punti' && this.anelli) for (const [a, an] of this.anelli.entries()) {
      g.beginPath(); an.punti.forEach((p, i) => { const z = this.suSchermo(f, p); if (i) g.lineTo(z.x, z.y); else g.moveTo(z.x, z.y); }); g.closePath(); g.lineWidth = 3; g.strokeStyle = 'rgba(9,13,28,.6)'; g.stroke(); g.lineWidth = 1.3; g.strokeStyle = '#fff'; g.stroke();
      an.punti.forEach((p, i) => { const z = this.suSchermo(f, p), on = this.puntoScelto?.a === a && this.puntoScelto.i === i, r = on ? 6 : t.puntatore.tipo === 'touch' ? 5 : 3.6; if (z.x < -9 || z.y < -9 || z.x > t.w + 9 || z.y > t.h + 9) return; g.beginPath(); g.arc(z.x, z.y, r, 0, Math.PI * 2); g.fillStyle = on ? '#ffb98a' : '#fff'; g.fill(); g.lineWidth = 1.2; g.strokeStyle = '#4b50b8'; g.stroke(); });
    }
    const p = t.puntatore;
    if (p.dentro && (s.strumento === 'pennello' || s.strumento === 'gomma' || (s.strumento === 'guidata' && s.maschera.guida !== 'riquadro'))) {
      const r = s.pennello.dimensione / 2; g.beginPath(); g.arc(p.s.x, p.s.y, r, 0, Math.PI * 2); g.lineWidth = 3; g.strokeStyle = 'rgba(9,13,28,.55)'; g.stroke(); g.lineWidth = 1.4; g.strokeStyle = s.strumento === 'gomma' || s.maschera.guida === 'no' && s.strumento === 'guidata' ? '#ff94a4' : s.strumento === 'guidata' ? '#8fe3bb' : '#fff'; g.stroke();
      g.beginPath(); g.arc(p.s.x, p.s.y, 1.2, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
    }
  }
}
