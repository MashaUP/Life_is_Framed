// Operazioni sulla pagina: funzioni pure che restituiscono una pagina nuova. La misura dei testi arriva da fuori, così si provano senza browser.
import { comune, contiene, limita, riquadroDi } from '../nucleo/geometria.ts';
import { nuovoId } from '../nucleo/id.ts';
import type { ModelloInterazione, StileCopiato } from '../dati/tipi-dati.ts';
import type { Azione, CategoriaSoggetto, ElEtichetta, ElFoto, ElPrompt, ElSoggetto, Elemento, Id, Lingua, Pagina, Punto, Rett, StileTesto, Tema } from '../nucleo/tipi.ts';
import { giriIntorno } from '../nucleo/tratto.ts';
import { creaEtichetta, creaPrompt, frecciaTasti, puntata } from '../nucleo/valori.ts';
import { testoAzione } from './azioni.ts';
import { migliore, postiAzioni, postiDecoro, postiNome, puntaVerso, separa, type Blocco } from './disposizione.ts';

export type Misura = (e: Elemento, p: Pagina) => Rett;

export const trova = (p: Pagina, id: Id | null | undefined): Elemento | undefined => (id ? p.elementi.find((e) => e.id === id) : undefined);
export const soggetti = (p: Pagina): ElSoggetto[] => p.elementi.filter((e): e is ElSoggetto => e.tipo === 'soggetto');
export const fotoPrincipale = (p: Pagina): ElFoto | undefined => p.elementi.find((e): e is ElFoto => e.tipo === 'foto' && e.principale && !!e.risorsa) ?? p.elementi.find((e): e is ElFoto => e.tipo === 'foto' && !!e.risorsa);
export const nomeDi = (p: Pagina, s: ElSoggetto): ElEtichetta | undefined => p.elementi.find((e): e is ElEtichetta => e.tipo === 'etichetta' && e.soggetto === s.id);
export const azioniDi = (p: Pagina, s: ElSoggetto): ElPrompt | undefined => p.elementi.find((e): e is ElPrompt => e.tipo === 'prompt' && e.soggetto === s.id);

export function cambia(p: Pagina, ids: Iterable<Id>, f: (e: Elemento) => Elemento): Pagina {
  const s = new Set(ids); let mosso = false;
  const elementi = p.elementi.map((e) => { if (!s.has(e.id)) return e; const n = f(e); if (n !== e) mosso = true; return n; });
  return mosso ? { ...p, elementi } : p;
}

/** Aggiunge elementi in cima, ma sotto gli effetti a tutta pagina che stanno sopra a tutto. */
export function aggiungi(p: Pagina, nuovi: readonly Elemento[]): Pagina {
  let i = p.elementi.length;
  if (nuovi.every((n) => n.tipo !== 'overlay')) while (i > 0 && p.elementi[i - 1]!.tipo === 'overlay') i--;
  return { ...p, elementi: [...p.elementi.slice(0, i), ...nuovi, ...p.elementi.slice(i)] };
}

/** Elimina gli elementi e ciò che senza di loro non ha più senso: i soggetti di una foto, nome e azioni di un soggetto. */
export function togli(p: Pagina, ids: Iterable<Id>): Pagina {
  const via = new Set(ids);
  for (const e of p.elementi) if (e.tipo === 'soggetto' && via.has(e.foto)) via.add(e.id);
  for (const e of p.elementi) if (e.soggetto && via.has(e.soggetto) && (e.tipo === 'etichetta' || e.tipo === 'prompt')) via.add(e.id);
  if (!p.elementi.some((e) => via.has(e.id))) return p;
  return { ...p, elementi: p.elementi.filter((e) => !via.has(e.id)).map((e) => ((e.dietro && via.has(e.dietro)) || (e.soggetto && via.has(e.soggetto)) ? { ...e, dietro: e.dietro && via.has(e.dietro) ? null : e.dietro, soggetto: e.soggetto && via.has(e.soggetto) ? null : e.soggetto } : e)) };
}

/** Gli elementi che si spostano insieme a quelli dati: gruppo, e per una foto anche i nomi e le azioni dei suoi soggetti. */
export function conSeguito(p: Pagina, ids: readonly Id[]): Id[] {
  const s = new Set(ids), gruppi = new Set(p.elementi.filter((e) => s.has(e.id) && e.gruppo).map((e) => e.gruppo));
  for (const e of p.elementi) if (e.gruppo && gruppi.has(e.gruppo)) s.add(e.id);
  const foto = new Set(p.elementi.filter((e) => e.tipo === 'foto' && s.has(e.id)).map((e) => e.id)), sg = new Set(soggetti(p).filter((x) => foto.has(x.foto)).map((x) => x.id));
  if (sg.size) for (const e of p.elementi) if (((e.soggetto && sg.has(e.soggetto)) || (e.dietro && sg.has(e.dietro))) && !e.bloccato) s.add(e.id);
  return p.elementi.filter((e) => s.has(e.id)).map((e) => e.id);
}

/** Ciò che si copia insieme agli elementi dati: oltre a quello che si sposta con loro, i soggetti di una foto, il nome e le azioni di un soggetto. */
export function daCopiare(p: Pagina, ids: readonly Id[]): Elemento[] {
  const s = new Set(conSeguito(p, ids));
  for (const e of p.elementi) if (e.tipo === 'soggetto' && s.has(e.foto)) s.add(e.id);
  for (const e of p.elementi) if (e.soggetto && s.has(e.soggetto) && (e.tipo === 'etichetta' || e.tipo === 'prompt')) s.add(e.id);
  return p.elementi.filter((e) => s.has(e.id));
}

// ── Ordine ──────────────────────────────────────────────────────────────────────────────────────────────────

export type Verso = 'avanti' | 'indietro' | 'cima' | 'fondo';
export function riordina(p: Pagina, ids: readonly Id[], dove: Verso): Pagina {
  const s = new Set(ids), e = [...p.elementi];
  if (dove === 'cima') return { ...p, elementi: [...e.filter((x) => !s.has(x.id)), ...e.filter((x) => s.has(x.id))] };
  if (dove === 'fondo') return { ...p, elementi: [...e.filter((x) => s.has(x.id)), ...e.filter((x) => !s.has(x.id))] };
  const giu = dove === 'indietro', giro = [...e.keys()];
  if (!giu) giro.reverse();
  for (const i of giro) { const j = i + (giu ? -1 : 1); if (j < 0 || j >= e.length) continue; if (s.has(e[i]!.id) && !s.has(e[j]!.id)) [e[i], e[j]] = [e[j]!, e[i]!]; }
  return e.every((x, i) => x === p.elementi[i]) ? p : { ...p, elementi: e };
}
/** Sposta un livello subito sopra un altro (null = in fondo a tutto). */
export function spostaLivello(p: Pagina, id: Id, sopra: Id | null): Pagina {
  const x = trova(p, id);
  if (!x || id === sopra) return p;
  const r = p.elementi.filter((e) => e.id !== id), i = sopra ? r.findIndex((e) => e.id === sopra) + 1 : 0;
  return { ...p, elementi: [...r.slice(0, i), x, ...r.slice(i)] };
}

export function raggruppa(p: Pagina, ids: readonly Id[]): Pagina { const g = nuovoId('gruppo'); return cambia(p, ids, (e) => ({ ...e, gruppo: g })); }
export const separaGruppo = (p: Pagina, ids: readonly Id[]): Pagina => cambia(p, conSeguito(p, ids), (e) => (e.gruppo ? { ...e, gruppo: null } : e));

// ── Allineamento ────────────────────────────────────────────────────────────────────────────────────────────

export type Bordo = 'sinistra' | 'centro' | 'destra' | 'sopra' | 'mezzo' | 'sotto';
/** Con un solo elemento ci si allinea alla pagina, con più di uno tra loro. I gruppi si muovono interi. */
export function allinea(p: Pagina, ids: readonly Id[], bordo: Bordo, misura: Misura): Pagina {
  const b = blocchiDi(p, ids, misura);
  if (!b.length) return p;
  const r = b.length === 1 ? { x: 0, y: 0, w: p.w, h: p.h } : riquadroDi(b.flatMap((x) => [{ x: x.r.x, y: x.r.y }, { x: x.r.x + x.r.w, y: x.r.y + x.r.h }]));
  const m = b.length === 1 && bordo !== 'centro' && bordo !== 'mezzo' ? 48 : 0; // accanto al bordo della pagina si lascia un po' d'aria
  return muoviBlocchi(p, b, (x) => ({
    x: bordo === 'sinistra' ? r.x + m - x.x : bordo === 'centro' ? r.x + r.w / 2 - x.x - x.w / 2 : bordo === 'destra' ? r.x + r.w - m - x.x - x.w : 0,
    y: bordo === 'sopra' ? r.y + m - x.y : bordo === 'mezzo' ? r.y + r.h / 2 - x.y - x.h / 2 : bordo === 'sotto' ? r.y + r.h - m - x.y - x.h : 0,
  }));
}
/** Spazi uguali tra tre o più elementi. */
export function distribuisci(p: Pagina, ids: readonly Id[], asse: 'x' | 'y', misura: Misura): Pagina {
  const b = blocchiDi(p, ids, misura), l = asse === 'x' ? 'w' : 'h';
  if (b.length < 3) return p;
  b.sort((u, v) => u.r[asse] + u.r[l] / 2 - v.r[asse] - v.r[l] / 2);
  const da = b[0]!.r[asse], a = Math.max(...b.map((x) => x.r[asse] + x.r[l])), spazio = (a - da - b.reduce((s, x) => s + x.r[l], 0)) / (b.length - 1), dove = new Map<Rett, number>();
  let q = da;
  for (const x of b) { dove.set(x.r, q); q += x.r[l] + spazio; }
  return muoviBlocchi(p, b, (r) => ({ x: asse === 'x' ? dove.get(r)! - r.x : 0, y: asse === 'y' ? dove.get(r)! - r.y : 0 }));
}
function blocchiDi(p: Pagina, ids: readonly Id[], misura: Misura): { ids: Id[]; r: Rett }[] {
  const visti = new Map<string, Elemento[]>();
  for (const id of ids) { const e = trova(p, id); if (!e || e.tipo === 'soggetto' || e.tipo === 'overlay' || e.bloccato) continue; const k = e.gruppo ?? e.id, l = visti.get(k); if (l) l.push(e); else visti.set(k, [e]); }
  return [...visti.values()].map((l) => ({ ids: l.map((e) => e.id), r: riquadroDi(l.flatMap((e) => { const r = misura(e, p); return [{ x: r.x, y: r.y }, { x: r.x + r.w, y: r.y + r.h }]; })) }));
}
function muoviBlocchi(p: Pagina, b: readonly { ids: Id[]; r: Rett }[], di: (r: Rett) => Punto): Pagina {
  const d = new Map<Id, Punto>();
  for (const x of b) { const q = di(x.r); for (const id of x.ids) d.set(id, q); }
  return cambia(p, d.keys(), (e) => { const q = d.get(e.id)!; return muovi(e, q.x, q.y); });
}
/** Sposta un elemento. La freccia di un nome resta puntata sul soggetto, se non si chiede altrimenti. */
export function muovi(e: Elemento, dx: number, dy: number, conPunta = false): Elemento {
  if (!dx && !dy) return e;
  const n = { ...e, x: e.x + dx, y: e.y + dy };
  delete n.disposto; // da qui in poi decide la persona
  if (puntata(n) && !conPunta && (n.tipo === 'prompt' || n.frecciaVisibile)) n.punta = { x: n.punta.x - dx, y: n.punta.y - dy };
  return n;
}

// ── Interazioni ─────────────────────────────────────────────────────────────────────────────────────────────

const conGiri = (k: ElSoggetto['contorno']): boolean => k.visibile && (k.stile === 'cerchi' || k.stile === 'cerchio');
/** Il posto che un soggetto prende davvero. Con dei giri di penna intorno arriva fino a quelli: nome, freccia e azioni stanno fuori. */
export function spazioDi(p: Pagina, s: ElSoggetto, misura: Misura): Rett {
  const r = misura(s, p), k = s.contorno; if (!conGiri(k) || r.w <= 0) return r;
  const g = riquadroDi(giriIntorno(r, k.stile as 'cerchi' | 'cerchio', k.distanza, s.seme)), a = k.spessore / 2; return { x: g.x - a, y: g.y - a, w: g.w + 2 * a, h: g.h + 2 * a };
}
const nelGiro = (r: Rett) => (q: Punto): boolean => Math.hypot((q.x - r.x - r.w / 2) / (r.w / 2), (q.y - r.y - r.h / 2) / (r.h / 2)) <= 1;

/** Ciò che i nuovi elementi dovrebbero evitare di coprire, con un peso: le facce contano più dello sfondo. */
function ostacoli(p: Pagina, misura: Misura, esclusi: ReadonlySet<Id>): { r: Rett; peso: number }[] {
  return p.elementi.filter((e) => e.visibile && !esclusi.has(e.id) && e.tipo !== 'overlay' && e.tipo !== 'mirino' && !(e.tipo === 'foto' && e.principale))
    .map((e) => ({ r: e.tipo === 'soggetto' ? spazioDi(p, e, misura) : misura(e, p), peso: e.tipo === 'soggetto' ? (e.categoria === 'luogo' ? 0.2 : 1.3) : e.tipo === 'foto' ? 0.15 : 8 })).filter((o) => o.r.w > 0);
}

export interface OpzioniInterazione { tema: Tema; lingua: Lingua; misura: Misura; /** Dice se un punto della pagina è sulla sagoma. */ dentro: (q: Punto) => boolean }

/** Posto per il nome del soggetto, con la freccia che arriva alla sagoma. */
export function disponiNome(p: Pagina, s: ElSoggetto, e: ElEtichetta, o: OpzioniInterazione): ElEtichetta {
  const r = spazioDi(p, s, o.misura), q = { ...e, x: 0, y: 0, rot: 0 }, m = o.misura({ ...q, frecciaVisibile: false }, p);
  if (r.w <= 0) return { ...e, x: p.w / 2, y: p.h / 2 };
  const via = new Set([s.id, e.id]), ost = [...ostacoli(p, o.misura, via), { r: { x: r.x + r.w * 0.1, y: r.y + r.h * 0.03, w: r.w * 0.8, h: r.h * 0.6 }, peso: 1.6 }];
  const c = migliore(postiNome(r, m.w, m.h), m.w, m.h, p, ost), meta = { x: limita(c.x, r.x + r.w * 0.28, r.x + r.w * 0.72), y: r.y + r.h * (c.y < r.y ? 0.12 : c.y > r.y + r.h ? 0.88 : 0.3) }, t = puntaVerso(c, meta, conGiri(s.contorno) ? nelGiro(r) : o.dentro);
  return { ...e, x: c.x, y: c.y, rot: e.rot || (c.x > r.x + r.w / 2 ? -2 : 2), punta: { x: t.x - c.x, y: t.y - c.y }, disposto: true };
}
/** Posto per le azioni: accanto al soggetto, senza coprire altri testi. */
export function disponiAzioni(p: Pagina, s: ElSoggetto, e: ElPrompt, o: OpzioniInterazione): ElPrompt {
  const r = spazioDi(p, s, o.misura), m = o.misura({ ...e, x: 0, y: 0 }, p);
  if (r.w <= 0) return { ...e, x: p.w / 2, y: p.h * 0.7 };
  // Senza freccia i tasti possono stare anche sulla parte bassa del soggetto; con la freccia gli stanno lontani, se no non c'è niente da indicare
  const ost = [...ostacoli(p, o.misura, new Set([s.id, e.id])), { r: { x: r.x + r.w * 0.08, y: r.y, w: r.w * 0.84, h: r.h * (e.punta ? 1 : 0.5) }, peso: 1.4 }], c = migliore(postiAzioni(r, m.w, m.h, p, e.punta ? 160 : 34), m.w, m.h, p, ost);
  return indica(p, s, { ...e, x: c.x - (m.x + m.w / 2), y: c.y - (m.y + m.h / 2), disposto: true }, o); // il centro del blocco non è sempre il centro della croce
}
/** Gira la freccia dei tasti verso la cosa, da dove sono adesso. Mira un po' più in su o più in giù di loro: così fa la curva di chi la disegna a mano. */
function indica(p: Pagina, s: ElSoggetto, e: ElPrompt, o: OpzioniInterazione): ElPrompt {
  if (!puntata(e)) return e; const r = spazioDi(p, s, o.misura), b = o.misura(e, p), cosa = conGiri(s.contorno) ? nelGiro(r) : o.dentro, da = { x: b.x + b.w / 2, y: b.y + b.h / 2 }, cy = r.y + r.h / 2, a = (x: number, y: number): ElPrompt => ({ ...e, punta: { x: x - e.x, y: y - e.y } });
  // I tasti le stanno sopra: la freccia va verso il mezzo, uscendo dalla parte dove c'è posto
  if (contiene({ x: r.x, y: r.y, w: r.w, h: r.h }, da)) { const su = da.y > cy, bordo = su ? b.y : b.y + b.h; return a(limita(da.x, r.x + r.w * 0.36, r.x + r.w * 0.64), su ? Math.min(cy, bordo - 96) : Math.max(cy, bordo + 96)); }
  const fianco = da.y > r.y && da.y < r.y + r.h, t = puntaVerso(da, { x: limita(da.x, r.x + r.w * 0.28, r.x + r.w * 0.72), y: r.y + r.h * (fianco ? (da.y > cy ? 0.3 : 0.7) : da.y < cy ? 0.12 : 0.88) }, cosa); return a(t.x, t.y);
}

/** Da dove parte la freccia che indica una cosa: dal suo nome, dai tasti, da nessuna parte. */
export type DaDove = 'nome' | 'tasti' | 'nessuna';
export const frecciaDi = (p: Pagina, s: ElSoggetto): DaDove => { const n = nomeDi(p, s), a = azioniDi(p, s); return a?.visibile && puntata(a) ? 'tasti' : n?.visibile && n.frecciaVisibile ? 'nome' : 'nessuna'; };
export function conFreccia(p: Pagina, id: Id, da: DaDove, o: OpzioniInterazione): Pagina {
  const s = trova(p, id); if (s?.tipo !== 'soggetto') return p; const n = nomeDi(p, s), a = azioniDi(p, s); let q = p;
  if (n && n.frecciaVisibile !== (da === 'nome')) q = cambia(q, [n.id], () => ({ ...n, frecciaVisibile: da === 'nome' }));
  if (a && puntata(a) !== (da === 'tasti')) q = cambia(q, [a.id], () => { if (da !== 'tasti') { const { punta: _, ...senza } = a; return a.disposto ? disponiAzioni(q, s, senza, o) : senza; } const con = { ...a, freccia: a.freccia ?? frecciaTasti(o.tema), punta: { x: 0, y: 1 } }; return a.disposto ? disponiAzioni(q, s, con, o) : indica(q, s, con, o); });
  return q;
}

/** Un contorno nuovo può prendere più o meno posto: il nome e le azioni messi dall'app si spostano, quelli spostati a mano restano dove sono. */
export function conContorno(p: Pagina, id: Id, f: (k: ElSoggetto['contorno']) => ElSoggetto['contorno'], o: OpzioniInterazione): Pagina {
  const prima = trova(p, id); if (prima?.tipo !== 'soggetto') return p; const s: ElSoggetto = { ...prima, contorno: f(prima.contorno) }; let q = cambia(p, [id], () => s); if (conGiri(prima.contorno) === conGiri(s.contorno)) return q;
  const n = nomeDi(q, s), a = azioniDi(q, s); if (n?.disposto && !n.bloccato) q = cambia(q, [n.id], () => disponiNome(q, s, n, o)); if (a?.disposto && !a.bloccato) q = cambia(q, [a.id], () => disponiAzioni(q, s, a, o)); return q;
}

export interface DatiInterazione { nome?: string; descrizione?: string; categoria?: CategoriaSoggetto; stato?: string; azioni?: Azione[]; disposizione?: ElPrompt['disposizione']; lingua?: Lingua; contorno?: ElSoggetto['contorno']; glifo?: ElPrompt['glifo'] }

/** Crea o aggiorna l'interazione di un soggetto: contorno, nome e azioni restano elementi separati, tutti modificabili. */
export function componiInterazione(p: Pagina, id: Id, d: DatiInterazione, o: OpzioniInterazione): Pagina {
  const s0 = trova(p, id);
  if (s0?.tipo !== 'soggetto') return p;
  const s: ElSoggetto = { ...s0, nome: d.nome?.trim() || s0.nome, descrizione: d.descrizione ?? s0.descrizione, categoria: d.categoria ?? s0.categoria, stato: d.stato ?? s0.stato, contorno: d.contorno ?? s0.contorno };
  let q = cambia(p, [id], () => s);
  // Un modello lascia un nome e delle azioni d'esempio: il primo soggetto li adotta invece di aggiungerne altri.
  const libero = <T extends 'etichetta' | 'prompt'>(tipo: T): Extract<Elemento, { tipo: T }> | undefined => q.elementi.find((e): e is Extract<Elemento, { tipo: T }> => e.tipo === tipo && !e.soggetto && !!e.automatico);
  if (!nomeDi(q, s)) { const l = libero('etichetta'); if (l) { const n = { ...l, soggetto: id, testo: s.nome || l.testo }; delete n.automatico; q = cambia(q, [l.id], () => n); q = cambia(q, [l.id], () => disponiNome(q, s, n, o)); } }
  if (!azioniDi(q, s) && d.azioni) { const l = libero('prompt'); if (l) { const n = { ...l, soggetto: id, azioni: d.azioni.length ? d.azioni : l.azioni }; delete n.automatico; q = cambia(q, [l.id], () => n); q = cambia(q, [l.id], () => disponiAzioni(q, s, n, o)); } }
  const e0 = nomeDi(q, s), p0 = azioniDi(q, s), testo = s.nome;
  if (e0) q = cambia(q, [e0.id], () => ({ ...e0, testo, nome: testo, descrizione: s.descrizione, stato: s.stato }));
  else if (testo) { const n = creaEtichetta(o.tema, { testo, nome: testo, descrizione: s.descrizione, stato: s.stato, soggetto: id }); q = aggiungi(q, [disponiNome(q, s, n, o)]); }
  if (d.azioni) {
    if (!d.azioni.length) { if (p0) q = togli(q, [p0.id]); } else if (p0) q = cambia(q, [p0.id], () => ({ ...p0, azioni: d.azioni!, disposizione: d.disposizione ?? p0.disposizione, lingua: d.lingua ?? p0.lingua, glifo: d.glifo ?? p0.glifo })); else { const n: ElPrompt = { ...creaPrompt(o.tema, { soggetto: id, nome: `Azioni di ${testo}`, lingua: d.lingua ?? o.lingua, disposizione: d.disposizione ?? 'croce' }), azioni: d.azioni, ...(d.glifo ? { glifo: d.glifo } : {}) }; q = aggiungi(q, [disponiAzioni(q, s, n, o)]); }
  }
  return q;
}

export const inModello = (p: Pagina, s: ElSoggetto): ModelloInterazione => { const a = azioniDi(p, s); return { categoria: s.categoria, nome: s.nome, descrizione: s.descrizione, azioni: a?.azioni ?? [], disposizione: a?.disposizione ?? 'croce', lingua: a?.lingua ?? 'it', contorno: s.contorno, glifo: a?.glifo ?? { aspetto: 'pieno', colore: '#ffffff', coloreSegno: '#14161f', dimensione: 60 } }; };
export const traduci = (e: ElPrompt, lingua: Lingua): ElPrompt => ({ ...e, lingua, azioni: e.azioni.map((a) => (a.verbo ? { ...a, testo: testoAzione(a.verbo, lingua) } : a)) });
/** Le pagine di un modello o di un esempio, con le azioni nella lingua scelta. */
export const azioniIn = (pp: readonly Pagina[], l: Lingua): Pagina[] => pp.map((p) => (p.elementi.some((e) => e.tipo === 'prompt' && e.lingua !== l) ? { ...p, elementi: p.elementi.map((e) => (e.tipo === 'prompt' && e.lingua !== l ? traduci(e, l) : e)) } : p));

const TESTI: ReadonlySet<Elemento['tipo']> = new Set<Elemento['tipo']>(['etichetta', 'prompt', 'dialogo', 'scelta', 'hud', 'testo', 'nota', 'capitolo', 'glifo', 'fumetto', 'adesivo']);
/** Quanta parte dell'elemento è coperta da altri testi o da soggetti che non sono il suo. */
export function coperto(p: Pagina, e: Elemento, misura: Misura): number {
  const r = misura(e, p), a = Math.max(1, r.w * r.h), fuori = 1 - comune(r, { x: 0, y: 0, w: p.w, h: p.h }) / a;
  return fuori * 2 + p.elementi.reduce((s, x) => (x.id === e.id || !x.visibile || x.id === e.soggetto ? s : TESTI.has(x.tipo) ? s + comune(r, misura(x, p)) / a : x.tipo === 'soggetto' && x.categoria !== 'luogo' && e.tipo !== 'etichetta' ? s + (comune(r, misura(x, p)) / a) * 0.4 : s), 0);
}
/** Fa spazio: ciò che l'app ha disposto da sola si toglie di mezzo; ciò che la persona ha spostato resta dov'è. Con «daCapo» si ridispone tutto, per esempio dopo un cambio di modalità. */
export function risistema(p: Pagina, o: Omit<OpzioniInterazione, 'dentro'> & { dentroDi: (s: ElSoggetto) => (q: Punto) => boolean }, daCapo = false): Pagina {
  let q = p;
  for (let giro = 0; giro < 3; giro++) {
    const prima = q;
    for (const { id } of p.elementi) {
      const e = trova(q, id); if (!e?.visibile || e.bloccato) continue;
      if (e.disposto && e.soggetto && (e.tipo === 'etichetta' || e.tipo === 'prompt')) {
        const s = trova(q, e.soggetto), c = coperto(q, e, o.misura), rifai = daCapo && giro === 0; if (s?.tipo !== 'soggetto' || (!rifai && c < 0.04)) continue;
        const x = { ...o, dentro: o.dentroDi(s) }, n = e.tipo === 'etichetta' ? disponiNome(q, s, e, x) : disponiAzioni(q, s, e, x), r = cambia(q, [id], () => n);
        if (rifai || coperto(r, n, o.misura) < c - 0.01) q = r;
      } else if (e.automatico && (e.tipo === 'nota' || e.tipo === 'adesivo' || e.tipo === 'testo') && coperto(q, e, o.misura) > 0.03) {
        const r = o.misura(e, q), c = migliore([{ x: e.x, y: e.y }, ...postiDecoro(q)], r.w, r.h, q, ostacoli(q, o.misura, new Set([id]))); if (Math.abs(c.x - e.x) + Math.abs(c.y - e.y) > 1) q = cambia(q, [id], () => ({ ...e, x: c.x, y: c.y }));
      }
    }
    if (q === prima) break;
  }
  return q;
}

/** Quanti testi si coprono: serve a proporre il riordino solo quando è utile. */
export function sovrapposti(p: Pagina, misura: Misura): Id[] {
  const l = p.elementi.filter((e) => e.visibile && (e.tipo === 'etichetta' || e.tipo === 'prompt' || e.tipo === 'dialogo' || e.tipo === 'scelta')).map((e) => ({ id: e.id, r: misura(e, p) })), fuori = new Set<Id>();
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i]!, b = l[j]!; if (comune(a.r, b.r) > Math.min(a.r.w * a.r.h, b.r.w * b.r.h) * 0.04) { fuori.add(a.id); fuori.add(b.id); } }
  return [...fuori];
}
/** Allontana nomi, azioni e dialoghi che si coprono. Gli elementi bloccati non si muovono. */
export function riordinaTesti(p: Pagina, misura: Misura): Pagina {
  const b: Blocco[] = p.elementi.filter((e) => e.visibile && (e.tipo === 'etichetta' || e.tipo === 'prompt' || e.tipo === 'dialogo' || e.tipo === 'scelta' || e.tipo === 'hud')).map((e) => ({ id: e.id, r: misura(e, p), fisso: e.bloccato || e.tipo === 'hud' })), d = separa(b, p);
  return cambia(p, d.keys(), (e) => { const q = d.get(e.id)!; return muovi(e, q.x, q.y); });
}

// ── Copia e incolla stile ───────────────────────────────────────────────────────────────────────────────────

export type ParteStile = 'contorno' | 'testo' | 'glifo' | 'prompt' | 'etichetta' | 'freccia' | 'regolazioni' | 'cornice' | 'aspetto' | 'trasforma';
export const NOMI_PARTI: Record<ParteStile, string> = { contorno: 'Contorno', testo: 'Carattere e colore del testo', glifo: 'Aspetto dei tasti', prompt: 'Disposizione delle azioni', etichetta: 'Fondo e sottolineatura del nome', freccia: 'Freccia', regolazioni: 'Regolazioni della foto', cornice: 'Cornice della foto', aspetto: 'Altre proprietà dell’elemento', trasforma: 'Rotazione, grandezza e opacità' };

const ASPETTI: Partial<Record<Elemento['tipo'], readonly string[]>> = {
  testo: ['fondo', 'coloreFondo', 'opacitaFondo', 'allinea'], dialogo: ['aspetto', 'coloreFondo', 'opacitaFondo', 'allinea', 'virgolette', 'mostraNome', 'mostraRitratto'], scelta: ['fondo', 'coloreFondo', 'opacitaFondo', 'coloreScelta', 'disposizione', 'distanza'],
  adesivo: ['colore', 'spessore', 'riempi', 'bordo', 'ombra'], nota: ['carta', 'colore', 'nastro', 'allinea'], fumetto: ['forma', 'colore', 'bordo', 'coloreBordo'], hud: ['colore'], capitolo: ['allinea', 'decoro'],
  mirino: ['colore', 'spessore', 'griglia', 'aMano', 'mostra'], confronto: ['linea', 'segni', 'mostraEtichette'], overlay: ['intensita', 'colore', 'direzione', 'dimensione'],
};

export function copiaStile(e: Elemento): StileCopiato {
  const s: StileCopiato = { trasforma: { rot: e.rot, scala: e.scala, opacita: e.opacita } }, x = e as unknown as Record<string, unknown>;
  switch (e.tipo) {
    case 'soggetto': s.contorno = e.contorno; break;
    case 'prompt': s.testo = e.testo; s.glifo = e.glifo; s.prompt = { disposizione: e.disposizione, fondo: e.fondo, coloreFondo: e.coloreFondo, distanza: e.distanza }; break;
    case 'etichetta': s.testo = e.stile; s.testo2 = e.stileDescrizione; s.freccia = e.freccia; s.etichetta = { fondo: e.fondo, coloreFondo: e.coloreFondo, sottolinea: e.sottolinea }; break;
    case 'dialogo': s.testo = e.stile; s.testo2 = e.stileNome; break;
    case 'scelta': s.testo = e.stile; s.testo2 = e.stileDomanda; s.glifo = e.glifo; break;
    case 'capitolo': s.testo = e.stile; s.testo2 = e.stilePiccolo; break;
    case 'testo': case 'nota': case 'fumetto': case 'hud': case 'confronto': s.testo = e.stile; break;
    case 'glifo': s.glifo = e.stile; break;
    case 'freccia': s.freccia = e.stile; break;
    case 'foto': s.regolazioni = e.regolazioni; s.cornice = e.cornice; break;
    default:
  }
  const a = ASPETTI[e.tipo];
  if (a) s.aspetto = { tipo: e.tipo, valori: Object.fromEntries(a.map((k) => [k, x[k]])) };
  return s;
}

/** Le parti di uno stile che si possono applicare a un certo elemento. */
export function partiPer(e: Elemento, s: StileCopiato): ParteStile[] {
  const mio = copiaStile(e);
  return (Object.keys(NOMI_PARTI) as ParteStile[]).filter((k) => (k === 'aspetto' ? !!s.aspetto && s.aspetto.tipo === e.tipo && !!mio.aspetto : s[k] !== undefined && mio[k] !== undefined));
}

/** Incolla solo le parti scelte: tutto il resto dell'elemento non si tocca. */
export function incollaStile(e: Elemento, s: StileCopiato, parti: Iterable<ParteStile>): Elemento {
  const si = new Set(partiPer(e, s).filter((k) => new Set(parti).has(k))), t1 = si.has('testo') ? s.testo! : null, t2 = si.has('testo') ? s.testo2 ?? null : null;
  if (!si.size) return e;
  let n: Elemento = si.has('trasforma') ? { ...e, ...s.trasforma! } : { ...e };
  const vesti = (mio: StileTesto, suo: StileTesto | null): StileTesto => (suo ? { ...suo } : mio);
  switch (n.tipo) {
    case 'soggetto': if (si.has('contorno')) n.contorno = { ...s.contorno! }; break;
    case 'prompt': n.testo = vesti(n.testo, t1); if (si.has('glifo')) n.glifo = { ...s.glifo! }; if (si.has('prompt')) n = { ...n, ...s.prompt! }; break;
    case 'etichetta': n.stile = vesti(n.stile, t1); n.stileDescrizione = vesti(n.stileDescrizione, t2); if (si.has('freccia')) n.freccia = { ...s.freccia! }; if (si.has('etichetta')) n = { ...n, ...s.etichetta! }; break;
    case 'dialogo': n.stile = vesti(n.stile, t1); n.stileNome = vesti(n.stileNome, t2); break;
    case 'scelta': n.stile = vesti(n.stile, t1); n.stileDomanda = vesti(n.stileDomanda, t2); if (si.has('glifo')) n.glifo = { ...s.glifo! }; break;
    case 'capitolo': n.stile = vesti(n.stile, t1); n.stilePiccolo = vesti(n.stilePiccolo, t2); break;
    case 'testo': case 'nota': case 'fumetto': case 'hud': case 'confronto': n.stile = vesti(n.stile, t1); break;
    case 'glifo': if (si.has('glifo')) n.stile = { ...s.glifo! }; break;
    case 'freccia': if (si.has('freccia')) n.stile = { ...s.freccia! }; break;
    case 'foto': if (si.has('regolazioni')) n.regolazioni = { ...s.regolazioni!, fuocoSoggetti: [] }; if (si.has('cornice')) n.cornice = { ...s.cornice!, didascalia: n.cornice.didascalia }; break;
    default:
  }
  if (si.has('aspetto')) n = { ...n, ...s.aspetto!.valori } as Elemento;
  return n;
}

// ── Movimento ───────────────────────────────────────────────────────────────────────────────────────────────

/** Ciò che chi crea ha scelto di animare: elementi e contorni, uno per voce. Serve per far vedere subito l'effetto di quella scelta. */
export const animati = (p: Pagina): string[] => p.elementi.filter((e) => e.visibile).flatMap((e) => [...(e.anima !== 'nessuna' ? [`${e.id}:${e.anima}`] : []), ...(e.tipo === 'soggetto' && e.contorno.visibile && e.contorno.animato ? [`${e.id}:contorno`] : [])]);
const MOSSI: ReadonlySet<string> = new Set(['grana', 'luce', 'nebbia', 'scie', 'riavvolgi', 'distorsione', 'particelle', 'doppia', 'striscia', 'riflesso', 'pioggia', 'lampi', 'neve']);
/** C'è qualcosa di disegnato a mano, che animandosi si ridisegna di continuo. */
export const haMano = (p: Pagina): boolean => p.elementi.some((e) => e.visibile && ((e.tipo === 'soggetto' && e.contorno.visibile) || e.tipo === 'freccia' || e.tipo === 'prompt' || e.tipo === 'glifo' || (e.tipo === 'adesivo' && !!e.disegno) || e.tipo === 'hud' || (e.tipo === 'etichetta' && e.frecciaVisibile)));
/** C'è qualcosa che si muove, nell'anteprima e nei video? */
export const siMuove = (p: Pagina): boolean => (!p.fermi && haMano(p)) || animati(p).length > 0 || p.elementi.some((e) => e.visibile && ((e.tipo === 'overlay' && MOSSI.has(e.effetto)) || (e.tipo === 'hud' && e.componente === 'spirale') || (e.tipo === 'mirino' && e.registra) || (e.tipo === 'confronto' && !!e.scorre)));
