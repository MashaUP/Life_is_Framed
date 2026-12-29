// Cassetti dei pezzi pronti: ricerca, sezioni, preferiti, usati di recente e raccolte personali.
import { useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { Check, Heart } from 'lucide-react';
import { COMPONENTI, cercaComponenti, componente, NOMI_COMPONENTI, type Componente, type GruppoComponente } from '../../modelli/componenti.ts';
import { insieme, sullaPagina } from '../../disegno/misure.ts';
import { migliore } from '../../modelli/disposizione.ts';
import { cambiaTipo, conCornice } from '../../modelli/cornici.ts';
import { COME_NEL_GIOCO, eGiro } from '../../modelli/disegni.ts';
import { conSeguito, soggetti, trova } from '../../modelli/operazioni.ts';
import { senzaFoto } from '../../modelli/pagine.ts';
import { nuovoId } from '../../nucleo/id.ts';
import { metti } from '../../dati/db.ts';
import { rinnovaElementi } from '../../dati/progetti.ts';
import type { VoceLibreria } from '../../dati/tipi-dati.ts';
import type { ElFoto, Elemento, Id, Pagina, Punto, TipoElemento } from '../../nucleo/tipi.ts';
import { creaAdesivo } from '../../nucleo/valori.ts';
import { avvisa, chiediTesto, segnalaErrore } from '../avvisi.tsx';
import { Cerca, Foto } from '../comuni.tsx';
import { fantasma, useTrasporto } from '../gesti.ts';
import { conPreset, PRESET } from '../../modelli/preset.ts';
import { alternaPreferito, segnaRecente, useLibreria, usePreferenze, useTabella } from '../usa.ts';
import { Anteprima, AnteprimaComponente, paginaPer, paginaPreset } from './anteprime.tsx';
import { useEditore, useStato, type Editore } from './stato.ts';

/** Il punto più libero nella parte di pagina che si vede, partendo dal centro: senza, le foto aggiunte si ammucchierebbero una sull'altra. */
export function postoLibero(ed: Editore, p: Pagina, w: number, h: number): Punto {
  const t = ed.tavolo, a = t ? t.aPagina({ x: 0, y: 0 }) : { x: 0, y: 0 }, b = t ? t.aPagina({ x: t.w, y: t.h }) : { x: p.w, y: p.h }, vede = Math.min(p.w, b.x) - Math.max(0, a.x) > 40 && Math.min(p.h, b.y) - Math.max(0, a.y) > 40;
  const x0 = vede ? Math.max(0, a.x) : 0, y0 = vede ? Math.max(0, a.y) : 0, x1 = vede ? Math.min(p.w, b.x) : p.w, y1 = vede ? Math.min(p.h, b.y) : p.h, lontano = (q: Punto): number => Math.hypot(q.x - (x0 + x1) / 2, q.y - (y0 + y1) / 2);
  const posti = Array.from({ length: 63 }, (_, i) => ({ x: x0 + ((x1 - x0) * ((i % 9) + 0.5)) / 9, y: y0 + ((y1 - y0) * (Math.floor(i / 9) + 0.5)) / 7 })).sort((m, n) => lontano(m) - lontano(n));
  return migliore(posti, w, h, p, p.elementi.filter((e) => e.visibile && e.tipo !== 'overlay' && e.tipo !== 'mirino' && e.tipo !== 'confronto' && !(e.tipo === 'foto' && e.principale)).map((e) => ({ r: sullaPagina(e, p), peso: 1.6 })), 20);
}

/** Dove appoggiare un pezzo nuovo: al centro di ciò che si vede, ma non sopra altri testi. Chi lo trascina lo lascia dove vuole. */
export function colloca(ed: Editore, el: Elemento[], dove?: Punto): Elemento[] {
  const p = ed.pagina, primo = el[0]; if (!primo) return el;
  if (dove && primo.tipo !== 'overlay' && primo.tipo !== 'mirino') { const r = insieme(el, p), dx = Math.max(0, Math.min(p.w, dove.x)) - r.x - r.w / 2, dy = Math.max(0, Math.min(p.h, dove.y)) - r.y - r.h / 2; return el.map((e) => ({ ...e, x: e.x + dx, y: e.y + dy })); }
  // Un cerchio serve a cerchiare: va intorno al soggetto scelto, o all'unico che c'è. Senza, nasce abbastanza grande da starci intorno, e si allarga dai lati
  if (el.length === 1 && eGiro(primo)) {
    const tutti = soggetti(p).filter((s) => s.maschera), s = ed.soggettoAttivo?.maschera ? ed.soggettoAttivo : tutti.length === 1 ? tutti[0]! : null;
    if (s) { const r = sullaPagina(s, p); return [{ ...primo, x: r.x + r.w / 2, y: r.y + r.h / 2, w: r.w * 1.42, h: r.h * 1.42 }]; }
    const k = (Math.min(p.w, p.h) * 0.42) / Math.max(primo.w, primo.h); el = [{ ...primo, w: primo.w * k, h: primo.h * k }];
  }
  if (primo.tipo === 'overlay') return el.map((e) => ({ ...e, x: p.w / 2, y: p.h / 2 }));
  if (primo.tipo === 'mirino') return [{ ...primo, x: p.w / 2, y: p.h / 2, w: p.w * 0.9, h: p.h * 0.9 }];
  const t = ed.tavolo, c = t ? t.aPagina({ x: t.w / 2, y: t.h / 2 }) : { x: p.w / 2, y: p.h / 2 }, r = insieme(el, p), w = Math.min(r.w, p.w * 0.9), h = r.h, cx = Math.max(p.w * 0.12, Math.min(p.w * 0.88, c.x)), cy = Math.max(p.h * 0.12, Math.min(p.h * 0.88, c.y));
  // Ogni famiglia ha il suo posto naturale: i dialoghi in basso, gli obiettivi in alto a sinistra.
  const casa = primo.tipo === 'dialogo' || primo.tipo === 'scelta' ? [{ x: p.w / 2, y: p.h - h / 2 - 70 }] : primo.tipo === 'hud' ? ({ obiettivo: [{ x: w / 2 + 60, y: h / 2 + 50 }], avviso: [{ x: w / 2 + 60, y: h / 2 + 50 }], spirale: [{ x: p.w - w / 2 - 50, y: h / 2 + 50 }], salvataggio: [{ x: p.w - w / 2 - 50, y: p.h - h / 2 - 40 }], messaggio: [{ x: p.w - w / 2 - 50, y: p.h - h / 2 - 40 }], indicatore: [{ x: cx, y: cy }], orario: [{ x: p.w - w / 2 - 50, y: h / 2 + 50 }], inventario: [{ x: w / 2 + 50, y: p.h - h / 2 - 40 }], datario: [{ x: p.w - w / 2 - 60, y: p.h - h / 2 - 50 }] }[primo.componente]) : primo.tipo === 'capitolo' && primo.variante === 'luogo' ? [{ x: w / 2 + 80, y: p.h - h / 2 - 90 }] : [];
  const posti = [...casa, { x: cx, y: cy }, { x: cx, y: cy - h - 40 }, { x: cx, y: cy + h + 40 }, { x: cx - w - 40, y: cy }, { x: cx + w + 40, y: cy }], ost = p.elementi.filter((e) => e.visibile && !e.disposto && !e.automatico && e.tipo !== 'overlay' && e.tipo !== 'mirino' && e.tipo !== 'soggetto' && e.tipo !== 'confronto' && !(e.tipo === 'foto' && e.principale)).map((e) => ({ r: sullaPagina(e, p), peso: e.tipo === 'foto' ? 0.1 : 2 }));
  const q = primo.tipo === 'foto' && !primo.principale ? postoLibero(ed, p, w, h) : migliore(posti, w, h, p, ost, 20), dx = q.x - r.x - r.w / 2, dy = q.y - r.y - r.h / 2;
  return el.map((e) => { const n = { ...e, x: e.x + dx, y: e.y + dy }; if ('w' in n && (n.tipo === 'dialogo' || n.tipo === 'scelta' || n.tipo === 'capitolo')) n.w = Math.min(n.w, p.w * 0.92); return n; });
}

const daIncorniciare = (ed: Editore): ElFoto[] => { const f = ed.sceltiEl.filter((e): e is ElFoto => e.tipo === 'foto'); return f.length ? f : ed.fotoAttiva ? [ed.fotoAttiva] : []; };
/** Vero se questo pezzo è già sulla scena. Effetti e cornici si mettono e si tolgono con lo stesso tocco. */
export function giaMesso(ed: Editore, x: Componente): boolean {
  if (x.effetto) return ed.pagina.elementi.some((e) => e.tipo === 'overlay' && e.effetto === x.effetto);
  if (!x.cornice) return false; const l = daIncorniciare(ed);
  return l.length > 0 && l.every(({ cornice: c }) => c.tipo === x.cornice && (c.usura ?? 0) > 0 === (x.con?.usura ?? 0) > 0 && (c.pila ?? 0) > 0 === (x.con?.pila ?? 0) > 0);
}

export function usaComponente(ed: Editore, x: Componente, dove?: Punto): void {
  segnaRecente(x.chiave); const gia = giaMesso(ed, x);
  if (x.cornice) {
    const quali = daIncorniciare(ed); if (!quali.length) { avvisa('Scegli prima la foto da incorniciare.'); return; }
    if (gia) { if (x.cornice !== 'nessuna') ed.modifica('Togli la cornice', (p) => ed.risistema(quali.reduce((q, e) => conCornice(q, e.id, cambiaTipo({ ...e.cornice, usura: 0, pila: 0 }, 'nessuna')), p))); return; }
    const tipo = x.cornice; ed.modifica(`Cornice «${x.nome.toLowerCase()}»`, (p) => ed.risistema(quali.reduce((q, e) => conCornice(q, e.id, { ...cambiaTipo(e.cornice, tipo), usura: 0, pila: 0, ...x.con }), p))); return;
  }
  if (gia) { ed.elimina(ed.pagina.elementi.filter((e) => e.tipo === 'overlay' && e.effetto === x.effetto).map((e) => e.id)); return; }
  const el = x.crea(ed.tema, ed.stato.progetto.lingua);
  ed.metti(`Aggiungi «${x.nome}»`, colloca(ed, el, dove));
}
export function usaVoce(ed: Editore, v: VoceLibreria, dove?: Punto): void {
  segnaRecente(`mio:${v.id}`);
  if (v.tipo === 'adesivo') { const k = 300 / Math.max(v.dati.w, v.dati.h); ed.metti(`Aggiungi «${v.nome}»`, colloca(ed, [creaAdesivo(ed.tema, { nome: v.nome, disegno: null, risorsa: v.dati.risorsa, w: v.dati.w * k, h: v.dati.h * k })], dove)); } else if (v.tipo === 'componente') ed.metti(`Aggiungi «${v.nome}»`, colloca(ed, rinnovaElementi(v.dati.elementi), dove));
}

/** I pezzi di un cassetto si possono anche portare: si tengono premuti, si sollevano e si lasciano sulla scena. Il tocco semplice fa come sempre. */
export function DaTrascinare({ children }: { children: ReactNode }): ReactElement {
  const ed = useEditore(), r = useRef<HTMLDivElement>(null), ombra = useRef<ReturnType<typeof fantasma> | null>(null), tutte = useTabella('libreria') ?? [], banco = (): HTMLElement | null => r.current?.closest<HTMLElement>('.editor') ?? null, basta = (): void => { ombra.current?.via(); ombra.current = null; banco()?.classList.remove('porta', 'porta-sopra'); };
  const sulPiano = (x: number, y: number): Punto | null => { const c = banco()?.querySelector('.piano')?.getBoundingClientRect(), t = ed.tavolo; if (!c || !t || x < c.left || x > c.right || y < c.top || y > c.bottom) return null; return t.aPagina({ x: x - c.left, y: y - c.top }); };
  const chiave = useRef('');
  useTrasporto(r, '[data-pezzo]', {
    prendi: (el) => { chiave.current = el.dataset['pezzo'] ?? ''; if (!chiave.current) return false; ombra.current = fantasma(el); banco()?.classList.add('porta'); return true; },
    porta: (x, y) => { ombra.current?.a(x, y); banco()?.classList.toggle('porta-sopra', !!sulPiano(x, y)); },
    lascia: (x, y) => { const q = sulPiano(x, y), k = chiave.current; basta(); if (!q) return; if (ed.telefono) ed.imposta({ foglio: null }); const v = k.startsWith('mio:') ? tutte.find((z) => z.id === k.slice(4)) : undefined, c = componente(k); if (v) usaVoce(ed, v, q); else if (c) usaComponente(ed, c, q); },
    annulla: basta,
  });
  return <div ref={r} className="da-trascinare">{children}</div>;
}

/** Conserva ciò che è scelto per riusarlo in altre scene: un dialogo, un biglietto, una composizione intera. */
export async function salvaPezzo(ed: Editore): Promise<void> {
  const scelti = conservabili(ed.pagina, ed.stato.scelti); if (!scelti.length) return;
  const nome = await chiediTesto('Salva tra i tuoi pezzi', scelti.length > 1 ? 'Composizione' : scelti[0]!.nome, { testo: `Lo ritrovi nel cassetto «I miei» e nella Libreria, pronto per altre scene.${scelti.some((e) => e.tipo === 'foto') ? ' Al posto delle foto resterà uno spazio da riempire.' : ''}` }); if (!nome) return;
  const ora = Date.now(), gruppo = scelti.length > 1 ? nuovoId('gruppo') : null, elementi = rinnovaElementi(scelti.map((e) => { const n = { ...senzaFoto(e), gruppo, bloccato: false } as Elemento; delete n.disposto; delete n.automatico; return n; }));
  try { await metti('libreria', { id: nuovoId(), tipo: 'componente', nome, creato: ora, modificato: ora, dati: { elementi } }); avvisa(`«${nome}» è tra i tuoi pezzi`); } catch (e) { segnalaErrore(e); }
}
/** I soggetti restano fuori: sono una parte della loro foto. */
export const conservabili = (p: Pagina, ids: readonly Id[]): Elemento[] => conSeguito(p, ids).flatMap((id) => { const e = trova(p, id); return e && e.tipo !== 'soggetto' ? [e] : []; });

/** I pezzi salvati che riguardano un cassetto, in cima a quelli di serie. */
export function PezziMiei({ di }: { di: readonly TipoElemento[] }): ReactElement | null {
  const l = useLibreria('componente').filter((v) => v.dati.elementi.some((e) => di.includes(e.tipo)));
  return l.length ? <section className="gruppo-pezzi"><h3>I tuoi</h3><div className="pezzi larghi">{l.map((v) => <PezzoMio key={v.id} v={v} />)}</div></section> : null;
}

/** Pezzi che si riconoscono solo in grande e con il nome accanto. */
const LARGHI: ReadonlySet<GruppoComponente> = new Set<GruppoComponente>(['dialoghi', 'scelte', 'hud', 'capitoli', 'effetti', 'cornici']);
export function Pezzo({ x, nome = LARGHI.has(x.gruppo) }: { x: Componente; /** Il nome scritto sotto. */ nome?: boolean }): ReactElement {
  const ed = useEditore(), { preferiti } = usePreferenze(), on = preferiti.includes(x.chiave), lingua = useStato((s) => s.progetto.lingua), gia = useStato(() => giaMesso(ed, x));
  return <div className={`pezzo${gia ? ' acceso' : ''}`}><button type="button" data-pezzo={x.cornice ? undefined : x.chiave} title={gia && x.cornice !== 'nessuna' ? `Togli «${x.nome}»` : x.nome} aria-label={x.cornice ? x.nome : gia ? `Togli «${x.nome}»` : `Aggiungi «${x.nome}»`} aria-pressed={x.cornice || x.effetto ? gia : undefined} onClick={() => usaComponente(ed, x)}><AnteprimaComponente x={x} t={ed.tema} lingua={lingua} lato={LARGHI.has(x.gruppo) ? 240 : 150} />{gia && <span className="segno-acceso"><Check size={14} /></span>}</button>{nome && <span className="nome-pezzo">{x.nome}</span>}<button type="button" className="cuore" aria-pressed={on} aria-label={on ? `Togli «${x.nome}» dai preferiti` : `Metti «${x.nome}» nei preferiti`} onClick={() => alternaPreferito(x.chiave)}><Heart size={14} fill={on ? 'currentColor' : 'none'} /></button></div>;
}
export function PezzoMio({ v }: { v: VoceLibreria }): ReactElement | null {
  const ed = useEditore();
  if (v.tipo !== 'adesivo' && v.tipo !== 'componente') return null;
  return <div className="pezzo"><button type="button" data-pezzo={`mio:${v.id}`} title={v.nome} aria-label={`Aggiungi «${v.nome}»`} onClick={() => usaVoce(ed, v)}>{v.tipo === 'adesivo' ? <Foto id={v.dati.risorsa} alt="" /> : <Anteprima chiave={`mio|${v.id}|${v.modificato}`} pagina={(): Pagina => paginaPer(v.dati.elementi, '#2c3860')} lato={240} alt="" />}</button>{v.tipo === 'componente' && <span className="nome-pezzo">{v.nome}</span>}</div>;
}

/** Quanti pezzi usati di recente si mostrano in cima a un cassetto. */
const ULTIMI = 6;
export function PanComponenti({ gruppi, sopra, sotto }: { gruppi: readonly GruppoComponente[]; sopra?: ReactElement | null; sotto?: ReactElement | null }): ReactElement {
  const [t, setT] = useState(''), [sez, setSez] = useState<string | null>(null), trovati = useMemo(() => cercaComponenti(t, gruppi), [t, gruppi]);
  const divide = (x: Componente): string => (gruppi.length > 1 ? NOMI_COMPONENTI[x.gruppo] : x.sezione ?? ''), sezioni = [...new Set(gruppi.flatMap((g) => COMPONENTI.filter((x) => x.gruppo === g)).map(divide))], mostra = sez ? trovati.filter((x) => divide(x) === sez) : trovati;
  const { recenti } = usePreferenze(), usati = recenti.flatMap((k) => { const x = componente(k); return x && gruppi.includes(x.gruppo) && !x.cornice ? [x] : []; }).slice(0, ULTIMI), quanti = COMPONENTI.filter((x) => gruppi.includes(x.gruppo)).length;
  return (
    <div className="colonna">
      {quanti > 8 && <div className="cerca-ferma"><Cerca valore={t} cambia={setT} segnaposto="Cerca" /></div>}
      {!t.trim() && sopra /* chi cerca vede subito ciò che ha trovato */}
      {!t.trim() && !sez && usati.length > 0 && quanti > 8 && <section className="gruppo-pezzi ultimi-usati"><h3>Ultimi usati</h3><div className="pezzi in-fila">{usati.map((x) => <Pezzo key={x.chiave} x={x} nome={false} />)}</div></section>}
      {sezioni.length > 1 && <div className="gettoni"><button type="button" className="gettone" aria-pressed={!sez} onClick={() => setSez(null)}>Tutto</button>{sezioni.map((s) => <button key={s} type="button" className="gettone" aria-pressed={sez === s} onClick={() => setSez(sez === s ? null : s)}>{s}</button>)}</div>}
      {sezioni.filter((s) => mostra.some((x) => divide(x) === s)).map((s) => <section key={s} className="gruppo-pezzi">{sezioni.length > 1 && !sez && <h3>{s}</h3>}<div className={`pezzi${mostra.some((x) => divide(x) === s && LARGHI.has(x.gruppo)) ? ' larghi' : ''}`}>{mostra.filter((x) => divide(x) === s).map((x) => <Pezzo key={x.chiave} x={x} />)}</div></section>)}
      {!mostra.length && <p className="tenue">Niente con «{t}». Prova con una parola più semplice.</p>}
      {sotto}
    </div>
  );
}

/** I disegni che si vedono nelle foto ispirate al gioco, con il loro nome: per trovarli non serve scorrere tutti gli altri. */
export function ComeNelGioco(): ReactElement { return <section className="gruppo-pezzi come-nel-gioco"><h3>Come nel gioco</h3><div className="pezzi">{COME_NEL_GIOCO.map((k) => { const x = componente(`adesivo:${k}`); return x ? <Pezzo key={k} x={x} nome /> : null; })}</div></section>; }

const TUTTI_I_GRUPPI = Object.keys(NOMI_COMPONENTI) as GruppoComponente[];
/** Un campo solo per tutti i pezzi: «pioggia» trova insieme l'effetto, gli adesivi, le atmosfere e ciò che hai salvato tu. */
export function PanCerca(): ReactElement {
  const ed = useEditore(), [t, setT] = useState(''), q = t.trim().toLowerCase(), trovati = useMemo(() => (q ? cercaComponenti(q, TUTTI_I_GRUPPI) : []), [q]), mie = useTabella('libreria') ?? [], { recenti } = usePreferenze(), f = ed.fotoAttiva; useStato((s) => s.scelti);
  const miei = q ? mie.filter((v) => (v.tipo === 'adesivo' || v.tipo === 'componente') && v.nome.toLowerCase().includes(q)) : [], atmosfere = q && f?.risorsa ? PRESET.filter((x) => `${x.nome} ${x.descrizione}`.toLowerCase().includes(q)) : [], gruppi = TUTTI_I_GRUPPI.map((g) => ({ g, l: trovati.filter((x) => x.gruppo === g) })).filter((x) => x.l.length), usati = recenti.flatMap((k) => componente(k) ?? []).slice(0, 12);
  return (
    <div className="colonna">
      <div className="cerca-ferma"><Cerca valore={t} cambia={setT} segnaposto="Cerca tra tutti i pezzi" /></div>
      {!q && (usati.length ? <section className="gruppo-pezzi"><h3>Ultimi usati</h3><div className="pezzi">{usati.map((x) => <Pezzo key={x.chiave} x={x} nome={false} />)}</div></section> : <p className="tenue">Scrivi che cosa ti serve: «pioggia», «cuore», «dialogo». Trovi insieme adesivi, effetti, testi, atmosfere e ciò che hai salvato tu.</p>)}
      {miei.length > 0 && <section className="gruppo-pezzi"><h3>I tuoi</h3><div className="pezzi">{miei.map((v) => <PezzoMio key={v.id} v={v} />)}</div></section>}
      {atmosfere.length > 0 && f && <section className="gruppo-pezzi"><h3>Atmosfere</h3><div className="preset">{atmosfere.map((x) => <button key={x.id} type="button" title={x.descrizione} onClick={() => ed.cambia<ElFoto>(`Atmosfera «${x.nome}»`, (e) => ({ ...e, regolazioni: conPreset(e.regolazioni, x.valori) }), null, [f.id])}><Anteprima chiave={`preset|${x.id}|${f.risorsa}|${JSON.stringify(f.ritaglio)}|${f.giri}${f.specchio}`} pagina={() => paginaPreset(f, x.valori)} lato={132} alt="" /><span>{x.nome}</span></button>)}</div></section>}
      {gruppi.map(({ g, l }) => <section key={g} className="gruppo-pezzi"><h3>{NOMI_COMPONENTI[g]}</h3><div className={`pezzi${LARGHI.has(g) ? ' larghi' : ''}`}>{l.slice(0, 30).map((x) => <Pezzo key={x.chiave} x={x} />)}</div></section>)}
      {q && !gruppi.length && !miei.length && !atmosfere.length && <p className="tenue">Niente con «{t}». Prova con una parola più semplice.</p>}
    </div>
  );
}
/** Una raccolta della Libreria aperta come un cassetto. */
export function PanRaccolta({ id }: { id: Id }): ReactElement {
  const rac = useLibreria('raccolta').find((x) => x.id === id), tutte = useTabella('libreria') ?? []; if (!rac) return <p className="tenue">Questa raccolta non c’è più.</p>;
  const l = rac.dati.voci.flatMap((k) => { const v = k.startsWith('mio:') ? tutte.find((x) => x.id === k.slice(4)) : undefined, c = componente(k); return v ? [<PezzoMio key={k} v={v} />] : c ? [<Pezzo key={k} x={c} nome={false} />] : []; });
  return <div className="colonna">{l.length ? <div className="pezzi">{l}</div> : <p className="tenue">Questa raccolta è vuota: riempila dalla Libreria.</p>}<a className="p vuoto" href="#/libreria/raccolte">Cambia la raccolta</a></div>;
}

/** I miei pezzi: preferiti, recenti, importati, raccolte. */
export function PanLibreria(): ReactElement {
  const { preferiti, recenti } = usePreferenze(), adesivi = useLibreria('adesivo'), pezzi = useLibreria('componente'), raccolte = useLibreria('raccolta'), tutte = useTabella('libreria') ?? [], [r, setR] = useState<string | null>(null), rac = raccolte.find((x) => x.id === r);
  const mostra = (chiavi: readonly string[]): ReactElement[] => chiavi.flatMap((k) => { if (k.startsWith('mio:')) { const v = tutte.find((x) => x.id === k.slice(4)); return v ? [<PezzoMio key={k} v={v} />] : []; } const c = componente(k); return c ? [<Pezzo key={k} x={c} />] : []; });
  const blocco = (titolo: string, l: ReactElement[], vuoto: string, larghi = false): ReactElement => <section className="gruppo-pezzi"><h3>{titolo}</h3>{l.length ? <div className={`pezzi${larghi ? ' larghi' : ''}`}>{l}</div> : <p className="tenue">{vuoto}</p>}</section>;
  return (
    <div className="colonna">
      {raccolte.length > 0 && <div className="gettoni"><button type="button" className="gettone" aria-pressed={!rac} onClick={() => setR(null)}>Tutto</button>{raccolte.map((x) => <button key={x.id} type="button" className="gettone" aria-pressed={r === x.id} onClick={() => setR(x.id)}>{x.nome}</button>)}</div>}
      {rac ? blocco(rac.nome, mostra(rac.dati.voci), 'Questa raccolta è vuota: riempila dalla Libreria.') : <>
        {blocco('Usati di recente', mostra(recenti.slice(0, 12)), 'Qui compaiono i pezzi che usi di più.')}
        {blocco('Preferiti', mostra(preferiti), 'Tocca il cuore su un pezzo per ritrovarlo qui.')}
        {blocco('Adesivi tuoi', adesivi.map((v) => <PezzoMio key={v.id} v={v} />), 'Importa immagini dal cassetto Adesivi, o ritaglia un soggetto da una foto.')}
        {pezzi.length > 0 && blocco('Pezzi tuoi', pezzi.map((v) => <PezzoMio key={v.id} v={v} />), '', true)}
      </>}
    </div>
  );
}
