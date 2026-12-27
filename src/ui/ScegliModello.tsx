// Scelta di un modello: si vede già finito, poi ci si mettono le proprie foto.
import { useMemo, useState, type ReactElement } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { metti, togli } from '../dati/db.ts';
import { MODELLI, modello, NOMI_GRUPPI_MODELLI, type GruppoModello, type ModelloPronto } from '../modelli/modelli.ts';
import { azioniIn } from '../modelli/operazioni.ts';
import type { FotoScelta } from '../modelli/pagine.ts';
import type { Pagina } from '../nucleo/tipi.ts';
import { temaDi } from '../nucleo/valori.ts';
import { conferma, eliminaPerOra, segnalaErrore } from './avvisi.tsx';
import { apriEsempio, ESEMPI as PRONTI } from './esempi.ts';
import { Finestra, ScegliFoto } from './comuni.tsx';
import { Anteprima } from './editor/anteprime.tsx';
import { daModello, daModelloMio } from './nuovi.ts';
import { alternaPreferito, preferenze, temi, useLibreria, usePreferenze, type VoceDi } from './usa.ts';
import { Heart } from 'lucide-react';
import { tn } from '../nucleo/lingue.ts';

/** Foto d'esempio per mostrare i modelli già pieni. Sono incluse nell'app, con licenza libera. */
const ESEMPI: readonly FotoScelta[] = [
  { id: 'demo:finestra', w: 1440, h: 960 }, { id: 'demo:procione', w: 1024, h: 768 }, { id: 'demo:caffe', w: 900, h: 600 }, { id: 'demo:scrivania', w: 1600, h: 1000 }, { id: 'demo:gatto', w: 900, h: 599 }, { id: 'demo:macchina', w: 1200, h: 800 }, { id: 'demo:giochi', w: 1200, h: 800 }, { id: 'demo:quaderno', w: 1200, h: 800 },
];
const giro = (m: ModelloPronto): FotoScelta[] => { const i = MODELLI.indexOf(m) * 3 /* vicini, ma con foto diverse */, n = m.foto === 'n' ? (m.gruppo === 'muri' ? 6 : 4) : m.foto; return Array.from({ length: n }, (_, k) => ESEMPI[(i + k) % ESEMPI.length]!); };
export const paginaModello = (m: ModelloPronto): Pagina => azioniIn(m.crea(temaDi(preferenze().tema, temi()), giro(m)).slice(0, 1), preferenze().lingua)[0]!;

export function TesseraModello({ m, scegli }: { m: ModelloPronto; scegli: (m: ModelloPronto) => void }): ReactElement {
  const { preferiti, tema } = usePreferenze(), k = `modello:${m.chiave}`, on = preferiti.includes(k);
  return <div className="modello"><button type="button" onClick={() => scegli(m)} aria-label={`${m.nome}: ${m.descrizione}`}><Anteprima chiave={`modello|${m.chiave}|${tema}|${preferenze().lingua}`} pagina={() => paginaModello(m)} lato={340} alt="" /><strong>{m.nome}</strong><span>{m.descrizione}</span></button><button type="button" className="cuore" aria-pressed={on} aria-label={on ? `Togli «${m.nome}» dai preferiti` : `Metti «${m.nome}» nei preferiti`} onClick={() => alternaPreferito(k)}><Heart size={16} fill={on ? 'currentColor' : 'none'} /></button></div>;
}
function TesseraMia({ v, scegli }: { v: VoceDi<'modello'>; scegli: () => void }): ReactElement {
  return <div className="modello"><button type="button" onClick={scegli} aria-label={v.nome}><Anteprima chiave={`mio-modello|${v.id}|${v.modificato}`} pagina={() => v.dati.pagine[0]!} lato={340} alt="" /><strong>{v.nome}</strong><span>{tn(v.dati.pagine.length, '{1} pagina, tuo', '{1} pagine, tuo')}</span></button><button type="button" className="cuore" aria-label={`Elimina il modello «${v.nome}»`} onClick={() => void conferma({ titolo: `Eliminare il modello «${v.nome}»?`, testo: 'I progetti già creati con questo modello non cambiano.', si: 'Elimina', pericolo: true }).then((s) => { if (s) void eliminaPerOra(`«${v.nome}» eliminato`, async () => { await togli('libreria', v.id); return () => metti('libreria', v); }); })}><Trash2 size={15} /></button></div>;
}

/** Griglia dei modelli di uno o più gruppi, compresi quelli salvati. */
export function GrigliaModelli({ gruppi, titoli = true, solo }: { gruppi: readonly GruppoModello[]; titoli?: boolean; solo?: readonly string[] }): ReactElement {
  const [scelto, set] = useState<ModelloPronto | null>(null), [mio, setMio] = useState<VoceDi<'modello'> | null>(null), tutti = useLibreria('modello'), tipi = useMemo(() => new Set(MODELLI.filter((m) => gruppi.includes(m.gruppo)).map((m) => m.tipo)), [gruppi]), miei = solo ? [] : tutti.filter((v) => tipi.has(v.dati.tipoProgetto as never));
  return (
    <>
      {solo && !titoli ? <div className="modelli">{solo.map(modello).filter((m): m is ModelloPronto => !!m).map((m) => <TesseraModello key={m.chiave} m={m} scegli={set} />)}</div> : <div className={titoli && gruppi.length > 1 ? 'gruppi-modelli' : undefined}>{gruppi.map((g) => { const l = MODELLI.filter((m) => m.gruppo === g && (!solo || solo.includes(m.chiave))); return l.length ? <section key={g} className={titoli ? 'sezione' : undefined}>{titoli && <header><h2>{NOMI_GRUPPI_MODELLI[g]}</h2></header>}<div className="modelli">{l.map((m) => <TesseraModello key={m.chiave} m={m} scegli={set} />)}</div></section> : null; })}</div>}
      {miei.length > 0 && <section className="sezione"><header><h2>I tuoi modelli</h2></header><div className="modelli">{miei.map((v) => <TesseraMia key={v.id} v={v} scegli={() => setMio(v)} />)}</div></section>}
      {scelto && <ConFoto m={scelto} chiudi={() => set(null)} />}
      {mio && <Finestra titolo={mio.nome} chiudi={() => setMio(null)} piede={<><button type="button" className="p" onClick={() => void daModelloMio(mio, []).catch((e: unknown) => segnalaErrore(e))}>Inizia senza foto</button><ScegliFoto piu className="p primo" dopo={(f) => daModelloMio(mio, f).then(() => {})}><ImagePlus size={18} />Scegli le foto</ScegliFoto></>}><div className="scelta-modello"><Anteprima chiave={`mio-modello-g|${mio.id}|${mio.modificato}`} pagina={() => mio.dati.pagine[0]!} lato={620} alt="" /></div></Finestra>}
    </>
  );
}

export function ConFoto({ m, chiudi }: { m: ModelloPronto; chiudi: () => void }): ReactElement {
  const n = m.foto === 'n' ? 'Scegli le foto' : m.foto === 1 ? 'Scegli la foto' : `Scegli fino a ${m.foto} foto`, vai = (f: readonly FotoScelta[]): Promise<void> => daModello(m.chiave, f).then(() => {}).catch((e: unknown) => segnalaErrore(e));
  return <Finestra titolo={m.nome} nome="modello" chiudi={chiudi} piede={<><button type="button" className="p" onClick={() => void vai([])}>Inizia senza foto</button><ScegliFoto piu={m.foto !== 1} className="p primo" dopo={vai}><ImagePlus size={18} />{n}</ScegliFoto></>}><div className="scelta-modello"><Anteprima chiave={`modello-g|${m.chiave}|${preferenze().tema}|${preferenze().lingua}`} pagina={() => paginaModello(m)} lato={620} alt="" /><p className="tenue">{m.descrizione} Le foto restano sul tuo dispositivo.</p></div></Finestra>;
}

/** Scene già montate, da aprire e smontare. */
export const Esempi = (): ReactElement => <div className="modelli">{PRONTI.map((e) => <div key={e.chiave} className="modello"><button type="button" aria-label={`${e.nome}: ${e.descrizione}`} onClick={() => void apriEsempio(e.chiave).catch((x: unknown) => segnalaErrore(x))}><Anteprima chiave={`esempio|${e.chiave}|${preferenze().lingua}`} pagina={() => azioniIn(e.crea().slice(0, 1), preferenze().lingua)[0]!} lato={340} alt="" /><strong>{e.nome}</strong><span>{e.descrizione}</span></button></div>)}</div>;
