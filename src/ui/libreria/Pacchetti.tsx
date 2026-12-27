// Pacchetti creativi: i propri pezzi in un file da dare ad altri, e quelli degli altri guardati prima di prenderli.
import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { Check, Download, FileUp, MoreHorizontal, PackagePlus, Pencil, Share2, Trash2 } from 'lucide-react';
import { ascolta, metti, scrivi } from '../../dati/db.ts';
import { backupLibreria, leggiBackup, nomeFile, type Anteprima as Aperto } from '../../dati/backup.ts';
import { elencoFoto } from '../../dati/foto.ts';
import { infoValida, leggiPacchetti, LICENZE, LIMITI, piuNuova, scordaPacchetto, segnaMio, segnaPreso, versioneDopo, type InfoPacchetto, type Licenza, type PacchettoMio, type PacchettoPreso, type Pacchetti as Elenco } from '../../dati/pacchetti.ts';
import { citate } from '../../dati/progetti.ts';
import { dataLunga } from '../../dati/ricordi.ts';
import { presta } from '../../dati/risorse.ts';
import type { TipoVoceLibreria, VoceLibreria } from '../../dati/tipi-dati.ts';
import { nuovoId } from '../../nucleo/id.ts';
import { t, tn } from '../../nucleo/lingue.ts';
import type { Id, Tema } from '../../nucleo/tipi.ts';
import { VERSIONE } from '../../servizi/aggiornamenti.ts';
import { condividiFile, puoCondividere, salvaFile } from '../../servizi/salva.ts';
import { lasciaArrivo } from '../arrivi.ts';
import { avvisa, conferma, eliminaPerOra, segnalaErrore } from '../avvisi.tsx';
import { Area, Attesa, Campo, Finestra, Invito, Menu, peso, Tendina, Testo } from '../comuni.tsx';
import { vai } from '../percorso.ts';
import { useTabella } from '../usa.ts';
import { AnteprimaVoce, conPezzi, NOMI_VOCI } from './voci.tsx';

/** Legge un file scelto a mano e lo porta dove si guarda: i pacchetti qui, i progetti e i backup al loro posto. */
export async function apriPacchetto(f: File): Promise<Aperto | null> {
  try {
    const a = await leggiBackup(f, LIMITI); if (a.tipo === 'libreria') return a;
    if (a.tipo === 'progetto') avvisa('Questo file è un progetto: aprilo dall’Editor.', { errore: true }); else { lasciaArrivo(await leggiBackup(f)); vai('/impostazioni/dati'); }
  } catch (e) { segnalaErrore(e, 'Non riesco a leggere il file.'); }
  return null;
}

function usePacchetti(): Elenco | undefined {
  const [v, set] = useState<Elenco>();
  useEffect(() => { let vivo = true; const f = (): void => { void leggiPacchetti().then((x) => { if (vivo) set(x); }).catch((e: unknown) => segnalaErrore(e)); }; f(); const via = ascolta((e) => { if (e === 'valori') f(); }); return () => { vivo = false; via(); }; }, []);
  return v;
}

const TIPI = (Object.keys(NOMI_VOCI) as TipoVoceLibreria[]);
const chiE = (i: InfoPacchetto): string => [i.autore ? t('di {1}', i.autore) : '', t('versione {1}', i.versione)].filter(Boolean).join(', ');

export function Pacchetti({ tema, apri }: { tema: Tema; apri: () => void }): ReactElement {
  const p = usePacchetti(), libreria = useTabella('libreria'), [crea, setCrea] = useState<PacchettoMio | 'nuovo' | null>(null); if (!p || !libreria) return <Attesa />;
  const vuoto = !p.presi.length && !p.miei.length, primo = <><button type="button" className="p" onClick={apri}><FileUp size={17} />Apri un pacchetto</button><button type="button" className="p primo" onClick={() => setCrea('nuovo')}><PackagePlus size={17} />Crea un pacchetto</button></>;
  const togliPreso = async (x: PacchettoPreso): Promise<void> => {
    const suoi = libreria.filter((v) => x.voci.includes(v.id));
    if (!(await conferma({ titolo: `Togliere «${x.nome}»?`, testo: suoi.length ? tn(suoi.length, 'Un suo pezzo sparisce dalla Libreria. Nelle scene in cui l’hai già messo resta.', '{1} suoi pezzi spariscono dalla Libreria. Nelle scene in cui li hai già messi restano.') : 'I suoi pezzi non ci sono già più: si toglie solo dall’elenco.', si: 'Togli', pericolo: true }))) return;
    await eliminaPerOra(`«${x.nome}» tolto`, async () => { await scordaPacchetto('presi', x.id); await scrivi(suoi.map((v) => ({ t: 'libreria', togli: v.id }))); return async () => { for (const v of suoi) await metti('libreria', v); await segnaPreso(x, x.voci); }; });
  };
  return (
    <>
      {vuoto ? <Invito disegno="regalo" titolo="Scambia quello che hai creato" azioni={primo}>Adesivi, temi, atmosfere e modelli in un file solo, da mandare a chi vuoi. Dentro ci sono disegni e impostazioni, mai programmi, e prima di prendere qualcosa la guardi.</Invito> : <div className="attrezzi"><p className="tenue" style={{ maxWidth: '62ch' }}>Un pacchetto è un file con dentro i tuoi pezzi: lo mandi a chi vuoi, e chi lo apre sceglie che cosa tenere.</p><span className="spinge" />{primo}</div>}
      {p.presi.length > 0 && <section className="sezione"><header><h2>Presi da altri</h2></header><ul className="pacchetti">{p.presi.map((x) => { const suoi = libreria.filter((v) => x.voci.includes(v.id)); return <li key={x.id}><Mazzo voci={suoi} tema={tema} /><div><strong>{x.nome}</strong><p className="minuto">{chiE(x)}. {t(LICENZE[x.licenza])}.</p>{x.descrizione && <p className="tenue">{x.descrizione}</p>}<p className="minuto">{tn(suoi.length, '{1} pezzo nella Libreria', '{1} pezzi nella Libreria')}, {dataLunga(new Date(x.quando).toISOString().slice(0, 10))}</p></div><Menu etichetta={`Azioni su «${x.nome}»`} voci={[{ nome: 'Guarda i pezzi', icona: <Check size={16} />, fai: () => vai('/libreria/tuoi') }, null, { nome: 'Togli i suoi pezzi', icona: <Trash2 size={16} />, pericolo: true, fai: () => void togliPreso(x).catch((e: unknown) => segnalaErrore(e)) }]}><MoreHorizontal size={18} /></Menu></li>; })}</ul></section>}
      {p.miei.length > 0 && <section className="sezione"><header><h2>Fatti da te</h2></header><ul className="pacchetti">{p.miei.map((x) => { const suoi = libreria.filter((v) => x.voci.includes(v.id)); return <li key={x.id}><Mazzo voci={suoi} tema={tema} /><div><strong>{x.nome}</strong><p className="minuto">{chiE(x)}. {t(LICENZE[x.licenza])}.</p>{x.descrizione && <p className="tenue">{x.descrizione}</p>}<p className="minuto">{tn(suoi.length, '{1} pezzo', '{1} pezzi')}, {dataLunga(new Date(x.quando).toISOString().slice(0, 10))}</p></div><Menu etichetta={`Azioni su «${x.nome}»`} voci={[{ nome: 'Prepara la versione dopo', icona: <Pencil size={16} />, fai: () => setCrea(x) }, null, { nome: 'Togli dall’elenco', icona: <Trash2 size={16} />, fai: () => void scordaPacchetto('miei', x.id).then(() => avvisa('Tolto dall’elenco. I pezzi e i file già fatti restano.'), (e: unknown) => segnalaErrore(e)) }]}><MoreHorizontal size={18} /></Menu></li>; })}</ul></section>}
      {crea && <Crea da={crea === 'nuovo' ? null : crea} autore={p.miei[0]?.autore ?? ''} libreria={libreria} tema={tema} chiudi={() => setCrea(null)} />}
    </>
  );
}

/** Tre pezzi in vista, uno sull'altro. */
function Mazzo({ voci, tema }: { voci: readonly VoceLibreria[]; tema: Tema }): ReactElement { return <div className="mazzo" aria-hidden="true">{voci.slice(0, 3).map((v) => <span key={v.id}><AnteprimaVoce v={v} t={tema} lato={160} /></span>)}</div>; }

// ── Guardare prima di prendere ──────────────────────────────────────────────────────────────────────────────

type Stato = 'nuovo' | 'uguale' | 'cambia';
export function Esamina({ a, tema, chiudi }: { a: Aperto; tema: Tema; chiudi: () => void }): ReactElement {
  const mie = useTabella('libreria'), p = usePacchetti(), i = a.pacchetto, prima = i ? p?.presi.find((x) => x.id === i.id) : undefined, [scelti, set] = useState<ReadonlySet<Id> | null>(null), [guasti, setGuasti] = useState<ReadonlySet<Id>>(new Set()), [pronto, setPronto] = useState(false), [lavora, setLavora] = useState(false);
  // Le immagini si guardano senza scriverle, e i font si provano davvero: uno che il browser non apre non serve a nessuno
  useEffect(() => {
    let vivo = true; const rendi = presta(a.risorse), messi: FontFace[] = []; setPronto(true); // le anteprime leggono dal prestito, che comincia adesso
    void Promise.all(a.libreria.map(async (v) => { if (v.tipo !== 'font') return null; const r = a.risorse.find((x) => x.id === v.dati.risorsa); try { const f = await new FontFace(`LF prova ${v.id}`, await r!.blob.arrayBuffer()).load(); if (vivo) { document.fonts.add(f); messi.push(f); } return null; } catch { return v.id; } })).then((l) => { if (vivo) setGuasti(new Set(l.filter((x): x is Id => !!x))); });
    return () => { vivo = false; rendi(); for (const f of messi) document.fonts.delete(f); };
  }, [a]);
  const stato = useMemo(() => { const m = new Map((mie ?? []).map((v) => [v.id, v])); return new Map(a.libreria.map((v): [Id, Stato] => { const x = m.get(v.id); return [v.id, !x ? 'nuovo' : x.modificato >= v.modificato ? 'uguale' : 'cambia']; })); }, [mie, a]);
  if (!mie || !p || !pronto) return <Finestra titolo="Che cosa c’è nel pacchetto" chiudi={chiudi}><Attesa /></Finestra>;
  const possibili = a.libreria.filter((v) => stato.get(v.id) !== 'uguale' && !guasti.has(v.id)), diSerie = new Set(possibili.filter((v) => stato.get(v.id) === 'nuovo' || prima?.voci.includes(v.id)).map((v) => v.id)), ora = new Set([...(scelti ?? diSerie)].filter((id) => possibili.some((v) => v.id === id))), tutte = ora.size === possibili.length;
  const tocca = (v: VoceLibreria): void => { const n = new Set(ora); if (n.has(v.id)) n.delete(v.id); else { n.add(v.id); if (v.tipo === 'raccolta') for (const k of v.dati.voci) if (k.startsWith('mio:') && possibili.some((x) => x.id === k.slice(4))) n.add(k.slice(4)); } set(n); };
  const prendi = async (): Promise<void> => { setLavora(true); try { const n = await a.applica('unisci', ora); if (i) await segnaPreso(i, [...ora]); chiudi(); avvisa(n.scritti ? tn(n.scritti, '{1} cosa importata nella Libreria', '{1} cose importate nella Libreria') : 'Hai già tutto quello che c’è nel file', n.scritti ? { azione: { nome: 'Guarda', fai: () => vai('/libreria/tuoi') } } : {}); if (i) vai('/libreria/pacchetti'); else vai('/libreria/tuoi'); } catch (e) { segnalaErrore(e, 'Non sono riuscito a importare.'); setLavora(false); } };
  return (
    <Finestra ampia titolo={i ? i.nome : 'Che cosa c’è nel file'} nome="pacchetto" chiudi={chiudi} piede={<><button type="button" className="p vuoto spinge" onClick={chiudi}>Annulla</button><button type="button" className="p primo" disabled={!ora.size || lavora} aria-busy={lavora} onClick={() => void prendi()}><Download size={17} />{ora.size ? tn(ora.size, 'Prendi {1} pezzo', 'Prendi {1} pezzi') : 'Prendi'}</button></>}>
      <div className="colonna">
        {i && <div className="info-pacchetto"><p>{[i.autore ? t('Di {1}', i.autore) : t('Senza autore'), t('versione {1}', i.versione)].join(', ')}. <strong>{t(LICENZE[i.licenza])}.</strong></p>{i.descrizione && <p className="tenue">{i.descrizione}</p>}{prima && <p className="tenue">{piuNuova(i.versione, prima.versione) ? `Hai già la versione ${prima.versione}: questa è più nuova.` : i.versione === prima.versione ? 'Hai già preso questa versione.' : `Hai già la versione ${prima.versione}, più nuova di questa.`}</p>}</div>}
        {!possibili.length ? <p>Hai già tutto quello che c’è dentro.</p> : possibili.length > 1 && <p className="riga"><span className="tenue">Scegli che cosa tenere.</span><button type="button" className="link spinge" onClick={() => set(tutte ? new Set() : new Set(possibili.map((v) => v.id)))}>{tutte ? 'Togli la scelta' : 'Scegli tutto'}</button></p>}
        {TIPI.map((x) => { const l = a.libreria.filter((v) => v.tipo === x); return l.length ? <section key={x}><h3 className="titoletto">{NOMI_VOCI[x][0]}</h3><ul className="scelta-voci">{l.map((v) => { const s = stato.get(v.id)!, rotto = guasti.has(v.id), si = ora.has(v.id); return <li key={v.id}><button type="button" aria-pressed={si} disabled={s === 'uguale' || rotto} onClick={() => tocca(v)}><span className="quadro"><AnteprimaVoce v={v} t={tema} famiglia={`LF prova ${v.id}`} /><span className="spunta" aria-hidden="true">{si && <Check size={14} />}</span></span><strong className="taglia">{v.nome}</strong>{(s !== 'nuovo' || rotto) && <span className="minuto">{rotto ? 'Non si apre' : s === 'uguale' ? 'Ce l’hai già' : 'Sostituisce la tua'}</span>}</button></li>; })}</ul></section> : null; })}
        {a.scartate > 0 && <p className="tenue">{tn(a.scartate, 'Un pezzo non era valido ed è rimasto fuori.', '{1} pezzi non erano validi e sono rimasti fuori.')}</p>}
        {a.libreria.some((v) => v.tipo === 'font') && <p className="tenue">I font hanno una loro licenza: se pubblichi quello che fai, controlla che la permetta.</p>}
      </div>
    </Finestra>
  );
}

// ── Prepararne uno ──────────────────────────────────────────────────────────────────────────────────────────

function Crea({ da, autore, libreria, tema, chiudi }: { da: PacchettoMio | null; autore: string; libreria: readonly VoceLibreria[]; tema: Tema; chiudi: () => void }): ReactElement {
  const [i, setI] = useState<InfoPacchetto>(() => (da ? { ...da, versione: versioneDopo(da.versione) } : { id: nuovoId('pacchetto'), nome: '', autore, descrizione: '', licenza: 'cc-by', versione: '1.0' })), [scelti, set] = useState<ReadonlySet<Id>>(() => new Set(da ? da.voci.filter((id) => libreria.some((v) => v.id === id)) : [])), [foto, setFoto] = useState<ReadonlySet<Id>>(new Set()), [lavora, setLavora] = useState(false), su = (x: Partial<InfoPacchetto>): void => setI((v) => ({ ...v, ...x }));
  useEffect(() => { let vivo = true; void elencoFoto().then((l) => { if (vivo) setFoto(new Set(l.map((x) => x.id))); }).catch(() => {}); return () => { vivo = false; }; }, []);
  const voci = useMemo(() => conPezzi(libreria.filter((v) => scelti.has(v.id)), libreria), [libreria, scelti]), dentro = useMemo(() => { const s = new Set<string>(); citate(voci, s); return [...s].filter((id) => foto.has(id)).length; }, [voci, foto]), tocca = (id: Id): void => set((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const nome = `${nomeFile(i.nome)}_${i.versione}.lifeframed`, buono = !!infoValida(i) && voci.length > 0;
  const fai = async (come: 'salva' | 'condividi'): Promise<void> => {
    setLavora(true);
    try {
      const b = await backupLibreria(voci, VERSIONE, infoValida(i)!); if (b.size > LIMITI.file) { avvisa(`Pesa ${peso(b.size)}: il massimo è ${peso(LIMITI.file)}. Togli qualche modello con molte foto.`, { errore: true }); return; }
      if (come === 'condividi') { if (!(await condividiFile(b, nome))) return; } else { const r = await salvaFile(b, nome); avvisa(t('Pacchetto di {1} salvato in {2}', peso(b.size), r.dove)); }
      await segnaMio(infoValida(i)!, voci.map((v) => v.id)); chiudi();
    } catch (e) { segnalaErrore(e, 'Non sono riuscito a preparare il pacchetto.'); } finally { setLavora(false); }
  };
  const miei = TIPI.filter((x) => x !== 'profilo' && libreria.some((v) => v.tipo === x));
  return (
    <Finestra ampia titolo={da ? 'La versione dopo' : 'Un pacchetto nuovo'} nome="crea-pacchetto" chiudi={chiudi} piede={<><span className="minuto" role="status">{voci.length ? tn(voci.length, '{1} pezzo', '{1} pezzi') : 'Scegli che cosa metterci'}</span><button type="button" className="p vuoto spinge" onClick={chiudi}>Annulla</button>{puoCondividere(new Blob([''], { type: 'application/zip' }), 'prova.lifeframed') && <button type="button" className="p" disabled={!buono || lavora} onClick={() => void fai('condividi')}><Share2 size={17} />Condividi</button>}<button type="button" className="p primo" disabled={!buono || lavora} aria-busy={lavora} onClick={() => void fai('salva')}><Download size={17} />Salva il file</button></>}>
      {!miei.length ? <Invito disegno="forbici" titolo="Prima ci vuole qualcosa di tuo" azioni={<button type="button" className="p primo" onClick={() => { chiudi(); vai('/libreria/temi'); }}>Crea un tema</button>}>Importa delle immagini come adesivi, personalizza un tema, salva un’atmosfera o una scena come modello. Poi torna qui.</Invito> : <div className="modulo-pacchetto">
        <div className="colonna">
          <Campo nome="Nome"><Testo data-primo value={i.nome} maxLength={80} placeholder={t('Per esempio: Estate al mare')} onChange={(e) => su({ nome: e.target.value })} /></Campo>
          <div className="due"><Campo nome="Chi l’ha fatto"><Testo value={i.autore} maxLength={80} placeholder={t('Il tuo nome, o un soprannome')} onChange={(e) => su({ autore: e.target.value })} /></Campo><Campo nome="Versione" errore={/^\d{1,4}(\.\d{1,4}){0,2}$/.test(i.versione) ? undefined : 'Numeri e punti, come 1.2'}><Testo value={i.versione} maxLength={14} inputMode="decimal" onChange={(e) => su({ versione: e.target.value.trim() })} /></Campo></div>
          <Campo nome="Descrizione"><Area value={i.descrizione} maxLength={1000} onChange={(e) => su({ descrizione: e.target.value })} /></Campo>
          <Campo nome="Come si può usare"><Tendina valore={i.licenza} voci={Object.fromEntries((Object.keys(LICENZE) as Licenza[]).map((k) => [k, t(LICENZE[k])])) as Record<Licenza, string>} cambia={(licenza) => su({ licenza })} /></Campo>
          <p className="tenue">Metti solo cose tue, o che hai il permesso di dare ad altri.</p>
          {dentro > 0 && <p className="avviso-riga" role="note">{tn(dentro, 'Dentro c’è una tua foto: la vedrà chiunque riceva il file.', 'Dentro ci sono {1} tue foto: le vedrà chiunque riceva il file.')}</p>}
          {voci.some((v) => v.tipo === 'font') && <p className="avviso-riga" role="note">Un font si può dare ad altri solo se la sua licenza lo permette: controllala prima.</p>}
        </div>
        <div className="colonna">{miei.map((x) => { const l = libreria.filter((v) => v.tipo === x), pieno = l.every((v) => scelti.has(v.id)); return <section key={x}><header className="riga"><h3 className="titoletto">{NOMI_VOCI[x][0]}</h3>{l.length > 1 && <button type="button" className="link spinge" onClick={() => set((s) => { const n = new Set(s); for (const v of l) if (pieno) n.delete(v.id); else n.add(v.id); return n; })}>{pieno ? 'Nessuno' : 'Tutti'}</button>}</header><ul className="scelta-voci">{l.map((v) => <li key={v.id}><button type="button" aria-pressed={scelti.has(v.id)} onClick={() => tocca(v.id)}><span className="quadro"><AnteprimaVoce v={v} t={tema} /><span className="spunta" aria-hidden="true">{scelti.has(v.id) && <Check size={14} />}</span></span><strong className="taglia">{v.nome}</strong></button></li>)}</ul></section>; })}</div>
      </div>}
    </Finestra>
  );
}

