// «Registra i passi»: si lavora come sempre, e da com'era e com'è la scena si ricava che cosa è cambiato, detto con gli strumenti dell'assistente.
// Funziona per differenza: ciò che si è provato e poi tolto non compare, e conta il risultato. Quello che nessuno strumento sa rifare si elenca a parte, da fare a mano.
import { conPreset, presetDi } from '../modelli/preset.ts';
import type { ElDialogo, ElFoto, ElSoggetto, Elemento, Id, Pagina, Progetto, Regolazioni, TipoElemento } from '../nucleo/tipi.ts';
import type { Passo } from './capisci.ts';
import { COSE } from './cose.ts';
import { controlla, REGOLE } from './strumenti.ts';
import { semplice } from './testo.ts';

export interface Registrata { passi: Passo[]; /** I nomi dei passi che nessuno strumento sa rifare. */ aMano: string[] }
export interface Fatta { nome: string; stato: { progetto: Progetto; indice: number } }

const passo = (strumento: string, valori: Record<string, unknown> = {}): Passo => ({ strumento, valori: Object.fromEntries(Object.entries(valori).filter(([, v]) => v !== null && v !== undefined && v !== false && v !== '')) });
const uguali = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const principale = (p: Pagina): ElFoto | undefined => { const l = p.elementi.filter((e): e is ElFoto => e.tipo === 'foto'); return l.find((e) => e.principale) ?? l[0]; };
const RETINATI: ReadonlySet<string> = new Set(['nessuna', 'polaroid', 'cartolina', 'strappata', 'nastro', 'sottile', 'angoli', 'pellicola', 'fumetto', 'pennello', 'bordo-mano']);
/** Il nome dato a un soggetto, se è una cosa che l'app conosce: «Gatto» → gatto. Un nome proprio non serve su un'altra foto. */
function cosaDa(nome: string): string | null { const n = semplice(nome); for (const [k, c] of COSE) if (Object.values(c.nomi).some((x) => semplice(x) === n)) return k; return null; }
const TOGLIE: Partial<Record<TipoElemento, string>> = { etichetta: 'nomi', prompt: 'azioni', glifo: 'azioni', dialogo: 'dialoghi', fumetto: 'dialoghi', scelta: 'scelte', adesivo: 'adesivi', disegno: 'adesivi', hud: 'interfaccia', mirino: 'interfaccia', overlay: 'effetti', testo: 'testi', capitolo: 'testi', nota: 'testi' };
const COME_DIALOGO: ReadonlySet<string> = new Set(['sottotitolo', 'riquadro', 'cinema', 'messaggi']);
const altezza = (p: Pagina, e: Elemento): 'alto' | 'basso' | 'centro' => { const y = e.y / p.h; return y < 0.36 ? 'alto' : y > 0.64 ? 'basso' : 'centro'; };

/** Luce e colore: prima l'atmosfera pronta, se è una di quelle, poi ciò che si è spostato a mano. */
function regolazioni(a: Regolazioni, b: Regolazioni): Passo[] {
  if (uguali(a, b)) return []; const spoglia = (r: Regolazioni): boolean => uguali(conPreset(r, {}), r); if (spoglia(b) && !spoglia(a)) return [passo('togli', { che: ['colore'] })];
  const l: Passo[] = [], at = presetDi(b); let da = a; const prima = presetDi(a); if (at && (prima?.id !== at.id || prima.forza !== at.forza)) { l.push(passo('atmosfera', { quale: at.id, forza: at.forza < 100 ? at.forza : null })); da = at.valori(a); }
  const v = Object.fromEntries(REGOLE.flatMap((k) => { const d = Math.round(b[k] - da[k]); return d ? [[k, Math.max(-60, Math.min(60, d))]] : []; })); if (Object.keys(v).length) l.push(passo('regola', v)); return l;
}
function contorno(a: ElSoggetto['contorno'] | null, b: ElSoggetto['contorno']): Passo | null {
  if (!b.visibile || (a && uguali(a, b))) return null; const stili = ['pulito', 'schizzo', 'doppio', 'gesso', 'tratteggio', 'alone', 'cerchi', 'cerchio', 'pelo'], sp = b.spessore <= 4.5 ? 'sottile' : b.spessore >= 9 ? 'spesso' : null;
  return passo('contorno', { colore: !a || a.colore !== b.colore ? b.colore : null, stile: (!a || a.stile !== b.stile) && stili.includes(b.stile) ? b.stile : null, spessore: !a || a.spessore !== b.spessore ? sp : null, dentro: b.tratti && !uguali(a?.tratti, b.tratti) && ['linee', 'zigzag', 'gesso'].includes(b.tratti.tipo) ? b.tratti.tipo : null, dettagli: !!b.interne && !a?.interne });
}

/** Che cosa è cambiato tra due momenti della stessa pagina, detto con gli strumenti. «ricette» dice quali suoni sono dell'app. */
export function differenze(prima: { progetto: Progetto; pagina: Pagina }, dopo: { progetto: Progetto; pagina: Pagina }, ricette: ReadonlyMap<Id, string> = new Map()): Passo[] {
  const a = prima.pagina, b = dopo.pagina, l: Passo[] = [], c0 = new Map(a.elementi.map((e) => [e.id, e])), c1 = new Map(b.elementi.map((e) => [e.id, e])), nuovi = b.elementi.filter((e) => !c0.has(e.id)), via = a.elementi.filter((e) => !c1.has(e.id));
  if (Math.abs(a.w / a.h - b.w / b.h) > 0.01) l.push(passo('formato', { rapporto: Math.round((b.w / b.h) * 1000) / 1000 }));
  if (prima.progetto.tema !== dopo.progetto.tema) l.push(passo('tema', { tema: dopo.progetto.tema }));
  if (a.modo !== b.modo) l.push(passo('modo', { modo: b.modo }));
  const tolti = [...new Set(via.flatMap((e) => TOGLIE[e.tipo] ?? []))]; if (tolti.length) l.push(passo('togli', { che: tolti }));
  // Soggetti nuovi: uno si cerca per quello che è, tanti con la scena automatica
  const sogg = nuovi.filter((e): e is ElSoggetto => e.tipo === 'soggetto' && !!e.maschera), nome = (s: ElSoggetto): boolean => b.elementi.some((e) => e.tipo === 'etichetta' && e.soggetto === s.id), azioni = (s: ElSoggetto): number => Math.max(0, ...b.elementi.flatMap((e) => (e.tipo === 'prompt' && e.soggetto === s.id ? [e.azioni.length] : [])));
  if (sogg.length === 1) { const s = sogg[0]!; l.push(passo('soggetto', { cosa: cosaDa(s.nome), nome: nome(s), azioni: Math.min(4, azioni(s)) || null })); } else if (sogg.length > 1) l.push(passo('scena', { quanti: Math.min(6, sogg.length), nomi: sogg.some(nome), azioni: Math.min(4, Math.max(...sogg.map(azioni))) }));
  const suoi = b.elementi.filter((e): e is ElSoggetto => e.tipo === 'soggetto' && !!e.maschera), cambiati = suoi.flatMap((s) => { const p = c0.get(s.id), x = contorno(p?.tipo === 'soggetto' ? p.contorno : null, s.contorno); return x ? [x] : []; }), k = cambiati.at(-1); if (k && Object.keys(k.valori).length) l.push(k);
  const f0 = principale(a), f1 = principale(b);
  if (f0 && f1) {
    l.push(...regolazioni(f0.regolazioni, f1.regolazioni)); if (f0.cornice.tipo !== f1.cornice.tipo && RETINATI.has(f1.cornice.tipo)) l.push(passo('cornice', { tipo: f1.cornice.tipo, consumata: (f1.cornice.usura ?? 0) > 0, pila: (f1.cornice.pila ?? 0) > 0 }));
    if (f1.cambio && !uguali(f0.cambio, f1.cambio)) { const v = presetDi(f1.cambio.verso); if (v) l.push(passo('luce', { verso: v.id })); }
  }
  // Pezzi aggiunti
  if (nuovi.some((e) => e.tipo === 'foto' && !e.principale && e.risorsa === f1?.risorsa)) l.push(passo('istantanea'));
  for (const e of nuovi) if (e.tipo === 'capitolo') l.push(passo('titolo', { testo: e.titolo, aspetto: ['minimo', 'cinema', 'luogo', 'diario'].includes(e.variante) ? e.variante : null, dove: altezza(b, e) })); else if (e.tipo === 'testo') l.push(passo('testo', { testo: e.testo, colore: e.stile.colore, dove: altezza(b, e), mano: Math.abs(e.rot) > 0.5 })); else if (e.tipo === 'scelta') l.push(passo('scelta', { domanda: e.domanda, opzioni: e.opzioni.map((o) => o.testo).filter(Boolean).slice(0, 4) }));
  for (const d of nuovi.filter((e): e is ElDialogo => e.tipo === 'dialogo')) l.push(passo('dialogo', { battute: d.battute.map((x) => ({ chi: x.chi, testo: x.testo })).slice(0, 8), aspetto: COME_DIALOGO.has(d.aspetto) ? d.aspetto : null })); const nuvole = nuovi.flatMap((e) => (e.tipo === 'fumetto' ? [{ chi: '', testo: e.testo }] : [])); if (nuvole.length) l.push(passo('dialogo', { battute: nuvole.slice(0, 8), aspetto: 'fumetto' }));
  if (nuovi.some((e) => e.tipo === 'mirino')) l.push(passo('mirino'));
  const eff = [...new Set(nuovi.flatMap((e) => (e.tipo === 'overlay' ? [e.effetto] : [])))], hud = [...new Set(nuovi.flatMap((e) => (e.tipo === 'hud' ? [e.componente] : [])))], ades = [...new Set(nuovi.flatMap((e) => (e.tipo === 'adesivo' && e.disegno ? [e.disegno] : [])))];
  for (let i = 0; i < eff.length; i += 4) l.push(passo('effetto', { quali: eff.slice(i, i + 4) })); if (hud.length) l.push(passo('interfaccia', { pezzi: hud.slice(0, 6) })); if (ades.length) l.push(passo('adesivi', { quali: ades.slice(0, 6) }));
  // La storia
  if (!uguali(a.camera, b.camera)) l.push(passo('camera', { come: b.camera?.come ?? 'ferma', quanto: b.camera && b.camera.come !== 'ferma' ? Math.max(3, Math.min(50, Math.round(b.camera.quanto))) : null }));
  if (b.elementi.filter((e) => e.entrata && !c0.get(e.id)?.entrata).length > 1) l.push(passo('comparse'));
  const tutte = dopo.progetto.pagine, stesse = (che: 'transizione' | 'durata'): boolean => tutte.length > 1 && tutte.every((p) => p[che] === b[che]) && tutte.some((p) => prima.progetto.pagine.find((q) => q.id === p.id)?.[che] !== p[che]);
  if (a.transizione !== b.transizione || stesse('transizione')) l.push(passo('passaggi', { tipo: b.transizione, qui: !stesse('transizione') })); if (a.durata !== b.durata || stesse('durata')) l.push(passo('durata', { secondi: Math.max(0.5, Math.min(30, Math.round(b.durata * 100) / 100)), qui: !stesse('durata') }));
  const suoni0 = new Set((prima.progetto.audio ?? []).map((x) => x.id)); for (const x of (dopo.progetto.audio ?? []).filter((y) => !suoni0.has(y.id))) { const q = ricette.get(x.risorsa)?.split('/')[0]; if (q) l.push(passo('suono', { quale: q, volume: Math.max(5, Math.min(100, Math.round(x.volume * 100))) })); }
  return controlla(l);
}

/** I nomi dei passi che da soli non si traducono in niente: spostare, ritagliare, disegnare a mano. */
export function registra(da: Fatta['stato'], passi: readonly Fatta[], ricette: ReadonlyMap<Id, string> = new Map()): Registrata {
  const pag = (s: Fatta['stato'], id: Id): Pagina | undefined => s.progetto.pagine.find((p) => p.id === id), ultima = passi.at(-1)?.stato ?? da, id = ultima.progetto.pagine[ultima.indice]?.id ?? '', inizio = pag(da, id) ?? { ...ultima.progetto.pagine[ultima.indice]!, elementi: [] }, fine = pag(ultima, id); if (!fine) return { passi: [], aMano: [] };
  const aMano: string[] = []; let prima = da;
  for (const p of passi) {
    const a = pag(prima, id), b = pag(p.stato, id), suoni = !uguali(prima.progetto.audio, p.stato.progetto.audio); if (a && b && (a !== b || suoni || prima.progetto.tema !== p.stato.progetto.tema) && !differenze({ progetto: prima.progetto, pagina: a }, { progetto: p.stato.progetto, pagina: b }, ricette).length) aMano.push(p.nome); prima = p.stato;
  }
  return { passi: differenze({ progetto: da.progetto, pagina: inizio }, { progetto: ultima.progetto, pagina: fine }, ricette).slice(0, 14), aMano: [...new Set(aMano)] };
}
