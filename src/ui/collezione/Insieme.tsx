// Cambiare partita, serie, etichette o desideri a più giochi in un colpo solo. Si scrive tutto insieme e si annulla tutto insieme.
import { useState, type ReactElement } from 'react';
import { Heart, Layers, Tags, Trash2 } from 'lucide-react';
import { NOMI_STATO } from '../../dati/collezione.ts';
import { scrivi, type Modifica } from '../../dati/db.ts';
import type { Gioco, StatoGioco } from '../../dati/tipi-dati.ts';
import { t, tn } from '../../nucleo/lingue.ts';
import { avvisa, segnalaErrore } from '../avvisi.tsx';
import { CampoEtichette, Finestra, Menu } from '../comuni.tsx';
import { BarraScelta, type Scelta } from '../scelta.tsx';
import { conStato, eliminaGiochi, SEGNI_STATO, type Dati } from './comuni.tsx';

/** Applica la stessa modifica a tutti. Si salvano solo le schede che cambiano davvero. */
export async function cambiaGiochi(l: readonly Gioco[], f: (g: Gioco) => Gioco, detto: string): Promise<void> {
  const nuovi = l.map(f), cambiati = l.filter((g, i) => JSON.stringify(g) !== JSON.stringify(nuovi[i])); if (!cambiati.length) return; const metti = (v: readonly Gioco[]): Promise<void> => scrivi(v.map((g): Modifica => ({ t: 'giochi', metti: { ...g, modificato: Date.now() } })));
  await metti(nuovi.filter((g) => cambiati.some((x) => x.id === g.id))); avvisa(detto, { azione: { nome: t('Annulla¦passo'), fai: () => void metti(cambiati).catch((e: unknown) => segnalaErrore(e)) } });
}

export function InsiemeGiochi({ s, l, d }: { s: Scelta; /** I giochi in elenco, nell'ordine in cui si vedono. */ l: readonly Gioco[]; d: Dati }): ReactElement {
  const presi = d.giochi.filter((g) => s.ids.has(g.id)), n = presi.length, [tag, setTag] = useState(false), quanti = tn(n, 'un gioco', '{1} giochi'), fai = (p: Promise<unknown>): void => { void p.then((x) => { if (x !== false) s.spegni(); }).catch((e: unknown) => segnalaErrore(e)); }, tutti = presi.length > 0 && presi.every((g) => g.desiderato);
  return (
    <>
      <BarraScelta s={s} tutti={l.map((g) => g.id)}>
        {n > 0 && <><Menu etichetta="Segna la partita" className="p piccolo" voci={(Object.keys(NOMI_STATO) as StatoGioco[]).map((x) => ({ nome: NOMI_STATO[x], icona: SEGNI_STATO[x], fai: () => fai(cambiaGiochi(presi, (g) => conStato(g, x), t('{1}: {2}', quanti, NOMI_STATO[x].toLowerCase()))) }))}>Partita</Menu>
          <Menu etichetta="Sposta in una serie" className="p piccolo" voci={d.franchise.map((f) => ({ nome: f.nome, icona: <i className="colore-serie" style={{ background: f.colore }} />, fai: () => fai(cambiaGiochi(presi, (g) => ({ ...g, franchiseId: f.id }), t('{1} in «{2}»', quanti, f.nome))) }))}><Layers size={15} />Serie</Menu></>}
        <button type="button" className="p piccolo" disabled={!n} onClick={() => setTag(true)}><Tags size={15} />Etichette</button>
        <button type="button" className="p piccolo" disabled={!n} onClick={() => fai(cambiaGiochi(presi, (g) => ({ ...g, desiderato: !tutti }), tutti ? t('{1}: fuori dai desideri', quanti) : t('{1}: tra i desideri', quanti)))}><Heart size={15} />{tutti ? 'Togli dai desideri' : 'Desideri'}</button>
        <button type="button" className="p piccolo pericolo" disabled={!n} onClick={() => fai(eliminaGiochi(presi))}><Trash2 size={15} />Elimina</button>
      </BarraScelta>
      {tag && <Etichette presi={presi} note={[...new Set(d.giochi.flatMap((g) => g.categorie))].sort()} chiudi={() => setTag(false)} fatto={() => { setTag(false); s.spegni(); }} />}
    </>
  );
}

/** Si parte dalle etichette che hanno già tutti: toglierne una la toglie a tutti, aggiungerne una la aggiunge a tutti. Quelle di uno solo non si toccano. */
function Etichette({ presi, note, chiudi, fatto }: { presi: readonly Gioco[]; note: readonly string[]; chiudi: () => void; fatto: () => void }): ReactElement {
  const comuni = presi[0]?.categorie.filter((c) => presi.every((g) => g.categorie.includes(c))) ?? [], [v, set] = useState<string[]>(comuni), altre = [...new Set(presi.flatMap((g) => g.categorie))].filter((c) => !comuni.includes(c));
  const salva = (): void => void cambiaGiochi(presi, (g) => ({ ...g, categorie: [...g.categorie.filter((c) => !comuni.includes(c) || v.includes(c)), ...v.filter((c) => !g.categorie.includes(c))] }), tn(presi.length, 'Etichette su un gioco', 'Etichette su {1} giochi')).then(fatto, (e: unknown) => segnalaErrore(e));
  return <Finestra titolo={tn(presi.length, 'Etichette di un gioco', 'Etichette di {1} giochi')} nome="etichette-giochi" chiudi={chiudi} piede={<><button type="button" className="p vuoto spinge" onClick={chiudi}>Annulla</button><button type="button" className="p primo" onClick={salva}>Salva</button></>}><div className="colonna"><CampoEtichette nome="Etichette di tutti" valori={v} suggerite={[...note]} cambia={set} />{altre.length > 0 && <p className="minuto">{t('Solo di alcuni, restano come sono: {1}.', altre.slice(0, 8).join(', '))}</p>}</div></Finestra>;
}
