// La vista predefinita: una griglia di copertine grandi, con titolo, piattaforma e stato. Una copertina tua ci arriva trascinandola sopra, incollandola o con un tocco.
import { useRef, useState, type CSSProperties, type DragEvent as TrascinaDi, type ReactElement } from 'react';
import { Heart, ImagePlus } from 'lucide-react';
import { NOMI_POSSESSO, possesso, type GruppoGiochi } from '../../dati/collezione.ts';
import type { Copia, Gioco } from '../../dati/tipi-dati.ts';
import { immaginiTra, Stelle } from '../comuni.tsx';
import { useApre } from '../scelta.tsx';
import { useColonne, useTelefono } from '../usa.ts';
import { AzioniGioco } from './azioni.tsx';
import { anno, Copertina, inBreve, Sigle, Stato, type Dati } from './comuni.tsx';
import { copertineCadute, mettiCopertina, portaCopertina, scegliCopertina } from './copertine.ts';

/** Tutti i gruppi stanno sulle stesse colonne: quelli piccoli si affiancano, invece di lasciare mezzo schermo vuoto. */
export function Copertine({ gruppi, d, lato, colonne: fisse }: { gruppi: readonly GruppoGiochi[]; d: Dati; /** Larghezza scelta per una copertina; 0 = la decide lo schermo. */ lato: number; /** Sul telefono: due, tre o cinque per riga. */ colonne?: number | undefined }): ReactElement {
  const telefono = useTelefono(), mia = telefono ? 0 : lato, r = useRef<HTMLDivElement>(null), colonne = useColonne(r, mia);
  return (
    <div className="copertine-grandi" data-quante={telefono ? fisse : undefined} style={mia ? { '--col': `${mia / 16}rem` } as CSSProperties : undefined}>
      {/* Una riga vuota con le stesse colonne: serve solo a contarle */}
      <div ref={r} className="griglia-giochi" aria-hidden="true" />
      <div className="gruppi-giochi">{gruppi.map((x) => <section key={x.chiave} className="scaffale" style={{ '--n': x.nome ? Math.min(colonne, x.l.length) : colonne } as CSSProperties}>{x.nome && <h2 className="titolo-serie" title={x.nome}>{x.colore && <i style={{ background: x.colore }} />}<span className="taglia">{x.nome}</span><span className="minuto">{x.l.length}</span></h2>}<ul className="griglia-giochi">{x.l.map((g) => <Tessera key={g.id} g={g} copie={d.per.get(g.id) ?? []} d={d} quante={telefono || (mia > 0 && mia < 190) ? 2 : 3} />)}</ul></section>)}</div>
    </div>
  );
}

function Tessera({ g, copie, d, quante }: { g: Gioco; copie: readonly Copia[]; d: Dati; /** Quante piattaforme stanno in una riga sulla copertina. */ quante: number }): ReactElement {
  const ho = copie.length > 0, [sopra, setSopra] = useState(false), apre = useApre(g.id);
  // Più immagini insieme vanno alla finestra che le abbina: questa tessera ne prende una sola
  const giu = (e: TrascinaDi): void => { setSopra(false); if (immaginiTra(e.dataTransfer.files).length > 1) return; e.preventDefault(); e.stopPropagation(); const [f] = copertineCadute(e.dataTransfer); if (f) void mettiCopertina(g, f); };
  return (
    <li className={`tessera-gioco${ho || !d.copie.length ? '' : ' non-mio'}${sopra ? ' accoglie' : ''}${apre.preso ? ' presa' : ''}`} data-gioco={g.id} data-scelta={g.id} onDragOver={(e) => { if (portaCopertina(e.dataTransfer)) { e.preventDefault(); setSopra(true); } }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setSopra(false); }} onDrop={giu}>
      <div className="quadro-gioco"><a href={`#/collezione/gioco/${g.id}`} draggable={false} aria-label={`${g.titolo}, ${anno(g)}. ${inBreve(g, copie)}`} {...apre.props}>{apre.segno}<Copertina g={g} grande /><Sigle g={g} copie={copie} quante={quante} />{g.desiderato && !ho && <span className="timbro cuore"><Heart size={14} fill="currentColor" /></span>}</a>
        {!g.copertina && !apre.attiva && <button type="button" className="metti-copertina" aria-label={`Metti la tua copertina su «${g.titolo}»`} title="Metti la tua copertina" onClick={() => scegliCopertina(g)}><ImagePlus size={17} /></button>}</div>
      <div className="sotto"><div><strong>{g.titolo}</strong><span className="minuto">{anno(g)}, {ho || g.desiderato ? NOMI_POSSESSO[possesso(g, copie)].toLowerCase() : 'non posseduto'}</span></div>{!apre.attiva && <AzioniGioco g={g} d={d} />}</div>
      <div className="riga stato-gioco"><Stato s={g.progresso.stato} />{g.voto > 0 && <Stelle valore={g.voto} lato={14} />}</div>
    </li>
  );
}
