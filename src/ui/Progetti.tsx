// Area Editor: tutti i progetti, da cercare, ordinare, riaprire. Da qui si comincia anche da una foto o da un file salvato.
import { useMemo, useRef, useState, type ReactElement } from 'react';
import { FileUp, ImagePlus } from 'lucide-react';
import { leggiBackup } from '../dati/backup.ts';
import { notificaProgetti } from '../dati/progetti.ts';
import type { Progetto, TipoProgetto } from '../nucleo/tipi.ts';
import { NOMI_TIPO } from '../nucleo/valori.ts';
import { avvisa, segnalaErrore } from './avvisi.tsx';
import { Attesa, Cerca, Invito, ScegliFoto } from './comuni.tsx';
import { daFoto } from './nuovi.ts';
import { vai } from './percorso.ts';
import { StampaProgetto } from './pezzi.tsx';
import { useTabella } from './usa.ts';

type Ordine = 'recenti' | 'titolo' | 'data' | 'creazione';
export const ORDINI: Record<Ordine, string> = { recenti: 'Ultimi modificati', titolo: 'Titolo', data: 'Data del ricordo', creazione: 'Data di creazione' };
const confronta: Record<Ordine, (a: Progetto, b: Progetto) => number> = { recenti: (a, b) => b.modificato - a.modificato, titolo: (a, b) => a.titolo.localeCompare(b.titolo, 'it'), data: (a, b) => (b.data || '0').localeCompare(a.data || '0') || b.modificato - a.modificato, creazione: (a, b) => b.creato - a.creato };
const piatto = (s: string): string => s.toLocaleLowerCase('it').normalize('NFD').replace(/[̀-ͯ]/g, '');

export function ApriFile({ className = 'p' }: { className?: string }): ReactElement {
  const r = useRef<HTMLInputElement>(null);
  const leggi = async (f: File): Promise<void> => { try { const n = await (await leggiBackup(f)).applica('unisci'); if (n.progettoId) { avvisa('Progetto importato', { azione: { nome: 'Aprilo', fai: () => vai(`/progetto/${n.progettoId}`) } }); } else avvisa(n.scritti ? 'Backup unito ai tuoi dati' : 'Nel file non c’era niente di nuovo'); notificaProgetti(); } catch (e) { segnalaErrore(e, 'Non riesco ad aprire questo file.'); } };
  return <><button type="button" className={className} onClick={() => r.current?.click()}><FileUp size={18} />Apri un file</button><input ref={r} type="file" accept=".lifeframed,application/zip" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void leggi(f); }} /></>;
}

export function Progetti(): ReactElement {
  const tutti = useTabella('progetti'), [t, setT] = useState(''), [tipo, setTipo] = useState<TipoProgetto | 'preferiti' | ''>(''), [ordine, setOrdine] = useState<Ordine>('recenti');
  const l = useMemo(() => (tutti ?? []).filter((p) => (!tipo || (tipo === 'preferiti' ? p.preferito : p.tipo === tipo)) && (!t.trim() || piatto(`${p.titolo} ${p.luogo} ${p.descrizione} ${p.tag.join(' ')}`).includes(piatto(t.trim())))).sort(confronta[ordine]), [tutti, t, tipo, ordine]), tipi = [...new Set((tutti ?? []).map((p) => p.tipo))];
  if (!tutti) return <Attesa />;
  return (
    <div className="pagina-area">
      <header className="testata"><div><h1>I tuoi progetti</h1><p>Ogni foto può diventare una scena. Riprendi da dove eri, o comincia da una foto nuova.</p></div><div className="azioni"><ApriFile /><ScegliFoto piu className="p primo" dopo={(v) => daFoto(v).then(() => {})}><ImagePlus size={18} />Importa una foto</ScegliFoto></div></header>
      {!tutti.length ? <Invito disegno="fotocamera" titolo="Qui non c’è ancora niente" azioni={<><ScegliFoto piu className="p primo" dopo={(v) => daFoto(v).then(() => {})}><ImagePlus size={18} />Importa una foto</ScegliFoto><a className="p" href="#/studio">Parti da un modello</a></>}>Importa una foto: scegli un soggetto, dagli un nome e un paio di azioni, e la scena è fatta.</Invito> : (
        <>
          <div className="attrezzi"><Cerca valore={t} cambia={setT} segnaposto="Cerca nei progetti" /><div className="gettoni"><button type="button" className="gettone" aria-pressed={!tipo} onClick={() => setTipo('')}>Tutti</button>{tipi.length > 1 && tipi.map((x) => <button key={x} type="button" className="gettone" aria-pressed={tipo === x} onClick={() => setTipo(tipo === x ? '' : x)}>{NOMI_TIPO[x]}</button>)}{tutti.some((p) => p.preferito) && <button type="button" className="gettone" aria-pressed={tipo === 'preferiti'} onClick={() => setTipo(tipo === 'preferiti' ? '' : 'preferiti')}>Preferiti</button>}</div><select className="testo ordine" aria-label="Ordina" value={ordine} onChange={(e) => setOrdine(e.target.value as Ordine)}>{Object.entries(ORDINI).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          {l.length ? <div className="stampe">{l.map((p) => <StampaProgetto key={p.id} p={p} />)}</div> : <Invito disegno="lente" titolo="Nessun progetto così">Prova a togliere un filtro o a cercare un’altra parola.</Invito>}
        </>
      )}
    </div>
  );
}
