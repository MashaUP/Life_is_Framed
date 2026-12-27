// Completare la scheda di un gioco con i dati di Wikidata: si cerca premendo un pulsante, si guarda, e si sceglie campo per campo. Ciò che è già scritto non si tocca da solo.
import { useState, type ReactElement } from 'react';
import { ArrowLeft, ExternalLink, Globe } from 'lucide-react';
import { dataLunga } from '../../dati/ricordi.ts';
import type { Gioco } from '../../dati/tipi-dati.ts';
import { linguaApp, t } from '../../nucleo/lingue.ts';
import { cercaVoci, leggiScheda, paginaDi, type Scheda, type VoceTrovata } from '../../servizi/enciclopedia.ts';
import { apriLink } from '../../servizi/piattaforma.ts';
import { avvisa } from '../avvisi.tsx';
import { Finestra, Levetta, Testo } from '../comuni.tsx';

interface Campo { chiave: string; nome: string; ora: string; suo: string; /** Era vuoto: si propone già scelto. */ vuoto: boolean; x: Partial<Gioco> }
const quando = (d: string): string => (/^\d{4}$/.test(d) || !d ? d : dataLunga(d));
/** Che cosa cambierebbe, campo per campo. Ciò che è uguale non si mostra. */
export function differenze(g: Gioco, s: Scheda): Campo[] {
  const l: Campo[] = [], testo = (chiave: 'sviluppatore' | 'editore' | 'descrizione', nome: string): void => { if (s[chiave] && s[chiave] !== g[chiave]) l.push({ chiave, nome, ora: t(g[chiave]), suo: s[chiave], vuoto: !g[chiave].trim(), x: { [chiave]: s[chiave] } }); };
  if (s.uscita && s.uscita !== g.uscita) l.push({ chiave: 'uscita', nome: t('Data di uscita'), ora: quando(g.uscita), suo: quando(s.uscita), vuoto: !g.uscita || (s.uscita.length > g.uscita.length && s.uscita.startsWith(g.uscita)), x: { uscita: s.uscita } });
  testo('sviluppatore', t('Sviluppatore')); testo('editore', t('Editore')); testo('descrizione', t('Descrizione'));
  const nuove = s.piattaforme.filter((p) => !g.piattaforme.includes(p)), generi = s.generi.filter((c) => !g.categorie.some((y) => y.toLocaleLowerCase() === c.toLocaleLowerCase()));
  if (nuove.length) l.push({ chiave: 'piattaforme', nome: t('Piattaforme in più'), ora: g.piattaforme.join(', '), suo: nuove.join(', '), vuoto: !g.piattaforme.length, x: { piattaforme: [...g.piattaforme, ...nuove] } });
  if (generi.length) l.push({ chiave: 'categorie', nome: t('Generi, tra le categorie'), ora: g.categorie.join(', '), suo: generi.join(', '), vuoto: !g.categorie.length, x: { categorie: [...g.categorie, ...generi] } }); return l;
}

export function Online({ g, applica, chiudi }: { g: Gioco; applica: (x: Partial<Gioco>) => void; chiudi: () => void }): ReactElement {
  const [cerco, setCerco] = useState(g.titolo), [voci, setVoci] = useState<VoceTrovata[] | null>(null), [scheda, setScheda] = useState<Scheda | null>(null), [scelti, setScelti] = useState<readonly string[]>([]), [attende, setAttende] = useState(false), [errore, setErrore] = useState(''), l = scheda ? differenze(g, scheda) : [];
  const fai = async (f: () => Promise<void>): Promise<void> => { setAttende(true); setErrore(''); try { await f(); } catch (e) { setErrore((e as Error).message); } finally { setAttende(false); } };
  const cerca = (): void => void fai(async () => { setScheda(null); setVoci(await cercaVoci(cerco, linguaApp())); }), apri = (v: VoceTrovata): void => void fai(async () => { const s = await leggiScheda(v.id, linguaApp()); setScheda(s); setScelti(differenze(g, s).filter((c) => c.vuoto).map((c) => c.chiave)); });
  return (
    <Finestra titolo="Cerca online" nome="online" chiudi={chiudi} piede={scheda ? <><button type="button" className="p vuoto" onClick={() => setScheda(null)}><ArrowLeft size={16} />Altri risultati</button><button type="button" className="p primo spinge" disabled={!scelti.length} onClick={() => { applica(Object.assign({}, ...l.filter((c) => scelti.includes(c.chiave)).map((c) => c.x)) as Partial<Gioco>); avvisa('Scheda completata con i dati di Wikidata'); chiudi(); }}>Aggiungi alla scheda</button></> : undefined}>
      <div className="colonna">
        {!scheda && <><form className="riga" onSubmit={(e) => { e.preventDefault(); if (cerco.trim()) cerca(); }}><Testo value={cerco} autoFocus aria-label="Titolo da cercare" maxLength={120} style={{ flex: 1 }} onChange={(e) => setCerco(e.target.value)} /><button type="submit" className="p primo" disabled={attende || !cerco.trim()} aria-busy={attende}><Globe size={17} />{attende ? 'Cerco…' : 'Cerca'}</button></form>
          <p className="tenue">Chiedo a Wikidata, un archivio libero scritto da volontari. Parte solo questo titolo, e solo quando premi «Cerca»: come ogni sito, Wikidata vede da che rete arriva la richiesta. Niente copertine: hanno i loro diritti.</p></>}
        {errore && <p className="errore-campo" role="alert">{errore}</p>}
        {!scheda && voci && (voci.length ? <ul className="lista-semplice trovate">{voci.map((v) => <li key={v.id}><button type="button" className="chi" disabled={attende} onClick={() => apri(v)}><strong>{v.nome}</strong><span className="minuto">{v.spiega || v.id}</span></button></li>)}</ul> : <p>Nessuna voce con questo nome. Prova con il titolo originale, o solo con l’inizio.</p>)}
        {scheda && <><div className="riga"><h3 style={{ margin: 0 }}>{scheda.titolo}</h3><button type="button" className="p piccolo vuoto spinge" onClick={() => apriLink(paginaDi(scheda.id))}><ExternalLink size={15} />La voce su Wikidata</button></div>
          {l.length ? <><p className="tenue">Sono già scelti solo i campi che da te erano vuoti. Controlla: può esserci qualche errore.</p>{l.map((c) => <Levetta key={c.chiave} nome={`${c.nome}: ${c.suo}`} spiega={c.ora ? `Adesso: ${c.ora}` : 'Adesso è vuoto'} attiva={scelti.includes(c.chiave)} cambia={(si) => setScelti(si ? [...scelti, c.chiave] : scelti.filter((x) => x !== c.chiave))} />)}</> : <p>La tua scheda ha già tutto quello che sa Wikidata.</p>}</>}
      </div>
    </Finestra>
  );
}
