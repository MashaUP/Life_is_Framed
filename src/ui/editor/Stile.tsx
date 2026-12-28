// Copia e incolla lo stile, scegliendo quali parti: il resto dell'elemento non viene toccato.
import { useState, type ReactElement } from 'react';
import { BookmarkPlus, ClipboardPaste, PackagePlus, Paintbrush } from 'lucide-react';
import { metti } from '../../dati/db.ts';
import type { StileCopiato } from '../../dati/tipi-dati.ts';
import { incollaSu } from '../../modelli/cornici.ts';
import { copiaStile, incollaStile, NOMI_PARTI, partiPer, type ParteStile } from '../../modelli/operazioni.ts';
import { nuovoId } from '../../nucleo/id.ts';
import { avvisa, chiediTesto, segnalaErrore } from '../avvisi.tsx';
import { Finestra, Levetta } from '../comuni.tsx';
import { useLibreria } from '../usa.ts';
import { Anteprima, paginaPer } from './anteprime.tsx';
import { conservabili, salvaPezzo } from './Componenti.tsx';
import { Editore, useEditore, useScelti } from './stato.ts';

export function copia(ed: Editore): void { const e = ed.scelto; if (!e) return; Editore.stile = { nome: e.nome, stile: copiaStile(e) }; avvisa(`Stile di «${e.nome}» copiato`); ed.imposta({}); }

export function AzioniStile(): ReactElement {
  const ed = useEditore(), scelti = useScelti(), [apre, set] = useState(false), salvati = useLibreria('stile'), uno = scelti.length === 1 ? scelti[0]! : null, pezzi = conservabili(ed.pagina, scelti.map((e) => e.id)).some((e) => e.tipo !== 'overlay' && !(e.tipo === 'foto' && e.principale));
  const salva = async (): Promise<void> => { if (!uno) return; const nome = await chiediTesto('Salva lo stile', uno.nome); if (!nome) return; const ora = Date.now(); try { await metti('libreria', { id: nuovoId(), tipo: 'stile', nome, creato: ora, modificato: ora, dati: copiaStile(uno) }); avvisa('Stile salvato nella Libreria'); } catch (e) { segnalaErrore(e); } };
  return (
    <div className="attrezzini">
      <button type="button" className="p piccolo" disabled={!uno} onClick={() => copia(ed)}><Paintbrush size={15} />Copia stile</button>
      <button type="button" className="p piccolo" disabled={!Editore.stile && !salvati.length} onClick={() => set(true)}><ClipboardPaste size={15} />Incolla stile…</button>
      <button type="button" className="pi mini" disabled={!uno} aria-label="Salva lo stile nella Libreria" title="Salva lo stile nella Libreria" onClick={() => void salva()}><BookmarkPlus size={17} /></button>
      {pezzi && <button type="button" className="p piccolo" onClick={() => void salvaPezzo(ed)}><PackagePlus size={15} />Salva tra i tuoi pezzi</button>}
      {apre && <IncollaStile chiudi={() => set(false)} />}
    </div>
  );
}

export function IncollaStile({ chiudi }: { chiudi: () => void }): ReactElement {
  const ed = useEditore(), scelti = useScelti(), salvati = useLibreria('stile'), [quale, setQuale] = useState<{ nome: string; stile: StileCopiato } | null>(() => Editore.stile ?? null), [no, setNo] = useState<ReadonlySet<ParteStile>>(new Set(['trasforma']));
  const st = quale ?? (salvati[0] ? { nome: salvati[0].nome, stile: salvati[0].dati } : null), parti = st ? [...new Set(scelti.flatMap((e) => partiPer(e, st.stile)))] : [], si = parti.filter((p) => !no.has(p)), primo = scelti.find((e) => e.tipo !== 'foto' && e.tipo !== 'overlay' && e.tipo !== 'soggetto');
  return (
    <Finestra titolo="Incolla lo stile" chiudi={chiudi} piede={<><button type="button" className="p vuoto" onClick={chiudi}>Annulla</button><button type="button" className="p primo" disabled={!si.length} onClick={() => { ed.modifica('Incolla lo stile', (p) => ed.risistema(incollaSu(p, scelti.map((e) => e.id), st!.stile, si))); chiudi(); }}>Applica{scelti.length > 1 ? ` a ${scelti.length} elementi` : ''}</button></>}>
      <div className="colonna">
        {(salvati.length > 0 || Editore.stile) && <div className="gettoni">{Editore.stile && <button type="button" className="gettone" aria-pressed={st === Editore.stile || st?.stile === Editore.stile.stile} onClick={() => setQuale(Editore.stile)}>Copiato da «{Editore.stile.nome}»</button>}{salvati.map((v) => <button key={v.id} type="button" className="gettone" aria-pressed={st?.stile === v.dati} onClick={() => setQuale({ nome: v.nome, stile: v.dati })}>{v.nome}</button>)}</div>}
        {!parti.length && <p className="tenue">Questo stile non ha niente in comune con ciò che hai scelto. Per esempio, il contorno si incolla solo su un soggetto.</p>}
        {parti.map((p) => <Levetta key={p} nome={NOMI_PARTI[p]} attiva={!no.has(p)} cambia={(v) => { const n = new Set(no); if (v) n.delete(p); else n.add(p); setNo(n); }} />)}
        {primo && st && si.length > 0 && <div className="campo"><span className="nome">Anteprima</span><Anteprima className="grande" chiave={`incolla|${primo.id}|${si.join()}|${JSON.stringify(st.stile).length}|${JSON.stringify(primo).length}`} pagina={() => paginaPer([incollaStile(primo, st.stile, si)], '#2c3860')} lato={420} alt="Come diventa l’elemento" /></div>}
      </div>
    </Finestra>
  );
}
