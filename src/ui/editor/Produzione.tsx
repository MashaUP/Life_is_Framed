// Fare più scene in fretta: la stessa scena con altre foto, lo stesso aspetto su tutta la storia, la foto dopo con un tocco.
import { useState, type ReactElement } from 'react';
import { Images, Layers2, SkipForward } from 'lucide-react';
import { rinnova } from '../../dati/progetti.ts';
import { ovunque, stessaScena, type CheOvunque } from '../../modelli/serie.ts';
import { nuovoId } from '../../nucleo/id.ts';
import { t, tn } from '../../nucleo/lingue.ts';
import { segnalaErrore } from '../avvisi.tsx';
import { prossima, useCoda } from '../coda.ts';
import { Finestra, Foto, Scelte, ScegliFoto, type FotoLetta } from '../comuni.tsx';
import { DallaGalleria } from '../libreria/Galleria.tsx';
import { salvaNuovo } from '../nuovi.ts';
import { vai } from '../percorso.ts';
import { useTelefono, useTrattieniFoto } from '../usa.ts';
import { inserisci } from './Pagine.tsx';
import { useEditore, useStato, type Editore } from './stato.ts';

const NOMI: Record<CheOvunque, string> = { luce: 'Luce e colore', cornice: 'La cornice', effetti: 'Gli effetti' };
/** Porta luce, cornice o effetti di questa scena su tutte le altre. Un passo solo di «Annulla». */
export function Ovunque({ che }: { che: CheOvunque }): ReactElement | null {
  const ed = useEditore(), n = useStato((s) => s.progetto.pagine.length); if (n < 2) return null;
  const fai = (): void => { const p = ed.pagina, f = ed.fotoAttiva, da = ed.passoOra; ed.modificaProgetto(`${NOMI[che]} su tutte le scene`, (q) => ({ ...q, pagine: ovunque(q.pagine, p, f, che, nuovoId) })); if (ed.passoOra !== da) ed.annullabile(t('{1}: ora è uguale in tutte le {2} scene', NOMI[che], n), da); };
  return <button type="button" className="p piccolo" title={`${NOMI[che]} di questa scena su tutte le altre`} onClick={fai}><Layers2 size={15} />Su tutte le scene</button>;
}

/** «Stessa scena, altre foto»: dieci foto diventano dieci scene con la stessa impaginazione e gli stessi stili. */
export function StessaScena({ chiudi }: { chiudi: () => void }): ReactElement {
  useTrattieniFoto(); const ed = useEditore(), pr = useStato((s) => s.progetto), [l, set] = useState<readonly FotoLetta[]>([]), [dove, setDove] = useState<'qui' | 'nuovo'>('qui'), [galleria, apri] = useState(false), [lavora, setLavora] = useState(false), aggiungi = (v: readonly FotoLetta[]): void => set((x) => [...x, ...v.filter((f) => !x.some((y) => y.id === f.id))]);
  const crea = async (): Promise<void> => {
    const p = ed.pagina, da = ed.passoOra, nuove = l.map((f, i) => rinnova([stessaScena(p, f, t('Scena {1}', (dove === 'qui' ? pr.pagine.length : 0) + i + 1))])[0]!); setLavora(true);
    try {
      if (dove === 'qui') { inserisci(ed, nuove, `Aggiungi ${nuove.length} scene`); ed.annullabile(tn(nuove.length, 'Una scena in più. I soggetti si scelgono di nuovo, foto per foto.', '{1} scene in più. I soggetti si scelgono di nuovo, foto per foto.'), da); chiudi(); return; }
      const n = await salvaNuovo(nuove.length > 1 ? 'storia' : 'scena', nuove, { tema: pr.tema, lingua: pr.lingua, titolo: t('{1} (altre foto)', pr.titolo), ...(l[0]?.scatto ? { data: l[0].scatto.slice(0, 10) } : {}) }); chiudi(); vai(`/progetto/${n.id}`);
    } catch (e) { segnalaErrore(e); } finally { setLavora(false); }
  };
  return (
    <Finestra titolo="Stessa scena, altre foto" nome="stessa-scena" chiudi={chiudi} piede={<><button type="button" className="p vuoto" onClick={chiudi}>Annulla</button><button type="button" className="p primo" disabled={!l.length || lavora} aria-busy={lavora} onClick={() => void crea()}>{l.length > 1 ? `Crea ${l.length} scene` : 'Crea la scena'}</button></>}>
      <div className="colonna"><p className="tenue">Ogni foto prende il posto di quella principale, con la stessa impaginazione, la stessa luce e gli stessi testi. I soggetti sono ritagliati nella foto di prima: quelli si scelgono di nuovo.</p>
        <div className="riga capo"><ScegliFoto piu className="p primo" dopo={aggiungi}><Images size={17} />Scegli le foto</ScegliFoto><button type="button" className="p" onClick={() => apri(true)}>Prendile dalle tue</button></div>
        {l.length > 0 && <ul className="galleria piccola">{l.map((f) => <li key={f.id}><button type="button" aria-label={t('Togli «{1}»', f.nome || t('Foto'))} title="Togli" onClick={() => set(l.filter((x) => x.id !== f.id))}><Foto id={f.id} alt="" /></button></li>)}</ul>}
        <Scelte etichetta="Dove metterle" valore={dove} cambia={setDove} voci={[{ v: 'qui', nome: 'In questo progetto' }, { v: 'nuovo', nome: 'In un progetto nuovo' }]} />
      </div>
      {galleria && <DallaGalleria chiudi={() => apri(false)} dopo={aggiungi} />}
    </Finestra>
  );
}

/** Se c'è una coda di foto, «Prossima» sta accanto a «Esporta». */
export function BottoneCoda(): ReactElement | null {
  const c = useCoda(), ed = useEditore(), telefono = useTelefono(), id = useStato((s) => s.progetto.id), [va, setVa] = useState(false); if (!c || c.progettoId !== id) return null;
  const n = c.foto.length, fai = (e: Editore): void => { setVa(true); void prossima(e).catch((x: unknown) => segnalaErrore(x)).finally(() => setVa(false)); }, nome = n ? tn(n, 'Prossima foto: ne resta una', 'Prossima foto: ne restano {1}') : t('Finito: era l’ultima foto');
  return <button type="button" className={telefono ? 'pi coda' : 'p coda'} disabled={va} aria-label={nome} title={nome} onClick={() => fai(ed)}><SkipForward size={18} />{!telefono && (n ? 'Prossima' : 'Finito')}{n > 0 && <b className="conta">{n}</b>}</button>;
}
