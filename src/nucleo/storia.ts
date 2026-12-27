// Annulla e ripeti. Ogni passo è uno stato immutabile che condivide con il precedente tutto ciò che non è cambiato:
// cento passi pesano poco più di uno, e le foto non vengono mai copiate (le maschere sono versioni compresse nell'archivio).

export interface Passo<S> { stato: S; nome: string; quando: number; gruppo: string | null }

export class Storia<S> {
  private readonly passi: Passo<S>[];
  private indice = 0;
  private readonly massimo: number;
  constructor(iniziale: S, massimo = 150) { this.passi = [{ stato: iniziale, nome: 'Apertura', quando: Date.now(), gruppo: null }]; this.massimo = massimo; }

  get stato(): S { return this.passi[this.indice]!.stato; }
  get posizione(): number { return this.indice; }
  get elenco(): readonly Passo<S>[] { return this.passi; }
  get puoAnnullare(): boolean { return this.indice > 0; }
  get puoRipetere(): boolean { return this.indice < this.passi.length - 1; }
  /** Nome dell'azione che «Annulla» farebbe sparire. */
  get prossimoAnnulla(): string { return this.indice > 0 ? this.passi[this.indice]!.nome : ''; }
  get prossimoRipeti(): string { return this.passi[this.indice + 1]?.nome ?? ''; }

  /** Aggiunge un passo. Modifiche ravvicinate con lo stesso gruppo (un cursore trascinato) diventano una sola; un gruppo che inizia con «!» (un gesto) resta unito anche dopo una pausa. */
  aggiungi(stato: S, nome: string, gruppo: string | null = null, ora = Date.now()): void {
    if (stato === this.stato) return;
    const u = this.passi[this.indice]!;
    if (gruppo && u.gruppo === gruppo && this.indice > 0 && this.indice === this.passi.length - 1 && (gruppo.startsWith('!') || ora - u.quando < 900)) { this.passi[this.indice] = { stato, nome, quando: ora, gruppo }; return; }
    this.passi.length = this.indice + 1;
    this.passi.push({ stato, nome, quando: ora, gruppo });
    if (this.passi.length > this.massimo) this.passi.shift();
    this.indice = this.passi.length - 1;
  }

  /** Riprende da passi conservati: lo stato in cui ci si trova resta quello appena letto. */
  riprendi(passi: readonly Passo<S>[], indice: number): void { const s = this.stato; this.passi.splice(0, this.passi.length, ...passi.slice(-this.massimo)); this.indice = Math.max(0, Math.min(this.passi.length - 1, indice)); this.sostituisci(() => s); }

  /** Cambia lo stato corrente senza creare un passo (salvataggi, miniature). */
  sostituisci(f: (s: S) => S): void { const p = this.passi[this.indice]!; this.passi[this.indice] = { ...p, stato: f(p.stato) }; }

  annulla(): S { if (this.indice > 0) this.indice--; return this.stato; }
  ripeti(): S { if (this.indice < this.passi.length - 1) this.indice++; return this.stato; }
  vai(i: number): S { this.indice = Math.max(0, Math.min(this.passi.length - 1, i)); return this.stato; }
}
