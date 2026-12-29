// Area Editor: tutti i progetti, da cercare, ordinare, riaprire. Da qui si comincia anche da una foto o da un file salvato.
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { Archive, ArchiveRestore, FileUp, Folder, ImagePlus, Trash2 } from 'lucide-react';
import { attivi } from '../dati/progetti.ts';
import type { Progetto, TipoProgetto } from '../nucleo/tipi.ts';
import { NOMI_TIPO } from '../nucleo/valori.ts';
import { apriArchivio } from './arrivi.ts';
import { segnalaErrore } from './avvisi.tsx';
import { cartelleDi, FilaCartelle, ScegliCartella, TestaCartella } from './Cartelle.tsx';
import { buttaCoda, prossima, useCoda } from './coda.ts';
import { Attesa, Cerca, Foto, Invito, ScegliFoto } from './comuni.tsx';
import { daFoto } from './nuovi.ts';
import { useRicordato } from './percorso.ts';
import { archivia, elimina, RigaProgetto, StampaProgetto } from './pezzi.tsx';
import { BarraScelta, Seleziona, useScelta } from './scelta.tsx';
import { Esempi } from './ScegliModello.tsx';
import { useTabella } from './usa.ts';
import { Attrezzi, useVistaElenco } from './vista.tsx';
import { linguaApp, tn } from '../nucleo/lingue.ts';

type Ordine = 'recenti' | 'titolo' | 'data' | 'creazione';
export const ORDINI: Record<Ordine, string> = { recenti: 'Ultimi modificati', titolo: 'Titolo', data: 'Data del ricordo', creazione: 'Data di creazione' };
const confronta: Record<Ordine, (a: Progetto, b: Progetto) => number> = { recenti: (a, b) => b.modificato - a.modificato, titolo: (a, b) => a.titolo.localeCompare(b.titolo, linguaApp()), data: (a, b) => (b.data || '0').localeCompare(a.data || '0') || b.modificato - a.modificato, creazione: (a, b) => b.creato - a.creato };
const piatto = (s: string): string => s.toLocaleLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export function ApriFile({ className = 'p' }: { className?: string }): ReactElement {
  const r = useRef<HTMLInputElement>(null);
  return <><button type="button" className={className} onClick={() => r.current?.click()}><FileUp size={18} />Apri un file</button><input ref={r} type="file" accept=".lifeframed,application/zip" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void apriArchivio(f); }} /></>;
}

type Filtro = TipoProgetto | 'preferiti' | 'finiti' | 'archiviati' | '';
export function Progetti(): ReactElement {
  const tutti = useTabella('progetti'), [cerca, setT] = useRicordato('progetti-cerca', ''), [tipo, setTipo] = useRicordato<Filtro>('progetti-tipo', ''), [ordine, setOrdine] = useRicordato<Ordine>('progetti-ordine', 'recenti', true), [cartella, setCartella] = useRicordato('progetti-cartella', ''), scelta = useScelta(), vista = useVistaElenco('progetti'), [sposta, setSposta] = useState<readonly Progetto[] | null>(null), coda = useCoda();
  const cartelle = useMemo(() => cartelleDi(tutti ?? []), [tutti]), dentro = cartelle.find((c) => c.nome === cartella), libera = !cerca.trim() && !tipo;
  const l = useMemo(() => (tutti ?? []).filter((p) => !!p.archiviato === (tipo === 'archiviati') && (!dentro || p.cartella === dentro.nome) && (dentro || !libera || !p.cartella) && (!tipo || tipo === 'archiviati' || (tipo === 'preferiti' ? p.preferito : tipo === 'finiti' ? p.stato === 'finito' : p.tipo === tipo)) && (!cerca.trim() || piatto(`${p.titolo} ${p.luogo} ${p.descrizione} ${p.cartella ?? ''} ${p.tag.join(' ')}`).includes(piatto(cerca.trim())))).sort(confronta[ordine]), [tutti, cerca, tipo, ordine, dentro, libera]), tipi = [...new Set(attivi(tutti).map((p) => p.tipo))], presi = l.filter((p) => scelta.ids.has(p.id)), prova = (f: () => Promise<unknown>) => (): void => void f().then((x) => { if (x !== false) scelta.spegni(); }).catch((e: unknown) => segnalaErrore(e));
  // «Indietro» esce dalla cartella, prima di uscire dalla pagina
  useEffect(() => { if (!dentro) return; const f = (e: Event): void => { if (document.querySelector('dialog[open], .menu')) return; e.preventDefault(); setCartella(''); }; document.addEventListener('indietro', f); return () => document.removeEventListener('indietro', f); }, [dentro, setCartella]);
  if (!tutti) return <Attesa />;
  const importa = <ScegliFoto piu scatta className="p primo" dopo={(v) => daFoto(v).then(() => {})}><ImagePlus size={18} />Importa una foto</ScegliFoto>, uno = (p: Progetto): void => setSposta([p]);
  return (
    <div className="pagina-area">
      <header className="testata"><div><h1>I tuoi progetti</h1><p>Ogni foto può diventare una scena. Riprendi da dove eri, o comincia da una foto nuova.</p></div>{tutti.length > 0 && <div className="azioni"><ApriFile />{importa}</div>}</header>
      {coda && coda.foto.length > 0 && <div className="riprendi coda-sospesa"><Foto id={coda.foto[0]!.id} alt="" /><div><strong>{tn(coda.foto.length, 'Resta una foto da lavorare', 'Restano {1} foto da lavorare')}</strong><span className="tenue">Una dopo l’altra, con lo stesso aspetto.</span></div><button type="button" className="p vuoto spinge" onClick={() => void buttaCoda().catch((e: unknown) => segnalaErrore(e))}>Lascia perdere</button><button type="button" className="p primo" onClick={() => void prossima(null).catch((e: unknown) => segnalaErrore(e))}>Continua</button></div>}
      {!tutti.length ? <div className="vuoto-largo"><Invito disegno="fotocamera" titolo="Qui non c’è ancora niente" azioni={<>{importa}<a className="p" href="#/studio">Parti da un modello</a><ApriFile /></>}>Importa una foto: scegli un soggetto, dagli un nome e un paio di azioni, e la scena è fatta.</Invito><section><h2>Oppure apri una scena già montata</h2><Esempi /></section></div> : (
        <>
          <Attrezzi cerca={<Cerca valore={cerca} cambia={setT} segnaposto="Cerca nei progetti" />} accesi={tipo ? 1 : 0} azzera={() => setTipo('')} fine={l.length > 0 && <Seleziona s={scelta} />}>
            <div className="gettoni"><button type="button" className="gettone" aria-pressed={!tipo} onClick={() => setTipo('')}>Tutti</button>{tipi.length > 1 && tipi.map((x) => <button key={x} type="button" className="gettone" aria-pressed={tipo === x} onClick={() => setTipo(tipo === x ? '' : x)}>{NOMI_TIPO[x]}</button>)}{([['preferiti', 'Preferiti', (p) => p.preferito && !p.archiviato], ['finiti', 'Finiti', (p) => p.stato === 'finito' && !p.archiviato], ['archiviati', 'In archivio', (p) => !!p.archiviato]] as [Filtro, string, (p: Progetto) => boolean][]).map(([k, nome, c]) => tutti.some(c) && <button key={k} type="button" className="gettone" aria-pressed={tipo === k} onClick={() => setTipo(tipo === k ? '' : k)}>{nome}</button>)}</div>
            <select className="testo ordine" aria-label="Ordina" value={ordine} onChange={(e) => setOrdine(e.target.value as Ordine)}>{Object.entries(ORDINI).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>{vista.comando}
          </Attrezzi>
          {dentro ? <TestaCartella c={dentro} esci={() => setCartella('')} rinominata={setCartella} /> : libera && cartelle.length > 0 && <FilaCartelle cartelle={cartelle} apri={(n) => { scelta.spegni(); setCartella(n); }} />}
          {l.length ? vista.compatto ? <ul className="righe-progetti" {...scelta.premi}>{l.map((p) => <RigaProgetto key={p.id} p={p} scelta={scelta} sposta={uno} />)}</ul> : <div className="stampe" {...vista.griglia} {...scelta.premi}>{l.map((p) => <StampaProgetto key={p.id} p={p} scelta={scelta} sposta={uno} />)}</div> : libera && !dentro && cartelle.length > 0 ? <p className="tenue">Tutti i progetti stanno nelle cartelle qui sopra.</p> : <Invito disegno="lente" titolo="Nessun progetto così">Prova a togliere un filtro o a cercare un’altra parola.</Invito>}
          <BarraScelta s={scelta} tutti={l.map((p) => p.id)}><button type="button" className="p piccolo" disabled={!presi.length} onClick={() => setSposta(presi)}><Folder size={15} />Cartella…</button><button type="button" className="p piccolo" disabled={!presi.length} onClick={prova(() => archivia(presi, tipo !== 'archiviati'))}>{tipo === 'archiviati' ? <ArchiveRestore size={15} /> : <Archive size={15} />}{tipo === 'archiviati' ? 'Togli dall’archivio' : 'Metti in archivio'}</button><button type="button" className="p piccolo pericolo" disabled={!presi.length} onClick={prova(() => elimina(presi))}><Trash2 size={15} />Elimina</button></BarraScelta>
        </>
      )}
      {sposta && <ScegliCartella l={sposta} cartelle={cartelle} chiudi={() => setSposta(null)} dopo={scelta.spegni} />}
    </div>
  );
}
