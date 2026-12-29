// Le ricerche e l'ordine: si guarda nell'archivio del dispositivo e si propongono modifiche una per una. Qui non si scrive e non si elimina niente.
import { copiePerGioco, eCompletato, eGiocato, NOMI_STATO, nuovaCopia, nuovoGioco, progressoVuoto, statistiche } from '../dati/collezione.ts';
import { nuovoId } from '../nucleo/id.ts';
import { serrato } from '../servizi/serratura.ts';
import { prendi, scorri, tutti, type Modifica } from '../dati/db.ts';
import { attivi, citate } from '../dati/progetti.ts';
import { componiLinea, dataLunga, titoliGiochi, type VoceLinea } from '../dati/ricordi.ts';
import type { Franchise, Gioco, Ricordo, RicordoGioco, VoceDiario } from '../dati/tipi-dati.ts';
import { COMPONENTI, cercaComponenti } from '../modelli/componenti.ts';
import { data, eNomeDato, mesi, numero, t, tn } from '../nucleo/lingue.ts';
import type { Id, Progetto } from '../nucleo/tipi.ts';
import { NOMI_TIPO } from '../nucleo/valori.ts';
import type { Cambio, FotoAi, Nota, Trovata } from './bozza.ts';
import { semplice, umoriIn } from './capisci.ts';
import { sinonimi } from './nomi.ts';

export interface Esito { trovate: Trovata[]; cambi: Cambio[]; note: Nota[]; elenco: string }
const esito = (x: Partial<Esito> = {}): Esito => ({ trovate: [], cambi: [], note: [], elenco: '', ...x });

export interface Tutto { progetti: Progetto[]; diario: VoceDiario[]; ricordi: Ricordo[]; giochi: Gioco[]; rg: RicordoGioco[] }
export const leggiTutto = async (): Promise<Tutto> => { const [progetti, diario, ricordi, giochi, rg] = await Promise.all([tutti('progetti'), tutti('diario'), tutti('ricordi'), tutti('giochi'), tutti('ricordiGioco')]); return serrato() ? { progetti, diario: [], ricordi: [], giochi, rg: [] } /* il Diario è chiuso: nemmeno l'assistente lo racconta */ : { progetti, diario, ricordi, giochi, rg }; };
const linea = (x: Tutto): VoceLinea[] => componiLinea({ progetti: attivi(x.progetti), diario: x.diario, ricordi: x.ricordi, giochi: x.rg, titoli: titoliGiochi(x.giochi) });

const daVoce = (v: VoceLinea): Trovata => ({ tipo: ({ progetto: 'progetto', diario: 'diario', ricordo: 'ricordo', gioco: 'ricordo-gioco' } as const)[v.origine], id: v.id, titolo: v.titolo, sotto: [v.stimata ? '' : dataLunga(v.data), v.luogo].filter(Boolean).join(', '), foto: v.foto[0] ?? null, vai: v.origine === 'progetto' ? `/progetto/${v.id}` : v.origine === 'diario' ? `/diario/pagine/${v.id}` : v.origine === 'gioco' ? '/diario/giochi' : '/diario/linea' });
const daGioco = (g: Gioco, sotto = ''): Trovata => ({ tipo: 'gioco', id: g.id, titolo: g.titolo, sotto: sotto || g.uscita.slice(0, 4), foto: g.copertina, vai: `/collezione/gioco/${g.id}` });

/** Tutte le parole cercate, senza accenti; delle parole lunghe basta l'inizio. Il nome di una cosa si cerca anche al singolare e nelle altre lingue: «cani» trova «cane» e «dog». */
function filtro(testo: string, almenoUna = false): (dove: string) => boolean {
  const p = semplice(testo).split(' ').filter(Boolean).map((x) => [x.length > 4 ? x.slice(0, -1) : x, ...sinonimi(x).map((y) => `${y} `)]);
  return (dove) => { const s = ` ${semplice(dove)} `; const ce = (l: readonly string[]): boolean => l.some((x) => s.includes(` ${x}`) || (x.length > 4 && !x.endsWith(' ') && s.includes(x))); return almenoUna ? p.some(ce) : p.every(ce); };
}
/** Come si chiamano i soggetti trovati o indicati su ogni foto, progetto per progetto: è ciò che l'app sa di quello che si vede. */
function soggettiPerFoto(progetti: readonly Progetto[]): Map<Id, string> {
  const m = new Map<Id, string>();
  for (const p of progetti) for (const q of p.pagine) { const foto = new Map(q.elementi.flatMap((e) => (e.tipo === 'foto' && e.risorsa ? [[e.id, e.risorsa] as const] : []))); for (const e of q.elementi) if (e.tipo === 'soggetto' && e.nome) { const r = foto.get(e.foto ?? ''); if (r) m.set(r, `${m.get(r) ?? ''} ${e.nome}`); } }
  return m;
}

export async function cerca(v: { che: string; testo?: string; umore?: string; qui?: boolean }, giocoId: Id | null): Promise<Esito> {
  if (v.che === 'adesivi') {
    const umori = v.umore ? umoriIn(v.umore) : [], perUmore = umori.map((k) => COMPONENTI.find((c) => c.chiave === `adesivo:${k}`)).filter((c) => !!c), parole = v.testo && !umori.length ? cercaComponenti(v.testo) : [], altri = v.testo ? semplice(v.testo).split(' ').flatMap((p) => (p.length > 3 ? cercaComponenti(p.slice(0, -1), ['adesivi']) : [])) : [];
    const l = [...new Map([...parole, ...perUmore, ...altri].map((c) => [c.chiave, c])).values()].slice(0, 40);
    return esito({ elenco: t('Nella Libreria'), trovate: l.map((c) => ({ tipo: 'pezzo', id: c.chiave, titolo: c.nome, sotto: '' })), note: umori.length ? [{ testo: t('Scelti tra i disegni che ci sono davvero, dal più vicino a ciò che hai chiesto.') }] : [] });
  }
  const x = await leggiTutto(), tutto = v.che === 'tutto', gioco = v.qui && giocoId ? x.giochi.find((g) => g.id === giocoId) : undefined, l: Trovata[] = [];
  if (v.qui && !gioco) return esito({ note: [{ testo: t('Apri prima la scheda di un gioco, o scrivi il suo nome: così so che cosa cercare.'), avverte: true }] });
  if (gioco) { const titolo = semplice(gioco.titolo); for (const y of linea(x)) if (y.giocoId === gioco.id || ` ${semplice(`${y.titolo} ${y.testo} ${y.tag.join(' ')}`)} `.includes(` ${titolo} `)) l.push(daVoce(y)); return esito({ trovate: l, elenco: t('Collegati a «{1}»', gioco.titolo) }); }
  const raccogli = async (si: (dove: string) => boolean): Promise<void> => {
    if (tutto || v.che === 'progetti' || v.che === 'ricordi') for (const y of linea(x)) if ((tutto || (v.che === 'progetti') === (y.origine === 'progetto')) && si(`${y.titolo} ${y.luogo} ${y.testo} ${y.tag.join(' ')} ${dataLunga(y.data)} ${y.giocoId ? x.giochi.find((g) => g.id === y.giocoId)?.titolo ?? '' : ''}`)) l.push(daVoce(y));
    if (tutto || v.che === 'giochi') for (const g of x.giochi) if (si(`${g.titolo} ${g.sviluppatore} ${g.categorie.join(' ')} ${g.piattaforme.join(' ')} ${g.note} ${g.recensione} ${g.uscita}`)) l.push(daGioco(g));
    if (v.che !== 'foto') return;
    const nomi = soggettiPerFoto(attivi(x.progetti)), foto: { quando: number; q: Trovata }[] = [];
    await scorri('risorse', (r) => { if (r.tipo === 'foto' && si(`${r.nome} ${r.scatto ? dataLunga(r.scatto.slice(0, 10)) : ''} ${(r.tag ?? []).join(' ')} ${r.descrizione ?? ''} ${nomi.get(r.id) ?? ''}`)) foto.push({ quando: r.creato, q: { tipo: 'foto', id: r.id, titolo: r.nome || t('Foto'), sotto: r.scatto ? dataLunga(r.scatto.slice(0, 10)) : '', foto: r.id } }); });
    l.push(...foto.sort((a, b) => b.quando - a.quando).map((y) => y.q)); // l'ultima aggiunta per prima
  };
  await raccogli(filtro(v.testo ?? ''));
  // «Cani e gatti»: se niente ha tutte e due le parole, va bene anche una sola, ma lo si dice
  const larga = !l.length && semplice(v.testo ?? '').includes(' '); if (larga) await raccogli(filtro(v.testo ?? '', true));
  return esito({ trovate: l.slice(0, 60), elenco: v.testo ? t('Trovati per «{1}»', v.testo) : t('Trovati'), note: [...(larga && l.length ? [{ testo: t('Niente ha tutte queste parole: ecco dove ce n’è almeno una.') }] : []), ...(l.length > 60 ? [{ testo: t('Sono {1}: qui vedi i primi 60.', numero(l.length)) }] : [])] });
}

// ── Ordine ──────────────────────────────────────────────────────────────────────────────────────────────────

const GIORNO = 86_400_000;
const suProgetto = (p: Progetto, x: Partial<Progetto>): Modifica => ({ t: 'progetti', metti: { ...p, ...x, revisione: p.revisione + 1 } });
/** Le etichette che i dati già suggeriscono: luogo, gioco, anno. Niente che si debba indovinare. */
const daiDati = (v: { luogo: string; giocoId: Id | null; data: string }, giochi: ReadonlyMap<Id, string>): string[] => [v.luogo.split(',')[0]!.trim().toLocaleLowerCase(), v.giocoId ? (giochi.get(v.giocoId) ?? '').toLocaleLowerCase() : '', v.data.slice(0, 4)].filter(Boolean);

export async function organizza(che: string): Promise<Esito> {
  if (che === 'libreria') { const a = await doppioni(), b = await inutili(); return esito({ cambi: a.cambi, trovate: [...a.trovate, ...b.trovate], note: [...a.note, ...b.note], elenco: t('Nella Libreria') }); }
  const x = await leggiTutto(), e = esito();
  if (che === 'collezione') {
    const per = copiePerGioco(await tutti('copie'));
    for (const g of x.giochi) if (g.desiderato && (per.get(g.id) ?? []).length) e.cambi.push({ id: `desiderio-${g.id}`, titolo: g.titolo, che: t('ce l’hai già: lo tolgo dai desideri'), acceso: true, mod: [{ t: 'giochi', metti: { ...g, desiderato: false, modificato: Date.now() } }] });
    const visti = new Map<string, Gioco>(); for (const g of x.giochi) { const k = `${g.franchiseId}|${semplice(g.titolo)}`, y = visti.get(k); if (y) e.trovate.push(daGioco(g, t('sembra uguale a un’altra scheda'))); else visti.set(k, g); }
    const m = await mancanti(); return { ...e, trovate: [...e.trovate, ...m.trovate], note: m.note, elenco: t('Da guardare in Collezione') };
  }
  const titoli = titoliGiochi(x.giochi), ora = Date.now();
  for (const p of attivi(x.progetti)) {
    const senzaTitolo = eNomeDato(p.titolo, 'Senza titolo') || eNomeDato(p.titolo, 'Storia senza titolo') || !p.titolo.trim(), quando = p.data || '';
    if (senzaTitolo && (p.luogo || quando)) { const titolo = p.luogo ? (quando ? `${p.luogo}, ${dataLunga(quando.slice(0, 7))}` : p.luogo) : `${NOMI_TIPO[p.tipo]}, ${dataLunga(quando)}`; e.cambi.push({ id: `titolo-${p.id}`, titolo: p.titolo, che: t('titolo: «{1}»', titolo), acceso: true, mod: [suProgetto(p, { titolo })] }); continue; }
    if (p.stato === 'finito' && ora - p.modificato > 60 * GIORNO) { e.cambi.push({ id: `archivio-${p.id}`, titolo: p.titolo, che: t('è finito e fermo da {1}: lo metto in archivio', tn(Math.floor((ora - p.modificato) / GIORNO), '{1} giorno', '{1} giorni')), acceso: true, mod: [suProgetto(p, { archiviato: true })] }); continue; }
    const tag = p.tag.length ? [] : daiDati({ luogo: p.luogo, giocoId: p.giocoId, data: p.data }, titoli); if (tag.length) { e.cambi.push({ id: `tag-${p.id}`, titolo: p.titolo, che: t('etichette: {1}', tag.join(', ')), acceso: true, mod: [suProgetto(p, { tag })] }); continue; }
    if (p.pagine.every((q) => !q.elementi.length)) e.trovate.push({ tipo: 'progetto', id: p.id, titolo: p.titolo, sotto: t('è vuoto: forse non serve più'), foto: p.miniatura, vai: `/progetto/${p.id}` });
    else if (senzaTitolo) e.trovate.push({ tipo: 'progetto', id: p.id, titolo: p.titolo, sotto: t('gli manca un titolo'), foto: p.miniatura, vai: `/progetto/${p.id}` });
  }
  e.elenco = t('Da guardare tu'); if (!e.cambi.length && !e.trovate.length) e.note.push({ testo: t('I progetti sono già in ordine: hanno un titolo, e non ce ne sono di vuoti.') });
  return e;
}

/** Le etichette date, oppure quelle che mancano, sulle cose scelte (o su tutte quelle che non ne hanno). */
export async function etichetta(tag: readonly string[], su: readonly { t: 'progetti' | 'diario' | 'ricordi'; id: Id }[]): Promise<Esito> {
  const x = await leggiTutto(), titoli = titoliGiochi(x.giochi), e = esito(), scelte = new Set(su.map((s) => `${s.t}|${s.id}`)), ora = Date.now();
  const una = (k: 'progetti' | 'diario' | 'ricordi', v: Progetto | VoceDiario | Ricordo): void => {
    if (scelte.size ? !scelte.has(`${k}|${v.id}`) : tag.length > 0 || v.tag.length > 0) return;
    const nuove = (tag.length ? tag : daiDati(v, titoli)).filter((y) => !v.tag.some((z) => semplice(z) === semplice(y))); if (!nuove.length) return;
    const n = { ...v, tag: [...v.tag, ...nuove] }; e.cambi.push({ id: `tag-${v.id}`, titolo: v.titolo || t('Senza titolo'), che: t('etichette: {1}', nuove.join(', ')), acceso: true, mod: [(k === 'progetti' ? suProgetto(v as Progetto, { tag: n.tag }) : { t: k, metti: { ...n, modificato: ora } }) as Modifica] });
  };
  for (const p of attivi(x.progetti)) una('progetti', p); for (const d of x.diario) una('diario', d); for (const r of x.ricordi) una('ricordi', r);
  if (tag.length && !scelte.size) e.note.push({ testo: t('Dimmi a che cosa: scegli qualche progetto con «Seleziona», oppure apri una scena.'), avverte: true });
  else if (!e.cambi.length) e.note.push({ testo: tag.length ? t('Quelle etichette ci sono già.') : t('Non ho etichette da proporre: servono almeno un luogo, una data o un gioco.') });
  return e;
}

/** Ricordi e progetti che nominano un gioco della Collezione, ma non sono ancora collegati a lui. */
export async function collega(): Promise<Esito> {
  const x = await leggiTutto(), e = esito(), giochi = x.giochi.map((g) => ({ g, k: semplice(g.titolo) })).filter((y) => y.k.length >= 5).sort((a, b) => b.k.length - a.k.length), ora = Date.now();
  const trova = (s: string): Gioco | undefined => { const y = ` ${semplice(s)} `; return giochi.find(({ k }) => y.includes(` ${k} `))?.g; };
  const metti = (id: string, titolo: string, g: Gioco | undefined, mod: (g: Gioco) => Modifica): void => { if (g) e.cambi.push({ id: `gioco-${id}`, titolo: titolo || t('Senza titolo'), che: t('collegato a «{1}»', g.titolo), acceso: true, mod: [mod(g)] }); };
  for (const p of attivi(x.progetti)) if (!p.giocoId) metti(p.id, p.titolo, trova(`${p.titolo} ${p.descrizione} ${p.tag.join(' ')}`), (g) => suProgetto(p, { giocoId: g.id }));
  for (const d of x.diario) if (!d.giocoId) metti(d.id, d.titolo, trova(`${d.titolo} ${d.fogli.map((f) => f.testo).join(' ')} ${d.tag.join(' ')}`), (g) => ({ t: 'diario', metti: { ...d, giocoId: g.id, modificato: ora } }));
  for (const r of x.ricordi) if (!r.giocoId) metti(r.id, r.titolo, trova(`${r.titolo} ${r.descrizione} ${r.note} ${r.tag.join(' ')}`), (g) => ({ t: 'ricordi', metti: { ...r, giocoId: g.id, modificato: ora } }));
  if (!e.cambi.length) e.note.push({ testo: t('Nessun ricordo nomina un gioco della Collezione senza essergli già collegato.') });
  return e;
}

// ── Foto ────────────────────────────────────────────────────────────────────────────────────────────────────

/** Mette «a» al posto di «da» ovunque sia citata, senza cambiare altro. */
export function scambia<T>(v: T, da: ReadonlyMap<string, string>): T {
  if (typeof v === 'string') return (da.get(v) ?? v) as T;
  if (Array.isArray(v)) return v.map((x: unknown) => scambia(x, da)) as T;
  if (v && typeof v === 'object' && !(v instanceof Blob)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, scambia(x as unknown, da)])) as T;
  return v;
}
/** Le foto con gli stessi byte, salvate più volte. Unirle vuol dire far citare a tutti la stessa copia: le altre le butta la pulizia dell'app. */
export async function doppioni(): Promise<Esito> {
  const per = new Map<string, { id: Id; nome: string; blob: Blob; creato: number }[]>();
  await scorri('risorse', (r) => { if (r.tipo !== 'foto') return; const k = `${r.w}x${r.h}|${r.byte}`, l = per.get(k); if (l) l.push(r); else per.set(k, [r]); });
  const gruppi: { id: Id; nome: string }[][] = [];
  for (const l of per.values()) { if (l.length < 2) continue; const m = new Map<string, { id: Id; nome: string; creato: number }[]>(); for (const r of l) { const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', await r.blob.arrayBuffer()))].map((b) => b.toString(16).padStart(2, '0')).join(''), g = m.get(h); if (g) g.push(r); else m.set(h, [r]); } for (const g of m.values()) if (g.length > 1) gruppi.push(g.sort((a, b) => a.creato - b.creato)); }
  if (!gruppi.length) return esito({ note: [{ testo: t('Nessuna foto è salvata due volte.') }] });
  const da = new Map(gruppi.flatMap(([primo, ...altri]) => altri.map((x) => [x.id, primo!.id] as const))), mod: Modifica[] = [];
  for (const k of ['progetti', 'diario', 'ricordi', 'luoghi', 'giochi', 'ricordiGioco', 'libreria'] as const) for (const v of await tutti(k)) { const s = new Set<string>(); citate(v, s); if (![...s].some((y) => da.has(y))) continue; const n = scambia(v, da); mod.push({ t: k, metti: k === 'progetti' ? { ...n, revisione: (v as Progetto).revisione + 1 } : n } as Modifica); }
  return esito({ elenco: t('Foto salvate più volte'), trovate: gruppi.map((g) => ({ tipo: 'foto', id: g[0]!.id, titolo: g[0]!.nome || t('Foto'), sotto: tn(g.length, '{1} copia', '{1} copie'), foto: g[0]!.id })), cambi: mod.length ? [{ id: 'unisci', titolo: tn(da.size, 'Una copia in più', '{1} copie in più'), che: t('uso ovunque la stessa foto e libero lo spazio'), acceso: true, mod }] : [], note: mod.length ? [] : [{ testo: t('Le copie in più non le usa nessuno: spariscono da sole con la prossima pulizia.') }] });
}
export async function inutili(): Promise<Esito> {
  const usate = new Set<string>(); for (const k of ['progetti', 'versioni', 'diario', 'ricordi', 'luoghi', 'giochi', 'ricordiGioco', 'libreria', 'valori'] as const) await scorri(k, (v) => citate(v, usate));
  const l: Trovata[] = []; let byte = 0; await scorri('risorse', (r) => { if (r.tipo === 'foto' && !usate.has(r.id)) { byte += r.byte; l.push({ tipo: 'foto', id: r.id, titolo: r.nome || t('Foto'), sotto: data(r.creato, { day: 'numeric', month: 'long' }), foto: r.id }); } });
  return esito({ elenco: t('Foto che nessuno usa'), trovate: l.slice(0, 60), note: [{ testo: l.length ? tn(l.length, 'È una, per {2} MB. L’app la elimina da sola dopo un giorno; se non vuoi aspettare c’è la pulizia nelle Impostazioni.', 'Sono {1}, per {2} MB. L’app le elimina da sola dopo un giorno; se non vuoi aspettare c’è la pulizia nelle Impostazioni.', numero(byte / 1e6, { maximumFractionDigits: 1 })) : t('Tutte le foto sono usate da qualcosa.') }] });
}

// ── Collezione ──────────────────────────────────────────────────────────────────────────────────────────────

const MANCA: readonly (readonly [string, (g: Gioco) => boolean])[] = [[t('data di uscita'), (g) => !g.uscita], [t('sviluppatore'), (g) => !g.sviluppatore], [t('piattaforme'), (g) => !g.piattaforme.length], [t('copertina'), (g) => !g.copertina], [t('descrizione'), (g) => !g.descrizione], [t('voto'), (g) => eCompletato(g.progresso.stato) && !g.voto], [t('data di fine'), (g) => eCompletato(g.progresso.stato) && !g.progresso.fine]];
export async function mancanti(): Promise<Esito> {
  // Si guardano solo i giochi di cui la persona si è occupata: il catalogo di partenza ha già le sue voci
  const per = copiePerGioco(await tutti('copie')), l = (await tutti('giochi')).filter((g) => (per.get(g.id) ?? []).length || eGiocato(g.progresso.stato) || !g.predefinito).map((g) => ({ g, m: MANCA.filter(([, f]) => f(g)).map(([n]) => n) })).filter((x) => x.m.length).sort((a, b) => b.m.length - a.m.length);
  return esito({ elenco: t('Schede da completare'), trovate: l.slice(0, 40).map(({ g, m }) => daGioco(g, t('manca: {1}', m.join(', ')))), note: l.length ? [] : [{ testo: t('Le schede dei giochi che hai o hai giocato sono complete.') }] });
}
export async function numeri(): Promise<Esito> {
  const [giochi, copie] = [await tutti('giochi'), await tutti('copie')], s = statistiche(giochi, copie), n: Nota[] = [];
  if (!giochi.length) return esito({ note: [{ testo: t('La Collezione è vuota: aggiungi un gioco e qui compaiono i conti.') }] });
  n.push({ testo: `${tn(s.voci, 'C’è un gioco in lista', 'Ci sono {1} giochi in lista')}, ${tn(s.posseduti, 'uno è tuo', '{1} sono tuoi')}.`, origine: 'dati' });
  n.push({ testo: s.giocati ? `${tn(s.giocati, 'Ne hai giocato uno', 'Ne hai giocati {1}')}, ${s.completati ? tn(s.completati, 'uno fino in fondo', '{1} fino in fondo') : t('nessuno ancora fino in fondo')}.` : t('Non ne hai ancora cominciato nessuno.'), origine: 'dati' });
  if (s.inCorso) n.push({ testo: tn(s.inCorso, 'Uno è in corso.', '{1} sono in corso.'), origine: 'dati' }); if (s.piattaforme[0]) n.push({ testo: t('La piattaforma con più copie è {1}.', s.piattaforme[0].nome), origine: 'dati' });
  if (s.votoMedio !== null) n.push({ testo: tn(s.votati, 'Hai dato un voto solo: {2} su 5.', 'Il tuo voto medio è {2} su 5, da {1} voti.', numero(s.votoMedio, { maximumFractionDigits: 1 })), origine: 'dati' });
  const migliori = giochi.filter((g) => g.voto > 0).sort((a, b) => b.voto - a.voto).slice(0, 4);
  return esito({ note: n, elenco: migliori.length ? t('Quelli che ti sono piaciuti di più') : '', trovate: migliori.map((g) => daGioco(g, t('{1} su 5', numero(g.voto)))) });
}
export async function recensioni(): Promise<Esito & { testi: string[] }> {
  const l = (await tutti('giochi')).filter((g) => g.recensione.trim()).sort((a, b) => b.voto - a.voto), prima = (s: string): string => /^[\s\S]{1,150}?[.!?…](?=\s|$)/.exec(s.trim())?.[0] ?? `${s.trim().slice(0, 140)}${s.trim().length > 140 ? '…' : ''}`;
  return { ...esito({ elenco: t('Le tue recensioni'), trovate: l.map((g) => daGioco(g, prima(g.recensione))), note: l.length ? [{ testo: t('Di ognuna vedi la prima frase, con le tue parole.'), origine: 'dati' }] : [{ testo: t('Non hai ancora scritto recensioni: si scrivono nella scheda di un gioco.') }] }), testi: l.map((g) => `${g.titolo}${g.voto ? ` (${g.voto}/5)` : ''}: ${g.recensione.trim().slice(0, 600)}`) };
}

/** Un gioco dal titolo, anche scritto a metà. */
export async function giocoDetto(nome: string): Promise<Gioco | null> { const p = semplice(nome), l = await tutti('giochi'); return l.find((g) => semplice(g.titolo) === p) ?? l.filter((g) => semplice(g.titolo).includes(p)).sort((a, b) => a.titolo.length - b.titolo.length)[0] ?? null; }
/** Una scheda nuova con ciò che la persona ha scritto, e niente di più. */
export async function scheda(v: { titolo: string; uscita?: string; sviluppatore?: string; editore?: string; piattaforme?: string[]; voto?: number; completato?: boolean; formato?: 'fisico' | 'digitale' }): Promise<Esito> {
  const giochi = await tutti('giochi'), serie = await tutti('franchise'), gia = giochi.find((g) => semplice(g.titolo) === semplice(v.titolo)); if (gia) return esito({ elenco: t('È già nella Collezione'), trovate: [daGioco(gia)] });
  const nome = semplice(v.titolo), f = serie.filter((x) => nome.startsWith(semplice(x.nome))).sort((a, b) => b.nome.length - a.nome.length)[0] ?? serie.find((x) => !x.predefinito && eNomeDato(x.nome, 'Altri giochi')), ora = Date.now(), altra: Franchise = { id: nuovoId('franchise'), nome: t('Altri giochi'), descrizione: '', colore: '#6fb8a8', predefinito: null, creato: ora, modificato: ora };
  const g = nuovoGioco(f?.id ?? altra.id, { titolo: v.titolo, uscita: v.uscita && /^\d{4}(-\d{2}(-\d{2})?)?$/.test(v.uscita) ? v.uscita : '', sviluppatore: v.sviluppatore ?? '', editore: v.editore ?? '', piattaforme: v.piattaforme ?? [], voto: v.voto ? Math.round(v.voto * 2) / 2 : 0, ...(v.completato ? { progresso: { ...progressoVuoto(), stato: 'completato' } } : {}) }), mod: Modifica[] = [...(f ? [] : [{ t: 'franchise', metti: altra } as Modifica]), { t: 'giochi', metti: g }, ...(v.formato ? [{ t: 'copie', metti: nuovaCopia(g.id, { formato: v.formato, piattaforma: g.piattaforme[0] ?? 'PC' }) } as Modifica] : [])];
  const manca = MANCA.filter(([, q]) => q(g)).map(([n]) => n);
  return esito({ cambi: [{ id: g.id, titolo: g.titolo, che: [g.uscita ? dataLunga(g.uscita) : '', g.piattaforme.join(', '), g.sviluppatore, v.voto ? t('{1} su 5', numero(g.voto)) : '', v.completato ? NOMI_STATO.completato.toLowerCase() : ''].filter(Boolean).join(' · ') || t('solo il titolo, per ora'), mod, acceso: true }], note: [{ testo: t('C’è solo ciò che hai scritto tu.'), origine: 'dati' }, ...(manca.length ? [{ testo: t('Manca ancora: {1}.', manca.join(', ')) }] : [])] });
}

// ── Viaggi e anni ───────────────────────────────────────────────────────────────────────────────────────────

const conFoto = async (ids: readonly Id[]): Promise<FotoAi[]> => { const v = new Set(ids), m = new Map<Id, FotoAi>(); await scorri('risorse', (r) => { if (v.has(r.id) && r.tipo === 'foto') m.set(r.id, { id: r.id, w: r.w, h: r.h, nome: r.nome, scatto: r.scatto }); }); return ids.flatMap((i) => (m.has(i) ? [m.get(i)!] : [])); };
/** Le immagini di qualunque tipo, nell'ordine chiesto: anche le copertine. */
export const immagini = async (ids: readonly Id[]): Promise<FotoAi[]> => (await Promise.all([...new Set(ids)].map((id) => prendi('risorse', id)))).flatMap((r) => (r ? [{ id: r.id, w: r.w, h: r.h, nome: r.nome, scatto: r.scatto }] : []));
export const fotoProgetto = (p: Progetto): Id[] => [...new Set(p.pagine.flatMap((q) => q.elementi.flatMap((e) => (e.tipo === 'foto' && e.risorsa && !e.risorsa.startsWith('demo:') ? [e.risorsa] : []))))];

/** L'ultimo viaggio: giorni vicini, con un luogo scritto dalla persona, tra ricordi, diario e progetti. */
export async function ultimoViaggio(): Promise<{ foto: FotoAi[]; luogo: string } | null> {
  const x = await leggiTutto(), l = [...x.ricordi.map((r) => ({ g: r.data, luogo: r.luogo, foto: r.foto })), ...x.diario.map((d) => ({ g: d.data, luogo: d.luogo, foto: d.fogli.flatMap((f) => f.foto) })), ...attivi(x.progetti).filter((p) => p.data).map((p) => ({ g: p.data, luogo: p.luogo, foto: fotoProgetto(p) }))].filter((v) => v.g.length === 10 && v.luogo && v.foto.length).sort((a, b) => b.g.localeCompare(a.g));
  for (let i = 0; i < l.length; ) { let j = i + 1; while (j < l.length && Date.parse(l[j - 1]!.g) - Date.parse(l[j]!.g) <= 3 * GIORNO) j++; const gruppo = l.slice(i, j), foto = await conFoto([...new Set(gruppo.reverse().flatMap((v) => v.foto))]); if (foto.length >= 2) { const conto = new Map<string, number>(); for (const v of gruppo) conto.set(v.luogo, (conto.get(v.luogo) ?? 0) + v.foto.length); return { foto, luogo: [...conto].sort((a, b) => b[1] - a[1])[0]![0] }; } i = j; }
  return null;
}
export interface Mese { nome: string; foto: FotoAi[]; titoli: string[] }
export interface Anno { anno: number; mesi: Mese[]; righe: string[] }
/** Un anno in breve, contando solo ciò che c'è scritto. */
export async function annoIn(anno: number): Promise<Anno | null> {
  const x = await leggiTutto(), a = String(anno), v = linea(x).filter((y) => y.data.startsWith(a) && !y.stimata).reverse(), nomi = mesi(), per = new Map<number, { foto: Id[]; titoli: string[] }>();
  for (const y of v) { const m = Number(y.data.slice(5, 7)); if (!m) continue; const g = per.get(m) ?? { foto: [], titoli: [] }, p = y.origine === 'progetto' ? x.progetti.find((q) => q.id === y.id) : undefined, d = y.origine === 'diario' ? x.diario.find((q) => q.id === y.id) : undefined; g.foto.push(...(p ? fotoProgetto(p).slice(0, 3) : d ? d.fogli.flatMap((f) => f.foto).slice(0, 4) : y.foto)); if (!eNomeDato(y.titolo, 'Senza titolo')) g.titoli.push(y.titolo); per.set(m, g); }
  const lista: Mese[] = []; for (const [m, g] of [...per].sort((p, q) => p[0] - q[0])) { const foto = await conFoto([...new Set(g.foto)].slice(0, 4)); if (foto.length) lista.push({ nome: nomi[m - 1]!.replace(/^./, (c) => c.toLocaleUpperCase()), foto, titoli: g.titoli }); }
  if (!lista.length) return null;
  const quanti = (o: VoceLinea['origine']): number => v.filter((y) => y.origine === o).length, finiti = x.giochi.filter((g) => eCompletato(g.progresso.stato) && g.progresso.fine.startsWith(a)), luoghi = [...new Set(v.map((y) => y.luogo).filter(Boolean))], righe = [quanti('ricordo') ? tn(quanti('ricordo'), 'un ricordo', '{1} ricordi') : '', quanti('diario') ? tn(quanti('diario'), 'una pagina di diario', '{1} pagine di diario') : '', quanti('progetto') ? tn(quanti('progetto'), 'un progetto', '{1} progetti') : '', luoghi.length ? tn(luoghi.length, 'un luogo: {2}', '{1} luoghi: {2}', luoghi.slice(0, 5).join(', ')) : '', finiti.length ? tn(finiti.length, 'un gioco finito: {2}', '{1} giochi finiti: {2}', finiti.slice(0, 4).map((g) => g.titolo).join(', ')) : ''].filter(Boolean);
  return { anno, mesi: lista, righe };
}
export const anniConRicordi = async (): Promise<number[]> => [...new Set(linea(await leggiTutto()).filter((y) => !y.stimata).map((y) => Number(y.data.slice(0, 4))).filter(Boolean))].sort((a, b) => b - a);
