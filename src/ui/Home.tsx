// Home: la scrivania da esplorare, e sotto i riquadri che ognuno sceglie e mette in ordine.
import { useMemo, useRef, useState, type ReactElement } from 'react';
import { ArrowDown, ArrowUp, ImagePlus, LayoutDashboard, RotateCcw } from 'lucide-react';
import { t, tn } from '../nucleo/lingue.ts';
import type { TipoProgetto } from '../nucleo/tipi.ts';
import { segnalaErrore } from './avvisi.tsx';
import { prossima, useCoda } from './coda.ts';
import { Finestra, Foto, Levetta, ScegliFoto } from './comuni.tsx';
import { attivi } from '../dati/progetti.ts';
import { daFoto } from './nuovi.ts';
import { vai } from './percorso.ts';
import { inOrdineDi } from './home/Riquadri.tsx';
import { Miniatura, Piede, Sostegno } from './pezzi.tsx';
import { Stanza, type Oggetto } from './Stanza.tsx';
import { cambiaPreferenze, PREFERENZE, usePreferenze, useTabella } from './usa.ts';

/** I progetti che stanno nel Diario: sono cose personali, e la Home la può vedere chiunque passi. */
const DEL_DIARIO: ReadonlySet<TipoProgetto> = new Set<TipoProgetto>(['cartolina', 'album', 'collage', 'muro']);
export function Home(): ReactElement {
  const progetti = useTabella('progetti'), pref = usePreferenze(), scegli = useRef<HTMLSpanElement>(null), recenti = useMemo(() => attivi(progetti).sort((a, b) => b.modificato - a.modificato), [progetti]), ultimo = pref.ultimoProgetto, riprende = ultimo ? recenti.find((p) => p.id === ultimo.id) : undefined, sospeso = !!ultimo && !ultimo.chiuso, scena = riprende && ultimo ? Math.min(ultimo.pagina, riprende.pagine.length - 1) : 0, coda = useCoda();
  // Sulla scrivania ci sono le ultime scene. Ciò che sta nel Diario non ci finisce mai da solo
  const mie = useMemo(() => (pref.stanzaMia ? recenti.filter((p) => p.miniatura && !DEL_DIARIO.has(p.tipo)).slice(0, 4).map((p) => p.miniatura!) : []), [recenti, pref.stanzaMia]);
  const oggetti = useMemo((): Oggetto[] => [
    { chiave: 'camera', nome: 'Fotocamera', azioni: [{ testo: 'Importa una foto', fai: () => scegli.current?.querySelector('button')?.click() }] },
    { chiave: 'foto', nome: 'Editor', azioni: [{ testo: 'Guarda i progetti', fai: () => vai('/editor') }], posto: { v: [0.55, 0.955] } },
    { chiave: 'studio', nome: 'Studio', azioni: [{ testo: 'Monta una scena', fai: () => vai('/studio') }, { testo: 'Racconta', fai: () => vai('/studio/storie') }], posto: { o: [0.545, 0.44] } },
    { chiave: 'diario', nome: 'Diario', azioni: [{ testo: 'Sfoglia', fai: () => vai('/diario') }, { testo: 'Scrivi oggi', fai: () => vai('/diario/pagine/nuova') }], posto: { v: [0.55, 0.96] } },
    { chiave: 'libreria', nome: 'Libreria', azioni: [{ testo: 'Adesivi', fai: () => vai('/libreria') }, { testo: 'Atmosfere', fai: () => vai('/libreria/atmosfere') }], posto: { o: [0.75, 0.955], v: [0.66, 0.965] } },
    { chiave: 'collezione', nome: 'Collezione', azioni: [{ testo: 'Guarda i giochi', fai: () => vai('/collezione') }], posto: { o: [0.875, 0.955], v: [0.75, 0.965] } },
  ], []);
  const importa = (className: string): ReactElement => <ScegliFoto piu scatta className={className} dopo={(v) => daFoto(v).then(() => {})}><ImagePlus size={19} />Importa una foto</ScegliFoto>, [personalizza, setPersonalizza] = useState(false), mostrati = inOrdineDi(pref.home.ordine).filter((r) => !pref.home.spenti.includes(r.id));
  return (
    <div className="home">
      <Stanza oggetti={oggetti} mie={mie}><div className={`benvenuto${riprende ? ' riprende' : ''}`}><h1>Life is Framed</h1><p>Le tue foto, come scene di un’avventura.</p>
        {riprende && <a className="p primo riprendi-ora" href={`#/progetto/${riprende.id}/${scena}`} aria-label={riprende.pagine.length > 1 ? t('Riprendi «{1}», scena {2}', riprende.titolo, scena + 1) : t('Riprendi «{1}»', riprende.titolo)}><span className="mini-riga"><Miniatura p={riprende} /></span><span className="testi"><strong>{sospeso ? 'Riprendi da dove eri' : 'Riprendi'}</strong><span className="taglia">{riprende.titolo}{riprende.pagine.length > 1 && t(', scena {1}', scena + 1)}</span></span></a>}
        <div className="riga capo inizio"><span ref={scegli} style={{ display: 'contents' }}>{importa(riprende ? 'p' : 'p primo')}</span><a className="p" href="#/studio">Parti da un modello</a></div></div></Stanza>
      <div className="pagina-area">
        {coda && coda.foto.length > 0 && <div className="riprendi"><Foto id={coda.foto[0]!.id} alt="" /><div><strong>{tn(coda.foto.length, 'Resta una foto da lavorare', 'Restano {1} foto da lavorare')}</strong><span className="tenue">Una dopo l’altra, con lo stesso aspetto.</span></div><button type="button" className="p primo spinge" onClick={() => void prossima(null).catch((e: unknown) => segnalaErrore(e))}>Continua</button></div>}
        <div className="riquadri">{mostrati.map((r) => <div key={r.id} className={r.largo ? 'largo' : ''}><r.Vista /></div>)}</div>
        <p className="personalizza"><button type="button" className="p vuoto" onClick={() => setPersonalizza(true)}><LayoutDashboard size={17} />Personalizza la Home</button></p>
        {personalizza && <Personalizza chiudi={() => setPersonalizza(false)} />}
        <Sostegno nascondibile /><Piede />
      </div>
    </div>
  );
}

/** Quali riquadri tenere e in che ordine. Vale subito, e si torna indietro con un tocco. */
function Personalizza({ chiudi }: { chiudi: () => void }): ReactElement {
  const { home, stanzaMia } = usePreferenze(), l = inOrdineDi(home.ordine), sposta = (i: number, di: number): void => { const n = l.map((r) => r.id), [x] = n.splice(i, 1); n.splice(i + di, 0, x!); cambiaPreferenze({ home: { ...home, ordine: n } }); };
  return (
    <Finestra titolo="La tua Home" nome="personalizza" chiudi={chiudi} piede={<><button type="button" className="p vuoto" onClick={() => cambiaPreferenze({ home: PREFERENZE.home })}><RotateCcw size={16} />Come all’inizio</button><button type="button" className="p primo spinge" onClick={chiudi}>Fatto</button></>}>
      <ul className="lista-riquadri"><li><Levetta nome="Le mie scene sulla scrivania" spiega="Le istantanee del disegno diventano le tue ultime quattro scene. Dal Diario non prende niente" attiva={stanzaMia} cambia={(v) => cambiaPreferenze({ stanzaMia: v })} /></li>{l.map((r, i) => <li key={r.id}><Levetta nome={t(r.nome)} spiega={t(r.spiega)} attiva={!home.spenti.includes(r.id)} cambia={(si) => cambiaPreferenze({ home: { ...home, spenti: si ? home.spenti.filter((x) => x !== r.id) : [...home.spenti, r.id] } })} /><button type="button" className="pi mini" aria-label={t('Sposta su: {1}', t(r.nome))} title="Sposta su" disabled={!i} onClick={() => sposta(i, -1)}><ArrowUp size={17} /></button><button type="button" className="pi mini" aria-label={t('Sposta giù: {1}', t(r.nome))} title="Sposta giù" disabled={i === l.length - 1} onClick={() => sposta(i, 1)}><ArrowDown size={17} /></button></li>)}</ul>
    </Finestra>
  );
}
