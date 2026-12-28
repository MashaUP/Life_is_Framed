// Le mosse dell'assistente sulla scena: ognuna prende una pagina e ne restituisce una nuova, usando le stesse funzioni dei comandi a mano.
// Niente qui tocca il progetto vero: chi chiama mostra il risultato e lo applica solo se piace.
import { pixelFoto, prendiMaschera } from '../dati/risorse.ts';
import { insieme, sullaPagina, sullaSagoma } from '../disegno/misure.ts';
import { componi } from '../disegno/testo.ts';
import type { Pixel } from '../maschere/guidata.ts';
import type { Maschera } from '../maschere/maschera.ts';
import { disegno } from '../modelli/disegni.ts';
import { migliore, postiDecoro } from '../modelli/disposizione.ts';
import { cambiaTipo, conCornice, istantaneaAccanto } from '../modelli/cornici.ts';
import { applicaTema, cambiaModo } from '../modelli/modi.ts';
import { aggiungi, cambia, muovi, riordinaTesti, risistema, soggetti, togli as togliEl, traduci } from '../modelli/operazioni.ts';
import { cambiaFormato, modificaRitaglio } from '../modelli/pagine.ts';
import { conPreset, PRESET } from '../modelli/preset.ts';
import { temaBase } from '../modelli/temi.ts';
import { comune, limita } from '../nucleo/geometria.ts';
import { nuovoId } from '../nucleo/id.ts';
import { data as inData, t } from '../nucleo/lingue.ts';
import type { ElAdesivo, ElCapitolo, ElDialogo, ElFoto, ElHud, ElOverlay, ElSoggetto, Elemento, Glifo, Id, Lingua, Pagina, Regolazioni, Rett, StileContorno, Tema, Tratti } from '../nucleo/tipi.ts';
import { trattiBase } from '../nucleo/tratti.ts';
import { corniceBase, creaAdesivo, creaCapitolo, creaDialogo, creaFumetto, creaHud, creaMirino, creaOverlay, creaScelta, creaTesto, dataMacchina, regolazioniBase, stileDiario, stileGioco } from '../nucleo/valori.ts';
import { COSE } from './cose.ts';
import type { DOVE, REGOLE, RITOCCABILI, TOGLI } from './strumenti.ts';

export interface Mano { tema: Tema; lingua: Lingua; /** Data di scatto della foto, se c'è: «2026-10-07T18:42» o simile. */ scatto: string; titolo: string; luogo: string }

const principale = (p: Pagina): ElFoto | undefined => { const f = p.elementi.filter((e): e is ElFoto => e.tipo === 'foto' && !!e.risorsa); return f.find((e) => e.principale) ?? f[0]; };
const lar = (w: number, max: number): number => Math.min(max, w * 0.88);

/** Le maschere dei soggetti, già pronte: servono per non coprire le sagome. */
async function sagome(p: Pagina): Promise<Map<Id, Maschera | null>> { const m = new Map<Id, Maschera | null>(); for (const s of soggetti(p)) m.set(s.id, s.maschera ? await prendiMaschera(s.maschera).catch(() => null) : null); return m; }
/** Rimette a posto ciò che l'app ha disposto da sola. */
export async function sistema(p: Pagina, m: Mano, daCapo = false): Promise<Pagina> { const sg = await sagome(p); return risistema(p, { tema: m.tema, lingua: m.lingua, misura: sullaPagina, dentroDi: (s) => sullaSagoma(p, s, sg.get(s.id) ?? null) }, daCapo); }

/** Il posto più libero per un pezzo nuovo tra quelli proposti: senza coprire testi e, se si può, neppure i soggetti. */
function posa(p: Pagina, e: Elemento, posti: readonly { x: number; y: number }[], pesoSoggetti = 1.4): Elemento {
  const r = sullaPagina({ ...e, x: 0, y: 0 }, p), ost = p.elementi.filter((x) => x.visibile && x.tipo !== 'overlay' && x.tipo !== 'mirino' && x.tipo !== 'confronto' && !(x.tipo === 'foto' && x.principale)).map((x) => ({ r: sullaPagina(x, p), peso: x.tipo === 'soggetto' ? (x.categoria === 'luogo' ? 0.1 : pesoSoggetti) : x.tipo === 'foto' ? 0.4 : 3 })), c = migliore(posti, r.w, r.h, p, ost, 34);
  return { ...e, x: c.x - (r.x + r.w / 2), y: c.y - (r.y + r.h / 2) };
}
const fasce = (p: Pagina, dove: unknown, h: number): { x: number; y: number }[] => { const su = { x: p.w / 2, y: h / 2 + 70 }, giu = { x: p.w / 2, y: p.h - h / 2 - 80 }, mezzo = { x: p.w / 2, y: p.h / 2 }; return dove === 'alto' ? [su] : dove === 'basso' ? [giu] : dove === 'centro' ? [mezzo] : [giu, su, { x: p.w / 2, y: p.h * 0.7 }, { x: p.w / 2, y: p.h * 0.3 }]; };

export const formato = (p: Pagina, rapporto: number): Pagina => cambiaFormato(p, rapporto, 'riempi');
export const modo = (p: Pagina, x: 'gioco' | 'diario' | 'ibrido', m: Mano): Promise<Pagina> => sistema(cambiaModo(p, x, m.tema, { didascalia: m.luogo || m.titolo }), m, true);
export const tema = (p: Pagina, x: Tema): Pagina => applicaTema(p, x);

export function atmosfera(p: Pagina, quale: string, forza = 100): Pagina { const v = PRESET.find((x) => x.id === quale)?.valori; return v ? cambia(p, p.elementi.filter((e) => e.tipo === 'foto' && e.risorsa).map((e) => e.id), (e) => (e.tipo === 'foto' ? { ...e, regolazioni: conPreset(e.regolazioni, v, forza) } : e)) : p; }
const DA_ZERO: ReadonlySet<string> = new Set(['dipinto', 'matita', 'sfocatura', 'bloom', 'morbido', 'vignetta', 'grana']);
export function regola(p: Pagina, v: Partial<Record<(typeof REGOLE)[number], number>>): Pagina {
  return cambia(p, p.elementi.filter((e) => e.tipo === 'foto' && e.risorsa).map((e) => e.id), (e) => { if (e.tipo !== 'foto') return e; const r: Regolazioni = { ...e.regolazioni }; for (const [k, d] of Object.entries(v) as [(typeof REGOLE)[number], number][]) r[k] = limita(r[k] + d, DA_ZERO.has(k) ? 0 : -100, 100); if (v.sfocatura && soggetti(p).some((s) => s.foto === e.id && s.maschera)) r.sfocaturaModo = 'soggetti'; else if (v.sfocatura && e.regolazioni.sfocatura === 0) r.sfocaturaModo = 'radiale'; return { ...e, regolazioni: r }; });
}

export function contorno(p: Pagina, ids: readonly Id[], v: { colore?: string; stile?: StileContorno; spessore?: 'sottile' | 'spesso'; dentro?: Tratti['tipo']; dettagli?: boolean }, m: Mano): Pagina {
  return cambia(p, ids, (e) => { if (e.tipo !== 'soggetto') return e; const c: ElSoggetto['contorno'] = { ...m.tema.contorno, ...e.contorno, visibile: true, ...(v.colore ? { colore: v.colore, coloreBagliore: v.colore } : {}), ...(v.stile ? { stile: v.stile, ...(v.stile === 'alone' ? { bagliore: Math.max(70, e.contorno.bagliore) } : v.stile === 'gesso' || v.stile === 'schizzo' ? { tremolio: Math.max(34, e.contorno.tremolio) } : {}) } : {}) }; if (v.spessore) c.spessore = v.spessore === 'sottile' ? 3.5 : 11; if (v.dentro) c.tratti = trattiBase({ tipo: v.dentro, spessore: v.dentro === 'gesso' ? Math.max(9, c.spessore) : Math.max(3, c.spessore * 0.85) }); if (v.dettagli) c.interne = Math.max(45, c.interne ?? 0); return { ...e, contorno: c }; });
}

/** Lo stesso che premere una cornice nel cassetto Foto. */
export async function cornice(p: Pagina, tipo: ElFoto['cornice']['tipo'], m: Mano, x: { consumata?: boolean; pila?: boolean } = {}): Promise<Pagina> { const f = principale(p); return f ? sistema(conCornice(p, f.id, { ...cambiaTipo(f.cornice, tipo), usura: x.consumata ? 72 : 0, pila: x.pila ? 3 : 0 }), m) : p; }
/** Lo stesso che premere «Istantanea accanto». */
export async function istantanea(p: Pagina, id: Id | null, m: Mano): Promise<Pagina> { const sg = await sagome(p), f = principale(p), s = soggetti(p).filter((x) => x.foto === f?.id && x.riquadro), di = s.find((x) => x.id === id) ?? s.sort((a, b) => b.riquadro!.w * b.riquadro!.h - a.riquadro!.w * a.riquadro!.h)[0] ?? null; return f ? aggiungi(p, [istantaneaAccanto(p, f, { soggetto: di, scritta: m.scatto ? inData(giornoOra(m.scatto), { day: 'numeric', month: 'long', year: 'numeric' }) : '', stile: stileDiario(m.tema, 40, { colore: '#2b3353' }), dentroDi: (x) => { const k = sg.get(x.id); return k ? sullaSagoma(p, x, k) : null; } })]) : p; }
/** La luce della foto passa da un'atmosfera all'altra mentre la scena va avanti. */
export function luce(p: Pagina, verso: string, da: string | null): Pagina { const v = PRESET.find((x) => x.id === verso)?.valori, f = principale(p); if (!v || !f) return p; const q = da ? atmosfera(p, da) : p; return cambia(q, [f.id], (e) => (e.tipo === 'foto' ? { ...e, cambio: { verso: conPreset(e.regolazioni, v), dopo: Math.round(p.durata * 2.5) / 10, durata: Math.max(0.5, Math.round(p.durata * 4.5) / 10) } } : e)); }

export function titolo(p: Pagina, testo: string, aspetto: ElCapitolo['variante'], dove: unknown, m: Mano): Pagina {
  const gia = p.elementi.find((e): e is ElCapitolo => e.tipo === 'capitolo'); if (gia) return cambia(p, [gia.id], (e) => ({ ...e, titolo: testo, nome: testo }) as Elemento);
  const v = p.modo === 'diario' ? 'diario' : aspetto, e = creaCapitolo(m.tema, v, { nome: testo, titolo: testo, numero: '', sottotitolo: v === 'luogo' ? m.luogo : '', dettaglio: '', w: lar(p.w, v === 'cinema' ? 1100 : 900) });
  const piccolo = v === 'minimo' ? { ...e, stile: { ...e.stile, corpo: Math.min(e.stile.corpo, 76) } } : e, r = sullaPagina({ ...piccolo, x: 0, y: 0 }, p); return aggiungi(p, [posa(p, piccolo, v === 'luogo' ? [{ x: r.w / 2 + 80, y: p.h - r.h / 2 - 90 }] : fasce(p, dove ?? (v === 'cinema' ? 'centro' : null), r.h))]);
}
export function testo(p: Pagina, v: { testo: string; colore?: string; dove?: string; mano?: boolean }, m: Mano): Pagina {
  const diario = p.modo === 'diario', stile = diario ? stileDiario(m.tema, 56) : v.mano ? { ...stileGioco(m.tema, 60), font: m.tema.fontDiario } : stileGioco(m.tema, 50), e = creaTesto(m.tema, { nome: v.testo.slice(0, 40), testo: v.testo, w: v.testo.length > 26 ? lar(p.w, 900) : 0, stile: { ...stile, ...(v.colore ? { colore: v.colore } : {}) }, ...(v.mano || diario ? { rot: -2 } : {}) });
  return aggiungi(p, [posa(p, e, fasce(p, v.dove, sullaPagina({ ...e, x: 0, y: 0 }, p).h))]);
}
/** Lascia il posto a un dialogo solo: se c'è già, le battute nuove si aggiungono in coda. Chi è tra i personaggi porta il suo colore e il suo ritratto. */
export function dialogo(p: Pagina, battute: readonly { chi: string; testo: string; colore?: string; ritratto?: Id | null }[], aspetto: ElDialogo['aspetto'] | undefined, m: Mano): Pagina {
  const chi = [...new Set(battute.map((b) => b.chi).filter(Boolean))], b = battute.map((x) => ({ id: nuovoId(), chi: x.chi, testo: x.testo, colore: x.colore || (chi.length > 1 ? (chi.indexOf(x.chi) % 2 ? '#ffb98a' : '#c3c6ff') : ''), ritratto: x.ritratto ?? null, lato: chi.indexOf(x.chi) % 2 ? 'destra' as const : 'sinistra' as const })), gia = p.elementi.find((e): e is ElDialogo => e.tipo === 'dialogo' && !e.automatico);
  if (gia) return cambia(p, [gia.id], (e) => (e.tipo === 'dialogo' ? { ...e, battute: [...e.battute, ...b], ...(aspetto ? { aspetto } : {}) } : e));
  const e = creaDialogo(m.tema, { battute: b, w: lar(p.w, 980), mostraNome: chi.length > 0, ...(b.some((x) => x.ritratto) && aspetto !== 'sottotitolo' ? { mostraRitratto: true } : {}), ...(aspetto ? { aspetto, opacitaFondo: aspetto === 'sottotitolo' ? 0 : 0.72 } : {}) }); return aggiungi(p, [posa(p, e, [{ x: p.w / 2, y: p.h - sullaPagina({ ...e, x: 0, y: 0 }, p).h / 2 - 70 }], 0.3)]);
}
export function scelta(p: Pagina, domanda: string, opzioni: readonly string[], m: Mano): Pagina {
  const tasti = ['X', 'B', 'Y', 'A'], l = (valore: string): Glifo => ({ genere: 'lettera', valore }), e = creaScelta(m.tema, { domanda, w: lar(p.w, 980), scelta: -1, disposizione: opzioni.length > 2 || p.h > p.w ? 'lista' : 'affiancate', opzioni: opzioni.map((x, i) => ({ id: nuovoId(), testo: x, nota: '', glifo: l(tasti[i % 4]!), icona: null })) });
  return aggiungi(p, [posa(p, e, [{ x: p.w / 2, y: p.h - sullaPagina({ ...e, x: 0, y: 0 }, p).h / 2 - 70 }], 0.3)]);
}

const giornoOra = (s: string): Date => { const m = /^(\d{4})-(\d\d)-(\d\d)(?:[T ](\d\d):(\d\d))?/.exec(s); return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] ?? 12), Number(m[5] ?? 0)) : new Date(); };
const conOra = (s: string): boolean => /[T ]\d\d:\d\d/.test(s);
export function mirino(p: Pagina, m: Mano): Pagina {
  if (p.elementi.some((e) => e.tipo === 'mirino')) return p; const d = giornoOra(m.scatto), due = (n: number): string => String(n).padStart(2, '0');
  return aggiungi(p, [{ ...creaMirino(p.w, p.h, { data: `${due(d.getDate())}.${due(d.getMonth() + 1)}${conOra(m.scatto) || !m.scatto ? `  ${due(d.getHours())}:${due(d.getMinutes())}` : ''}` }), x: p.w / 2, y: p.h / 2 }]);
}
export function interfaccia(p: Pagina, pezzi: readonly ElHud['componente'][], m: Mano): Pagina {
  let q = p; const d = giornoOra(m.scatto);
  for (const k of pezzi) {
    if (q.elementi.some((e) => e.tipo === 'hud' && e.componente === k)) continue; // uno per tipo basta
    const e = creaHud(m.tema, k, k === 'obiettivo' ? { testo: t('Guardati intorno') } : k === 'datario' ? { testo: dataMacchina(d) } : k === 'orario' ? { testo: `${inData(d, { weekday: 'long' }).replace(/^./, (c) => c.toLocaleUpperCase())}${conOra(m.scatto) || !m.scatto ? `, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : ''}`, dettaglio: inData(d, { day: 'numeric', month: 'long' }) } : {}), r = sullaPagina({ ...e, x: 0, y: 0 }, q), sx = r.w / 2 + 56, dx = q.w - r.w / 2 - 50, su = r.h / 2 + 48, giu = q.h - r.h / 2 - 44;
    const casa = { obiettivo: { x: sx, y: su }, avviso: { x: sx, y: su }, spirale: { x: dx, y: su }, orario: { x: dx, y: su }, salvataggio: { x: dx, y: giu }, messaggio: { x: dx, y: giu }, inventario: { x: sx, y: giu }, indicatore: { x: q.w / 2, y: q.h * 0.3 }, datario: { x: dx, y: giu } }[k];
    q = aggiungi(q, [posa(q, e, [casa, { x: sx, y: su }, { x: dx, y: su }, { x: sx, y: giu }, { x: dx, y: giu }], 0.8)]);
  }
  return q;
}
/** Effetti che partono già con la forza giusta. */
const NUOVI: ReadonlySet<string> = new Set(['striscia', 'bordo', 'riflesso', 'pioggia', 'lampi', 'neve']);
export function effetto(p: Pagina, quali: readonly ElOverlay['effetto'][]): Pagina {
  let q = p;
  for (const k of quali) { const gia = q.elementi.find((e): e is ElOverlay => e.tipo === 'overlay' && e.effetto === k); q = gia ? cambia(q, [gia.id], (e) => (e.tipo === 'overlay' ? { ...e, visibile: true, intensita: Math.min(100, e.intensita + 15) } : e)) : aggiungi(q, [creaOverlay(k, { x: q.w / 2, y: q.h / 2, ...(NUOVI.has(k) ? {} : { intensita: { bande: 30, luce: 46, polvere: 38, graffi: 30, nebbia: 40, particelle: 48, riavvolgi: 34 }[k as string] ?? 45 }) })]); }
  return q;
}

/** Le frecce disegnate verso destra: girate di mezzo giro indicano ciò che hanno a sinistra. */
const PER_DRITTO: ReadonlySet<string> = new Set(['freccia', 'freccia-curva', 'freccia-tratteggiata', 'freccia-ricciolo', 'freccia-scatto']);
const IN_TESTA: ReadonlySet<string> = new Set(['corona', 'cappello']);
/** I posti intorno a qualcosa, dal preferito: sopra, ai lati, sotto. */
const intorno = (r: Rett, w: number, h: number, aria = 18): { x: number; y: number }[] => { const cx = r.x + r.w / 2, cy = r.y + r.h / 2, su = r.y - h / 2 - aria, sx = r.x - w / 2 - aria, dx = r.x + r.w + w / 2 + aria; return [{ x: cx, y: su }, { x: dx, y: r.y + h / 2 }, { x: sx, y: r.y + h / 2 }, { x: dx, y: cy }, { x: sx, y: cy }, { x: cx, y: r.y + r.h + h / 2 + aria }, { x: r.x + r.w, y: su }, { x: r.x, y: su }]; };
/** Un fumetto per battuta, grande quanto serve, con la coda verso chi parla. */
export function fumetti(p: Pagina, battute: readonly { testo: string }[], verso: Rett | null): Pagina {
  let q = p;
  for (const b of battute) {
    const e0 = creaFumetto({ nome: b.testo.slice(0, 40), testo: b.testo }), una = componi(b.testo, e0.stile).w, w = limita(una / 0.84 + 34, 210, Math.min(470, p.w * 0.8)), h = componi(b.testo, e0.stile, w * 0.84).h + 74, posti = verso ? intorno(verso, w, h, 46) : [{ x: p.w * 0.3, y: h / 2 + 90 }, { x: p.w * 0.7, y: h / 2 + 90 }, { x: p.w / 2, y: p.h * 0.4 }], e = posa(q, { ...e0, w, h }, posti, 0.9);
    // La coda si ferma poco dentro il riquadro di chi parla, sul lato più vicino
    const meta = verso ? { x: limita(e.x, verso.x + verso.w * 0.3, verso.x + verso.w * 0.7), y: limita(e.y, verso.y + verso.h * 0.16, verso.y + verso.h * 0.7) } : { x: e.x + (e.x < p.w / 2 ? 60 : -60), y: e.y + h * 0.95 };
    q = aggiungi(q, [{ ...e, coda: { x: meta.x - e.x, y: meta.y - e.y } } as Elemento]);
  }
  return q;
}

/** Qualche disegno lungo i bordi, dove non copre niente. Con «verso» stanno accanto a quella cosa: un cerchio la circonda, una freccia la indica. */
export function adesivi(p: Pagina, quali: readonly string[], m: Mano, verso: Rett | null = null): Pagina {
  let q = p; const posti = postiDecoro(p), lato = Math.min(p.w, p.h) * 0.14, inchiostro = p.modo === 'diario' ? m.tema.inchiostro : m.tema.colore, presi: Rett[] = [];
  for (const [i, k] of quali.entries()) {
    const d = disegno(k); if (!d) continue; const r = d.rapporto ?? 1, e: ElAdesivo = creaAdesivo(m.tema, { nome: d.nome, disegno: k, w: r >= 1 ? lato * Math.min(1.8, r) : lato * r, h: r >= 1 ? (lato * Math.min(1.8, r)) / r : lato, colore: inchiostro, spessore: 4.5, rot: [-8, 6, -4, 9, -6, 3][i % 6]! });
    if (verso) {
      const c = { x: verso.x + verso.w / 2, y: verso.y + verso.h / 2 }, spazioSx = verso.x > p.w - verso.x - verso.w;
      q = aggiungi(q, [k.startsWith('cerchi') ? { ...e, ...c, w: Math.max(lato, verso.w * 1.3), h: Math.max(lato, verso.h * 1.3), rot: -3, spessore: 6 } : PER_DRITTO.has(k) ? { ...e, x: limita(spazioSx ? verso.x - e.w / 2 - 12 : verso.x + verso.w + e.w / 2 + 12, e.w / 2 + 16, p.w - e.w / 2 - 16), y: limita(c.y, e.h, p.h - e.h), rot: spazioSx ? 0 : 180, spessore: 6 } : IN_TESTA.has(k) ? { ...e, x: c.x, y: Math.max(e.h / 2 + 16, verso.y - e.h * 0.2) } : posa(q, e, intorno(verso, e.w, e.h), 1.6)]); continue;
    }
    const giro = [...posti.slice(i % posti.length), ...posti.slice(0, i % posti.length)].filter((c) => !presi.some((x) => comune(x, { x: c.x - lato / 2, y: c.y - lato / 2, w: lato, h: lato }) > 0)), n = posa(q, e, giro.length ? giro : posti, 2.2); presi.push(sullaPagina(n, q)); q = aggiungi(q, [n]);
  }
  return q;
}

/** Il soggetto su un terzo della foto: si taglia poco, mai più di un quarto per lato, e non si taglia mai lui. */
export function inquadra(p: Pagina, s: Rett): Pagina {
  const f = principale(p); if (!f) return p; const r = f.ritaglio, cx = s.x + s.w / 2, cy = s.y + s.h / 2; let meglio: Rett | null = null, voto = -1;
  const giudica = (q: Rett): number => { const x = (cx - q.x) / q.w, y = (cy - q.y) / q.h, d = Math.min(...[1 / 3, 1 / 2, 2 / 3].flatMap((a) => [1 / 3, 1 / 2, 2 / 3].map((b) => Math.hypot(x - a, y - b) + (a === 0.5 && b === 0.5 ? 0.06 : 0)))); return 1 - d * 2.2 - (1 - q.w / r.w) * 0.55; };
  const prima = giudica(r);
  for (const k of [0.94, 0.88, 0.82, 0.76]) for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) { const w = r.w * k, h = r.h * k, q = { x: r.x + ((r.w - w) * i) / 8, y: r.y + ((r.h - h) * j) / 8, w, h }, aria = 0.02; if (s.x < q.x + aria || s.y < q.y + aria || s.x + s.w > q.x + w - aria || s.y + s.h > q.y + h - aria) continue; const v = giudica(q); if (v > voto) { voto = v; meglio = q; } }
  return meglio && voto > prima + 0.03 ? modificaRitaglio(p, f, { ritaglio: meglio }) : p;
}

const DI: Record<keyof typeof TOGLI, (e: Elemento) => boolean> = {
  contorni: () => false, nomi: (e) => e.tipo === 'etichetta', azioni: (e) => e.tipo === 'prompt' || e.tipo === 'glifo', dialoghi: (e) => e.tipo === 'dialogo' || e.tipo === 'fumetto', scelte: (e) => e.tipo === 'scelta', adesivi: (e) => e.tipo === 'adesivo' || e.tipo === 'disegno', interfaccia: (e) => e.tipo === 'hud' || e.tipo === 'mirino',
  cornice: () => false, effetti: (e) => e.tipo === 'overlay', colore: () => false, testi: (e) => e.tipo === 'testo' || e.tipo === 'capitolo' || e.tipo === 'nota', tutto: (e) => e.tipo !== 'foto' && e.tipo !== 'confronto',
};
/** «solo» restringe: a ciò che riguarda i soggetti con questi nomi, a questi disegni, a questi effetti. */
export function pulisci(p: Pagina, che: readonly (keyof typeof TOGLI)[], solo: { nomi?: readonly string[] | null; disegni?: readonly string[] | undefined; effetti?: readonly string[] | undefined } = {}): Pagina {
  const miei = solo.nomi ? soggetti(p).filter((s) => solo.nomi!.includes(s.nome.toLowerCase())).map((s) => s.id) : null, vale = (e: Elemento): boolean => (e.tipo === 'overlay' ? !miei && (!solo.effetti?.length || solo.effetti.includes(e.effetto)) : (!miei || (!!e.soggetto && miei.includes(e.soggetto))) && (!solo.disegni?.length || (e.tipo === 'adesivo' && solo.disegni.includes(e.disegno ?? ''))));
  let q = togliEl(p, p.elementi.filter((e) => !e.bloccato && che.some((k) => DI[k](e)) && vale(e)).map((e) => e.id));
  if (che.includes('contorni')) q = cambia(q, miei ?? soggetti(q).map((e) => e.id), (e) => (e.tipo === 'soggetto' && e.contorno.visibile ? { ...e, contorno: { ...e.contorno, visibile: false } } : e));
  const foto = q.elementi.filter((e) => e.tipo === 'foto').map((e) => e.id);
  if (che.includes('cornice')) q = foto.reduce((r, id) => conCornice(r, id, corniceBase('nessuna')), q);
  // Grana e vignettatura sono anche due regolazioni della foto: chi le nomina non vuole più vederle, da qualunque parte vengano
  const anche = (['grana', 'vignetta'] as const).filter((k) => !miei && che.includes('effetti') && solo.effetti?.includes(k)); if (anche.length) q = cambia(q, foto, (e) => (e.tipo === 'foto' && anche.some((k) => e.regolazioni[k]) ? { ...e, regolazioni: { ...e.regolazioni, ...Object.fromEntries(anche.map((k) => [k, 0])) } } : e));
  if (che.includes('colore') || che.includes('tutto')) q = cambia(q, foto, (e) => (e.tipo === 'foto' ? { ...e, regolazioni: regolazioniBase() } : e));
  return q;
}
// ── Ritoccare ciò che c'è ──

export type Ritoccabile = keyof typeof RITOCCABILI;
const QUALI: Record<Ritoccabile, (e: Elemento) => boolean> = { titolo: (e) => e.tipo === 'capitolo', testo: (e) => e.tipo === 'testo' || e.tipo === 'nota', dialogo: (e) => e.tipo === 'dialogo' || e.tipo === 'fumetto', nome: (e) => e.tipo === 'etichetta', azioni: (e) => e.tipo === 'prompt', scelta: (e) => e.tipo === 'scelta', adesivi: (e) => e.tipo === 'adesivo', interfaccia: (e) => e.tipo === 'hud', scelto: () => false };
/** Che cosa c'è nella scena che si possa ritoccare. */
export const presenti = (p: Pagina): Ritoccabile[] => (Object.keys(QUALI) as Ritoccabile[]).filter((k) => p.elementi.some((e) => e.visibile && QUALI[k](e)));
export function daRitoccare(p: Pagina, che: Ritoccabile, scelti: readonly Id[], nomi: readonly string[] | null): Elemento[] {
  if (che === 'scelto') return p.elementi.filter((e) => scelti.includes(e.id) && !e.bloccato && e.tipo !== 'soggetto' && e.tipo !== 'overlay' && !(e.tipo === 'foto' && e.principale));
  const l = p.elementi.filter((e) => e.visibile && !e.bloccato && QUALI[che](e)), suoi = nomi ? soggetti(p).filter((s) => nomi.includes(s.nome.toLowerCase())).map((s) => s.id) : null;
  // Senza un titolo vero, il titolo è la scritta più grande
  if (!l.length && che === 'titolo') return p.elementi.filter((e) => e.tipo === 'testo' && e.visibile && !e.bloccato).sort((a, b) => (b.tipo === 'testo' ? b.stile.corpo * b.scala : 0) - (a.tipo === 'testo' ? a.stile.corpo * a.scala : 0)).slice(0, 1);
  return suoi ? l.filter((e) => e.soggetto && suoi.includes(e.soggetto)) : l;
}
const conColore = (e: Elemento, c: string): Elemento => {
  const st = <T extends { colore: string }>(x: T): T => ({ ...x, colore: c });
  switch (e.tipo) { case 'capitolo': return { ...e, stile: st(e.stile), stilePiccolo: st(e.stilePiccolo) }; case 'testo': case 'nota': case 'fumetto': case 'dialogo': case 'etichetta': return { ...e, stile: st(e.stile) }; case 'prompt': return { ...e, testo: st(e.testo) }; case 'scelta': return { ...e, stile: st(e.stile), stileDomanda: st(e.stileDomanda) }; case 'hud': return { ...e, colore: c, stile: st(e.stile) }; case 'adesivo': case 'mirino': return { ...e, colore: c }; case 'freccia': return { ...e, stile: st(e.stile) }; case 'disegno': return { ...e, tratti: e.tratti.map((x) => ({ ...x, colore: c })) }; default: return e; }
};
const conTesto = (e: Elemento, x: string): Elemento => { switch (e.tipo) { case 'capitolo': return { ...e, titolo: x, nome: x }; case 'testo': case 'nota': case 'fumetto': case 'etichetta': case 'hud': return { ...e, testo: x }; case 'dialogo': return { ...e, battute: e.battute.map((b, i) => (i === (e.attiva < 0 ? 0 : e.attiva) ? { ...b, testo: x } : b)) }; case 'scelta': return { ...e, domanda: x }; default: return e; } };
/** Sposta, ingrandisce, colora o riscrive. Ciò che si sposta va insieme, e non esce mai dalla pagina. */
export function ritocca(p: Pagina, ids: readonly Id[], v: { dove?: keyof typeof DOVE; misura?: number; colore?: string; testo?: string }): Pagina {
  let q = p; if (v.colore) q = cambia(q, ids, (e) => conColore(e, v.colore!)); if (v.testo) q = cambia(q, ids.slice(0, 1), (e) => conTesto(e, v.testo!));
  const parti = (): Elemento[] => q.elementi.filter((e) => ids.includes(e.id)), sposta = (dx: number, dy: number): void => { q = cambia(q, ids, (e) => muovi(e, dx, dy)); };
  if (v.misura) { const k = 1 + v.misura / 100; q = cambia(q, ids, (e) => { const r = sullaPagina(e, q), max = Math.min((p.w * 0.96) / r.w, (p.h * 0.96) / r.h), scala = limita(e.scala * (k > 1 ? Math.max(1, Math.min(k, max)) : k), 0.2, 6); return { ...e, scala }; }); }
  if (v.dove) { const r = insieme(parti(), q), aria = Math.min(56, p.w * 0.04); sposta(v.dove === 'sinistra' ? aria - r.x : v.dove === 'destra' ? p.w - aria - r.w - r.x : v.dove === 'centro' ? p.w / 2 - r.x - r.w / 2 : 0, v.dove === 'alto' ? aria - r.y : v.dove === 'basso' ? p.h - aria - r.h - r.y : v.dove === 'centro' ? p.h / 2 - r.y - r.h / 2 : 0); }
  if (v.misura || v.dove) { const r = insieme(parti(), q), dentro = (da: number, l: number, tot: number): number => (l >= tot ? tot / 2 - l / 2 - da : da < 0 ? -da : da + l > tot ? tot - da - l : 0), dx = dentro(r.x, r.w, p.w), dy = dentro(r.y, r.h, p.h); if (dx || dy) sposta(dx, dy); }
  return q;
}

/** I tasti e i nomi delle cose riconosciute in un'altra lingua. Ciò che ha scritto la persona resta com'è. */
export function inLingua(p: Pagina, l: Lingua): Pagina {
  const nomi = new Map<string, string>(); for (const c of COSE.values()) for (const n of Object.values(c.nomi)) if (!nomi.has(n.toLowerCase())) nomi.set(n.toLowerCase(), c.nomi[l]);
  const altro = (s: string): string => nomi.get(s.trim().toLowerCase()) ?? s;
  return cambia(p, p.elementi.map((e) => e.id), (e) => (e.tipo === 'prompt' && e.lingua !== l ? traduci(e, l) : e.tipo === 'soggetto' && altro(e.nome) !== e.nome ? { ...e, nome: altro(e.nome) } : e.tipo === 'etichetta' && altro(e.testo) !== e.testo ? { ...e, testo: altro(e.testo), nome: altro(e.nome) } : e));
}

export async function disponi(p: Pagina, m: Mano): Promise<Pagina> { return riordinaTesti(await sistema(p, m, true), sullaPagina); }

/** Aspetti molto diversi della stessa scena. Si parte sempre dalla pagina com'è, e niente di ciò che c'è scritto si perde. */
const RICETTE: readonly { nome: string; fai: (p: Pagina, m: Mano) => Pagina | Promise<Pagina> }[] = [
  { nome: 'Avventura', fai: async (p, m) => interfaccia(atmosfera(await modo(p, 'gioco', m), 'autunno'), ['obiettivo'], m) },
  { nome: 'Pagina di diario', fai: async (p, m) => atmosfera(await modo(p, 'diario', m), 'vintage', 70) },
  { nome: 'Cinema', fai: async (p, m) => effetto(regola(atmosfera(await modo(p, 'gioco', m), 'dorata'), { grana: 14 }), ['bande']) },
  { nome: 'Notte blu', fai: async (p, m) => effetto(atmosfera(tema(await modo(p, 'gioco', m), temaBase('notte')), 'notte', 80), ['particelle']) },
  { nome: 'Bianco e nero', fai: async (p, m) => atmosfera(await modo(p, 'gioco', m), 'grigio') },
  { nome: 'Dipinto', fai: async (p, m) => atmosfera(await modo(p, 'ibrido', m), 'dipinto') },
];
export async function varianti(p: Pagina, quante: number, m: Mano): Promise<{ nome: string; pagina: Pagina }[]> { const l: { nome: string; pagina: Pagina }[] = []; for (const r of RICETTE.slice(0, quante)) l.push({ nome: t(r.nome), pagina: await r.fai(p, m) }); return l; }

/** I colori che contano nella foto: pochi, diversi tra loro, dal più presente. */
export function colori(px: Pixel, quanti = 5): string[] {
  const m = new Map<number, [number, number, number, number]>(), passo = Math.max(1, Math.floor(Math.sqrt((px.w * px.h) / 20000)));
  for (let y = 0; y < px.h; y += passo) for (let x = 0; x < px.w; x += passo) { const i = (y * px.w + x) * 4, r = px.dati[i]!, g = px.dati[i + 1]!, b = px.dati[i + 2]!, k = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4), v = m.get(k); if (v) { v[0] += r; v[1] += g; v[2] += b; v[3]++; } else m.set(k, [r, g, b, 1]); }
  const c = [...m.values()].map(([r, g, b, n]) => { const q = [r / n, g / n, b / n] as const, max = Math.max(...q), min = Math.min(...q); return { q, voto: Math.sqrt(n) * (0.35 + (max - min) / 255 + (max > 225 && max - min < 22 ? -0.1 : 0)) }; }).sort((a, b) => b.voto - a.voto), scelti: (readonly [number, number, number])[] = [];
  for (const soglia of [70, 48, 30]) for (const { q } of c) { if (scelti.length >= quanti) break; if (scelti.every((s) => Math.hypot(s[0] - q[0], s[1] - q[1], s[2] - q[2]) > soglia)) scelti.push(q); }
  return scelti.map((q) => `#${q.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`);
}
export const pixelDi = (f: ElFoto): Promise<Pixel> => pixelFoto(f.risorsa!, f.origine.w, f.origine.h);
export { principale };
