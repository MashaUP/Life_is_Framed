// Le tue foto: tutte quelle che hai importato, dove le usi e quali non usa nessuno. Si cercano, si etichettano e si portano dove servono, senza farne copie.
import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { Download, ExternalLink, Heart, ImagePlus, Sparkles, Tags, Trash2 } from 'lucide-react';
import { ascolta, prendi, scrivi, togli, type Modifica } from '../../dati/db.ts';
import { aggiungiEtichette, annotaFoto, elencoFoto, FILTRO_FOTO, filtraFoto, usiFoto, type FiltroFoto, type Uso, type VoceFoto } from '../../dati/foto.ts';
import { quandoCambiano } from '../../dati/progetti.ts';
import { dimentica } from '../../dati/risorse.ts';
import { dataLunga } from '../../dati/ricordi.ts';
import { nomeFile } from '../../dati/backup.ts';
import { t, tn } from '../../nucleo/lingue.ts';
import type { Id } from '../../nucleo/tipi.ts';
import { salvaFile } from '../../servizi/salva.ts';
import { avvisa, chiediTesto, conferma, segnalaErrore } from '../avvisi.tsx';
import { Area, Attesa, Campo, CampoEtichette, Cerca, Finestra, Foto, Invito, Levetta, peso, ScegliFoto, Tendina, Testo, type FotoLetta } from '../comuni.tsx';
import { daFoto } from '../nuovi.ts';
import { useRicordato, vai } from '../percorso.ts';
import { BarraScelta, Seleziona, useScelta } from '../scelta.tsx';
import { portaAlLotto } from '../assistente/porta.ts';
import { useSerrato, useTelefono } from '../usa.ts';
import { Attrezzi, useVistaElenco } from '../vista.tsx';
import '../assistente/assistente.css';

/** L'elenco e chi usa che cosa, riletti quando qualcosa cambia. */
const DEL_DIARIO: ReadonlySet<Uso['tipo']> = new Set<Uso['tipo']>(['diario', 'ricordo', 'luogo', 'ricordo-gioco']);
export function useGalleria(): { l: VoceFoto[]; usi: ReadonlyMap<Id, readonly Uso[]>; /** Quante restano nascoste perché le usa solo il Diario, che è chiuso. */ nascoste: number } | undefined {
  const [v, set] = useState<{ l: VoceFoto[]; usi: Map<Id, Uso[]> }>();
  useEffect(() => { let vivo = true, attesa: ReturnType<typeof setTimeout> | undefined; const f = (): void => { clearTimeout(attesa); attesa = setTimeout(() => { void Promise.all([elencoFoto(), usiFoto()]).then(([l, usi]) => { if (vivo) set({ l, usi }); }).catch((e: unknown) => segnalaErrore(e)); }, 40); }; f(); const via = ascolta(f), via2 = quandoCambiano(f); return () => { vivo = false; clearTimeout(attesa); via(); via2(); }; }, []);
  const chiuso = useSerrato();
  return useMemo(() => {
    if (!v || !chiuso) return v && { ...v, nascoste: 0 }; const fuori = new Set(v.l.filter((x) => { const u = v.usi.get(x.id); return !!u?.length && u.every((y) => DEL_DIARIO.has(y.tipo)); }).map((x) => x.id));
    return { l: v.l.filter((x) => !fuori.has(x.id)), usi: new Map([...v.usi].map(([k, u]) => [k, u.filter((y) => !DEL_DIARIO.has(y.tipo))] as const).filter(([, u]) => u.length)), nascoste: fuori.size };
  }, [v, chiuso]);
}
const lette = (l: readonly VoceFoto[]): FotoLetta[] => l.map(({ id, w, h, nome, scatto }) => ({ id, w, h, nome, scatto }));

const CercaFoto = ({ f, su }: { f: FiltroFoto; su: (x: Partial<FiltroFoto>) => void }): ReactElement => <Cerca valore={f.testo} cambia={(testo) => su({ testo })} segnaposto="Cerca per nome, etichetta, progetto" />;
const accesi = (f: FiltroFoto): number => [f.quali, f.verso, f.anno, f.tag].filter(Boolean).length;
function Filtri({ l, f, su }: { l: readonly VoceFoto[]; f: FiltroFoto; su: (x: Partial<FiltroFoto>) => void }): ReactElement {
  const anni = [...new Set(l.map((x) => x.scatto.slice(0, 4)).filter(Boolean))].sort().reverse(), tag = [...new Set(l.flatMap((x) => x.tag))].sort();
  return <><Tendina etichetta="Quali foto" valore={f.quali} voci={{ '': 'Tutte', preferite: 'Preferite', usate: 'Usate', libere: 'Non usate', tenute: 'Tenute nella Libreria', 'senza-data': 'Senza data' }} cambia={(quali) => su({ quali })} /><Tendina etichetta="Orientamento" valore={f.verso} voci={{ '': 'In ogni verso', orizzontali: 'Orizzontali', verticali: 'Verticali' }} cambia={(verso) => su({ verso })} />{anni.length > 1 && <Tendina etichetta="Anno dello scatto" valore={f.anno} voci={[{ v: '', nome: 'Ogni anno' }, ...anni.map((a) => ({ v: a, nome: a }))]} cambia={(anno) => su({ anno })} />}{tag.length > 0 && <Tendina etichetta="Etichetta" valore={f.tag} voci={[{ v: '', nome: 'Ogni etichetta' }, ...tag.map((x) => ({ v: x, nome: `#${x}` }))]} cambia={(x) => su({ tag: x })} />}</>;
}

export function Galleria({ id }: { /** Foto da aprire subito: ci si arriva dalla ricerca. */ id?: string | undefined }): ReactElement {
  const g = useGalleria(), [f, set] = useRicordato('galleria-filtri', FILTRO_FOTO), s = useScelta(), vista = useVistaElenco('galleria', false), telefono = useTelefono(), [aperta, apri] = useState<Id | null>(id ?? null), su = (x: Partial<FiltroFoto>): void => set((v) => ({ ...v, ...x })), l = useMemo(() => (g ? filtraFoto(g.l, g.usi, f) : []), [g, f]); useEffect(() => { if (id) apri(id); }, [id]); if (!g) return <Attesa />;
  const scelte = g.l.filter((x) => s.ids.has(x.id)), libere = scelte.filter((x) => !g.usi.has(x.id)), una = g.l.find((x) => x.id === aperta);
  const importa = async (v: FotoLetta[]): Promise<void> => { for (const x of v) await annotaFoto(x.id, { tieni: true }); avvisa(v.length > 1 ? `${v.length} foto nella Libreria` : 'Foto nella Libreria'); };
  const importaFoto = <ScegliFoto piu scatta="icona" className="p primo" dopo={importa}><ImagePlus size={17} />Importa foto</ScegliFoto>;
  const eliminaScelte = async (): Promise<void> => { if (!(await conferma({ titolo: libere.length === 1 ? 'Elimino questa foto?' : `Elimino ${libere.length} foto?`, testo: `Spariscono dall’app per sempre: non le usa nessun progetto. ${scelte.length > libere.length ? `Le altre ${scelte.length - libere.length} restano, perché qualcosa le usa. ` : ''}Gli originali nella tua galleria non si toccano.`, si: 'Elimina', pericolo: true }))) return; try { await scrivi(libere.map((x): Modifica => ({ t: 'risorse', togli: x.id }))); for (const x of libere) dimentica(x.id); s.spegni(); avvisa(tn(libere.length, 'Una foto eliminata', '{1} foto eliminate')); } catch (e) { segnalaErrore(e); } };
  const etichetta = async (): Promise<void> => { const x = await chiediTesto('Un’etichetta per tutte', '', { segnaposto: t('Per esempio: mare') }); if (!x) return; try { for (const v of scelte) await aggiungiEtichette(v.id, [x]); avvisa(tn(scelte.length, 'Etichetta su una foto', 'Etichetta su {1} foto')); } catch (e) { segnalaErrore(e); } };
  return (
    <>
      <Attrezzi cerca={<CercaFoto f={f} su={su} />} accesi={accesi(f)} azzera={() => set({ ...FILTRO_FOTO, testo: f.testo })} fine={<><Seleziona s={s} />{!telefono && importaFoto}</>}><Filtri l={g.l} f={f} su={su} />{vista.comando}</Attrezzi>{telefono && <p className="riga capo">{importaFoto}</p>}
      {l.length ? <><p className="minuto">{tn(l.length, '{1} foto', '{1} foto')}, {peso(l.reduce((a, x) => a + x.byte, 0))}</p><div className="contiene-griglia" {...s.premi}><ul className="galleria" ref={vista.griglia.ref} data-colonne={vista.griglia['data-colonne']}>{l.map((x) => { const usi = g.usi.get(x.id) ?? [], si = s.ids.has(x.id); return <li key={x.id} data-scelta={x.id}><button type="button" aria-pressed={s.attiva ? si : undefined} aria-label={x.nome || t('Foto')} onClick={() => (s.attiva ? s.tocca(x.id) : apri(x.id))}><Foto id={x.id} alt="" />{s.attiva && <span className="spunta" aria-hidden="true" />}{x.preferita && <Heart size={15} fill="currentColor" className="segno-foto" aria-label="Preferita" />}{!usi.length && !x.tieni && <span className="libera">Non usata</span>}</button></li>; })}</ul></div></> : <Invito disegno="istantanea" titolo={g.l.length ? 'Nessuna foto così' : 'Ancora nessuna foto'}>{g.l.length ? 'Prova a togliere un filtro.' : 'Le foto che importi nei progetti compaiono qui. Quelle che importi da qui restano anche se non le usa nessuno.'}</Invito>}
      {g.nascoste > 0 && <p className="tenue">{tn(g.nascoste, 'Una foto è solo nel Diario, che è chiuso.', '{1} foto sono solo nel Diario, che è chiuso.')} <a href="#/diario">Aprilo</a></p>}
      <BarraScelta s={s} tutti={l.map((x) => x.id)}><button type="button" className="p piccolo primo" disabled={!scelte.length} onClick={() => { portaAlLotto(lette(scelte)); vai('/assistente/foto'); }}><Sparkles size={15} />Lavoraci insieme</button><button type="button" className="p piccolo" disabled={!scelte.length} onClick={() => void etichetta()}><Tags size={15} />Etichetta</button><button type="button" className="p piccolo" disabled={!libere.length} title={scelte.length && !libere.length ? t('Sono tutte usate da qualcosa') : undefined} onClick={() => void eliminaScelte()}><Trash2 size={15} />Elimina</button></BarraScelta>
      {una && <Dettaglio x={una} usi={g.usi.get(una.id) ?? []} tag={[...new Set(g.l.flatMap((y) => y.tag))].sort()} chiudi={() => { apri(null); if (id) vai('/libreria/foto', true); }} />}
    </>
  );
}

const TIPI: Record<Uso['tipo'], string> = { eliminata: 'Eliminata di recente', progetto: 'Progetto', diario: 'Pagina di diario', ricordo: 'Ricordo', luogo: 'Luogo', gioco: 'Gioco', 'ricordo-gioco': 'Ricordo di gioco', moodboard: 'Moodboard', libreria: 'Nella Libreria', versione: 'Versione precedente' };
function Dettaglio({ x, usi, tag, chiudi }: { x: VoceFoto; usi: readonly Uso[]; tag: readonly string[]; chiudi: () => void }): ReactElement {
  const [nome, setNome] = useState(x.nome), [descrizione, setD] = useState(x.descrizione), su = (y: Parameters<typeof annotaFoto>[1]): void => void annotaFoto(x.id, y).catch((e: unknown) => segnalaErrore(e));
  const scarica = async (): Promise<void> => { try { const r = await prendi('risorse', x.id); if (!r) return; const q = await salvaFile(r.blob, `${nomeFile(x.nome || 'foto')}.${{ 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif', 'image/gif': 'gif' }[r.mime] ?? 'jpg'}`); avvisa(`Salvato in ${q.dove}`); } catch (e) { segnalaErrore(e); } };
  const via = async (): Promise<void> => { if (!(await conferma({ titolo: 'Elimino questa foto?', testo: 'Sparisce dall’app per sempre. L’originale nella tua galleria non si tocca.', si: 'Elimina', pericolo: true }))) return; try { await togli('risorse', x.id); dimentica(x.id); chiudi(); avvisa('Foto eliminata'); } catch (e) { segnalaErrore(e); } };
  return (
    <Finestra titolo={x.nome || t('Foto')} nome="foto" ampia chiudi={chiudi} piede={<><button type="button" className="p vuoto" disabled={usi.length > 0} title={usi.length ? t('Qualcosa la usa: prima toglila da lì') : undefined} onClick={() => void via()}><Trash2 size={17} />Elimina</button><button type="button" className="p spinge" onClick={() => void scarica()}><Download size={17} />Scarica</button><button type="button" className="p primo" onClick={() => void daFoto(lette([x])).catch((e: unknown) => segnalaErrore(e))}>Crea una scena</button></>}>
      <div className="dettaglio-foto"><Foto id={x.id} alt={x.descrizione || x.nome} intera />
        <div className="colonna">
          <p className="minuto">{x.w} × {x.h}, {peso(x.byte)}{x.scatto ? `. ${t('Scattata il {1}', `${dataLunga(x.scatto.slice(0, 10))}${x.scatto[10] === 'T' ? `, ${x.scatto.slice(11)}` : ''}`)}` : `. ${t('Non dice quando è stata scattata')}`}</p>
          <Campo nome="Nome"><Testo value={nome} maxLength={120} onChange={(e) => setNome(e.target.value)} onBlur={() => su({ nome: nome.trim() })} /></Campo>
          <Campo nome="Descrizione"><Area value={descrizione} maxLength={600} onChange={(e) => setD(e.target.value)} onBlur={() => su({ descrizione: descrizione.trim() })} /></Campo>
          <CampoEtichette nome="Etichette" valori={x.tag} suggerite={tag} cambia={(v) => su({ tag: v })} />
          <Levetta nome="Preferita" attiva={x.preferita} cambia={(preferita) => su({ preferita })} /><Levetta nome="Tienila nella Libreria" spiega="Resta anche se nessun progetto la usa." attiva={x.tieni} cambia={(tieni) => su({ tieni })} />
          <div><h3 className="titoletto">Dove la usi</h3>{usi.length ? <ul className="usi">{usi.map((u) => <li key={u.tipo + u.id}><a href={`#${u.vai}`} onClick={chiudi}><span><strong className="taglia">{u.titolo}</strong><span className="minuto">{t(TIPI[u.tipo])}</span></span><ExternalLink size={15} /></a></li>)}</ul> : <p className="tenue">{x.tieni ? 'Da nessuna parte, per ora.' : 'Da nessuna parte: dopo un giorno l’app la elimina da sola, se non la tieni.'}</p>}</div>
        </div></div>
    </Finestra>
  );
}

/** Prendere foto già importate, da qualunque punto dell'app. */
export function DallaGalleria({ chiudi, dopo, una }: { chiudi: () => void; dopo: (l: FotoLetta[]) => void | Promise<void>; una?: boolean }): ReactElement {
  const g = useGalleria(), [f, set] = useState(FILTRO_FOTO), [scelte, setScelte] = useState<readonly Id[]>([]), l = g ? filtraFoto(g.l, g.usi, f) : [];
  const fine = (ids: readonly Id[]): void => { const v = ids.flatMap((id) => g!.l.find((x) => x.id === id) ?? []); chiudi(); void Promise.resolve(dopo(lette(v))).catch((e: unknown) => segnalaErrore(e)); };
  return (
    <Finestra titolo={una ? 'Scegli una foto' : 'Scegli tra le tue foto'} nome="galleria" ampia chiudi={chiudi} piede={una ? undefined : <><button type="button" className="p vuoto" onClick={chiudi}>Annulla</button><button type="button" className="p primo spinge" disabled={!scelte.length} onClick={() => fine(scelte)}>{scelte.length ? tn(scelte.length, 'Usa {1} foto', 'Usa {1} foto') : 'Usa'}</button></>}>
      {!g ? <Attesa /> : <><div className="attrezzi"><CercaFoto f={f} su={(x) => set((v) => ({ ...v, ...x }))} /><Filtri l={g.l} f={f} su={(x) => set((v) => ({ ...v, ...x }))} /></div>{l.length ? <ul className="galleria">{l.map((x) => { const n = scelte.indexOf(x.id); return <li key={x.id}><button type="button" aria-pressed={una ? undefined : n >= 0} aria-label={x.nome || t('Foto')} onClick={() => { if (una) fine([x.id]); else setScelte(n >= 0 ? scelte.filter((y) => y !== x.id) : [...scelte, x.id]); }}><Foto id={x.id} alt="" />{!una && <span className="spunta" aria-hidden="true">{n >= 0 ? n + 1 : ''}</span>}</button></li>; })}</ul> : <Invito disegno="istantanea" titolo={g.l.length ? 'Nessuna foto così' : 'Ancora nessuna foto'}>{g.l.length ? 'Prova a togliere un filtro.' : 'Importane qualcuna: la prossima volta le trovi qui.'}</Invito>}</>}
    </Finestra>
  );
}
