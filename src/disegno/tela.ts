// Tele di servizio, memoria dei pezzi già disegnati e contesto comune a tutti i disegnatori.
import type { Maschera } from '../maschere/maschera.ts';
import type { Id, Pagina, Rett } from '../nucleo/tipi.ts';

export type Tela = HTMLCanvasElement;
export type Pennello = CanvasRenderingContext2D;
export type Immagine = HTMLCanvasElement | ImageBitmap | HTMLImageElement;

/** Chi disegna chiede qui foto e maschere; se non sono pronte riceve null e verrà richiamato. */
export interface Fornitore {
  immagine(id: Id | null): Immagine | null;
  maschera(id: Id | null): Maschera | null;
}

export interface Contesto {
  g: Pennello;
  /** Pixel veri per unità di pagina. */
  k: number;
  pagina: Pagina;
  risorse: Fornitore;
  /** Secondi dall'inizio dell'animazione. */
  tempo: number;
  animato: boolean;
  /** A che punto è la mano che disegna l'elemento in corso, 0–1. Senza, è finito. */
  svelo?: number | undefined;
  /** Mentre si anima, tutto ciò che è fatto a mano si ridisegna di continuo appena diverso. */
  vivo?: boolean;
  /** Vero in esportazione: niente segnaposto né aiuti. */
  finale: boolean;
  /** Vero quando il risultato è un file: ciò che manca si calcola subito, anche se ci vuole un momento. */
  esatto?: boolean;
  /** Chiamata quando qualcosa non è ancora pronto e il disegno andrà rifatto. */
  attende?: (() => void) | undefined;
  /** Mentre si trascina un cursore: foto regolate a risoluzione ridotta, così l'anteprima segue il dito. */
  bozza?: boolean;
  /** Guardando da vicino: la parte di pagina che si vede. Delle foto si prepara solo quel pezzo, alla sua misura vera. */
  finestra?: Rett | undefined;
  /** Dentro una storia: a che punto è la scena. Senza, tutto è già comparso e la camera è ferma. */
  scena?: { t: number; durata: number } | undefined;
  /** Sposta l'inquadratura della foto principale e di ciò che le sta attaccato. */
  camera?: ((g: Pennello) => void) | undefined;
}

export function creaTela(w: number, h: number): { tela: Tela; g: Pennello } {
  const tela = document.createElement('canvas');
  tela.width = Math.max(1, Math.round(w)); tela.height = Math.max(1, Math.round(h));
  const g = tela.getContext('2d');
  if (!g) throw new Error('Memoria grafica insufficiente');
  return { tela, g };
}

let misuratore: Pennello | null = null;
export function perMisurare(): Pennello {
  misuratore ??= creaTela(8, 8).g;
  return misuratore;
}

/** Memoria con tetto: tiene gli ultimi risultati costosi e dimentica i più vecchi. */
export class Memoria<T> {
  private readonly voci = new Map<string, { v: T; peso: number }>();
  private readonly tetto: number;
  private readonly libera: ((v: T) => void) | undefined;
  private somma = 0;
  constructor(tetto: number, libera?: (v: T) => void) { this.tetto = tetto; this.libera = libera; }
  prendi(chiave: string, fai: () => T, peso: (v: T) => number = () => 1): T {
    const c = this.voci.get(chiave);
    if (c) { this.voci.delete(chiave); this.voci.set(chiave, c); return c.v; }
    const v = fai(), p = peso(v);
    this.voci.set(chiave, { v, peso: p }); this.somma += p;
    for (const [k, x] of this.voci) { if (this.somma <= this.tetto || k === chiave) break; this.voci.delete(k); this.somma -= x.peso; this.libera?.(x.v); }
    return v;
  }
  ha(chiave: string): boolean { return this.voci.has(chiave); }
  svuota(): void { for (const x of this.voci.values()) this.libera?.(x.v); this.voci.clear(); this.somma = 0; }
}

export const pesoTela = (t: { width: number; height: number }): number => t.width * t.height;

/** Seme da usare in questo istante: fermo se non si anima, altrimenti cambia poche volte al secondo, come un cartone animato a mano. */
export const semeOra = (c: Contesto, seme: number, attivo: boolean, alSecondo = 5): number => ((attivo || c.vivo) && c.animato ? seme + (Math.floor(c.tempo * (attivo ? alSecondo : 6)) % 4) * 1009 : seme);
