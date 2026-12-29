// Impostazioni › Eliminati: ciò che si è eliminato negli ultimi trenta giorni, con quanto occupa. Si rimette al suo posto con un tocco, o si butta davvero.
import { useEffect, useState, type ReactElement } from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import { ascolta } from '../../dati/db.ts';
import { eliminati, giorniRimasti, GIORNI_CESTINO, rimetti, svuotaCestino, type Eliminato, type GenereEliminato } from '../../dati/cestino.ts';
import { notificaProgetti, pesoCestino, pulisciRisorse } from '../../dati/progetti.ts';
import { t, tn } from '../../nucleo/lingue.ts';
import { avvisa, conferma, segnalaErrore } from '../avvisi.tsx';
import { Attesa, fa, Foto, Invito, peso } from '../comuni.tsx';
import { Disegno } from '../disegno.tsx';
import { useRicordato } from '../percorso.ts';
import { BarraScelta, Seleziona, useScelta } from '../scelta.tsx';
import { caricaLibreria, useSerrato } from '../usa.ts';
import './impostazioni.css';

const NOMI: Record<GenereEliminato, [string, string]> = { progetto: ['Progetto', 'Progetti'], diario: ['Pagina di diario', 'Pagine di diario'], ricordo: ['Ricordo', 'Ricordi'], luogo: ['Luogo', 'Luoghi'], sfida: ['Sfida', 'Sfide'], gioco: ['Gioco', 'Giochi'], copia: ['Copia di un gioco', 'Copie'], serie: ['Serie', 'Serie di giochi'], libreria: ['Pezzo della Libreria', 'Libreria'] };
const SEGNI: Record<GenereEliminato, string> = { progetto: 'fotocamera', diario: 'quaderno', ricordo: 'istantanea', luogo: 'segnaposto', sfida: 'stella', gioco: 'joypad', copia: 'disco', serie: 'joypad', libreria: 'forbici' };
const DEL_DIARIO: ReadonlySet<GenereEliminato> = new Set<GenereEliminato>(['diario', 'ricordo', 'luogo']);

export function EliminatiDiRecente(): ReactElement {
  const [l, set] = useState<Eliminato[]>(), [byte, setByte] = useState<number | null>(null), [che, setChe] = useRicordato<GenereEliminato | ''>('eliminati-genere', ''), s = useScelta(), chiuso = useSerrato(), [lavora, setLavora] = useState(false);
  useEffect(() => { let vivo = true; const f = (): void => { void eliminati().then((x) => { if (vivo) set(x); }).catch((e: unknown) => segnalaErrore(e)); void pesoCestino().then((n) => { if (vivo) setByte(n); }).catch(() => { /* senza il peso si vede lo stesso l'elenco */ }); }; f(); const via = ascolta((e) => { if (e === 'valori') f(); }); return () => { vivo = false; via(); }; }, []);
  if (!l) return <Attesa />;
  const visti = chiuso ? l.filter((x) => !DEL_DIARIO.has(x.genere)) : l, nascosti = l.length - visti.length, generi = [...new Set(visti.map((x) => x.genere))], mostra = visti.filter((x) => !che || x.genere === che), presi = mostra.filter((x) => s.ids.has(x.id));
  const torna = async (v: readonly Eliminato[]): Promise<void> => { setLavora(true); try { await rimetti(v.map((x) => x.id)); notificaProgetti(); await caricaLibreria(); s.spegni(); avvisa(v.length === 1 ? t('«{1}» è tornato al suo posto', v[0]!.titolo) : t('{1} cose sono tornate al loro posto', v.length)); } catch (e) { segnalaErrore(e, 'Non riesco a rimetterlo.'); } finally { setLavora(false); } };
  // Questa è l'unica eliminazione che non si annulla: qui si chiede sempre
  const butta = async (v: readonly Eliminato[]): Promise<void> => { if (!(await conferma({ titolo: v.length === 1 ? t('Buttare davvero «{1}»?', v[0]!.titolo) : t('Buttare davvero {1} cose?', v.length), testo: 'Dopo non si può più tornare indietro.', si: 'Butta', pericolo: true }))) return; setLavora(true); try { await svuotaCestino(v.map((x) => x.id)); s.spegni(); const r = await pulisciRisorse(0); avvisa(r?.tolte ? t('Fatto: liberati {1}', peso(r.byte)) : 'Fatto'); } catch (e) { segnalaErrore(e); } finally { setLavora(false); } };
  if (!l.length) return <Invito disegno="foglia" titolo="Qui non c’è niente">Ciò che elimini resta qui trenta giorni: progetti, pagine, ricordi, giochi, pezzi della Libreria. Poi se ne va da solo.</Invito>;
  return (
    <>
      <div className="attrezzi"><p className="tenue">{t('Restano {1} giorni, poi se ne vanno da soli.', GIORNI_CESTINO)}{byte ? ` ${t('Le loro foto occupano {1}.', peso(byte))}` : ''}</p><span className="spinge riga">{visti.length > 1 && <Seleziona s={s} />}<button type="button" className="p pericolo" disabled={lavora || !visti.length} onClick={() => void butta(visti)}><Trash2 size={17} />Svuota</button></span></div>
      {generi.length > 1 && <div className="gettoni"><button type="button" className="gettone" aria-pressed={!che} onClick={() => setChe('')}>Tutto</button>{generi.map((g) => <button key={g} type="button" className="gettone" aria-pressed={che === g} onClick={() => setChe(che === g ? '' : g)}>{NOMI[g][1]}</button>)}</div>}
      <ul className="eliminati" {...s.premi}>{mostra.map((x) => { const preso = s.ids.has(x.id), resta = giorniRimasti(x), dentro = <>{x.foto ? <Foto id={x.foto} alt="" /> : <span className="senza"><Disegno chiave={SEGNI[x.genere]} lato={28} /></span>}<span className="testi"><strong className="taglia">{x.titolo || t('Senza titolo')}</strong><span className="minuto">{t('{1}, eliminato {2}. {3}', NOMI[x.genere][0], fa(x.quando), tn(resta, 'Resta un giorno', 'Restano {1} giorni'))}</span></span></>; return (
        <li key={x.id} data-scelta={x.id} className={preso ? 'presa' : undefined}>{s.attiva ? <button type="button" className="tutta" aria-pressed={preso} onClick={() => s.tocca(x.id)}>{dentro}</button> : <><span className="tutta">{dentro}</span><button type="button" className="p piccolo" disabled={lavora} onClick={() => void torna([x])}><RotateCcw size={15} />Rimetti</button><button type="button" className="pi mini" disabled={lavora} aria-label={t('Butta davvero «{1}»', x.titolo)} title="Butta davvero" onClick={() => void butta([x])}><Trash2 size={16} /></button></>}</li>); })}</ul>
      {!mostra.length && visti.length > 0 && <Invito disegno="lente" titolo="Niente così" />}
      {nascosti > 0 && <p className="tenue">{tn(nascosti, 'Una cosa del Diario non si vede: è chiuso.', '{1} cose del Diario non si vedono: è chiuso.')} <a href="#/diario">Aprilo</a></p>}
      <p className="minuto">I backup non le comprendono: contengono solo ciò che non hai eliminato.</p>
      <BarraScelta s={s} tutti={mostra.map((x) => x.id)}><button type="button" className="p piccolo primo" disabled={!presi.length || lavora} onClick={() => void torna(presi)}><RotateCcw size={15} />Rimetti</button><button type="button" className="p piccolo pericolo" disabled={!presi.length || lavora} onClick={() => void butta(presi)}><Trash2 size={15} />Butta</button></BarraScelta>
    </>
  );
}
