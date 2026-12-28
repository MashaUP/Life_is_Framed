// Costruttore di interazioni: nome, azioni e contorno di ogni soggetto, e la panoramica di tutti quelli della scena.
import { useState, type ReactElement } from 'react';
import { Ban, BookmarkPlus, ChevronDown, ChevronUp, Eye, EyeOff, Plus, Scissors, StickyNote, Trash2, WandSparkles } from 'lucide-react';
import { metti } from '../../dati/db.ts';
import { sullaPagina } from '../../disegno/misure.ts';
import { ritagliaSoggetto } from '../../esporta/ritaglia.ts';
import { glifiPer, NOMI_CATEGORIE, NOMI_LINGUE, SUGGERITE, testoAzione } from '../../modelli/azioni.ts';
import { azioniDi, cambia, componiInterazione, conContorno, conFreccia, frecciaDi, inModello, nomeDi, riordinaTesti, soggetti, sovrapposti, spostaLivello, traduci, trova, type DatiInterazione } from '../../modelli/operazioni.ts';
import { nuovoId } from '../../nucleo/id.ts';
import type { Azione, CategoriaSoggetto, ElPrompt, ElSoggetto, Id } from '../../nucleo/tipi.ts';
import { creaAdesivo } from '../../nucleo/valori.ts';
import { avvisa, chiediTesto, segnalaErrore } from '../avvisi.tsx';
import { Area, Campo, Levetta, Scelte, Tendina, Testo } from '../comuni.tsx';
import { Disegno } from '../disegno.tsx';
import { useLibreria, useTelefono } from '../usa.ts';
import { Anteprima, paginaContorno } from './anteprime.tsx';
import { conPronto, CONTORNI_PRONTI } from '../../modelli/contorni.ts';
import { ContornoEditor, Sezione } from './controlli.tsx';
import { ElencoAzioni, TastiAzioni } from './Proprieta.tsx';
import { aggiungiIstantanea } from './istantanea.ts';
import { useEditore, usePagina, useStato, type Editore } from './stato.ts';
import { eNomeDato, t, tn } from '../../nucleo/lingue.ts';

export function componi(ed: Editore, id: Id, d: DatiInterazione, nome: string, gruppo?: string): void {
  ed.modifica(nome, (p) => { const s = trova(p, id); return s?.tipo === 'soggetto' ? ed.risistema(componiInterazione(p, id, d, ed.opzioniInterazione(s))) : p; }, gruppo ? `${gruppo}:${id}` : null);
}
/** Primo passo veloce: dà al soggetto un nome e le azioni tipiche della sua categoria. */
export function interazioneVeloce(ed: Editore, id: Id, categoria?: CategoriaSoggetto): void {
  const s = trova(ed.pagina, id); if (s?.tipo !== 'soggetto') return;
  const c = categoria ?? s.categoria, k = SUGGERITE[c].slice(0, c === 'animale' ? 3 : 2), g = glifiPer(k.length, true), l = ed.stato.progetto.lingua;
  componi(ed, id, { categoria: c, ...(eNomeDato(s.nome, 'Soggetto {1}') ? { nome: NOMI_CATEGORIE[c] } : {}), azioni: k.map((v, i): Azione => ({ id: nuovoId(), glifo: g[i]!, testo: testoAzione(v, l), verbo: v, icona: null })) }, 'Aggiungi nome e azioni');
}

export function ContorniPronti({ s }: { s: ElSoggetto }): ReactElement {
  const ed = useEditore(), t = ed.tema, nudo = !s.contorno.visibile || s.contorno.opacita <= 0, metti = (nome: string, f: (k: ElSoggetto['contorno']) => ElSoggetto['contorno']): void => ed.modifica(nome, (p) => conContorno(p, s.id, f, ed.opzioniInterazione(s))), togli = (): void => metti('Togli il contorno', (k) => ({ ...k, visibile: false }));
  // Un tocco su quello acceso lo toglie, come per gli effetti
  return <div className="contorni-pronti"><button type="button" aria-pressed={nudo} title="Nessun contorno" onClick={togli}><span className="nessuno"><Ban size={26} strokeWidth={1.4} /></span><span>Nessuno</span></button>{CONTORNI_PRONTI.map((c) => { const k = conPronto({ ...s.contorno, soloEsterno: false }, c.x), on = !nudo && Object.entries({ tratti: null, ...c.x }).every(([a, b]) => (a === 'distanza' && c.x.stile?.startsWith('cerchi')) /* quanto sono larghi i giri lo decide il gesto */ || JSON.stringify(s.contorno[a as keyof typeof s.contorno] ?? null) === JSON.stringify(b)); return <button key={c.chiave} type="button" aria-pressed={on} title={c.nome} onClick={() => (on ? togli() : metti(`Contorno ${c.nome.toLowerCase()}`, (q) => conPronto(q, c.x)))}><Anteprima chiave={`contorno|${c.chiave}`} pagina={() => paginaContorno(t, k)} lato={92} alt="" /><span>{c.nome}</span></button>; })}</div>;
}

export function PannelloSoggetto({ id }: { id: Id }): ReactElement | null {
  const ed = useEditore(), p = usePagina(), s = trova(p, id), [avanzate, set] = useState(() => sessionStorage.getItem('lif:avanzate') === '1'), modelli = useLibreria('interazione'), lingua = useStato((x) => x.progetto.lingua);
  if (s?.tipo !== 'soggetto') return null;
  const e = nomeDi(p, s), a = azioniDi(p, s), su = (d: DatiInterazione, nome: string, g?: string): void => componi(ed, id, d, nome, g);
  const mostra = (el: { id: Id; visibile: boolean } | undefined, v: boolean): void => { if (el) ed.modifica(v ? 'Mostra' : 'Nascondi', (q) => cambia(q, [el.id], (x) => ({ ...x, visibile: v }))); };
  const scontorna = async (): Promise<void> => { const f = trova(p, s.foto); if (f?.tipo !== 'foto') return; ed.imposta({ occupato: 'Ritaglio il soggetto…' }); try { const r = await ritagliaSoggetto(p, f, s), k = 420 / Math.max(r.w, r.h), ora = Date.now(); await metti('libreria', { id: nuovoId(), tipo: 'adesivo', nome: s.nome, creato: ora, modificato: ora, dati: { risorsa: r.id, w: r.w, h: r.h } }); ed.metti(`Adesivo da «${s.nome}»`, [creaAdesivo(ed.tema, { nome: s.nome, disegno: null, risorsa: r.id, w: r.w * k, h: r.h * k, x: p.w / 2, y: p.h / 2, bordo: 8, ombra: 30 })]); avvisa('Adesivo creato: lo trovi anche nella Libreria.'); } catch (x) { segnalaErrore(x); } finally { ed.imposta({ occupato: null }); } };
  const salvaModello = async (): Promise<void> => { const nome = await chiediTesto('Salva questa interazione', s.nome, { testo: 'Nome, azioni, tasti e contorno: la potrai applicare ad altri soggetti.' }); if (!nome) return; const ora = Date.now(); try { await metti('libreria', { id: nuovoId(), tipo: 'interazione', nome, creato: ora, modificato: ora, dati: inModello(p, s) }); avvisa('Interazione salvata nella Libreria'); } catch (x) { segnalaErrore(x); } };
  return (
    <div className="colonna soggetto">
      {!s.maschera && <div className="nota-info avverte"><WandSparkles size={16} /><span>Questo soggetto non ha ancora una selezione. <button type="button" className="link" onClick={() => { ed.apri('soggetti', true); ed.usa('guidata'); }}>Selezionalo nella foto</button></span></div>}
      <Campo nome="Nome"><Testo value={s.nome} data-principale maxLength={60} onChange={(x) => (e || x.target.value ? ed.modifica('Rinomina il soggetto', (q) => { let r = cambia(q, [id], (y) => ({ ...y, nome: x.target.value })); if (e) r = cambia(r, [e.id], (y) => (y.tipo === 'etichetta' ? { ...y, testo: x.target.value, nome: x.target.value } : y)); return r; }, `nome:${id}`) : undefined)} /></Campo>
      {!a && !e ? <div className="che-cose"><p>Che cos’è? Un tocco e compaiono nome e azioni.</p><div>{(Object.keys(NOMI_CATEGORIE) as CategoriaSoggetto[]).map((v) => <button key={v} type="button" disabled={!s.maschera} onClick={() => interazioneVeloce(ed, id, v)}><Disegno chiave={{ persona: 'persona', animale: 'zampa', oggetto: 'tazza', luogo: 'faro' }[v]} lato={34} spessore={5.4} />{NOMI_CATEGORIE[v]}</button>)}</div></div> : (
        <><Scelte etichetta="Che cos’è" valore={s.categoria} capo voci={(Object.keys(NOMI_CATEGORIE) as CategoriaSoggetto[]).map((v) => ({ v, nome: NOMI_CATEGORIE[v] }))} cambia={(categoria) => ed.cambia<ElSoggetto>('Categoria', (q) => ({ ...q, categoria }), null, [id])} />
          <Sezione titolo="Azioni">
            {a ? <ElencoAzioni azioni={a.azioni} lingua={a.lingua} tipo={s.categoria} cambia={(azioni, g) => su({ azioni }, 'Azioni', g)} /> : <button type="button" className="p" onClick={() => interazioneVeloce(ed, id)}><Plus size={16} />Aggiungi le azioni</button>}
            {a && a.azioni.length > 0 && <TastiAzioni e={a} su={(x, g, nome) => ed.cambia<ElPrompt>(nome ?? 'Tasti', (q) => ({ ...q, ...x }), g ?? null, [a.id])} />}
            {a && avanzate && <><div className="due"><Campo nome="Disposizione"><Tendina valore={a.disposizione} voci={{ croce: 'A croce', lista: 'In elenco', riga: 'In riga', arco: 'Intorno al mouse' }} cambia={(disposizione) => ed.cambia<ElPrompt>('Disposizione', (q) => ({ ...q, disposizione }), null, [a.id])} /></Campo><Campo nome="Lingua"><Tendina valore={a.lingua} voci={NOMI_LINGUE} cambia={(l) => { ed.cambia<ElPrompt>('Lingua', (q) => traduci(q, l), null, [a.id]); }} /></Campo></div><button type="button" className="p piccolo" onClick={() => ed.scegli([a.id])}>Tutte le proprietà delle azioni</button></>}
          </Sezione>
          {((e?.visibile) || (a?.visibile && a.azioni.length > 0)) && <div className="campo"><span className="nome">Freccia</span><Scelte etichetta="Da dove parte la freccia" valore={frecciaDi(p, s)} cambia={(da) => ed.modifica('Freccia', (q) => conFreccia(q, id, da, ed.opzioniInterazione(s)))} voci={[...(e?.visibile ? [{ v: 'nome' as const, nome: 'Dal nome' }] : []), ...(a?.visibile && a.azioni.length ? [{ v: 'tasti' as const, nome: 'Dai tasti' }] : []), { v: 'nessuna' as const, nome: 'Nessuna' }]} /></div>}
          {avanzate && <Sezione titolo="Descrizione e stato"><Campo nome="Descrizione"><Area value={s.descrizione} placeholder="Si legge sotto il nome e nell’esplorazione" onChange={(x) => su({ descrizione: x.target.value }, 'Descrizione', 'descrizione')} /></Campo><Campo nome="Stato"><Testo value={s.stato} placeholder="Nuovo, visto, importante…" onChange={(x) => su({ stato: x.target.value }, 'Stato', 'stato')} /></Campo>{!e && <button type="button" className="p" onClick={() => su({ nome: s.nome }, 'Aggiungi il nome')}><Plus size={16} />Mostra il nome</button>}{e && <button type="button" className="p piccolo" onClick={() => ed.scegli([e.id])}>Tutte le proprietà del nome</button>}</Sezione>}
        </>
      )}
      <Sezione titolo="Contorno"><ContorniPronti s={s} />{avanzate && <ContornoEditor k={s.contorno} cambia={(x, g) => ed.cambia<ElSoggetto>('Contorno', (q) => ({ ...q, contorno: { ...q.contorno, ...x } }), `contorno-${g}`, [id])} />}</Sezione>
      <Sezione titolo="Cosa si vede" chiusa={!avanzate}><Levetta nome="Contorno" attiva={s.contorno.visibile} cambia={(visibile) => ed.cambia<ElSoggetto>(visibile ? 'Mostra il contorno' : 'Nascondi il contorno', (q) => ({ ...q, contorno: { ...q.contorno, visibile } }), null, [id])} />{e && <Levetta nome="Nome" attiva={e.visibile} cambia={(v) => mostra(e, v)} />}{a && <Levetta nome="Azioni" attiva={a.visibile} cambia={(v) => mostra(a, v)} />}</Sezione>
      <Levetta nome="Opzioni avanzate" spiega="Descrizione, lingua, tasti e ogni dettaglio del contorno" attiva={avanzate} cambia={(v) => { set(v); sessionStorage.setItem('lif:avanzate', v ? '1' : '0'); }} />
      <div className="gettoni">
        {(e || a) && <button type="button" className="gettone" onClick={() => ed.disponi(id)}>Riposiziona</button>}
        <button type="button" className="gettone" onClick={() => { ed.scegli([id]); ed.apri('soggetti', true); ed.usa('pennello'); }}>Correggi la selezione</button>
        <button type="button" className="gettone" title="Il primo piano del soggetto, su un’istantanea appoggiata in un angolo" onClick={() => { const f = trova(p, s.foto); void aggiungiIstantanea(ed, f?.tipo === 'foto' ? f : null, s); }}><StickyNote size={14} />Istantanea accanto</button>
        <button type="button" className="gettone" disabled={!s.maschera} onClick={() => void scontorna()}><Scissors size={14} />Fanne un adesivo</button>
        <button type="button" className="gettone" onClick={() => void salvaModello()}><BookmarkPlus size={14} />Salva l’interazione</button>
        {modelli.length > 0 && <select className="gettone" aria-label="Applica un’interazione salvata" value="" onChange={(x) => { const m = modelli.find((v) => v.id === x.target.value); if (m) su({ categoria: m.dati.categoria, contorno: m.dati.contorno, azioni: m.dati.azioni.map((z) => ({ ...z, id: nuovoId() })), disposizione: m.dati.disposizione, lingua: m.dati.lingua ?? lingua, glifo: m.dati.glifo, ...(s.descrizione ? {} : { descrizione: m.dati.descrizione }), ...(eNomeDato(s.nome, 'Soggetto {1}') ? { nome: m.dati.nome } : {}) }, `Applica «${m.nome}»`); }}><option value="">Applica una salvata…</option>{modelli.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}</select>}
      </div>
    </div>
  );
}

/** Tutti i soggetti della scena: chi c'è, cosa si vede, chi sta davanti. */
export function PanInterazioni(): ReactElement {
  const ed = useEditore(), telefono = useTelefono(), p = usePagina(), l = soggetti(p).reverse(), scelti = useStato((s) => s.scelti), attivo = ed.soggettoAttivo, coperti = sovrapposti(p, sullaPagina);
  const vede = (s: ElSoggetto): boolean => s.contorno.visibile || !!nomeDi(p, s)?.visibile || !!azioniDi(p, s)?.visibile;
  const alterna = (s: ElSoggetto): void => { const v = !vede(s); ed.modifica(v ? `Mostra «${s.nome}»` : `Nascondi «${s.nome}»`, (q) => ({ ...q, elementi: q.elementi.map((e) => (e.id === s.id && e.tipo === 'soggetto' ? { ...e, contorno: { ...e.contorno, visibile: v } } : e.soggetto === s.id ? { ...e, visibile: v } : e)) })); };
  return (
    <div className="colonna">
      <ul className="elenco-soggetti">{l.map((s, i) => { const n = azioniDi(p, s)?.azioni.length ?? 0, on = scelti.includes(s.id) || attivo?.id === s.id; return (
        <li key={s.id} className={on ? 'attivo' : undefined}>
          <button type="button" className="pi mini" aria-label={vede(s) ? `Nascondi «${s.nome}»` : `Mostra «${s.nome}»`} onClick={() => alterna(s)}>{vede(s) ? <Eye size={17} /> : <EyeOff size={17} />}</button>
          <button type="button" className="nome" onClick={() => { ed.scegli([s.id]); ed.imposta({ scheda: 'proprieta' }); }}><strong className="taglia">{s.nome}</strong><span className="minuto">{NOMI_CATEGORIE[s.categoria]}{n ? `, ${tn(n, '{1} azione', '{1} azioni')}` : s.maschera ? `, ${t('senza azioni')}` : `, ${t('da selezionare')}`}</span></button>
          <button type="button" className="pi mini" aria-label={`Porta avanti «${s.nome}»`} disabled={!i} onClick={() => ed.modifica('Porta avanti', (q) => spostaLivello(q, s.id, l[i - 1]!.id))}><ChevronUp size={16} /></button>
          <button type="button" className="pi mini" aria-label={`Porta indietro «${s.nome}»`} disabled={i === l.length - 1} onClick={() => ed.modifica('Porta indietro', (q) => spostaLivello(q, l[i + 1]!.id, s.id))}><ChevronDown size={16} /></button>
          <button type="button" className="pi mini" aria-label={`Elimina «${s.nome}»`} onClick={() => ed.elimina([s.id])}><Trash2 size={16} /></button>
        </li>); })}</ul>
      {!l.length && <p className="tenue">Nessun soggetto, per ora. Selezionane uno nella foto: poi qui gli dai un nome e delle azioni.</p>}
      <button type="button" className={l.length ? 'p' : 'p primo'} onClick={() => { ed.scegli([]); ed.apri('soggetti', true); ed.usa('guidata'); }}><Plus size={17} />Nuovo soggetto</button>
      {coperti.length > 0 && <div className="nota-info avverte"><WandSparkles size={16} /><span>{coperti.length} testi si coprono tra loro. <button type="button" className="link" onClick={() => ed.modifica('Riordina i testi', (q) => riordinaTesti(q, sullaPagina))}>Allontanali</button></span></div>}
      {attivo ? telefono ? <><hr /><PannelloSoggetto id={attivo.id} key={attivo.id} /></> : <p className="minuto">Nome, azioni e contorno di «{attivo.nome}» sono qui a destra, nelle proprietà.</p> : l.length > 0 && <p className="minuto">Scegli un soggetto per modificarne nome, azioni e contorno.</p>}
    </div>
  );
}
