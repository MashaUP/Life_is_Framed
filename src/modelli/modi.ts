// Le tre modalità. Cambiare modalità rifà la composizione: la stessa scena diventa una schermata di gioco, una pagina di diario
// o un misto dei due. Testi, soggetti e posizioni sulla foto restano; tutto si annulla con un passo indietro.
import { applica, fattore, inversa, per, ruota, scala, sposta, type Matrice } from '../nucleo/matrice.ts';
import { angolo } from '../nucleo/geometria.ts';
import type { ElFoto, Elemento, Modo, Pagina, Tema } from '../nucleo/tipi.ts';
import { corniceBase, creaAdesivo, creaNota, creaTesto, sfondoBase, stileDiario, stileGioco } from '../nucleo/valori.ts';
import { t as tt } from '../nucleo/lingue.ts';

const matrice = (f: Pick<ElFoto, 'x' | 'y' | 'rot' | 'scala' | 'w' | 'h'>): Matrice => per(sposta(f.x, f.y), per(ruota(f.rot), scala(f.scala * f.w, f.scala * f.h)));

/** Posizione della foto principale nella modalità data. */
export function postoFoto(p: Pagina, f: ElFoto, modo: Modo): Pick<ElFoto, 'x' | 'y' | 'w' | 'h' | 'rot' | 'scala'> {
  const r = f.w / f.h;
  if (modo !== 'diario') { const w = Math.max(p.w, p.h * r); return { x: p.w / 2, y: p.h / 2, w, h: w / r, rot: 0, scala: 1 }; }
  // Polaroid: lascia un margine di pagina e lo spazio della didascalia
  const coricata = p.w > p.h * 1.08, larga = coricata ? Math.min(p.w * 0.62, p.h * 0.68 * r) : Math.min(p.w * 0.78, p.h * 0.6 * r);
  return { x: coricata ? p.w * 0.37 : p.w * 0.48, y: coricata ? p.h * 0.46 : p.h * 0.4, w: larga, h: larga / r, rot: -2.4, scala: 1 };
}

/** Riveste un elemento con il linguaggio della modalità, tenendo testo e misura. */
function vesti(e: Elemento, modo: Modo, t: Tema): Elemento {
  const diario = modo === 'diario';
  switch (e.tipo) {
    case 'etichetta': return diario
      ? { ...e, fondo: 'nastro', coloreFondo: '#e3d8c4', stile: stileDiario(t, e.stile.corpo), stileDescrizione: stileDiario(t, e.stileDescrizione.corpo), freccia: { ...e.freccia, tremolio: Math.max(34, t.freccia.tremolio) } }
      : { ...e, fondo: t.fondoEtichetta, coloreFondo: t.fondoEtichetta === 'nastro' ? '#e3d8c4' : t.coloreFondo, stile: stileGioco(t, e.stile.corpo), stileDescrizione: stileGioco(t, e.stileDescrizione.corpo), freccia: { ...t.freccia, curva: e.freccia.curva } };
    case 'prompt': return diario
      ? { ...e, disposizione: 'lista', fondo: 'nastro', coloreFondo: '#e3d8c4', glifo: { ...e.glifo, aspetto: 'anello', colore: t.inchiostro, coloreSegno: t.inchiostro }, testo: stileDiario(t, e.testo.corpo) }
      : { ...e, disposizione: e.disposizione === 'lista' && e.fondo === 'nastro' ? 'croce' : e.disposizione, fondo: t.fondoPrompt, coloreFondo: t.coloreFondo, glifo: { ...t.glifo, dimensione: e.glifo.dimensione }, testo: stileGioco(t, e.testo.corpo) };
    case 'soggetto': return { ...e, contorno: diario ? { ...e.contorno, stile: 'gesso', spessore: Math.max(6, t.contorno.spessore + 1.5), tremolio: Math.max(38, t.contorno.tremolio), bagliore: 0 } : { ...t.contorno, visibile: e.contorno.visibile, animato: e.contorno.animato } };
    case 'dialogo': return diario ? { ...e, aspetto: 'riquadro', coloreFondo: '#2b3353', opacitaFondo: 0.86, stile: stileGioco(t, e.stile.corpo, { font: t.fontDiario, spaziatura: 0 }) } : { ...e, aspetto: t.dialogo, coloreFondo: t.coloreFondo, opacitaFondo: t.dialogo === 'sottotitolo' ? 0 : 0.72, stile: stileGioco(t, e.stile.corpo) };
    case 'testo': return diario ? { ...e, stile: stileDiario(t, e.stile.corpo) } : { ...e, stile: stileGioco(t, e.stile.corpo) };
    case 'hud': return diario ? { ...e, colore: t.inchiostro, stile: stileDiario(t, e.stile.corpo) } : { ...e, colore: t.colore, stile: stileGioco(t, e.stile.corpo) };
    case 'freccia': return { ...e, stile: { ...e.stile, colore: diario ? t.inchiostro : t.colore } };
    default: return e;
  }
}

export interface OpzioniModo { didascalia?: string; decora?: boolean }

export function cambiaModo(p: Pagina, modo: Modo, t: Tema, o: OpzioniModo = {}): Pagina {
  if (p.modo === modo) return p;
  const decora = o.decora ?? true, base = p.elementi.filter((e) => !e.automatico), f = base.find((e): e is ElFoto => e.tipo === 'foto' && e.principale) ?? base.find((e): e is ElFoto => e.tipo === 'foto');
  let elementi: Elemento[] = base.map((e) => vesti(e, modo, t));
  if (f) {
    const dopo = { ...f, ...postoFoto(p, f, modo) }, m = per(matrice(dopo), inversa(matrice(f))), k = fattore(m), rot = dopo.rot - f.rot;
    elementi = elementi.map((e) => {
      if (e.id === f.id) return { ...dopo, bloccato: modo !== 'diario' && f.principale, cornice: modo === 'diario' ? corniceBase('polaroid', { nastri: 1, didascalia: o.didascalia ?? f.cornice.didascalia, stileDidascalia: stileDiario(t, Math.min(dopo.w, dopo.h) * 0.075) }) : corniceBase('nessuna') } satisfies ElFoto;
      if (e.tipo === 'soggetto' || e.tipo === 'overlay' || e.tipo === 'mirino') return e;
      // Gli elementi seguono la foto; i testi non rimpiccioliscono quanto lei, altrimenti non si leggerebbero più.
      const q = applica(m, e), ks = k < 1 ? 1 - (1 - k) * 0.55 : 1 / (1 - (1 - 1 / k) * 0.55), nuovo = { ...e, x: q.x, y: q.y, rot: angolo(e.rot + (e.tipo === 'foto' ? rot : 0)), scala: e.scala * ks };
      if (nuovo.tipo === 'etichetta' && e.tipo === 'etichetta') { const a = applica(m, { x: e.x + e.punta.x, y: e.y + e.punta.y }); return { ...nuovo, punta: { x: a.x - q.x, y: a.y - q.y } }; }
      return nuovo;
    });
  }
  const { w, h } = p, extra: Elemento[] = [], coricata = w > h * 1.08;
  if (decora && modo === 'diario') {
    extra.push(
      creaNota(t, { testo: 'Un giorno mi ricorderò\nproprio di questa luce.', x: coricata ? w * 0.845 : w * 0.66, y: coricata ? h * 0.44 : h * 0.9, w: coricata ? Math.min(410, w * 0.27) : 520, h: coricata ? 230 : 170, rot: 2.6, nastro: true, stile: stileDiario(t, 40), automatico: true }),
      creaAdesivo(t, { nome: 'Rondine', disegno: 'rondine', x: coricata ? w * 0.85 : w * 0.9, y: coricata ? h * 0.15 : h * 0.72, w: 140, h: 140, colore: t.inchiostro, spessore: 4, rot: -8, automatico: true }),
      creaAdesivo(t, { nome: 'Spirale', disegno: 'spirale', x: coricata ? w * 0.86 : w * 0.14, y: coricata ? h * 0.82 : h * 0.9, w: 124, h: 124, colore: t.accento === '#ffffff' ? '#7f86c9' : '#8a7fc4', spessore: 4, automatico: true }),
      creaAdesivo(t, { nome: 'Raggi', disegno: 'raggi-lato', x: coricata ? w * 0.755 : w * 0.77, y: coricata ? h * 0.12 : h * 0.72, w: 58, h: 58, colore: t.inchiostro, spessore: 4, rot: 0, automatico: true }),
    );
  } else if (decora && modo === 'ibrido') {
    extra.push(
      creaNota(t, { testo: 'Da ricordare!', x: w * 0.16, y: h * 0.87, w: 330, h: 116, rot: -4, nastro: true, stile: stileDiario(t, 46), automatico: true }),
      creaAdesivo(t, { nome: 'Rondine', disegno: 'rondine', x: w * 0.92, y: h * 0.1, w: 112, h: 112, colore: t.colore, spessore: 4, automatico: true }),
      creaTesto(t, { testo: o.didascalia || tt('ottobre'), x: w * 0.88, y: h * 0.94, rot: -5, stile: { ...stileGioco(t, 46), font: t.fontDiario }, automatico: true }),
    );
  }
  return { ...p, modo, elementi: [...elementi, ...extra], sfondo: modo === 'diario' ? sfondoBase('carta', '#ddd2bd', '#5e78a8') : p.modo === 'diario' ? sfondoBase('colore', '#0e1428') : p.sfondo };
}

/** Applica un tema a tutta la pagina senza cambiarne la composizione. */
export const applicaTema = (p: Pagina, t: Tema): Pagina => ({ ...p, elementi: p.elementi.map((e) => { const v = vesti(e, p.modo, t); return v.tipo === 'prompt' && e.tipo === 'prompt' ? { ...v, disposizione: e.disposizione } : v; }) });
