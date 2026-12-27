// Le serie (franchise): nome, descrizione e colore. Life is Strange è la prima, ma ce ne può essere quante se ne vuole.
import { useState, type ReactElement } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { scrivi, type Modifica } from '../../dati/db.ts';
import type { Franchise } from '../../dati/tipi-dati.ts';
import { nuovoId } from '../../nucleo/id.ts';
import { avvisa, conferma, eliminaPerOra } from '../avvisi.tsx';
import { Area, Campo, Colori, Finestra, Invito, Tendina, Testo } from '../comuni.tsx';
import { Piede, useModulo } from '../diario/moduli.tsx';
import { vai } from '../percorso.ts';
import { impostaFiltri } from './Collezione.tsx';
import type { Dati } from './comuni.tsx';
import { t, tn } from '../../nucleo/lingue.ts';

const nuovaSerie = (): Franchise => { const ora = Date.now(); return { id: nuovoId('franchise'), nome: '', descrizione: '', colore: '#8fb7e8', predefinito: null, creato: ora, modificato: ora }; };
export function Serie({ d }: { d: Dati }): ReactElement {
  const [m, set] = useState<{ v: Franchise; nuovo: boolean } | null>(null), nuova = <button type="button" className="p primo" onClick={() => set({ v: nuovaSerie(), nuovo: true })}><Plus size={17} />Aggiungi una serie</button>;
  return (
    <>
      {!d.franchise.length ? <Invito disegno="joypad" titolo="Nessuna serie" azioni={nuova} /> : <ul className="serie">{d.franchise.map((f) => { const g = d.giochi.filter((x) => x.franchiseId === f.id), miei = g.filter((x) => d.per.has(x.id)).length; return <li key={f.id}><i style={{ background: f.colore }} /><div><h2>{f.nome}</h2><p className="tenue">{t(f.descrizione)}</p><button type="button" className="link" onClick={() => { impostaFiltri({ franchise: f.id }); vai('/collezione'); }}>{tn(g.length, '{1} gioco', '{1} giochi')}{miei ? `, ${tn(miei, '{1} posseduto', '{1} posseduti')}` : ''}</button></div><button type="button" className="pi" aria-label={`Modifica «${f.nome}»`} onClick={() => set({ v: f, nuovo: false })}><Pencil size={18} /></button></li>; })}</ul>}
      {d.franchise.length > 0 && <p style={{ marginTop: 24 }}>{nuova}</p>}
      {m && <ModuloSerie iniziale={m.v} nuovo={m.nuovo} d={d} chiudi={() => set(null)} />}
    </>
  );
}

function ModuloSerie({ iniziale, nuovo, d, chiudi }: { iniziale: Franchise; nuovo: boolean; d: Dati; chiudi: () => void }): ReactElement {
  const { v, su, salva, esci } = useModulo('franchise', iniziale, chiudi), altre = d.franchise.filter((f) => f.id !== v.id), suoi = d.giochi.filter((g) => g.franchiseId === v.id), [elimina, setElimina] = useState(false), [dove, setDove] = useState(altre[0]?.id ?? ''), doppia = altre.some((f) => f.nome.trim().toLocaleLowerCase() === v.nome.trim().toLocaleLowerCase() && v.nome.trim());
  const togli = async (): Promise<void> => {
    if (suoi.length && !altre.length) { avvisa('Questa serie contiene ancora dei giochi. Creane un’altra dove spostarli, oppure eliminali.', { errore: true }); return; }
    if (suoi.length && !elimina) { setElimina(true); return; }
    if (!suoi.length && !(await conferma({ titolo: `Eliminare la serie «${v.nome}»?`, si: 'Elimina', pericolo: true }))) return;
    const ora = Date.now(); if (await eliminaPerOra(`Serie «${v.nome}» eliminata`, async () => { await scrivi([{ t: 'franchise', togli: v.id }, ...suoi.map((g): Modifica => ({ t: 'giochi', metti: { ...g, franchiseId: dove, modificato: ora } }))]); return () => scrivi([{ t: 'franchise', metti: iniziale }, ...suoi.map((g): Modifica => ({ t: 'giochi', metti: g }))]); })) chiudi();
  };
  return <Finestra titolo={nuovo ? 'Nuova serie' : 'Modifica la serie'} nome="serie" chiudi={esci} piede={elimina ? <><button type="button" className="p vuoto" onClick={() => setElimina(false)}>Annulla</button><button type="button" className="p pericolo" onClick={() => void togli()}>Sposta ed elimina la serie</button></> : <Piede nuovo={nuovo} valido={!!v.nome.trim() && !doppia} salva={() => void salva()} elimina={() => void togli()} chiudi={esci} />}><div className="colonna">{elimina ? <><p>{tn(suoi.length, 'In «{2}» c’è un gioco. Dove lo sposto?', 'In «{2}» ci sono {1} giochi. Dove li sposto?', v.nome)}</p><Campo nome="Serie di arrivo"><Tendina valore={dove} voci={altre.map((f) => ({ v: f.id, nome: f.nome }))} cambia={setDove} /></Campo></> : <><Campo nome="Nome" errore={doppia ? 'C’è già una serie con questo nome' : undefined}><Testo autoFocus={nuovo} value={v.nome} maxLength={120} onChange={(e) => su({ nome: e.target.value })} /></Campo><Campo nome="Descrizione"><Area value={t(v.descrizione)} onChange={(e) => su({ descrizione: e.target.value })} /></Campo><Colori nome="Colore" valore={v.colore} cambia={(colore) => su({ colore })} /></>}</div></Finestra>;
}
