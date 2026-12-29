// Il montaggio: le scene in fila nel tempo, con durata, passaggi, camera, comparse e suoni. Si guarda e si ascolta mentre lo si cambia.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as KeyDi, type PointerEvent as PuntaDi, type ReactElement } from 'react';
import { ArrowLeft, ArrowRight, Blend, Bookmark, Metronome, Mic, Music, Music4, Pause, Play, Plus, Redo2, Scissors, SkipBack, Split, Square, Trash2, Undo2, Video, Volume2, Wind, Zap, ZoomIn, ZoomOut } from 'lucide-react';
import { prendi } from '../../dati/db.ts';
import { FORMATI_SUONO, importaSuono, onda, puoRegistrare, registraVoce, suono, type Registrazione } from '../../dati/suoni.ts';
import { volumeA } from '../../esporta/audio.ts';
import { bivio, programma, scenaA } from '../../esporta/sequenza.ts';
import { comparse, conTempi, tuttoSubito, unaAllaVolta, type VoceComparsa } from '../../modelli/comparse.ts';
import { haMano } from '../../modelli/operazioni.ts';
import { conPreset, PRESET } from '../../modelli/preset.ts';
import { aTempo, colpi, stimaBattito, type Battito } from '../../modelli/ritmo.ts';
import { nuovoId } from '../../nucleo/id.ts';
import type { ElFoto, Entrata, Id, MossaCamera, Pagina, Risorsa, TracciaAudio } from '../../nucleo/tipi.ts';
import { avvisa, segnalaErrore } from '../avvisi.tsx';
import { Area, Campo, Cursore, Finestra, Levetta, Menu, Tendina, Testo } from '../comuni.tsx';
import { DaiTuoiSuoni } from '../libreria/Suoni.tsx';
import { SuoniApp } from '../libreria/SuoniApp.tsx';
import { battitoDi, suonoPronto } from '../../dati/sintesi.ts';
import { leggiRicetta } from '../../dati/sintetizza.ts';
import { Livello, orologio, useSuoni } from '../suoni.tsx';
import { useStabile, useTelefono } from '../usa.ts';
import { AnteprimaPagina } from './anteprime.tsx';
import { Cinema } from './cinema.ts';
import { useTela } from './Esplora.tsx';
import './montaggio.css';
import { t, tn } from '../../nucleo/lingue.ts';
import { spostaPagina, TRANSIZIONI } from './Pagine.tsx';
import { useEditore, useStato } from './stato.ts';

const CAMERE: Record<MossaCamera, string> = { ferma: 'Ferma', mano: 'In mano, si muove appena', avvicina: 'Si avvicina', allontana: 'Si allontana', destra: 'Scorre verso destra', sinistra: 'Scorre verso sinistra', su: 'Sale', giu: 'Scende' };
const ENTRATE: Record<'subito' | Entrata, string> = { subito: 'C’è da subito', sfuma: t('Sfuma¦comparsa'), sale: 'Sale dal basso', cresce: 'Cresce', scrive: 'Si scrive', disegna: 'Si disegna' };
const GENERI: Record<TracciaAudio['genere'], string> = { voce: 'Voce', effetto: 'Effetto', musica: 'Musica', ambiente: 'Ambiente' };
const ICONE: Record<TracciaAudio['genere'], ReactElement> = { voce: <Mic size={14} />, effetto: <Zap size={14} />, musica: <Music size={14} />, ambiente: <Wind size={14} /> };
const MAX_ZOOM = 160, MIN_ZOOM = 6, /** Dove comincia il tempo dentro la striscia che scorre: lo stesso margine di «.nastro». */ INIZIO = 14;

const tondo = (v: number, passo = 0.1): number => Math.round(v / passo) * passo;

let gesti = 0;
/** Trascina in orizzontale. «muovi» riceve i pixel percorsi e il nome del gesto, così tutto il trascinamento si annulla in un colpo solo. */
const presa = (muovi: (dx: number, gesto: string) => void) => (ev: PuntaDi<HTMLElement>): void => {
  if (ev.button) return; ev.stopPropagation(); const x0 = ev.clientX, b = ev.currentTarget, id = ev.pointerId, gesto = `!montaggio-${++gesti}`; let mosso = false;
  const m = (e: PointerEvent): void => { const dx = e.clientX - x0; if (e.pointerId !== id || (!mosso && Math.abs(dx) < 4)) return; if (!mosso) { mosso = true; b.setPointerCapture(id); } muovi(dx, gesto); };
  const f = (e: PointerEvent): void => { if (e.type !== 'pointerdown' && e.pointerId !== id) return; b.removeEventListener('pointermove', m); b.removeEventListener('pointerup', f); b.removeEventListener('pointercancel', f); removeEventListener('pointerdown', f, true); };
  b.addEventListener('pointermove', m); b.addEventListener('pointerup', f); b.addEventListener('pointercancel', f); setTimeout(() => addEventListener('pointerdown', f, true)); // un secondo dito vuol dire che si sta ingrandendo il tempo: si smette di trascinare
};

/** Mette i suoni in righe: nella stessa stanno solo quelli che non si toccano. */
function inRighe(l: readonly { a: TracciaAudio; da: number }[]): number[] {
  const fine: number[] = [], r = new Map<Id, number>(); for (const x of [...l].sort((p, q) => p.da - q.da)) { let i = fine.findIndex((f) => f <= x.da + 0.01); if (i < 0) { i = fine.length; fine.push(0); } fine[i] = x.da + x.a.durata; r.set(x.a.id, i); } return l.map((x) => r.get(x.a.id)!);
}

type Scelto = { che: 'scena' | 'suono'; id: Id };

export function Montaggio({ chiudi }: { chiudi: () => void }): ReactElement {
  const ed = useEditore(), pr = useStato((s) => s.progetto), indice = useStato((s) => s.indice), passo = useStato((s) => s.passo), passi = useStato((s) => s.passi), telefono = useTelefono();
  const [, gira] = useState(0), dillo = useStabile(() => gira((x) => x + 1)), [c] = useState(() => new Cinema(pr, { bivi: false, giro: false, cambiato: dillo }));
  const [scelto, setScelto] = useState<Scelto>({ che: 'scena', id: pr.pagine[indice]!.id }), [zoom, setZoom] = useState(30), [lunghi, setLunghi] = useState<Record<Id, number | null>>({}), [voce, setVoce] = useState<{ r: Registrazione; da: number; quando: number } | null>(null), [carico, setCarico] = useState(false), [pronti, setPronti] = useState(false), [scelgo, setScelgo] = useState(false), miei = useSuoni();
  const scorre = useRef<HTMLDivElement>(null), ancora = useRef<{ t: number; x: number } | null>(null), testina = useRef<HTMLSpanElement>(null), file = useRef<HTMLInputElement>(null), audio = useMemo(() => pr.audio ?? [], [pr.audio]);
  const [tela, fai] = useTela((g, w, h) => c.disegna(g, w, h));
  const segna = useStabile((): void => { const x = c.t * zoom, t = testina.current, s = scorre.current; if (t) t.style.transform = `translateX(${x}px)`; if (s && c.suona && (x > s.scrollLeft + s.clientWidth - 40 || x < s.scrollLeft)) s.scrollLeft = Math.max(0, x - 60); });

  useEffect(() => { c.vai(c.scene[indice]?.inizio ?? 0); return () => c.chiudi(); }, [c]); // eslint-disable-line react-hooks/exhaustive-deps -- si parte dalla scena aperta, una volta sola
  useEffect(() => { c.aggiorna(pr); fai(); segna(); }, [c, pr, fai, segna, zoom]);
  useLayoutEffect(() => { const s = scorre.current; if (s) setZoom(Math.max(MIN_ZOOM, Math.min(80, (s.clientWidth - 40) / Math.max(4, c.durata)))); }, [c]); // all'inizio si vede tutta la storia
  useEffect(() => { let id = 0, u = performance.now(), detto = 0; const giro = (n: number): void => { const dt = n - u; if (dt > 28) { u = n; if (c.suona) { c.passo(dt / 1000); fai(); segna(); if (n - detto > 90) { detto = n; dillo(); } } } id = requestAnimationFrame(giro); }; id = requestAnimationFrame(giro); return () => cancelAnimationFrame(id); }, [c, fai, dillo, segna]);
  useEffect(() => { const via = (): void => { if (document.hidden) c.ferma(); }; document.addEventListener('visibilitychange', via); return () => document.removeEventListener('visibilitychange', via); }, [c]);
  // Quanto dura ogni file: serve per sapere fin dove si può allungare un suono
  const file0 = [...new Set(audio.map((a) => a.risorsa))].join();
  useEffect(() => { let vivo = true; for (const id of file0 ? file0.split(',') : []) suono(id).then((b) => { if (vivo) setLunghi((l) => ({ ...l, [id]: b.duration })); }, () => { if (vivo) setLunghi((l) => ({ ...l, [id]: null })); }); return () => { vivo = false; }; }, [file0]);
  useEffect(() => () => voce?.r.butta(), [voce]);

  // ── Modifiche ──
  const scena = (id: Id, nome: string, f: (p: Pagina) => Pagina, gruppo: string | null = null): void => ed.modificaProgetto(nome, (q) => ({ ...q, pagine: q.pagine.map((p) => (p.id === id ? f(p) : p)) }), ed.stato.indice, gruppo && (gruppo.startsWith('!') ? gruppo : `${gruppo}-${id}`));
  const suoni = (nome: string, f: (l: TracciaAudio[]) => TracciaAudio[], gruppo: string | null = null): void => ed.modificaProgetto(nome, (q) => ({ ...q, audio: f(q.audio ?? []) }), ed.stato.indice, gruppo);
  const unSuono = (id: Id, nome: string, x: Partial<TracciaAudio>, gruppo: string | null = null): void => suoni(nome, (l) => l.map((a) => (a.id === id ? { ...a, ...x } : a)), gruppo && (gruppo.startsWith('!') ? gruppo : `${gruppo}-${id}`));
  const inizioDi = (a: TracciaAudio): number => (a.scena ? c.scene.find((s) => s.pagina.id === a.scena)?.inizio ?? 0 : 0) + a.inizio;
  /** Dove mettere un suono che comincia in un certo momento: chi segue una scena passa a quella che c'è lì. */
  const posa = (a: TracciaAudio, t: number): Pick<TracciaAudio, 'scena' | 'inizio'> => { const v = Math.max(0, t); if (!a.scena) return { scena: null, inizio: tondo(v, 0.01) }; const s = c.scene[scenaA(c.scene, v)]!; return { scena: s.pagina.id, inizio: tondo(v - s.inizio, 0.01) }; };
  const aggancia = (t: number, altri: readonly number[] = []): number => { const l = [...c.scene.map((s) => s.inizio), c.durata, c.t, ...altri], v = l.reduce((m, x) => (Math.abs(x - t) < Math.abs(m - t) ? x : m), Infinity); return Math.abs(v - t) * zoom < 7 ? v : t; };
  const vai = (t: number): void => { c.vai(t); fai(); segna(); }, scegliScena = (id: Id): void => { setScelto({ che: 'scena', id }); const s = c.scene.find((x) => x.pagina.id === id); if (s && !c.suona && c.scene[c.indice]!.pagina.id !== id) vai(s.inizio); };
  const alterna = (): void => { if (c.suona) c.ferma(); else c.parti(); fai(); };

  const nuovoSuono = (r: Pick<Risorsa, 'id' | 'nome' | 'secondi' | 'ricetta'>, genere: TracciaAudio['genere'], t: number): TracciaAudio => {
    const lungo = r.secondi ?? 5, sotto = genere === 'musica' || genere === 'ambiente', a: TracciaAudio = { id: nuovoId(), risorsa: r.id, nome: r.nome, genere, scena: sotto ? null : c.scene[0]!.pagina.id, inizio: 0, taglio: 0, durata: lungo, volume: sotto ? 0.6 : 1, entra: sotto ? 1 : 0, esce: sotto ? 2 : 0, ripeti: false };
    if (sotto && r.ricetta) return { ...a, ...posa(a, t), ripeti: true, durata: tondo(Math.max(3, c.durata - t), 0.01) }; // la musica dell'app è un anello: accompagna la storia fino in fondo
    return { ...a, ...posa(a, t), durata: tondo(Math.max(0.1, sotto ? Math.min(lungo, Math.max(3, c.durata - t)) : lungo), 0.01) };
  };
  const mettiSuoni = (l: readonly Pick<Risorsa, 'id' | 'nome' | 'secondi' | 'ricetta'>[]): void => {
    if (!l.length) return; const nuovi = l.map((r) => { const suo = r.ricetta ? suonoPronto(r.ricetta.split('/')[0]!)?.genere : undefined, musica = suo ? suo !== 'effetto' : (r.secondi ?? 0) > 20; return nuovoSuono(r, suo ?? (musica ? 'musica' : 'effetto'), c.t >= c.durata - 0.05 || (musica && !audio.some((a) => a.genere === 'musica')) /* la prima canzone parte con la storia */ ? 0 : c.t); });
    suoni(nuovi.length > 1 ? 'Aggiungi i suoni' : 'Aggiungi un suono', (x) => [...x, ...nuovi]); setScelto({ che: 'suono', id: nuovi.at(-1)!.id });
  };
  const importa = async (l: readonly File[]): Promise<void> => { setCarico(true); const r: Risorsa[] = []; for (const f of l) { try { r.push(await importaSuono(f, f.name)); } catch (e) { segnalaErrore(e); } } setCarico(false); mettiSuoni(r); };
  const registra = async (): Promise<void> => { try { c.ferma(); const r = await registraVoce(), da = c.t >= c.durata - 0.05 ? 0 : c.t; c.silenzia(true); vai(da); c.parti(); setVoce({ r, da, quando: performance.now() }); } catch (e) { segnalaErrore(e); } };
  const fineVoce = async (tieni: boolean): Promise<void> => {
    const v = voce; if (!v) return; c.ferma(); c.silenzia(false); setVoce(null); if (!tieni) { v.r.butta(); vai(v.da); return; }
    try { const r = await importaSuono(await v.r.ferma(), `Voce ${audio.filter((a) => a.genere === 'voce').length + 1}`), a = nuovoSuono(r, 'voce', v.da); suoni('Registra la voce', (x) => [...x, a]); setScelto({ che: 'suono', id: a.id }); vai(v.da); } catch (e) { segnalaErrore(e); }
  };

  const posti = audio.map((a) => ({ a, da: inizioDi(a) })), righe = inRighe(posti), quante = Math.max(1, ...righe.map((r) => r + 1)), fine = Math.max(c.durata, ...posti.map((x) => x.da + Math.min(x.a.durata, 6))), largo = fine * zoom + 60;
  const attiva = scelto.che === 'scena' ? c.scene.find((s) => s.pagina.id === scelto.id) ?? c.scene[c.indice]! : null, traccia = scelto.che === 'suono' ? posti.find((x) => x.a.id === scelto.id) : undefined, scenaOra = attiva ?? (traccia ? null : c.scene[c.indice]!);
  const togliSuono = (id: Id): void => { const s = audio.find((a) => a.id === id); suoni('Togli il suono', (l) => l.filter((a) => a.id !== id)); setScelto({ che: 'scena', id: c.scene[c.indice]!.pagina.id }); if (s) avvisa(`Ho tolto «${s.nome}»`, { azione: { nome: t('Annulla¦passo'), fai: () => ed.annulla() } }); };
  const passoTacche = [0.5, 1, 2, 5, 10, 15, 30, 60, 120].find((x) => x * zoom >= 58) ?? 300, tacche = Array.from({ length: Math.floor(fine / passoTacche) + 1 }, (_, i) => i * passoTacche);
  /** Ingrandisce il tempo tenendo fermo un punto: quello tra le dita, o la linea della storia. */
  const cambiaZoom = useStabile((z: number, x?: number): void => { const s = scorre.current, n = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z)); if (!s || n === zoom) return; const fermo = x ?? c.t * zoom + INIZIO - s.scrollLeft; ancora.current = { t: (s.scrollLeft + fermo - INIZIO) / zoom, x: fermo }; setZoom(n); });
  useLayoutEffect(() => { const s = scorre.current, a = ancora.current; ancora.current = null; if (s && a) s.scrollLeft = Math.max(0, a.t * zoom + INIZIO - a.x); segna(); }, [zoom, segna]);
  // Due dita sulla linea del tempo la allargano e la stringono, come su una mappa; sul computer lo fa la rotella con Ctrl. Con un dito si scorre, come prima
  const zoomOra = useStabile(() => zoom);
  useEffect(() => {
    const s = scorre.current; if (!s) return; let g: { largo: number; zoom: number } | null = null; const tra = (e: TouchEvent): { largo: number; x: number } => { const [p, q] = [e.touches[0]!, e.touches[1]!], b = s.getBoundingClientRect(); return { largo: Math.max(24, Math.hypot(p.clientX - q.clientX, p.clientY - q.clientY)), x: (p.clientX + q.clientX) / 2 - b.left }; };
    const giu = (e: TouchEvent): void => { if (e.touches.length !== 2) { g = null; return; } if (e.cancelable) e.preventDefault(); g = { largo: tra(e).largo, zoom: zoomOra() }; }, muove = (e: TouchEvent): void => { if (!g || e.touches.length !== 2) return; if (e.cancelable) e.preventDefault(); const q = tra(e); cambiaZoom(g.zoom * (q.largo / g.largo), q.x); }, su = (e: TouchEvent): void => { if (e.touches.length < 2) g = null; };
    const rotella = (e: WheelEvent): void => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); cambiaZoom(zoomOra() * Math.exp(-e.deltaY * 0.004), e.clientX - s.getBoundingClientRect().left); };
    s.addEventListener('touchstart', giu, { passive: false }); s.addEventListener('touchmove', muove, { passive: false }); s.addEventListener('touchend', su); s.addEventListener('touchcancel', su); s.addEventListener('wheel', rotella, { passive: false });
    return () => { s.removeEventListener('touchstart', giu); s.removeEventListener('touchmove', muove); s.removeEventListener('touchend', su); s.removeEventListener('touchcancel', su); s.removeEventListener('wheel', rotella); };
  }, [cambiaZoom, zoomOra]);
  /** I cambi di scena si spostano sul colpo più vicino della musica. Di quelle dell'app il ritmo si sa; degli altri file si stima, e lo si dice. */
  const metteATempo = async (a: TracciaAudio): Promise<void> => {
    try {
      const b = await suono(a.risorsa), r = await prendi('risorse', a.risorsa), app = r?.ricetta ? leggiRicetta(r.ricetta) : null, passo = app ? battitoDi(app.chiave, app.seme) : null, battito: Battito | null = app ? (passo ? { passo, primo: 0 } : null) : stimaBattito(b.getChannelData(0), b.sampleRate);
      if (!battito) { avvisa(app ? `«${a.nome}» è fatta di note lunghe, senza un battito: le scene restano come sono.` : `In «${a.nome}» non sento un battito regolare: le scene restano come sono.`); return; }
      const p = ed.stato.progetto, prima = c.durata, da = inizioDi(a), dalla = a.scena ? Math.max(0, c.scene.findIndex((s) => s.pagina.id === a.scena)) : 0 /* se la musica segue una scena, quelle prima non si toccano: spostandole si sposterebbe anche lei */, pagine = [...p.pagine.slice(0, dalla), ...aTempo(c.scene.slice(dalla), colpi(a, da, b.duration, battito), c.scene[dalla]!.inizio)], n = pagine.filter((x, i) => x !== p.pagine[i]).length; if (!n) { avvisa('Le scene cambiano già a tempo.'); return; }
      // Una musica che finiva con la storia deve finire ancora con lei
      const dopo = programma(pagine).durata, fino = Math.abs(da + a.durata - prima) < 0.06 && !a.scena;
      ed.modificaProgetto('Cambi di scena a tempo', (q) => ({ ...q, pagine: q.pagine.map((x) => pagine.find((y) => y.id === x.id) ?? x), audio: (q.audio ?? []).map((x) => (x.id === a.id && fino ? { ...x, durata: Math.max(0.1, a.ripeti ? dopo - da : Math.min(dopo - da, b.duration - a.taglio)) } : x)) }), ed.stato.indice);
      const al = Math.round(60 / battito.passo); avvisa(app ? tn(n, 'Una scena cambia a tempo: {2} battiti al minuto', '{1} scene cambiano a tempo: {2} battiti al minuto', al) : tn(n, 'Una scena cambia a tempo. Ho stimato {2} battiti al minuto: ascolta se torna', '{1} scene cambiano a tempo. Ho stimato {2} battiti al minuto: ascolta se torna', al), { dura: 7000, azione: { nome: t('Annulla¦passo'), fai: () => ed.annulla() } });
    } catch (e) { segnalaErrore(e); }
  };
  const tasto = (e: KeyDi<HTMLDivElement>): void => { if (!(e.target as HTMLElement).closest('input, textarea, select, button, [role=slider]') && e.key === ' ') { e.preventDefault(); alterna(); } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !(e.target as HTMLElement).closest('input, textarea')) { e.preventDefault(); if (e.shiftKey) ed.ripeti(); else ed.annulla(); } };

  return (
    <Finestra titolo="Montaggio" ampia nome="montaggio" chiudi={chiudi}>
      <div className="montaggio" onKeyDown={tasto}>
        <div className="schermo"><canvas ref={tela} role="img" aria-label="Anteprima della storia" onClick={alterna} /></div>
        <div className="scheda-montaggio">{traccia ? <SchedaSuono key={traccia.a.id} a={traccia.a} da={traccia.da} lungo={lunghi[traccia.a.risorsa]} scene={c.scene.map((s) => s.pagina)} testina={c.t} durata={c.durata} cambia={(nome, x, g) => unSuono(traccia.a.id, nome, x, g)} sposta={(t) => unSuono(traccia.a.id, 'Sposta il suono', posa(traccia.a, t), 'inizio')} lega={(scena) => { const v = { ...traccia.a, scena }; unSuono(traccia.a.id, 'A che cosa segue il suono', scena ? { scena, inizio: Math.max(0, tondo(traccia.da - (c.scene.find((s) => s.pagina.id === scena)?.inizio ?? 0), 0.01)) } : posa(v, traccia.da)); }} dividi={() => { const a = traccia.a, q = c.t - traccia.da; if (q <= 0.1 || q >= a.durata - 0.1) { avvisa('Porta la linea sopra il suono, nel punto in cui dividerlo.'); return; } const n: TracciaAudio = { ...a, id: nuovoId(), taglio: a.taglio + q, durata: a.durata - q, entra: 0, ...posa(a, c.t) }; suoni('Dividi il suono', (l) => l.flatMap((x) => (x.id === a.id ? [{ ...x, durata: q, esce: 0 }, n] : [x]))); setScelto({ che: 'suono', id: n.id }); }} ritma={traccia.a.genere === 'musica' && c.scene.length > 1 && lunghi[traccia.a.risorsa] ? () => void metteATempo(traccia.a) : undefined} elimina={() => togliSuono(traccia.a.id)} />
          : scenaOra && <SchedaScena key={scenaOra.pagina.id} p={scenaOra.pagina} i={c.scene.indexOf(scenaOra)} tutte={pr.pagine} durata={scenaOra.durata} cambia={(nome, f, g) => scena(scenaOra.pagina.id, nome, f, g)} apri={() => { ed.vaiPagina(pr.pagine.findIndex((p) => p.id === scenaOra.pagina.id)); chiudi(); }} sposta={(d) => { const i = pr.pagine.findIndex((p) => p.id === scenaOra.pagina.id); spostaPagina(ed, i, i + d); }} rivedi={() => { vai(scenaOra.inizio); c.parti(); }} />}</div>
        <div className="regia">
          <div className="riga">
            <button type="button" className="pi" aria-label="Torna all’inizio" title="Torna all’inizio" onClick={() => vai(0)}><SkipBack size={18} /></button>
            <button type="button" className="pi pieno" aria-label={c.suona ? 'Pausa' : 'Riproduci'} onClick={alterna} disabled={!!voce}>{c.suona ? <Pause size={20} /> : <Play size={20} />}</button>
            <span className="orario" aria-live="off">{orologio(c.t)} <i>/ {orologio(c.durata, false)}</i></span>
          </div>
          <div className="riga">
            {voce ? <><Livello r={voce.r} /><button type="button" className="p piccolo pericolo" onClick={() => void fineVoce(true)}><Square size={14} />Ferma e tieni</button><button type="button" className="p piccolo vuoto" onClick={() => void fineVoce(false)}>Butta</button></>
              : <>{carico ? <button type="button" className="p piccolo" disabled aria-busy><Plus size={15} />Apro il suono…</button> : <Menu etichetta="Aggiungi un suono" className="p piccolo" voci={[{ nome: 'Suoni dell’app', icona: <Music4 size={16} />, fai: () => { c.ferma(); setPronti(true); } }, { nome: 'Da questo dispositivo', icona: <Plus size={16} />, fai: () => file.current?.click() }, ...(miei?.l.length ? [{ nome: 'Dai tuoi suoni', icona: <Music size={16} />, fai: () => setScelgo(true) }] : [])]}><Plus size={15} />Suono</Menu>}{puoRegistrare() && <button type="button" className="p piccolo" title="La registrazione comincia dal punto in cui sei" onClick={() => void registra()}><Mic size={15} />{telefono ? 'Voce' : 'Registra la voce'}</button>}</>}
            <input ref={file} type="file" accept={FORMATI_SUONO} multiple hidden aria-label="File dei suoni" onChange={(e) => { const l = [...(e.target.files ?? [])]; e.target.value = ''; if (l.length) void importa(l); }} />
          </div>
          <div className="riga spinge">
            <button type="button" className="pi mini" aria-label={t('Annulla¦passo')} title={t('Annulla¦passo')} disabled={!passo} onClick={() => ed.annulla()}><Undo2 size={17} /></button><button type="button" className="pi mini" aria-label="Ripeti" title="Ripeti" disabled={passo >= passi - 1} onClick={() => ed.ripeti()}><Redo2 size={17} /></button>
            <button type="button" className="pi mini" aria-label="Rimpicciolisci il tempo" disabled={zoom <= MIN_ZOOM} onClick={() => cambiaZoom(zoom / 1.4)}><ZoomOut size={17} /></button><button type="button" className="pi mini" aria-label="Ingrandisci il tempo" disabled={zoom >= MAX_ZOOM} onClick={() => cambiaZoom(zoom * 1.4)}><ZoomIn size={17} /></button>
          </div>
        </div>
        <div ref={scorre} className="linea-tempo">
          <div className="nastro" style={{ width: largo }}>
            <div className="righello" role="slider" tabIndex={0} aria-label="Punto della storia" aria-valuemin={0} aria-valuemax={Math.round(c.durata * 10) / 10} aria-valuenow={Math.round(c.t * 10) / 10} aria-valuetext={orologio(c.t)}
              onKeyDown={(e) => { const d = { ArrowRight: 0.5, ArrowLeft: -0.5, PageUp: 5, PageDown: -5 }[e.key]; if (d) { e.preventDefault(); vai(c.t + d); } else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); vai(e.key === 'Home' ? 0 : c.durata); } else if (e.key === ' ') { e.preventDefault(); alterna(); } }}
              onPointerDown={(e) => { const r = e.currentTarget.getBoundingClientRect(), t = (e.clientX - r.left) / zoom; vai(t); presa((dx) => vai(t + dx / zoom))(e); }}>
              {tacche.map((t) => <span key={t} style={{ left: t * zoom }}>{orologio(t, passoTacche < 1)}</span>)}
            </div>
            <ol className="pista-scene" aria-label="Scene">{c.scene.map((s, i) => { const n = s.durata / Math.max(0.5, s.pagina.durata), dopo = c.scene[i + 1]; return (
              <li key={s.pagina.id} style={{ left: s.inizio * zoom, width: s.durata * zoom }} className={scelto.che === 'scena' && scelto.id === s.pagina.id ? 'scena-scelta' : undefined}>
                <button type="button" className="scena-tempo" aria-pressed={scelto.che === 'scena' && scelto.id === s.pagina.id} aria-label={`${s.pagina.nome}, ${orologio(s.durata)}`} onClick={() => scegliScena(s.pagina.id)}><AnteprimaPagina p={s.pagina} lato={220} alt="" /><span className="segnetti">{s.pagina.capitolo && <Bookmark size={13} />}{s.pagina.camera && s.pagina.camera.come !== 'ferma' && <Video size={13} />}{bivio(s.pagina) && <Split size={13} />}</span><span className="taglia">{i + 1}. {s.pagina.nome}</span></button>
                <span className="bordo dx" title="Trascina per cambiare la durata" onPointerDown={presa(((d0) => (dx, g) => scena(s.pagina.id, 'Durata', (p) => ({ ...p, durata: Math.max(0.5, Math.min(60, tondo(d0 + dx / zoom / n))) }), g))(s.pagina.durata))} />
                {dopo && <span className="tra"><Menu className="pi mini" etichetta={`Passaggio: ${TRANSIZIONI[s.pagina.transizione]}`} voci={(Object.keys(TRANSIZIONI) as Pagina['transizione'][]).map((v) => ({ nome: TRANSIZIONI[v], spento: v === s.pagina.transizione, fai: () => scena(s.pagina.id, 'Transizione', (p) => ({ ...p, transizione: v })) }))}>{s.pagina.transizione === 'taglio' ? <Scissors size={13} /> : <Blend size={13} />}</Menu></span>}
              </li>); })}</ol>
            {attiva && attiva.pagina.elementi.some((e) => e.entrata || e.uscita) && <div className="pista-comparse" role="group" aria-label="Quando compaiono le cose della scena">{comparse(attiva.pagina).filter((v) => v.entrata || v.uscita).map((v) => <Comparsa key={v.chiave} v={v} s={attiva} zoom={zoom} cambia={(x, g) => scena(attiva.pagina.id, 'Comparsa', (p) => conTempi(p, v.ids, x), g)} />)}</div>}
            <div className="piste-suoni" role="group" aria-label="Suoni" style={audio.length ? { height: `${quante * 50}px` } : undefined}>
              {posti.map(({ a, da }, i) => { const lungo = lunghi[a.risorsa] ?? a.taglio + a.durata, su = scelto.che === 'suono' && scelto.id === a.id; return (
                <div key={a.id} className={`suono ${a.genere}${su ? ' scelto' : ''}${lunghi[a.risorsa] === null ? ' manca' : ''}`} style={{ left: da * zoom, width: Math.max(12, a.durata * zoom), top: `${righe[i]! * 50}px` }}>
                  <button type="button" className="onda" aria-pressed={su} aria-label={`${GENERI[a.genere]}: ${a.nome}, da ${orologio(da)}, ${orologio(a.durata)}`} onClick={() => setScelto({ che: 'suono', id: a.id })} onPointerDown={(e) => { if (e.pointerType === 'touch' && !su) return; presa((dx, g) => { const v = da + dx / zoom, t = aggancia(v), f = aggancia(v + a.durata) - a.durata; unSuono(a.id, 'Sposta il suono', posa(a, t !== v ? t : f), g); })(e); }}
                    onKeyDown={(e) => { const d = e.key === 'ArrowRight' ? 0.1 : e.key === 'ArrowLeft' ? -0.1 : 0; if (d) { e.preventDefault(); unSuono(a.id, 'Sposta il suono', posa(a, da + d), 'tasti'); } else if (e.key === 'Delete') { e.preventDefault(); togliSuono(a.id); } }}><Onda a={a} largo={Math.max(12, a.durata * zoom)} /><span className="taglia">{ICONE[a.genere]}{a.nome}</span></button>
                  <span className="bordo sx" onPointerDown={presa((dx, g) => { const d = Math.max(-Math.min(a.taglio, da), Math.min(a.durata - 0.1, aggancia(da + dx / zoom) - da)); unSuono(a.id, 'Taglia l’inizio', { taglio: a.ripeti ? a.taglio : tondo(a.taglio + d, 0.01), durata: tondo(a.durata - d, 0.01), ...posa(a, da + d) }, g); })} />
                  <span className="bordo dx" onPointerDown={presa((dx, g) => unSuono(a.id, 'Taglia la fine', { durata: Math.max(0.1, Math.min(a.ripeti ? 3600 : lungo - a.taglio, tondo(aggancia(da + a.durata + dx / zoom) - da, 0.01))) }, g))} />
                </div>); })}
              {!audio.length && <p className="minuto">Aggiungi una canzone tua, un rumore o la tua voce. I suoni restano su questo dispositivo; se pubblichi il video, usa musica che hai il diritto di usare.</p>}
            </div>
            <span className="fuori-storia" style={{ left: c.durata * zoom }} aria-hidden="true" />
            <span ref={testina} className="testina" aria-hidden="true" />
          </div>
        </div>
      </div>
      {scelgo && <DaiTuoiSuoni chiudi={() => setScelgo(false)} dopo={mettiSuoni} />}
      {pronti && <SuoniApp chiudi={() => setPronti(false)} dopo={(r) => mettiSuoni([r])} />}
    </Finestra>
  );
}

/** Il punto in cui una cosa compare, e quello in cui sparisce. */
function Comparsa({ v, s, zoom, cambia }: { v: VoceComparsa; s: { inizio: number; durata: number }; zoom: number; cambia: (x: { entrata?: { come: Entrata; dopo: number }; uscita?: { dopo: number } }, gesto: string) => void }): ReactElement {
  const da = v.entrata?.dopo ?? 0, a = v.uscita?.dopo ?? s.durata, tieni = (t: number): number => Math.max(0, Math.min(s.durata, tondo(t)));
  return <span className="comparsa" style={{ left: (s.inizio + da) * zoom, width: Math.max(6, (a - da) * zoom) }} title={v.nome}>{v.entrata && <b onPointerDown={presa((dx, g) => cambia({ entrata: { ...v.entrata!, dopo: Math.min(tieni(da + dx / zoom), v.uscita ? v.uscita.dopo - 0.2 : s.durata - 0.2) } }, g))} />}<i>{v.nome}</i>{v.uscita && <b onPointerDown={presa((dx, g) => cambia({ uscita: { dopo: Math.max(da + 0.2, tieni(a + dx / zoom)) } }, g))} />}</span>;
}

/** L'onda del suono, con le dissolvenze già dentro. */
function Onda({ a, largo }: { a: TracciaAudio; largo: number }): ReactElement {
  const r = useRef<HTMLCanvasElement>(null), w = Math.round(Math.min(2400, largo) / 6) * 6;
  useEffect(() => {
    let vivo = true;
    void suono(a.risorsa).then((b) => {
      const t = r.current; if (!vivo || !t) return; const q = Math.min(2, devicePixelRatio || 1), W = Math.max(6, w * q), H = 40 * q, g = t.getContext('2d')!, p = onda(b, a.risorsa, 1200), giro = Math.max(0.05, b.duration - a.taglio); t.width = W; t.height = H; g.fillStyle = getComputedStyle(t).color;
      for (let x = 0; x < W; x += 3 * q) { const s = (x / W) * a.durata, dove = a.taglio + (a.ripeti ? s % giro : s), v = dove > b.duration ? 0 : p[Math.min(p.length - 1, Math.floor((dove / b.duration) * p.length))]! * Math.min(1, volumeA({ ...a, volume: Math.min(1, 0.35 + a.volume * 0.65) }, s)), h = Math.max(1.5 * q, v * H * 0.92); g.fillRect(x, (H - h) / 2, 2 * q, h); }
    }).catch(() => { /* lo dice la scheda */ });
    return () => { vivo = false; };
  }, [a.risorsa, a.taglio, a.durata, a.volume, a.entra, a.esce, a.ripeti, w]); // eslint-disable-line react-hooks/exhaustive-deps -- conta solo ciò che cambia il disegno
  return <canvas ref={r} aria-hidden="true" />;
}

function SchedaScena({ p, i, tutte, durata, cambia, apri, sposta, rivedi }: { p: Pagina; i: number; tutte: readonly Pagina[]; durata: number; cambia: (nome: string, f: (p: Pagina) => Pagina, gruppo?: string) => void; apri: () => void; sposta: (d: number) => void; rivedi: () => void }): ReactElement {
  const voci = comparse(p), cam = p.camera ?? { come: 'ferma' as const, quanto: 14 }, ultima = i === tutte.length - 1, b = bivio(p), tempi = voci.some((v) => v.entrata || v.uscita);
  return (
    <>
      <header className="riga"><strong className="taglia">{i + 1}. {p.nome}</strong>{tutte.length > 1 && <span className="riga spinge" style={{ gap: 2 }}><button type="button" className="pi mini" aria-label="Sposta prima" title="Sposta prima" disabled={!i} onClick={() => sposta(-1)}><ArrowLeft size={16} /></button><button type="button" className="pi mini" aria-label="Sposta dopo" title="Sposta dopo" disabled={ultima} onClick={() => sposta(1)}><ArrowRight size={16} /></button></span>}</header>
      <div className="due"><Cursore nome="Durata" valore={p.durata} min={0.5} max={30} passo={0.5} base={4} unita=" s" cambia={(v) => cambia('Durata', (q) => ({ ...q, durata: v }), 'durata')} />{!ultima && <Campo nome="Passaggio"><Tendina valore={p.transizione} voci={TRANSIZIONI} cambia={(transizione) => cambia('Transizione', (q) => ({ ...q, transizione }))} /></Campo>}</div>
      {durata > p.durata + 0.01 && <p className="minuto">{`Le battute si leggono una alla volta: in tutto dura ${Math.round(durata * 10) / 10} secondi.`}</p>}
      <div className="due"><Campo nome="Camera"><Tendina valore={cam.come} voci={CAMERE} cambia={(come) => { cambia('Camera', (q) => { const { camera: _prima, ...resto } = q; return come === 'ferma' ? resto : { ...resto, camera: { come, quanto: cam.quanto } }; }); rivedi(); }} /></Campo>{cam.come !== 'ferma' && <Cursore nome="Quanto si muove" valore={cam.quanto} min={3} max={50} base={14} unita="%" cambia={(quanto) => cambia('Camera', (q) => ({ ...q, camera: { come: cam.come, quanto } }), 'camera')} />}</div>
      {haMano(p) && <Levetta nome="Disegni vivi" spiega="Contorni, frecce, tasti e adesivi tremano appena, come rifatti a mano a ogni istante" attiva={!p.fermi} cambia={(v) => cambia(v ? 'Disegni vivi' : 'Disegni fermi', (q) => { const { fermi: _prima, ...resto } = q; return v ? resto : { ...resto, fermi: true }; })} />}
      <CambioLuce p={p} durata={durata} cambia={cambia} rivedi={rivedi} />
      {tutte.length > 1 && <Campo nome="Dopo questa scena"><Tendina valore={p.poi ?? ''} voci={[{ v: '', nome: ultima ? 'La storia finisce' : 'La prossima in fila' }, ...(ultima ? [] : [{ v: 'fine', nome: 'La storia finisce' }]), ...tutte.flatMap((q, j) => (q.id === p.id || j === i + 1 ? [] : [{ v: q.id, nome: `${j + 1}. ${q.nome}`, gruppo: 'Vai a' }]))]} cambia={(v) => cambia('Dopo la scena', (q) => { const { poi: _prima, ...resto } = q; return v ? { ...resto, poi: v } : resto; })} /></Campo>}
      {b && <p className="minuto">Qui la storia si divide: le opzioni di «{b.domanda || 'Scelta'}» portano a scene diverse. Lo vedi con «Guarda», a tutto schermo.</p>}
      <Levetta nome="Qui comincia un capitolo" attiva={!!p.capitolo} cambia={(v) => cambia('Capitolo', (q) => { const { capitolo: _prima, ...resto } = q; return v ? { ...resto, capitolo: { titolo: `Capitolo ${1 + tutte.slice(0, i).filter((x) => x.capitolo).length}`, descrizione: '' } } : resto; })} />
      {p.capitolo && <><Campo nome="Titolo del capitolo"><Testo value={p.capitolo.titolo} maxLength={120} onChange={(e) => cambia('Capitolo', (q) => ({ ...q, capitolo: { ...q.capitolo!, titolo: e.target.value } }), 'capitolo')} /></Campo><Area value={p.capitolo.descrizione} maxLength={800} placeholder="Che cosa succede in questo capitolo" aria-label="Descrizione del capitolo" onChange={(e) => cambia('Capitolo', (q) => ({ ...q, capitolo: { ...q.capitolo!, descrizione: e.target.value } }), 'capitolo-d')} /></>}
      {voci.length > 0 && <section className="comparse"><h3 className="titoletto">Quando compaiono</h3>
        <div className="riga capo"><button type="button" className="p piccolo" onClick={() => { cambia('Una cosa alla volta', (q) => unaAllaVolta(q, durata)); rivedi(); }}>Una cosa alla volta</button>{tempi && <button type="button" className="p piccolo vuoto" onClick={() => cambia('Tutto da subito', tuttoSubito)}>Tutto da subito</button>}</div>
        <ul>{voci.map((v) => <li key={v.chiave}><div className="riga"><span className="taglia">{v.nome}</span><select className="testo corto" aria-label={`Come compare «${v.nome}»`} value={v.entrata?.come ?? 'subito'} onChange={(e) => { const x = e.target.value as 'subito' | Entrata; cambia('Comparsa', (q) => conTempi(q, v.ids, { entrata: x === 'subito' ? null : { come: x, dopo: v.entrata?.dopo ?? 0.5 } })); }}>{Object.entries(ENTRATE).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></div>
          {v.entrata && <Cursore nome="Dopo" valore={v.entrata.dopo} min={0} max={Math.max(1, Math.floor(durata * 10) / 10)} passo={0.1} unita=" s" cambia={(dopo) => cambia('Comparsa', (q) => conTempi(q, v.ids, { entrata: { come: v.entrata!.come, dopo } }), `entra-${v.chiave}`)} />}
          {v.uscita ? <div className="riga"><Cursore nome="Sparisce dopo" valore={v.uscita.dopo} min={0.2} max={Math.max(1, Math.floor(durata * 10) / 10)} passo={0.1} unita=" s" cambia={(dopo) => cambia('Comparsa', (q) => conTempi(q, v.ids, { uscita: { dopo } }), `esce-${v.chiave}`)} /><button type="button" className="pi mini" aria-label="Resta fino alla fine" title="Resta fino alla fine" onClick={() => cambia('Comparsa', (q) => conTempi(q, v.ids, { uscita: null }))}><Trash2 size={15} /></button></div> : <button type="button" className="p piccolo vuoto" onClick={() => cambia('Comparsa', (q) => conTempi(q, v.ids, { uscita: { dopo: tondo(Math.max((v.entrata?.dopo ?? 0) + 1, durata * 0.75)) } }))}>Fallo sparire prima della fine</button>}</li>)}</ul></section>}
      <button type="button" className="p piccolo" onClick={apri}>Apri questa scena nell’editor</button>
    </>
  );
}

/** La luce della foto passa da un'atmosfera all'altra mentre la scena va avanti: dal tramonto alla notte, dal sole alla tempesta. */
function CambioLuce({ p, durata, cambia, rivedi }: { p: Pagina; durata: number; cambia: (nome: string, f: (p: Pagina) => Pagina, gruppo?: string) => void; rivedi: () => void }): ReactElement | null {
  const l = p.elementi.filter((e): e is ElFoto => e.tipo === 'foto' && !!e.risorsa && e.visibile), f = l.find((e) => e.principale) ?? l[0]; if (!f) return null;
  const x = f.cambio, ora = x ? PRESET.find((q) => JSON.stringify(conPreset(f.regolazioni, q.valori)) === JSON.stringify(x.verso))?.id ?? 'altro' : '', su = (nome: string, c: ElFoto['cambio'], g?: string): void => cambia(nome, (q) => ({ ...q, elementi: q.elementi.map((e) => { if (e.id !== f.id || e.tipo !== 'foto') return e; const n = { ...e }; if (c) n.cambio = c; else delete n.cambio; return n; }) }), g), max = Math.max(1, Math.floor(durata * 10) / 10);
  return <><Campo nome="La luce cambia"><Tendina valore={ora} voci={[{ v: '', nome: 'Resta com’è' }, ...PRESET.map((q) => ({ v: q.id, nome: q.nome, gruppo: 'Diventa' })), ...(ora === 'altro' ? [{ v: 'altro', nome: 'Personale', gruppo: 'Diventa' }] : [])]} cambia={(v) => { const q = PRESET.find((y) => y.id === v); if (v === 'altro') return; su('La luce cambia', q ? { verso: conPreset(f.regolazioni, q.valori), dopo: x?.dopo ?? tondo(durata * 0.25), durata: x?.durata ?? tondo(Math.max(0.5, durata * 0.45)) } : undefined); rivedi(); }} /></Campo>
    {x && <div className="due"><Cursore nome="Comincia dopo" valore={x.dopo} min={0} max={max} passo={0.1} unita=" s" cambia={(dopo) => su('La luce cambia', { ...x, dopo }, 'luce-dopo')} /><Cursore nome="In quanto tempo" valore={x.durata} min={0.1} max={max} passo={0.1} unita=" s" cambia={(d) => su('La luce cambia', { ...x, durata: d }, 'luce-durata')} /></div>}</>;
}

function SchedaSuono({ a, da, lungo, scene, durata, cambia, sposta, lega, dividi, ritma, elimina }: { a: TracciaAudio; da: number; /** Secondi del file; null se non c'è più. */ lungo: number | null | undefined; scene: readonly Pagina[]; testina: number; durata: number; cambia: (nome: string, x: Partial<TracciaAudio>, gruppo?: string) => void; sposta: (t: number) => void; lega: (scena: Id | null) => void; dividi: () => void; /** Solo per una musica, quando le scene sono più di una. */ ritma: (() => void) | undefined; elimina: () => void }): ReactElement {
  const max = lungo ?? a.taglio + a.durata, resta = Math.max(0.1, max - a.taglio), dec = (v: number): number => Math.floor(v * 10) / 10;
  return (
    <>
      <header className="riga"><span className="riga" style={{ minWidth: 0 }}>{ICONE[a.genere]}<strong className="taglia">{a.nome}</strong></span><button type="button" className="pi mini spinge" aria-label="Togli il suono" title="Togli il suono" onClick={elimina}><Trash2 size={16} /></button></header>
      {lungo === null && <p className="errore-campo" role="alert">Questo file non è più su questo dispositivo: aggiungilo di nuovo.</p>}
      {ritma && <button type="button" className="p" title="Allunga o accorcia ogni scena quanto basta perché cambi su un battito" onClick={ritma}><Metronome size={17} />Cambia scena a tempo di musica</button>}
      <div className="due"><Campo nome="Nome"><Testo value={a.nome} maxLength={120} onChange={(e) => cambia('Nome del suono', { nome: e.target.value }, 'nome-suono')} /></Campo><Campo nome="Che cos’è"><Tendina valore={a.genere} voci={GENERI} cambia={(genere) => cambia('Tipo di suono', { genere })} /></Campo></div>
      <div className="riga"><Volume2 size={18} aria-hidden="true" /><div style={{ flex: 1 }}><Cursore nome="Volume" valore={a.volume * 100} min={0} max={150} base={100} unita="%" cambia={(v) => cambia('Volume', { volume: v / 100 }, 'volume')} /></div></div>
      <div className="due"><Cursore nome="Comincia a" valore={dec(da)} min={0} max={Math.max(1, dec(Math.max(durata, da)))} passo={0.1} unita=" s" cambia={sposta} /><Cursore nome="Dura" valore={dec(a.durata)} min={0.1} max={Math.max(0.2, a.ripeti ? Math.max(dec(durata), dec(a.durata)) : Math.ceil(resta * 10) / 10)} passo={0.1} unita=" s" cambia={(v) => cambia('Durata del suono', { durata: a.ripeti ? v : Math.min(v, resta) }, 'durata-suono')} /></div>
      <div className="due"><Cursore nome="Entra in" valore={a.entra} min={0} max={10} passo={0.1} base={0} unita=" s" cambia={(entra) => cambia('Dissolvenza', { entra }, 'entra')} /><Cursore nome="Esce in" valore={a.esce} min={0} max={10} passo={0.1} base={0} unita=" s" cambia={(esce) => cambia('Dissolvenza', { esce }, 'esce')} /></div>
      {max > 1 && <Cursore nome="Salta l’inizio del file" valore={dec(a.taglio)} min={0} max={dec(max - 0.2)} passo={0.1} base={0} unita=" s" cambia={(v) => cambia('Taglia l’inizio', { taglio: v, durata: a.ripeti ? a.durata : Math.min(a.durata, max - v) }, 'taglio')} />}
      <Campo nome="Segue"><Tendina valore={a.scena ?? ''} voci={[{ v: '', nome: 'Tutta la storia' }, ...scene.map((p, i) => ({ v: p.id, nome: `${i + 1}. ${p.nome}`, gruppo: 'Una scena' }))]} cambia={(v) => lega(v || null)} /></Campo>
      <p className="minuto">{a.scena ? 'Se sposti la scena, il suono va con lei.' : 'Resta dov’è anche se le scene cambiano ordine.'}</p>
      <Levetta nome="Ricomincia da capo quando finisce" attiva={a.ripeti} cambia={(ripeti) => cambia('Ripeti il suono', { ripeti, durata: ripeti ? Math.max(a.durata, tondo(durata - da, 0.01)) : Math.min(a.durata, resta) })} />
      <button type="button" className="p piccolo" onClick={dividi}><Scissors size={15} />Dividi dove sta la linea</button>
    </>
  );
}
