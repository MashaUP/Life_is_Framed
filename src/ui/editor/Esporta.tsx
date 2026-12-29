// Esportazione: si vede prima il risultato vero, ritaglio compreso, poi si salva o si condivide. Il lavoro lo fa «produci.ts»: chiudendo la finestra va avanti da solo.
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { Download, Pause, Play, Repeat, Share2, Star } from 'lucide-react';
import { metti } from '../../dati/db.ts';
import { risorseDi } from '../../dati/progetti.ts';
import { perEditor, quandoPronta } from '../../dati/risorse.ts';
import { disegnaPagina } from '../../disegno/pagina.ts';
import { formatiVideo, pesoVideo, tipoVideo, type FormatoVideo } from '../../esporta/esporta.ts';
import { immaginiDi } from '../../esporta/interattiva.ts';
import { disponi, scalaOriginale } from '../../esporta/rendi.ts';
import { haSalti, percorso, programma } from '../../esporta/sequenza.ts';
import { FOGLI, foglioPer, inPixel, PUNTI, STAMPA } from '../../esporta/stampa.ts';
import { comparse, haTempi } from '../../modelli/comparse.ts';
import { FORMATI_INSIEME, nelFormato } from '../../modelli/formati.ts';
import { statiDiversi } from '../../modelli/nascita.ts';
import { haMano } from '../../modelli/operazioni.ts';
import { PROFILI } from '../../modelli/profili.ts';
import { nuovoId } from '../../nucleo/id.ts';
import { linguaApp, t, tn } from '../../nucleo/lingue.ts';
import type { Foglio, Pagina, ProfiloEsportazione, Progetto, Stampa } from '../../nucleo/tipi.ts';
import { annota } from '../../servizi/diagnostica.ts';
import { condividiFile, puoCondividere } from '../../servizi/salva.ts';
import { avvisa, chiediTesto, segnalaErrore } from '../avvisi.tsx';
import { Campo, Colori, Cursore, Finestra, Levetta, peso, Scelte, Tendina, Testo } from '../comuni.tsx';
import { useLavori, type FileFatto } from '../lavori.ts';
import { conMovimento, usePreferenze, useLibreria, useStabile } from '../usa.ts';
import { Cinema } from './cinema.ts';
import { useTela } from './Esplora.tsx';
import { esporta, inFondo, paginaDi, partenza, sceneDi, type InCorso, type Scelte as Che } from './produci.ts';
import { type Cosa, type Rifai } from './rifai.ts';

/** Il lato lungo più grande che conviene a ogni filmato. */
const LATI: Record<'video' | 'gif' | 'fotogrammi', Record<string, string>> = { video: { '854': '854 pixel, veloce', '1280': '1280 pixel', '1920': '1920 pixel, pesante' }, gif: { '320': '320 pixel, leggera', '480': '480 pixel', '640': '640 pixel, pesante' }, fotogrammi: { '1280': '1280 pixel', '1920': '1920 pixel', '2560': '2560 pixel, pesanti' } };
/** Quelli che diventano più file insieme: non si possono passare a un'altra app in un colpo solo. */
const TANTI: ReadonlySet<Cosa> = new Set<Cosa>(['tutte', 'pannelli', 'fotogrammi', 'formati']);
const TIPO_FILE: Partial<Record<Cosa, [string, string]>> = { pdf: ['application/pdf', 'x.pdf'], interattiva: ['text/html', 'x.html'] };

export function Esporta({ progetto, indice, chiudi, rifai, passi }: { progetto: Progetto; indice: number; chiudi: () => void; /** Un'esportazione già fatta, da ripetere con le stesse scelte. */ rifai?: Rifai | null; /** Gli stati della scena nella cronologia: servono a raccontare com'è nata. */ passi: readonly Pagina[] }): ReactElement {
  const tavola = progetto.tipo === 'tavola', molte = progetto.pagine.length > 1, miei = useLibreria('profilo'), profili = [...PROFILI, ...miei.map((x) => ({ ...x.dati, id: x.id, nome: x.nome }))], { esporta: ultima } = usePreferenze();
  const [tutto, setTutto] = useState<Che>(() => partenza(progetto, indice, profili, passi, rifai)), [corso, setCorso] = useState<InCorso | null>(null), [pronto, setPronto] = useState<FileFatto[] | null>(null), x: Che = { ...tutto, progetto, indice, passi }, { cosa, prof, lati, ritmi, secondi, trasparente } = x;
  const cambia = (y: Partial<Che>): void => { setTutto((v) => ({ ...v, ...y })); setPronto(null); }, su = (y: Partial<ProfiloEsportazione>): void => cambia({ prof: { ...prof, ...y } }), lavoro = useLavori().find((l) => l.id === corso?.id);
  const p = paginaDi(x), d = useMemo(() => disponi(p, prof, scalaOriginale(p)), [p, prof]), [tipi, setTipi] = useState<readonly FormatoVideo[]>([]), scelto = tipi.find((y) => y.in === x.tipo) ?? tipi[0], video = 'VideoEncoder' in globalThis || !!tipoVideo(), nascita = cosa === 'nascita', film = cosa === 'video' || nascita ? 'video' : cosa === 'gif' || cosa === 'fotogrammi' ? cosa : null, bivi = haSalti(progetto.pagine), stati = useMemo(() => statiDiversi(passi, p).length, [passi, p]);
  const scene = !molte ? [p] : bivi && x.segui ? percorso(progetto.pagine) : progetto.pagine, girate = useMemo(() => (film ? sceneDi(x) : []), [progetto, indice, cosa, x.segui, x.fermi, x.disegna, secondi, passi]), // eslint-disable-line react-hooks/exhaustive-deps -- le altre scelte non cambiano le scene
    durata = nascita ? programma(girate).durata : molte ? programma(scene).durata : secondi, suoni = progetto.audio ?? [], carta = prof.stampa;

  const fai = async (condividi: boolean): Promise<void> => {
    const gia = condividi ? pronto?.[0] : undefined; if (gia) { await passa(gia); return; }
    setPronto(null); const c = esporta({ ...x, tipo: scelto?.in ?? null, dalVivo: scelto?.dalVivo ?? false }, !condividi); setCorso(c); const f = await c.fine; setCorso((v) => (v?.id === c.id ? null : v)); if (!f) return; setPronto(f); if (condividi) await passa(f[0]!);
  };
  /** Il browser lascia condividere solo subito dopo un tocco: se preparare il file ha richiesto troppo, basta toccare un'altra volta. */
  const passa = async (f: FileFatto): Promise<void> => { try { await condividiFile(f.blob, f.nome); } catch (e) { if ((e as Error).name === 'NotAllowedError') avvisa('Il file è pronto: tocca di nuovo «Condividi».', { dura: 7000 }); else segnalaErrore(e, 'Non sono riuscito a condividere.'); } };
  // Chiudendo la finestra il lavoro non si ferma: passa in una riga che dice a che punto è
  const via = (): void => { if (corso) inFondo(corso.id); chiudi(); };
  const salvaProfilo = async (): Promise<void> => { const n = await chiediTesto('Salva questo formato', `${prof.w || d.w} × ${prof.h || d.h}`); if (!n) return; const ora = Date.now(), id = nuovoId(); try { await metti('libreria', { id, tipo: 'profilo', nome: n, creato: ora, modificato: ora, dati: { ...prof, id, nome: n, personale: true } }); cambia({ prof: { ...prof, id, nome: n, personale: true } }); avvisa('Formato salvato'); } catch (e) { segnalaErrore(e); } };
  // Che cosa sa fare questo browser dipende dalla misura e dai suoni: si chiede ogni volta che cambiano
  useEffect(() => { if (film !== 'video') return; let vivo = true; void formatiVideo(nascita ? girate : scene, { lato: lati.video, secondi, suoni: !nascita && suoni.length > 0 }).then((l) => { if (vivo) setTipi(l); }).catch((e: unknown) => annota(e)); return () => { vivo = false; }; }, [film, nascita, lati.video, suoni.length, p.w, p.h]); // eslint-disable-line react-hooks/exhaustive-deps -- le scene contano solo per la misura
  const immagine = cosa === 'pagina' || cosa === 'tutte' || cosa === 'pannelli' || cosa === 'formati', primo = pronto?.[0], unaSola = cosa === 'pagina' || cosa === 'pannelli', [tipoMime, nomeProva] = TIPO_FILE[cosa] ?? (film === 'video' ? [`video/${scelto?.in ?? 'mp4'}`, `x.${scelto?.in ?? 'mp4'}`] : ['image/png', 'x.png']), niente = (cosa === 'formati' && !x.formati.length) || (nascita && stati < 2);
  const voci: { v: Cosa; nome: string }[] = [{ v: 'pagina', nome: molte ? 'Questa pagina' : 'Immagine' }, ...(molte ? [{ v: 'tutte' as const, nome: 'Tutte' }] : []), { v: 'formati', nome: 'Più formati' }, { v: 'pdf', nome: 'PDF' }, ...(molte ? [{ v: 'foglio' as const, nome: 'Storyboard' }] : []), ...(tavola ? [{ v: 'pannelli' as const, nome: 'Vignette' }] : []), ...(video ? [{ v: 'video' as const, nome: 'Video' }] : []), { v: 'gif', nome: 'GIF' }, { v: 'fotogrammi', nome: 'Fotogrammi' }, ...(video ? [{ v: 'nascita' as const, nome: 'Com’è nata' }] : []), ...(molte ? [{ v: 'interattiva' as const, nome: 'Storia da aprire' }] : [])];
  return (
    <Finestra titolo="Esporta" ampia nome="esporta" chiudi={via} piede={corso ? <><div style={{ flex: 1 }}><div className="barra-avanti"><i style={{ width: `${((lavoro?.fatto ?? 0) / Math.max(1, lavoro?.tot ?? 1)) * 100}%` }} /></div><p className="minuto" style={{ marginTop: 6 }}>{film === 'video' ? (scelto?.dalVivo ? `Registro il video: ${Math.round(lavoro?.fatto ?? 0)} di ${Math.round(lavoro?.tot ?? 0)} secondi. Lascia l’app aperta.` : `Preparo il video: ${Math.round(lavoro?.fatto ?? 0)} di ${Math.round(lavoro?.tot ?? 0)} secondi`) : film ? ((lavoro?.fatto ?? 0) >= (lavoro?.tot ?? 1) ? 'Metto tutto nel file…' : `Fotogramma ${lavoro?.fatto ?? 0} di ${lavoro?.tot ?? 0}`) : (lavoro?.tot ?? 1) > 1 ? `${lavoro?.fatto ?? 0} di ${lavoro?.tot ?? 0}` : 'Preparo l’immagine…'}</p></div><button type="button" className="p" onClick={() => lavoro?.ferma()}>Ferma</button><button type="button" className="p primo" onClick={via}>Continua a lavorare</button></>
      : <>{ultima && !rifai && <button type="button" className="p vuoto" title="Le scelte della tua ultima esportazione" onClick={() => cambia(partenza(progetto, indice, profili, passi, null, true))}><Repeat size={16} />Come l’ultima volta</button>}{puoCondividere(new Blob(['x'], { type: tipoMime }), nomeProva) && !TANTI.has(cosa) && <button type="button" className="p" disabled={niente} onClick={() => void fai(true)}><Share2 size={17} />Condividi</button>}<button type="button" className="p primo" disabled={niente} onClick={() => void fai(false)}><Download size={17} />{pronto ? 'Esporta di nuovo' : 'Esporta'}</button></>}>
      <div className="esporta">
        <div className="vista-finale">{primo && (cosa === 'gif' || film === 'video') ? <VistaFilmato blob={primo.blob} /> : nascita && stati < 2 ? <p className="tenue">Qui non ci sono ancora passi da raccontare: cambia qualcosa nella scena e torna.</p> : film ? <VistaAnimata progetto={progetto} scene={girate} secondi={molte || nascita ? null : secondi} /> : cosa === 'formati' ? <VistaFormati p={p} scelti={x.formati} cambia={(formati) => cambia({ formati })} /> : <VistaFinale p={p} prof={cosa === 'interattiva' || cosa === 'foglio' ? PROFILI[0]! : prof} trasparente={trasparente && prof.formato === 'png' && immagine} />}
          <p className="minuto">{cosa === 'formati' ? tn(x.formati.length, 'Un file', '{1} file') : immagine || cosa === 'pdf' ? <>{d.w} × {d.h} pixel{carta && `, ${centimetri(foglioPer(carta.foglio, p))}`}{d.tagliata > 0.005 ? <strong> · fuori il {Math.round(d.tagliata * 100)}% della pagina</strong> : ''}</> : film === 'video' ? `Circa ${Math.round(durata)} secondi, al massimo ${peso(pesoVideo(nascita ? girate : scene, { lato: lati.video, secondi, suoni: !nascita && suoni.length > 0 }))}` : cosa === 'gif' ? `Circa ${Math.round(durata)} secondi, ${Math.round(durata * ritmi.gif)} fotogrammi` : cosa === 'fotogrammi' ? `${Math.round(durata * ritmi.fotogrammi)} immagini in un file ZIP` : cosa === 'interattiva' ? `${immaginiDi(progetto.pagine)} immagini in una pagina, circa ${peso(immaginiDi(progetto.pagine) * 380_000)}` : `${progetto.pagine.length} scene in un’unica immagine`}</p>
          {primo && <p className={`esito${primo.mancano || primo.ridotta ? ' occhio' : ''}`} role="status">{primo.dove ? `Salvato in ${primo.dove}: ` : ''}{primo.nome}, {peso(pronto!.reduce((s, y) => s + y.blob.size, 0))}{primo.ridotta ? `. Questo dispositivo non regge la misura piena: ${primo.w ? `l’immagine è ${primo.w} × ${primo.h}` : 'le immagini sono più piccole del previsto'}.` : ''}{primo.mancano ? '. Attenzione: qui manca almeno una foto o un suono, che non è più su questo dispositivo.' : ''}</p>}</div>
        <div className="colonna">
          <Scelte capo etichetta="Cosa esportare" valore={cosa} cambia={(v) => cambia({ cosa: v })} voci={voci} />
          {cosa === 'formati' && <p className="tenue">Un file per ogni formato, con il soggetto al centro. Le scritte vicine al bordo si spostano: guarda ogni anteprima prima di esportare.</p>}
          {immagine && cosa !== 'formati' && <><Campo nome="Formato"><Tendina valore={prof.id} voci={[...profili.map((y) => ({ v: y.id, nome: y.w && !y.stampa ? `${y.nome} (${y.w}×${y.h})` : y.nome, gruppo: y.personale ? 'I tuoi' : 'Pronti' })), { v: 'misura', nome: 'Misura tua…', gruppo: 'Pronti' }, ...FOGLIE.map((f) => ({ v: `stampa-${f}`, nome: FOGLI[f].nome, gruppo: 'Per la stampa' }))]} cambia={(id) => { const y = id.startsWith('stampa-') ? daStampa(id.slice(7) as Foglio) : profili.find((q) => q.id === id); cambia({ prof: y ? { ...y, qualita: prof.qualita, ...(y.personale ? { qualita: y.qualita } : {}) } : { ...prof, id: 'misura', nome: 'Misura tua', w: d.w, h: d.h, adatta: 'contieni', personale: false } }); }} /></Campo>
            {prof.id === 'misura' && <div className="due"><Campo nome="Larghezza"><input className="testo" type="number" min={16} max={12000} value={prof.w || ''} onChange={(e) => su({ w: Math.max(0, Math.min(12000, Math.round(Number(e.target.value)))) })} /></Campo><Campo nome="Altezza"><input className="testo" type="number" min={16} max={12000} value={prof.h || ''} onChange={(e) => su({ h: Math.max(0, Math.min(12000, Math.round(Number(e.target.value)))) })} /></Campo></div>}
            {carta && <Carta s={carta} colore={prof.colore} cambia={(s) => su({ stampa: { ...carta, ...s } })} cambiaColore={(colore) => su({ colore })} />}
            {prof.adatta !== 'originale' && <Scelte etichetta="Se le proporzioni sono diverse" valore={prof.adatta} cambia={(adatta) => su({ adatta })} voci={[{ v: 'contieni', nome: 'Tutta la pagina' }, { v: 'riempi', nome: 'Riempi e ritaglia' }]} />}
            {!carta && prof.adatta === 'contieni' && Math.abs(d.w / d.h - p.w / p.h) > 0.01 && <Colori nome="Colore dei bordi" valore={prof.colore} cambia={(colore) => su({ colore })} />}</>}
          {immagine && <><Scelte etichetta="Tipo di file" valore={prof.formato === 'png' ? 'png' : 'jpeg'} cambia={(formato) => su({ formato })} voci={[{ v: 'jpeg', nome: 'JPEG, più leggero' }, { v: 'png', nome: 'PNG, senza perdite' }]} />
            {prof.formato === 'png' ? <Levetta nome="Sfondo trasparente" spiega="Resta solo ciò che c’è sulla pagina" attiva={trasparente} cambia={(v) => cambia({ trasparente: v })} /> : <Cursore nome="Qualità" valore={prof.qualita} min={40} max={100} base={92} cambia={(qualita) => su({ qualita })} />}</>}
          {cosa === 'pdf' && <><p className="tenue">Un PDF con {progetto.pagine.length === 1 ? 'la pagina' : `${progetto.pagine.length} pagine`}, adatto anche alla stampa.</p>
            <Campo nome="Foglio"><Tendina valore={carta?.foglio ?? ''} voci={[{ v: '', nome: 'Grande come la pagina' }, ...FOGLIE.map((f) => ({ v: f, nome: FOGLI[f].nome }))]} cambia={(v) => cambia({ prof: v ? { ...prof, ...daStampa(v as Foglio), qualita: prof.qualita, ...(carta ? { stampa: { ...carta, foglio: v as Foglio } } : {}) } : { ...PROFILI[0]!, qualita: prof.qualita } })} /></Campo>
            {carta && <><Carta s={carta} colore={prof.colore} cambia={(s) => su({ stampa: { ...carta, ...s } })} cambiaColore={(colore) => su({ colore })} /><Scelte etichetta="Se le proporzioni sono diverse" valore={prof.adatta === 'riempi' ? 'riempi' : 'contieni'} cambia={(adatta) => su({ adatta })} voci={[{ v: 'contieni', nome: 'Tutta la pagina' }, { v: 'riempi', nome: 'Riempi e ritaglia' }]} /></>}</>}
          {cosa === 'foglio' && <><p className="tenue">Tutte le scene su un foglio, con numero e nome.</p>{progetto.pagine.some((q) => q.note.trim()) && <Levetta nome="Scrivi anche le note" spiega="Quelle che hai aggiunto alle scene" attiva={x.conNote} cambia={(v) => cambia({ conNote: v })} />}</>}
          {cosa === 'interattiva' && <><p className="tenue">Un file solo, da aprire in qualunque browser anche senza rete: chi lo riceve tocca per andare avanti e sceglie dove la storia si divide. Le scene sono ferme e senza suoni.</p><p className="nota-info"><span>Chi riceve il file può tirarne fuori le foto. Mandalo solo a chi daresti anche quelle.</span></p></>}
          {nascita && <p className="tenue">{stati < 2 ? '' : `La scena si rifà davanti a chi guarda: ${stati} passi, dalla foto alla fine. Dopo aver chiuso il progetto restano gli ultimi 40.`}</p>}
          {film && <>{!nascita && <p className="tenue">{cosa === 'video' ? <>{suoni.length ? 'Il video riprende le scene con animazioni, passaggi e suoni.' : 'Il video riprende le scene con le animazioni e i passaggi.'}</> : cosa === 'gif' ? 'Si muove da sola in chat e nei blog. Non ha suoni e pesa più di un video: meglio corta e piccola.' : 'Ogni istante come immagine, per montarlo con un altro programma.'}</p>}
            {film === 'video' && <p className="tenue">{scelto?.dalVivo ? 'Questo browser lo registra in tempo reale: lascia l’app aperta davanti.' : 'Mentre si prepara puoi chiudere questa finestra e continuare a lavorare.'}</p>}
            {!nascita && <button type="button" className="p piccolo" onClick={() => { via(); document.dispatchEvent(new Event('lif:montaggio')); }}>Tempi, camera e suoni</button>}
            {girate.some(haMano) && <Levetta nome="Disegni vivi" spiega="Contorni, frecce, tasti e adesivi tremano appena, come rifatti a mano a ogni istante" attiva={girate.some((q) => !q.fermi)} cambia={(v) => cambia({ fermi: !v })} />}
            {!nascita && scene.some((q) => !haTempi(q) && comparse(q).some((v) => v.tipo !== 'overlay')) && <Levetta nome="Si disegna da sola" spiega="Prima il contorno, poi le linee dentro, il nome, i tasti e il resto" attiva={x.disegna} cambia={(v) => cambia({ disegna: v })} />}
            {!molte && !nascita && <Cursore nome="Durata" valore={secondi} min={1} max={20} unita=" s" cambia={(v) => cambia({ secondi: v })} />}
            <Campo nome="Lato lungo"><Tendina valore={String(lati[film])} voci={LATI[film]} cambia={(v) => cambia({ lati: { ...lati, [film]: Number(v) } })} /></Campo>
            {film === 'video' && tipi.length > 1 && scelto && <Scelte etichetta="Tipo di file" valore={scelto.in} cambia={(v) => cambia({ tipo: v })} voci={tipi.map((y) => ({ v: y.in, nome: y.in === 'webm' ? 'WebM, per il web' : y.raro ? 'MP4, per browser e VLC' : 'MP4, si apre ovunque' }))} />}
            {cosa === 'gif' && <Scelte etichetta="Fluidità" valore={String(ritmi.gif)} cambia={(v) => cambia({ ritmi: { ...ritmi, gif: Number(v) } })} voci={[{ v: '6', nome: 'A scatti' }, { v: '10', nome: 'Normale' }, { v: '20', nome: 'Fluida' }]} />}
            {cosa === 'fotogrammi' && <><Campo nome="Fotogrammi al secondo"><Tendina valore={String(ritmi.fotogrammi)} voci={[1, 5, 12, 24, 25, 30].map((v) => ({ v: String(v), nome: String(v) }))} cambia={(v) => cambia({ ritmi: { ...ritmi, fotogrammi: Number(v) } })} /></Campo><Scelte etichetta="Tipo di file" valore={x.tipoFoto} cambia={(v) => cambia({ tipoFoto: v })} voci={[{ v: 'jpeg', nome: 'JPEG, più leggero' }, { v: 'png', nome: 'PNG, senza perdite' }]} /></>}
            {molte && bivi && !nascita && <Levetta nome="Segui le scelte evidenziate" spiega="Altrimenti si riprendono tutte le scene, una dopo l’altra" attiva={x.segui} cambia={(v) => cambia({ segui: v })} />}
            {cosa === 'gif' && durata > 25 && <p className="tenue" role="status">È lunga: potrebbe superare i 50 MB. Per le storie intere conviene il video.</p>}
            {cosa === 'fotogrammi' && durata * ritmi.fotogrammi > 900 && <p className="tenue" role="status">Sono tante immagini: servono parecchio spazio e qualche minuto. Con meno fotogrammi al secondo si fa prima.</p>}</>}
          <Campo nome="Nome del file"><Testo value={x.nome} maxLength={80} onChange={(e) => cambia({ nome: e.target.value })} /></Campo>
          {unaSola && !prof.personale && <button type="button" className="p piccolo" onClick={() => void salvaProfilo()}><Star size={15} />Salva questo formato</button>}
        </div>
      </div>
    </Finestra>
  );
}

/** Ogni formato con la sua anteprima: si vede prima se una scritta finisce fuori. */
function VistaFormati({ p, scelti, cambia }: { p: Pagina; scelti: readonly string[]; cambia: (v: string[]) => void }): ReactElement {
  return <ul className="vista-formati">{FORMATI_INSIEME.map((f) => { const si = scelti.includes(f.v); return <li key={f.v}><button type="button" aria-pressed={si} aria-label={t('Formato «{1}»', f.nome)} onClick={() => cambia(si ? scelti.filter((v) => v !== f.v) : FORMATI_INSIEME.filter((y) => y.v === f.v || scelti.includes(y.v)).map((y) => y.v))}><UnFormato p={p} v={f.v} /><span>{f.nome}</span></button></li>; })}</ul>;
}
function UnFormato({ p, v }: { p: Pagina; v: string }): ReactElement {
  const q = useMemo(() => nelFormato(p, v), [p, v]), [tela, fai] = useTela((g, w, h) => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); disegnaPagina(g, q, { k: w / q.w, risorse: perEditor, finale: true }); });
  useEffect(() => { for (const id of risorseDi([q]).immagini) perEditor.immagine(id); fai(); }, [q, fai]);
  return <canvas ref={tela} aria-hidden="true" style={{ aspectRatio: `${q.w} / ${q.h}` }} />;
}

const FOGLIE = Object.keys(FOGLI) as Foglio[];
const daStampa = (f: Foglio): ProfiloEsportazione => { const [w, h] = FOGLI[f].mm; return { id: `stampa-${f}`, nome: FOGLI[f].nome, w: inPixel(w, STAMPA.punti), h: inPixel(h, STAMPA.punti), adatta: 'contieni', colore: '#ffffff', formato: 'jpeg', qualita: 95, personale: false, stampa: { ...STAMPA, foglio: f } }; };
const centimetri = (m: { w: number; h: number }): string => `${[m.w, m.h].map((x) => (x / 10).toLocaleString(linguaApp(), { maximumFractionDigits: 1 })).join(' × ')} cm`;
/** Ciò che cambia quando il file finisce su un foglio vero. */
function Carta({ s, colore, cambia, cambiaColore }: { s: Stampa; colore: string; cambia: (x: Partial<Stampa>) => void; cambiaColore: (c: string) => void }): ReactElement {
  return <><div className="due"><Campo nome="Punti per pollice"><Tendina valore={String(s.punti)} voci={PUNTI.map((n) => ({ v: String(n), nome: n === 300 ? '300, stampa' : n === 200 ? '200' : '150, leggero' }))} cambia={(v) => cambia({ punti: Number(v) })} /></Campo><Cursore nome="Margine" valore={s.margine} min={0} max={30} base={5} unita=" mm" cambia={(margine) => cambia({ margine })} /></div><Colori nome="Colore del margine" valore={colore} cambia={cambiaColore} /></>;
}

/** Il filmato appena fatto, com'è nel file. */
function VistaFilmato({ blob }: { blob: Blob }): ReactElement {
  const [u, set] = useState<string | null>(null);
  useEffect(() => { const x = URL.createObjectURL(blob); set(x); return () => { setTimeout(() => URL.revokeObjectURL(x), 4000); /* il lettore potrebbe ancora leggere */ }; }, [blob]);
  return !u ? <span /> : blob.type.startsWith('video/') ? <video src={u} controls loop playsInline aria-label="Il video esportato" /> : <img src={u} alt="La GIF esportata" />;
}

/** Il filmato come verrà, in moto e senza suoni. Una scena sola ricomincia da capo dopo un momento. */
function VistaAnimata({ progetto, scene, secondi }: { progetto: Progetto; scene: readonly Pagina[]; /** Quanto dura una scena sola. */ secondi: number | null }): ReactElement {
  const pagine = useMemo(() => (secondi ? scene.map((q) => ({ ...q, durata: secondi })) : [...scene]), [scene, secondi]), p = pagine[0]!, [, gira] = useState(0), dillo = useStabile(() => gira((x) => x + 1)), [c] = useState(() => new Cinema({ ...progetto, pagine, audio: [] }, { bivi: false, giro: true, cambiato: dillo })), [tela, fai] = useTela((g, w, h) => c.disegna(g, w, h));
  // Con le animazioni ridotte resta ferma, su un istante in cui è già comparso tutto: l'inizio sarebbe la foto da sola
  const daCapo = useRef(false); useEffect(() => { daCapo.current = !conMovimento(); c.aggiorna({ ...progetto, pagine, audio: [] }); c.vai(daCapo.current ? pagine[0]!.durata * 0.7 : 0); fai(); }, [c, progetto, pagine, fai]);
  useEffect(() => {
    if (conMovimento()) c.parti(); let id = 0, u = performance.now(), fine = 0;
    const giro = (n: number): void => { const dt = n - u; if (dt > 32) { u = n; if (c.suona && !document.hidden) { c.passo(Math.min(0.2, dt / 1000)); if (c.finita) { fine ||= n; if (n - fine > 1100) { fine = 0; c.vai(0); } } fai(); } } id = requestAnimationFrame(giro); }; id = requestAnimationFrame(giro);
    return () => { cancelAnimationFrame(id); c.chiudi(); };
  }, [c, fai]);
  const r = p.w / p.h, w = Math.round(Math.min(480, 420 * r));
  return <div className="vista-animata"><canvas ref={tela} role="img" aria-label="Anteprima del filmato" style={{ width: w, aspectRatio: `${p.w} / ${p.h}` }} /><button type="button" className="pi mini" aria-label={c.suona ? 'Ferma l’anteprima' : 'Riproduci l’anteprima'} title={c.suona ? 'Ferma l’anteprima' : 'Riproduci l’anteprima'} onClick={() => { if (c.suona) { c.ferma(); return; } if (daCapo.current) { daCapo.current = false; c.vai(0); } c.parti(); }}>{c.suona ? <Pause size={16} /> : <Play size={16} />}</button></div>;
}

/** Anteprima fedele: stessa composizione del file, solo più piccola. Quando si ritaglia, si vede anche cosa resta fuori. */
function VistaFinale({ p, prof, trasparente }: { p: Pagina; prof: ProfiloEsportazione; trasparente: boolean }): ReactElement {
  const r = useRef<HTMLCanvasElement>(null), [n, rifai] = useState(0), d = disponi(p, prof, scalaOriginale(p));
  useEffect(() => quandoPronta(() => rifai((x) => x + 1)), []);
  useEffect(() => {
    const t = r.current; if (!t) return; for (const id of risorseDi([p]).immagini) perEditor.immagine(id);
    const q = Math.min(2, devicePixelRatio || 1), taglia = d.tagliata > 0.005 && !d.bordo, W = taglia ? Math.max(d.w, p.w * d.k) : d.w, H = taglia ? Math.max(d.h, p.h * d.k) : d.h, z = Math.min((480 * q) / W, (420 * q) / H), g = t.getContext('2d')!, ox = (W - d.w) / 2, oy = (H - d.h) / 2;
    t.width = Math.max(1, Math.round(W * z)); t.height = Math.max(1, Math.round(H * z)); t.style.width = `${t.width / q}px`;
    if (!trasparente && !taglia) { g.fillStyle = prof.colore; g.fillRect(0, 0, t.width, t.height); }
    g.save(); if (d.bordo) { g.beginPath(); g.rect(d.bordo * z, d.bordo * z, (d.w - 2 * d.bordo) * z, (d.h - 2 * d.bordo) * z); g.clip(); } g.translate(Math.round((d.x + ox) * z), Math.round((d.y + oy) * z)); disegnaPagina(g, p, { k: d.k * z, risorse: perEditor, finale: true, senzaSfondo: trasparente }); g.restore();
    if (taglia) { g.fillStyle = 'rgba(9,13,28,.74)'; g.beginPath(); g.rect(0, 0, t.width, t.height); g.rect(ox * z, oy * z, d.w * z, d.h * z); g.fill('evenodd'); g.strokeStyle = '#ffb98a'; g.lineWidth = 2 * q; g.strokeRect(ox * z, oy * z, d.w * z, d.h * z); }
  }, [p, prof, trasparente, n]); // eslint-disable-line react-hooks/exhaustive-deps -- «d» dipende solo da pagina e profilo
  return <div className={trasparente ? 'scacchi' : undefined}><canvas ref={r} role="img" aria-label="Anteprima di ciò che verrà esportato" /></div>;
}
