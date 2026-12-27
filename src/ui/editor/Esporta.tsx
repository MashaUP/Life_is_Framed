// Esportazione: si vede prima il risultato vero, ritaglio compreso, poi si salva o si condivide.
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { Download, Share2, Star } from 'lucide-react';
import { nomeFile } from '../../dati/backup.ts';
import { metti } from '../../dati/db.ts';
import { risorseDi } from '../../dati/progetti.ts';
import { perEditor, quandoPronta } from '../../dati/risorse.ts';
import { creaZip } from '../../dati/zip.ts';
import { disegnaPagina } from '../../disegno/pagina.ts';
import { esportaImmagine, esportaPannelli, esportaPdf, esportaVideo, foglioStoria, tipoVideo, type Note } from '../../esporta/esporta.ts';
import { disponi, scalaOriginale } from '../../esporta/rendi.ts';
import { programma } from '../../esporta/sequenza.ts';
import { PROFILI } from '../../modelli/profili.ts';
import { nuovoId } from '../../nucleo/id.ts';
import type { Pagina, ProfiloEsportazione, Progetto } from '../../nucleo/tipi.ts';
import { condividiFile, puoCondividere, salvaFile } from '../../servizi/salva.ts';
import { nativo } from '../../servizi/piattaforma.ts';
import { avvisa, chiediTesto, segnalaErrore } from '../avvisi.tsx';
import { Campo, Colori, Cursore, Finestra, Levetta, peso, Scelte, Tendina, Testo } from '../comuni.tsx';
import { cambiaPreferenze, preferenze, useLibreria } from '../usa.ts';

type Cosa = 'pagina' | 'tutte' | 'pdf' | 'foglio' | 'pannelli' | 'video';

export function Esporta({ progetto, indice, chiudi }: { progetto: Progetto; indice: number; chiudi: () => void }): ReactElement {
  const tavola = progetto.tipo === 'tavola', molte = progetto.pagine.length > 1, miei = useLibreria('profilo'), profili = [...PROFILI, ...miei.map((x) => ({ ...x.dati, id: x.id, nome: x.nome }))];
  const [cosa, setCosa] = useState<Cosa>('pagina'), [prof, setProf] = useState<ProfiloEsportazione>(() => { const b = profili.find((x) => x.id === progetto.profilo) ?? profili.find((x) => x.id === preferenze().profilo) ?? PROFILI[0]!; return { ...b, qualita: b.personale ? b.qualita : preferenze().qualita }; });
  const [nome, setNome] = useState(progetto.titolo), [trasparente, setTr] = useState(false), [avanti, setAvanti] = useState<{ fatto: number; tot: number } | null>(null), [pronto, setPronto] = useState<{ blob: Blob; nome: string; dove: string; w?: number; h?: number; ridotta?: boolean; mancano: number }[] | null>(null), ferma = useRef<AbortController | null>(null), [lato, setLato] = useState(1280), [secondi, setSecondi] = useState(6), [conNote, setConNote] = useState(true);
  const p = progetto.pagine[indice] ?? progetto.pagine[0]!, d = useMemo(() => disponi(p, prof, scalaOriginale(p)), [p, prof]), su = (x: Partial<ProfiloEsportazione>): void => { setProf({ ...prof, ...x }); setPronto(null); };
  const video = tipoVideo(), durata = progetto.pagine.length > 1 ? programma(progetto.pagine).durata : secondi, ext = prof.formato === 'png' ? 'png' : 'jpg', base = nomeFile(nome || 'Life is Framed');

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
      case 'video': { const r = await esportaVideo(molte ? progetto.pagine : [p], { lato, secondi, avanti: segno, ferma: ferma.current!.signal, note }); return [{ blob: r.blob, nome: `${base}.${r.estensione}`, ...note }]; }
    }
  };
  /** Nel browser più immagini diventano un solo ZIP; sul telefono vanno tutte in galleria. */
  const impacca = async <T extends { blob: Blob; nome: string } & Note>(f: T[]): Promise<({ blob: Blob; nome: string } & Note)[]> => { if (nativo || f.length < 2) return f; const z = creaZip(await Promise.all(f.map(async (x) => ({ nome: x.nome, dati: new Uint8Array(await x.blob.arrayBuffer()) })))); return [{ blob: new Blob(z as BlobPart[], { type: 'application/zip' }), nome: `${base}.zip`, ridotta: f.some((x) => x.ridotta), mancano: Math.max(...f.map((x) => x.mancano)) }]; };
  const esporta = async (condividi: boolean): Promise<void> => {
    const gia = condividi ? pronto?.[0] : undefined, fine = new AbortController(); ferma.current = fine; setAvanti({ fatto: 0, tot: 1 }); if (!gia) setPronto(null);
    try {
      const f = gia ? pronto! : await produci(); let dove = ''; fine.signal.throwIfAborted();
      if (condividi) {
        // Il browser lascia condividere solo subito dopo un tocco: se preparare il file ha richiesto troppo, basta toccare un'altra volta
        try { await condividiFile(f[0]!.blob, f[0]!.nome); } catch (e) { if ((e as Error).name !== 'NotAllowedError') throw e; avvisa('Il file è pronto: tocca di nuovo «Condividi».', { dura: 7000 }); }
        if (gia) return;
      } else for (const x of f) dove = (await salvaFile(x.blob, x.nome)).dove;
      cambiaPreferenze({ profilo: prof.personale || PROFILI.some((x) => x.id === prof.id) ? prof.id : preferenze().profilo, qualita: prof.qualita });
      setPronto(f.map((x) => ({ ...x, dove }))); if (!condividi) avvisa(`Salvato in ${dove}`);
    } catch (e) { if ((e as Error).name !== 'AbortError') segnalaErrore(e, 'Esportazione non riuscita.'); } finally { setAvanti(null); }
  };
  const salvaProfilo = async (): Promise<void> => { const n = await chiediTesto('Salva questo formato', `${prof.w || d.w} × ${prof.h || d.h}`); if (!n) return; const ora = Date.now(), id = nuovoId(); try { await metti('libreria', { id, tipo: 'profilo', nome: n, creato: ora, modificato: ora, dati: { ...prof, id, nome: n, personale: true } }); setProf({ ...prof, id, nome: n, personale: true }); avvisa('Formato salvato'); } catch (e) { segnalaErrore(e); } };
  const immagine = cosa === 'pagina' || cosa === 'tutte' || cosa === 'pannelli', primo = pronto?.[0];
  return (
    <Finestra titolo="Esporta" ampia nome="esporta" chiudi={() => { ferma.current?.abort(); chiudi(); }} piede={avanti ? <><div style={{ flex: 1 }}><div className="barra-avanti"><i style={{ width: `${(avanti.fatto / avanti.tot) * 100}%` }} /></div><p className="minuto" style={{ marginTop: 6 }}>{cosa === 'video' ? `Registro il video: ${Math.round(avanti.fatto)} di ${Math.round(avanti.tot)} secondi. Lascia l’app aperta.` : avanti.tot > 1 ? `${avanti.fatto} di ${avanti.tot}` : 'Preparo l’immagine…'}</p></div><button type="button" className="p" onClick={() => ferma.current?.abort()}>Ferma</button></>
      : <>{puoCondividere(new Blob(['x'], { type: cosa === 'pdf' ? 'application/pdf' : 'image/png' }), 'x.png') && cosa !== 'tutte' && cosa !== 'pannelli' && <button type="button" className="p" onClick={() => void esporta(true)}><Share2 size={17} />Condividi</button>}<button type="button" className="p primo" onClick={() => void esporta(false)}><Download size={17} />{pronto ? 'Esporta di nuovo' : 'Esporta'}</button></>}>
      <div className="esporta">
        <div className="vista-finale"><VistaFinale p={p} prof={prof} trasparente={trasparente && prof.formato === 'png'} />
          <p className="minuto">{immagine || cosa === 'pdf' ? <>{d.w} × {d.h} pixel{d.tagliata > 0.005 ? <strong> · fuori il {Math.round(d.tagliata * 100)}% della pagina</strong> : ''}</> : cosa === 'video' ? `Circa ${Math.round(durata)} secondi` : `${progetto.pagine.length} scene in un’unica immagine`}</p>
          {primo && <p className="esito" role="status">{primo.dove ? `Salvato in ${primo.dove}: ` : ''}{primo.nome}, {peso(pronto!.reduce((s, x) => s + x.blob.size, 0))}{primo.ridotta ? `. Questo dispositivo non regge la misura piena: ${primo.w ? `l’immagine è ${primo.w} × ${primo.h}` : 'le immagini sono più piccole del previsto'}.` : ''}{primo.mancano ? '. Attenzione: qui manca almeno una foto, che non è più su questo dispositivo.' : ''}</p>}</div>
        <div className="colonna">
          <Scelte capo etichetta="Cosa esportare" valore={cosa} cambia={(v) => { setCosa(v); setPronto(null); }} voci={[{ v: 'pagina', nome: molte ? 'Questa pagina' : 'Immagine' }, ...(molte ? [{ v: 'tutte' as const, nome: 'Tutte' }] : []), { v: 'pdf', nome: 'PDF' }, ...(molte ? [{ v: 'foglio' as const, nome: 'Storyboard' }] : []), ...(tavola ? [{ v: 'pannelli' as const, nome: 'Vignette' }] : []), ...(video ? [{ v: 'video' as const, nome: 'Video' }] : [])]} />
          {immagine && <><Campo nome="Formato"><Tendina valore={prof.id} voci={[...profili.map((x) => ({ v: x.id, nome: x.w ? `${x.nome} (${x.w}×${x.h})` : x.nome, gruppo: x.personale ? 'I tuoi' : 'Pronti' })), { v: 'misura', nome: 'Misura tua…', gruppo: 'Pronti' }]} cambia={(id) => { const x = profili.find((q) => q.id === id); setPronto(null); setProf(x ? { ...x, qualita: prof.qualita, ...(x.personale ? { qualita: x.qualita } : {}) } : { ...prof, id: 'misura', nome: 'Misura tua', w: d.w, h: d.h, adatta: 'contieni', personale: false }); }} /></Campo>
            {prof.id === 'misura' && <div className="due"><Campo nome="Larghezza"><input className="testo" type="number" min={16} max={12000} value={prof.w || ''} onChange={(e) => su({ w: Math.max(0, Math.min(12000, Math.round(Number(e.target.value)))) })} /></Campo><Campo nome="Altezza"><input className="testo" type="number" min={16} max={12000} value={prof.h || ''} onChange={(e) => su({ h: Math.max(0, Math.min(12000, Math.round(Number(e.target.value)))) })} /></Campo></div>}
            {prof.adatta !== 'originale' && <Scelte etichetta="Se le proporzioni sono diverse" valore={prof.adatta} cambia={(adatta) => su({ adatta })} voci={[{ v: 'contieni', nome: 'Tutta la pagina' }, { v: 'riempi', nome: 'Riempi e ritaglia' }]} />}
            {prof.adatta === 'contieni' && Math.abs(d.w / d.h - p.w / p.h) > 0.01 && <Colori nome="Colore dei bordi" valore={prof.colore} cambia={(colore) => su({ colore })} />}
            <Scelte etichetta="Tipo di file" valore={prof.formato === 'png' ? 'png' : 'jpeg'} cambia={(formato) => su({ formato })} voci={[{ v: 'jpeg', nome: 'JPEG, più leggero' }, { v: 'png', nome: 'PNG, senza perdite' }]} />
            {prof.formato === 'png' ? <Levetta nome="Sfondo trasparente" spiega="Resta solo ciò che c’è sulla pagina" attiva={trasparente} cambia={setTr} /> : <Cursore nome="Qualità" valore={prof.qualita} min={40} max={100} base={92} cambia={(qualita) => su({ qualita })} />}</>}
          {cosa === 'pdf' && <p className="tenue">Un PDF con {progetto.pagine.length === 1 ? 'la pagina' : `${progetto.pagine.length} pagine`}, adatto anche alla stampa.</p>}
          {cosa === 'foglio' && <><p className="tenue">Tutte le scene su un foglio, con numero e nome.</p>{progetto.pagine.some((q) => q.note.trim()) && <Levetta nome="Scrivi anche le note" spiega="Quelle che hai aggiunto alle scene" attiva={conNote} cambia={(v) => { setConNote(v); setPronto(null); }} />}</>}
          {cosa === 'video' && <><p className="tenue">Il video riprende le scene con le animazioni e i passaggi. Si registra in tempo reale.</p>{!molte && <Cursore nome="Durata" valore={secondi} min={2} max={20} unita=" s" cambia={setSecondi} />}<Campo nome="Lato lungo"><Tendina valore={String(lato)} voci={{ '854': '854 pixel, veloce', '1280': '1280 pixel', '1920': '1920 pixel, pesante' }} cambia={(v) => setLato(Number(v))} /></Campo></>}
          <Campo nome="Nome del file"><Testo value={nome} maxLength={80} onChange={(e) => setNome(e.target.value)} /></Campo>
          {immagine && !prof.personale && <button type="button" className="p piccolo" onClick={() => void salvaProfilo()}><Star size={15} />Salva questo formato</button>}
        </div>
      </div>
    </Finestra>
  );
}

/** Anteprima fedele: stessa composizione del file, solo più piccola. Quando si ritaglia, si vede anche cosa resta fuori. */
function VistaFinale({ p, prof, trasparente }: { p: Pagina; prof: ProfiloEsportazione; trasparente: boolean }): ReactElement {
  const r = useRef<HTMLCanvasElement>(null), [n, rifai] = useState(0), d = disponi(p, prof, scalaOriginale(p));
  useEffect(() => quandoPronta(() => rifai((x) => x + 1)), []);
  useEffect(() => {
    const t = r.current; if (!t) return; for (const id of risorseDi([p]).immagini) perEditor.immagine(id);
    const q = Math.min(2, devicePixelRatio || 1), taglia = d.tagliata > 0.005, W = taglia ? Math.max(d.w, p.w * d.k) : d.w, H = taglia ? Math.max(d.h, p.h * d.k) : d.h, z = Math.min((480 * q) / W, (420 * q) / H), g = t.getContext('2d')!, ox = (W - d.w) / 2, oy = (H - d.h) / 2;
    t.width = Math.max(1, Math.round(W * z)); t.height = Math.max(1, Math.round(H * z)); t.style.width = `${t.width / q}px`;
    if (!trasparente && !taglia) { g.fillStyle = prof.colore; g.fillRect(0, 0, t.width, t.height); }
    g.save(); g.translate(Math.round((d.x + ox) * z), Math.round((d.y + oy) * z)); disegnaPagina(g, p, { k: d.k * z, risorse: perEditor, finale: true, senzaSfondo: trasparente }); g.restore();
    if (taglia) { g.fillStyle = 'rgba(9,13,28,.74)'; g.beginPath(); g.rect(0, 0, t.width, t.height); g.rect(ox * z, oy * z, d.w * z, d.h * z); g.fill('evenodd'); g.strokeStyle = '#ffb98a'; g.lineWidth = 2 * q; g.strokeRect(ox * z, oy * z, d.w * z, d.h * z); }
  }, [p, prof, trasparente, n]); // eslint-disable-line react-hooks/exhaustive-deps -- «d» dipende solo da pagina e profilo
  return <div className={trasparente ? 'scacchi' : undefined}><canvas ref={r} role="img" aria-label="Anteprima di ciò che verrà esportato" /></div>;
}
