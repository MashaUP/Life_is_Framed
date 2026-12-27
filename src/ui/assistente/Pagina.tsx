// La pagina dell'assistente: quanto fa da solo, che cosa può toccare, chi scrive i testi, che cosa ha fatto finora.
import { lazy, Suspense, useCallback, useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { Check, CircleAlert, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import { codiceServer, metteCodice, motore, MOTORI, OLLAMA, type Stato } from '../../ai/motori.ts';
import { NOMI_PERMESSI, type Permesso } from '../../ai/strumenti.ts';
import { fornitori } from '../../ai/fornitori.ts';
import { ascolta } from '../../dati/db.ts';
import { data, numero, ora, t, tn } from '../../nucleo/lingue.ts';
import { avvisa, conferma, segnalaErrore } from '../avvisi.tsx';
import { Attesa, Campo, Cursore, Invito, Levetta, peso, Schede, Tendina, Testo } from '../comuni.tsx';
import { PrimaVolta } from '../guide/PrimaVolta.tsx';
import { usePercorso } from '../percorso.ts';
import { permessoAi } from '../occhi.ts';
import { cambiaAssistente, cambiaPreferenze, usePreferenze } from '../usa.ts';
import * as cervello from './cervello.ts';
import './assistente.css';

const Automazioni = lazy(() => import('./Automazioni.tsx')), Lotto = lazy(() => import('./Lotto.tsx'));
const SCHEDE = [['', 'Come lavora'], ['automazioni', 'Automazioni'], ['foto', 'Più foto'], ['cronologia', 'Che cosa ha fatto']] as const;
export function PaginaAssistente(): ReactElement {
  const s = usePercorso()[1] ?? '';
  return (
    <div className={`pagina-area${s === '' || s === 'cronologia' ? ' impostazioni' : ''}`}>
      <header className="testata"><div><h1>Assistente</h1><p>Capisce ciò che gli scrivi, prepara il lavoro con gli strumenti dell’app e te lo mostra. Decidi tu.</p></div><div className="azioni"><button type="button" className="p primo" onClick={() => cervello.apri(true)}><Sparkles size={18} />Chiedi qualcosa</button></div></header>
      <Schede etichetta="Sezioni dell’assistente" base="assistente" voci={SCHEDE} attiva={s} />
      <Suspense fallback={<Attesa />}>{s === 'cronologia' ? <Cronologia /> : s === 'automazioni' ? <><PrimaVolta chiave="automazioni" /><Automazioni /></> : s === 'foto' ? <Lotto /> : <Come />}</Suspense>
    </div>
  );
}

const LIVELLI: readonly { v: 1 | 2 | 3; nome: string; spiega: string }[] = [
  { v: 1, nome: 'Consiglia', spiega: 'Dice che cosa farebbe e ti porta nel punto giusto. Non prepara e non cambia niente.' },
  { v: 2, nome: 'Prepara e mostra', spiega: 'Costruisce una bozza e te la fa vedere. Si applica solo quando lo dici tu.' },
  { v: 3, nome: 'Fa subito', spiega: 'Applica da solo ciò che si annulla con un tocco. Per ordinare l’archivio e per eliminare chiede sempre.' },
];

function Come(): ReactElement {
  const { assistente: a, ai } = usePreferenze(), occhi = fornitori()[0]; 
  return (
    <div className="gruppi-impostazioni">
      <section><h2>L’assistente</h2><Levetta nome="Assistente acceso" spiega="Spento, sparisce da tutta l’app. I tuoi progetti non cambiano." attiva={a.acceso} cambia={(acceso) => { cambiaAssistente({ acceso }); if (!acceso) cervello.apri(false); }} />
        <div className="livelli-ai" role="radiogroup" aria-label="Quanto fa da solo">{LIVELLI.map((l) => <button key={l.v} type="button" role="radio" aria-checked={a.livello === l.v} onClick={() => cambiaAssistente({ livello: l.v })}><b aria-hidden="true">{l.v}</b><strong>{l.nome}</strong><span>{l.spiega}</span></button>)}</div>
      </section>
      <section><h2>Che cosa può fare</h2>{(Object.keys(NOMI_PERMESSI) as Permesso[]).map((k) => <Levetta key={k} nome={t(NOMI_PERMESSI[k].nome)} spiega={t(NOMI_PERMESSI[k].spiega)} attiva={a.permessi[k]} cambia={(v) => cambiaAssistente({ permessi: { ...a.permessi, [k]: v } })} />)}
        {occhi && <Levetta nome="Guardare le foto" spiega={t('Riconosce soggetti e cose con reti neurali che girano qui. La prima volta scarica {1}; le foto non escono.', peso(occhi.scarica))} attiva={ai} cambia={(v) => { if (v) void permessoAi(); else cambiaPreferenze({ ai: false }); }} />}
        <p className="nota-info"><CircleAlert size={16} /><span>Eliminare, condividere e pubblicare restano sempre a te: l’assistente non ha strumenti per farlo da solo.</span></p>
      </section>
      <Motori />
      <Consumi />
    </div>
  );
}

function Motori(): ReactElement {
  const { assistente: a } = usePreferenze(), m = motore(a.motore), [stato, setStato] = useState<Stato | null>(null), [prova, setProva] = useState(false), [codice, setCodice] = useState(codiceServer), [indirizzo, setIndirizzo] = useState(a.indirizzo);
  const controlla = useCallback(async (): Promise<void> => { const x = motore(a.motore); if (!x) { setStato(null); return; } setProva(true); try { setStato(await x.stato(a)); } finally { setProva(false); } }, [a]);
  useEffect(() => { void controlla(); }, [controlla]);
  const scegli = async (id: typeof a.motore): Promise<void> => {
    const x = motore(id); if (x?.dove === 'esterno' && !(await conferma({ titolo: t('Uso «{1}» per scrivere?', t(x.nome)), testo: 'Le richieste che gli fai escono dal dispositivo: il testo che scrivi e pochi fatti, come nomi di cose riconosciute, date e titoli. Le foto non partono mai. Eventuali costi dipendono dal servizio che c’è dietro.', si: 'Usalo' }))) return;
    setIndirizzo(''); cambiaAssistente({ motore: id, modello: '', indirizzo: '' });
  };
  const origine = location.origin;
  return (
    <section><h2>Chi scrive i testi</h2><p className="tenue">Non serve nessun motore: l’assistente capisce le richieste con le parole chiave e propone frasi dell’app. Con un motore capisce anche frasi più libere e scrive testi su misura.</p>
      <Campo nome="Motore"><Tendina valore={a.motore} voci={[{ v: '' as typeof a.motore, nome: t('Nessuno') }, ...MOTORI.map((x) => ({ v: x.id, nome: t(x.nome) }))]} cambia={(v) => void scegli(v)} /></Campo>
      {m && <div className="motore-ai">
        <p className="tenue">{t(m.descrizione)}</p>
        {m.id === 'ollama' && <><p className="tenue">Perché risponda a questa pagina, avvialo con questa impostazione e riaprilo:</p><p><code>OLLAMA_ORIGINS={origine}</code></p>{stato?.modelli && stato.modelli.length > 0 && <Campo nome="Modello"><Tendina valore={a.modello || stato.modelli[0]!} voci={stato.modelli.map((x) => ({ v: x, nome: x }))} cambia={(modello) => cambiaAssistente({ modello })} /></Campo>}<Campo nome="Indirizzo"><Testo value={indirizzo} placeholder={OLLAMA} maxLength={120} onChange={(e) => setIndirizzo(e.target.value)} onBlur={() => cambiaAssistente({ indirizzo: indirizzo.trim() })} /></Campo></>}
        {m.id === 'server' && <><Campo nome="Indirizzo"><Testo value={indirizzo} placeholder="https://….workers.dev" inputMode="url" maxLength={200} onChange={(e) => setIndirizzo(e.target.value)} onBlur={() => cambiaAssistente({ indirizzo: indirizzo.trim() })} /></Campo><Campo nome="Codice d’accesso"><input type="password" className="testo" autoComplete="off" value={codice} maxLength={200} onChange={(e) => setCodice(e.target.value)} onBlur={() => { metteCodice(codice.trim()); void controlla(); }} /></Campo><Levetta nome="Mostra il testo e chiedi, ogni volta" spiega="Prima di mandare qualcosa vedi esattamente che cosa parte." attiva={a.chiede} cambia={(chiede) => cambiaAssistente({ chiede })} /></>}
        <p className={`stato-motore ${stato?.pronto ? 'si' : 'tenue'}`} role="status">{prova ? 'Controllo…' : stato ? <>{stato.pronto ? <Check size={16} /> : <CircleAlert size={16} />}<span>{t(stato.nota)}</span></> : ''}</p>
        <button type="button" className="p piccolo" style={{ justifySelf: 'start' }} disabled={prova} onClick={() => void controlla()}><RefreshCw size={15} />Controlla di nuovo</button>
        <Levetta nome="Fagli capire ogni richiesta" spiega="Altrimenti lo chiamo solo quando le parole chiave non bastano: è più veloce e consuma meno." attiva={a.capisce} cambia={(capisce) => cambiaAssistente({ capisce })} />
        <Cursore nome="Richieste al giorno, al massimo" valore={a.tetto} min={5} max={300} passo={5} base={60} cambia={(tetto) => cambiaAssistente({ tetto })} />
      </div>}
    </section>
  );
}

function useArchivio<T>(leggi: () => Promise<T>): T | undefined { const [v, set] = useState<T>(); useEffect(() => { let vivo = true; const f = (): void => { void leggi().then((x) => { if (vivo) set(x); }); }; f(); const via = ascolta((e) => { if (e === 'valori') f(); }); return () => { vivo = false; via(); }; }, [leggi]); return v; }

function Consumi(): ReactElement {
  const l = useArchivio(cervello.leggiConsumi), per = new Map<string, { richieste: number; entrata: number; uscita: number }>(); for (const x of l ?? []) { const p = per.get(x.motore) ?? { richieste: 0, entrata: 0, uscita: 0 }; per.set(x.motore, { richieste: p.richieste + x.richieste, entrata: p.entrata + x.entrata, uscita: p.uscita + x.uscita }); }
  return (
    <section><h2>Quanto l’hai usato</h2>
      {per.size ? <><ul className="colonna">{[...per].map(([k, x]) => <li key={k}><strong>{t(motore(k)?.nome ?? k)}</strong><br /><span className="tenue">{tn(x.richieste, 'Una richiesta', '{1} richieste')}{x.entrata + x.uscita > 0 ? `, ${t('{1} unità di testo lette e {2} scritte', numero(x.entrata), numero(x.uscita))}` : ''}</span></li>)}</ul><p className="minuto">Sono i conti che dicono i motori negli ultimi tre mesi. Il prezzo, se c’è, lo decide il servizio: guardalo lì.</p><button type="button" className="p piccolo" onClick={() => void cervello.svuotaConsumi().catch((e: unknown) => segnalaErrore(e))}>Azzera i conti</button></> : <p className="tenue">Non hai ancora usato un motore. Le parole chiave e il riconoscimento delle foto non costano niente e non si contano.</p>}
    </section>
  );
}

const ESITI: Record<cervello.VoceStoria['esito'], string> = { fatto: 'Fatto', annullato: t('Annullato¦passo'), scartato: 'Lasciato perdere', errore: 'Non riuscito', risposta: 'Risposta' };
function Cronologia(): ReactElement {
  const l = useArchivio(cervello.leggiStoria), { assistente: a } = usePreferenze(); if (!l) return <Attesa />;
  return (
    <>
      <div className="attrezzi"><Levetta nome="Tieni questo elenco" spiega="Resta sul dispositivo, non entra nei backup e dopo tre mesi si cancella da solo." attiva={a.ricorda} cambia={(ricorda) => cambiaAssistente({ ricorda })} />{l.length > 0 && <button type="button" className="p spinge" onClick={() => void conferma({ titolo: 'Svuotare l’elenco?', testo: 'Sparisce l’elenco delle richieste. Ciò che l’assistente ha fatto resta.', si: 'Svuota', pericolo: true }).then((si) => { if (si) void cervello.svuotaStoria().then(() => avvisa('Elenco svuotato')).catch((e: unknown) => segnalaErrore(e)); })}><Trash2 size={16} />Svuota</button>}</div>
      {!l.length ? <Invito disegno="orologio" titolo="Ancora niente da raccontare">Qui trovi ogni richiesta, che cosa ha fatto e com’è andata.</Invito> : <ul className="storia-ai">{l.map((v) => { const dettagli: ReactNode[] = [`${data(v.quando, { day: 'numeric', month: 'long' })}, ${ora(v.quando)}`, t(ESITI[v.esito]), ...(v.motore ? [`${t(motore(v.motore)?.nome ?? v.motore)}${v.modello && v.modello !== v.motore ? ` (${v.modello})` : ''}`] : [])]; return <li key={v.id}><p><strong>{v.richiesta}</strong></p><p className="minuto">{dettagli.map((d, i) => <span key={i}>{i ? ' · ' : ''}{d}</span>)}</p>{v.passi.length > 0 && <p className="tenue">{v.passi.join('. ')}.</p>}{v.errore && <p className="tenue">{v.errore}</p>}{v.dove && v.esito === 'fatto' && <p><a href={`#${v.dove}`}>Apri</a></p>}<button type="button" className="pi mini via" aria-label={t('Togli «{1}» dall’elenco', v.richiesta)} title="Togli dall’elenco" onClick={() => void cervello.togliVoce(v.id).catch((e: unknown) => segnalaErrore(e))}><Trash2 size={16} /></button></li>; })}</ul>}
    </>
  );
}
