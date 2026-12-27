// Home: la scrivania da esplorare, e sotto ciò che si è fatto di recente.
import { useMemo, useRef, type ReactElement } from 'react';
import { ImagePlus } from 'lucide-react';
import { copiePerGioco, NOMI_POSSESSO, NOMI_STATO, possesso } from '../dati/collezione.ts';
import { componiLinea, dataLunga, titoliGiochi } from '../dati/ricordi.ts';
import { modello } from '../modelli/modelli.ts';
import { fa, Foto, ScegliFoto } from './comuni.tsx';
import { Disegno } from './disegno.tsx';
import { daFoto } from './nuovi.ts';
import { vai } from './percorso.ts';
import { frontespizio } from './frontespizio.ts';
import { Miniatura, Piede, Sostegno, StampaProgetto } from './pezzi.tsx';
import { Esempi, GrigliaModelli } from './ScegliModello.tsx';
import { Stanza, type Oggetto } from './Stanza.tsx';
import { usePreferenze, useTabella } from './usa.ts';

export function Home(): ReactElement {
  const progetti = useTabella('progetti'), pref = usePreferenze(), scegli = useRef<HTMLSpanElement>(null), recenti = useMemo(() => [...(progetti ?? [])].sort((a, b) => b.modificato - a.modificato), [progetti]), ultimo = pref.ultimoProgetto, sospeso = ultimo && !ultimo.chiuso ? recenti.find((p) => p.id === ultimo.id) : undefined;
  const oggetti = useMemo((): Oggetto[] => [
    { chiave: 'camera', nome: 'Fotocamera', azioni: [{ testo: 'Importa una foto', fai: () => scegli.current?.querySelector('button')?.click() }] },
    { chiave: 'foto', nome: 'Editor', azioni: [{ testo: 'Guarda i progetti', fai: () => vai('/editor') }], posto: { v: [0.55, 0.955] } },
    { chiave: 'studio', nome: 'Studio', azioni: [{ testo: 'Monta una scena', fai: () => vai('/studio') }, { testo: 'Racconta', fai: () => vai('/studio/storie') }], posto: { o: [0.545, 0.44] } },
    { chiave: 'diario', nome: 'Diario', azioni: [{ testo: 'Sfoglia', fai: () => vai('/diario') }, { testo: 'Scrivi oggi', fai: () => vai('/diario/pagine/nuova') }], posto: { v: [0.55, 0.96] } },
    { chiave: 'libreria', nome: 'Libreria', azioni: [{ testo: 'Adesivi', fai: () => vai('/libreria') }, { testo: 'Atmosfere', fai: () => vai('/libreria/atmosfere') }], posto: { o: [0.75, 0.955], v: [0.66, 0.965] } },
    { chiave: 'collezione', nome: 'Collezione', azioni: [{ testo: 'Guarda i giochi', fai: () => vai('/collezione') }], posto: { o: [0.875, 0.955], v: [0.75, 0.965] } },
  ], []);
  const importa = (className: string): ReactElement => <ScegliFoto piu className={className} dopo={(v) => daFoto(v).then(() => {})}><ImagePlus size={19} />Importa una foto</ScegliFoto>, preferiti = pref.preferiti.filter((k) => k.startsWith('modello:') && modello(k.slice(8))).map((k) => k.slice(8));
  return (
    <div className="home">
      <Stanza oggetti={oggetti}><div className="benvenuto"><h1>Life is Framed</h1><p>Le tue foto, come scene di un’avventura.</p><div className="riga capo inizio"><span ref={scegli} style={{ display: 'contents' }}>{importa('p primo')}</span><a className="p" href="#/studio">Parti da un modello</a></div></div></Stanza>
      <div className="pagina-area">
        {sospeso && <div className="riprendi"><Miniatura p={sospeso} /><div><strong>Stavi lavorando a «{sospeso.titolo}»</strong><span className="tenue">{fa(sospeso.modificato)}. Tutto è stato salvato.</span></div><button type="button" className="p primo spinge" onClick={() => vai(`/progetto/${sospeso.id}/${ultimo!.pagina}`)}>Riprendi</button></div>}
        {recenti.length > 0 ? <section className="sezione prima"><header><h2>Ultimi progetti</h2><a href="#/editor">Tutti{recenti.length > 8 ? ` e ${recenti.length}` : ''}</a></header><div className="stampe">{recenti.slice(0, 8).map((p) => <StampaProgetto key={p.id} p={p} />)}</div></section>
          : progetti && <section className="sezione prima"><header><h2>Guarda come viene</h2></header><p className="tenue sotto-titolo">Tre scene già montate, tutte da smontare: aprine una e prova a spostare le cose.</p><Esempi /></section>}
        <div className="due-colonne"><DalDiario /><DaiGiochi /></div>
        <section className="sezione"><header><h2>{preferiti.length ? 'I tuoi modelli preferiti' : 'Da dove cominciare'}</h2><a href="#/studio">Tutti i modelli</a></header><GrigliaModelli titoli={false} gruppi={['scene', 'racconti', 'tavole', 'ricordi', 'album', 'collage', 'muri']} solo={preferiti.length ? preferiti.slice(0, 8) : ['esplora', 'conversazione', 'fumetto-4', 'istantanea']} /></section>
        <Sostegno nascondibile /><Piede />
      </div>
    </div>
  );
}

function DalDiario(): ReactElement {
  const diario = useTabella('diario'), ricordi = useTabella('ricordi'), rg = useTabella('ricordiGioco'), giochi = useTabella('giochi'), v = useMemo(() => componiLinea({ progetti: [], diario: diario ?? [], ricordi: ricordi ?? [], giochi: rg ?? [], titoli: titoliGiochi(giochi ?? []) }).slice(0, 3), [diario, ricordi, rg, giochi]);
  return <section className="sezione"><header><h2>Dal diario</h2><a href="#/diario/linea">Linea del tempo</a></header>{v.length ? <ul className="righe-diario">{v.map((x) => <li key={x.id}><a href={x.origine === 'diario' ? `#/diario/pagine/${x.id}` : x.origine === 'gioco' ? '#/diario/giochi' : '#/diario/linea'}>{x.foto[0] ? <Foto id={x.foto[0]} alt="" /> : <span className="senza"><Disegno chiave="quaderno" lato={30} /></span>}<span><strong className="taglia">{x.titolo}</strong><span className="minuto">{dataLunga(x.data)}{x.luogo ? `, ${x.luogo}` : ''}</span></span></a></li>)}</ul> : <a className="riga-vuota" href="#/diario/pagine/nuova"><Disegno chiave="matita" lato={40} /><span><strong className="mano">Com’è andata oggi?</strong><span className="tenue">Scrivi la prima pagina</span></span></a>}</section>;
}

function DaiGiochi(): ReactElement {
  const giochi = useTabella('giochi'), copie = useTabella('copie'), l = useMemo(() => { const c = copiePerGioco(copie ?? []); return (giochi ?? []).filter((g) => g.modificato > g.creato).sort((a, b) => b.modificato - a.modificato).slice(0, 3).map((g) => ({ g, p: possesso(g, c.get(g.id) ?? []) })); }, [giochi, copie]);
  return <section className="sezione"><header><h2>In collezione</h2><a href="#/collezione">Tutti i giochi</a></header>{l.length ? <ul className="righe-diario">{l.map(({ g, p }) => <li key={g.id}><a href={`#/collezione/gioco/${g.id}`}>{g.copertina ? <Foto id={g.copertina} alt="" /> : <span className="senza" style={{ background: frontespizio(g).sfondo, color: '#fff' }}><Disegno chiave={frontespizio(g).disegno} lato={34} spessore={5} /></span>}<span><strong className="taglia">{g.titolo}</strong><span className="minuto">{NOMI_STATO[g.progresso.stato]}, {NOMI_POSSESSO[p].toLowerCase()}</span></span></a></li>)}</ul> : <a className="riga-vuota" href="#/collezione"><Disegno chiave="joypad" lato={40} /><span><strong className="mano">Che cosa hai giocato?</strong><span className="tenue">La serie Life is Strange è già in lista</span></span></a>}</section>;
}
