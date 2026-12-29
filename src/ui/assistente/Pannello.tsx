// Il pannello dell'assistente: a destra sul computer, un foglio a tre altezze sul telefono. La scena resta in vista accanto o sopra, e niente cambia finché non si preme «Applica».
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent as Tasto, type ReactElement, type ReactNode } from 'react';
import { ArrowUp, Check, Contrast, Crosshair, ExternalLink, Eye, ImagePlus, LoaderCircle, Plus, RotateCcw, Settings, Trash2, TriangleAlert, Undo2, UserRound, X, Zap } from 'lucide-react';
import type { Bozza, Trovata } from '../../ai/bozza.ts';
import { NOMI_ORIGINE } from '../../ai/frasi.ts';
import { motore } from '../../ai/motori.ts';
import { dice, NOMI_PERMESSI, strumento } from '../../ai/strumenti.ts';
import { componente } from '../../modelli/componenti.ts';
import { capitoli } from '../../modelli/capitoli.ts';
import { suonoPronto } from '../../dati/sintesi.ts';
import { PRONTO } from '../../dati/sintetizza.ts';
import { Ascolta, useLettore } from '../suoni.tsx';
import { dataLunga } from '../../dati/ricordi.ts';
import { t, tn } from '../../nucleo/lingue.ts';
import { temaDi } from '../../nucleo/valori.ts';
import { useEditoreAperto } from '../aperto.ts';
import { avvisa, PostoAvvisi, segnalaErrore } from '../avvisi.tsx';
import { Foto, ScegliFoto } from '../comuni.tsx';
import { Disegno } from '../disegno.tsx';
import { Foglio } from '../Foglio.tsx';
import { AnteprimaComponente, AnteprimaPagina } from '../editor/anteprime.tsx';
import { NOMI_CASSETTI } from '../editor/nomi-cassetti.ts';
import type { NomeCassetto } from '../editor/stato.ts';
import { usePercorso, vai } from '../percorso.ts';
import { cambiaAssistente, preferenze, segnaColore, temi, usePreferenze, useStabile, useTelefono } from '../usa.ts';
import { permessoAi } from '../occhi.ts';
import * as cervello from './cervello.ts';
import { avvia, useAutomazioni } from './flussi.ts';
import { ESEMPI, idee } from './idee.ts';
import { daModello } from '../nuovi.ts';
import './assistente.css';

const useStatoAi = (): cervello.Stato => useSyncExternalStore(cervello.iscrivi, cervello.statoOra);

export default function Pannello(): ReactElement | null {
  const s = useStatoAi(), ed = useEditoreAperto(), telefono = useTelefono(), { assistente } = usePreferenze(), p = usePercorso(), corpo = useRef<HTMLDivElement>(null), campo = useRef<HTMLTextAreaElement>(null), prima = useRef<Element | null>(null);
  const [, rifai] = useState(0); useEffect(() => ed?.iscrivi(() => rifai((n) => n + 1)), [ed]); // i suggerimenti seguono ciò che c'è nella scena
  useEffect(() => { prima.current = document.activeElement; if (!matchMedia('(pointer: coarse)').matches) campo.current?.focus(); return () => { if (prima.current instanceof HTMLElement && prima.current.isConnected) prima.current.focus({ preventScroll: true }); }; }, []);
  const ultimo = s.turni.at(-1), segno = `${ultimo?.id ?? ''}${ultimo?.stato ?? ''}`; useEffect(() => { const c = corpo.current; if (c) c.scrollTo({ top: c.scrollHeight, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }, [segno]);
  useEffect(() => { const b = corpo.current; if (!b) return; const o = new ResizeObserver(() => { if (cervello.statoOra().turni.at(-1)?.stato === 'pronto') b.scrollTop = b.scrollHeight; }); o.observe(b); for (const x of b.children) o.observe(x); return () => o.disconnect(); }, [segno]);
  const m = cervello.momento(s.allegate.length), dove = ed ? t('Scena «{1}»', ed.stato.progetto.titolo) : p[0] === 'collezione' ? 'Collezione' : p[0] === 'diario' ? 'Diario' : p[0] === 'libreria' ? 'Libreria' : p[0] === 'studio' ? 'Studio' : t('Tutta l’app'), chi = motore(assistente.motore), livello = { 1: 'consiglia e basta', 2: 'prepara e ti mostra', 3: 'fa subito, tu puoi annullare' }[assistente.livello];
  const chiudi = (): void => cervello.apri(false), tasto = (e: Tasto): void => { if (e.key === 'Escape' && !document.querySelector('dialog[open], .menu')) { e.stopPropagation(); chiudi(); } };
  // Sul telefono il resto dell'app si stringe sopra il foglio: così si vede la scena che cambia mentre lo si chiede
  const basso = useRef<HTMLDivElement>(null); useLayoutEffect(() => { const f = basso.current?.querySelector<HTMLElement>('.foglio-basso'), d = document.documentElement.style; if (!telefono || !f) return; const o = new ResizeObserver(() => { d.setProperty('--alto-ai', `${f.offsetHeight}px`); d.setProperty('--largo-ai', `${f.offsetWidth}px`); }); o.observe(f); return () => { o.disconnect(); d.removeProperty('--alto-ai'); d.removeProperty('--largo-ai'); }; }, [telefono]);
  // «Indietro» chiude l'assistente prima di toccare ciò che c'è sotto; da quasi tutto a metà ci pensa il foglio
  const indietro = useStabile((e: Event): void => { if (document.querySelector('dialog[open], .menu, .a-tutto-schermo') || basso.current?.querySelector('[data-alta="alta"]')) return; e.preventDefault(); e.stopImmediatePropagation(); chiudi(); }); useEffect(() => { document.addEventListener('indietro', indietro, true); return () => document.removeEventListener('indietro', indietro, true); }, [indietro]);
  const faccia = <span className="faccia"><Disegno chiave="luccichii" lato={30} spessore={6} /></span>, comandi = <>{s.turni.length > 0 && <button type="button" className="pi mini" aria-label="Svuota la conversazione" title="Svuota la conversazione" onClick={cervello.svuotaTurni}><Trash2 size={17} /></button>}<a className="pi mini" href="#/assistente" aria-label="Impostazioni dell’assistente" title="Impostazioni dell’assistente" onClick={() => { if (telefono) chiudi(); }}><Settings size={18} /></a><button type="button" className="pi mini" aria-label="Chiudi l’assistente" title="Chiudi" onClick={chiudi}><X size={19} /></button></>;
  const filo = (
    <div ref={corpo} className="filo" role="log" aria-live="polite">
      {!s.turni.length && <div className="benvenuto-ai"><p className="mano">Che cosa facciamo?</p><p className="tenue">Scrivilo come lo diresti a un amico. Io preparo, tu guardi e decidi: finché non premi «Applica» non cambia niente.</p></div>}
      {s.turni.map((q) => <Scheda key={q.id} q={q} telefono={telefono} />)}
    </div>
  ), sotto = <><Ingresso campo={campo} s={s} m={m} /><p className="minuto stato-ai">{t('Modo: {1}.', t(livello))} {chi ? t('Scrive: {1}.', t(chi.nome)) : t('Senza motori esterni.')} <a href="#/assistente">Cambia</a></p></>;
  if (telefono) return <div ref={basso} className="assistente dal-basso" onKeyDown={tasto}><PostoAvvisi /><Foglio nome="assistente" className="foglio-ai" etichetta="Assistente" titolo={<><span className="nascosto">Assistente</span>{dove}</>} chiudi={chiudi} azioni={comandi} corpo="filo-fuori" sotto={sotto}>{filo}</Foglio></div>;
  return (
    <aside className="assistente" aria-label="Assistente" onKeyDown={tasto}>
      <header>{faccia}<div className="chi"><h2>Assistente</h2><p className="minuto taglia">{dove}</p></div>{comandi}</header>
      {filo}{sotto}
    </aside>
  );
}

/** «Su «Gatto»»: dice di che cosa si sta parlando, quando nella scena qualcosa è scelto. */
function Soggetto(): ReactElement | null {
  const ed = useEditoreAperto(), l = ed?.sceltiEl ?? []; if (!ed || !l.length || (l.length === 1 && l[0]!.tipo === 'foto' && l[0]!.principale)) return null;
  return <p className="su-cosa"><Crosshair size={15} /><span className="taglia">{l.length === 1 ? t('Su «{1}»', l[0]!.nome) : tn(l.length, 'Su un elemento', 'Su {1} elementi')}</span><button type="button" className="pi mini" aria-label="Lascia la scelta" title="Lascia la scelta: si parla di tutta la scena" onClick={() => ed.scegli([])}><X size={15} /></button></p>;
}

function Ingresso({ campo, s, m }: { campo: React.RefObject<HTMLTextAreaElement | null>; s: cervello.Stato; m: ReturnType<typeof cervello.momento> }): ReactElement {
  const lavora = s.turni.some((q) => q.stato === 'lavora'), l = idee(m), mie = (useAutomazioni() ?? []).filter((a) => a.accesa && a.evento === 'mano' && a.azioni.length && (m.aperto || m.foto > 0 || !a.azioni.some((p) => ['pagina', 'nuovo'].includes(strumento(p.strumento)?.dove ?? '')))).slice(0, 6), manda = (): void => { if (!s.bozzaTesto.trim() || lavora) return; void cervello.chiedi(s.bozzaTesto); };
  useEffect(() => { const c = campo.current; if (!c) return; c.style.height = 'auto'; c.style.height = `${Math.min(140, c.scrollHeight + 2)}px`; }, [s.bozzaTesto, campo]);
  return (
    <form className="ingresso" onSubmit={(e) => { e.preventDefault(); manda(); }}>
      <Soggetto />
      {!lavora && <div className="gettoni idee" role="group" aria-label="Suggerimenti">{mie.map((a) => <button key={a.id} type="button" className="gettone mia" title={a.descrizione || undefined} onClick={() => { const foto = s.allegate; void avvia(a, { foto, progettoId: null, giocoId: null }, true).catch((e: unknown) => segnalaErrore(e)); }}><Zap size={13} />{a.nome}</button>)}{l.map((x) => <button key={x.testo} type="button" className="gettone" onClick={() => void cervello.chiedi(t(x.testo), undefined, x.passi)}>{t(x.testo)}</button>)}</div>}
      {s.allegate.length > 0 && <div className="allegate">{s.allegate.map((f) => <span key={f.id}><Foto id={f.id} alt={f.nome} /><button type="button" className="pi" aria-label={`Togli «${f.nome}»`} onClick={() => cervello.togliAllegata(f.id)}><X size={13} /></button></span>)}</div>}
      <div className="riga-ingresso"><ScegliFoto piu className="pi" etichetta="Aggiungi foto alla richiesta" dopo={(v) => cervello.allega(v)}><ImagePlus size={20} /></ScegliFoto><textarea ref={campo} rows={1} className="testo" aria-label="Scrivi che cosa vuoi fare" placeholder={s.allegate.length ? 'Che cosa ne faccio?' : m.scelti && m.scelto !== 'foto' ? 'Più grande, rosso, togli…' : 'Scrivi che cosa vuoi fare'} maxLength={600} value={s.bozzaTesto} onChange={(e) => cervello.scriviBozza(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); manda(); } }} /><button type="submit" className="pi manda" aria-label="Manda" disabled={!s.bozzaTesto.trim() || lavora}><ArrowUp size={20} /></button></div>
    </form>
  );
}

// ── Una richiesta e ciò che ne è venuto ─────────────────────────────────────────────────────────────────────

function Scheda({ q, telefono }: { q: cervello.Turno; telefono: boolean }): ReactElement {
  const b = q.bozza, pronto = q.stato === 'pronto', vaiA = (dove: string): void => { vai(dove); if (telefono) cervello.apri(false); };
  return (
    <article className={`turno ${q.stato}`}>
      {q.flusso ? <p className="da-auto"><Zap size={15} /><strong>{q.flusso.nome}</strong><span className="minuto">Automazione</span></p> : <p className="richiesta">{q.richiesta}</p>}
      {q.foto.length > 0 && <div className="allegate piccole">{q.foto.slice(0, 8).map((f) => <Foto key={f.id} id={f.id} alt={f.nome} />)}{q.foto.length > 8 && <span className="minuto">+{q.foto.length - 8}</span>}</div>}
      <div className="risposta">
        {q.passi.length > 0 && <Passi q={q} />}
        {q.detto && <p>{q.detto}</p>}
        {q.stato === 'lavora' && <div className="al-lavoro" role="status"><LoaderCircle size={18} className="gira" /><span>{q.fase || 'Un momento…'}</span><button type="button" className="p piccolo" onClick={() => cervello.ferma(q.id)}>Interrompi</button></div>}
        {q.stato === 'consigli' && <Consigli q={q} />}
        {b && (pronto || q.stato === 'risposta') && <Contenuto q={q} b={b} vaiA={vaiA} />}
        {b && q.stato === 'fatto' && b.note.length > 0 && <Note b={b} />}
        {q.errore && <Problema q={q} />}
        {pronto && b && <div className="riga capo azioni-turno"><button type="button" className="p primo" disabled={b.cambi.length > 0 && !b.cambi.some((c) => c.acceso)} onClick={() => void cervello.applica(q.id)}><Check size={17} />{b.come === 'nuovo' ? 'Crea' : b.ricordo ? 'Salva il ricordo' : b.voce ? 'Metti nel diario' : b.varianti.length ? 'Usa questo stile' : b.cambi.length ? tn(b.cambi.filter((c) => c.acceso).length, 'Applica {1} cosa', 'Applica {1} cose') : 'Applica'}</button>{b.varianti.length > 0 && <button type="button" className="p" onClick={() => void cervello.applica(q.id, true)}>Tienile tutte</button>}<button type="button" className="p vuoto" onClick={() => cervello.scarta(q.id)}>Lascia perdere</button></div>}
        {pronto && !b && <p className="tenue">Nessun passo acceso: riaccendine uno, oppure lascia perdere.</p>}
        {q.esito && <p className={`esito-ai ${q.stato}`} role="status">{q.stato === 'fatto' && <Check size={16} />}{q.esito}</p>}
        {(q.disfa || q.apri) && <div className="riga capo">{q.apri && !location.hash.startsWith(`#${q.apri}`) && <button type="button" className="p piccolo" onClick={() => vaiA(q.apri!)}><ExternalLink size={15} />Apri</button>}{q.disfa && <button type="button" className="p piccolo" onClick={() => void cervello.disfa(q.id)}><Undo2 size={15} />{t('Annulla¦passo')}</button>}</div>}
        {q.motore && q.modello && <p className="minuto">{q.motore === 'browser' ? t('Capito dal modello del browser.') : t('Capito da {1}.', q.modello)}</p>}
      </div>
    </article>
  );
}

function Passi({ q }: { q: cervello.Turno }): ReactElement {
  const fermi = q.stato === 'pronto' || q.stato === 'errore', soli = q.passi.length === 1 && !q.passi[0]!.manca;
  return (
    <ul className="passi">{q.passi.map((p, i) => { const s = strumento(p.passo.strumento), testo = dice(p.passo); return (
      <li key={i} className={`${p.acceso ? '' : 'spento '}${p.esito}`}>
        {fermi && !soli && !p.manca ? <button type="button" className="bolla" role="checkbox" aria-checked={p.acceso} aria-label={testo} title={p.acceso ? 'Toccalo per toglierlo dalla bozza' : 'Toccalo per rimetterlo'} onClick={() => cervello.alterna(q.id, i)}>{p.acceso && <Check size={13} />}</button> : <span className="bolla ferma" aria-hidden="true">{p.esito === 'fatto' ? <Check size={13} /> : p.esito === 'no' || p.manca ? <X size={13} /> : ''}</span>}
        <span>{testo}{p.manca && p.manca !== 'occhi' && s?.permesso && <span className="minuto manca">{t('Hai tolto il permesso «{1}».', t(NOMI_PERMESSI[s.permesso].nome))} <button type="button" className="link" onClick={() => { cambiaAssistente({ permessi: { ...preferenze().assistente.permessi, [s.permesso!]: true } }); void cervello.rifai(q.id); }}>Ridammelo</button></span>}{p.manca === 'occhi' && <span className="minuto manca">Serve il riconoscimento delle foto. <button type="button" className="link" onClick={() => void permessoAi().then((si) => { if (si) void cervello.rifai(q.id); })}>Attivalo</button></span>}{p.perche && q.passi.length > 1 && <span className="minuto manca">{p.perche}</span>}</span>
      </li>); })}</ul>
  );
}

/** Livello 1: dice che cosa farebbe e porta nel posto giusto per farlo a mano. */
function Consigli({ q }: { q: cervello.Turno }): ReactElement {
  const ed = useEditoreAperto(), mano = [...new Set(q.passi.map((p) => strumento(p.passo.strumento)?.mano).filter(Boolean))] as NomeCassetto[];
  return <><p className="tenue">Farei così. In questo modo consiglio soltanto: il lavoro lo fai tu.</p><div className="riga capo">{ed && mano.map((c) => <button key={c} type="button" className="p piccolo" onClick={() => ed.apri(c, true)}><Eye size={15} />{t('Mostrami dove: {1}', t(NOMI_CASSETTI[c] ?? c))}</button>)}<button type="button" className="p piccolo" onClick={() => { cambiaAssistente({ livello: 2 }); void cervello.rifai(q.id); }}>Preparalo tu</button></div></>;
}

function Problema({ q }: { q: cervello.Turno }): ReactElement {
  const foto = !q.foto.length && /foto|photo|imagen|Foto/i.test(q.errore) && q.passi.length > 0, { assistente } = usePreferenze();
  return <><p className="guaio"><TriangleAlert size={17} />{q.errore}</p>{q.passi.length > 0 ? <div className="riga capo">{foto && <ScegliFoto piu className="p piccolo primo" dopo={(v) => cervello.rifai(q.id, { foto: v })}><Plus size={15} />Aggiungi le foto</ScegliFoto>}<button type="button" className="p piccolo" onClick={() => void cervello.rifai(q.id)}><RotateCcw size={15} />Riprova</button></div> : <>{/* Senza passi l'errore è del motore: può andare meglio la seconda volta. Senza motore la stessa frase darebbe la stessa risposta */ assistente.motore && <div className="riga capo"><button type="button" className="p piccolo" onClick={() => void cervello.chiedi(q.richiesta, q.foto)}><RotateCcw size={15} />Riprova</button></div>}<Aiuto breve /></>}</>;
}
function Aiuto({ breve }: { breve?: boolean }): ReactElement { return <div className="aiuto-ai">{ESEMPI.slice(0, breve ? 1 : 9).map((g) => <section key={g.nome}><h3 className="titoletto">{t(g.nome)}</h3><ul>{g.frasi.slice(0, breve ? 3 : 9).map((f) => <li key={f}><button type="button" className="link" onClick={() => { cervello.scriviBozza(t(f)); document.querySelector<HTMLElement>('.assistente textarea')?.focus(); }}>{t(f)}</button></li>)}</ul></section>)}</div>; }

// ── La bozza ────────────────────────────────────────────────────────────────────────────────────────────────

function Note({ b }: { b: Bozza }): ReactElement {
  return <ul className="note-ai">{b.note.map((n, i) => <li key={i} className={n.avverte ? 'avverte' : undefined}><span>{n.testo}{n.origine && <>{' '}<em>{t(NOMI_ORIGINE[n.origine])}</em></>}</span>{n.colori && <span className="campioni-ai">{n.colori.map((c) => <i key={c} style={{ background: c }} title={c}><span className="nascosto">{c}</span></i>)}<button type="button" className="p piccolo" onClick={() => { for (const c of [...n.colori!].reverse()) segnaColore(c); avvisa('Li trovi accanto agli altri colori, ovunque si scelga un colore.'); }}>Tienili tra i miei</button></span>}</li>)}</ul>;
}

function Contenuto({ q, b, vaiA }: { q: cervello.Turno; b: Bozza; vaiA: (d: string) => void }): ReactElement {
  if (b.comando === 'aiuto') return <><p>Posso preparare scene, storie e album, cercare e mettere in ordine. Tocca una frase per provarla.</p><Aiuto /></>;
  return (
    <>
      {b.come === 'aperta' && !b.tutte && !b.varianti.length && b.pagine[0] && q.base && b.pagine[0] !== q.base && <PrimaDopo prima={q.base} dopo={b.pagine[0]} />}
      {b.come === 'aperta' && b.tutte && <Storia q={q} b={b} />}
      {b.suoni.length > 0 && <Suoni b={b} />}
      {b.personaggio && <div className="ricordo-ai"><span className="volto" style={b.personaggio.colore ? { borderColor: b.personaggio.colore } : undefined}>{b.personaggio.ritratto ? <Foto id={b.personaggio.ritratto} alt="" /> : <UserRound size={28} />}</span><div className="colonna"><strong>{b.personaggio.nome}</strong><p className="minuto">Personaggio</p></div></div>}
      {b.varianti.length > 0 && <div className="varianti" role="radiogroup" aria-label="Scegli uno stile">{b.varianti.map((v, i) => <button key={i} type="button" role="radio" aria-checked={i === b.variante} onClick={() => cervello.scegliVariante(q.id, i)}><AnteprimaPagina p={v.pagina} lato={300} alt="" /><span>{v.nome}</span></button>)}</div>}
      {b.come === 'nuovo' && b.nuovo && <><label className="campo"><span className="nome">Titolo</span><input className="testo" value={b.nuovo.dati.titolo ?? ''} maxLength={120} onChange={(e) => cervello.correggiTitolo(q.id, e.target.value)} /></label><div className="pagine-ai">{b.pagine.map((p, i) => <figure key={p.id}><AnteprimaPagina p={p} lato={260} alt={t('Pagina {1}', i + 1)} />{b.pagine.length > 1 && <figcaption className="minuto taglia">{p.nome}</figcaption>}</figure>)}</div></>}
      {b.ricordo && <div className="ricordo-ai">{b.ricordo.foto[0] && <Foto id={b.ricordo.foto[0]} alt="" />}<div className="colonna"><label className="campo"><span className="nome">Titolo</span><input className="testo" value={b.ricordo.titolo} maxLength={120} onChange={(e) => cervello.correggiTitolo(q.id, e.target.value)} /></label><p className="minuto">{dataLunga(b.ricordo.data)}{b.ricordo.tag.length ? ` · ${b.ricordo.tag.join(', ')}` : ''}</p></div></div>}
      {b.voce && <div className="ricordo-ai">{b.voce.fogli[0]?.foto[0] && <Foto id={b.voce.fogli[0].foto[0]} alt="" />}<div className="colonna"><label className="campo"><span className="nome">Titolo</span><input className="testo" value={b.voce.titolo} maxLength={120} onChange={(e) => cervello.correggiTitolo(q.id, e.target.value)} /></label><p className="minuto">{[dataLunga(b.voce.data), b.voce.luogo, tn(b.voce.fogli.reduce((n, f) => n + f.foto.length, 0), '{1} foto', '{1} foto'), b.voce.tag.join(', ')].filter(Boolean).join(' · ')}</p></div></div>}
      {b.proposte && <ProposteTesto q={q} b={b} />}
      {b.cambi.length > 0 && <Cambi q={q} b={b} />}
      <Note b={b} />
      {b.trovate.length > 0 && <Trovate b={b} vaiA={vaiA} />}
    </>
  );
}

/** Che cosa cambia nella storia: l'ordine, i capitoli, e solo le scene che si vedono diverse. */
function Storia({ q, b }: { q: cervello.Turno; b: Bozza }): ReactElement | null {
  const basi = new Map((q.basi ?? []).map((p) => [p.id, p])), ordine = b.pagine.some((p, i) => p.id !== q.basi?.[i]?.id), cambiate = b.pagine.filter((p) => p !== basi.get(p.id)), viste = b.pagine.filter((p) => { const x = basi.get(p.id); return !x || x.elementi !== p.elementi || x.w !== p.w || x.h !== p.h || x.sfondo !== p.sfondo || x.modo !== p.modo; }), cap = b.pagine.some((p) => p.capitolo?.titolo !== basi.get(p.id)?.capitolo?.titolo) ? capitoli(b.pagine).filter((c) => c.id) : [];
  if (!ordine && !cambiate.length) return null;
  return <>{cambiate.length > 0 && <p className="minuto">{tn(cambiate.length, 'Cambia una scena.', 'Cambiano {1} scene.')}</p>}{cap.length > 0 && <ol className="capitoli-ai">{cap.map((c) => <li key={c.id}><strong>{c.titolo}</strong> <span className="minuto">{c.a - c.da > 1 ? t('scene {1}–{2}', c.da + 1, c.a) : t('scena {1}', c.da + 1)}</span></li>)}</ol>}{(ordine || viste.length > 0) && <div className="pagine-ai">{(ordine ? b.pagine : viste).map((p) => <figure key={p.id}><AnteprimaPagina p={p} lato={260} alt={t('Pagina {1}', b.pagine.indexOf(p) + 1)} /><figcaption className="minuto taglia">{ordine ? `${b.pagine.indexOf(p) + 1}. ` : ''}{p.nome}</figcaption></figure>)}</div>}</>;
}
/** I suoni che si aggiungerebbero, da ascoltare prima di dire di sì. */
function Suoni({ b }: { b: Bozza }): ReactElement { const l = useLettore(); return <ul className="suoni-ai">{b.suoni.map((s) => { const x = suonoPronto(s.ricetta.split('/')[0]!); return x ? <li key={s.ricetta}><Ascolta x={{ id: PRONTO + s.ricetta, nome: x.nome }} l={l} piccolo /><Disegno chiave={x.disegno} lato={30} spessore={3} /><span><strong>{x.nome}</strong> <span className="minuto">{x.spiega}</span></span></li> : null; })}</ul>; }

function PrimaDopo({ prima, dopo }: { prima: NonNullable<cervello.Turno['base']>; dopo: NonNullable<cervello.Turno['base']> }): ReactElement {
  const [vede, set] = useState(false);
  return <figure className="prima-dopo"><span style={{ display: vede ? 'block' : 'none' }}><AnteprimaPagina p={prima} lato={420} alt="Com’è adesso" /></span><span style={{ display: vede ? 'none' : 'block' }}><AnteprimaPagina p={dopo} lato={420} alt="Come diventa" /></span><button type="button" className="p piccolo" onClick={() => set(!vede)}><Contrast size={15} />{vede ? 'Vedi come diventa' : 'Vedi com’è adesso'}</button></figure>;
}

function ProposteTesto({ q, b }: { q: cervello.Turno; b: Bozza }): ReactElement {
  const p = b.proposte!, scelta = p.voci[p.scelta]!;
  return <div className="proposte"><div role="radiogroup" aria-label="Scegli un testo">{p.voci.map((v, i) => <button key={i} type="button" role="radio" aria-checked={i === p.scelta} onClick={() => cervello.scegliProposta(q.id, i)}><span>{v.testo}{v.opzioni && <span className="minuto"> {v.opzioni.join(' / ')}</span>}</span><em>{t(NOMI_ORIGINE[v.origine])}</em></button>)}</div><label className="campo"><span className="nome">Correggilo se vuoi</span><input className="testo" value={scelta.testo} maxLength={240} onChange={(e) => cervello.correggiProposta(q.id, e.target.value)} /></label></div>;
}

function Cambi({ q, b }: { q: cervello.Turno; b: Bozza }): ReactElement {
  const accesi = b.cambi.filter((c) => c.acceso).length;
  return <div className="cambi"><div className="riga"><strong>{tn(accesi, '{1} cosa da cambiare', '{1} cose da cambiare')}</strong><button type="button" className="link spinge" onClick={() => cervello.accendiCambio(q.id, accesi === b.cambi.length ? 'nessuno' : 'tutti')}>{accesi === b.cambi.length ? 'Nessuna' : 'Tutte'}</button></div><ul>{b.cambi.map((c) => <li key={c.id}><label><input type="checkbox" checked={c.acceso} onChange={() => cervello.accendiCambio(q.id, c.id)} /><span><strong>{c.titolo}</strong><span className="minuto">{c.che}</span></span></label></li>)}</ul></div>;
}

function Trovate({ b, vaiA }: { b: Bozza; vaiA: (d: string) => void }): ReactElement {
  const ed = useEditoreAperto(), tema = useMemo(() => temaDi(preferenze().tema, temi()), []), pezzi = b.trovate.filter((x) => x.tipo === 'pezzo'), modelli = b.trovate.filter((x) => x.tipo === 'modello'), altre = b.trovate.filter((x) => x.tipo !== 'pezzo' && x.tipo !== 'modello');
  const usa = (x: Trovata): void => { const c = componente(x.id); if (!c) return; if (!ed) { vaiA('/libreria'); return; } void import('../editor/Componenti.tsx').then((m) => m.usaComponente(ed, c)).catch((e: unknown) => segnalaErrore(e)); };
  const riga = (x: Trovata): ReactNode => <>{x.foto ? <Foto id={x.foto} alt="" /> : <span className="senza"><Disegno chiave={x.tipo === 'gioco' || x.tipo === 'ricordo-gioco' ? 'joypad' : x.tipo === 'diario' ? 'quaderno' : x.tipo === 'luogo' ? 'segnaposto' : 'istantanea'} lato={24} /></span>}<span className="testi"><strong className="taglia">{x.titolo}</strong>{x.sotto && <span className="minuto">{x.sotto}</span>}</span></>;
  return (
    <section className="trovate">{b.elenco && <h3 className="titoletto">{b.elenco} <span className="minuto">{b.trovate.length}</span></h3>}
      {pezzi.length > 0 && <div className="pezzi-ai">{pezzi.map((x) => { const c = componente(x.id); return c ? <button key={x.id} type="button" title={ed ? t('Mettilo nella scena: {1}', x.titolo) : x.titolo} aria-label={ed ? t('Mettilo nella scena: {1}', x.titolo) : x.titolo} onClick={() => usa(x)}><AnteprimaComponente x={c} t={tema} lingua={preferenze().lingua} lato={96} /></button> : null; })}</div>}
      {modelli.length > 0 && <ul>{modelli.map((x) => <li key={x.id}><button type="button" onClick={() => void daModello(x.id, b.foto).catch((e: unknown) => segnalaErrore(e))}><span className="senza"><Disegno chiave="istantanea" lato={24} /></span><span className="testi"><strong className="taglia">{x.titolo}</strong><span className="minuto">{x.sotto}</span></span></button></li>)}</ul>}
      {altre.length > 0 && <ul>{altre.map((x) => <li key={x.tipo + x.id}>{x.vai ? <button type="button" onClick={() => vaiA(x.vai!)}>{riga(x)}</button> : <span className="ferma">{riga(x)}</span>}</li>)}</ul>}
    </section>
  );
}

