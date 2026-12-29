// A tutto schermo: la scena come in un gioco. Si passa sui soggetti per scoprirli, oppure si guarda la storia con le sue transizioni.
import { createContext, useContext, useEffect, useMemo, useRef, useState, type KeyboardEvent as KeyDi, type PointerEvent as PuntaDi, type ReactElement } from 'react';
import { ChevronLeft, ChevronRight, Gamepad2, Hand, Pause, Play, Presentation, RectangleHorizontal, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import { perEditor, quandoPronta } from '../../dati/risorse.ts';
import { azioneSotto, opzioneSotto, sullaPagina, sullaSagoma } from '../../disegno/misure.ts';
import { disegnaPagina } from '../../disegno/pagina.ts';
import { bivio } from '../../esporta/sequenza.ts';
import { azioniDi, nomeDi, soggetti } from '../../modelli/operazioni.ts';
import { contieni } from '../../nucleo/geometria.ts';
import { t } from '../../nucleo/lingue.ts';
import type { Elemento, Id, Pagina, Progetto, Punto } from '../../nucleo/tipi.ts';
import { puoRestareAcceso, tieniAcceso } from '../../servizi/acceso.ts';
import { nativo } from '../../servizi/piattaforma.ts';
import { avvisa, conferma, PostoAvvisi } from '../avvisi.tsx';
import { tastoDi, useController, vestito, type Marca, type TastoPad } from '../controller.ts';
import { FERMO, VELOCE, zittisciClic } from '../gesti.ts';
import { segnaVista } from '../guide/stato.ts';
import { useTieni } from '../puntatore.ts';
import { fruscio } from '../suonini.ts';
import { vibra } from '../tatto.ts';
import { conMovimento, usePreferenze, useStabile } from '../usa.ts';
import { Cinema } from './cinema.ts';
import { disegnaPiani, permessoInclinazione, useProfondita } from './profondita.ts';
import './schermo.css';

/** Vero quando si è girato il disegno, perché lo schermo non si lascia girare: i tocchi vanno riportati al loro verso. */
const CtxGirata = createContext(false);
/** Il punto toccato in pixel dell'elemento, anche quando tutto è girato di lato. */
const locale = (e: HTMLElement, q: { clientX: number; clientY: number }, girata: boolean): Punto => { const c = e.getBoundingClientRect(); return girata ? { x: q.clientY - c.top, y: c.right - q.clientX } : { x: q.clientX - c.left, y: q.clientY - c.top }; };
/** Quante volte più grande si vedrebbe la scena girando lo schermo. */
const guadagno = (p: Pagina): number => { const con = (w: number, h: number): number => Math.min(w / p.w, h / p.h); return con(innerHeight, innerWidth) / con(innerWidth, innerHeight); };
/** C'è chi dice di sì e poi non gira lo schermo: si aspetta di vederlo, per poco. */
const siGira = async (verso: 'landscape' | 'portrait'): Promise<boolean> => { const m = matchMedia(`(orientation: ${verso})`); for (let i = 0; i < 8 && !m.matches; i++) await new Promise((r) => setTimeout(r, 90)); return m.matches; };
let detto = false;
/** Finché serve, lo schermo non si spegne. Dove il browser non lo permette lo si dice una volta sola. */
export function useSchermoAcceso(si: boolean): void { useEffect(() => { if (!si) return; if (!puoRestareAcceso() && !detto) { detto = true; avvisa('Qui lo schermo può spegnersi da solo: se la storia è lunga, allunga il tempo nelle impostazioni del dispositivo.', { dura: 9000 }); } return tieniAcceso(); }, [si]); }

export function Esplora({ progetto, indice, chiudi, storia }: { progetto: Progetto; indice: number; chiudi: () => void; /** Parte dalla storia invece che dalla singola scena. */ storia?: boolean }): ReactElement {
  const una = progetto.pagine[indice]!, esplorabile = soggetti(una).some((s) => s.maschera), [modo, setModo] = useState<'storia' | 'esplora'>(storia || !esplorabile ? 'storia' : 'esplora'), r = useRef<HTMLDivElement>(null), [girata, setGirata] = useState(false), [bloccata, setBloccata] = useState(false), [racconta, setRacconta] = useState(false), [vale, setVale] = useState(() => guadagno(una) > 1.2), { profondita } = usePreferenze(), chiede = useRef(false);
  useEffect(() => { const e = r.current, da = document.activeElement as HTMLElement | null; e?.focus(); if (!nativo /* nell'app Android lo schermo è già tutto suo */ && e?.requestFullscreen && matchMedia('(pointer: coarse)').matches) void e.requestFullscreen().catch(() => {}); return () => { if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}); if (da?.isConnected) da.focus({ preventScroll: true }); }; }, []);
  useEffect(() => { const f = (): void => setVale(guadagno(una) > 1.2); f(); addEventListener('resize', f); return () => removeEventListener('resize', f); }, [una]);
  useEffect(() => () => { try { screen.orientation.unlock(); } catch { /* non era bloccata */ } }, []);
  // Dove il sistema lo permette si gira lo schermo; altrove si gira il disegno, e chi guarda gira il telefono
  const gira = async (): Promise<void> => {
    if (girata) { setGirata(false); return; } if (bloccata) { try { screen.orientation.unlock(); } catch { /* fa niente */ } setBloccata(false); return; }
    const o = screen.orientation as ScreenOrientation & { lock?: (v: string) => Promise<void> }; if (document.fullscreenElement && o?.lock) { const dritta = una.w >= una.h ? 'landscape' : 'portrait'; try { await o.lock(dritta); if (await siGira(dritta)) { setBloccata(true); return; } o.unlock(); } catch { /* qui non si può */ } } setGirata(true);
  };
  // «Racconti tu» serve a mostrarla a qualcuno: per tornare al resto dell'app, diario compreso, bisogna volerlo
  const esci = useStabile((): void => { if (!racconta) { chiudi(); return; } if (chiede.current) return; chiede.current = true; void conferma({ titolo: 'Hai finito di raccontare?', testo: 'Uscendo si torna all’editor, e da lì a tutto il resto.', si: 'Esci', no: 'Continua' }).then((si) => { chiede.current = false; if (si) chiudi(); }); });
  // Il fuoco resta qui dentro: dopo l'ultimo comando si torna alla scena, prima del primo pure
  const tasto = (e: KeyDi<HTMLDivElement>): void => {
    if (e.key === 'Escape') { e.preventDefault(); esci(); return; } if (e.key !== 'Tab') return;
    const l = [...r.current!.querySelectorAll<HTMLElement>('button:not(:disabled)')], ora = document.activeElement;
    if (e.shiftKey ? ora === l[0] : ora === l.at(-1)) { e.preventDefault(); r.current!.focus(); } else if (e.shiftKey && ora === r.current) { e.preventDefault(); l.at(-1)?.focus(); }
  };
  // Tasto indietro del telefono: chiude l'anteprima, non l'editor
  const indietro = useStabile((e: Event): void => { if (document.querySelector('dialog[open]')) return; e.preventDefault(); esci(); });
  useEffect(() => { document.addEventListener('indietro', indietro); return () => document.removeEventListener('indietro', indietro); }, [indietro]);
  return (
    <CtxGirata.Provider value={girata}>
      <div ref={r} className="a-tutto-schermo" role="dialog" aria-modal="true" aria-label="Anteprima" tabIndex={-1} onKeyDown={tasto} onPointerDown={profondita ? () => void permessoInclinazione() : undefined}>
       {/* Si gira ciò che c'è dentro: un elemento a tutto schermo il browser non lo lascia trasformare */}
       <div className={`quinta${girata ? ' girato' : ''}`}>
        {modo === 'esplora' ? <Scena p={una} chiudi={esci} /> : <Proiezione progetto={progetto} da={indice} chiudi={esci} racconta={racconta} />}
        <div className="comandi-alti">
          {esplorabile && <div className="scelte"><button type="button" aria-pressed={modo === 'esplora'} onClick={() => setModo('esplora')}><Hand size={15} />Esplora</button><button type="button" aria-pressed={modo === 'storia'} onClick={() => setModo('storia')}><Play size={15} />Guarda</button></div>}
          {modo === 'storia' && progetto.pagine.length > 1 && <button type="button" className="pi" aria-pressed={racconta} aria-label="Racconti tu" title="Racconti tu: le scene cambiano solo quando lo dici" onClick={() => setRacconta(!racconta)}><Presentation size={19} /></button>}
          {(vale || girata || bloccata) && <button type="button" className="pi" aria-pressed={girata || bloccata} aria-label={girata || bloccata ? 'Rimettila dritta' : 'Girala di lato, più grande'} title={girata || bloccata ? 'Rimettila dritta' : 'Girala di lato, più grande'} onClick={() => void gira()}><RectangleHorizontal size={20} style={una.w < una.h ? { transform: 'rotate(90deg)' } : undefined} /></button>}
          <button type="button" className="pi" aria-label="Chiudi l’anteprima" onClick={esci}><X size={22} /></button></div>
        <PostoAvvisi />
       </div>
      </div>
    </CtxGirata.Provider>
  );
}

export function useTela(disegna: (g: CanvasRenderingContext2D, w: number, h: number) => void): [React.RefObject<HTMLCanvasElement | null>, () => void] {
  const r = useRef<HTMLCanvasElement>(null), f = useStabile(disegna), fai = useStabile(() => { const t = r.current; if (!t) return; const q = Math.min(2, devicePixelRatio || 1), w = Math.round(t.clientWidth * q), h = Math.round(t.clientHeight * q); if (w < 2) return; if (t.width !== w || t.height !== h) { t.width = w; t.height = h; } f(t.getContext('2d')!, w, h); });
  useEffect(() => { fai(); const o = new ResizeObserver(() => fai()), via = quandoPronta(() => fai()); if (r.current) o.observe(r.current); return () => { o.disconnect(); via(); }; }, [fai]);
  return [r, fai];
}

/** La stessa scena con i tasti del controller che si ha in mano: su un PlayStation la A diventa la croce. Vale solo mentre si guarda. */
const conTasti = (p: Pagina, m: Marca): Pagina => ({ ...p, elementi: p.elementi.map((e) => (e.tipo === 'prompt' ? { ...e, azioni: e.azioni.map((a) => ({ ...a, glifo: vestito(a.glifo, m) })) } : e.tipo === 'scelta' ? { ...e, opzioni: e.opzioni.map((o) => (o.glifo ? { ...o, glifo: vestito(o.glifo, m) } : o)) } : e)) });

/** Scena esplorabile: ogni soggetto compare quando ci si passa sopra, con mouse, dita o tastiera. */
function Scena({ p: disegnata, chiudi }: { p: Pagina; chiudi: () => void }): ReactElement {
  const girata = useContext(CtxGirata), [marca, setMarca] = useState<Marca | null>(null), p = useMemo(() => (marca ? conTasti(disegnata, marca) : disegnata), [disegnata, marca]);
  const l = useMemo(() => soggetti(p).filter((s) => s.maschera), [p]), [attivo, setAttivo] = useState<Id | null>(null), [visti, setVisti] = useState<ReadonlySet<Id>>(new Set()), [parla, setParla] = useState<string | null>(null), [scelta, setScelta] = useState(0), box = useRef({ x: 0, y: 0, k: 1 }), t0 = useRef(performance.now());
  const a = l.find((s) => s.id === attivo), pr = a ? azioniDi(p, a) : undefined;
  const telaMia = useRef<HTMLCanvasElement | null>(null), fondo = useProfondita(disegnata, telaMia);
  const [tela, fai] = useTela((g, w, h) => {
    telaMia.current = tela.current; const r = contieni(p.w, p.h, w, h), k = r.w / p.w; box.current = { x: r.x, y: r.y, k };
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#05070f'; g.fillRect(0, 0, w, h); g.translate(Math.round(r.x), Math.round(r.y));
    const q = pr ? { ...p, elementi: p.elementi.map((e) => (e.id === pr.id ? { ...pr, attiva: Math.min(scelta, pr.azioni.length - 1) } : e)) } : p;
    const vede = (e: Elemento): boolean => (e.tipo === 'soggetto' ? e.id === attivo : e.id === pr?.id && parla ? false /* mentre si legge, le azioni si fanno da parte */ : e.soggetto ? e.soggetto === attivo || !l.some((s) => s.id === e.soggetto) : true), base = { k, risorse: perEditor, animato: conMovimento(), tempo: (performance.now() - t0.current) / 1000, finale: true }, x = fondo.piani.current;
    fondo.passo(); if (!x) { disegnaPagina(g, q, { ...base, solo: vede }); return; }
    // Con la profondità la foto è già divisa in due piani; il resto si disegna sopra e segue il soggetto, tranne gli effetti che coprono tutta la pagina
    disegnaPiani(g, x, fondo.dove.current, r.w, r.h, (dx, dy) => { g.save(); g.translate(dx, dy); disegnaPagina(g, q, { ...base, senzaSfondo: true, solo: (e) => e.tipo !== 'overlay' && !(e.tipo === 'foto' && !!e.principale) && vede(e) }); g.restore(); disegnaPagina(g, q, { ...base, senzaSfondo: true, solo: (e) => e.tipo === 'overlay' && vede(e) }); });
  });
  useEffect(() => { let id = 0, u = 0; const giro = (t: number): void => { if (t - u > 60) { u = t; fai(); } id = requestAnimationFrame(giro); }; id = requestAnimationFrame(giro); return () => cancelAnimationFrame(id); }, [fai]);
  const punto = (e: { clientX: number; clientY: number }): Punto => { const c = tela.current!, u = locale(c, e, girata), q = c.width / Math.max(1, c.clientWidth), b = box.current; return { x: (u.x * q - b.x) / b.k, y: (u.y * q - b.y) / b.k }; }, tieni = useTieni((chi) => { setAttivo(chi); setScelta(0); setParla(null); });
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
  // Un controller vero: il tasto disegnato sulla scena è quello da premere
  const pad = useController((x: TastoPad, m: Marca) => {
    if (document.querySelector('dialog[open]')) return; const i = pr && !parla ? pr.azioni.findIndex((z) => tastoDi(z.glifo, m) === x) : -1; if (i >= 0) { vibra('fatto'); setScelta(i); agisci(attivo, i); return; }
    if (x === 'dx' || x === 'r1') passa(1); else if (x === 'sx' || x === 'l1') passa(-1); else if ((x === 'su' || x === 'giu') && pr) setScelta((scelta + (x === 'giu' ? 1 : -1) + pr.azioni.length) % pr.azioni.length); else if (x === 'sud' || x === 'start') { if (parla) setParla(null); else if (attivo) agisci(attivo); else passa(1); } else if (x === 'est') { if (parla) setParla(null); else if (attivo) setAttivo(null); else chiudi(); }
  });
  useEffect(() => { setMarca(pad); }, [pad]); useEffect(() => { if (attivo) fruscio('matita'); }, [attivo]);
  const nome = a ? nomeDi(p, a)?.testo ?? a.nome : '';
  return (
    <>
      <canvas ref={tela} className="tela-piena" onPointerMove={(e) => { if (e.pointerType === 'touch') return; const d = dove(e); e.currentTarget.style.cursor = d.chi ? 'pointer' : 'default'; tieni(d.chi, attivo, punto(e), pr ? sullaPagina(pr, p) : null); if (d.chi === attivo && d.azione !== scelta) setScelta(d.azione); }} onClick={(e) => { const d = dove(e); if (parla && d.chi === attivo) { setParla(null); return; } if (d.chi !== attivo) setAttivo(d.chi); setScelta(d.azione); agisci(d.chi, d.azione); }} />
      <p className="nascosto" aria-live="polite">{nome ? `${nome}. ${pr?.azioni.map((x) => x.testo).join(', ') ?? ''}` : ''} {parla ?? ''}</p>
      {parla && <p className="voce-scena">{parla}</p>}
      <p className="conta-visti">{visti.size < l.length ? `${visti.size} di ${l.length} scoperti` : 'Hai scoperto tutto'}</p>
      {pad && <p className="dice-pad"><Gamepad2 size={16} />Le frecce cambiano soggetto, i tasti disegnati lo usano</p>}
    </>
  );
}

/** Le scene una dopo l'altra, con passaggi, battute, animazioni e suoni. Davanti a una scelta che porta altrove, la storia aspetta. */
function Proiezione({ progetto, da, chiudi, racconta }: { progetto: Progetto; da: number; chiudi: () => void; /** Le scene cambiano solo quando lo dice chi racconta. */ racconta: boolean }): ReactElement {
  const girata = useContext(CtxGirata), [, ridisegna] = useState(0), dillo = useStabile(() => ridisegna((x) => x + 1)), [c] = useState(() => new Cinema(progetto, { bivi: true, giro: true, cambiato: dillo })), box = useRef({ x: 0, y: 0, k: 1 }), { impara } = usePreferenze(), [indica, setIndica] = useState(false);
  const [tela, fai] = useTela((g, w, h) => { c.disegna(g, w, h); const p = c.scene[c.indice]!.pagina, r = contieni(p.w, p.h, w, h); box.current = { x: r.x, y: r.y, k: r.w / p.w }; });
  useEffect(() => { c.vai(c.scene[da]?.inizio ?? 0); if (conMovimento()) c.parti(); return () => c.chiudi(); }, [c, da]);
  useEffect(() => { c.aggiorna(progetto); }, [c, progetto]);
  useEffect(() => { c.racconta(racconta); }, [c, racconta]);
  useSchermoAcceso(c.suona || racconta);
  useEffect(() => { const via = (): void => { if (document.hidden) c.ferma(); }; document.addEventListener('visibilitychange', via); return () => { document.removeEventListener('visibilitychange', via); }; }, [c]);
  useEffect(() => { let id = 0, u = performance.now(), detto = 0; const giro = (n: number): void => { const dt = n - u; if (dt > 30) { u = n; if (c.suona) { c.passo(dt / 1000); fai(); if (n - detto > 90) { detto = n; dillo(); } } } id = requestAnimationFrame(giro); }; id = requestAnimationFrame(giro); return () => cancelAnimationFrame(id); }, [c, fai, dillo]);
  const { scene, attesa } = c, tante = scene.length > 1, i = c.indice, sc = attesa === null ? undefined : bivio(scene[attesa]!.pagina), vai = (x: number): void => { c.vai(x); fai(); }, salta = (d: number): void => { if (d > 0 && c.avanti()) return; vai(scene[(i + d + scene.length) % scene.length]!.inizio); if (racconta) c.parti(); }, alterna = (): void => { if (c.suona) c.ferma(); else c.parti(); fai(); };
  const accendi = (k: number): void => { if (c.accendi(k)) { fai(); dillo(); } }, scegli = (k: number): void => { c.scegli(k); fai(); };
  const sotto = (e: { clientX: number; clientY: number }): number => { const y = tela.current!, u = locale(y, e, girata), z = y.width / Math.max(1, y.clientWidth), b = box.current; return sc ? opzioneSotto(sc, { x: (u.x * z - b.x) / b.k, y: (u.y * z - b.y) / b.k }) : -1; };
  const tasto = useStabile((e: KeyboardEvent): void => {
    const comando = !!(e.target as HTMLElement).closest?.('button');
    if (sc && !comando) { const n = sc.opzioni.length, k = sc.opzioni.findIndex((o) => o.glifo?.valore.toLowerCase() === e.key.toLowerCase()); if (k >= 0) { e.preventDefault(); scegli(k); return; } if (['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(e.key)) { e.preventDefault(); accendi((c.accesa + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : c.accesa < 0 ? n : n - 1)) % n); return; } if ((e.key === 'Enter' || e.key === ' ') && c.accesa >= 0) { e.preventDefault(); scegli(c.accesa); return; } }
    if (e.key === ' ' && !comando) { e.preventDefault(); if (racconta) salta(1); else alterna(); } else if (e.key === 'ArrowRight' || e.key === 'PageDown') salta(1); else if (e.key === 'ArrowLeft' || e.key === 'PageUp') salta(-1);
  });
  useEffect(() => { document.addEventListener('keydown', tasto); return () => document.removeEventListener('keydown', tasto); }, [tasto]);
  const pad = useController((x, m) => {
    if (document.querySelector('dialog[open]')) return;
    if (sc) { const n = sc.opzioni.length, k = sc.opzioni.findIndex((o) => o.glifo && tastoDi(o.glifo, m) === x); if (k >= 0) { vibra('fatto'); scegli(k); return; } if (x === 'dx' || x === 'giu') { accendi((c.accesa + 1) % n); return; } if (x === 'sx' || x === 'su') { accendi((c.accesa < 0 ? n : c.accesa) - 1 < 0 ? n - 1 : (c.accesa < 0 ? n : c.accesa) - 1); return; } if (x === 'sud' && c.accesa >= 0) { scegli(c.accesa); return; } }
    if (x === 'dx' || x === 'r1') salta(1); else if (x === 'sx' || x === 'l1') salta(-1); else if (x === 'sud') { if (racconta) salta(1); else alterna(); } else if (x === 'start') alterna(); else if (x === 'est') chiudi();
  });
  // Con le dita: i bordi passano da una scena all'altra, tenere premuto ferma, in giù si chiude. Al centro un tocco mette in pausa, come sempre
  useEffect(() => { if (!tante || impara.visti.includes('storia-tocchi') || !matchMedia('(pointer: coarse)').matches) return; setIndica(true); const x = setTimeout(() => { setIndica(false); segnaVista('storia-tocchi'); }, 3200); return () => clearTimeout(x); }, []); // eslint-disable-line react-hooks/exhaustive-deps -- si mostra una volta sola, all'apertura
  const dito = useRef<{ id: number; x: number; y: number; t: number; tenuto: boolean; giu: boolean; suonava: boolean; timer: ReturnType<typeof setTimeout> | undefined } | null>(null);
  const premi = (e: PuntaDi<HTMLCanvasElement>): void => { if (e.pointerType === 'mouse' || !e.isPrimary) return; const u = locale(e.currentTarget, e, girata), d = { id: e.pointerId, x: u.x, y: u.y, t: e.timeStamp, tenuto: false, giu: false, suonava: c.suona, timer: undefined as ReturnType<typeof setTimeout> | undefined }; dito.current = d; e.currentTarget.setPointerCapture(e.pointerId); d.timer = setTimeout(() => { if (!c.suona || c.sosta || sc) return; d.tenuto = true; vibra('lungo'); c.ferma(); fai(); }, 260); };
  const muovi = (e: PuntaDi<HTMLCanvasElement>): void => { const d = dito.current; if (sc && e.pointerType !== 'touch') accendi(sotto(e)); if (!d || d.id !== e.pointerId) return; const u = locale(e.currentTarget, e, girata), dx = u.x - d.x, dy = u.y - d.y; if (!d.giu && Math.hypot(dx, dy) > FERMO) { if (!d.tenuto) clearTimeout(d.timer); if (dy > FERMO && dy > Math.abs(dx) * 1.3) d.giu = true; } if (d.giu) { e.currentTarget.style.transform = `translateY(${Math.max(0, dy)}px) scale(${Math.max(0.86, 1 - dy / 2400)})`; e.currentTarget.style.opacity = String(Math.max(0.35, 1 - dy / 620)); } };
  const alza = (e: PuntaDi<HTMLCanvasElement>): void => {
    const d = dito.current; if (!d || d.id !== e.pointerId) return; dito.current = null; clearTimeout(d.timer); const el = e.currentTarget, u = locale(el, e, girata), dy = u.y - d.y, dt = Math.max(1, e.timeStamp - d.t);
    if (d.giu) { el.style.transform = ''; el.style.opacity = ''; if (e.type === 'pointerup' && (dy > 130 || (dy / dt > VELOCE && dy > 40))) { chiudi(); return; } if (d.tenuto && d.suonava) c.parti(); return; }
    if (d.tenuto) { if (d.suonava) { c.parti(); fai(); } return; } if (e.type !== 'pointerup' || Math.hypot(u.x - d.x, dy) > FERMO) return; tocca(e, u.x / Math.max(1, el.clientWidth));
  };
  /** «a» è dove si è toccato, da 0 a 1 in larghezza. */
  const tocca = (e: { clientX: number; clientY: number }, a: number): void => { if (sc) { const k = sotto(e); if (k >= 0) scegli(k); return; } if (tante && a < 0.26) { vibra('passo'); salta(-1); } else if (tante && a > 0.74) { vibra('passo'); salta(1); } else if (racconta) salta(1); else alterna(); };
  // La barra si trascina come quella di un video: la storia segue il dito, e riprende quando lo si alza
  const scorri = (e: PuntaDi<HTMLDivElement>): void => {
    if (e.button || !e.isPrimary) return; const el = e.currentTarget, id = e.pointerId, x0 = locale(el, e, girata).x, suonava = c.suona; let mosso = false, ultima = c.indice;
    const a = (q: PointerEvent): void => { const x = locale(el, q, girata).x, b = [...el.querySelectorAll<HTMLElement>('button')], n = Math.max(0, b.findLastIndex((y) => y.offsetLeft <= x)), y = b[n]!, s = c.scene[n]!; vai(s.inizio + Math.min(0.999, Math.max(0, (x - y.offsetLeft) / Math.max(1, y.offsetWidth))) * s.durata); if (n !== ultima) { ultima = n; vibra('passo'); } };
    const m = (q: PointerEvent): void => { if (q.pointerId !== id) return; if (!mosso) { if (Math.abs(locale(el, q, girata).x - x0) < 5) return; mosso = true; el.setPointerCapture(id); c.ferma(); el.classList.add('in-mano'); } a(q); };
    const f = (q: PointerEvent): void => { if (q.pointerId !== id) return; el.removeEventListener('pointermove', m); el.removeEventListener('pointerup', f); el.removeEventListener('pointercancel', f); if (!mosso) return; el.classList.remove('in-mano'); zittisciClic(q); if (suonava) { c.parti(); fai(); } };
    el.addEventListener('pointermove', m); el.addEventListener('pointerup', f); el.addEventListener('pointercancel', f);
  };
  return (
    <>
      <canvas ref={tela} className="tela-piena" data-storia style={sc ? { cursor: c.accesa >= 0 ? 'pointer' : 'default' } : undefined} onPointerDown={premi} onPointerMove={muovi} onPointerUp={alza} onPointerCancel={alza} onClick={(e) => { if ((e.nativeEvent as PointerEvent).pointerType !== 'touch' && (e.nativeEvent as PointerEvent).pointerType !== 'pen') tocca(e, locale(e.currentTarget, e, girata).x / Math.max(1, e.currentTarget.clientWidth)); }} />
      {indica && <div className="indica-tocchi" aria-hidden="true"><span><ChevronLeft size={26} />prima</span><span>tieni premuto<br />per fermare</span><span>dopo<ChevronRight size={26} /></span></div>}
      {sc && <div className="nascosto" role="group" aria-label={sc.domanda || 'Che cosa scegli?'}>{sc.opzioni.map((o, k) => <button key={o.id} type="button" onFocus={() => accendi(k)} onClick={() => scegli(k)}>{o.testo}</button>)}</div>}
      {sc && <p className="conta-visti" role="status">Scegli per andare avanti</p>}
      {c.sosta && !sc && <p className="conta-visti" role="status">{i < scene.length - 1 ? 'Quando vuoi, tocca per andare avanti' : 'Era l’ultima scena'}</p>}
      {pad && !sc && !c.sosta && <p className="dice-pad"><Gamepad2 size={16} />{t('Frecce per le scene, B per uscire')}</p>}
      {c.finita && tante && <div className="fine-storia"><button type="button" className="p primo" onClick={() => { c.vai(0); c.parti(); }}><RotateCcw size={17} />Ricomincia</button></div>}
      <div className="comandi-bassi">
        <button type="button" className="pi" aria-label={c.suona ? 'Pausa' : 'Riproduci'} onClick={alterna}>{c.suona ? <Pause size={20} /> : <Play size={20} />}</button>
        {c.haSuoni && <button type="button" className="pi" aria-label={c.muta ? 'Rimetti l’audio' : 'Togli l’audio'} aria-pressed={c.muta} onClick={() => c.silenzia(!c.muta)}>{c.muta ? <VolumeX size={20} /> : <Volume2 size={20} />}</button>}
        {tante && <><button type="button" className="pi" aria-label="Scena precedente" onClick={() => salta(-1)}><ChevronLeft size={20} /></button>
          <div className="tempo" role="group" aria-label="Scene" onPointerDown={scorri}>{scene.map((s, n) => <button key={s.pagina.id} type="button" className={s.pagina.capitolo && n ? 'capo' : undefined} style={{ flexGrow: s.durata }} title={s.pagina.capitolo?.titolo || undefined} aria-label={`Vai a «${s.pagina.nome}»`} aria-current={n === i ? 'true' : undefined} onClick={() => vai(s.inizio)}><i style={{ width: `${n < i ? 100 : n > i ? 0 : Math.min(100, ((c.t - s.inizio) / s.durata) * 100)}%` }} /></button>)}</div>
          <button type="button" className="pi" aria-label="Scena successiva" onClick={() => salta(1)}><ChevronRight size={20} /></button></>}
      </div>
    </>
  );
}
