// Luce, colore e atmosfera della foto. Tutto è reversibile: si salvano solo i numeri, mai una foto modificata.
import { lazy, Suspense, useEffect, useMemo, useState, type ReactElement } from 'react';
import { BookmarkPlus, Focus, LoaderCircle, MoveHorizontal, RotateCcw } from 'lucide-react';
import { metti } from '../../dati/db.ts';
import { perEditor } from '../../dati/risorse.ts';
import { chiaviQuadro } from '../../disegno/foto.ts';
import { guastoQuadro, haQuadro, quandoDipinta, riprovaQuadro } from '../../immagini/quadri.ts';
import { conPreset, FILTRI, PRESET } from '../../modelli/preset.ts';
import { nuovoId } from '../../nucleo/id.ts';
import type { ElFoto, Regolazioni } from '../../nucleo/tipi.ts';
import { regolazioniBase } from '../../nucleo/valori.ts';
import { avvisa, chiediTesto, segnalaErrore } from '../avvisi.tsx';
import { Campo, Cursore, Levetta, Scelte, Tendina } from '../comuni.tsx';
import { usePressione } from '../gesti.ts';
import { cambia } from '../../modelli/operazioni.ts';
import { useLibreria, usePreferenze, useTelefono } from '../usa.ts';
import { Anteprima, paginaPreset } from './anteprime.tsx';
import { Sezione } from './controlli.tsx';
import { Ovunque } from './Produzione.tsx';
import { useEditore, usePagina, useStato } from './stato.ts';

/** Le automazioni avviate a mano: si caricano solo con l'assistente acceso. */
const Ricette = lazy(() => import('./Ricette.tsx'));

export function PanAtmosfera(): ReactElement {
  const ed = useEditore(), p = usePagina(); useStato((s) => s.scelti);
  const f0 = ed.fotoAttiva, f = useMemo(() => p.elementi.find((e): e is ElFoto => e.id === f0?.id && e.tipo === 'foto'), [p, f0?.id]), miei = useLibreria('preset'), strumento = useStato((s) => s.strumento), [forza, setForza] = useState(100), telefono = useTelefono(), { assistente } = usePreferenze();
  // Tenere premuta un'atmosfera la fa vedere sulla scena finché il dito resta giù; un tocco la mette. La foto dipinta ci mette troppo: lì resta la miniatura
  const prova = usePressione('[data-prova]', (x) => { const k = x.el.dataset['prova'], v = PRESET.find((q) => q.id === k)?.valori ?? miei.find((q) => q.id === k)?.dati; if (x.dita && v && f && !v.quadro) ed.prova((q) => cambia(q, [f.id], (e) => (e.tipo === 'foto' ? { ...e, regolazioni: conPreset(e.regolazioni, v, forza) } : e))); }, () => ed.prova(null));
  if (!f?.risorsa) return <p className="tenue">Aggiungi una foto per regolarne luce e colore.</p>;
  const r = f.regolazioni, su = (x: Partial<Regolazioni>, nome = 'Regola la foto', g: string | null = null): void => ed.cambia<ElFoto>(nome, (q) => ({ ...q, regolazioni: { ...q.regolazioni, ...x } }), g, [f.id]);
  const c = (nome: string, k: 'esposizione' | 'contrasto' | 'saturazione' | 'temperatura' | 'tinta' | 'ombre' | 'luci' | 'neri' | 'dipinto' | 'quadro' | 'quadroDettagli' | 'quadroPennello' | 'quadroTinta' | 'quadroSfondo' | 'matita' | 'bloom' | 'morbido' | 'aberrazione' | 'vignetta' | 'grana' | 'sfocatura' | 'filtroForza', min = -100): ReactElement => <Cursore nome={nome} valore={r[k]} min={min} max={100} base={k === 'filtroForza' || k === 'quadro' ? 100 : k === 'quadroTinta' ? 60 : k === 'quadroDettagli' || k === 'quadroPennello' ? 50 : 0} cambia={(v) => { if (!ed.stato.gesto) ed.imposta({ gesto: true }); su({ [k]: v }, nome, `reg-${k}`); }} fine={() => ed.imposta({ gesto: false })} />;
  /** Il preset non tocca il punto di fuoco; a metà forza fa metà effetto. */
  const applica = (nome: string, v: Partial<Regolazioni>, quanto = forza): void => { su(conPreset(r, v, quanto), `Atmosfera «${nome}»`); };
  const salva = async (): Promise<void> => { const nome = await chiediTesto('Salva questa atmosfera', '', { segnaposto: 'Per esempio: Mare d’inverno' }); if (!nome) return; const ora = Date.now(), b = regolazioniBase(), dati = Object.fromEntries(Object.entries(r).filter(([k, v]) => k !== 'fuocoSoggetti' && v !== b[k as keyof Regolazioni])); try { await metti('libreria', { id: nuovoId(), tipo: 'preset', nome, creato: ora, modificato: ora, dati }); avvisa('Atmosfera salvata nella Libreria'); } catch (e) { segnalaErrore(e); } };
  const uguale = (v: Partial<Regolazioni>): boolean => { const n = { ...regolazioniBase(), quadro: r.quadro, ...v }; return (['filtro', 'dipinto', 'quadro', 'matita', 'esposizione', 'contrasto', 'saturazione', 'neri', 'bloom', 'grana', 'vignetta', 'temperatura', 'morbido'] as const).every((k) => n[k] === r[k]); };
  const quadro = (k: string, nome: string, v: Partial<Regolazioni>, titolo = nome): ReactElement => <button key={k} type="button" data-prova={k} aria-pressed={uguale(v)} title={titolo} onClick={() => { if (uguale(v) && k !== PRESET[0]!.id) applica(PRESET[0]!.nome, PRESET[0]!.valori, 100); else applica(nome, v); }}><Anteprima chiave={`preset|${k}|${f.risorsa}|${JSON.stringify(f.ritaglio)}|${f.giri}${f.specchio}`} pagina={() => paginaPreset(f, v)} lato={132} alt="" /><span>{nome}</span></button>;
  return (
    <div className="colonna">
      {p.elementi.filter((e) => e.tipo === 'foto' && e.risorsa).length > 1 && <Campo nome="Foto"><select className="testo" value={f.id} onChange={(e) => ed.scegli([e.target.value])}>{p.elementi.filter((e): e is ElFoto => e.tipo === 'foto' && !!e.risorsa).map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select></Campo>}
      {assistente.acceso && <Suspense fallback={null}><Ricette /></Suspense>}
      {telefono && <button type="button" className="p" onClick={() => ed.usa('regola', { foglio: null })}><MoveHorizontal size={17} />Regola scorrendo sulla foto</button>}
      <FotoDipinta f={f} su={su} c={c} />
      <div className="preset" {...prova}>{PRESET.map((x) => quadro(x.id, x.nome, x.valori, x.descrizione))}{miei.map((x) => quadro(x.id, x.nome, x.dati))}</div>
      <Cursore nome="Forza dei preset" valore={forza} min={10} max={100} base={100} unita="%" cambia={setForza} />
      <div className="riga capo"><button type="button" className="p piccolo" onClick={() => su(regolazioniBase(), 'Azzera le regolazioni')}><RotateCcw size={15} />Azzera</button><button type="button" className="p piccolo" onClick={() => void salva()}><BookmarkPlus size={15} />Salva</button><Ovunque che="luce" /></div>
      <Sezione titolo="Luce">{c('Esposizione', 'esposizione')}{c('Contrasto', 'contrasto')}{c('Luci', 'luci')}{c('Ombre', 'ombre')}{c('Neri sbiaditi', 'neri', 0)}</Sezione>
      <Sezione titolo="Colore">{c('Temperatura', 'temperatura')}{c('Tinta', 'tinta')}{c('Saturazione', 'saturazione')}<Campo nome="Viraggio"><Tendina valore={r.filtro ?? ''} voci={[{ v: '', nome: 'Nessuno' }, ...FILTRI.map((x) => ({ v: x.id, nome: x.nome }))]} cambia={(v) => su({ filtro: v || null }, 'Viraggio')} /></Campo>{r.filtro && c('Forza del viraggio', 'filtroForza', 0)}</Sezione>
      <Sezione titolo="Profondità di campo" extra>
        {c('Sfocatura', 'sfocatura', 0)}
        {r.sfocatura > 0 && <><Scelte etichetta="Cosa resta a fuoco" valore={r.sfocaturaModo} cambia={(sfocaturaModo) => su({ sfocaturaModo }, 'Punto di fuoco')} voci={[{ v: 'soggetti', nome: 'Soggetti' }, { v: 'radiale', nome: 'Cerchio' }, { v: 'fascia', nome: 'Fascia' }]} />
          {r.sfocaturaModo === 'soggetti' ? <SoggettiAFuoco f={f} /> : <button type="button" className="p piccolo" aria-pressed={strumento === 'fuoco'} onClick={() => ed.usa(strumento === 'fuoco' ? 'seleziona' : 'fuoco')}><Focus size={16} />{strumento === 'fuoco' ? 'Fatto' : 'Sposta il punto di fuoco'}</button>}
          {r.sfocaturaModo !== 'soggetti' && <div className="due"><Cursore nome="Ampiezza" valore={r.fuocoRaggio * 100} min={3} max={100} cambia={(v) => su({ fuocoRaggio: v / 100 }, 'Punto di fuoco', 'fuoco')} /><Cursore nome="Passaggio" valore={r.fuocoSfuma * 100} min={5} max={150} cambia={(v) => su({ fuocoSfuma: v / 100 }, 'Punto di fuoco', 'fuoco')} /></div>}</>}
      </Sezione>
      <Sezione titolo="Pellicola" extra>{c('Luce diffusa', 'bloom', 0)}{c('Morbidezza', 'morbido', 0)}{c('Aberrazione dei colori', 'aberrazione', 0)}{c('Vignettatura', 'vignetta', 0)}{c('Grana', 'grana', 0)}</Sezione>
      <Sezione titolo="Trasforma in disegno" extra>{c('Pennellate', 'dipinto', 0)}{c('Matita', 'matita', 0)}</Sezione>
    </div>
  );
}

type CursoreDi = (nome: string, k: 'quadro' | 'quadroDettagli' | 'quadroPennello' | 'quadroTinta' | 'quadroSfondo', min?: number) => ReactElement;
/** La foto come le istantanee dentro il gioco: piani di colore, bordi netti, poche pennellate larghe. */
function FotoDipinta({ f, su, c }: { f: ElFoto; su: (x: Partial<Regolazioni>, nome?: string) => void; c: CursoreDi }): ReactElement {
  const p = usePagina(), [, giro] = useState(0), r = f.regolazioni, on = r.quadro > 0; useEffect(() => quandoDipinta(() => giro((n) => n + 1)), []);
  const q = on ? chiaviQuadro(p, f, perEditor) : null, fa = !q || !haQuadro(q.chiave), guasto = q ? guastoQuadro(q.chiave) : null, sagome = p.elementi.some((e) => e.tipo === 'soggetto' && e.foto === f.id && e.maschera);
  return <section className="blocco foto-dipinta"><Levetta nome="Foto dipinta" spiega="Trasforma la foto in un’illustrazione, come le istantanee dentro il gioco. Si fa tutto sul tuo dispositivo." attiva={on} cambia={(v) => su({ quadro: v ? 100 : 0 }, 'Foto dipinta')} />
    {on && <><p className="stato-dipinto tenue" role="status">{guasto ? 'Non sono riuscito a dipingere questa foto.' : fa ? <><LoaderCircle size={15} className="gira" />Dipingo la foto…</> : 'La foto è dipinta.'}{guasto && q && <button type="button" className="p piccolo" onClick={() => riprovaQuadro(q.chiave)}>Riprova</button>}</p>
      {c('Quanto è dipinta', 'quadro', 0)}{c('Dettagli', 'quadroDettagli', 0)}{c('Segno del pennello', 'quadroPennello', 0)}{c('Ombre tinte', 'quadroTinta', 0)}{sagome && c('Sfondo più semplice', 'quadroSfondo', 0)}</>}
  </section>;
}

function SoggettiAFuoco({ f }: { f: ElFoto }): ReactElement {
  const ed = useEditore(), s = usePagina().elementi.filter((e) => e.tipo === 'soggetto' && e.foto === f.id && e.maschera), su = f.regolazioni.fuocoSoggetti;
  if (!s.length) return <p className="tenue">Nessun soggetto selezionato: per ora resta a fuoco il centro. Selezionane uno e lo sfondo si sfocherà dietro di lui.</p>;
  return <div className="gettoni">{s.map((x) => { const on = !su.length || su.includes(x.id); return <button key={x.id} type="button" className="gettone" aria-pressed={on} onClick={() => ed.cambia<ElFoto>('Soggetti a fuoco', (q) => { const ora = q.regolazioni.fuocoSoggetti.length ? q.regolazioni.fuocoSoggetti : s.map((y) => y.id), n = ora.includes(x.id) ? ora.filter((y) => y !== x.id) : [...ora, x.id]; return { ...q, regolazioni: { ...q.regolazioni, fuocoSoggetti: n.length === s.length || !n.length ? [] : n } }; }, null, [f.id])}>{x.nome}</button>; })}</div>;
}
