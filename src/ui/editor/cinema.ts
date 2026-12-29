// La storia in moto: il tempo che passa, i suoni, i bivi. La usano l'anteprima a tutto schermo e il montaggio.
import { perEditor } from '../../dati/risorse.ts';
import type { Pennello } from '../../disegno/tela.ts';
import { apriSuoni, orario, Suonatore, type Posto } from '../../esporta/audio.ts';
import { bivio, disegnaSequenza, haSalti, passaggio, programma, scenaA, seguente, type Scena } from '../../esporta/sequenza.ts';
import type { Pagina, Progetto } from '../../nucleo/tipi.ts';

export class Cinema {
  scene: Scena[] = [];
  durata = 0;
  t = 0;
  suona = false;
  /** Scena ferma davanti a una scelta, o null. */
  attesa: number | null = null;
  /** Opzione illuminata: quella sotto il dito, poi quella presa. */
  accesa = -1;
  finita = false;
  /** «Racconti tu»: alla fine di ogni scena si aspetta che lo dica chi racconta. */
  aMano = false;
  /** Ferma in fondo a una scena, in attesa di «avanti». */
  sosta = false;
  private via = false;
  muta = false;
  /** Suoni che non si aprono più. */
  mancano = 0;
  private pagine: readonly Pagina[] = [];
  private posti: Posto[] = [];
  private verso: number | null | undefined;
  private orologio = 0;
  private ctx: AudioContext | null = null;
  private volume: GainNode | null = null;
  private suonatore: Suonatore | null = null;
  private firma = '';
  private apertura = 0;
  private readonly o: { bivi: boolean; giro: boolean; anello?: boolean; fermo?: boolean; cambiato: () => void };

  constructor(p: Progetto, o: { /** Ci si ferma alle scelte che portano altrove. */ bivi: boolean; /** Alla fine si ricomincia. */ giro: boolean; /** Dall'ultima scena si passa alla prima come da una scena all'altra: per la cornice digitale. */ anello?: boolean; /** I disegni non tremano. */ fermo?: boolean; cambiato: () => void }) { this.o = o; this.aggiorna(p); }

  /** Rilegge il progetto dopo una modifica, restando dov'era. */
  aggiorna(p: Progetto): void {
    const { scene, durata } = programma(p.pagine); this.pagine = p.pagine; this.scene = scene; this.durata = durata; this.t = Math.min(this.t, Math.max(0, durata - 0.001)); this.posti = orario(p.audio ?? [], scene, durata);
    const f = JSON.stringify(this.posti.map((x) => [x.traccia, x.da, x.a])); if (f === this.firma) return; this.firma = f; if (this.suona) void this.prepara();
  }
  get haSuoni(): boolean { return this.posti.length > 0; }
  get siDivide(): boolean { return this.o.bivi && haSalti(this.pagine); }
  get indice(): number { return scenaA(this.scene, this.t); }

  private async prepara(): Promise<void> {
    if (!this.posti.length) { this.suonatore?.ferma(); this.suonatore = null; return; }
    const f = this.firma, n = this.apertura, { suoni, mancano } = await apriSuoni(this.posti); if (n !== this.apertura || f !== this.firma) return;
    this.mancano = mancano.length; this.ctx ??= new AudioContext(); if (!this.volume) { this.volume = this.ctx.createGain(); this.volume.gain.value = this.muta ? 0 : 1; this.volume.connect(this.ctx.destination); }
    this.suonatore?.ferma(); this.suonatore = new Suonatore(this.ctx, this.volume, this.posti, suoni); void this.ctx.resume().catch(() => {}); if (this.suona && this.attesa === null) this.suonatore.parti(this.t); this.o.cambiato();
  }
  parti(): void { if (this.suona) return; if (this.finita || this.t >= this.durata - 0.02) { this.t = 0; this.finita = false; this.verso = undefined; this.accesa = -1; } this.suona = true; if (this.suonatore) { void this.ctx?.resume().catch(() => {}); if (this.attesa === null) this.suonatore.parti(this.t); } else void this.prepara(); this.o.cambiato(); }
  ferma(): void { if (!this.suona) return; this.suona = false; this.suonatore?.ferma(); this.o.cambiato(); }
  silenzia(v: boolean): void { this.muta = v; if (this.volume && this.ctx) this.volume.gain.setTargetAtTime(v ? 0 : 1, this.ctx.currentTime, 0.03); this.o.cambiato(); }
  /** «Avanti» mentre si racconta: la scena finisce con il suo passaggio, e comincia quella dopo. Dice se c'era qualcosa da far partire. */
  avanti(): boolean { if (!this.aMano || !this.sosta) return false; this.sosta = false; this.via = true; if (this.suona) this.suonatore?.parti(this.t); this.o.cambiato(); return true; }
  racconta(si: boolean): void { if (this.aMano === si) return; this.aMano = si; if (!si && this.sosta) { this.sosta = false; if (this.suona) this.suonatore?.parti(this.t); } this.o.cambiato(); }
  vai(t: number): void { this.sosta = false; this.via = false; this.t = Math.max(0, Math.min(this.durata - 0.001, t)); this.verso = undefined; this.attesa = null; this.accesa = -1; this.finita = false; if (this.suona) this.suonatore?.parti(this.t); this.o.cambiato(); }
  /** Lascia andare l'uscita audio. Se si riparte, se ne apre un'altra. */
  chiudi(): void { this.apertura++; this.suona = false; this.suonatore?.ferma(); this.suonatore = null; this.volume = null; const c = this.ctx; this.ctx = null; if (c) setTimeout(() => void c.close().catch(() => {}), 120); }
  /** Accende un'opzione della scelta. Dice se è cambiato qualcosa. */
  accendi(k: number): boolean { if (this.accesa === k) return false; this.accesa = k; return true; }

  /** La risposta alla scelta: si va dove porta, con il passaggio della scena. */
  scegli(k: number): void { if (this.attesa === null) return; this.verso = seguente(this.pagine, this.attesa, k); this.accesa = k; this.attesa = null; if (this.suona) this.suonatore?.parti(this.t); this.o.cambiato(); }
  private dopo(i: number): number | null { return this.verso !== undefined ? this.verso : this.o.bivi ? seguente(this.pagine, i) : i + 1 < this.scene.length ? i + 1 : this.o.anello && this.scene.length > 1 ? 0 : null; }

  passo(dt: number): void {
    if (!this.suona) return; this.orologio += dt; if (this.attesa !== null || this.finita) return;
    const i = this.indice, s = this.scene[i]!, fine = s.inizio + s.durata, j = this.dopo(i), n = this.t + dt;
    if (this.o.bivi && this.verso === undefined && bivio(s.pagina)) { const q = Math.max(s.inizio, fine - (j === null ? 0 : passaggio(s, this.scene[j])) - 0.02); if (n >= q) { this.t = q; this.attesa = i; this.accesa = -1; this.suonatore?.ferma(); this.o.cambiato(); return; } }
    if (this.aMano && !this.via && this.verso === undefined) { const q = Math.max(s.inizio, fine - (j === null ? 0 : passaggio(s, this.scene[j])) - 0.02); if (n >= q) { this.t = q; if (!this.sosta) { this.sosta = true; this.suonatore?.ferma(); this.o.cambiato(); } return; } }
    if (n < fine) { this.t = n; return; }
    this.via = false;
    this.verso = undefined; this.accesa = -1;
    if (j !== null) { const d = this.scene[j]!; this.t = d.inizio + Math.min(n - fine, d.durata * 0.5); if (j !== i + 1) this.suonatore?.parti(this.t); this.o.cambiato(); return; }
    if (this.o.giro && this.scene.length > 1 && !this.siDivide) { this.t = 0; this.suonatore?.parti(0); return; }
    // Una scena sola resta sullo schermo con i suoi disegni che si muovono; una storia si ferma sull'ultima immagine
    this.t = fine - 0.001; this.finita = true; if (this.scene.length > 1) { this.suona = false; this.suonatore?.ferma(); } this.o.cambiato();
  }
  disegna(g: Pennello, w: number, h: number): void { const i = this.indice, j = this.dopo(i); disegnaSequenza(g, w, h, this.scene, this.t, perEditor, { animato: !this.o.fermo, finale: true, dopo: j === null ? null : this.scene[j], orologio: this.orologio, ...(this.accesa >= 0 ? { accesa: this.accesa } : {}) }); }
}
