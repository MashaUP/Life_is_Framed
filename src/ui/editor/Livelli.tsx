// Livelli: ordine, visibilità, blocco, nomi. In cima, i gruppi da accendere e spegnere tutti insieme.
import { useRef, useState, type ReactElement } from 'react';
import { ChevronDown, ChevronRight, Eye, EyeOff, GripVertical, Lock, LockOpen, Trash2 } from 'lucide-react';
import { spostaLivello } from '../../modelli/operazioni.ts';
import type { ElSoggetto, Elemento, Id, TipoElemento } from '../../nucleo/tipi.ts';
import { useEditore, usePagina, useStato } from './stato.ts';
import { AnteprimaPagina } from './anteprime.tsx';
import { linguaApp, t as tt } from '../../nucleo/lingue.ts';

type Categoria = 'foto' | 'maschere' | 'contorni' | 'azioni' | 'nomi' | 'testi' | 'adesivi' | 'disegni' | 'cornici' | 'interfaccia' | 'effetti';
const NOMI: Record<Categoria, string> = { foto: 'Foto', maschere: 'Selezioni', contorni: 'Contorni', azioni: 'Azioni', nomi: 'Nomi', testi: 'Testi', adesivi: 'Adesivi', disegni: 'Disegni', cornici: 'Cornici', interfaccia: 'Interfaccia', effetti: 'Effetti' };
export const NOMI_TIPI: Record<TipoElemento, string> = { foto: 'Foto', soggetto: 'Soggetto', prompt: 'Azioni', etichetta: 'Nome', testo: 'Testo', dialogo: 'Dialogo', scelta: 'Scelta', glifo: 'Tasto', adesivo: 'Adesivo', disegno: 'Disegno', freccia: 'Freccia', nota: 'Carta', fumetto: 'Fumetto', overlay: 'Effetto', hud: 'Interfaccia', capitolo: 'Titolo', mirino: 'Mirino', confronto: 'Confronto' };
const DI: Record<TipoElemento, Categoria> = { foto: 'foto', soggetto: 'contorni', prompt: 'azioni', glifo: 'azioni', scelta: 'azioni', etichetta: 'nomi', testo: 'testi', dialogo: 'testi', capitolo: 'testi', fumetto: 'testi', adesivo: 'adesivi', nota: 'adesivi', freccia: 'disegni', disegno: 'disegni', overlay: 'effetti', hud: 'interfaccia', mirino: 'interfaccia', confronto: 'foto' };

function acceso(e: Elemento, c: Categoria): boolean | null {
  if (c === 'maschere') return e.tipo === 'soggetto' ? e.mascheraVisibile : null;
  if (c === 'contorni') return e.tipo === 'soggetto' ? e.contorno.visibile : null;
  if (c === 'cornici') return e.tipo === 'foto' && e.cornice.tipo !== 'nessuna' ? e.cornice.spessore > 0 : null;
  return DI[e.tipo] === c ? e.visibile : null;
}
function accendi(e: Elemento, c: Categoria, v: boolean): Elemento {
  if (acceso(e, c) === null) return e;
  if (e.tipo === 'soggetto') return c === 'maschere' ? { ...e, mascheraVisibile: v } : { ...e, contorno: { ...e.contorno, visibile: v } };
  return { ...e, visibile: v };
}

export function Livelli(): ReactElement {
  const ed = useEditore(), p = usePagina(), scelti = useStato((s) => s.scelti), [aperti, setAperti] = useState<ReadonlySet<Id>>(new Set()), [rinomina, setRinomina] = useState<Id | null>(null), [porta, setPorta] = useState<{ id: Id; sopra: Id | null } | null>(null), ul = useRef<HTMLUListElement>(null), l = [...p.elementi].reverse();
  const presenti = (Object.keys(NOMI) as Categoria[]).filter((c) => c !== 'cornici').map((c) => ({ c, stati: p.elementi.map((e) => acceso(e, c)).filter((x): x is boolean => x !== null) })).filter((x) => x.stati.length);
  const trascina = (id: Id) => (ev: React.PointerEvent<HTMLElement>): void => {
    ev.preventDefault(); const b = ev.currentTarget; b.setPointerCapture(ev.pointerId); let sopra: Id | null = null, mosso = false;
    const muovi = (e: PointerEvent): void => { mosso = true; const righe = [...(ul.current?.querySelectorAll<HTMLElement>(':scope > li') ?? [])]; const r = righe.find((x) => { const q = x.getBoundingClientRect(); return e.clientY < q.top + q.height / 2; }); sopra = r?.dataset.id ?? null; setPorta({ id, sopra: r ? r.dataset.id! : 'fondo' }); };
    const fine = (e: PointerEvent): void => { b.removeEventListener('pointermove', muovi); b.removeEventListener('pointerup', fine); b.removeEventListener('pointercancel', fine); setPorta(null); if (mosso && sopra !== id && e.type !== 'pointercancel') ed.modifica('Riordina i livelli', (q) => spostaLivello(q, id, sopra ? sopra : null)); };
    b.addEventListener('pointermove', muovi); b.addEventListener('pointerup', fine); b.addEventListener('pointercancel', fine);
  };
  const occhio = (e: Elemento): ReactElement => <button type="button" className="pi mini" aria-label={e.visibile ? `Nascondi «${e.nome}»` : `Mostra «${e.nome}»`} aria-pressed={!e.visibile} onClick={() => ed.cambia(e.visibile ? `Nascondi «${e.nome}»` : `Mostra «${e.nome}»`, (q) => ({ ...q, visibile: !e.visibile }), null, [e.id])}>{e.visibile ? <Eye size={16} /> : <EyeOff size={16} />}</button>;
  return (
    <div className="livelli">
      <div className="gettoni" role="group" aria-label="Mostra o nascondi per tipo">{presenti.map(({ c, stati }) => { const on = stati.some(Boolean); return <button key={c} type="button" className="gettone" aria-pressed={on} title={on ? `Nascondi: ${NOMI[c].toLowerCase()}` : `Mostra: ${NOMI[c].toLowerCase()}`} onClick={() => ed.modifica(on ? `Nascondi ${NOMI[c].toLowerCase()}` : `Mostra ${NOMI[c].toLowerCase()}`, (q) => ({ ...q, elementi: q.elementi.map((e) => accendi(e, c, !on)) }))}>{on ? <Eye size={13} /> : <EyeOff size={13} />}{NOMI[c]}</button>; })}</div>
      <ul ref={ul} aria-label="Livelli, dal più alto al più basso">{l.map((e) => (
        <li key={e.id} data-id={e.id} className={`${scelti.includes(e.id) ? 'scelto' : ''}${porta?.sopra === e.id && porta.id !== e.id ? ' sotto-qui' : ''}${porta?.id === e.id ? ' in-mano' : ''}${e.visibile ? '' : ' spento'}`}>
          <div className="riga-livello">
            <button type="button" className="presa" aria-label={`Sposta «${e.nome}»`} onPointerDown={trascina(e.id)} onKeyDown={(k) => { const i = l.indexOf(e); if (k.key === 'ArrowUp' && i > 0) { k.preventDefault(); ed.modifica('Porta avanti', (q) => spostaLivello(q, e.id, l[i - 1]!.id)); } else if (k.key === 'ArrowDown' && i < l.length - 1) { k.preventDefault(); ed.modifica('Porta indietro', (q) => spostaLivello(q, l[i + 1]!.id, e.id)); } }}><GripVertical size={15} /></button>
            {occhio(e)}
            {rinomina === e.id ? <input className="testo" autoFocus defaultValue={e.nome} aria-label="Nome del livello" onFocus={(x) => x.target.select()} onBlur={(x) => { setRinomina(null); const v = x.target.value.trim(); if (v && v !== e.nome) ed.cambia('Rinomina', (q) => ({ ...q, nome: v }), null, [e.id]); }} onKeyDown={(k) => { if (k.key === 'Enter') (k.target as HTMLElement).blur(); if (k.key === 'Escape') { setRinomina(null); } k.stopPropagation(); }} />
              : <button type="button" className="nome-livello" onClick={(x) => ed.tocca(e.id, x.shiftKey || x.ctrlKey || x.metaKey)} onDoubleClick={() => setRinomina(e.id)} title="Doppio clic per rinominare"><span className="taglia">{e.nome || NOMI_TIPI[e.tipo]}</span><span className="minuto">{NOMI_TIPI[e.tipo]}{e.gruppo ? ', in gruppo' : ''}{e.dietro ? `, ${tt('dietro')}` : ''}</span></button>}
            {(e.tipo === 'soggetto') && <button type="button" className="pi mini" aria-label={aperti.has(e.id) ? 'Chiudi' : 'Selezione e contorno'} aria-expanded={aperti.has(e.id)} onClick={() => { const n = new Set(aperti); if (n.has(e.id)) n.delete(e.id); else n.add(e.id); setAperti(n); }}>{aperti.has(e.id) ? <ChevronDown size={16} /> : <ChevronRight size={16} />}</button>}
            <button type="button" className="pi mini" aria-label={e.bloccato ? `Sblocca «${e.nome}»` : `Blocca «${e.nome}»`} aria-pressed={e.bloccato} onClick={() => ed.cambia(e.bloccato ? 'Sblocca' : 'Blocca', (q) => ({ ...q, bloccato: !e.bloccato }), null, [e.id])}>{e.bloccato ? <Lock size={15} /> : <LockOpen size={15} />}</button>
            <button type="button" className="pi mini via" aria-label={`Elimina «${e.nome}»`} title="Elimina" onClick={() => ed.elimina([e.id])}><Trash2 size={15} /></button>
          </div>
          {e.tipo === 'soggetto' && aperti.has(e.id) && <SottoSoggetto s={e} />}
        </li>
      ))}{porta && <li className={`fine${porta.sopra === 'fondo' ? ' sotto-qui' : ''}`} />}</ul>
    </div>
  );
}

function SottoSoggetto({ s }: { s: ElSoggetto }): ReactElement {
  const ed = useEditore();
  return <ul className="sotto-livelli">
    <li><button type="button" className="pi mini" aria-label={s.contorno.visibile ? 'Nascondi il contorno' : 'Mostra il contorno'} onClick={() => ed.cambia<ElSoggetto>('Contorno', (q) => ({ ...q, contorno: { ...q.contorno, visibile: !q.contorno.visibile } }), null, [s.id])}>{s.contorno.visibile ? <Eye size={15} /> : <EyeOff size={15} />}</button><button type="button" className="nome-livello" onClick={() => { ed.scegli([s.id]); ed.imposta({ scheda: 'proprieta' }); }}>Contorno</button></li>
    <li><button type="button" className="pi mini" aria-label={s.mascheraVisibile ? 'Nascondi la selezione' : 'Mostra la selezione'} onClick={() => ed.cambia<ElSoggetto>('Selezione visibile', (q) => ({ ...q, mascheraVisibile: !q.mascheraVisibile }), null, [s.id])}>{s.mascheraVisibile ? <Eye size={15} /> : <EyeOff size={15} />}</button><button type="button" className="nome-livello" onClick={() => { ed.scegli([s.id]); ed.apri('soggetti', true); ed.usa('pennello'); }}>Selezione</button></li>
  </ul>;
}

/** Cronologia: ogni passo con il suo nome; passandoci sopra si vede com'era la pagina. */
export function Cronologia(): ReactElement {
  const ed = useEditore(), passo = useStato((s) => s.passo), n = useStato((s) => s.passi), [mira, set] = useState<number | null>(null), l = ed.storia.elenco, vede = l[mira ?? passo]?.stato, pagina = vede?.progetto.pagine[vede.indice];
  return (
    <div className="cronologia" data-passi={n}>
      {pagina && <AnteprimaPagina p={pagina} lato={260} alt="Com’era la pagina" />}
      <ol reversed>{l.map((x, i) => ({ x, i })).reverse().map(({ x, i }) => <li key={`${i}-${x.quando}`}><button type="button" aria-current={i === passo ? 'step' : undefined} className={i > passo ? 'futuro' : undefined} onMouseEnter={() => set(i)} onMouseLeave={() => set(null)} onFocus={() => set(i)} onBlur={() => set(null)} onClick={() => ed.vaiA(i)}><span className="taglia">{x.nome}</span><time className="minuto">{new Date(x.quando).toLocaleTimeString(linguaApp(), { hour: '2-digit', minute: '2-digit' })}</time></button></li>)}</ol>
    </div>
  );
}
