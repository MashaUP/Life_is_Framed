// Esportazione: si vede prima il risultato vero, ritaglio compreso, poi si salva o si condivide.
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { Download, Pause, Play, Share2, Star } from 'lucide-react';
import { nomeFile } from '../../dati/backup.ts';
import { metti } from '../../dati/db.ts';
import { segnaEsportazione } from '../../dati/esportazioni.ts';
import { risorseDi } from '../../dati/progetti.ts';
import { perEditor, quandoPronta } from '../../dati/risorse.ts';
import { creaZip } from '../../dati/zip.ts';
import { disegnaPagina } from '../../disegno/pagina.ts';
import { esportaFotogrammi, esportaGif, esportaImmagine, esportaPannelli, esportaPdf, esportaVideo, foglioStoria, formatiVideo, pesoVideo, tipoVideo, type FormatoVideo, type Note } from '../../esporta/esporta.ts';
import { disponi, scalaOriginale } from '../../esporta/rendi.ts';
import { haSalti, percorso, programma } from '../../esporta/sequenza.ts';
import { FOGLI, foglioPer, inPixel, PUNTI, STAMPA } from '../../esporta/stampa.ts';
import { comparse, haTempi, perFilmato } from '../../modelli/comparse.ts';
import { haMano } from '../../modelli/operazioni.ts';
import { PROFILI } from '../../modelli/profili.ts';
import { nuovoId } from '../../nucleo/id.ts';
import { linguaApp } from '../../nucleo/lingue.ts';
import type { Foglio, Pagina, ProfiloEsportazione, Progetto, Stampa } from '../../nucleo/tipi.ts';
import { annota } from '../../servizi/diagnostica.ts';
import { segnala } from '../assistente/eventi.ts';
import { condividiFile, puoCondividere, salvaFile } from '../../servizi/salva.ts';
import { nativo } from '../../servizi/piattaforma.ts';
import { avvisa, chiediTesto, conferma, segnalaErrore } from '../avvisi.tsx';
import { Campo, Colori, Cursore, Finestra, Levetta, peso, Scelte, Tendina, Testo } from '../comuni.tsx';
import { cambiaPreferenze, conMovimento, preferenze, useLibreria, useStabile } from '../usa.ts';
import { Cinema } from './cinema.ts';
import { useTela } from './Esplora.tsx';
import { CHE, type Cosa, type Rifai } from './rifai.ts';

/** Il lato lungo più grande che conviene a ogni filmato. */
const LATI: Record<'video' | 'gif' | 'fotogrammi', Record<string, string>> = { video: { '854': '854 pixel, veloce', '1280': '1280 pixel', '1920': '1920 pixel, pesante' }, gif: { '320': '320 pixel, leggera', '480': '480 pixel', '640': '640 pixel, pesante' }, fotogrammi: { '1280': '1280 pixel', '1920': '1920 pixel', '2560': '2560 pixel, pesanti' } };

export function Esporta({ progetto, indice, chiudi, rifai }: { progetto: Progetto; indice: number; chiudi: () => void; /** Un'esportazione già fatta, da ripetere con le stesse scelte. */ rifai?: Rifai | null }): ReactElement {
  const tavola = progetto.tipo === 'tavola', molte = progetto.pagine.length > 1, miei = useLibreria('profilo'), profili = [...PROFILI, ...miei.map((x) => ({ ...x.dati, id: x.id, nome: x.nome }))];
  const [cosa, setCosa] = useState<Cosa>(() => (rifai && CHE.includes(rifai.cosa) && (molte || (rifai.cosa !== 'tutte' && rifai.cosa !== 'foglio')) && (tavola || rifai.cosa !== 'pannelli') ? rifai.cosa : 'pagina')), [prof, setProf] = useState<ProfiloEsportazione>(() => { if (rifai?.prof) return rifai.prof; const b = profili.find((x) => x.id === progetto.profilo) ?? profili.find((x) => x.id === preferenze().profilo) ?? PROFILI[0]!; return { ...b, qualita: b.personale ? b.qualita : preferenze().qualita }; });
  const [nome, setNome] = useState(progetto.titolo), [trasparente, setTr] = useState(false), [avanti, setAvanti] = useState<{ fatto: number; tot: number } | null>(null), [pronto, setPronto] = useState<{ blob: Blob; nome: string; dove: string; w?: number; h?: number; ridotta?: boolean; mancano: number }[] | null>(null), ferma = useRef<AbortController | null>(null), [lati, setLati] = useState({ video: 1280, gif: 480, fotogrammi: 1920 }), [ritmi, setRitmi] = useState({ gif: 10, fotogrammi: 24 }), [tipoFoto, setTipoFoto] = useState<'jpeg' | 'png'>('jpeg'), [secondi, setSecondi] = useState(() => { const q = progetto.pagine[indice] ?? progetto.pagine[0]!; return q.camera || haTempi(q) || q.elementi.some((e) => e.tipo === 'foto' && e.cambio) ? Math.max(1, Math.min(20, Math.round(q.durata))) : 6; /* una scena già montata dura quanto si è deciso nel montaggio */ }), [conNote, setConNote] = useState(true), [segui, setSegui] = useState(true), [fermi, setFermi] = useState<boolean | null>(null), [disegna, setDisegna] = useState(!molte);
  const p = progetto.pagine[indice] ?? progetto.pagine[0]!, d = useMemo(() => disponi(p, prof, scalaOriginale(p)), [p, prof]), su = (x: Partial<ProfiloEsportazione>): void => { setProf({ ...prof, ...x }); setPronto(null); };
  const [tipi, setTipi] = useState<readonly FormatoVideo[]>([]), [tipo, setTipo] = useState<FormatoVideo['in'] | null>(null), scelto = tipi.find((x) => x.in === tipo) ?? tipi[0], video = 'VideoEncoder' in globalThis || !!tipoVideo(), film = cosa === 'video' || cosa === 'gif' || cosa === 'fotogrammi' ? cosa : null, bivi = haSalti(progetto.pagine), scene = !molte ? [p] : bivi && segui ? percorso(progetto.pagine) : progetto.pagine, girate = useMemo(() => perFilmato(scene, { fermi, disegna, ...(molte ? {} : { durata: secondi }) }), [progetto, indice, segui, fermi, disegna, secondi]), // eslint-disable-line react-hooks/exhaustive-deps -- «scene» si ricava da queste
    durata = molte ? programma(scene).durata : secondi, suoni = progetto.audio ?? [], carta = prof.stampa, ext = prof.formato === 'png' ? 'png' : 'jpg', base = nomeFile(nome || 'Life is Framed');

  const produci = async (): Promise<({ blob: Blob; nome: string; w?: number; h?: number } & Note)[]> => {
    const note: Note = { ridotta: false, mancano: 0 };
    // Tra una pagina e l'altra si guarda se è stato premuto «Ferma»; il video ci pensa da sé
    const segno = (fatto: number, tot: number): void => setAvanti({ fatto, tot }), passo = (fatto: number, tot: number): void => { ferma.current?.signal.throwIfAborted(); segno(fatto, tot); };
    switch (cosa) {
      case 'pagina': { const r = await esportaImmagine(p, prof, trasparente); return [{ blob: r.blob, nome: `${base}${molte ? `_${String(indice + 1).padStart(2, '0')}` : ''}.${ext}`, w: r.w, h: r.h, ridotta: r.resa.ridotta, mancano: r.resa.mancano.length }]; }
      case 'tutte': { const f: ({ blob: Blob; nome: string } & Note)[] = []; for (const [i, q] of progetto.pagine.entries()) { const r = await esportaImmagine(q, prof, trasparente); f.push({ blob: r.blob, nome: `${base}_${String(i + 1).padStart(2, '0')}.${ext}`, ridotta: r.resa.ridotta, mancano: r.resa.mancano.length }); passo(i + 1, progetto.pagine.length); } return impacca(f); }
      case 'pdf': return [{ blob: await esportaPdf(progetto.pagine, prof, progetto.titolo, passo, note), nome: `${base}.pdf`, ...note }];
      case 'foglio': return [{ blob: await foglioStoria(progetto.pagine, progetto.titolo, conNote, passo, note), nome: `${base}_storyboard.png`, ...note }];
      case 'pannelli': return impacca((await esportaPannelli(p, prof, note)).map((x) => ({ blob: x.blob, nome: `${base}_${x.nome}.${ext}`, ...note })));
      case 'video': { const r = await esportaVideo(girate, { lato: lati.video, secondi, audio: suoni, tipo: scelto?.in, avanti: segno, ferma: ferma.current!.signal, note, intoppo: annota }); return [{ blob: r.blob, nome: `${base}.${r.estensione}`, ...note }]; }
      case 'gif': return [{ blob: await esportaGif(girate, { lato: lati.gif, secondi, fps: ritmi.gif, avanti: segno, ferma: ferma.current!.signal, note }), nome: `${base}.gif`, ...note }];
      case 'fotogrammi': { const f = await esportaFotogrammi(girate, { lato: lati.fotogrammi, secondi, fps: ritmi.fotogrammi, formato: tipoFoto, avanti: segno, ferma: ferma.current!.signal, note }); return [{ blob: await zip(f.map((x) => ({ blob: x.blob, nome: `${base}_${x.nome}.${tipoFoto === 'png' ? 'png' : 'jpg'}` }))), nome: `${base}_fotogrammi.zip`, ...note }]; }
    }
  };
  const zip = async (f: readonly { blob: Blob; nome: string }[]): Promise<Blob> => new Blob(creaZip(await Promise.all(f.map(async (x) => ({ nome: x.nome, dati: new Uint8Array(await x.blob.arrayBuffer()) })))) as BlobPart[], { type: 'application/zip' });
  /** Nel browser più immagini diventano un solo ZIP; sul telefono vanno tutte in galleria. */
  const impacca = async <T extends { blob: Blob; nome: string } & Note>(f: T[]): Promise<({ blob: Blob; nome: string } & Note)[]> => { if (nativo || f.length < 2) return f; return [{ blob: await zip(f), nome: `${base}.zip`, ridotta: f.some((x) => x.ridotta), mancano: Math.max(...f.map((x) => x.mancano)) }]; };
  const esporta = async (condividi: boolean): Promise<void> => {
    const gia = condividi ? pronto?.[0] : undefined, fine = new AbortController(); ferma.current = fine; setAvanti({ fatto: 0, tot: 1 }); if (!gia) setPronto(null);
    try {
      const f = gia ? pronto! : await produci(); let dove = ''; fine.signal.throwIfAborted();
      // Un file senza una foto non si salva di nascosto: prima lo si dice, e decide chi esporta
      if (!gia && f.some((x) => x.mancano)) { setAvanti(null); if (!(await conferma({ titolo: 'Nel file manca qualcosa', testo: 'Una foto, una selezione o un suono di questo progetto non è più su questo dispositivo: il file uscirebbe senza. Se ce l’hai ancora, aggiungila di nuovo e poi esporta.', si: 'Salva lo stesso', no: 'Non salvare' }))) return; }
      if (condividi) {
        // Il browser lascia condividere solo subito dopo un tocco: se preparare il file ha richiesto troppo, basta toccare un'altra volta
        try { await condividiFile(f[0]!.blob, f[0]!.nome); } catch (e) { if ((e as Error).name !== 'NotAllowedError') throw e; avvisa('Il file è pronto: tocca di nuovo «Condividi».', { dura: 7000 }); }
        if (gia) return;
      } else for (const x of f) dove = (await salvaFile(x.blob, x.nome)).dove;
      cambiaPreferenze({ profilo: prof.personale || PROFILI.some((x) => x.id === prof.id) ? prof.id : preferenze().profilo, qualita: prof.qualita });
      setPronto(f.map((x) => ({ ...x, dove }))); if (!condividi) avvisa(`Salvato in ${dove}`); segnala('esportato', { progettoId: progetto.id });
      void segnaEsportazione({ progettoId: progetto.id, titolo: progetto.titolo, nome: f[0]!.nome, cosa, w: f[0]!.w ?? (cosa === 'pdf' ? d.w : 0), h: f[0]!.h ?? (cosa === 'pdf' ? d.h : 0), byte: f.reduce((s, x) => s + x.blob.size, 0), dove, prof: cosa === 'pagina' || cosa === 'tutte' || cosa === 'pdf' || cosa === 'pannelli' ? prof : null }).catch((e: unknown) => annota(e));
    } catch (e) { if ((e as Error).name !== 'AbortError') segnalaErrore(e, 'Esportazione non riuscita.'); } finally { setAvanti(null); }
  };
  const salvaProfilo = async (): Promise<void> => { const n = await chiediTesto('Salva questo formato', `${prof.w || d.w} × ${prof.h || d.h}`); if (!n) return; const ora = Date.now(), id = nuovoId(); try { await metti('libreria', { id, tipo: 'profilo', nome: n, creato: ora, modificato: ora, dati: { ...prof, id, nome: n, personale: true } }); setProf({ ...prof, id, nome: n, personale: true }); avvisa('Formato salvato'); } catch (e) { segnalaErrore(e); } };
  // Che cosa sa fare questo browser dipende dalla misura e dai suoni: si chiede ogni volta che cambiano
  useEffect(() => { if (cosa !== 'video') return; let vivo = true; void formatiVideo(scene, { lato: lati.video, secondi, suoni: suoni.length > 0 }).then((l) => { if (vivo) setTipi(l); }).catch((e: unknown) => annota(e)); return () => { vivo = false; }; }, [cosa, lati.video, suoni.length, p.w, p.h]); // eslint-disable-line react-hooks/exhaustive-deps -- le scene contano solo per la misura
  const immagine = cosa === 'pagina' || cosa === 'tutte' || cosa === 'pannelli', primo = pronto?.[0];
  return (
    <Finestra titolo="Esporta" ampia nome="esporta" chiudi={() => { ferma.current?.abort(); chiudi(); }} piede={avanti ? <><div style={{ flex: 1 }}><div className="barra-avanti"><i style={{ width: `${(avanti.fatto / avanti.tot) * 100}%` }} /></div><p className="minuto" style={{ marginTop: 6 }}>{cosa === 'video' ? (scelto?.dalVivo ? `Registro il video: ${Math.round(avanti.fatto)} di ${Math.round(avanti.tot)} secondi. Lascia l’app aperta.` : `Preparo il video: ${Math.round(avanti.fatto)} di ${Math.round(avanti.tot)} secondi`) : film ? (avanti.fatto >= avanti.tot ? 'Metto tutto nel file…' : `Fotogramma ${avanti.fatto} di ${avanti.tot}`) : avanti.tot > 1 ? `${avanti.fatto} di ${avanti.tot}` : 'Preparo l’immagine…'}</p></div><button type="button" className="p" onClick={() => ferma.current?.abort()}>Ferma</button></>
      : <>{puoCondividere(new Blob(['x'], { type: cosa === 'pdf' ? 'application/pdf' : cosa === 'video' ? `video/${scelto?.in ?? 'mp4'}` : 'image/png' }), cosa === 'pdf' ? 'x.pdf' : cosa === 'video' ? `x.${scelto?.in ?? 'mp4'}` : 'x.png') && cosa !== 'tutte' && cosa !== 'pannelli' && cosa !== 'fotogrammi' && <button type="button" className="p" onClick={() => void esporta(true)}><Share2 size={17} />Condividi</button>}<button type="button" className="p primo" onClick={() => void esporta(false)}><Download size={17} />{pronto ? 'Esporta di nuovo' : 'Esporta'}</button></>}>
      <div className="esporta">
        <div className="vista-finale">{primo && (cosa === 'gif' || cosa === 'video') ? <VistaFilmato blob={primo.blob} /> : film ? <VistaAnimata progetto={progetto} scene={girate} secondi={molte ? null : secondi} /> : <VistaFinale p={p} prof={prof} trasparente={trasparente && prof.formato === 'png'} />}
          <p className="minuto">{immagine || cosa === 'pdf' ? <>{d.w} × {d.h} pixel{carta && `, ${centimetri(foglioPer(carta.foglio, p))}`}{d.tagliata > 0.005 ? <strong> · fuori il {Math.round(d.tagliata * 100)}% della pagina</strong> : ''}</> : cosa === 'video' ? `Circa ${Math.round(durata)} secondi, al massimo ${peso(pesoVideo(scene, { lato: lati.video, secondi, suoni: suoni.length > 0 }))}` : cosa === 'gif' ? `Circa ${Math.round(durata)} secondi, ${Math.round(durata * ritmi.gif)} fotogrammi` : cosa === 'fotogrammi' ? `${Math.round(durata * ritmi.fotogrammi)} immagini in un file ZIP` : `${progetto.pagine.length} scene in un’unica immagine`}</p>
          {primo && <p className={`esito${primo.mancano || primo.ridotta ? ' occhio' : ''}`} role="status">{primo.dove ? `Salvato in ${primo.dove}: ` : ''}{primo.nome}, {peso(pronto!.reduce((s, x) => s + x.blob.size, 0))}{primo.ridotta ? `. Questo dispositivo non regge la misura piena: ${primo.w ? `l’immagine è ${primo.w} × ${primo.h}` : 'le immagini sono più piccole del previsto'}.` : ''}{primo.mancano ? '. Attenzione: qui manca almeno una foto o un suono, che non è più su questo dispositivo.' : ''}</p>}</div>
        <div className="colonna">
          <Scelte capo etichetta="Cosa esportare" valore={cosa} cambia={(v) => { setCosa(v); setPronto(null); }} voci={[{ v: 'pagina', nome: molte ? 'Questa pagina' : 'Immagine' }, ...(molte ? [{ v: 'tutte' as const, nome: 'Tutte' }] : []), { v: 'pdf', nome: 'PDF' }, ...(molte ? [{ v: 'foglio' as const, nome: 'Storyboard' }] : []), ...(tavola ? [{ v: 'pannelli' as const, nome: 'Vignette' }] : []), ...(video ? [{ v: 'video' as const, nome: 'Video' }] : []), { v: 'gif', nome: 'GIF' }, { v: 'fotogrammi', nome: 'Fotogrammi' }]} />
          {immagine && <><Campo nome="Formato"><Tendina valore={prof.id} voci={[...profili.map((x) => ({ v: x.id, nome: x.w && !x.stampa ? `${x.nome} (${x.w}×${x.h})` : x.nome, gruppo: x.personale ? 'I tuoi' : 'Pronti' })), { v: 'misura', nome: 'Misura tua…', gruppo: 'Pronti' }, ...FOGLIE.map((f) => ({ v: `stampa-${f}`, nome: FOGLI[f].nome, gruppo: 'Per la stampa' }))]} cambia={(id) => { const x = id.startsWith('stampa-') ? daStampa(id.slice(7) as Foglio) : profili.find((q) => q.id === id); setPronto(null); setProf(x ? { ...x, qualita: prof.qualita, ...(x.personale ? { qualita: x.qualita } : {}) } : { ...prof, id: 'misura', nome: 'Misura tua', w: d.w, h: d.h, adatta: 'contieni', personale: false }); }} /></Campo>
            {prof.id === 'misura' && <div className="due"><Campo nome="Larghezza"><input className="testo" type="number" min={16} max={12000} value={prof.w || ''} onChange={(e) => su({ w: Math.max(0, Math.min(12000, Math.round(Number(e.target.value)))) })} /></Campo><Campo nome="Altezza"><input className="testo" type="number" min={16} max={12000} value={prof.h || ''} onChange={(e) => su({ h: Math.max(0, Math.min(12000, Math.round(Number(e.target.value)))) })} /></Campo></div>}
            {carta && <Carta s={carta} colore={prof.colore} cambia={(s) => su({ stampa: { ...carta, ...s } })} cambiaColore={(colore) => su({ colore })} />}
            {prof.adatta !== 'originale' && <Scelte etichetta="Se le proporzioni sono diverse" valore={prof.adatta} cambia={(adatta) => su({ adatta })} voci={[{ v: 'contieni', nome: 'Tutta la pagina' }, { v: 'riempi', nome: 'Riempi e ritaglia' }]} />}
            {!carta && prof.adatta === 'contieni' && Math.abs(d.w / d.h - p.w / p.h) > 0.01 && <Colori nome="Colore dei bordi" valore={prof.colore} cambia={(colore) => su({ colore })} />}
            <Scelte etichetta="Tipo di file" valore={prof.formato === 'png' ? 'png' : 'jpeg'} cambia={(formato) => su({ formato })} voci={[{ v: 'jpeg', nome: 'JPEG, più leggero' }, { v: 'png', nome: 'PNG, senza perdite' }]} />
            {prof.formato === 'png' ? <Levetta nome="Sfondo trasparente" spiega="Resta solo ciò che c’è sulla pagina" attiva={trasparente} cambia={setTr} /> : <Cursore nome="Qualità" valore={prof.qualita} min={40} max={100} base={92} cambia={(qualita) => su({ qualita })} />}</>}
          {cosa === 'pdf' && <><p className="tenue">Un PDF con {progetto.pagine.length === 1 ? 'la pagina' : `${progetto.pagine.length} pagine`}, adatto anche alla stampa.</p>
            <Campo nome="Foglio"><Tendina valore={carta?.foglio ?? ''} voci={[{ v: '', nome: 'Grande come la pagina' }, ...FOGLIE.map((f) => ({ v: f, nome: FOGLI[f].nome }))]} cambia={(v) => { setPronto(null); if (v) setProf({ ...prof, ...daStampa(v as Foglio), qualita: prof.qualita, ...(carta ? { stampa: { ...carta, foglio: v as Foglio } } : {}) }); else setProf({ ...PROFILI[0]!, qualita: prof.qualita }); }} /></Campo>
            {carta && <><Carta s={carta} colore={prof.colore} cambia={(s) => su({ stampa: { ...carta, ...s } })} cambiaColore={(colore) => su({ colore })} /><Scelte etichetta="Se le proporzioni sono diverse" valore={prof.adatta === 'riempi' ? 'riempi' : 'contieni'} cambia={(adatta) => su({ adatta })} voci={[{ v: 'contieni', nome: 'Tutta la pagina' }, { v: 'riempi', nome: 'Riempi e ritaglia' }]} /></>}</>}
          {cosa === 'foglio' && <><p className="tenue">Tutte le scene su un foglio, con numero e nome.</p>{progetto.pagine.some((q) => q.note.trim()) && <Levetta nome="Scrivi anche le note" spiega="Quelle che hai aggiunto alle scene" attiva={conNote} cambia={(v) => { setConNote(v); setPronto(null); }} />}</>}
          {film && <><p className="tenue">{cosa === 'video' ? <>{suoni.length ? 'Il video riprende le scene con animazioni, passaggi e suoni.' : 'Il video riprende le scene con le animazioni e i passaggi.'}{scelto?.dalVivo && ' Questo browser lo registra in tempo reale: lascia l’app aperta davanti.'}</> : cosa === 'gif' ? 'Si muove da sola in chat e nei blog. Non ha suoni e pesa più di un video: meglio corta e piccola.' : 'Ogni istante come immagine, per montarlo con un altro programma.'}</p>
            <button type="button" className="p piccolo" onClick={() => { chiudi(); document.dispatchEvent(new Event('lif:montaggio')); }}>Tempi, camera e suoni</button>
            {girate.some(haMano) && <Levetta nome="Disegni vivi" spiega="Contorni, frecce, tasti e adesivi tremano appena, come rifatti a mano a ogni istante" attiva={girate.some((q) => !q.fermi)} cambia={(v) => { setFermi(!v); setPronto(null); }} />}
            {scene.some((q) => !haTempi(q) && comparse(q).some((v) => v.tipo !== 'overlay')) && <Levetta nome="Si disegna da sola" spiega="Prima il contorno, poi le linee dentro, il nome, i tasti e il resto" attiva={disegna} cambia={(v) => { setDisegna(v); setPronto(null); }} />}
            {!molte && <Cursore nome="Durata" valore={secondi} min={1} max={20} unita=" s" cambia={(v) => { setSecondi(v); setPronto(null); }} />}
            <Campo nome="Lato lungo"><Tendina valore={String(lati[film])} voci={LATI[film]} cambia={(v) => { setLati({ ...lati, [film]: Number(v) }); setPronto(null); }} /></Campo>
            {cosa === 'video' && tipi.length > 1 && scelto && <Scelte etichetta="Tipo di file" valore={scelto.in} cambia={(v) => { setTipo(v); setPronto(null); }} voci={tipi.map((x) => ({ v: x.in, nome: x.in === 'webm' ? 'WebM, per il web' : x.raro ? 'MP4, per browser e VLC' : 'MP4, si apre ovunque' }))} />}
            {cosa === 'gif' && <Scelte etichetta="Fluidità" valore={String(ritmi.gif)} cambia={(v) => { setRitmi({ ...ritmi, gif: Number(v) }); setPronto(null); }} voci={[{ v: '6', nome: 'A scatti' }, { v: '10', nome: 'Normale' }, { v: '20', nome: 'Fluida' }]} />}
            {cosa === 'fotogrammi' && <><Campo nome="Fotogrammi al secondo"><Tendina valore={String(ritmi.fotogrammi)} voci={[1, 5, 12, 24, 25, 30].map((v) => ({ v: String(v), nome: String(v) }))} cambia={(v) => { setRitmi({ ...ritmi, fotogrammi: Number(v) }); setPronto(null); }} /></Campo><Scelte etichetta="Tipo di file" valore={tipoFoto} cambia={(v) => { setTipoFoto(v); setPronto(null); }} voci={[{ v: 'jpeg', nome: 'JPEG, più leggero' }, { v: 'png', nome: 'PNG, senza perdite' }]} /></>}
            {molte && bivi && <Levetta nome="Segui le scelte evidenziate" spiega="Altrimenti si riprendono tutte le scene, una dopo l’altra" attiva={segui} cambia={(v) => { setSegui(v); setPronto(null); }} />}
            {cosa === 'gif' && durata > 25 && <p className="tenue" role="status">È lunga: potrebbe superare i 50 MB. Per le storie intere conviene il video.</p>}
            {cosa === 'fotogrammi' && durata * ritmi.fotogrammi > 900 && <p className="tenue" role="status">Sono tante immagini: servono parecchio spazio e qualche minuto. Con meno fotogrammi al secondo si fa prima.</p>}</>}
          <Campo nome="Nome del file"><Testo value={nome} maxLength={80} onChange={(e) => setNome(e.target.value)} /></Campo>
          {immagine && !prof.personale && <button type="button" className="p piccolo" onClick={() => void salvaProfilo()}><Star size={15} />Salva questo formato</button>}
        </div>
      </div>
    </Finestra>
  );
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
