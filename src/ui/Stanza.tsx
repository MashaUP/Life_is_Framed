// La Home è una scena esplorabile fatta con il motore dell'app: passando su un oggetto compaiono contorno, nome e azioni, e l'azione apre l'area.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { perEditor, quandoPronta } from '../dati/risorse.ts';
import { azioneSotto, sullaPagina, sullaSagoma } from '../disegno/misure.ts';
import { disegnaPagina } from '../disegno/pagina.ts';
import { assicuraFont } from '../esporta/rendi.ts';
import { cambia, componiInterazione, nomeDi, risistema, soggetti } from '../modelli/operazioni.ts';
import { ritaglioPer } from '../modelli/pagine.ts';
import { riquadroMaschera } from '../maschere/maschera.ts';
import { contiene, limita } from '../nucleo/geometria.ts';
import { nuovoId } from '../nucleo/id.ts';
import type { ElPrompt, ElSoggetto, Pagina, Punto, Tema } from '../nucleo/tipi.ts';
import { creaFoto, creaPagina, creaSoggetto, temaDi } from '../nucleo/valori.ts';
import { conMovimento, corpo as corpoTesto, usePreferenze, useSchermo, useStabile, useTemi } from './usa.ts';
import { linguaApp } from '../nucleo/lingue.ts';
import { useTieni } from './puntatore.ts';

export interface Oggetto { chiave: string; nome: string; azioni: readonly { testo: string; fai: () => void }[]; /** Centro delle azioni, in frazioni della foto orizzontale o verticale; senza, il posto lo sceglie l'app. */ posto?: { o?: readonly [number, number]; v?: readonly [number, number] } }
const LETTERE = [['A'], ['X', 'B'], ['Y', 'X', 'B']];

export function Stanza({ oggetti, children }: { oggetti: readonly Oggetto[]; children: ReactElement }): ReactElement {
  const alto = useSchermo('(max-width: 820px)'), verso = alto ? 'v' : 'o', pref = usePreferenze(), miei = useTemi(), muove = conMovimento(), tema: Tema = useMemo(() => temaDi(pref.tema, miei), [pref.tema, miei]), r = useRef<HTMLDivElement>(null), sotto = useRef<HTMLCanvasElement>(null), sopra = useRef<HTMLCanvasElement>(null);
  const [misura, setMisura] = useState({ w: 0, h: 0 }), [attivo, setAttivo] = useState<string | null>(oggetti[0]?.chiave ?? null) /* il primo oggetto è già acceso: si capisce che la stanza si esplora */, [scelta, setScelta] = useState(0), [pronta, setPronta] = useState<Pagina | null>(null), t0 = useRef(performance.now());
  useEffect(() => { const o = new ResizeObserver(([e]) => { const c = e!.contentRect; setMisura({ w: Math.round(c.width), h: Math.round(c.height) }); }); o.observe(r.current!); return () => o.disconnect(); }, []);

  /** Compone la scena alle proporzioni del riquadro. Le maschere vengono dalla scena 3D, quindi i contorni sono esatti. */
  const monta = useStabile((): void => {
    if (misura.w < 40) return;
    const FW = alto ? 1080 : 2100, FH = alto ? 1240 : 1000, h = 1080, w = Math.round((h * misura.w) / misura.h), corto = Math.min(w, h), k = 1080 / corto, W = Math.round(w * k), H = Math.round(h * k), foto = creaFoto({ risorsa: `demo:scrivania-${verso}`, origine: { w: FW, h: FH }, x: W / 2, y: H / 2, w: W, h: H, principale: true, bloccato: true, ritaglio: ritaglioPer(FW, FH, W, H, alto ? 0.5 : 0.62, alto ? 1 : 0.62) });
    let p: Pagina = creaPagina({ w: W, h: H, elementi: [foto] });
    for (const o of oggetti) { const id = `demo:maschera-${verso}-${o.chiave}`, m = perEditor.maschera(id); if (!m) continue; const q = riquadroMaschera(m); if (q) p = { ...p, elementi: [...p.elementi, { ...creaSoggetto(tema, foto.id, { nome: o.nome, maschera: id, riquadro: q.riquadro, contorno: { ...tema.contorno, animato: muove, spessore: tema.contorno.spessore * (alto ? 1.3 : 1) } }), id: o.chiave }] }; }
    const ombra = { attiva: true, colore: '#0a1026', dx: 0, dy: 2, sfoca: 16 }, corpo = Math.max(30, Math.min(62, (17 * corpoTesto() * W) / misura.w)); // sui telefoni il testo resta leggibile, sui monitor grandi cresce con il resto
    for (const o of oggetti) {
      const s = p.elementi.find((e): e is ElSoggetto => e.id === o.chiave && e.tipo === 'soggetto'); if (!s) continue;
      // Gli altri oggetti fanno da ostacolo: le scritte stanno dove si leggono
      const l = LETTERE[o.azioni.length - 1] ?? LETTERE[2]!, solo = { ...p, elementi: p.elementi.filter((e) => e === foto || e.tipo === 'soggetto') };
      let n = componiInterazione(solo, s.id, { nome: o.nome, azioni: o.azioni.map((x, i) => ({ id: nuovoId(), glifo: { genere: 'lettera', valore: l[i]! }, testo: x.testo, verbo: null, icona: null })) }, { tema, lingua: linguaApp(), dentro: sullaSagoma(p, s, perEditor.maschera(s.maschera)), misura: sullaPagina });
      n = cambia(n, n.elementi.map((e) => e.id), (e) => (e.tipo === 'etichetta' ? { ...e, stile: { ...e.stile, corpo: corpo * 1.12, ombra } } : e.tipo === 'prompt' ? { ...e, testo: { ...e.testo, corpo, ombra }, glifo: { ...e.glifo, dimensione: corpo * 1.5 } } : e));
      const regole = { tema, lingua: linguaApp(), misura: sullaPagina, dentroDi: (x: ElSoggetto) => sullaSagoma(p, x, perEditor.maschera(x.maschera)) };
      n = risistema(n, regole, true); // le misure sono cambiate: si ridispone
      const qui = o.posto?.[verso], az = n.elementi.find((e) => e.tipo === 'prompt' && e.soggetto === s.id);
      if (qui && az) {
        const m = sullaPagina({ ...az, x: 0, y: 0 }, n), r = foto.ritaglio, x = limita(((qui[0] - r.x) / r.w) * W, m.w / 2 + 20, W - m.w / 2 - 20), y = limita(((qui[1] - r.y) / r.h) * H, m.h / 2 + 14, H - m.h / 2 - 14);
        // Le azioni adesso stanno ferme lì: il nome, se finiva nello stesso posto, si sposta
        n = risistema(cambia(n, [az.id], (e) => ({ ...e, disposto: false, x: x - m.x - m.w / 2, y: y - m.y - m.h / 2 })), regole);
      }
      p = { ...p, elementi: [...p.elementi, ...n.elementi.filter((e) => e.soggetto === s.id)] };
    }
    setPronta(p); (window as { __lifStanza?: unknown }).__lifStanza = { pagina: p, misura: sullaPagina }; // appiglio per le prove automatiche
  });
  useEffect(() => { monta(); return quandoPronta(monta); }, [misura, verso, tema, monta, oggetti]);

  // La foto si disegna una volta sola; sopra, solo l'oggetto indicato.
  useEffect(() => { const t = sotto.current; if (!t || !pronta || misura.w < 40) return; const q = Math.min(2, devicePixelRatio || 1); t.width = Math.round(misura.w * q); t.height = Math.round(misura.h * q); disegnaPagina(t.getContext('2d')!, pronta, { k: t.width / pronta.w, risorse: perEditor, finale: true, solo: (e) => e.tipo === 'foto' }); }, [pronta, misura]);
  const disegna = useCallback((): void => { const t = sopra.current; if (!t || !pronta) return; const q = Math.min(2, devicePixelRatio || 1), w = Math.round(misura.w * q), h = Math.round(misura.h * q); if (t.width !== w || t.height !== h) { t.width = w; t.height = h; } const g = t.getContext('2d')!; g.clearRect(0, 0, w, h); if (!attivo) return; const p = { ...pronta, elementi: pronta.elementi.map((e) => (e.tipo === 'prompt' && e.soggetto === attivo && e.azioni.length > 1 ? { ...e, attiva: scelta } : e)) }; disegnaPagina(g, p, { k: w / p.w, risorse: perEditor, finale: true, senzaSfondo: true, animato: muove, tempo: (performance.now() - t0.current) / 1000, solo: (e) => e.id === attivo || e.soggetto === attivo }); }, [pronta, misura, attivo, scelta, muove]);
  useEffect(() => { if (pronta) void assicuraFont([pronta]).then(disegna); disegna(); if (!attivo || !muove) return; let id = 0, u = 0; const giro = (t: number): void => { if (t - u > 110) { u = t; disegna(); } id = requestAnimationFrame(giro); }; id = requestAnimationFrame(giro); return () => cancelAnimationFrame(id); }, [disegna, attivo, pronta, muove]);

  const punto = (e: { clientX: number; clientY: number }): Punto => { const c = sopra.current!.getBoundingClientRect(), k = pronta ? pronta.w / c.width : 1; return { x: (e.clientX - c.left) * k, y: (e.clientY - c.top) * k }; }, tieni = useTieni((chi) => { setAttivo(chi); setScelta(0); });
  const dove = (e: { clientX: number; clientY: number }): { chi: string | null; azione: number } => {
    if (!pronta) return { chi: null, azione: 0 }; const q = punto(e);
    if (attivo) {
      const a = pronta.elementi.find((x): x is ElPrompt => x.tipo === 'prompt' && x.soggetto === attivo), i = a ? azioneSotto(a, q, 16) : -1; if (i >= 0) return { chi: attivo, azione: i };
      const n = nomeDi(pronta, soggetti(pronta).find((x) => x.id === attivo)!); if (n && contiene(sullaPagina({ ...n, frecciaVisibile: false }, pronta), q)) return { chi: attivo, azione: 0 };
    }
    // Un po' di tolleranza: gli oggetti piccoli si toccano bene anche con il dito
    for (const d of [0, 14, 30]) for (const [dx, dy] of d ? [[d, 0], [-d, 0], [0, d], [0, -d]] : [[0, 0]]) { const s = soggetti(pronta).find((x) => sullaSagoma(pronta, x, perEditor.maschera(x.maschera))({ x: q.x + dx!, y: q.y + dy! })); if (s) return { chi: s.id, azione: 0 }; }
    return { chi: null, azione: 0 };
  };
  /** Con il mouse l'ultimo oggetto indicato resta acceso: così si arriva con calma alle sue azioni. */
  const muovi = (e: { clientX: number; clientY: number; currentTarget: HTMLElement }): void => { const d = dove(e), a = pronta?.elementi.find((x) => x.tipo === 'prompt' && x.soggetto === attivo); e.currentTarget.style.cursor = d.chi ? 'pointer' : 'default'; tieni(d.chi, attivo, punto(e), a && pronta ? sullaPagina(a, pronta) : null); if (d.chi === attivo && d.azione !== scelta) setScelta(d.azione); };
  const fai = (chi: string, i: number): void => oggetti.find((o) => o.chiave === chi)?.azioni[i]?.fai();
  return (
    <section className="stanza" aria-label="La tua scrivania">
      <div ref={r} className="veduta">
      <canvas ref={sotto} aria-hidden="true" />
      <canvas ref={sopra} aria-hidden="true" onPointerMove={(e) => { if (e.pointerType !== 'touch') muovi(e); }} onClick={(e) => { const d = dove(e), dito = (e.nativeEvent as PointerEvent).pointerType === 'touch'; if (!d.chi) { if (dito) setAttivo(null); return; } if (dito && d.chi !== attivo) { setAttivo(d.chi); setScelta(0); return; } fai(d.chi, d.azione); }} />
      <ul className="stanza-voci">{oggetti.map((o) => <li key={o.chiave}>{o.azioni.map((a, i) => <button key={a.testo} type="button" onFocus={() => { setAttivo(o.chiave); setScelta(i); }} onClick={a.fai}>{o.nome}: {a.testo}</button>)}</li>)}</ul>
      </div>
      {children}
    </section>
  );
}

