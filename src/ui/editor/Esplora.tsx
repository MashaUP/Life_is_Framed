// A tutto schermo: la scena come in un gioco. Si passa sui soggetti per scoprirli, oppure si guarda la storia con le sue transizioni.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as KeyDi, type ReactElement } from 'react';
import { ChevronLeft, ChevronRight, Hand, Pause, Play, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import { perEditor, quandoPronta } from '../../dati/risorse.ts';
import { azioneSotto, opzioneSotto, sullaPagina, sullaSagoma } from '../../disegno/misure.ts';
import { disegnaPagina } from '../../disegno/pagina.ts';
import { bivio } from '../../esporta/sequenza.ts';
import { azioniDi, nomeDi, soggetti } from '../../modelli/operazioni.ts';
import { contieni } from '../../nucleo/geometria.ts';
import type { Id, Pagina, Progetto, Punto } from '../../nucleo/tipi.ts';
import { nativo } from '../../servizi/piattaforma.ts';
import { useTieni } from '../puntatore.ts';
import { conMovimento, useStabile } from '../usa.ts';
import { Cinema } from './cinema.ts';

export function Esplora({ progetto, indice, chiudi, storia }: { progetto: Progetto; indice: number; chiudi: () => void; /** Parte dalla storia invece che dalla singola scena. */ storia?: boolean }): ReactElement {
  const una = progetto.pagine[indice]!, esplorabile = soggetti(una).some((s) => s.maschera), [modo, setModo] = useState<'storia' | 'esplora'>(storia || !esplorabile ? 'storia' : 'esplora'), r = useRef<HTMLDivElement>(null);
  useEffect(() => { const e = r.current, da = document.activeElement as HTMLElement | null; e?.focus(); if (!nativo /* nell'app Android lo schermo è già tutto suo */ && e?.requestFullscreen && matchMedia('(pointer: coarse)').matches) void e.requestFullscreen().catch(() => {}); return () => { if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}); if (da?.isConnected) da.focus({ preventScroll: true }); }; }, []);
  // Il fuoco resta qui dentro: dopo l'ultimo comando si torna alla scena, prima del primo pure
  const tasto = (e: KeyDi<HTMLDivElement>): void => {
    if (e.key === 'Escape') { e.preventDefault(); chiudi(); return; } if (e.key !== 'Tab') return;
    const l = [...r.current!.querySelectorAll<HTMLElement>('button:not(:disabled)')], ora = document.activeElement;
    if (e.shiftKey ? ora === l[0] : ora === l.at(-1)) { e.preventDefault(); r.current!.focus(); } else if (e.shiftKey && ora === r.current) { e.preventDefault(); l.at(-1)?.focus(); }
  };
  // Tasto indietro del telefono: chiude l'anteprima, non l'editor
  const indietro = useStabile((e: Event): void => { e.preventDefault(); chiudi(); });
  useEffect(() => { document.addEventListener('indietro', indietro); return () => document.removeEventListener('indietro', indietro); }, [indietro]);
  return (
    <div ref={r} className="a-tutto-schermo" role="dialog" aria-modal="true" aria-label="Anteprima" tabIndex={-1} onKeyDown={tasto}>
      {modo === 'esplora' ? <Scena p={una} /> : <Proiezione progetto={progetto} da={indice} />}
      <div className="comandi-alti">{esplorabile && <div className="scelte"><button type="button" aria-pressed={modo === 'esplora'} onClick={() => setModo('esplora')}><Hand size={15} />Esplora</button><button type="button" aria-pressed={modo === 'storia'} onClick={() => setModo('storia')}><Play size={15} />Guarda</button></div>}<button type="button" className="pi" aria-label="Chiudi l’anteprima" onClick={chiudi}><X size={22} /></button></div>
    </div>
  );
}

export function useTela(disegna: (g: CanvasRenderingContext2D, w: number, h: number) => void): [React.RefObject<HTMLCanvasElement | null>, () => void] {
  const r = useRef<HTMLCanvasElement>(null), f = useStabile(disegna), fai = useStabile(() => { const t = r.current; if (!t) return; const q = Math.min(2, devicePixelRatio || 1), w = Math.round(t.clientWidth * q), h = Math.round(t.clientHeight * q); if (w < 2) return; if (t.width !== w || t.height !== h) { t.width = w; t.height = h; } f(t.getContext('2d')!, w, h); });
  useEffect(() => { fai(); const o = new ResizeObserver(() => fai()), via = quandoPronta(() => fai()); if (r.current) o.observe(r.current); return () => { o.disconnect(); via(); }; }, [fai]);
  return [r, fai];
}

/** Scena esplorabile: ogni soggetto compare quando ci si passa sopra, con mouse, dita o tastiera. */
function Scena({ p }: { p: Pagina }): ReactElement {
  const l = useMemo(() => soggetti(p).filter((s) => s.maschera), [p]), [attivo, setAttivo] = useState<Id | null>(null), [visti, setVisti] = useState<ReadonlySet<Id>>(new Set()), [parla, setParla] = useState<string | null>(null), [scelta, setScelta] = useState(0), box = useRef({ x: 0, y: 0, k: 1 }), t0 = useRef(performance.now());
  const a = l.find((s) => s.id === attivo), pr = a ? azioniDi(p, a) : undefined;
  const [tela, fai] = useTela((g, w, h) => {
    const r = contieni(p.w, p.h, w, h), k = r.w / p.w; box.current = { x: r.x, y: r.y, k };
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#05070f'; g.fillRect(0, 0, w, h); g.translate(Math.round(r.x), Math.round(r.y));
    const q = pr ? { ...p, elementi: p.elementi.map((e) => (e.id === pr.id ? { ...pr, attiva: Math.min(scelta, pr.azioni.length - 1) } : e)) } : p;
    disegnaPagina(g, q, { k, risorse: perEditor, animato: conMovimento(), tempo: (performance.now() - t0.current) / 1000, finale: true, solo: (e) => (e.tipo === 'soggetto' ? e.id === attivo : e.id === pr?.id && parla ? false /* mentre si legge, le azioni si fanno da parte */ : e.soggetto ? e.soggetto === attivo || !l.some((s) => s.id === e.soggetto) : true) });
  });
  useEffect(() => { let id = 0, u = 0; const giro = (t: number): void => { if (t - u > 60) { u = t; fai(); } id = requestAnimationFrame(giro); }; id = requestAnimationFrame(giro); return () => cancelAnimationFrame(id); }, [fai]);
  const punto = (e: { clientX: number; clientY: number }): Punto => { const t = tela.current!, c = t.getBoundingClientRect(), q = t.width / c.width, b = box.current; return { x: ((e.clientX - c.left) * q - b.x) / b.k, y: ((e.clientY - c.top) * q - b.y) / b.k }; }, tieni = useTieni((chi) => { setAttivo(chi); setScelta(0); setParla(null); });
  const dove = (e: { clientX: number; clientY: number }): { chi: Id | null; azione: number } => {
    const u = punto(e);
    const i = pr && !parla ? azioneSotto(pr, u, 16) : -1; if (i >= 0) return { chi: attivo, azione: i };
    return { chi: [...l].reverse().find((s) => sullaSagoma(p, s, perEditor.maschera(s.maschera))(u))?.id ?? null, azione: 0 };
  };
  const agisci = (id: Id | null, quale = scelta): void => { const s = l.find((x) => x.id === id); if (!s) { setParla(null); return; } setVisti(new Set([...visti, s.id])); const az = azioniDi(p, s)?.azioni[quale]; setParla(s.descrizione || (az ? `${s.nome}: ${az.testo.toLowerCase()}.` : `${s.nome}.`)); };
  const passa = (d: number): void => { if (!l.length) return; const i = l.findIndex((s) => s.id === attivo), n = i < 0 ? (d > 0 ? 0 : l.length - 1) : (i + d + l.length) % l.length; setAttivo(l[n]!.id); setScelta(0); setParla(null); };
  const tasto = useStabile((e: KeyboardEvent): void => {
    const comando = !!(e.target as HTMLElement).closest?.('button'); if (comando && (e.key === 'Enter' || e.key === ' ')) return;
    // Tab passa da un soggetto all'altro; dopo l'ultimo si arriva ai comandi
    if (e.key === 'Tab') { const i = l.findIndex((s) => s.id === attivo), d = e.shiftKey ? -1 : 1; if (comando || !l.length) return; if (i >= 0 && !l[i + d]) { setAttivo(null); return; } e.preventDefault(); e.stopPropagation(); passa(d); return; }
    if (e.key === 'ArrowRight') { e.preventDefault(); passa(1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); passa(-1); } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && pr) { e.preventDefault(); setScelta((scelta + (e.key === 'ArrowDown' ? 1 : -1) + pr.azioni.length) % pr.azioni.length); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); agisci(attivo); } else { const i = pr?.azioni.findIndex((z) => z.glifo.valore.toLowerCase() === e.key.toLowerCase()) ?? -1; if (i >= 0) { setScelta(i); agisci(attivo, i); } }
  });
  useEffect(() => { document.addEventListener('keydown', tasto, true); return () => document.removeEventListener('keydown', tasto, true); }, [tasto]);
  const nome = a ? nomeDi(p, a)?.testo ?? a.nome : '';
  return (
    <>
      <canvas ref={tela} className="tela-piena" onPointerMove={(e) => { if (e.pointerType === 'touch') return; const d = dove(e); e.currentTarget.style.cursor = d.chi ? 'pointer' : 'default'; tieni(d.chi, attivo, punto(e), pr ? sullaPagina(pr, p) : null); if (d.chi === attivo && d.azione !== scelta) setScelta(d.azione); }} onClick={(e) => { const d = dove(e); if (parla && d.chi === attivo) { setParla(null); return; } if (d.chi !== attivo) setAttivo(d.chi); setScelta(d.azione); agisci(d.chi, d.azione); }} />
      <p className="nascosto" aria-live="polite">{nome ? `${nome}. ${pr?.azioni.map((x) => x.testo).join(', ') ?? ''}` : ''} {parla ?? ''}</p>
      {parla && <p className="voce-scena">{parla}</p>}
      <p className="conta-visti">{visti.size < l.length ? `${visti.size} di ${l.length} scoperti` : 'Hai scoperto tutto'}</p>
    </>
  );
}

/** Le scene una dopo l'altra, con passaggi, battute, animazioni e suoni. Davanti a una scelta che porta altrove, la storia aspetta. */
function Proiezione({ progetto, da }: { progetto: Progetto; da: number }): ReactElement {
  const [, ridisegna] = useState(0), dillo = useStabile(() => ridisegna((x) => x + 1)), [c] = useState(() => new Cinema(progetto, { bivi: true, giro: true, cambiato: dillo })), box = useRef({ x: 0, y: 0, k: 1 });
  const [tela, fai] = useTela((g, w, h) => { c.disegna(g, w, h); const p = c.scene[c.indice]!.pagina, r = contieni(p.w, p.h, w, h); box.current = { x: r.x, y: r.y, k: r.w / p.w }; });
  useEffect(() => { c.vai(c.scene[da]?.inizio ?? 0); if (conMovimento()) c.parti(); return () => c.chiudi(); }, [c, da]);
  useEffect(() => { c.aggiorna(progetto); }, [c, progetto]);
  useEffect(() => { const via = (): void => { if (document.hidden) c.ferma(); }; document.addEventListener('visibilitychange', via); return () => { document.removeEventListener('visibilitychange', via); }; }, [c]);
  useEffect(() => { let id = 0, u = performance.now(), detto = 0; const giro = (n: number): void => { const dt = n - u; if (dt > 30) { u = n; if (c.suona) { c.passo(dt / 1000); fai(); if (n - detto > 90) { detto = n; dillo(); } } } id = requestAnimationFrame(giro); }; id = requestAnimationFrame(giro); return () => cancelAnimationFrame(id); }, [c, fai, dillo]);
  const { scene, attesa } = c, i = c.indice, sc = attesa === null ? undefined : bivio(scene[attesa]!.pagina), vai = (x: number): void => { c.vai(x); fai(); }, salta = (d: number): void => vai(scene[(i + d + scene.length) % scene.length]!.inizio), alterna = (): void => { if (c.suona) c.ferma(); else c.parti(); fai(); };
  const accendi = (k: number): void => { if (c.accendi(k)) { fai(); dillo(); } }, scegli = (k: number): void => { c.scegli(k); fai(); };
  const sotto = (e: { clientX: number; clientY: number }): number => { const t = tela.current!, q = t.getBoundingClientRect(), z = t.width / q.width, b = box.current; return sc ? opzioneSotto(sc, { x: ((e.clientX - q.left) * z - b.x) / b.k, y: ((e.clientY - q.top) * z - b.y) / b.k }) : -1; };
  const tasto = useStabile((e: KeyboardEvent): void => {
    const comando = !!(e.target as HTMLElement).closest?.('button');
    if (sc && !comando) { const n = sc.opzioni.length, k = sc.opzioni.findIndex((o) => o.glifo?.valore.toLowerCase() === e.key.toLowerCase()); if (k >= 0) { e.preventDefault(); scegli(k); return; } if (['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(e.key)) { e.preventDefault(); accendi((c.accesa + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : c.accesa < 0 ? n : n - 1)) % n); return; } if ((e.key === 'Enter' || e.key === ' ') && c.accesa >= 0) { e.preventDefault(); scegli(c.accesa); return; } }
    if (e.key === ' ' && !comando) { e.preventDefault(); alterna(); } else if (e.key === 'ArrowRight') salta(1); else if (e.key === 'ArrowLeft') salta(-1);
  });
  useEffect(() => { document.addEventListener('keydown', tasto); return () => document.removeEventListener('keydown', tasto); }, [tasto]);
  return (
    <>
      <canvas ref={tela} className="tela-piena" style={sc ? { cursor: c.accesa >= 0 ? 'pointer' : 'default' } : undefined} onPointerMove={(e) => { if (sc && e.pointerType !== 'touch') accendi(sotto(e)); }} onClick={(e) => { if (sc) { const k = sotto(e); if (k >= 0) scegli(k); } else alterna(); }} />
      {sc && <div className="nascosto" role="group" aria-label={sc.domanda || 'Che cosa scegli?'}>{sc.opzioni.map((o, k) => <button key={o.id} type="button" onFocus={() => accendi(k)} onClick={() => scegli(k)}>{o.testo}</button>)}</div>}
      {sc && <p className="conta-visti" role="status">Scegli per andare avanti</p>}
      {c.finita && scene.length > 1 && <div className="fine-storia"><button type="button" className="p primo" onClick={() => { c.vai(0); c.parti(); }}><RotateCcw size={17} />Ricomincia</button></div>}
      <div className="comandi-bassi">
        <button type="button" className="pi" aria-label={c.suona ? 'Pausa' : 'Riproduci'} onClick={alterna}>{c.suona ? <Pause size={20} /> : <Play size={20} />}</button>
        {c.haSuoni && <button type="button" className="pi" aria-label={c.muta ? 'Rimetti l’audio' : 'Togli l’audio'} aria-pressed={c.muta} onClick={() => c.silenzia(!c.muta)}>{c.muta ? <VolumeX size={20} /> : <Volume2 size={20} />}</button>}
        {scene.length > 1 && <><button type="button" className="pi" aria-label="Scena precedente" onClick={() => salta(-1)}><ChevronLeft size={20} /></button>
          <div className="tempo" role="group" aria-label="Scene">{scene.map((s, n) => <button key={s.pagina.id} type="button" className={s.pagina.capitolo && n ? 'capo' : undefined} style={{ flexGrow: s.durata }} title={s.pagina.capitolo?.titolo || undefined} aria-label={`Vai a «${s.pagina.nome}»`} aria-current={n === i ? 'true' : undefined} onClick={() => vai(s.inizio)}><i style={{ width: `${n < i ? 100 : n > i ? 0 : Math.min(100, ((c.t - s.inizio) / s.durata) * 100)}%` }} /></button>)}</div>
          <button type="button" className="pi" aria-label="Scena successiva" onClick={() => salta(1)}><ChevronRight size={20} /></button></>}
      </div>
    </>
  );
}
