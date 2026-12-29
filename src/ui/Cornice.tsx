// La cornice digitale: un vecchio tablet, il computer o la TV mostrano le scene scelte una dopo l'altra. Senza suoni, senza comandi in vista, e lo schermo non si spegne.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as KeyDi, type ReactElement } from 'react';
import { ChevronLeft, ChevronRight, MonitorPlay, Pause, Play, X } from 'lucide-react';
import { attivi } from '../dati/progetti.ts';
import { perEditor } from '../dati/risorse.ts';
import { disegnaPagina } from '../disegno/pagina.ts';
import { creaTela } from '../disegno/tela.ts';
import { programma } from '../esporta/sequenza.ts';
import { inCornice } from '../modelli/cornice-digitale.ts';
import { t, tn } from '../nucleo/lingue.ts';
import type { Pagina, Progetto } from '../nucleo/tipi.ts';
import { nativo } from '../servizi/piattaforma.ts';
import { PostoAvvisi } from './avvisi.tsx';
import { Attesa, Invito, Levetta, Scelte } from './comuni.tsx';
import { useController } from './controller.ts';
import { Cinema } from './editor/cinema.ts';
import { useSchermoAcceso, useTela } from './editor/Esplora.tsx';
import { StampaProgetto } from './pezzi.tsx';
import type { Pressione } from './gesti.ts';
import type { Scelta } from './scelta.tsx';
import { orologio } from './suoni.tsx';
import { cambiaPreferenze, conMovimento, usePreferenze, useStabile, useTabella } from './usa.ts';
import './cornice.css';

const OGNI = ['5', '12', '30', '60', '300'] as const, niente = (): void => {};
/** Qui si sceglie sempre, con un tocco: la pressione lunga non serve. */
const SENZA_PRESSIONE: Pressione = { onPointerDown: niente, onPointerMove: niente, onPointerUp: niente, onPointerCancel: niente, onClickCapture: niente, onContextMenu: niente };

export function Cornice(): ReactElement {
  const tutti = useTabella('progetti'), { cornice } = usePreferenze(), [aperta, setAperta] = useState<Pagina[] | null>(null), l = useMemo(() => attivi(tutti).filter((p) => p.pagine.length).sort((a, b) => b.modificato - a.modificato), [tutti]), presi = l.filter((p) => cornice.progetti.includes(p.id));
  const cambia = (x: Partial<typeof cornice>): void => cambiaPreferenze({ cornice: { ...cornice, ...x } }), quante = presi.reduce((n, p) => n + p.pagine.length, 0), scelta: Scelta = { attiva: true, ids: new Set(cornice.progetti), accendi: niente, spegni: niente, premi: SENZA_PRESSIONE, imposta: (v) => cambia({ progetti: [...v] }), tocca: (id) => cambia({ progetti: cornice.progetti.includes(id) ? cornice.progetti.filter((x) => x !== id) : [...cornice.progetti, id] }) };
  const giro = useMemo(() => programma(inCornice(presi, cornice.secondi, false)).durata, [presi, cornice.secondi]);
  if (!tutti) return <Attesa />;
  return (
    <div className="pagina-area">
      <header className="testata"><div><h1>Cornice digitale</h1><p>Le tue scene a rotazione su un vecchio tablet, sul computer o in TV. Si vedono solo i progetti che scegli qui.</p></div>{l.length > 0 && <div className="azioni"><button type="button" className="p primo" disabled={!presi.length} onClick={() => setAperta(inCornice(presi, cornice.secondi, cornice.mescola))}><MonitorPlay size={18} />Avvia la cornice</button></div>}</header>
      {!l.length ? <Invito disegno="televisore" titolo="Non c’è ancora niente da mostrare" azioni={<a className="p primo" href="#/editor">Vai ai progetti</a>}>Quando avrai fatto qualche scena, potrai lasciarla girare da sola su uno schermo.</Invito> : <>
        <div className="scheda-cornice">
          <div className="campo"><span className="nome">Ogni quanto cambia</span><Scelte etichetta="Ogni quanto cambia" valore={String(cornice.secondi) as (typeof OGNI)[number]} cambia={(v) => cambia({ secondi: Number(v) })} voci={OGNI.map((v) => ({ v, nome: Number(v) < 60 ? t('{1} s', v) : t('{1} min', Number(v) / 60) }))} /></div>
          <Levetta nome="Mescola le scene" spiega="Ogni volta che la avvii l’ordine cambia" attiva={cornice.mescola} cambia={(mescola) => cambia({ mescola })} />
          <p className="tenue" role="status">{presi.length ? t('{1}, {2}: un giro dura {3}.', tn(presi.length, 'Un progetto', '{1} progetti'), tn(quante, 'una scena', '{1} scene'), orologio(giro, false)) : 'Tocca i progetti da mostrare.'}</p>
          <p className="minuto">Non suona, e finché è aperta lo schermo resta acceso. Tocca lo schermo per i comandi e per uscire.</p>
        </div>
        <header className="testatina"><h2>Che cosa mostrare</h2><button type="button" className="p piccolo" onClick={() => cambia({ progetti: presi.length === l.length ? [] : l.map((p) => p.id) })}>{presi.length === l.length ? 'Nessuno' : 'Tutti'}</button></header>
        <div className="stampe">{l.map((p) => <StampaProgetto key={p.id} p={p} scelta={scelta} />)}</div>
      </>}
      {aperta && <Aperta pagine={aperta} modello={presi[0]!} chiudi={() => setAperta(null)} />}
    </div>
  );
}

/** Le scene a tutto schermo. I comandi compaiono con un tocco e se ne vanno da soli. */
function Aperta({ pagine, modello, chiudi }: { pagine: Pagina[]; modello: Progetto; chiudi: () => void }): ReactElement {
  const r = useRef<HTMLDivElement>(null), [, gira] = useState(0), dillo = useStabile(() => gira((n) => n + 1)), [c] = useState(() => new Cinema({ ...modello, pagine, audio: [] }, { bivi: false, giro: true, anello: true, fermo: !conMovimento(), cambiato: dillo })), [comandi, setComandi] = useState(true), timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [tela, fai] = useTela((g, w, h) => c.disegna(g, w, h)), i = c.indice, p = c.scene[i]!.pagina;
  useSchermoAcceso(true);
  const mostra = useStabile((): void => { setComandi(true); clearTimeout(timer.current); timer.current = setTimeout(() => { if (!r.current?.querySelector('.comandi-bassi :focus-visible')) setComandi(false); }, 3500); });
  useEffect(() => { const e = r.current!, da = document.activeElement as HTMLElement | null; e.focus(); if (!nativo) void e.requestFullscreen?.().catch(() => {}); c.vai(0); c.parti(); mostra(); return () => { clearTimeout(timer.current); c.chiudi(); if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}); if (da?.isConnected) da.focus({ preventScroll: true }); }; }, [c, mostra]);
  // Un tablet vecchio non deve scaldarsi: si ridisegna spesso solo mentre qualcosa si muove davvero, e niente quando nessuno guarda
  useEffect(() => {
    let id = 0, u = performance.now(), dis = 0; const giro = (n: number): void => {
      id = requestAnimationFrame(giro); const dt = n - u; if (dt < 30) return; u = n; if (!c.suona || document.hidden) return; const prima = c.indice; c.passo(Math.min(1, dt / 1000)); const s = c.scene[c.indice]!, q = c.t - s.inizio, moto = conMovimento() && ((s.pagina.camera && s.pagina.camera.come !== 'ferma') || s.pagina.elementi.some((e) => e.entrata || e.uscita)), svelto = moto || q < 1 || s.durata - q < 1.2;
      if (svelto || n - dis > (conMovimento() ? 150 : 900)) { dis = n; fai(); } if (c.indice !== prima) dillo();
    };
    id = requestAnimationFrame(giro); return () => cancelAnimationFrame(id);
  }, [c, fai, dillo]);
  // La foto della scena che viene si apre prima, così il passaggio non aspetta
  useEffect(() => { const q = c.scene[(i + 1) % c.scene.length]!.pagina, { tela: x, g } = creaTela(8, 8); disegnaPagina(g, q, { k: 8 / Math.max(q.w, q.h), risorse: perEditor, finale: true, attende: niente }); x.width = 0; }, [c, i]);
  const salta = (d: number): void => { c.vai(c.scene[(i + d + c.scene.length) % c.scene.length]!.inizio); fai(); mostra(); }, alterna = (): void => { if (c.suona) c.ferma(); else c.parti(); fai(); mostra(); };
  const tasto = (e: KeyDi<HTMLDivElement>): void => {
    const comando = (e.target as HTMLElement).closest('button'); mostra(); if (e.key === 'Escape') { e.preventDefault(); chiudi(); } else if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); salta(1); } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); salta(-1); } else if ((e.key === ' ' || e.key === 'Enter') && !comando) { e.preventDefault(); alterna(); }
    else if (e.key === 'Tab') { const l = [...r.current!.querySelectorAll<HTMLElement>('button')], ora = document.activeElement; if (e.shiftKey ? ora === l[0] || ora === r.current : ora === l.at(-1)) { e.preventDefault(); (e.shiftKey ? l.at(-1) : l[0])?.focus(); } }
  };
  const indietro = useStabile((e: Event): void => { e.preventDefault(); chiudi(); }); useEffect(() => { document.addEventListener('indietro', indietro); return () => document.removeEventListener('indietro', indietro); }, [indietro]);
  useController((x) => { mostra(); if (x === 'dx' || x === 'r1') salta(1); else if (x === 'sx' || x === 'l1') salta(-1); else if (x === 'est') chiudi(); else if (x === 'sud' || x === 'start') alterna(); });
  return (
    <div ref={r} className={`a-tutto-schermo cornice-aperta${comandi ? '' : ' quieta'}`} role="dialog" aria-modal="true" aria-label="Cornice digitale" tabIndex={-1} onKeyDown={tasto} onPointerMove={(e) => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) mostra(); }}>
      <canvas ref={tela} className="tela-piena" role="img" aria-label={p.nome} onClick={() => { if (comandi) { clearTimeout(timer.current); setComandi(false); } else mostra(); }} />
      <div className="comandi-alti" onFocus={mostra}><button type="button" className="p" onClick={chiudi}><X size={18} />Esci</button></div>
      <div className="comandi-bassi" onFocus={mostra}>
        <button type="button" className="pi" aria-label="Scena precedente" onClick={() => salta(-1)}><ChevronLeft size={20} /></button>
        <button type="button" className="pi" aria-label={c.suona ? 'Pausa' : 'Riproduci'} onClick={alterna}>{c.suona ? <Pause size={20} /> : <Play size={20} />}</button>
        <button type="button" className="pi" aria-label="Scena successiva" onClick={() => salta(1)}><ChevronRight size={20} /></button>
        <span className="taglia">{p.nome}</span><span className="minuto spinge">{i + 1} / {c.scene.length}</span>
      </div>
      <PostoAvvisi />
    </div>
  );
}
