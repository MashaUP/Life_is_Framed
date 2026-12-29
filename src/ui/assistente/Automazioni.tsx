// La pagina delle automazioni: «quando succede questo, fai questo». Si parte da quelle pronte o da zero, si cambia tutto, si provano subito.
import { useState, type ReactElement } from 'react';
import { ArrowDown, ArrowUp, CircleAlert, CircleDot, Copy, MoreHorizontal, Pencil, Play, Plus, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { CONDIZIONI, daPronta, EVENTI, infoCondizione, NOMI_OGNI, nuovaAutomazione, PRONTE, strumentiPer, usaVista, type Automazione, type Condizione, type Evento, type NomeCondizione, type Ogni } from '../../ai/automazioni.ts';
import { capisci, type Passo } from '../../ai/capisci.ts';
import { controlla, dice, strumento, STRUMENTI, type Dove } from '../../ai/strumenti.ts';
import { nuovoId } from '../../nucleo/id.ts';
import { t } from '../../nucleo/lingue.ts';
import { avvisa, segnalaErrore } from '../avvisi.tsx';
import { Area, Attesa, Campo, fa, Finestra, Invito, Levetta, Menu, ScegliFoto, Tendina, Testo, type FotoLetta } from '../comuni.tsx';
import { Disegno } from '../disegno.tsx';
import { permessoAi } from '../occhi.ts';
import { vai } from '../percorso.ts';
import { usePreferenze } from '../usa.ts';
import { CampiPasso, DI_PARTENZA } from './campi.tsx';
import { avvia, salvaAutomazione, togliAutomazione, useAutomazioni } from './flussi.ts';

const LIVELLI = { '1': 'Consiglia', '2': 'Prepara e mostra', '3': 'Fa subito' } as const;
const minuscola = (s: string): string => s.charAt(0).toLocaleLowerCase() + s.slice(1);
/** «Quando importi una foto, se è verticale: …» */
const inParole = (a: Automazione): string => `${[t(EVENTI[a.evento].quando), ...a.condizioni.map((c) => infoCondizione(c.c)?.dice(c.v) ?? '')].filter(Boolean).join(', ')}.`;

export default function Automazioni(): ReactElement {
  const l = useAutomazioni(), { ai, ultimoProgetto } = usePreferenze(), [aperta, apri] = useState<{ a: Automazione; nuova: boolean } | null>(null); if (!l) return <Attesa />;
  const salva = async (a: Automazione): Promise<boolean> => { try { await salvaAutomazione(a); return true; } catch (e) { segnalaErrore(e); return false; } }, aggiungi = PRONTE.filter((x) => !l.some((a) => a.nome === x.nome)), giu = l.some((a) => a.accesa && a.vede && usaVista(a)) && !ai;
  const togli = async (a: Automazione): Promise<void> => { try { const torna = await togliAutomazione(a.id); avvisa(t('«{1}» tolta', a.nome), { azione: { nome: t('Annulla¦passo'), fai: () => void torna().catch((e: unknown) => segnalaErrore(e)) } }); } catch (e) { segnalaErrore(e); } };
  return (
    <>
      <div className="attrezzi" style={{ flexWrap: 'wrap' }}><p className="tenue">Quando succede qualcosa, l’assistente fa i passi che hai scelto. Lavorano solo con l’app aperta: chiusa, non succede niente.</p><div className="riga capo spinge"><button type="button" className="p" title="Lavori su una scena come sempre: alla fine i passi diventano un’automazione" onClick={() => { const u = ultimoProgetto; if (u) vai(`/progetto/${u.id}/${u.pagina}?registra=1`); else { vai('/editor'); avvisa('Apri un progetto: nel suo menu trovi «Registra i passi».', { dura: 8000 }); } }}><CircleDot size={17} />Registrala lavorando</button><button type="button" className="p primo" onClick={() => apri({ a: nuovaAutomazione(), nuova: true })}><Plus size={17} />Nuova automazione</button></div></div>
      {giu && <p className="nota-info"><CircleAlert size={16} /><span>Qualcuna deve guardare le foto, ma il riconoscimento è spento: quei passi si saltano. <button type="button" className="link" onClick={() => void permessoAi()}>Attivalo</button></span></p>}
      {l.length > 0 ? <ul className="automazioni">{l.map((a) => <Scheda key={a.id} a={a} salva={salva} modifica={() => apri({ a, nuova: false })} togli={() => void togli(a)} duplica={() => void salva({ ...a, id: nuovoId('auto'), nome: t('{1} (copia)', a.nome), accesa: false, ultima: 0, volte: 0, esito: '' })} />)}</ul> : <Invito disegno="fulmine" titolo="Ancora nessuna">Prendine una di quelle qui sotto, oppure costruiscila tu. Finché non ce ne sono, l’app non fa niente da sola.</Invito>}
      {aggiungi.length > 0 && <section className="sezione"><header><h2>Già pronte</h2></header><p className="tenue sotto-titolo">Si aggiungono con un tocco e si cambiano quando vuoi.</p>
        <ul className="pronte">{aggiungi.map((x) => { const a = daPronta(x); return <li key={x.chiave}><span className="segno-auto"><Disegno chiave={x.disegno} lato={38} spessore={5} /></span><div><h3>{t(x.nome)}</h3><p className="tenue">{t(x.descrizione)}</p><p className="minuto">{inParole(a)}</p></div><button type="button" className="p piccolo" onClick={() => void salva(a).then((si) => { if (si) avvisa(t('«{1}» è accesa', t(x.nome))); })}><Plus size={15} />Usala</button></li>; })}</ul></section>}
      {aperta && <Modulo iniziale={aperta.a} nuova={aperta.nuova} chiudi={() => apri(null)} salva={salva} />}
    </>
  );
}

function Scheda({ a, salva, modifica, togli, duplica }: { a: Automazione; salva: (a: Automazione) => Promise<boolean>; modifica: () => void; togli: () => void; duplica: () => void }): ReactElement {
  const foto = a.evento !== 'gioco' && a.evento !== 'giorno', [lavora, set] = useState(false), prova = async (f: FotoLetta[]): Promise<void> => { set(true); try { await avvia(a, { foto: f, progettoId: null, giocoId: null }, true); } catch (e) { segnalaErrore(e); } finally { set(false); } };
  return (
    <li className={a.accesa ? '' : 'spenta'}>
      <Levetta nome={<strong>{a.nome || t('Senza nome')}</strong>} spiega={inParole(a)} attiva={a.accesa} cambia={(accesa) => void salva({ ...a, accesa })} />
      <ol className="passi-auto">{a.azioni.map((p, i) => <li key={i}>{dice(p)}</li>)}</ol>
      <p className="minuto">{t(LIVELLI[`${a.livello}`])}{a.ogni !== 'sempre' && <> · {minuscola(t(NOMI_OGNI[a.ogni]))}</>}{a.ultima > 0 && <> · {t('ultima volta {1}', fa(a.ultima))}{a.esito && `: ${a.esito}`}</>}</p>
      <div className="riga">{foto ? <ScegliFoto piu={a.evento !== 'foto'} className="p piccolo" dopo={prova}><Play size={15} />{a.evento === 'mano' ? 'Avvia' : 'Prova con una foto'}</ScegliFoto> : <button type="button" className="p piccolo" disabled={lavora || a.evento === 'gioco'} title={a.evento === 'gioco' ? t('Si prova dalla scheda di un gioco') : undefined} onClick={() => void prova([])}><Play size={15} />Provala adesso</button>}<button type="button" className="p piccolo" onClick={modifica}><Pencil size={15} />Modifica</button><Menu etichetta={t('Azioni su «{1}»', a.nome)} voci={[{ nome: 'Duplica', icona: <Copy size={16} />, fai: duplica }, null, { nome: 'Elimina', icona: <Trash2 size={16} />, pericolo: true, fai: togli }]}><MoreHorizontal size={18} /></Menu></div>
    </li>
  );
}

const GRUPPI: Record<Dove, string> = { pagina: 'Sulla scena', storia: 'Sulla storia', nuovo: 'Cose nuove', archivio: 'Mettere in ordine', mostra: 'Guardare e proporre' };
function Modulo({ iniziale, nuova, chiudi, salva }: { iniziale: Automazione; nuova: boolean; chiudi: () => void; salva: (a: Automazione) => Promise<boolean> }): ReactElement {
  const [a, set] = useState(iniziale), su = (x: Partial<Automazione>): void => set((v) => ({ ...v, ...x })), [frase, setFrase] = useState(''), [sbaglio, setSbaglio] = useState(''), [aperto, apri] = useState<number | null>(null), ammessi = strumentiPer(a.evento), porta = EVENTI[a.evento].porta;
  const conPassi = (azioni: Passo[]): void => su({ azioni }), sposta = (i: number, di: number): void => { const l = [...a.azioni], [x] = l.splice(i, 1); l.splice(i + di, 0, x!); conPassi(l); if (aperto === i) apri(i + di); };
  // Cambiando evento restano solo i passi e le condizioni che hanno ancora senso
  const evento = (e: Evento): void => { const ok = new Set(strumentiPer(e)); su({ evento: e, azioni: a.azioni.filter((p) => ok.has(p.strumento)), condizioni: a.condizioni.filter((c) => CONDIZIONI[c.c].eventi.includes(e as never)) }); apri(null); };
  const aParole = (): void => { const l = controlla(capisci(frase, { area: porta.includes('pagina') ? 'editor' : '', aperto: porta.includes('pagina'), foto: a.evento === 'foto-molte' ? 3 : 0, soggetti: 0, gioco: porta.includes('gioco') })), ok = l.filter((p) => ammessi.includes(p.strumento)); if (!ok.length) { setSbaglio(l.length ? t('Lo capisco, ma con questo evento non si può fare.') : t('Non ho capito. Prova con altre parole, oppure scegli dall’elenco.')); return; } conPassi([...a.azioni, ...ok].slice(0, 14)); setFrase(''); setSbaglio(''); };
  const libere = (Object.keys(CONDIZIONI) as NomeCondizione[]).filter((k) => CONDIZIONI[k].eventi.includes(a.evento as never) && !a.condizioni.some((c) => c.c === k)), condizione = (i: number, c: Condizione | null): void => su({ condizioni: c ? a.condizioni.map((x, j) => (j === i ? c : x)) : a.condizioni.filter((_, j) => j !== i) });
  const fine = async (): Promise<void> => { if (await salva({ ...a, nome: a.nome.trim() || dice(a.azioni[0]!) })) { avvisa(nuova ? 'Automazione pronta' : 'Modifiche salvate'); chiudi(); } };
  return (
    <Finestra titolo={nuova ? 'Nuova automazione' : 'Modifica l’automazione'} nome="automazione" ampia chiudi={chiudi} piede={<><button type="button" className="p vuoto" onClick={chiudi}>Annulla</button><button type="button" className="p primo spinge" disabled={!a.azioni.length} onClick={() => void fine()}>Salva</button></>}>
      <div className="modulo-auto">
        <section className="colonna">
          <Campo nome="Nome"><Testo autoFocus={nuova} value={a.nome} maxLength={80} placeholder={a.azioni[0] ? dice(a.azioni[0]) : t('Come la chiami?')} onChange={(e) => su({ nome: e.target.value })} /></Campo>
          <Campo nome="Quando"><Tendina valore={a.evento} voci={(Object.keys(EVENTI) as Evento[]).map((v) => ({ v, nome: t(EVENTI[v].nome) }))} cambia={evento} /></Campo>
          <div className="campo"><span className="nome">Solo se</span>
            {a.condizioni.map((c, i) => { const q = CONDIZIONI[c.c]; return <div key={c.c} className="condizione"><span>{t(q.nome)}</span><Tendina etichetta={t(q.nome)} valore={c.v} voci={Object.entries(q.scelte()).map(([v, nome]) => ({ v, nome }))} cambia={(v) => condizione(i, { ...c, v })} /><button type="button" className="pi mini" aria-label={t('Togli la condizione «{1}»', t(q.nome))} onClick={() => condizione(i, null)}><X size={16} /></button></div>; })}
            {libere.length > 0 ? <Tendina etichetta="Aggiungi una condizione" valore="" voci={[{ v: '', nome: a.condizioni.length ? t('Aggiungi un’altra condizione…') : t('Sempre. Aggiungi una condizione…') }, ...libere.map((k) => ({ v: k as string, nome: t(CONDIZIONI[k].nome) }))]} cambia={(k) => { if (k) su({ condizioni: [...a.condizioni, { c: k as NomeCondizione, v: CONDIZIONI[k as NomeCondizione].base }] }); }} /> : !a.condizioni.length && <p className="tenue">Sempre.</p>}
          </div>
          <Campo nome="Quanto fa da sola"><Tendina valore={`${a.livello}`} voci={LIVELLI} cambia={(v) => su({ livello: Number(v) as 1 | 2 | 3 })} /></Campo>
          <p className="minuto">{a.livello === 1 ? 'Ti dice che cosa farebbe, e basta.' : a.livello === 2 ? 'Prepara una bozza e ti avvisa: la applichi tu, se ti va.' : 'Applica subito ciò che si annulla con un tocco. Se c’è da scegliere un testo o da eliminare, si ferma e chiede.'}</p>
          <Campo nome="Quante volte"><Tendina valore={a.ogni} voci={(Object.keys(NOMI_OGNI) as Ogni[]).map((v) => ({ v, nome: t(NOMI_OGNI[v]) }))} cambia={(ogni) => su({ ogni })} /></Campo>
          <Levetta nome="Può guardare le foto" spiega="Con il riconoscimento che gira sul dispositivo." attiva={a.vede} cambia={(vede) => su({ vede })} />
          <Levetta nome="Può usare il motore che scrive" spiega="Solo se ne hai scelto uno. Se è fuori dal dispositivo, prima di mandare il testo chiede lo stesso." attiva={a.scrive} cambia={(scrive) => su({ scrive })} />
          <Campo nome="Appunti"><Area value={a.descrizione} maxLength={300} onChange={(e) => su({ descrizione: e.target.value })} /></Campo>
        </section>
        <section className="colonna"><h3>Che cosa fa</h3>
          {a.azioni.length ? <ol className="lista-passi">{a.azioni.map((p, i) => { const regola = Object.keys(strumento(p.strumento)?.campi ?? {}).length > 0; return <li key={i}><div><b aria-hidden="true">{i + 1}</b><span>{dice(p)}</span>{regola && <button type="button" className="pi mini" aria-label={t('Regola «{1}»', dice(p))} title="Regola" aria-expanded={aperto === i} onClick={() => apri(aperto === i ? null : i)}><SlidersHorizontal size={16} /></button>}<button type="button" className="pi mini" aria-label={t('Sposta prima: {1}', dice(p))} title="Sposta prima" disabled={!i} onClick={() => sposta(i, -1)}><ArrowUp size={16} /></button><button type="button" className="pi mini" aria-label={t('Sposta dopo: {1}', dice(p))} title="Sposta dopo" disabled={i === a.azioni.length - 1} onClick={() => sposta(i, 1)}><ArrowDown size={16} /></button><button type="button" className="pi mini" aria-label={t('Togli «{1}»', dice(p))} title="Togli" onClick={() => { conPassi(a.azioni.filter((_, j) => j !== i)); apri(null); }}><Trash2 size={16} /></button></div>{aperto === i && <CampiPasso passo={p} cambia={(q) => conPassi(a.azioni.map((x, j) => (j === i ? q : x)))} />}</li>; })}</ol> : <p className="tenue">Ancora nessun passo.</p>}
          <Campo nome="Aggiungi un passo"><Tendina valore="" disabled={a.azioni.length >= 14} voci={[{ v: '', nome: t('Scegli…'), gruppo: '' }, ...(Object.keys(GRUPPI) as Dove[]).flatMap((g) => STRUMENTI.filter((s) => s.dove === g && ammessi.includes(s.id)).map((s) => ({ v: s.id, nome: t(s.nome), gruppo: t(GRUPPI[g]) })))]} cambia={(id) => { if (!id) return; const p: Passo = { strumento: id, valori: structuredClone(DI_PARTENZA[id] ?? {}) }; conPassi(id === 'ovunque' ? [p, ...a.azioni] : [...a.azioni, p]); apri(id === 'ovunque' ? null : Object.keys(strumento(id)?.campi ?? {}).length ? a.azioni.length : null); }} /></Campo>
          <form onSubmit={(e) => { e.preventDefault(); aParole(); }}><Campo nome="Oppure scrivilo a parole" errore={sbaglio || undefined}><span className="riga"><Testo value={frase} maxLength={300} placeholder={porta.includes('pagina') ? 'Contorno bianco e un titolo in alto' : 'Metti in ordine i progetti'} onChange={(e) => { setFrase(e.target.value); setSbaglio(''); }} /><button type="submit" className="p" disabled={!frase.trim()}>Aggiungi</button></span></Campo></form>
        </section>
      </div>
    </Finestra>
  );
}
