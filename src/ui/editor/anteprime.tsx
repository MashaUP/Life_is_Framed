// Anteprime dei pezzi pronti, dei modelli e delle pagine: disegnate dallo stesso motore, solo quando entrano nello schermo.
import { useEffect, useRef, useState, type CSSProperties, type ReactElement } from 'react';
import { perEditor, quandoPronta } from '../../dati/risorse.ts';
import { insieme } from '../../disegno/misure.ts';
import { disegnaPagina } from '../../disegno/pagina.ts';
import { creaTela } from '../../disegno/tela.ts';
import { assicuraFont } from '../../esporta/rendi.ts';
import type { Componente } from '../../modelli/componenti.ts';
import { linguaApp } from '../../nucleo/lingue.ts';
import type { ElFoto, Elemento, Lingua, Pagina, Regolazioni, Tema } from '../../nucleo/tipi.ts';
import { corniceBase, creaAdesivo, creaEtichetta, creaFoto, creaNota, creaPagina, creaPrompt, creaSoggetto, regolazioniBase, sfondoBase, stileDiario } from '../../nucleo/valori.ts';
import { vuota, riempiPoligono } from '../../maschere/maschera.ts';
import type { Maschera } from '../../maschere/maschera.ts';
import { curva, ellisse } from '../../nucleo/geometria.ts';

/** Vero dal momento in cui l'elemento si avvicina allo schermo. */
export function useVicino<T extends Element>(): [React.RefObject<T | null>, boolean] {
  const r = useRef<T>(null), [v, set] = useState(false);
  useEffect(() => { const e = r.current; if (!e || v) return; const o = new IntersectionObserver((x) => { if (x.some((y) => y.isIntersecting)) { set(true); o.disconnect(); } }, { rootMargin: '160px' }); o.observe(e); return () => o.disconnect(); }, [v]);
  return [r, v];
}

const memoria = new Map<string, { lato: number; url: string }>(), attesa: (() => void)[] = [];
let lavora = false;
/** Una anteprima per volta, lasciando respirare l'interfaccia. */
function incoda(f: () => void): void { attesa.push(f); if (!lavora) { lavora = true; const passo = (): void => { const t = performance.now(); while (attesa.length && performance.now() - t < 9) attesa.shift()!(); if (attesa.length) setTimeout(passo, 16); else lavora = false; }; setTimeout(passo, 16); } }
export const dimenticaAnteprime = (): void => memoria.clear();

/** Pagina minuscola che contiene solo gli elementi dati, centrati. */
export function paginaPer(el: readonly Elemento[], fondo: string, margine = 0.12, min = 240): Pagina {
  const vuoto = creaPagina({ w: 1440, h: 1080, sfondo: sfondoBase('colore', fondo) }), r = insieme(el.filter((e) => e.tipo !== 'overlay'), vuoto), m = Math.max(r.w, r.h) * margine + 10, w = Math.max(min, r.w + 2 * m), h = Math.max(min * 0.7, r.h + 2 * m);
  return { ...vuoto, w, h, elementi: el.map((e) => ({ ...e, x: e.x - r.x - r.w / 2 + w / 2, y: e.y - r.y - r.h / 2 + h / 2 })) };
}

let fintaMaschera: Maschera | null = null;
/** Sagoma d'esempio (un gatto seduto) per mostrare i contorni senza bisogno di una foto. */
function gatto(): Maschera {
  if (fintaMaschera) return fintaMaschera;
  const m = vuota(300, 300), P = (l: [number, number][]): void => riempiPoligono(m, curva(l.map(([x, y]) => ({ x: x * 3, y: y * 3 })), 8, true), true);
  P([[38, 92], [28, 74], [30, 54], [38, 42], [50, 38], [62, 44], [69, 58], [70, 76], [64, 92]]); riempiPoligono(m, ellisse(150, 100, 54, 47), true);
  for (const o of [[[33, 24], [34, 5], [47, 17]], [[67, 24], [66, 5], [53, 17]]]) riempiPoligono(m, o.map(([x, y]) => ({ x: x! * 3, y: y! * 3 })), true);
  P([[66, 90], [80, 88], [87, 76], [84, 62], [89, 60], [94, 76], [86, 94], [66, 97]]);
  fintaMaschera = m; return m;
}

export function paginaComponente(x: Componente, t: Tema, l: Lingua): Pagina {
  if (x.cornice) { const f = creaFoto({ x: 200, y: 170, w: 250, h: 190, cornice: corniceBase(x.cornice, { ...(x.cornice === 'nastro' ? { nastri: 4 } : {}), ...x.con }), segnaposto: '' }); return { ...creaPagina({ w: 400, h: 340, sfondo: sfondoBase('sfumatura', '#46538a', '#c98a72') }), elementi: [f] }; }
  const el = x.crea(t, l);
  // Un piccolo paesaggio disegnato: gli effetti si capiscono solo sopra qualcosa
  const paesaggio = (): Pagina => ({ ...creaPagina({ w: 800, h: 500, sfondo: sfondoBase('sfumatura', '#4a5f9c', '#e0a27a') }), elementi: [creaAdesivo(t, { disegno: 'sole', x: 590, y: 140, w: 150, h: 150, colore: '#fff3dc', riempi: '#ffdf9e', spessore: 5 }), creaAdesivo(t, { disegno: 'montagna', x: 260, y: 330, w: 520, h: 420, colore: '#1d2647', riempi: '#33406f', spessore: 5 }), creaAdesivo(t, { disegno: 'casa', x: 610, y: 385, w: 190, h: 190, colore: '#1d2647', riempi: '#f0e2cc', spessore: 6 })] });
  if (el.every((e) => e.tipo === 'overlay')) { const p = paesaggio(); return { ...p, elementi: [...p.elementi, ...el.map((e) => ({ ...e, x: 400, y: 250, ...(e.tipo === 'overlay' ? { intensita: e.effetto === 'dissolvenza' ? 60 : 78 } : {}) }))] }; }
  if (el[0]?.tipo === 'mirino') { const p = paesaggio(); return { ...p, elementi: [...p.elementi, { ...el[0], x: 400, y: 250, w: 740, h: 450, spessore: 6 }] }; }
  return paginaPer(el, x.chiaro ? '#cfc3ac' : '#2c3860', 0.1);
}
/** Miniatura di un contorno sulla sagoma d'esempio. */
export function paginaContorno(t: Tema, contorno: Tema['contorno']): Pagina {
  const l = contorno.stile === 'cerchi' || contorno.stile === 'cerchio' ? 290 : 400 /* i cerchi stanno larghi */, f = creaFoto({ x: 200, y: 200, w: l, h: l, risorsa: null, origine: { w: 300, h: 300 }, segnaposto: '' }), s = creaSoggetto(t, f.id, { maschera: 'maschera-esempio', riquadro: { x: 0.28, y: 0.05, w: 0.6, h: 0.92 }, contorno });
  return { ...creaPagina({ w: 400, h: 400, sfondo: sfondoBase('colore', '#2c3860') }), elementi: [{ ...f, visibile: false }, s] };
}

/** Come si presenta un tema: un nome, due azioni e un biglietto. */
export const paginaTema = (t: Tema): Pagina => { const p = creaPagina({ w: 700, h: 340, sfondo: sfondoBase('sfumatura', '#35406f', '#8c6a78') }); return { ...p, elementi: [creaEtichetta(t, { testo: 'Marta', x: 150, y: 70, punta: { x: 60, y: 90 } }), creaPrompt(t, { chiavi: ['guarda', 'parla'], lingua: linguaApp(), x: 440, y: 130 }), creaNota(t, { testo: 'da ricordare', x: 210, y: 262, w: 340, h: 84, stile: stileDiario(t, 40) })] }; };
/** Una foto con le sole regolazioni di un'atmosfera. */
export const paginaPreset = (f: ElFoto, v: Partial<Regolazioni>): Pagina => { const r = f.w / f.h, w = r >= 1 ? 480 : 480 * r, h = w / r; return { ...creaPagina({ w, h, sfondo: sfondoBase('colore', '#1b2442') }), elementi: [{ ...f, x: w / 2, y: h / 2, w, h, rot: 0, scala: 1, cornice: { ...f.cornice, tipo: 'nessuna', nastri: 0, didascalia: '' }, regolazioni: regolazioniBase(v) }] }; };

/** Disegna una pagina in un'immagine grande quanto il posto che ha (mai meno di «lato»), passando dalla memoria se c'è una chiave. */
export function Anteprima({ pagina, chiave, lato: minimo = 220, alt, className, forma }: { pagina: () => Pagina; chiave: string; lato?: number; alt: string; className?: string; /** Larghezza su altezza: tiene il posto mentre si disegna */ forma?: number }): ReactElement {
  const [r, vicino] = useVicino<HTMLSpanElement>(), [posto, setPosto] = useState(0), lato = Math.max(minimo, posto), [url, set] = useState<string | null>(() => memoria.get(chiave)?.url ?? null), [giro, rifai] = useState(0), k = useRef('');
  // Sugli schermi grandi le schede si allargano: il disegno si rifà alla misura giusta, a scatti di 120 pixel e solo per crescere
  useEffect(() => { const e = r.current; if (!e || !vicino) return; const o = new ResizeObserver(([x]) => { const w = x!.contentRect.width; if (w) setPosto((p) => Math.max(p, Math.min(1200, Math.ceil(w / 120) * 120))); }); o.observe(e); return () => o.disconnect(); }, [r, vicino]);
  useEffect(() => {
    if (!vicino || !posto) return;
    const pronta = memoria.get(chiave); if (pronta && pronta.lato >= lato) { set(pronta.url); return; }
    let vivo = true, completa = true; k.current = chiave;
    const p = pagina();
    void assicuraFont([p]).then(() => incoda(() => {
      if (!vivo) return;
      try {
        const z = (lato * Math.min(2, devicePixelRatio || 1)) / Math.max(p.w, p.h), q = creaTela(p.w * z, p.h * z);
        disegnaPagina(q.g, p, { k: z, finale: true, attende: () => { completa = false; }, risorse: { immagine: (id) => { const i = perEditor.immagine(id); if (id && !i) completa = false; return i; }, maschera: (id) => { if (id === 'maschera-esempio') return gatto(); const m = perEditor.maschera(id); if (id && !m) completa = false; return m; } } });
        const u = q.tela.toDataURL('image/webp', 0.86); q.tela.width = 0;
        if (completa) { memoria.set(chiave, { lato, url: u }); if (memoria.size > 500) memoria.delete(memoria.keys().next().value!); }
        set(u);
      } catch { /* resta il riquadro vuoto */ }
    }));
    const via = quandoPronta(() => { if (!completa) { via(); rifai((n) => n + 1); } });
    return () => { vivo = false; via(); };
  }, [chiave, vicino, posto, giro]); // eslint-disable-line react-hooks/exhaustive-deps -- la pagina dipende solo dalla chiave
  return <span ref={r} className={`anteprima ${className ?? ''}`} style={forma ? { '--forma': forma } as CSSProperties : undefined}>{url && <img src={url} alt={alt} draggable={false} />}</span>;
}

export const AnteprimaComponente = ({ x, t, lingua, lato = 150 }: { x: Componente; t: Tema; lingua: Lingua; lato?: number }): ReactElement => <Anteprima chiave={`comp|${x.chiave}|${t.id}|${x.gruppo === 'azioni' ? lingua : ''}|${lato}|${t.id.length > 12 ? JSON.stringify(t).length : ''}`} pagina={() => paginaComponente(x, t, lingua)} lato={lato} alt="" />;
/** Miniatura di una pagina di progetto. La chiave cambia quando la pagina cambia davvero. */
const chiavi = new WeakMap<Pagina, string>(); let conta = 0;
export function AnteprimaPagina({ p, lato = 200, alt }: { p: Pagina; lato?: number; alt: string }): ReactElement { let k = chiavi.get(p); if (!k) { k = `pag|${++conta}`; chiavi.set(p, k); } return <Anteprima chiave={`${k}|${lato}`} pagina={() => p} lato={lato} alt={alt} forma={p.w / p.h} />; }
