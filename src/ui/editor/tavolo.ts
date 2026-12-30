// Il piano di lavoro: disegna la pagina, i segni di selezione e traduce mouse, dita e penna in gesti.
// Due tele: sotto la pagina vera (lo stesso disegnatore dell'esportazione), sopra solo gli aiuti, che non finiscono mai nell'immagine.
import { guardaVicino, lasciaVicine, perEditor, perVicino, quandoPronta } from '../../dati/risorse.ts';
import { matriceDi } from '../../disegno/contorno.ts';
import { ingombro } from '../../disegno/elementi.ts';
import { angoliPagina, casellaSotto, esitoSotto, insieme, sullaPagina, toccato } from '../../disegno/misure.ts';
import { disegnaPagina } from '../../disegno/pagina.ts';
import { eGiro } from '../../modelli/disegni.ts';
import { aggiungi, cambia, conSeguito, muovi, siMuove, trova } from '../../modelli/operazioni.ts';
import { soloOriginale } from '../../modelli/pagine.ts';
import { angolo, limita, siToccano } from '../../nucleo/geometria.ts';
import { applica, inversa, per, ruota, scala, sposta, type Matrice } from '../../nucleo/matrice.ts';
import { arco } from '../../nucleo/tratto.ts';
import type { ElFoto, Elemento, ElNota, ElScelta, Guida, Id, Pagina, Punto, Rett } from '../../nucleo/tipi.ts';
import { puntata } from '../../nucleo/valori.ts';
import { rinnovaElementi } from '../../dati/progetti.ts';
import { casuale } from '../../nucleo/rumore.ts';
import { ANCORA, attesaLunga, COLPETTO, ditaMie, DOPPIO, FERMO } from '../gesti.ts';
import { vibra } from '../tatto.ts';
import { conMovimento, preferenze } from '../usa.ts';
import { REGOLAZIONI, regolazione, valoreDi } from './regola.ts';
import { DI_MASCHERA, type Editore } from './stato.ts';
import { Selettore } from './selettore.ts';
import { t } from '../../nucleo/lingue.ts';
import { Matita } from './matita.ts';
import { Ritaglio } from './ritaglio.ts';

export const COLORE = { linea: '#a9acff', maniglia: '#ffffff', guida: '#6fe0c5', aggancio: '#ffb98a', ombra: 'rgba(9,13,28,.55)' };

/** Un gesto in corso: riceve i movimenti finché il dito o il mouse non si alza. */
export interface Gesto { muovi(q: Punto, e: PointerEvent): void; fine?(q: Punto, e: PointerEvent): void; annulla?(): void; cursore?: string }

type Presa = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'ruota' | 'punta' | 'da' | 'a' | 'curva' | 'coda';
interface Maniglia { presa: Presa; x: number; y: number }

const ANGOLI: Record<string, [number, number]> = { nw: [0, 0], n: [0.5, 0], ne: [1, 0], e: [1, 0.5], se: [1, 1], s: [0.5, 1], sw: [0, 1], w: [0, 0.5] };
const OPPOSTO: Record<string, string> = { nw: 'se', n: 's', ne: 'sw', e: 'w', se: 'nw', s: 'n', sw: 'ne', w: 'e' };
const LARGHI: ReadonlySet<string> = new Set(['testo', 'dialogo', 'scelta', 'capitolo', 'nota', 'fumetto', 'mirino', 'confronto', 'foto', 'hud']), ALTI: ReadonlySet<string> = new Set(['nota', 'fumetto', 'mirino', 'confronto', 'foto']);

/** Effetti che copiano tutta la pagina: su un pezzo solo verrebbero diversi, quindi con loro non si ridisegna da vicino. */
const DI_TUTTA = new Set(['riavvolgi', 'scie', 'distorsione', 'doppia']);

let numero = 0;
export const gestoNuovo = (nome: string): string => `!${nome}-${++numero}`;

export class Tavolo {
  readonly ed: Editore;
  readonly palco: HTMLElement;
  private readonly sotto: HTMLCanvasElement;
  /** Sopra la pagina, quando si ingrandisce molto: solo ciò che si vede, nitido. */
  private readonly lente = document.createElement('canvas');
  private lenteDi: { p: Pagina; confronto: boolean; zoom: number; x: number; y: number; w: number; h: number } | null = null;
  private attesaLente: ReturnType<typeof setTimeout> | undefined;
  private costoLente = 0;
  readonly sopra: HTMLCanvasElement;
  readonly g: CanvasRenderingContext2D;
  w = 1; h = 1; dpr = 1;
  private readonly puntatori = new Map<number, Punto>();
  private gesto: Gesto | null = null;
  private pizzico: { d: number; a: number; c: Punto; vista: { zoom: number; x: number; y: number }; el: { base: Map<Id, Elemento>; centro: Punto; g: string } | null; partito: boolean } | null = null;
  /** Le dita di questo tocco: quante, da dove, da quando. Un colpetto è breve e fermo. */
  private colpo = { t: 0, dita: 0, da: new Map<number, Punto>(), mosso: false };
  private attesaPressione: ReturnType<typeof setTimeout> | undefined;
  /** Che cosa sta facendo una pressione lunga finché il dito non si alza. */
  private tenuto: 'originale' | 'menu' | null = null;
  /** Gradi o percentuale da mostrare accanto al dito mentre si gira o si ingrandisce. */
  private misura1: string | null = null;
  private conManiglia = false;
  private volo = 0;
  private vuole = { pagina: true, sopra: true };
  private rAF = 0;
  private attesaZoom: ReturnType<typeof setTimeout> | undefined;
  private ultima: { p: Pagina | null; k: number; gesto: boolean; anima: boolean; confronto: boolean } = { p: null, k: 0, gesto: false, anima: false, confronto: false };
  private agganci: { asse: 'x' | 'y'; pos: number }[] = [];
  private scelta: Rett | null = null;
  private sfiorato: Id | null = null;
  puntatore: { q: Punto; s: Punto; dentro: boolean; tipo: string } = { q: { x: 0, y: 0 }, s: { x: 0, y: 0 }, dentro: false, tipo: 'mouse' };
  private spazio = false;
  private readonly vie: (() => void)[] = [];
  readonly selettore: Selettore;
  readonly matita: Matita;
  readonly ritaglio: Ritaglio;
  private ultimoTocco = { quando: 0, x: 0, y: 0 };
  /** Quando il dito si è mosso davvero, non quando il programma ci è arrivato: mentre il telefono disegna passa anche mezzo secondo, e un colpetto sembrerebbe una pressione. */
  private ora = 0;
  /** Millisecondi dell'ultimo disegno completo: finisce nel report delle prestazioni. */
  tempo = 0;
  /** I comandi che seguono la selezione (duplica, elimina): li disegna l'editor, qui si dice solo dove. */
  volante: HTMLElement | null = null;
  private readonly t0 = performance.now();

  constructor(ed: Editore, palco: HTMLElement, sotto: HTMLCanvasElement, sopra: HTMLCanvasElement) {
    this.ed = ed; this.palco = palco; this.sotto = sotto; this.sopra = sopra; this.g = sopra.getContext('2d')!;
    this.lente.className = 'lente'; this.lente.hidden = true; this.lente.setAttribute('aria-hidden', 'true'); sotto.after(this.lente);
    this.selettore = new Selettore(this); this.matita = new Matita(this); this.ritaglio = new Ritaglio(this);
    const su = <K extends keyof HTMLElementEventMap>(n: K, f: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions): void => { palco.addEventListener(n, f as EventListener, o); this.vie.push(() => palco.removeEventListener(n, f as EventListener, o)); };
    su('pointerdown', this.giu); su('pointermove', this.muove); su('pointerup', this.su); su('pointercancel', this.via); su('touchend', this.alzato, { passive: false }); const lascia = ditaMie(palco); if (lascia) this.vie.push(lascia); su('pointerleave', () => { this.puntatore.dentro = false; this.sfiorato = null; this.aggiorna(false); });
    su('wheel', this.rotella, { passive: false }); su('dblclick', this.doppio); su('contextmenu', this.tastoDestro);
    const oss = new ResizeObserver(() => this.misura()); oss.observe(palco); this.vie.push(() => oss.disconnect());
    this.vie.push(ed.iscrivi(() => this.cambiato()), quandoPronta(() => { this.selettore.arrivata(); this.lenteDi = null; this.aggiorna(); }));
    const font = (): void => this.aggiorna(); document.fonts.addEventListener('loadingdone', font); this.vie.push(() => document.fonts.removeEventListener('loadingdone', font));
    this.misura();
  }
  distruggi(): void { cancelAnimationFrame(this.rAF); cancelAnimationFrame(this.volo); clearTimeout(this.attesaPressione); clearTimeout(this.attesaZoom); clearTimeout(this.attesaLente); for (const f of this.vie) f(); this.sotto.width = 0; this.lente.width = 0; this.lente.remove(); lasciaVicine(); }

  // ── Vista ──────────────────────────────────────────────────────────────────────────────────────────────

  private misura(): void {
    const r = this.palco.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    const w0 = this.w, h0 = this.h;
    this.w = r.width; this.h = r.height; this.dpr = Math.min(3, devicePixelRatio || 1);
    this.sopra.width = Math.round(this.w * this.dpr); this.sopra.height = Math.round(this.h * this.dpr);
    if (this.ed.stato.adatta || w0 <= 1) this.adatta(); else { const v = this.ed.stato.vista; this.ed.imposta({ vista: { ...v, x: v.x + (this.w - w0) / 2, y: v.y + (this.h - h0) / 2 } }); }
    this.aggiorna();
  }
  adatta(): void { const p = this.ed.pagina, m = this.w < 640 ? 14 : 34, r = preferenze().righelli ? 22 : 0, zoom = Math.max(0.02, Math.min((this.w - 2 * m - r) / p.w, (this.h - 2 * m - r) / p.h)); this.ed.imposta({ adatta: true, vista: { zoom, x: (this.w + r - p.w * zoom) / 2, y: (this.h + r - p.h * zoom) / 2 } }); }
  zooma(zoom: number, c: Punto = { x: this.w / 2, y: this.h / 2 }): void { const v = this.ed.stato.vista, z = limita(zoom, 0.05, 12), k = z / v.zoom; this.vista({ zoom: z, x: c.x - (c.x - v.x) * k, y: c.y - (c.y - v.y) * k }); }
  /** Cambia inquadratura tenendo sempre un pezzo di pagina sullo schermo. */
  vista(v: { zoom: number; x: number; y: number }): void { const p = this.ed.pagina, m = 70; this.ed.imposta({ adatta: false, vista: { zoom: v.zoom, x: limita(v.x, m - p.w * v.zoom, this.w - m), y: limita(v.y, m - p.h * v.zoom, this.h - m) } }); }
  /** Inquadra un riquadro della pagina. */
  inquadra(r: Rett): void { const z = limita(Math.min((this.w * 0.72) / Math.max(40, r.w), (this.h * 0.72) / Math.max(40, r.h)), 0.1, 6); this.vista({ zoom: z, x: this.w / 2 - (r.x + r.w / 2) * z, y: this.h / 2 - (r.y + r.h / 2) * z }); }

  /** Cambia inquadratura in un batter d'occhio, senza saltare. */
  private vola(z: { zoom: number; x: number; y: number } | null): void {
    const a = this.ed.stato.vista; let b = z; if (!b) { this.adatta(); b = this.ed.stato.vista; if (!conMovimento()) return; } else if (!conMovimento()) { this.vista(b); return; }
    const fine = b, t0 = performance.now(); cancelAnimationFrame(this.volo);
    const passo = (): void => { const t = Math.min(1, (performance.now() - t0) / 170), k = 1 - (1 - t) ** 3; if (t < 1) { this.ed.imposta({ vista: { zoom: a.zoom + (fine.zoom - a.zoom) * k, x: a.x + (fine.x - a.x) * k, y: a.y + (fine.y - a.y) * k } }); this.volo = requestAnimationFrame(passo); } else if (z) this.vista(fine); else this.adatta(); };
    passo();
  }
  /** Due tocchi sulla foto: si avvicina quel punto; altri due e torna la scena intera. */
  avvicina(s: Punto): void { if (!this.ed.stato.adatta) { this.vola(null); return; } const v = this.ed.stato.vista, k = 2.4; this.vola({ zoom: v.zoom * k, x: this.w / 2 - (s.x - v.x) * k, y: this.h / 2 - (s.y - v.y) * k }); }
  /** Porta un riquadro nel mezzo, ingrandendo solo quanto basta per leggerlo: serve mentre si scrive con la tastiera aperta. */
  porta(r: Rett): void { const z = limita(Math.min((this.w * 0.86) / Math.max(60, r.w), (this.h * 0.6) / Math.max(40, r.h)), this.ed.stato.vista.zoom, 3); this.vista({ zoom: z, x: this.w / 2 - (r.x + r.w / 2) * z, y: this.h / 2 - (r.y + r.h / 2) * z }); }

  aPagina(s: Punto): Punto { const v = this.ed.stato.vista; return { x: (s.x - v.x) / v.zoom, y: (s.y - v.y) / v.zoom }; }
  aSchermo(q: Punto): Punto { const v = this.ed.stato.vista; return { x: q.x * v.zoom + v.x, y: q.y * v.zoom + v.y }; }
  suPalco(e: { clientX: number; clientY: number }): Punto { const r = this.palco.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }

  // ── Disegno ────────────────────────────────────────────────────────────────────────────────────────────

  private cambiato(): void { const s = this.ed.stato; this.selettore.cambiato(); this.ritaglio.cambiato(); const p = this.ed.pagina, u = this.ultima; if (p.w !== u.p?.w || p.h !== u.p?.h) { if (s.adatta && u.p) { this.ultima.p = p; this.adatta(); } } const f = `${s.scrive ?? ''}`; this.aggiorna(p !== u.p || s.prova !== this.provata || f !== this.scritta || s.anima !== u.anima || s.confronto !== u.confronto || s.gesto !== u.gesto); this.provata = s.prova; this.scritta = f; }
  private provata: Pagina | null = null;
  private scritta = '';
  /** La pagina da disegnare: la prova se ce n'è una, e senza il testo che si sta scrivendo sopra la scena. */
  private daVedere(p: Pagina): Pagina { const s = this.ed.stato, q = s.prova ?? p; return !s.scrive ? q : { ...q, elementi: q.elementi.map((e) => (e.id !== s.scrive ? e : e.tipo === 'nota' || e.tipo === 'fumetto' ? { ...e, testo: '' } : { ...e, visibile: false })) }; }
  aggiorna(pagina = true): void { if (pagina) this.vuole.pagina = true; this.vuole.sopra = true; if (!this.rAF) this.rAF = requestAnimationFrame(this.quadro); }
  /** Pixel veri per unità: la nitidezza segue lo zoom fino al limite di memoria. */
  private kPer(p: Pagina, zoom: number): number { const max = this.dpr >= 2 && this.w < 700 ? 4.2e6 : 8.5e6; return Math.min(zoom * this.dpr, Math.sqrt(max / (p.w * p.h))); }

  private quadro = (): void => {
    this.rAF = 0;
    const s = this.ed.stato, p = this.ed.pagina, v = s.vista, k = this.kPer(p, v.zoom), u = this.ultima;
    const st = this.sotto.style; st.width = `${p.w * v.zoom}px`; st.height = `${p.h * v.zoom}px`; st.transform = `translate(${v.x}px, ${v.y}px)`; st.visibility = s.strumento === 'ritaglia' ? 'hidden' : 'visible';
    // Durante lo zoom si stira l'immagine già pronta; appena ci si ferma si ridisegna nitida.
    if (!this.vuole.pagina && Math.abs(k - u.k) > 0.001) { clearTimeout(this.attesaZoom); this.attesaZoom = setTimeout(() => this.aggiorna(), 130); }
    if ((this.vuole.pagina || (s.anima && siMuove(p))) && s.strumento !== 'ritaglia') {
      const t = performance.now(), W = Math.max(1, Math.round(p.w * k)), H = Math.max(1, Math.round(p.h * k)), g = this.sotto.getContext('2d')!;
      if (this.sotto.width !== W || this.sotto.height !== H) { this.sotto.width = W; this.sotto.height = H; }
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
      const q = s.confronto ? soloOriginale(p) : this.daVedere(p);
      disegnaPagina(g, q, { k, risorse: perEditor, animato: s.anima, tempo: (performance.now() - this.t0) / 1000, bozza: s.gesto });
      this.ultima = { p, k, gesto: s.gesto, anima: s.anima, confronto: s.confronto }; this.vuole.pagina = false; this.tempo = performance.now() - t;
      if (s.anima && siMuove(p)) setTimeout(() => this.aggiorna(), Math.max(16, 66 - this.tempo));
    }
    this.vuole.sopra = false; this.guardaLente(); this.aiuti(); this.posaVolante();
  };

  /** Oltre un certo ingrandimento la pagina intera non può essere nitida: non ci starebbe in memoria. Quando ci si ferma si ridisegna nitida la sola parte che si vede. */
  private guardaLente(): void {
    const s = this.ed.stato, p = this.ed.pagina, v = s.vista, d = this.lenteDi, serve = v.zoom * this.dpr > this.ultima.k * 1.15 && !s.anima && !s.gesto && !this.gesto && !this.pizzico && !s.prova && !s.scrive && s.strumento !== 'ritaglia' && p.sfondo.tipo !== 'trasparente' && !p.elementi.some((e) => e.visibile && e.tipo === 'overlay' && DI_TUTTA.has(e.effetto));
    if (serve && d && d.p === p && d.confronto === s.confronto && d.zoom === v.zoom && d.x === v.x && d.y === v.y && d.w === this.w && d.h === this.h) { this.lente.hidden = false; return; }
    this.lente.hidden = true; clearTimeout(this.attesaLente); if (serve) this.attesaLente = setTimeout(() => this.disegnaLente(), Math.max(200, Math.min(1500, this.costoLente * 3)));
  }
  private disegnaLente(): void {
    const s = this.ed.stato, p = this.ed.pagina, { zoom, x, y } = s.vista, t = performance.now(), dpr = Math.min(this.dpr, Math.sqrt(5e6 / (this.w * this.h))), k = zoom * dpr, W = Math.round(this.w * dpr), H = Math.round(this.h * dpr), c = this.lente, g = c.getContext('2d'); if (!g || this.gesto) return;
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } c.style.width = `${this.w}px`; c.style.height = `${this.h}px`;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.translate(x * dpr, y * dpr); guardaVicino();
    const x0 = Math.max(0, -x / zoom), y0 = Math.max(0, -y / zoom), x1 = Math.min(p.w, (this.w - x) / zoom), y1 = Math.min(p.h, (this.h - y) / zoom); if (x1 <= x0 || y1 <= y0) return;
    disegnaPagina(g, s.confronto ? soloOriginale(p) : p, { k, risorse: perVicino, finestra: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } });
    this.costoLente = performance.now() - t; this.lenteDi = { p, confronto: s.confronto, zoom, x, y, w: this.w, h: this.h }; c.hidden = false;
  }

  /** Accanto all'angolo in alto a destra della selezione; se non c'è posto passa a sinistra, se no dentro. Mentre si trascina sparisce. */
  private posaVolante(): void {
    const b = this.volante; if (!b) return; const { ed } = this, s = ed.stato, l = ed.sceltiEl, si = s.strumento === 'seleziona' && !s.confronto && !s.occupato && !s.scrive && !this.gesto && l.length > 0; b.hidden = !si; if (!si) return;
    const p = ed.pagina, veri = l.filter((e) => e.tipo !== 'overlay'), q = (veri.length ? veri.flatMap((e) => angoliPagina(e, p)) : [{ x: 0, y: 0 }, { x: p.w, y: p.h }]).map((x) => this.aSchermo(x)), sx = Math.min(...q.map((x) => x.x)), dx = Math.max(...q.map((x) => x.x)), su = Math.min(...q.map((x) => x.y)), w = b.offsetWidth, h = b.offsetHeight, fuori = 16;
    const x = dx + fuori + w <= this.w - 8 ? dx + fuori : sx - fuori - w >= 8 ? sx - fuori - w : Math.min(dx, this.w) - w - 12, y = limita(x > dx || x < sx ? su : su + 12, 8, this.h - h - 60);
    b.style.transform = `translate(${Math.round(limita(x, 8, this.w - w - 8))}px, ${Math.round(y)}px)`;
  }

  /** Prepara la tela di sopra in unità di schermo. */
  private aiuti(): void {
    const { g, ed } = this, s = ed.stato, p = ed.pagina;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.clearRect(0, 0, this.w, this.h);
    if (s.strumento === 'ritaglia') { this.ritaglio.disegna(g); this.lenteDito(); return; }
    if (s.confronto) return;
    if (DI_MASCHERA.has(s.strumento)) this.selettore.disegna(g);
    if (s.strumento === 'disegna') this.matita.disegna(g);
    if (preferenze().guide) for (const x of p.guide) this.linea(x, COLORE.guida, 1);
    for (const x of this.agganci) this.linea(x, COLORE.aggancio, 1.25);
    if (s.strumento === 'seleziona' || s.strumento === 'fuoco') this.cornici();
    if (this.scelta) { const a = this.aSchermo(this.scelta), z = s.vista.zoom; g.fillStyle = 'rgba(169,172,255,.14)'; g.strokeStyle = COLORE.linea; g.lineWidth = 1; g.fillRect(a.x, a.y, this.scelta.w * z, this.scelta.h * z); g.strokeRect(a.x, a.y, this.scelta.w * z, this.scelta.h * z); }
    if (s.strumento === 'fuoco') this.fuoco();
    if (preferenze().righelli) this.righelli();
    this.lenteDito(); this.etichettaMisura();
  }
  /** Il punto coperto dal dito, ingrandito due volte nell'angolo opposto. Solo mentre serve precisione: ritaglio, selezione, maniglie, contagocce. */
  private lenteDito(): void {
    const { g, ed } = this, s = ed.stato, str = s.strumento, p = this.puntatore; if (!preferenze().lente || p.tipo === 'mouse' || !this.gesto || this.puntatori.size !== 1 || !(str === 'ritaglia' || str === 'contagocce' || str === 'fuoco' || DI_MASCHERA.has(str) || this.conManiglia)) return;
    const R = Math.min(58, this.w * 0.18), z = str === 'contagocce' ? 5 : 2, x = p.s.x < this.w / 2 ? this.w - R - 12 : R + 12, y = R + 12, l = R / z, d = this.dpr;
    // La tela di sopra si copia prima di disegnarci la lente: così dentro si vedono anche pennello e contorni
    g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 14; g.fillStyle = '#05070f'; g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.fill(); g.shadowBlur = 0; g.clip();
    if (str !== 'ritaglia') { const v = s.vista, k = this.sotto.width / (ed.pagina.w * v.zoom); g.drawImage(this.sotto, (p.s.x - l - v.x) * k, (p.s.y - l - v.y) * k, 2 * l * k, 2 * l * k, x - R, y - R, 2 * R, 2 * R); }
    if (str !== 'contagocce') g.drawImage(this.sopra, (p.s.x - l) * d, (p.s.y - l) * d, 2 * l * d, 2 * l * d, x - R, y - R, 2 * R, 2 * R);
    g.restore(); g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.stroke(); g.lineWidth = 1.25; g.beginPath(); g.moveTo(x - 9, y); g.lineTo(x + 9, y); g.moveTo(x, y - 9); g.lineTo(x, y + 9); g.stroke();
    if (str === 'contagocce') { const c = this.coloreA(p.s); if (c) { g.strokeStyle = c; g.lineWidth = 9; g.beginPath(); g.arc(x, y, R - 7, 0, Math.PI * 2); g.stroke(); } }
  }
  /** Il colore del punto, preso dal disegno: vale su ogni telefono, anche dove il browser non ha un contagocce. */
  private coloreA(s: Punto): string | null {
    const v = this.ed.stato.vista, k = this.sotto.width / (this.ed.pagina.w * v.zoom), x = Math.floor((s.x - v.x) * k), y = Math.floor((s.y - v.y) * k); if (x < 0 || y < 0 || x >= this.sotto.width || y >= this.sotto.height) return null;
    try { const [r, g, b, a] = this.sotto.getContext('2d')!.getImageData(x, y, 1, 1).data; return a ? `#${[r!, g!, b!].map((n) => n.toString(16).padStart(2, '0')).join('')}` : null; } catch { return null; }
  }
  private etichettaMisura(): void {
    const t = this.misura1, { g } = this; if (!t || !preferenze().misure || !(this.gesto || this.pizzico)) return; const s = this.puntatore.s, dita = this.puntatore.tipo !== 'mouse'; g.font = '600 14px Cabin, sans-serif';
    const w = g.measureText(t).width + 20, x = limita(s.x - w / 2, 6, this.w - w - 6), y = limita(s.y - (dita ? 86 : 44), 6, this.h - 34); g.fillStyle = 'rgba(9,13,28,.9)'; g.beginPath(); g.roundRect(x, y, w, 28, 14); g.fill(); g.fillStyle = '#f1f3fc'; g.textBaseline = 'middle'; g.fillText(t, x + 10, y + 14.5);
  }
  private linea(x: { asse: 'x' | 'y'; pos: number }, colore: string, spessore: number): void { const { g } = this, q = this.aSchermo({ x: x.pos, y: x.pos }); g.strokeStyle = colore; g.lineWidth = spessore; g.beginPath(); if (x.asse === 'x') { g.moveTo(Math.round(q.x) + 0.5, 0); g.lineTo(Math.round(q.x) + 0.5, this.h); } else { g.moveTo(0, Math.round(q.y) + 0.5); g.lineTo(this.w, Math.round(q.y) + 0.5); } g.stroke(); }

  private poligono(pt: readonly Punto[]): void { const { g } = this; g.beginPath(); pt.forEach((q, i) => { const a = this.aSchermo(q); if (i) g.lineTo(a.x, a.y); else g.moveTo(a.x, a.y); }); g.closePath(); g.stroke(); }

  private cornici(): void {
    const { g, ed } = this, p = ed.pagina, scelti = ed.sceltiEl, sf = this.sfiorato ? trova(p, this.sfiorato) : undefined;
    if (sf && !ed.stato.scelti.includes(sf.id) && !this.gesto) { g.strokeStyle = 'rgba(169,172,255,.75)'; g.lineWidth = 1; this.poligono(angoliPagina(sf, p)); }
    if (!scelti.length) return;
    for (const e of scelti) {
      g.strokeStyle = COLORE.linea; g.lineWidth = scelti.length > 1 ? 1 : 1.5;
      if (e.bloccato || e.tipo === 'soggetto') g.setLineDash([5, 4]);
      if (e.tipo !== 'overlay') this.poligono(angoliPagina(e, p));
      g.setLineDash([]);
    }
    if (scelti.length > 1) { const r = insieme(scelti.filter((e) => e.tipo !== 'overlay'), p), a = this.aSchermo(r), z = ed.stato.vista.zoom; g.strokeStyle = COLORE.linea; g.lineWidth = 1.5; g.strokeRect(a.x, a.y, r.w * z, r.h * z); }
    for (const m of this.maniglie()) this.maniglia(m);
  }
  private maniglia(m: Maniglia): void {
    const { g } = this, tondo = m.presa === 'ruota' || m.presa === 'punta' || m.presa === 'da' || m.presa === 'a' || m.presa === 'curva' || m.presa === 'coda', r = this.puntatore.tipo === 'touch' ? 7.5 : 5.5;
    g.fillStyle = m.presa === 'curva' || m.presa === 'punta' || m.presa === 'coda' ? COLORE.aggancio : COLORE.maniglia; g.strokeStyle = '#4b50b8'; g.lineWidth = 1.5; g.beginPath();
    if (tondo) g.arc(m.x, m.y, r + 1, 0, Math.PI * 2); else if (m.presa === 'e' || m.presa === 'w') g.roundRect(m.x - r * 0.62, m.y - r * 1.5, r * 1.24, r * 3, 3); else if (m.presa === 'n' || m.presa === 's') g.roundRect(m.x - r * 1.5, m.y - r * 0.62, r * 3, r * 1.24, 3); else g.roundRect(m.x - r, m.y - r, 2 * r, 2 * r, 2.5);
    g.fill(); g.stroke();
    if (m.presa === 'ruota') { g.strokeStyle = '#4b50b8'; g.lineWidth = 1.4; g.beginPath(); g.arc(m.x, m.y, r * 0.5, 0.6, 5.2); g.stroke(); }
  }

  /** Maniglie dell'elemento scelto, in unità di schermo. */
  private maniglie(): Maniglia[] {
    const { ed } = this, p = ed.pagina, scelti = ed.sceltiEl.filter((e) => !e.bloccato && e.tipo !== 'soggetto' && e.tipo !== 'overlay');
    if (!scelti.length || ed.stato.strumento !== 'seleziona') return [];
    const f: Maniglia[] = [], metti = (presa: Presa, q: Punto): void => { const s = this.aSchermo(q); f.push({ presa, x: s.x, y: s.y }); };
    if (scelti.length > 1) {
      const r = insieme(scelti, p);
      for (const k of ['nw', 'ne', 'se', 'sw'] as const) metti(k, { x: r.x + r.w * ANGOLI[k]![0], y: r.y + r.h * ANGOLI[k]![1] });
      const c = this.aSchermo({ x: r.x + r.w / 2, y: r.y }); f.push({ presa: 'ruota', x: c.x, y: c.y - 30 });
      return f;
    }
    const e = scelti[0]!, m = matriceDi(e), r = ingombro(e, p), z = ed.stato.vista.zoom * e.scala;
    if (e.tipo === 'freccia') { const l = arco(e.da, e.a, e.stile.curva); metti('da', applica(m, e.da)); metti('a', applica(m, e.a)); metti('curva', applica(m, l[Math.floor(l.length / 2)]!)); return f; }
    if (e.tipo === 'fumetto' && e.forma !== 'didascalia') metti('coda', applica(m, e.coda));
    if (puntata(e) && (e.tipo === 'prompt' || e.frecciaVisibile)) metti('punta', { x: e.x + e.punta.x, y: e.y + e.punta.y });
    for (const k of ['nw', 'ne', 'se', 'sw'] as const) metti(k, applica(m, { x: r.x + r.w * ANGOLI[k]![0], y: r.y + r.h * ANGOLI[k]![1] }));
    if ((LARGHI.has(e.tipo) || eGiro(e)) && r.w * z > 60 && !(e.tipo === 'testo' && !e.w && r.w * z < 90)) for (const k of ['e', 'w'] as const) metti(k, applica(m, { x: r.x + r.w * ANGOLI[k]![0], y: r.y + r.h * 0.5 }));
    if ((ALTI.has(e.tipo) || eGiro(e)) && r.h * z > 60) for (const k of ['n', 's'] as const) metti(k, applica(m, { x: r.x + r.w * 0.5, y: r.y + r.h * ANGOLI[k]![1] }));
    const alto = applica(m, { x: r.x + r.w / 2, y: r.y }), a = (e.rot * Math.PI) / 180, s = this.aSchermo(alto); let rx = s.x + Math.sin(a) * 30, ry = s.y - Math.cos(a) * 30;
    if (ry < 14 || rx < 14 || rx > this.w - 14) { const b = this.aSchermo(applica(m, { x: r.x + r.w / 2, y: r.y + r.h })); rx = b.x - Math.sin(a) * 30; ry = b.y + Math.cos(a) * 30; } // se sopra non c'è posto, la rotazione passa sotto
    f.push({ presa: 'ruota', x: rx, y: ry });
    return f;
  }
  private presaA(s: Punto, dita: boolean): Maniglia | null { let best: Maniglia | null = null, d = dita ? 24 : 11; for (const m of this.maniglie()) { const x = Math.hypot(m.x - s.x, m.y - s.y); if (x < d) { d = x; best = m; } } return best; }

  private righelli(): void {
    const { g } = this, v = this.ed.stato.vista, R = 20, passi = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000], passo = passi.find((x) => x * v.zoom >= 52) ?? 1000;
    g.fillStyle = '#161e38'; g.fillRect(0, 0, this.w, R); g.fillRect(0, 0, R, this.h); g.fillStyle = '#bac3e0'; g.strokeStyle = '#3d4b7c'; g.lineWidth = 1; g.font = '10px Cabin, sans-serif'; g.textBaseline = 'top';
    for (const asse of ['x', 'y'] as const) {
      const o = asse === 'x' ? v.x : v.y, lung = asse === 'x' ? this.w : this.h;
      for (let u = Math.ceil(-o / v.zoom / (passo / 5)) * (passo / 5); u * v.zoom + o < lung; u += passo / 5) {
        const t = Math.round(u * v.zoom + o) + 0.5, grande = Math.abs(u / passo - Math.round(u / passo)) < 1e-6; if (t < R) continue;
        g.beginPath(); if (asse === 'x') { g.moveTo(t, R); g.lineTo(t, grande ? 6 : R - 5); } else { g.moveTo(R, t); g.lineTo(grande ? 6 : R - 5, t); } g.stroke();
        if (grande) { const n = String(Math.round(u)); if (asse === 'x') g.fillText(n, t + 3, 3); else { g.save(); g.translate(3, t + 3); g.rotate(Math.PI / 2); g.translate(0, -10); g.fillText(n, 0, 0); g.restore(); } }
      }
    }
    g.fillStyle = '#161e38'; g.fillRect(0, 0, R, R); g.strokeStyle = COLORE.linea; const q = this.puntatore.s; if (this.puntatore.dentro) { g.beginPath(); g.moveTo(q.x, 0); g.lineTo(q.x, R); g.moveTo(0, q.y); g.lineTo(R, q.y); g.stroke(); }
  }

  // ── Puntatori ──────────────────────────────────────────────────────────────────────────────────────────

  private giu = (e: PointerEvent): void => {
    if ((e.target as HTMLElement).closest('button, input, .sopra-palco')) return;
    this.ora = e.timeStamp; const s = this.suPalco(e); this.puntatori.set(e.pointerId, s); this.puntatore = { q: this.aPagina(s), s, dentro: true, tipo: e.pointerType };
    try { this.palco.setPointerCapture(e.pointerId); } catch { /* puntatore già rilasciato */ }
    if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) document.activeElement.blur();
    clearTimeout(this.attesaPressione); cancelAnimationFrame(this.volo); const quante = this.puntatori.size, { ora } = this; // chi tocca mentre l'inquadratura si sposta ha la precedenza
    if (quante === 1) { this.conManiglia = false; this.tenuto = null; this.zitto = false; } if (quante === 1) this.colpo = { t: ora, dita: 1, da: new Map([[e.pointerId, s]]), mosso: false }; else { this.colpo.dita = Math.max(this.colpo.dita, quante); this.colpo.da.set(e.pointerId, s); if (quante === 2) this.colpo.t = ora; }
    if (quante === 2) { this.gesto?.annulla?.(); this.gesto = null; this.lascia(); this.iniziaPizzico(); return; }
    if (quante > 2) return;
    const q = this.aPagina(s), str = this.ed.stato.strumento;
    if (e.button === 1 || str === 'mano' || this.spazio) { this.gesto = this.trascinaVista(s); this.cursore(); return; }
    if (e.button === 2) return;
    const righello = str === 'ritaglia' ? null : this.righelloSotto(s); // le guide si tirano fuori con qualsiasi strumento in mano
    if (righello) { this.gesto = this.trascinaGuida(null, righello); this.cursore(); return; }
    if (this.ed.stato.scrive) { this.ed.imposta({ scrive: null }); return; } // si stava scrivendo sulla scena: toccare fuori finisce lì
    this.gesto = str === 'ritaglia' ? this.ritaglio.inizia(s) : DI_MASCHERA.has(str) ? this.selettore.inizia(q, e) : str === 'disegna' ? this.matita.inizia(q, e) : str === 'fuoco' ? this.spostaFuoco(q) : str === 'regola' ? this.regola(s) : str === 'timbro' ? this.timbra(q) : str === 'contagocce' ? this.contagocce(s) : this.iniziaSelezione(q, s, e);
    if (str === 'seleziona' && e.pointerType !== 'mouse' && preferenze().gesti.lungo && !this.conManiglia) this.attesaPressione = setTimeout(() => this.tieni(q, s), attesaLunga());
    this.aggiorna(false); this.cursore();
  };
  private muove = (e: PointerEvent): void => {
    const s = this.suPalco(e); if (this.puntatori.has(e.pointerId)) this.puntatori.set(e.pointerId, s);
    this.puntatore = { q: this.aPagina(s), s, dentro: true, tipo: e.pointerType };
    const da = this.colpo.da.get(e.pointerId); if (da && !this.colpo.mosso && this.puntatori.has(e.pointerId) && Math.hypot(s.x - da.x, s.y - da.y) > FERMO) { this.colpo.mosso = true; clearTimeout(this.attesaPressione); }
    if (this.tenuto) return;
    if (this.pizzico) { if (this.puntatori.size >= 2) this.muoviPizzico(); return; }
    if (this.gesto) { this.gesto.muovi(this.aPagina(s), e); this.aggiorna(false); return; }
    if (e.pointerType !== 'touch') { const str = this.ed.stato.strumento; if (DI_MASCHERA.has(str)) this.selettore.sorvola(this.aPagina(s)); else if (str === 'seleziona') { const h = this.sotto1(this.aPagina(s), 5)?.id ?? null; this.sfiorato = h; } this.cursore(); this.aggiorna(false); }
  };
  private su = (e: PointerEvent): void => {
    if (!this.puntatori.delete(e.pointerId)) return;
    this.ora = e.timeStamp; clearTimeout(this.attesaPressione); const c = this.colpo, breve = this.ora - c.t < COLPETTO;
    // Un colpetto di due dita annulla, di tre ripete: breve, e senza muoversi. Se no è un ingrandimento
    if (!this.puntatori.size && c.dita > 1) { this.pizzico = null; this.misura1 = null; if (this.ed.stato.gesto) this.ed.imposta({ gesto: false }); if (breve && !c.mosso && preferenze().gesti.dita) { if (c.dita === 2) this.ed.annulla(); else if (c.dita === 3) this.ed.ripeti(); } this.aggiorna(); return; }
    if (this.tenuto) { this.lascia(); this.gesto = null; return; }
    if (this.pizzico) { if (this.puntatori.size < 2) { this.pizzico = null; this.misura1 = null; this.ed.imposta({ gesto: false }); this.aggiorna(); } return; }
    const g = this.gesto, s = this.suPalco(e); this.gesto = null; this.agganci = []; this.agganciati = ''; this.misura1 = null; this.conManiglia = false;
    g?.fine?.(this.aPagina(s), e);
    if (this.ed.stato.gesto || this.ed.stato.cestino !== 'no') this.ed.imposta({ gesto: false, cestino: 'no' });
    if (e.pointerType !== 'mouse' && c.dita === 1 && !c.mosso && this.ed.stato.strumento === 'seleziona') this.tocco(s);
    this.cursore(); this.aggiorna(false);
  };
  /** Dopo un tocco il browser manda anche i finti eventi del mouse. Se il dito ha già fatto qualcosa farebbero danni: toglierebbero la scrittura al testo appena aperto, o premerebbero la voce di menu comparsa sotto il dito. */
  private alzato = (e: TouchEvent): void => { if (this.zitto && e.cancelable) e.preventDefault(); if (!e.touches.length) this.zitto = false; };
  private zitto = false;
  /** Il dito si alza dopo una pressione lunga. */
  private lascia(): void { if (this.tenuto === 'originale') this.ed.imposta({ confronto: false }); this.tenuto = null; }
  /** Tenere premuto: sulla foto principale si vede l'originale finché non si lascia, su un elemento si apre il suo menu. */
  private tieni(q: Punto, s: Punto): void {
    const { ed } = this; if (this.puntatori.size !== 1 || this.colpo.mosso || ed.stato.strumento !== 'seleziona') return;
    const x = this.sotto1(q, 14), foto = !x || (x.tipo === 'foto' && !!x.principale); if (foto && !ed.fotoAttiva && !this.quandoLungo) return;
    this.gesto = null; this.scelta = null; this.zitto = true; vibra('lungo');
    if (foto && ed.pagina.elementi.some((e) => e.tipo === 'foto' && e.risorsa) && !ed.stato.sceglie) { this.tenuto = 'originale'; ed.imposta({ confronto: true }); return; }
    this.tenuto = 'menu'; this.apriMenu(foto ? null : x!, s);
  }
  private apriMenu(x: Elemento | null, s: Punto): void { const r = this.palco.getBoundingClientRect(); if (x && !this.ed.stato.scelti.includes(x.id)) this.ed.tocca(x.id, false); this.quandoLungo?.({ el: x, x: s.x + r.left, y: s.y + r.top }); }
  /** Il tasto destro del mouse, o il tasto Menu della tastiera: stesso menu. */
  private tastoDestro = (e: MouseEvent): void => {
    e.preventDefault(); if ((e as PointerEvent).pointerType === 'touch' || this.puntatore.tipo === 'touch' || (e.target as HTMLElement).closest('button, input, textarea, .sopra-palco') || this.ed.stato.strumento !== 'seleziona' || this.ed.stato.scrive) return;
    const daTastiera = !e.clientX && !e.clientY, uno = this.ed.scelto; if (daTastiera && uno) { const r = sullaPagina(uno, this.ed.pagina); this.apriMenu(uno, this.aSchermo({ x: r.x + r.w / 2, y: r.y + r.h / 2 })); return; }
    const s = daTastiera ? { x: this.w / 2, y: this.h / 2 } : this.suPalco(e), x = this.sotto1(this.aPagina(s), 5); this.apriMenu(x && !(x.tipo === 'foto' && x.principale) ? x : null, s);
  };
  /** Un tocco solo, breve e fermo. Due di fila, vicini, valgono come un doppio clic. */
  private tocco(s: Punto): void {
    const t = this.ora, u = this.ultimoTocco, due = t - u.quando < DOPPIO && Math.hypot(s.x - u.x, s.y - u.y) < 40; this.ultimoTocco = due ? { quando: 0, x: 0, y: 0 } : { quando: t, x: s.x, y: s.y }; if (!due || this.ed.stato.sceglie) return; this.zitto = true;
    const q = this.aPagina(s), x = this.sotto1(q, 14); if ((!x || (x.tipo === 'foto' && x.principale)) && preferenze().gesti.ingrandisci) { this.avvicina(s); return; } if (x) this.apriSotto(x, q);
  }
  private via = (e: PointerEvent): void => { this.puntatori.delete(e.pointerId); clearTimeout(this.attesaPressione); this.lascia(); this.colpo.mosso = true; this.misura1 = null; this.conManiglia = false; if (this.ed.stato.cestino !== 'no') this.ed.imposta({ cestino: 'no' }); this.gesto?.annulla?.(); this.gesto = null; this.agganci = []; this.scelta = null; if (this.puntatori.size < 2) this.pizzico = null; if (this.ed.stato.gesto) this.ed.imposta({ gesto: false }); this.aggiorna(); };
  /** Interrompe il gesto in corso (Esc). Restituisce falso se non c'era niente da interrompere. */
  interrompi(): boolean { if (this.gesto) { this.gesto.annulla?.(); this.gesto = null; this.misura1 = null; this.conManiglia = false; this.agganci = []; this.scelta = null; this.ed.imposta({ gesto: false }); this.aggiorna(); return true; } return DI_MASCHERA.has(this.ed.stato.strumento) ? this.selettore.interrompi() : false; }
  tieniSpazio(v: boolean): void { if (this.spazio !== v) { this.spazio = v; this.cursore(); } }

  private cursore(): void {
    const s = this.ed.stato, q = this.puntatore.s; let c = 'default';
    if (this.gesto?.cursore) c = this.gesto.cursore; else if (this.puntatore.dentro && s.strumento !== 'ritaglia' && !this.gesto && this.righelloSotto(q)) c = this.righelloSotto(q) === 'x' ? 'col-resize' : 'row-resize'; else if (this.spazio || s.strumento === 'mano') c = this.gesto ? 'grabbing' : 'grab'; else if (s.strumento === 'pennello' || s.strumento === 'gomma' || s.strumento === 'disegna' || (s.strumento === 'guidata' && s.maschera.guida !== 'riquadro')) c = 'none'; else if (DI_MASCHERA.has(s.strumento) || s.strumento === 'fuoco') c = this.selettore.cursore ?? 'crosshair'; else if (s.strumento === 'ritaglia') c = this.ritaglio.cursore(q); else {
      const m = this.presaA(q, false), e = this.ed.scelto;
      if (m) { const gradi = e?.rot ?? 0, i = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'].indexOf(m.presa); c = i < 0 ? (m.presa === 'ruota' ? 'grab' : 'move') : ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'][(((Math.round((i * 45 + gradi) / 45) % 4) + 4) % 4)]!; } else if (this.guidaA(q)) c = this.guidaA(q)!.asse === 'x' ? 'col-resize' : 'row-resize'; else { const x = this.sfiorato ? trova(this.ed.pagina, this.sfiorato) : undefined; if (x) c = x.tipo === 'soggetto' || x.bloccato || (e?.id === x.id && this.segnoSotto(this.puntatore.q) >= 0) ? 'pointer' : 'move'; }
    }
    this.palco.style.cursor = c;
  }

  private rotella = (e: WheelEvent): void => {
    e.preventDefault();
    const s = this.suPalco(e), v = this.ed.stato.vista, k = e.deltaMode === 1 ? 16 : 1;
    if (this.ed.stato.strumento === 'ritaglia') return; cancelAnimationFrame(this.volo);
    if (e.ctrlKey || e.metaKey) this.zooma(v.zoom * Math.exp(-e.deltaY * k * (Math.abs(e.deltaY) < 50 ? 0.012 : 0.0022)), s); else this.vista({ zoom: v.zoom, x: v.x - (e.shiftKey ? e.deltaY : e.deltaX) * k, y: v.y - (e.shiftKey ? 0 : e.deltaY) * k });
  };
  private doppio = (e: MouseEvent): void => {
    if ((e.target as HTMLElement).closest('button, input, .sopra-palco')) return;
    const q = this.aPagina(this.suPalco(e)), str = this.ed.stato.strumento;
    if (DI_MASCHERA.has(str)) { this.selettore.doppio(q); return; }
    if (str !== 'seleziona' || this.puntatore.tipo === 'touch' || this.ed.stato.scrive) return; // con le dita ci pensa «tocco»
    const x = this.sotto1(q, 5); if (x) this.apriSotto(x, q);
  };
  private apriSotto(x: Elemento, q: Punto): void {
    if (this.ed.stato.scelti.includes(x.id) && this.segnoSotto(q) >= 0) return;
    if (x.gruppo && this.ed.stato.scelti.length > 1) { this.ed.tocca(x.id, false, true); return; }
    this.ed.tocca(x.id, false, true); this.quandoDoppio?.(x);
  }
  /** Chi sta fuori può reagire al doppio tocco (di solito: scrivere nel testo). */
  quandoDoppio: ((e: Elemento, tastiera?: boolean) => void) | null = null;
  /** E alla pressione lunga, o al tasto destro: apre il menu di ciò che c'è sotto. Senza elemento, il punto è vuoto. */
  quandoLungo: ((x: { el: Elemento | null; x: number; y: number }) => void) | null = null;
  /** Il contagocce consegna qui il colore del punto toccato. */
  quandoColore: ((c: string) => void) | null = null;

  // ── Due dita ───────────────────────────────────────────────────────────────────────────────────────────

  private due(): { d: number; a: number; c: Punto } { const [a, b] = [...this.puntatori.values()] as [Punto, Punto]; return { d: Math.max(10, Math.hypot(b.x - a.x, b.y - a.y)), a: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI, c: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }; }
  private iniziaPizzico(): void {
    const u = this.due(), ed = this.ed, q = this.aPagina(u.c), scelti = ed.stato.strumento === 'seleziona' ? ed.sceltiEl.filter((e) => !e.bloccato && e.tipo !== 'soggetto' && e.tipo !== 'overlay') : [];
    // Con le dita sull'elemento scelto si trasforma lui, altrimenti si muove la vista.
    const sopra = scelti.some((e) => { const r = sullaPagina(e, ed.pagina), m = 40 / ed.stato.vista.zoom; return q.x > r.x - m && q.y > r.y - m && q.x < r.x + r.w + m && q.y < r.y + r.h + m; }) && !(scelti.length === 1 && scelti[0]!.tipo === 'foto' && scelti[0]!.principale);
    const ids = sopra ? conSeguito(ed.pagina, ed.stato.scelti) : [];
    this.pizzico = { ...u, vista: ed.stato.vista, el: sopra ? { base: new Map(ids.map((id) => [id, trova(ed.pagina, id)!])), centro: q, g: gestoNuovo('pizzico') } : null, partito: false };
  }
  private muoviPizzico(): void {
    const z = this.pizzico!, u = this.due(); if (!z.partito) { if (!this.colpo.mosso) return; Object.assign(z, u, { partito: true, vista: this.ed.stato.vista }); if (z.el) z.el.centro = this.aPagina(u.c); } // finché le dita stanno ferme può essere un colpetto
    const k = u.d / z.d;
    if (!z.el) { if (this.ed.stato.strumento === 'ritaglia') return; const zoom = limita(z.vista.zoom * k, 0.05, 12), f = zoom / z.vista.zoom; this.vista({ zoom, x: u.c.x - (z.c.x - z.vista.x) * f, y: u.c.y - (z.c.y - z.vista.y) * f }); return; }
    const q = this.aPagina(u.c), giro = angolo(u.a - z.a), rot = Math.abs(giro) < 4 ? 0 : giro; this.misura1 = `${Math.round(k * 100)}%${rot ? ` · ${Math.round(rot)}°` : ''}`; this.puntatore.s = u.c;
    this.trasforma(z.el.base, per(sposta(q.x, q.y), per(ruota(rot), per(scala(k), sposta(-z.el.centro.x, -z.el.centro.y)))), k, rot, 'Trasforma', z.el.g);
  }

  /** Applica una trasformazione della pagina a un insieme di elementi, partendo da com'erano all'inizio del gesto. */
  private trasforma(base: ReadonlyMap<Id, Elemento>, m: Matrice, k: number, rot: number, nome: string, gruppo: string): void {
    this.inGesto();
    this.ed.modifica(nome, (p) => ({ ...p, elementi: p.elementi.map((e) => {
      const b = base.get(e.id); if (!b || b.bloccato || b.tipo === 'soggetto' || b.tipo === 'overlay') return e;
      const q = applica(m, b), n = { ...b, x: q.x, y: q.y, scala: limita(b.scala * k, 0.04, 60), rot: angolo(b.rot + rot) } as Elemento; delete n.disposto;
      if (puntata(n) && puntata(b)) { const a = applica(m, { x: b.x + b.punta.x, y: b.y + b.punta.y }); n.punta = { x: a.x - q.x, y: a.y - q.y }; }
      return n;
    }) }), gruppo);
  }
  private inGesto(): void { if (!this.ed.stato.gesto) this.ed.imposta({ gesto: true }); }

  // ── Selezione e trasformazioni ─────────────────────────────────────────────────────────────────────────

  /** Elemento visibile più in alto sotto il punto. I bloccati contano solo se non c'è altro. */
  sotto1(q: Punto, dita: number): Elemento | undefined {
    const p = this.ed.pagina, aria = dita / this.ed.stato.vista.zoom, l = p.elementi.filter((e) => e.visibile).reverse();
    return l.find((e) => !e.bloccato && toccato(e, p, q, aria, perEditor.maschera)) ?? l.find((e) => e.bloccato && toccato(e, p, q, 0, perEditor.maschera));
  }
  private righelloSotto(s: Punto): 'x' | 'y' | null { return !preferenze().righelli ? null : s.y < 20 ? 'y' : s.x < 20 ? 'x' : null; }
  private guidaA(s: Punto): Guida | undefined { if (!preferenze().guide || this.ed.stato.strumento !== 'seleziona') return undefined; return this.ed.pagina.guide.find((x) => { const q = this.aSchermo({ x: x.pos, y: x.pos }); return Math.abs((x.asse === 'x' ? q.x - s.x : q.y - s.y)) < 5; }); }

  private trascinaVista(s0: Punto): Gesto { const v = this.ed.stato.vista; return { cursore: 'grabbing', muovi: () => { const s = this.puntatore.s; this.vista({ zoom: v.zoom, x: v.x + s.x - s0.x, y: v.y + s.y - s0.y }); } }; }

  private iniziaSelezione(q: Punto, s: Punto, e: PointerEvent): Gesto {
    const dita = e.pointerType === 'touch', { ed } = this, sceglie = ed.stato.sceglie, m = sceglie ? null : this.presaA(s, dita);
    if (m) {
      this.conManiglia = true;
      // Le maniglie, larghe come un dito, coprono le spunte e le caselle vicine al bordo: chi tocca senza trascinare vuole il segno che c'è sotto
      const g = this.afferra(m, q), io = ed.stato.scelti[0]; if (!io || this.segnoSotto(q) < 0) return g; let mosso = false;
      return { ...g, muovi: (a, ev) => { if (!mosso && Math.hypot(a.x - q.x, a.y - q.y) * ed.stato.vista.zoom < 6) return; mosso = true; g.muovi(a, ev); }, fine: (a, ev) => { if (mosso) g.fine?.(a, ev); else this.spunta(io, q); } };
    }
    const gu = dita ? undefined : this.guidaA(s);
    if (gu) return this.trascinaGuida(gu, gu.asse);
    const giaScelto = (x: Elemento | undefined): boolean => !!x && ed.stato.scelti.includes(x.id), piu = e.shiftKey || e.ctrlKey || e.metaKey || sceglie;
    let x = this.sotto1(q, dita ? 14 : 5); if (sceglie && x?.bloccato) x = undefined;
    // Con Alt si pesca quello sotto: utile quando un elemento ne copre un altro.
    if (e.altKey && x) { const p = ed.pagina, sotto = [...p.elementi].reverse().filter((y) => y.visibile && toccato(y, p, q, 4 / ed.stato.vista.zoom, perEditor.maschera)), i = sotto.findIndex((y) => giaScelto(y)); x = sotto[(i + 1) % sotto.length] ?? x; }
    if (x && !x.bloccato && x.tipo !== 'soggetto') {
      const gia = giaScelto(x), id = x.id;
      if (!gia) ed.tocca(id, piu); else if (piu && !sceglie) { ed.tocca(id, true); return { muovi: () => {} }; }
      // «Scegline altre»: chi è già scelto si toglie con un tocco, ma si può ancora trascinare insieme agli altri
      return this.sposta(q, () => { if (sceglie) { if (gia) ed.tocca(id, true); } else if (gia && ed.stato.scelti.length > 1 && !piu) ed.tocca(id, false); else if (gia && this.segnoSotto(q) >= 0) this.spunta(id, q); else if (gia && dita) this.pescaSotto(id, q); });
    }
    // Su un soggetto, su un elemento bloccato o sul vuoto: trascinando si apre un riquadro di selezione, toccando si sceglie.
    const era = ed.stato.scelti, prima = piu ? era : []; // «annulla» rimette la scelta com'era: arriva anche quando si appoggia il secondo dito, e chi pizzica un elemento piccolo ha le dita accanto, non sopra
    return { muovi: () => { const a = this.puntatore.q, r = { x: Math.min(q.x, a.x), y: Math.min(q.y, a.y), w: Math.abs(a.x - q.x), h: Math.abs(a.y - q.y) }; if (r.w + r.h < 8 / ed.stato.vista.zoom) return; this.scelta = r; const p = ed.pagina, dentro = p.elementi.filter((y) => y.visibile && !y.bloccato && y.tipo !== 'soggetto' && y.tipo !== 'overlay' && siToccano(r, sullaPagina(y, p))).map((y) => y.id); ed.scegli([...new Set([...prima, ...dentro])]); },
      fine: () => { if (!this.scelta) { if (x) { if (dita && !piu && giaScelto(x)) this.pescaSotto(x.id, q); else ed.tocca(x.id, piu); } else if (!piu) ed.scegli([]); } this.scelta = null; }, annulla: () => { this.scelta = null; ed.scegli(era); } };
  }
  /** Dove sta, in ciò che è già scelto, un segno che si cambia con un tocco: la spunta o la x di una scelta, la casella di un biglietto. */
  private segnoSotto(q: Punto): number { const e = this.ed.scelto, aria = (this.puntatore.tipo === 'touch' ? 14 : 5) / this.ed.stato.vista.zoom; return e?.bloccato ? -1 : e?.tipo === 'scelta' ? esitoSotto(e, q, aria) : e?.tipo === 'nota' && e.caselle ? casellaSotto(e, q, aria) : -1; }
  private spuntato = 0;
  /** Un tocco su un segno lo cambia sul posto. Un doppio clic vale come uno, se no tornerebbe com'era. */
  private spunta(id: Id, q: Punto): void {
    const { ed } = this, i = this.segnoSotto(q), e = ed.scelto, { ora } = this; if (i < 0 || !e || e.id !== id || ora - this.spuntato < 420) return; this.spuntato = ora;
    if (e.tipo === 'scelta') ed.cambia<ElScelta>(e.opzioni[i]!.esito === 'si' ? 'Dalla spunta alla x' : 'Dalla x alla spunta', (s) => ({ ...s, opzioni: s.opzioni.map((o, j) => (j === i ? { ...o, esito: o.esito === 'si' ? 'no' : 'si' } : o)) }), null, [id]);
    else ed.cambia<ElNota>('Spunta la casella', (n) => ({ ...n, testo: n.testo.split('\n').map((r, j) => (j === i ? r.replace(/^(\s*\[)( |x|X)(\])/, (_, a: string, b: string, c: string) => `${a}${b === ' ' ? 'x' : ' '}${c}`) : r)).join('\n') }), null, [id]);
  }
  /** Un secondo tocco, non ravvicinato, su ciò che è già scelto prende quello che c'è sotto; arrivati in fondo si ricomincia da sopra. Con il mouse lo fa Alt. */
  private pescaSotto(id: Id, q: Punto): void {
    if (this.ora - this.ultimoTocco.quando < ANCORA) return; const p = this.ed.pagina, aria = 14 / this.ed.stato.vista.zoom, tutti = [...p.elementi].reverse().filter((y) => y.visibile && toccato(y, p, q, aria, perEditor.maschera)), l = tutti.filter((y) => !y.bloccato && y.tipo !== 'overlay'), i = l.findIndex((y) => y.id === id), n = l[(i + 1) % Math.max(1, l.length)];
    if (n && n.id !== id) { this.ed.tocca(n.id, false, true); this.ed.di(`Scelto: ${n.nome}`); }
  }

  /** Linee a cui ci si può agganciare: pagina, guide e altri elementi. */
  private riferimenti(esclusi: ReadonlySet<Id>): { x: number[]; y: number[] } {
    const p = this.ed.pagina, x = [0, p.w / 2, p.w], y = [0, p.h / 2, p.h];
    for (const g of p.guide) (g.asse === 'x' ? x : y).push(g.pos);
    for (const e of p.elementi) if (e.visibile && !esclusi.has(e.id) && e.tipo !== 'overlay' && e.tipo !== 'soggetto' && !(e.tipo === 'foto' && e.principale)) { const r = sullaPagina(e, p); x.push(r.x, r.x + r.w / 2, r.x + r.w); y.push(r.y, r.y + r.h / 2, r.y + r.h); }
    return { x, y };
  }
  /** Correzione da aggiungere allo spostamento perché il riquadro si allinei a qualcosa di vicino. */
  private aggancia(r: Rett, rif: { x: number[]; y: number[] }): Punto {
    const d = 7 / this.ed.stato.vista.zoom, cerca = (mie: number[], sue: number[]): { d: number; pos: number } | null => { let best: { d: number; pos: number } | null = null; for (const m of mie) for (const s of sue) if (Math.abs(s - m) < (best ? Math.abs(best.d) : d)) best = { d: s - m, pos: s }; return best; };
    const x = cerca([r.x, r.x + r.w / 2, r.x + r.w], rif.x), y = cerca([r.y, r.y + r.h / 2, r.y + r.h], rif.y);
    this.agganci = [...(x ? [{ asse: 'x' as const, pos: x.pos }] : []), ...(y ? [{ asse: 'y' as const, pos: y.pos }] : [])];
    const dove = this.agganci.map((g) => `${g.asse}${Math.round(g.pos)}`).join(); if (dove && dove !== this.agganciati) vibra('aggancio'); this.agganciati = dove;
    return { x: x?.d ?? 0, y: y?.d ?? 0 };
  }
  /** Le linee a cui si è agganciati adesso: il colpetto si dà una volta sola, quando cambiano. */
  private agganciati = '';

  private sposta(q0: Punto, seFermo: () => void): Gesto {
    const { ed } = this, p = ed.pagina, ids = conSeguito(p, ed.stato.scelti).filter((id) => { const e = trova(p, id); return e && !e.bloccato && e.tipo !== 'soggetto' && e.tipo !== 'overlay'; });
    const base = new Map(ids.map((id) => [id, trova(p, id)!])), r = insieme([...base.values()], p), g = gestoNuovo('sposta'), rif = this.riferimenti(new Set(ids)), soglia = (this.puntatore.tipo === 'touch' ? 9 : 3) / ed.stato.vista.zoom;
    const conFoto = new Set([...base.values()].filter((e) => e.tipo === 'foto').map((e) => e.id)), punta = (e: Elemento): boolean => { const s = e.soggetto ? trova(p, e.soggetto) : undefined; return s?.tipo === 'soggetto' && conFoto.has(s.foto); };
    let partito = false; const dita = this.puntatore.tipo === 'touch' && ids.length > 0 && ![...base.values()].some((e) => e.tipo === 'foto' && e.principale), zona = (): boolean => Math.abs(this.puntatore.s.x - this.w / 2) < 76 && this.puntatore.s.y > this.h - 78;
    return { cursore: 'move', muovi: (q, e) => {
      let dx = q.x - q0.x, dy = q.y - q0.y;
      if (!partito && Math.hypot(dx, dy) < soglia) return;
      if (!partito) { partito = true; this.inGesto(); }
      if (dita) { const c = zona() ? 'sopra' : 'pronto'; if (ed.stato.cestino !== c) { if (c === 'sopra') vibra('aggancio'); ed.imposta({ cestino: c }); } }
      if (e.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
      if (preferenze().aggancia && !e.ctrlKey && !e.metaKey) { const a = this.aggancia({ x: r.x + dx, y: r.y + dy, w: r.w, h: r.h }, rif); if (!(e.shiftKey && dx === 0)) dx += a.x; if (!(e.shiftKey && dy === 0)) dy += a.y; } else this.agganci = [];
      ed.modifica(ids.length > 1 ? `Sposta ${ids.length} elementi` : `Sposta «${base.get(ids[0]!)?.nome ?? ''}»`, (n) => cambia(n, ids, (x) => muovi(base.get(x.id)!, dx, dy, e.altKey || punta(x))), g);
    }, fine: () => { if (!partito) seFermo(); else if (dita && zona()) { ed.disfa(); ed.elimina(); } }, annulla: () => { if (partito) ed.modifica('Sposta', (n) => cambia(n, ids, (x) => base.get(x.id)!), g); } };
  }

  private afferra(m: Maniglia, q0: Punto): Gesto {
    const { ed } = this, p = ed.pagina, scelti = ed.sceltiEl.filter((e) => !e.bloccato && e.tipo !== 'soggetto' && e.tipo !== 'overlay'), e0 = scelti[0]!, g = gestoNuovo(m.presa), nome = e0.nome;
    const ids = conSeguito(p, scelti.map((e) => e.id)), base = new Map(ids.map((id) => [id, trova(p, id)!])), torna = (): void => { ed.modifica('Trasforma', (n) => cambia(n, ids, (x) => base.get(x.id)!), g); };
    const uno = <T extends Elemento>(n: string, f: (e: T) => T): void => { this.inGesto(); ed.modifica(n, (x) => cambia(x, [e0.id], () => f(e0 as T)), g); };
    if (m.presa === 'punta' && puntata(e0)) return { cursore: 'move', annulla: torna, muovi: (q) => uno<typeof e0>(`Sposta la freccia di «${nome}»`, (e) => ({ ...e, punta: { x: q.x - e.x, y: q.y - e.y } })) };
    if (m.presa === 'coda' && e0.tipo === 'fumetto') { const inv = inversa(matriceDi(e0)); return { cursore: 'move', annulla: torna, muovi: (q) => uno<typeof e0>('Sposta la coda del fumetto', (e) => ({ ...e, coda: applica(inv, q) })) }; }
    if (e0.tipo === 'freccia' && (m.presa === 'da' || m.presa === 'a' || m.presa === 'curva')) {
      const inv = inversa(matriceDi(e0)), k = m.presa;
      return { cursore: 'move', annulla: torna, muovi: (q, ev) => uno<typeof e0>('Modifica la freccia', (e) => {
        const l = applica(inv, q);
        if (k !== 'curva') { const altro = k === 'da' ? e.a : e.da; let z = l; if (ev.shiftKey) { const a = Math.round(Math.atan2(l.y - altro.y, l.x - altro.x) / (Math.PI / 12)) * (Math.PI / 12), d = Math.hypot(l.x - altro.x, l.y - altro.y); z = { x: altro.x + Math.cos(a) * d, y: altro.y + Math.sin(a) * d }; } return { ...e, [k]: z }; }
        // La curva si misura da quanto il punto centrale si allontana dalla linea retta
        const dx = e.a.x - e.da.x, dy = e.a.y - e.da.y, L = Math.hypot(dx, dy) || 1, sc = ((l.x - (e.da.x + e.a.x) / 2) * -dy + (l.y - (e.da.y + e.a.y) / 2) * dx) / L, prova = arco(e.da, e.a, 0.5), h = prova[Math.floor(prova.length / 2)]!, unita = ((h.x - (e.da.x + e.a.x) / 2) * -dy + (h.y - (e.da.y + e.a.y) / 2) * dx) / L / 0.5;
        return { ...e, stile: { ...e.stile, curva: limita(sc / (unita || 1), -1.6, 1.6) } };
      }) };
    }
    if (m.presa === 'ruota') {
      const r = insieme(scelti, p), solo = scelti.length === 1, c = solo ? { x: e0.x, y: e0.y } : { x: r.x + r.w / 2, y: r.y + r.h / 2 }, a0 = Math.atan2(q0.y - c.y, q0.x - c.x);
      return { cursore: 'grabbing', annulla: torna, muovi: (q, e) => {
        let d = ((Math.atan2(q.y - c.y, q.x - c.x) - a0) * 180) / Math.PI; const fin = (solo ? e0.rot : 0) + d;
        if (e.shiftKey) d += Math.round(fin / 15) * 15 - fin; else { const v = Math.round(fin / 45) * 45; if (Math.abs(v - fin) < 2.5) d += v - fin; }
        this.misura1 = `${Math.round(angolo((solo ? e0.rot : 0) + d))}°`; this.trasforma(base, per(sposta(c.x, c.y), per(ruota(d), sposta(-c.x, -c.y))), 1, d, scelti.length > 1 ? 'Ruota la selezione' : `Ruota «${nome}»`, g);
      } };
    }
    const [ax, ay] = ANGOLI[OPPOSTO[m.presa]!]!, [bx, by] = ANGOLI[m.presa]!;
    if (scelti.length > 1) {
      const r = insieme(scelti, p), fermo = { x: r.x + r.w * ax, y: r.y + r.h * ay }, mio = { x: r.x + r.w * bx, y: r.y + r.h * by }, c0 = { x: r.x + r.w / 2, y: r.y + r.h / 2 };
      return { annulla: torna, muovi: (q, e) => { const o = e.altKey ? c0 : fermo, k = Math.max(0.05, ((q.x - o.x) * (mio.x - o.x) + (q.y - o.y) * (mio.y - o.y)) / ((mio.x - o.x) ** 2 + (mio.y - o.y) ** 2)); this.misura1 = `${Math.round(k * 100)}%`; this.trasforma(base, per(sposta(o.x, o.y), per(scala(k), sposta(-o.x, -o.y))), k, 0, 'Ridimensiona la selezione', g); } };
    }
    const M = matriceDi(e0), inv = inversa(M), r = ingombro(e0, p);
    if (m.presa.length === 2) {
      const la = { x: r.x + r.w * ax, y: r.y + r.h * ay }, lb = { x: r.x + r.w * bx, y: r.y + r.h * by };
      return { annulla: torna, muovi: (q, e) => { const o = e.altKey ? { x: r.x + r.w / 2, y: r.y + r.h / 2 } : la, l = applica(inv, q), k = Math.max(0.05, ((l.x - o.x) * (lb.x - o.x) + (l.y - o.y) * (lb.y - o.y)) / ((lb.x - o.x) ** 2 + (lb.y - o.y) ** 2)), op = applica(M, o); this.misura1 = `${Math.round(k * 100)}%`; this.trasforma(base, per(sposta(op.x, op.y), per(scala(k), sposta(-op.x, -op.y))), k, 0, `Ridimensiona «${nome}»`, g); } };
    }
    // Lati: cambiano la larghezza o l'altezza; per le foto scoprono o coprono i bordi, senza deformare.
    const oriz = m.presa === 'e' || m.presa === 'w', segno = m.presa === 'e' || m.presa === 's' ? 1 : -1, l0 = applica(inv, q0);
    return { annulla: torna, muovi: (q, ev) => {
      const l = applica(inv, q), d = (oriz ? l.x - l0.x : l.y - l0.y) * segno * (ev.altKey ? 2 : 1);
      uno<Elemento>(`Ridimensiona «${nome}»`, (e) => {
        const n = allargaLato(e, oriz, d, segno, r); if (n === e) return e; const dopo = ingombro(n, p); this.misura1 = `${Math.round((oriz ? dopo.w / r.w : dopo.h / r.h) * 100)}%`;
        if (ev.altKey) return n;
        const r1 = ingombro(n, p), fermo = applica(M, oriz ? { x: segno > 0 ? r.x : r.x + r.w, y: r.y + r.h / 2 } : { x: r.x + r.w / 2, y: segno > 0 ? r.y : r.y + r.h }), ora = applica(matriceDi(n), oriz ? { x: segno > 0 ? r1.x : r1.x + r1.w, y: r1.y + r1.h / 2 } : { x: r1.x + r1.w / 2, y: segno > 0 ? r1.y : r1.y + r1.h });
        return { ...n, x: n.x + fermo.x - ora.x, y: n.y + fermo.y - ora.y } as Elemento;
      });
    } };
  }

  // ── Regolare, timbrare, prendere un colore ─────────────────────────────────────────────────────────────

  /** Di lato cambia il valore, in su e in giù quale regolazione: la prima direzione decide, e resta quella finché non si alza il dito. */
  private regola(s0: Punto): Gesto | null {
    const { ed } = this, f = ed.fotoAttiva; if (!f?.risorsa) return null; const g = gestoNuovo('regola'), k0 = ed.stato.regola, r0 = regolazione(k0), v0 = valoreDi(f.regolazioni, k0); let verso: 'x' | 'y' | null = null;
    return { cursore: 'ew-resize', muovi: () => {
      const s = this.puntatore.s, dx = s.x - s0.x, dy = s.y - s0.y; if (!verso) { if (Math.hypot(dx, dy) < FERMO) return; verso = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y'; }
      if (verso === 'y') { const i = REGOLAZIONI.indexOf(r0), n = REGOLAZIONI[limita(i + Math.round(dy / 34), 0, REGOLAZIONI.length - 1)]!; if (n.k !== ed.stato.regola) { vibra('passo'); ed.imposta({ regola: n.k }); } return; }
      const v = Math.round(limita(v0 + (dx / Math.max(200, this.w * 0.8)) * (100 - r0.min), r0.min, 100)); this.inGesto(); this.misura1 = `${v > 0 && r0.min < 0 ? '+' : ''}${v}`; ed.cambia<ElFoto>(r0.nome, (e) => ({ ...e, regolazioni: { ...e.regolazioni, [r0.k]: v } }), g, [f.id]);
    } };
  }
  /** Ogni tocco lascia una copia, un po' diversa per grandezza e inclinazione. Trascinando ne lascia una fila. Tutta la serie è un passo solo di «Annulla». */
  private timbra(q0: Punto): Gesto | null {
    const { ed } = this, t0 = ed.stato.timbro; if (!t0?.base.length) return null; const p = ed.pagina, r = insieme(t0.base, p), c = { x: r.x + r.w / 2, y: r.y + r.h / 2 }, lato = Math.max(24, Math.max(r.w, r.h)); let u = q0;
    const lascia = (q: Punto): void => {
      const t = ed.stato.timbro!, caso = casuale(7919 + t.n * 131), k = 0.8 + caso() * 0.45, giro = (caso() - 0.5) * 40, m = per(sposta(q.x, q.y), per(ruota(giro), per(scala(k), sposta(-c.x, -c.y))));
      const el = rinnovaElementi(t.base).map((e) => { const o = applica(m, e), n = { ...e, x: o.x, y: o.y, scala: limita(e.scala * k, 0.04, 60), rot: angolo(e.rot + giro), bloccato: false } as Elemento; delete n.disposto; if ('seme' in n && typeof n.seme === 'number') n.seme += t.n + 1; if (puntata(n) && puntata(e)) { const a = applica(m, { x: e.x + e.punta.x, y: e.y + e.punta.y }); n.punta = { x: a.x - o.x, y: a.y - o.y }; } return n; });
      vibra('passo'); ed.modifica(`Timbra «${t.base[0]!.nome}»`, (x) => aggiungi(x, el), t.giro, []); ed.imposta({ timbro: { ...t, n: t.n + 1 } });
    };
    lascia(q0); return { cursore: 'copy', muovi: (q) => { if (Math.hypot(q.x - u.x, q.y - u.y) > lato * 1.05) { u = q; lascia(q); } } };
  }
  private contagocce(s0: Punto): Gesto { const prendi = (): void => { const c = this.coloreA(this.puntatore.s) ?? this.coloreA(s0); if (c) this.quandoColore?.(c); }; return { cursore: 'crosshair', muovi: () => {}, fine: () => { prendi(); this.ed.usa('seleziona'); } }; }

  // ── Guide ──────────────────────────────────────────────────────────────────────────────────────────────

  private trascinaGuida(x: Guida | null, asse: 'x' | 'y'): Gesto {
    const { ed } = this, g = gestoNuovo('guida'), prima = ed.pagina.guide, resto = prima.filter((y) => y !== x);
    return { cursore: asse === 'x' ? 'col-resize' : 'row-resize', muovi: (q, e) => { let pos = asse === 'x' ? q.x : q.y; const meta = (asse === 'x' ? ed.pagina.w : ed.pagina.h) / 2; if (!e.altKey && Math.abs(pos - meta) < 6 / ed.stato.vista.zoom) pos = meta; ed.modifica(t('Guida¦riga'), (p) => ({ ...p, guide: [...resto, { asse, pos: Math.round(pos) }] }), g); },
      fine: (q) => { const v = asse === 'x' ? q.x : q.y, max = asse === 'x' ? ed.pagina.w : ed.pagina.h; if (v < 0 || v > max) ed.modifica('Togli la guida', (p) => ({ ...p, guide: resto }), g); }, annulla: () => ed.modifica(t('Guida¦riga'), (p) => ({ ...p, guide: prima }), g) };
  }

  // ── Punto di fuoco ─────────────────────────────────────────────────────────────────────────────────────

  private fuoco(): void {
    const { g, ed } = this, f = ed.fotoAttiva; if (!f || f.regolazioni.sfocaturaModo === 'soggetti') return;
    const r = f.regolazioni, z = ed.stato.vista.zoom * f.scala, c = this.aSchermo(applica(matriceDi(f), { x: (r.fuocoX - 0.5) * f.w, y: (r.fuocoY - 0.5) * f.h })), R = r.fuocoRaggio * Math.max(f.w, f.h) * z;
    g.save(); g.translate(c.x, c.y); g.rotate((f.rot * Math.PI) / 180); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.shadowColor = '#000'; g.shadowBlur = 4;
    for (const [q, tr] of [[R, []], [R * (1 + r.fuocoSfuma), [6, 5]]] as const) { g.setLineDash([...tr]); g.beginPath(); if (r.sfocaturaModo === 'radiale') g.arc(0, 0, q, 0, Math.PI * 2); else { const L = Math.max(f.w, f.h) * z; g.moveTo(-L, -q); g.lineTo(L, -q); g.moveTo(-L, q); g.lineTo(L, q); } g.stroke(); }
    g.setLineDash([]); g.beginPath(); g.arc(0, 0, 4, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill(); g.restore();
  }
  private spostaFuoco(q0: Punto): Gesto | null {
    const { ed } = this, f = ed.fotoAttiva; if (!f) return null;
    const inv = inversa(matriceDi(f)), r0 = f.regolazioni, l0 = applica(inv, q0), c = { x: (r0.fuocoX - 0.5) * f.w, y: (r0.fuocoY - 0.5) * f.h }, d0 = r0.sfocaturaModo === 'fascia' ? Math.abs(l0.y - c.y) : Math.hypot(l0.x - c.x, l0.y - c.y), M = Math.max(f.w, f.h), bordo = Math.abs(d0 - r0.fuocoRaggio * M) < 26 / ed.stato.vista.zoom, g = gestoNuovo('fuoco');
    const fai = (q: Punto): void => { this.inGesto(); const l = applica(inv, q); ed.cambia<ElFoto>('Punto di fuoco', (e) => ({ ...e, regolazioni: { ...e.regolazioni, ...(bordo ? { fuocoRaggio: limita((r0.sfocaturaModo === 'fascia' ? Math.abs(l.y - c.y) : Math.hypot(l.x - c.x, l.y - c.y)) / M, 0.03, 1) } : { fuocoX: limita(l.x / f.w + 0.5, 0, 1), fuocoY: limita(l.y / f.h + 0.5, 0, 1) }) } }), g, [f.id]); };
    if (!bordo) fai(q0);
    return { muovi: (q) => fai(q) };
  }
}

/** Nuova larghezza o altezza trascinando un lato. */
function allargaLato(e: Elemento, oriz: boolean, d: number, segno: number, r: Rett): Elemento {
  if (e.tipo === 'foto') {
    const c = e.ritaglio, lato = oriz ? 'w' : 'h', o = oriz ? 'x' : 'y', u = c[lato] / e[lato], spazio = segno > 0 ? 1 - c[o] - c[lato] : c[o], v = limita(e[lato] + d, 30, e[lato] + spazio / u);
    return { ...e, [lato]: v, ritaglio: { ...c, [lato]: v * u, ...(segno < 0 ? { [o]: c[o] - (v - e[lato]) * u } : {}) } };
  }
  if (oriz) switch (e.tipo) {
    case 'testo': return { ...e, w: Math.max(40, (e.w || r.w) + d) };
    case 'dialogo': case 'scelta': case 'capitolo': case 'hud': return { ...e, w: Math.max(120, e.w + d) };
    case 'nota': case 'fumetto': case 'mirino': case 'confronto': return { ...e, w: Math.max(60, e.w + d) };
    case 'adesivo': return eGiro(e) ? { ...e, w: Math.max(30, e.w + d) } : e;
    default: return e;
  }
  return e.tipo === 'nota' || e.tipo === 'fumetto' || e.tipo === 'mirino' || e.tipo === 'confronto' ? { ...e, h: Math.max(40, e.h + d) } : e.tipo === 'adesivo' && eGiro(e) ? { ...e, h: Math.max(30, e.h + d) } : e;
}
