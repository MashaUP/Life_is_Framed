// I tuoi suoni: canzoni, rumori e voci aggiunti alle storie. Si ascoltano, si etichettano e si usano in più storie senza farne copie.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { Download, ExternalLink, Heart, Mic, MoreHorizontal, Music4, Pencil, Plus, Square, Trash2 } from 'lucide-react';
import { prendi, togli } from '../../dati/db.ts';
import { annotaFoto, type Uso, type VoceSuono } from '../../dati/foto.ts';
import { nomeFile } from '../../dati/backup.ts';
import { FORMATI_SUONO, importaSuono, puoRegistrare, registraVoce, type Registrazione } from '../../dati/suoni.ts';
import { t, tn } from '../../nucleo/lingue.ts';
import type { Id, Risorsa } from '../../nucleo/tipi.ts';
import { salvaFile } from '../../servizi/salva.ts';
import { avvisa, conferma, segnalaErrore } from '../avvisi.tsx';
import { Area, Attesa, Campo, CampoEtichette, Cerca, Finestra, Invito, Levetta, Menu, peso, Tendina, Testo } from '../comuni.tsx';
import { SuoniApp } from './SuoniApp.tsx';
import { Ascolta, Livello, OndaSuono, orologio, useLettore, useSuoni, type Lettore } from '../suoni.tsx';
import '../assistente/assistente.css';

type Quali = '' | 'usati' | 'liberi' | 'preferiti';
const cerca = (l: readonly VoceSuono[], q: string): VoceSuono[] => { const p = q.toLocaleLowerCase().split(/\s+/).filter(Boolean); return l.filter((x) => p.every((w) => `${x.nome} ${x.descrizione} ${x.tag.join(' ')}`.toLocaleLowerCase().includes(w))); };
const estensione = (mime: string): string => ({ 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac', 'audio/flac': 'flac', 'audio/webm': 'webm', 'video/webm': 'webm', 'video/mp4': 'm4a' })[mime.split(';')[0]!] ?? 'mp3';

async function importaTutti(l: readonly File[]): Promise<Risorsa[]> { const r: Risorsa[] = []; for (const f of l) { try { const x = await importaSuono(f, f.name); await annotaFoto(x.id, { tieni: true }); r.push(x); } catch (e) { segnalaErrore(e); } } return r; }

export function Suoni(): ReactElement {
  const g = useSuoni(), l = useLettore(), [q, setQ] = useState(''), [quali, setQuali] = useState<Quali>(''), [aperto, apri] = useState<Id | null>(null), [carico, setCarico] = useState(false), [voce, setVoce] = useState<Registrazione | null>(null), [pronti, setPronti] = useState(false), file = useRef<HTMLInputElement>(null);
  useEffect(() => () => voce?.butta(), [voce]);
  if (!g) return <Attesa />;
  const mostra = cerca(g.l, q).filter((x) => !quali || (quali === 'preferiti' ? x.preferita : (quali === 'usati') === g.usi.has(x.id))), uno = g.l.find((x) => x.id === aperto);
  const importa = async (f: File[]): Promise<void> => { setCarico(true); const r = await importaTutti(f); setCarico(false); if (r.length) avvisa(tn(r.length, 'Un suono aggiunto', '{1} suoni aggiunti')); };
  const registra = async (): Promise<void> => { try { l.ferma(); setVoce(await registraVoce()); } catch (e) { segnalaErrore(e); } };
  const fine = async (tieni: boolean): Promise<void> => { const v = voce; if (!v) return; setVoce(null); if (!tieni) { v.butta(); return; } try { const r = await importaSuono(await v.ferma(), t('Voce {1}', g.l.filter((x) => /^\D+ \d+$/.test(x.nome)).length + 1)); await annotaFoto(r.id, { tieni: true }); apri(r.id); } catch (e) { segnalaErrore(e); } };
  const aggiungi = <button type="button" className="p primo" disabled={carico} aria-busy={carico} onClick={() => file.current?.click()}><Plus size={17} />{carico ? 'Apro il suono…' : 'Aggiungi un suono'}</button>;
  return (
    <>
      <div className="attrezzi">{g.l.length > 0 && <><Cerca valore={q} cambia={setQ} segnaposto="Cerca un suono" /><Tendina etichetta="Quali suoni" valore={quali} voci={{ '': 'Tutti', preferiti: 'Preferiti', usati: 'Usati in una storia', liberi: 'Non usati' }} cambia={setQuali} /></>}<span className="spinge" />
        {voce ? <><Livello r={voce} /><button type="button" className="p pericolo" onClick={() => void fine(true)}><Square size={15} />Ferma e tieni</button><button type="button" className="p vuoto" onClick={() => void fine(false)}>Butta</button></> : <><button type="button" className="p" onClick={() => { l.ferma(); setPronti(true); }}><Music4 size={17} />Suoni dell’app</button>{puoRegistrare() && <button type="button" className="p" onClick={() => void registra()}><Mic size={17} />Registra</button>}{g.l.length > 0 && aggiungi}</>}
        <input ref={file} type="file" accept={FORMATI_SUONO} multiple hidden aria-label="File dei suoni" onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; if (f.length) void importa(f); }} /></div>
      {mostra.length ? <><p className="minuto">{tn(mostra.length, '{1} suono', '{1} suoni')}, {peso(mostra.reduce((a, x) => a + x.byte, 0))}</p><ul className="elenco-suoni">{mostra.map((x) => <Riga key={x.id} x={x} l={l} usi={g.usi.get(x.id) ?? []} apri={() => apri(x.id)} />)}</ul></>
        : <Invito disegno="cassetta" titolo={g.l.length ? 'Nessun suono così' : 'Ancora nessun suono'} {...(g.l.length ? {} : { azioni: aggiungi })}>{g.l.length ? 'Prova con un’altra parola, o togli il filtro.' : 'Aggiungi una canzone tua, registra la voce, oppure prendi musica, ambienti ed effetti composti dall’app. Poi li metti nelle storie dal Montaggio.'}</Invito>}
      {pronti && <SuoniApp chiudi={() => setPronti(false)} dopo={async (r) => { await annotaFoto(r.id, { tieni: true }); avvisa(`«${r.nome}» è tra i tuoi suoni`); }} />}
      {uno && <Dettaglio key={uno.id} x={uno} l={l} usi={g.usi.get(uno.id) ?? []} tag={[...new Set(g.l.flatMap((y) => y.tag))].sort()} chiudi={() => apri(null)} />}
    </>
  );
}

const scarica = async (x: VoceSuono): Promise<void> => { try { const r = await prendi('risorse', x.id); if (!r) return; const q = await salvaFile(r.blob, `${nomeFile(x.nome || t('Suono'))}.${estensione(r.mime)}`); avvisa(`Salvato in ${q.dove}`); } catch (e) { segnalaErrore(e); } };
/** Vero se l'ha eliminato davvero. */
async function elimina(x: VoceSuono, l: Lettore): Promise<boolean> { if (!(await conferma({ titolo: `Eliminare «${x.nome}»?`, testo: 'Sparisce dall’app per sempre. Il file da cui l’hai importato non si tocca.', si: 'Elimina', pericolo: true }))) return false; try { if (l.id === x.id) l.ferma(); await togli('risorse', x.id); avvisa(`«${x.nome}» eliminato`); return true; } catch (e) { segnalaErrore(e); return false; } }

function Riga({ x, l, usi, apri }: { x: VoceSuono; l: Lettore; usi: readonly Uso[]; apri: () => void }): ReactElement {
  return <li className={l.id === x.id ? 'attivo' : undefined}><Ascolta x={x} l={l} /><button type="button" className="chi" onClick={apri}><strong className="taglia">{x.preferita && <Heart size={13} fill="currentColor" aria-label="Preferito" />}{x.nome}</strong><span className="minuto taglia">{[orologio(x.secondi, false), usi.length ? tn(usi.length, 'in una storia', 'in {1} storie') : t('non usato'), ...x.tag.map((y) => `#${y}`)].join(', ')}</span></button><OndaSuono x={x} l={l} /><Menu etichetta={`Azioni su «${x.nome}»`} voci={[{ nome: 'Nome ed etichette', icona: <Pencil size={16} />, fai: apri }, { nome: x.preferita ? 'Togli dai preferiti' : 'Metti nei preferiti', icona: <Heart size={16} />, fai: () => void annotaFoto(x.id, { preferita: !x.preferita }).catch((e: unknown) => segnalaErrore(e)) }, { nome: 'Scarica', icona: <Download size={16} />, fai: () => void scarica(x) }, null, { nome: 'Elimina', icona: <Trash2 size={16} />, pericolo: true, spento: usi.length > 0, fai: () => void elimina(x, l) }]}><MoreHorizontal size={18} /></Menu></li>;
}

function Dettaglio({ x, l, usi, tag, chiudi }: { x: VoceSuono; l: Lettore; usi: readonly Uso[]; tag: readonly string[]; chiudi: () => void }): ReactElement {
  const [nome, setNome] = useState(x.nome), [descrizione, setD] = useState(x.descrizione), su = (y: Parameters<typeof annotaFoto>[1]): void => void annotaFoto(x.id, y).catch((e: unknown) => segnalaErrore(e));
  return (
    <Finestra titolo={x.nome} nome="suono" chiudi={chiudi} piede={<><button type="button" className="p vuoto" disabled={usi.length > 0} title={usi.length ? t('Una storia lo usa: prima toglilo da lì') : undefined} onClick={() => void elimina(x, l).then((si) => { if (si) chiudi(); })}><Trash2 size={17} />Elimina</button><button type="button" className="p spinge" onClick={() => void scarica(x)}><Download size={17} />Scarica</button><button type="button" className="p primo" onClick={chiudi}>Fatto</button></>}>
      <div className="colonna dettaglio-suono">
        <div className="riga"><Ascolta x={x} l={l} /><OndaSuono x={x} l={l} /></div>
        <p className="minuto">{orologio(x.secondi)}, {peso(x.byte)}, {estensione(x.mime).toUpperCase()}</p>
        <Campo nome="Nome"><Testo value={nome} maxLength={120} onChange={(e) => setNome(e.target.value)} onBlur={() => { if (nome.trim()) su({ nome: nome.trim() }); else setNome(x.nome); }} /></Campo>
        <Campo nome="Descrizione"><Area value={descrizione} maxLength={600} placeholder="Da dove viene, chi l’ha fatto, se puoi pubblicarlo" onChange={(e) => setD(e.target.value)} onBlur={() => su({ descrizione: descrizione.trim() })} /></Campo>
        <CampoEtichette nome="Etichette" valori={x.tag} suggerite={tag} cambia={(v) => su({ tag: v })} />
        <Levetta nome="Preferito" attiva={x.preferita} cambia={(preferita) => su({ preferita })} /><Levetta nome="Tienilo nella Libreria" spiega="Resta anche se nessuna storia lo usa." attiva={x.tieni} cambia={(tieni) => su({ tieni })} />
        <div><h3 className="titoletto">Dove lo usi</h3>{usi.length ? <ul className="usi">{usi.map((u) => <li key={u.tipo + u.id}><a href={`#${u.vai}`} onClick={chiudi}><span><strong className="taglia">{u.titolo}</strong><span className="minuto">{u.tipo === 'versione' ? 'Versione precedente' : 'Progetto'}</span></span><ExternalLink size={15} /></a></li>)}</ul> : <p className="tenue">{x.tieni ? 'Da nessuna parte, per ora.' : 'Da nessuna parte: dopo un giorno l’app lo elimina da sola, se non lo tieni.'}</p>}</div>
      </div>
    </Finestra>
  );
}

/** Prendere un suono già importato, dal montaggio. */
export function DaiTuoiSuoni({ chiudi, dopo }: { chiudi: () => void; dopo: (l: VoceSuono[]) => void }): ReactElement {
  const g = useSuoni(), l = useLettore(), [q, setQ] = useState(''), [scelti, set] = useState<readonly Id[]>([]), mostra = g ? cerca(g.l, q) : [];
  return (
    <Finestra titolo="Dai tuoi suoni" nome="suoni" chiudi={chiudi} piede={<><button type="button" className="p vuoto" onClick={chiudi}>Annulla</button><button type="button" className="p primo spinge" disabled={!scelti.length} onClick={() => { chiudi(); dopo(scelti.flatMap((id) => g!.l.find((x) => x.id === id) ?? [])); }}>{scelti.length > 1 ? `Aggiungi ${scelti.length} suoni` : 'Aggiungi'}</button></>}>
      {!g ? <Attesa /> : <div className="colonna">{g.l.length > 6 && <Cerca valore={q} cambia={setQ} segnaposto="Cerca un suono" />}<ul className="elenco-suoni stretto">{mostra.map((x) => { const si = scelti.includes(x.id); return <li key={x.id} className={si ? 'scelto' : undefined}><Ascolta x={x} l={l} piccolo /><button type="button" className="chi" aria-pressed={si} onClick={() => set(si ? scelti.filter((y) => y !== x.id) : [...scelti, x.id])}><strong className="taglia">{x.nome}</strong><span className="minuto">{orologio(x.secondi, false)}</span></button></li>; })}</ul></div>}
    </Finestra>
  );
}
