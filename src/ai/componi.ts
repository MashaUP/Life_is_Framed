// Progetti nuovi da un gruppo di foto: storia, fumetto, album, pagina di quaderno… Le foto si ordinano per data di scatto e l'impaginazione viene dai modelli dell'app.
// Regola fissa: date e luoghi si scrivono solo se si conoscono. I testi d'esempio dei modelli si tolgono, e ciò che è inventato è segnato come idea.
import type { FotoScelta } from '../modelli/pagine.ts';
import { conFoto, paginaDaFoto } from '../modelli/pagine.ts';
import { MODELLI, modello, type ModelloPronto } from '../modelli/modelli.ts';
import { copiePerGioco, eGiocato, NOMI_STATO } from '../dati/collezione.ts';
import { dataLunga } from '../dati/ricordi.ts';
import type { Copia, Gioco, RicordoGioco } from '../dati/tipi-dati.ts';
import { sullaPagina } from '../disegno/misure.ts';
import { aggiungi, togli } from '../modelli/operazioni.ts';
import { conPreset, PRESET } from '../modelli/preset.ts';
import { data, eNomeDato, t, tn } from '../nucleo/lingue.ts';
import type { Elemento, Pagina, Progetto, Tema, TipoProgetto } from '../nucleo/tipi.ts';
import { creaAdesivo, creaCapitolo, creaFoto, creaNota, creaOverlay, creaPagina, creaTesto, misuraPagina, sfondoBase, stileDiario, stileGioco } from '../nucleo/valori.ts';
import type { FotoAi, Nota } from './bozza.ts';

export type Genere = 'storia' | 'fumetto' | 'storyboard' | 'album' | 'scrapbook' | 'cartolina' | 'muro';
export interface Racconto { titolo: string; /** Un testo per scena, nello stesso ordine delle foto; vuoto = niente testo. */ testi: string[]; /** I testi li ha inventati qualcuno: un motore o l'app. */ inventati: boolean; luogo: string; nomi: string[] }

/** Dalla più vecchia alla più nuova, ma solo se tutte dicono quando sono state scattate: a metà si farebbe confusione. */
export const inOrdine = (f: readonly FotoAi[]): { foto: FotoAi[]; perData: boolean } => (f.length > 1 && f.every((x) => x.scatto) ? { foto: [...f].sort((a, b) => a.scatto!.localeCompare(b.scatto!)), perData: true } : { foto: [...f], perData: false });
const giorno = (s: string | undefined): string => (s ?? '').slice(0, 10);
const scritta = (s: string, o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }): string => { const [a, m, g] = s.split('-').map(Number); return a ? data(new Date(a, (m || 1) - 1, g || 1), o) : ''; };
/** «7 ottobre 2026», oppure «dal 7 al 12 ottobre 2026». */
export function periodo(f: readonly FotoAi[]): string { const g = [...new Set(f.map((x) => giorno(x.scatto)).filter(Boolean))].sort(); return !g.length ? '' : g.length === 1 ? scritta(g[0]!) : t('dal {1} al {2}', scritta(g[0]!, { day: 'numeric', month: 'long' }), scritta(g.at(-1)!)); }

const vesti = (p: Pagina, id: string): Pagina => { const v = PRESET.find((x) => x.id === id)?.valori ?? {}; return { ...p, elementi: p.elementi.map((e) => (e.tipo === 'foto' && e.risorsa ? { ...e, regolazioni: conPreset(e.regolazioni, v) } : e)) }; };
const largo = (p: Pagina, max: number): number => Math.min(max, p.w * 0.88);

/** Una scena per foto: la prima porta il titolo, i passaggi cambiano quando cambia il giorno, la durata segue la lunghezza dei testi. */
function storia(foto: readonly FotoAi[], tema: Tema, r: Racconto): Pagina[] {
  return foto.map((f, i) => {
    let p = vesti(paginaDaFoto(f, { nome: r.nomi[i] || t('Scena {1}', i + 1) }), 'autunno'); const prima = i === 0 && !!r.titolo, ultima = i === foto.length - 1, dopo = foto[i + 1], stacco = !ultima && !!f.scatto && !!dopo?.scatto && giorno(f.scatto) !== giorno(dopo.scatto), testo = r.testi[i]?.trim() ?? '';
    if (prima) p = aggiungi(aggiungi(p, [creaOverlay('dissolvenza', { x: p.w / 2, y: p.h / 2, intensita: 26, colore: '#0a0e1e' })]), [creaCapitolo(tema, 'cinema', { titolo: r.titolo, nome: r.titolo, numero: '', sottotitolo: [r.luogo, scritta(giorno(f.scatto))].filter(Boolean).join(', '), x: p.w / 2, y: p.h * 0.46, w: largo(p, 1100) })]);
    if (testo) p = aggiungi(p, [creaTesto(tema, { nome: testo.slice(0, 40), testo, x: p.w / 2, y: p.h - 130, w: largo(p, 980), fondo: 'pennello', stile: stileGioco(tema, 42) })]);
    return { ...p, transizione: ultima || prima || stacco ? 'nero' : 'dissolvenza', durata: Math.max(prima ? 4.5 : 3.5, Math.min(9, Math.round((testo.length / 13) * 2) / 2)), data: giorno(f.scatto) };
  });
}

/** I testi d'esempio di un modello diventano i dati veri, oppure spariscono. */
function conFatti(pagine: readonly Pagina[], f: { titolo: string; luogo: string; periodo: string; testi: readonly string[] }): Pagina[] {
  let i = 0;
  return pagine.map((p) => {
    let titolata = false; const via: string[] = [], elementi = p.elementi.map((e): Elemento => {
      if (e.tipo === 'foto' && e.cornice.didascalia) { const d = f.testi[i++] ?? ''; return { ...e, cornice: { ...e.cornice, didascalia: d } }; }
      if (e.tipo === 'nota' && e.testo) { via.push(e.id); return e; }
      if (e.tipo === 'fumetto') { via.push(e.id); return e; }
      if (e.tipo !== 'testo') return e;
      const metti = (testo: string): Elemento => { if (!testo) via.push(e.id); return { ...e, testo }; };
      if (eNomeDato(e.nome, 'Titolo')) return metti(f.titolo); if (eNomeDato(e.nome, 'Luogo')) return metti(f.luogo || f.titolo); if (eNomeDato(e.nome, 'Data')) return metti(f.periodo);
      if (eNomeDato(e.nome, 'Anno')) return metti(/\d{4}/.exec(f.periodo)?.[0] ?? '');
      if (eNomeDato(e.nome, 'Testo')) { const s = titolata ? '' : f.titolo; titolata = true; return metti(s); } // le frasi d'esempio non sono di nessuno
      if (eNomeDato(e.nome, 'Didascalia') || eNomeDato(e.nome, 'Racconto') || eNomeDato(e.nome, 'Messaggio')) return metti(f.testi[i++] ?? '');
      return e;
    });
    return togli({ ...p, elementi }, via);
  });
}
/** Il modello che sta meglio con quel numero di foto. */
const scegli = (che: Genere, n: number): string => (che === 'fumetto' ? (n <= 3 ? 'striscia' : n === 5 ? 'fumetto-dinamico' : 'fumetto-4') : che === 'storyboard' ? 'storyboard-6' : che === 'album' ? 'album' : che === 'cartolina' ? 'cartolina' : che === 'muro' ? 'muro-sughero' : n === 1 ? 'scrapbook-scarabocchi' : n <= 3 ? 'scrapbook' : 'scrapbook-vuoto');

export interface Composto { tipo: TipoProgetto; pagine: Pagina[]; dati: Partial<Progetto>; note: Nota[] }
export function componi(che: Genere, tutte: readonly FotoAi[], tema: Tema, r: Racconto): Composto {
  const { foto, perData } = inOrdine(tutte), note: Nota[] = [], quando = periodo(foto), primo = giorno(foto.find((f) => f.scatto)?.scatto);
  if (foto.length > 1) note.push(perData ? { testo: t('Le foto sono in ordine di scatto.'), origine: 'dati' } : { testo: quando ? t('Le foto sono nell’ordine in cui le hai scelte: non tutte dicono quando sono state scattate.') : t('Le foto non dicono quando sono state scattate: restano nell’ordine in cui le hai scelte.') });
  let pagine: Pagina[], tipo: TipoProgetto;
  if (che === 'storia') { pagine = storia(foto, tema, r); tipo = 'storia'; } else {
    const m = modello(scegli(che, foto.length))!; tipo = m.tipo; const posti = typeof m.foto === 'number' ? m.foto : foto.length;
    // Più foto che posti: si fanno altre pagine uguali invece di lasciarne fuori qualcuna
    pagine = che === 'storyboard' || typeof m.foto !== 'number' || foto.length <= posti ? m.crea(tema, foto as FotoScelta[]) : Array.from({ length: Math.ceil(foto.length / posti) }, (_, i) => m.crea(tema, foto.slice(i * posti, (i + 1) * posti) as FotoScelta[])).flat().map((p, i) => ({ ...p, nome: `${m.nome} ${i + 1}` }));
    pagine = conFatti(pagine, { titolo: r.titolo || t('I nostri giorni'), luogo: r.luogo, periodo: quando, testi: r.testi });
  }
  if (r.testi.some(Boolean) && r.inventati) note.push({ testo: tn(r.testi.filter(Boolean).length, 'Un testo è uno spunto inventato: cambialo o toglilo.', '{1} testi sono spunti inventati: cambiali o toglili.'), origine: 'idea' });
  if (!quando && foto.length === 1) note.push({ testo: t('Le foto non dicono quando sono state scattate: la data la puoi aggiungere tu.') });
  return { tipo, pagine, dati: { titolo: r.titolo || t(che === 'storia' ? 'Storia senza titolo' : 'Senza titolo'), ...(primo ? { data: primo } : {}), ...(r.luogo ? { luogo: r.luogo } : {}) }, note };
}

/** I modelli che stanno bene con queste foto: contano quante sono e se sono in piedi o coricate. */
export function modelliAdatti(foto: readonly FotoAi[], quanti = 6): ModelloPronto[] {
  const n = foto.length, r = foto.reduce((a, f) => a + Math.log((f.w || 1) / (f.h || 1)), 0) / Math.max(1, n);
  const punti = (m: ModelloPronto): number => (m.foto === 'n' ? (n > 1 ? 2.2 : 0.4) : m.foto === n ? 3 : m.foto < n ? 0.6 : -2 * (m.foto - n)) + (typeof m.foto === 'number' && m.foto <= 2 ? 1 - Math.min(1.4, Math.abs(Math.log(m.rapporto) - r)) : 0.4);
  // Uno per gruppo prima di ripetersi: si propone qualcosa di diverso, non sei versioni della stessa idea
  const l = MODELLI.filter((m) => m.chiave !== 'scrapbook-vuoto').map((m) => ({ m, p: punti(m) })).filter((x) => x.p > 0).sort((a, b) => b.p - a.p), visti = new Map<string, number>();
  return l.map((x) => { const v = visti.get(x.m.gruppo) ?? 0; visti.set(x.m.gruppo, v + 1); return { ...x, p: x.p - v * 1.1 }; }).sort((a, b) => b.p - a.p).slice(0, quanti).map((x) => x.m);
}

/** La pagina di un gioco: copertina, date, voto e parole. Solo ciò che la persona ha scritto nella Collezione. */
export function paginaGioco(g: Gioco, x: { copie: readonly Copia[]; ricordi: readonly RicordoGioco[]; foto: readonly FotoAi[] }, tema: Tema): Composto {
  const m = misuraPagina(4 / 3), el: Elemento[] = [], scuro = '#5e78a8', carta = sfondoBase('quaderno', '#ddd2bd', scuro), base = creaPagina({ ...m, nome: g.titolo, modo: 'diario', sfondo: carta }), sinistra = x.foto.length ? m.w * 0.5 : m.w * 0.12, largo = m.w * 0.93 - sinistra, note: Nota[] = [];
  const foto = (i: number, cx: number, cy: number, w: number, h: number, rot: number): void => { const f = x.foto[i]; if (f) el.push(conFoto(creaFoto({ nome: f.nome || g.titolo, x: cx, y: cy, w, h, rot, cornice: { ...creaFoto().cornice, tipo: 'polaroid' } }), f)); };
  const prima = x.foto[0], alta = prima ? prima.h > prima.w : true, w0 = alta ? m.w * 0.27 : m.w * 0.36, h0 = alta ? w0 * 1.3 : w0 * 0.72;
  foto(0, m.w * 0.245, m.h * 0.36, w0, h0, -3); foto(1, m.w * 0.14, m.h * 0.79, m.w * 0.2, m.w * 0.15, 4); foto(2, m.w * 0.36, m.h * 0.81, m.w * 0.2, m.w * 0.15, -2);
  // I testi si mettono in colonna, ognuno sotto la fine vera di quello prima
  let y = m.h * 0.1; const metti = (e: Elemento, dopo = 26): void => { const r = sullaPagina(e, base), q = { ...e, x: sinistra + r.w / 2, y: y + r.h / 2 }; if (y + r.h > m.h * 0.96) return; el.push(q); y += r.h + dopo; };
  metti(creaTesto(tema, { nome: t('Titolo'), testo: g.titolo, w: largo, allinea: 'sinistra', stile: stileDiario(tema, g.titolo.length > 26 ? 66 : 88) }), 18);
  const p = g.progresso, mie = copiePerGioco(x.copie).get(g.id) ?? [], quando = [p.inizio ? t('Cominciato il {1}', dataLunga(p.inizio)) : '', p.fine ? t('Finito il {1}', dataLunga(p.fine)) : eGiocato(p.stato) ? NOMI_STATO[p.stato] : '', mie[0]?.piattaforma ? t('Su {1}', mie[0].piattaforma) : ''].filter(Boolean);
  if (quando.length) metti(creaTesto(tema, { nome: t('Quando'), testo: quando.join('\n'), w: largo, allinea: 'sinistra', stile: stileDiario(tema, 38) }));
  if (g.voto) { const l = 62; for (let i = 0; i < 5; i++) { const pieno = g.voto - i; el.push(creaAdesivo(tema, { nome: t('Voto'), disegno: 'stella', x: sinistra + l * 0.55 + i * l * 1.18, y: y + l / 2, w: l, h: l, rot: i % 2 ? 5 : -4, colore: tema.inchiostro, spessore: 4, ...(pieno >= 0.75 ? { riempi: '#f4c95d' } : pieno >= 0.25 ? { riempi: '#f4c95d', opacita: 0.55 } : { opacita: 0.35 }) })); } y += l + 30; }
  const parole = g.recensione.trim() || x.ricordi.find((r) => r.testo.trim())?.testo.trim() || g.note.trim(), corte = parole.length > 260 ? `${parole.slice(0, 260).replace(/\s+\S*$/, '')}…` : parole;
  if (corte) { const stile = stileDiario(tema, 36), t0 = creaTesto(tema, { testo: corte, w: largo - 90, allinea: 'sinistra', stile }), r = sullaPagina(t0, base); metti(creaNota(tema, { nome: t('Le tue parole'), testo: corte, stile, allinea: 'sinistra', w: largo, h: r.h + 70, rot: 0.6, nastro: true }), 34); }
  const momenti = [...g.momenti, ...x.ricordi.filter((r) => r.titolo && r.testo.trim() !== parole).map((r) => r.titolo)].slice(0, 4); if (momenti.length) metti(creaTesto(tema, { nome: t('Momenti'), testo: momenti.map((q) => `– ${q}`).join('\n'), w: largo, allinea: 'sinistra', stile: stileDiario(tema, 36) }));
  if (!x.foto.length) note.push({ testo: t('Non ci sono immagini: metti la tua copertina o una schermata nella scheda del gioco, oppure aggiungile qui.') });
  if (!corte && !momenti.length) note.push({ testo: t('Non hai ancora scritto recensioni o momenti: lo spazio è pronto.') });
  note.push({ testo: t('Date, voto e parole vengono dalla tua Collezione.'), origine: 'dati' });
  return { tipo: 'collage', pagine: [{ ...base, elementi: el }], dati: { titolo: g.titolo, giocoId: g.id, ...(p.fine ? { data: p.fine } : {}) }, note };
}
