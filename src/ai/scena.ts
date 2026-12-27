// Dalla foto alla scena, da soli: riconosce le cose, le ritaglia e compone contorni, nomi e azioni.
// Restituisce una pagina nuova e l'elenco di ciò che ha trovato: chi chiama decide se tenerla, e «Annulla» la toglie in un colpo.
import { pixelFoto, prendiMaschera, registraMaschera } from '../dati/risorse.ts';
import { sullaPagina, sullaSagoma } from '../disegno/misure.ts';
import * as lavoro from '../maschere/lavoro.ts';
import { riquadroMaschera, type Maschera } from '../maschere/maschera.ts';
import { glifiPer, testoAzione } from '../modelli/azioni.ts';
import { azioniDi, cambia, componiInterazione, coperto, disponiAzioni, nomeDi, risistema, soggetti, trova, type OpzioniInterazione } from '../modelli/operazioni.ts';
import { nuovoId } from '../nucleo/id.ts';
import { t } from '../nucleo/lingue.ts';
import type { Azione, ElFoto, ElPrompt, ElSoggetto, Id, Lingua, Pagina, Rett, Tema } from '../nucleo/tipi.ts';
import { creaSoggetto } from '../nucleo/valori.ts';
import { COSE, QUALUNQUE, type Cosa } from './cose.ts';
import { caricaNomi, nomiPronti, ritrova } from './impara.ts';
import type { FornitoreAi } from './fornitori.ts';
import { scegli, uguali, type Trovato } from './guarda.ts';
import type { Risultato } from './tipi.ts';

export interface OpzioniScena { /** Quanti soggetti al massimo. */ quanti: number; nomi: boolean; /** Quante azioni per soggetto: 0–4. */ azioni: number }
export const SCENA_PRONTA: OpzioniScena = { quanti: 3, nomi: true, azioni: 2 };
export interface Creato { id: Id; nome: string; chiave: string | null; punti: number; riquadro: Rett }
export interface Scena { pagina: Pagina; creati: Creato[]; /** Le cose riconosciute e lasciate fuori: si possono aggiungere dopo. */ altri: Trovato[]; analisi: Risultato }

/** Un ritaglio serve solo se riempie il riquadro in modo sensato: né una briciola né tutto. */
function buona(m: Maschera, r: Rett): boolean {
  const x0 = Math.floor(r.x * m.w), y0 = Math.floor(r.y * m.h), x1 = Math.min(m.w, Math.ceil((r.x + r.w) * m.w)), y1 = Math.min(m.h, Math.ceil((r.y + r.h) * m.h));
  let n = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (m.dati[y * m.w + x]! > 127) n++;
  const q = n / Math.max(1, (x1 - x0) * (y1 - y0));
  return q > 0.12 && q < 0.985;
}
/** Senza un ritaglio credibile resta un ovale morbido intorno alla cosa: meglio di un contorno sbagliato, e si corregge con gli strumenti. */
function ovale(w: number, h: number, r: Rett): Maschera {
  const d = new Uint8Array(w * h), cx = (r.x + r.w / 2) * w, cy = (r.y + r.h / 2) * h, a = Math.max(2, (r.w * w) / 2), b = Math.max(2, (r.h * h) / 2);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = ((x + 0.5 - cx) / a) ** 2 + ((y + 0.5 - cy) / b) ** 2; d[y * w + x] = q <= 1 ? 255 : 0; }
  return { w, h, dati: d };
}

const azioniPer = (c: Cosa | null, quante: number, lingua: Lingua): Azione[] => { const k = (c?.azioni ?? ['guarda', 'esamina']).slice(0, quante), g = glifiPer(k.length, true); return k.map((v, i) => ({ id: nuovoId(), glifo: g[i]!, testo: testoAzione(v, lingua), verbo: v, icona: null })); };

/** Con più soggetti le azioni larghe finiscono lontano dal loro: se succede si prova in colonna, poi con un'azione in meno, e si tiene la disposizione più vicina. */
function avvicina(q: Pagina, s: ElSoggetto, o: OpzioniInterazione): Pagina {
  const a = azioniDi(q, s), r = sullaPagina(s, q); if (!a?.disposto) return q;
  const costo = (e: ElPrompt): number => { const m = sullaPagina(e, q), dx = Math.max(0, r.x - m.x - m.w, m.x - r.x - r.w), dy = Math.max(0, r.y - m.y - m.h, m.y - r.y - r.h); return Math.hypot(dx, dy) / q.w + coperto(q, e, sullaPagina) * 0.5 + (a.azioni.length - e.azioni.length) * 0.05; };
  let meglio = a, c = costo(a); if (c < 0.06) return q;
  for (const n of [a.azioni.length, a.azioni.length - 1]) for (const disposizione of ['lista', 'croce'] as const) {
    if (n < 1) continue;
    const g = glifiPer(n, disposizione === 'croce'), e = disponiAzioni(q, s, { ...a, disposizione, azioni: a.azioni.slice(0, n).map((x, i) => ({ ...x, glifo: g[i]! })) }, o), k = costo(e); if (k < c - 0.015) { c = k; meglio = e; }
  }
  return meglio === a ? q : cambia(q, [a.id], () => meglio);
}

export async function analizza(f: ElFoto, chi: FornitoreAi, avanti?: (s: string) => void, segnale?: AbortSignal): Promise<Risultato> {
  if (!chi.riconosci) throw new Error(t('Questo motore ritaglia i soggetti ma non li riconosce.'));
  if (!f.risorsa) throw new Error(t('In questo riquadro non c’è ancora una foto.'));
  return chi.riconosci(await pixelFoto(f.risorsa, f.origine.w, f.origine.h), avanti, segnale);
}
/** Ciò che si è già riconosciuto: finché l'app è aperta non si rifà il lavoro sulla stessa foto. */
const gia = new Map<Id, Risultato>();
export const vista = (f: Id | null | undefined): Risultato | undefined => (f ? gia.get(f) : undefined);
export async function guarda(f: ElFoto, chi: FornitoreAi, avanti?: (s: string) => void, segnale?: AbortSignal): Promise<Risultato> { await caricaNomi(); const v = vista(f.risorsa); if (v) return v; const a = await analizza(f, chi, avanti, segnale); gia.set(f.risorsa!, a); if (gia.size > 60) gia.delete(gia.keys().next().value!); return a; }
/** Ciò che si è visto, con i nomi comuni o con quelli che la persona ha dato in altre foto. */
export function conCose(a: Risultato): Trovato[] {
  const noti = nomiPronti(), l = a.trovati.flatMap((v): Trovato[] => { const cosa = COSE.get(v.chiave), suo = cosa && v.firma && noti.length ? ritrova(v.firma, cosa.categoria, noti) : null; return cosa ? [{ cosa, punti: v.punti, riquadro: v.riquadro, ...(suo ? { suo: suo.nome } : {}) }] : []; }), p = a.principale;
  // Una cosa che i modelli non conoscono può avere lo stesso un nome, se la persona gliel'ha dato
  if (p?.firma && noti.length && !l.some((x) => uguali(x.riquadro, p.riquadro) > 0.5)) { const suo = ritrova(p.firma, null, noti); if (suo) l.push({ cosa: COSE.get(suo.chiave) ?? QUALUNQUE, punti: suo.quanto, riquadro: p.riquadro, suo: suo.nome }); } return l;
}
/** Il nome da mostrare per una cosa vista. */
export const nomeVisto = (x: Pick<Trovato, 'cosa' | 'suo'>, l: Lingua): string => x.suo ?? x.cosa.nomi[l];

/** Compone la scena. «solo» = usa proprio queste cose invece di sceglierle. */
export async function componiScena(p: Pagina, f: ElFoto, tema: Tema, lingua: Lingua, o: OpzioniScena, chi: FornitoreAi, avanti?: (s: string) => void, segnale?: AbortSignal, prima?: Risultato, solo?: readonly Trovato[]): Promise<Scena> {
  const analisi = prima ?? await analizza(f, chi, avanti, segnale), tutti = conCose(analisi), px = await pixelFoto(f.risorsa!, f.origine.w, f.origine.h);
  let scelti: { cosa: Cosa | null; punti: number; riquadro: Rett; suo?: string }[] = solo ? [...solo] : scegli(tutti, o.quanti);
  if (!scelti.length && analisi.principale) scelti = [{ cosa: null, punti: 0, riquadro: analisi.principale.riquadro }];
  if (!scelti.length) throw new Error(t('In questa foto non riconosco niente. Indica tu il soggetto con un riquadro: contorno, nome e azioni li metto io.'));
  const opz = (q: Pagina, s: ElSoggetto, m: Maschera): OpzioniInterazione => ({ tema, lingua, misura: sullaPagina, dentro: sullaSagoma(q, s, m) }), maschere = new Map<Id, Maschera>(), creati: Creato[] = [];
  let q = p;
  for (const [i, v] of scelti.entries()) {
    const nome = v.suo ?? v.cosa?.nomi[lingua] ?? t('Qualcosa'), azioni = azioniPer(v.cosa, o.azioni, lingua), categoria = v.cosa?.categoria ?? 'oggetto';
    // Un soggetto già selezionato a mano non si rifà: si completano nome e azioni mancanti
    const mio = soggetti(q).find((s) => s.foto === f.id && s.riquadro && uguali(s.riquadro, v.riquadro) > 0.5);
    if (mio?.maschera) {
      const m = await prendiMaschera(mio.maschera); if (!m) continue; maschere.set(mio.id, m);
      const mancaNome = !nomeDi(q, mio), d = { categoria, ...(mancaNome && o.nomi ? { nome } : {}), ...(!azioniDi(q, mio) && azioni.length ? { azioni } : {}) };
      if (mancaNome || d.azioni) { q = componiInterazione(q, mio.id, d, opz(q, mio, m)); creati.push({ id: mio.id, nome: d.nome ?? mio.nome, chiave: v.cosa?.chiave ?? null, punti: v.punti, riquadro: v.riquadro }); }
      continue;
    }
    avanti?.(t('Ritaglio «{1}»: {2} di {3}', nome, i + 1, scelti.length));
    const uguale = analisi.principale && uguali(analisi.principale.riquadro, v.riquadro) > 0.72 ? analisi.principale.maschera : null;
    let m = uguale ?? await chi.trova(px, v.riquadro, undefined, segnale).catch((e: unknown) => { if (segnale?.aborted || String(e).includes('scaric')) throw e; return null; });
    if (!m || !buona(m, v.riquadro)) m = await lavoro.guidato(px, { riquadro: v.riquadro }).catch(() => null);
    if (!m || !buona(m, v.riquadro)) m = ovale(px.w, px.h, v.riquadro);
    const r = riquadroMaschera(m); if (!r) continue;
    const s = creaSoggetto(tema, f.id, { nome, maschera: registraMaschera(m), riquadro: r.riquadro, categoria }); maschere.set(s.id, m);
    const dopo = q.elementi.reduce((a, e, j) => (e.id === f.id || (e.tipo === 'soggetto' && e.foto === f.id) ? j : a), -1);
    q = { ...q, elementi: [...q.elementi.slice(0, dopo + 1), s, ...q.elementi.slice(dopo + 1)] };
    q = componiInterazione(q, s.id, { nome, categoria, ...(azioni.length ? { azioni } : {}) }, opz(q, s, m));
    if (!o.nomi) { const e = nomeDi(q, s); if (e) q = cambia(q, [e.id], (x) => ({ ...x, visibile: false })); }
    creati.push({ id: s.id, nome, chiave: v.cosa?.chiave ?? null, punti: v.punti, riquadro: v.riquadro });
  }
  q = risistema(q, { tema, lingua, misura: sullaPagina, dentroDi: (s) => sullaSagoma(q, s, maschere.get(s.id) ?? null) });
  if (creati.length > 1) for (const c of creati) { const s = trova(q, c.id), m = maschere.get(c.id); if (s?.tipo === 'soggetto' && m) q = avvicina(q, s, opz(q, s, m)); }
  return { pagina: q, creati, altri: tutti.filter((x) => !scelti.some((y) => y.riquadro === x.riquadro)), analisi };
}
/** La foto su cui lavorare: la principale, se ha un'immagine. */
export const fotoDi = (p: Pagina, id: Id | null): ElFoto | undefined => { const e = trova(p, id); return e?.tipo === 'foto' && e.risorsa ? e : p.elementi.find((x): x is ElFoto => x.tipo === 'foto' && !!x.risorsa && x.principale) ?? p.elementi.find((x): x is ElFoto => x.tipo === 'foto' && !!x.risorsa); };
