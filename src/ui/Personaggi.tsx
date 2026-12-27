// Studio › Personaggi: chi vive nelle storie. Nome, ritratto e colore si scelgono qui e i dialoghi li ritrovano da soli.
import { useMemo, useState, type ReactElement } from 'react';
import { Plus, RefreshCw, Trash2, UserPlus } from 'lucide-react';
import { cambiaPersonaggi, conNome, conPersonaggio, daAggiungere, nuovoPersonaggio, presenze, salvaPersonaggio, type Personaggio } from '../dati/personaggi.ts';
import { salvaProgetto } from '../dati/progetti.ts';
import { t, tn } from '../nucleo/lingue.ts';
import type { Progetto } from '../nucleo/tipi.ts';
import { avvisa, eliminaPerOra, segnalaErrore } from './avvisi.tsx';
import { Area, Attesa, Campo, Colori, Finestra, Foto, Invito, ScegliFoto, Tendina, Testo } from './comuni.tsx';
import { Disegno } from './disegno.tsx';
import { usePersonaggi } from './personaggi.ts';
import { vai } from './percorso.ts';
import { useTabella, useTrattieniFoto } from './usa.ts';

const prova = (p: Promise<unknown>): void => void p.catch((e: unknown) => segnalaErrore(e));
const Volto = ({ p }: { p: Pick<Personaggio, 'ritratto' | 'colore'> }): ReactElement => <span className="volto" style={p.colore ? { borderColor: p.colore } : undefined}>{p.ritratto ? <Foto id={p.ritratto} alt="" /> : <Disegno chiave="persona" lato={44} spessore={3} />}</span>;
const quanto = (l: ReturnType<typeof presenze>): string => { const b = l.reduce((s, x) => s + x.battute, 0); return l.length ? [tn(l.length, 'in un progetto', 'in {1} progetti'), b ? tn(b, 'una battuta', '{1} battute') : ''].filter(Boolean).join(', ') : t('ancora da nessuna parte'); };

export function Personaggi({ id }: { id: string | undefined }): ReactElement {
  const l = usePersonaggi(), progetti = useTabella('progetti'), [nuovo, setNuovo] = useState<Personaggio | null>(null), fuori = useMemo(() => (l && progetti ? daAggiungere(progetti, l).slice(0, 12) : []), [l, progetti]);
  if (!l || !progetti) return <Attesa />; const uno = nuovo ?? l.find((x) => x.id === id), crea = (x: Partial<Personaggio> = {}): void => setNuovo(nuovoPersonaggio(x)), aggiungi = <button type="button" className="p primo" onClick={() => crea()}><UserPlus size={17} />Nuovo personaggio</button>;
  return (
    <>
      {l.length ? <><p>{aggiungi}</p><ul className="personaggi">{l.map((p) => <li key={p.id}><a href={`#/studio/personaggi/${p.id}`}><Volto p={p} /><span><strong className="taglia" style={p.colore ? { color: p.colore } : undefined}>{p.nome}</strong><span className="minuto">{quanto(presenze(progetti, p.nome))}</span>{p.descrizione && <span className="tenue due-righe">{p.descrizione}</span>}</span></a></li>)}</ul></>
        : <Invito disegno="amici" titolo="Chi vive nelle tue storie?" azioni={aggiungi}>Dagli un nome, un volto e un colore: in ogni dialogo lo scegli dall’elenco e parla sempre allo stesso modo.</Invito>}
      {fuori.length > 0 && <section className="sezione"><header><h2>Parlano già nei tuoi progetti</h2></header><p className="tenue sotto-titolo">Aggiungili con il colore e il ritratto che hanno adesso.</p><div className="gettoni">{fuori.map((x) => <button key={x.nome} type="button" className="gettone" onClick={() => prova(salvaPersonaggio(nuovoPersonaggio({ nome: x.nome, colore: x.colore, ritratto: x.ritratto })).then(() => avvisa(`«${x.nome}» è tra i personaggi`)))}><Plus size={13} />{x.nome}<small>{tn(x.battute, 'una battuta', '{1} battute')}</small></button>)}</div></section>}
      {uno && <Scheda key={uno.id} salvato={uno} nuovo={!!nuovo} tutti={l} progetti={progetti} chiudi={() => { setNuovo(null); if (id) vai('/studio/personaggi'); }} />}
    </>
  );
}

function Scheda({ salvato, nuovo, tutti, progetti, chiudi }: { salvato: Personaggio; nuovo: boolean; tutti: readonly Personaggio[]; progetti: readonly Progetto[]; chiudi: () => void }): ReactElement {
  useTrattieniFoto(); const [p, set] = useState(salvato), giochi = useTabella('giochi') ?? [], su = (x: Partial<Personaggio>): void => set({ ...p, ...x }), nome = p.nome.trim(), doppio = tutti.some((x) => x.id !== p.id && conNome([x], nome)), dove = presenze(progetti, salvato.nome || nome);
  const daCambiare = nuovo ? [] : dove.flatMap((x) => { const n = conPersonaggio(x.progetto, salvato.nome, { ...p, nome: nome || salvato.nome }); return n ? [{ prima: x.progetto, dopo: n }] : []; });
  const salva = async (anche: boolean): Promise<void> => {
    await salvaPersonaggio({ ...p, nome }); if (!anche || !daCambiare.length) return;
    const fatti: Progetto[] = []; for (const { prima, dopo } of daCambiare) { const n = await salvaProgetto(dopo); fatti.push({ ...prima, revisione: n.revisione }); }
    avvisa(tn(fatti.length, 'Aggiornato in un progetto', 'Aggiornato in {1} progetti'), { azione: { nome: t('Annulla¦passo'), fai: () => prova((async () => { for (const f of fatti) await salvaProgetto(f); await salvaPersonaggio(salvato); })()) } });
  };
  const via = (anche: boolean): void => prova(salva(anche).then(chiudi));
  return (
    <Finestra titolo={nuovo ? 'Nuovo personaggio' : salvato.nome} nome="personaggio" chiudi={chiudi} piede={<>{!nuovo && <button type="button" className="p vuoto" style={{ marginRight: 'auto' }} onClick={() => { chiudi(); prova(eliminaPerOra(t('«{1}» eliminato', salvato.nome), async () => { await cambiaPersonaggi((l) => l.filter((x) => x.id !== p.id)); return () => salvaPersonaggio(salvato); })); }}><Trash2 size={17} />Elimina</button>}{daCambiare.length > 0 && <button type="button" className="p" disabled={!nome || doppio} onClick={() => via(true)}><RefreshCw size={16} />{tn(daCambiare.length, 'Salva e aggiorna il progetto', 'Salva e aggiorna {1} progetti')}</button>}<button type="button" className="p primo" disabled={!nome || doppio} onClick={() => via(false)}>Salva</button></>}>
      <div className="colonna">
        <div className="riga"><Volto p={p} /><ScegliFoto tipo="adesivo" dopo={(v) => su({ ritratto: v[0]!.id })}>{p.ritratto ? 'Cambia ritratto' : 'Scegli un ritratto'}</ScegliFoto>{p.ritratto && <button type="button" className="p vuoto" onClick={() => su({ ritratto: null })}>Togli</button>}</div>
        <Campo nome="Nome" errore={doppio ? 'C’è già un personaggio con questo nome' : undefined}><Testo value={p.nome} autoFocus={nuovo} maxLength={80} onChange={(e) => su({ nome: e.target.value })} /></Campo>
        <Colori nome="Colore del nome nei dialoghi" valore={p.colore || '#ffffff'} cambia={(colore) => su({ colore })} />
        <Campo nome="Com’è"><Area value={p.descrizione} maxLength={1000} placeholder="Come parla, che cosa vuole, che cosa nasconde" onChange={(e) => su({ descrizione: e.target.value })} /></Campo>
        {giochi.length > 0 && <Campo nome="Viene da un gioco"><Tendina valore={p.giocoId ?? ''} voci={[{ v: '', nome: 'No, è mio' }, ...giochi.map((g) => ({ v: g.id, nome: g.titolo }))]} cambia={(v) => su({ giocoId: v || null })} /></Campo>}
        {!nuovo && <div><h3 className="titoletto">Dove compare</h3>{dove.length ? <ul className="lista-semplice">{dove.map((x) => <li key={x.progetto.id}><a href={`#/progetto/${x.progetto.id}`}>{x.progetto.titolo}</a><span className="minuto">{[tn(x.scene, 'una scena', '{1} scene'), x.battute ? tn(x.battute, 'una battuta', '{1} battute') : ''].filter(Boolean).join(', ')}</span></li>)}</ul> : <p className="tenue">Da nessuna parte, per ora. In un dialogo, sceglilo accanto a «Chi parla».</p>}</div>}
      </div>
    </Finestra>
  );
}
