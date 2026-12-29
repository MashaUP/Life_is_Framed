// Area Studio: comporre scene, storie e tavole partendo da modelli che si vedono già finiti.
import { useMemo, type ReactElement } from 'react';
import { ImagePlus, MonitorPlay } from 'lucide-react';
import type { GruppoModello } from '../modelli/modelli.ts';
import { attivi } from '../dati/progetti.ts';
import { ScegliFoto, Schede } from './comuni.tsx';
import { daModello } from './nuovi.ts';
import { PrimaVolta } from './guide/PrimaVolta.tsx';
import { Personaggi } from './Personaggi.tsx';
import { usePercorso } from './percorso.ts';
import { StampaProgetto } from './pezzi.tsx';
import { Esempi, GrigliaModelli } from './ScegliModello.tsx';
import { useTabella } from './usa.ts';

const SCHEDE = [
  { v: '', nome: 'Scene', gruppi: ['scene'], titolo: 'Monta una scena', testo: 'Una foto, e intorno l’interfaccia di un’avventura: dialoghi, scelte, capitoli, confronti nel tempo.' },
  { v: 'storie', nome: 'Storie', gruppi: ['racconti'], titolo: 'Racconta una storia', testo: 'Più scene in fila, con passaggi e battute che scorrono. Si guarda a tutto schermo, si esporta in PDF o in video.' },
  { v: 'tavole', nome: 'Storyboard e fumetti', gruppi: ['tavole'], titolo: 'Disegna la tavola', testo: 'Riquadri, balloon, numeri di scena e note a mano. Ogni vignetta si esporta anche da sola.' },
  { v: 'personaggi', nome: 'Personaggi', gruppi: [], titolo: 'I tuoi personaggi', testo: 'Nome, volto e colore di chi parla nelle tue storie. Si scelgono una volta e valgono dappertutto.' },
] as const satisfies readonly { v: string; nome: string; gruppi: readonly GruppoModello[]; titolo: string; testo: string }[];

export function Studio(): ReactElement {
  const via = usePercorso(), p = via[1] ?? '', s = SCHEDE.find((x) => x.v === p) ?? SCHEDE[0], tutti = useTabella('progetti'), miei = useMemo(() => attivi(tutti).filter((x) => (s.v === 'storie' ? x.tipo === 'storia' : s.v === 'tavole' ? x.tipo === 'tavola' : false)).sort((a, b) => b.modificato - a.modificato).slice(0, 8), [tutti, s]);
  return (
    <div className="pagina-area">
      <header className="testata"><div><h1>{s.titolo}</h1><p>{s.testo}</p></div>{s.v === 'storie' && <div className="azioni">{(tutti?.length ?? 0) > 0 && <a className="p" href="#/studio/cornice"><MonitorPlay size={18} />Cornice digitale</a>}<ScegliFoto piu className="p primo" dopo={(v) => daModello('storia-vuota', v).then(() => {})}><ImagePlus size={18} />Storia dalle mie foto</ScegliFoto></div>}</header>
      <Schede etichetta="Tipi di composizione" base="studio" voci={SCHEDE.map((x) => [x.v, x.nome] as const)} attiva={s.v} />
      {s.v === 'personaggi' ? <Personaggi id={via[2]} /> : <>
      <PrimaVolta chiave="studio" />
      {miei.length > 0 && <section style={{ marginBottom: 40 }}><header className="testatina"><h2>{s.v === 'storie' ? 'Le tue storie' : 'Le tue tavole'}</h2></header><div className="stampe">{miei.map((x) => <StampaProgetto key={x.id} p={x} />)}</div></section>}
      <GrigliaModelli gruppi={s.gruppi} titoli={miei.length > 0} />
      {!s.v && <section className="sezione"><header><h2>Esempi già montati</h2></header><p className="tenue sotto-titolo">Aprine uno per vedere com’è fatto: puoi spostare, cambiare o togliere tutto.</p><Esempi /></section>}
      </>}
    </div>
  );
}
