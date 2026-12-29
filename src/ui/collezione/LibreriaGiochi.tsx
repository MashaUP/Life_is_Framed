// La vista «Libreria»: l'elenco a sinistra, il gioco scelto a destra, con la partita, le copie e i ricordi a portata di mano. Sul telefono resta l'elenco, e un tocco apre la scheda.
import { useRef, useState, type KeyboardEvent as TastoDi, type ReactElement } from 'react';
import { ArrowRight, Heart, ImagePlus, Plus } from 'lucide-react';
import { NOMI_POSSESSO, NOMI_VOCE, possesso, type GruppoGiochi } from '../../dati/collezione.ts';
import { metti } from '../../dati/db.ts';
import { dataLunga } from '../../dati/ricordi.ts';
import type { Gioco } from '../../dati/tipi-dati.ts';
import { t, tn } from '../../nucleo/lingue.ts';
import { segnalaErrore } from '../avvisi.tsx';
import { Foto, Stelle } from '../comuni.tsx';
import { frontespizio } from '../frontespizio.ts';
import { useApre } from '../scelta.tsx';
import { useDelDiario, useTelefono } from '../usa.ts';
import { AzioniGioco } from './azioni.tsx';
import { anno, CambiaStato, copiaPer, Copertina, descriviCopia, dettagliCopia, ModuloCopia, Sigle, Stato, type Dati } from './comuni.tsx';
import { scegliCopertina } from './copertine.ts';

/** Il gioco scelto resta quello anche aprendo la scheda e tornando indietro. */
let ultimo: string | null = null;

export function LibreriaGiochi({ gruppi, d }: { gruppi: readonly GruppoGiochi[]; d: Dati }): ReactElement {
  const telefono = useTelefono(), tutti = gruppi.flatMap((g) => g.l), [scelto, setScelto] = useState<string | null>(ultimo), g = tutti.find((x) => x.id === scelto) ?? tutti.find((x) => x.progresso.stato === 'in-corso') ?? tutti[0], r = useRef<HTMLDivElement>(null);
  const scegli = (id: string): void => { ultimo = id; setScelto(id); };
  /** Le frecce passano da un gioco all'altro, come in un elenco. */
  const tasto = (e: TastoDi<HTMLDivElement>): void => { if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; const l = [...(r.current?.querySelectorAll<HTMLElement>('.voce-gioco') ?? [])], i = l.indexOf(document.activeElement as HTMLElement); if (i < 0) return; e.preventDefault(); const q = l[Math.max(0, Math.min(l.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))]!; q.focus(); if (!telefono) q.click(); };
  return (
    <div className="libreria-giochi">
      <div ref={r} className="elenco-giochi" onKeyDown={tasto}>{gruppi.map((q) => <section key={q.chiave} aria-label={q.nome || undefined}>{q.nome && <h2>{q.colore && <i style={{ background: q.colore }} />}{q.nome}<span className="minuto">{q.l.length}</span></h2>}
        <ul>{q.l.map((x) => <VoceGioco key={x.id} x={x} mio={!d.copie.length || d.per.has(x.id)} telefono={telefono} qui={g?.id === x.id} scegli={scegli} />)}</ul></section>)}</div>
      {!telefono && g && <Vetrina key={g.id} g={g} d={d} />}
    </div>
  );
}

function VoceGioco({ x, mio, telefono, qui, scegli }: { x: Gioco; mio: boolean; telefono: boolean; qui: boolean; scegli: (id: string) => void }): ReactElement {
  const apre = useApre(x.id), classe = `voce-gioco${mio ? '' : ' non-mio'}${apre.preso ? ' presa' : ''}`, dentro = <>{apre.segno}<Copertina g={x} className="mini" /><span><strong>{x.titolo}</strong><span className="minuto">{anno(x)}</span></span><Stato s={x.progresso.stato} /></>;
  return <li data-scelta={x.id}>{telefono || apre.attiva ? <a className={classe} href={`#/collezione/gioco/${x.id}`} {...apre.props}>{dentro}</a> : <button type="button" className={classe} aria-current={qui ? 'true' : undefined} onClick={() => scegli(x.id)}>{dentro}</button>}</li>;
}

function Vetrina({ g, d }: { g: Gioco; d: Dati }): ReactElement {
  const copie = d.per.get(g.id) ?? [], ricordi = (useDelDiario('ricordiGioco') ?? []).filter((r) => r.giocoId === g.id).sort((a, b) => (b.data || '').localeCompare(a.data || '')), serie = d.franchise.find((f) => f.id === g.franchiseId), foto = [...g.schermate, ...g.foto].slice(0, 6), p = g.progresso, [copia, setCopia] = useState(false);
  const salva = (x: Partial<Gioco>): void => void metti('giochi', { ...g, ...x, modificato: Date.now() }).catch((e: unknown) => segnalaErrore(e));
  const quando = [p.inizio ? t('Iniziato il {1}', dataLunga(p.inizio)) : '', p.fine ? t('Finito il {1}', dataLunga(p.fine)) : '', p.ultima ? t('Ultima volta il {1}', dataLunga(p.ultima)) : ''].filter(Boolean);
  return (
    <article className="vetrina" aria-label={g.titolo}>
      <div className="fondale" aria-hidden="true">{g.copertina ? <Foto id={g.copertina} alt="" /> : <span style={{ background: frontespizio(g).sfondo }} />}</div>
      <header><div className="quadro-gioco"><a href={`#/collezione/gioco/${g.id}`} aria-label={`Apri la scheda di «${g.titolo}»`}><Copertina g={g} grande /></a>{!g.copertina && <button type="button" className="metti-copertina" aria-label={`Metti la tua copertina su «${g.titolo}»`} title="Metti la tua copertina" onClick={() => scegliCopertina(g)}><ImagePlus size={17} /></button>}</div>
        <div className="colonna"><h2>{g.titolo}</h2><p>{[anno(g), g.sviluppatore].filter(Boolean).join(', ')}</p><p className="minuto">{NOMI_VOCE[g.tipo]}{serie ? `, serie ${serie.nome}` : ''}</p><Sigle g={g} copie={copie} quante={6} />
          <div className="riga capo"><CambiaStato g={g} /><button type="button" className="p" aria-pressed={g.desiderato} onClick={() => salva({ desiderato: !g.desiderato })}><Heart size={16} fill={g.desiderato ? 'currentColor' : 'none'} />Nei desideri</button><AzioniGioco g={g} d={d} /></div>
          <Stelle valore={g.voto} cambia={(voto) => salva({ voto })} lato={24} /></div></header>
      {g.descrizione && <p className="descrizione">{t(g.descrizione)}</p>}
      <div className="fatti">
        <section><h3>La tua partita</h3>{quando.length ? <ul>{quando.map((x) => <li key={x}>{x}</li>)}</ul> : <p className="tenue">{p.stato === 'non-iniziato' ? 'Non l’hai ancora cominciato.' : 'Non hai segnato le date.'}</p>}{p.note && <p className="note">{p.note}</p>}</section>
        <section><h3>Le tue copie</h3>{copie.length ? <ul>{copie.map((c) => <li key={c.id}><strong>{descriviCopia(c)}</strong>{dettagliCopia(c) && <span className="minuto">{dettagliCopia(c)}</span>}</li>)}</ul> : <p className="tenue">{NOMI_POSSESSO[possesso(g, copie)]}</p>}<button type="button" className="p piccolo" onClick={() => setCopia(true)}><Plus size={15} />Aggiungi una copia</button></section>
        <section><h3>{ricordi.length ? tn(ricordi.length, '{1} ricordo', '{1} ricordi') : 'Ricordi'}</h3>{ricordi.length ? <ul>{ricordi.slice(0, 3).map((x) => <li key={x.id}><strong>{x.titolo || t('Senza titolo')}</strong>{x.testo && <span className="minuto due-righe">{x.testo}</span>}</li>)}</ul> : <p className="tenue">La prima volta, con chi eri, la scena che ti è rimasta.</p>}</section>
      </div>
      {g.recensione && <blockquote>{g.recensione}</blockquote>}
      {foto.length > 0 && <div className="strisce-foto">{foto.map((id) => <Foto key={id} id={id} alt="" />)}</div>}
      <a className="p primo" href={`#/collezione/gioco/${g.id}`}>Apri la scheda<ArrowRight size={17} /></a>
      {copia && <ModuloCopia iniziale={copiaPer(g)} nuovo titolo={g.titolo} piattaforme={g.piattaforme} chiudi={() => setCopia(false)} />}
    </article>
  );
}
