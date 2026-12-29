// La finestra del foglio di adesivi: si sceglie quali, quanto grandi e quante copie; l'anteprima è lo stesso disegno del PDF.
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { ChevronLeft, ChevronRight, Download, LoaderCircle, Share2 } from 'lucide-react';
import type { VoceLibreria } from '../dati/tipi-dati.ts';
import { perEsportare } from '../dati/risorse.ts';
import { nomeFile } from '../dati/backup.ts';
import { creaTela, type Tela } from '../disegno/tela.ts';
import { disegnaFoglio, disponiAdesivi, MASSIMO, pdfAdesivi, rifila, type OpzioniAdesivi } from '../esporta/foglio-adesivi.ts';
import { rendiPagina } from '../esporta/rendi.ts';
import { ritaglio } from '../esporta/ritaglia.ts';
import { FOGLI } from '../esporta/stampa.ts';
import { trova } from '../modelli/operazioni.ts';
import { linguaApp, t, tn } from '../nucleo/lingue.ts';
import type { Elemento, Id, Progetto } from '../nucleo/tipi.ts';
import { condividiFile, puoCondividere, salvaFile } from '../servizi/salva.ts';
import { avvisa, segnalaErrore } from './avvisi.tsx';
import { Cursore, Finestra, Invito, Levetta, Scelte } from './comuni.tsx';
import { paginaPer } from './editor/anteprime.tsx';
import './foglio-adesivi.css';

export interface PezzoAdesivo { chiave: string; nome: string; tela: () => Promise<Tela> }
const daRisorsa = async (id: Id): Promise<Tela> => { const r = await perEsportare([id], []); try { const i = r.immagine(id); if (!i) throw new Error('Questa immagine non c’è più.'); const k = Math.min(1, 1600 / Math.max(i.width, i.height)), x = creaTela(i.width * k, i.height * k); x.g.imageSmoothingQuality = 'high'; x.g.drawImage(i, 0, 0, x.tela.width, x.tela.height); return x.tela; } finally { r.libera(); } };
const daElementi = async (l: readonly Elemento[]): Promise<Tela> => { const p = paginaPer(l, '#ffffff', 0.02, 40), k = 1300 / Math.max(p.w, p.h); return (await rendiPagina(p, { w: Math.round(p.w * k), h: Math.round(p.h * k), adatta: 'contieni', colore: '' }, { trasparente: true })).tela; };
/** Le cose della Libreria che si possono ritagliare: adesivi propri e composizioni. */
export const daVoci = (l: readonly VoceLibreria[]): PezzoAdesivo[] => l.flatMap((v): PezzoAdesivo[] => (v.tipo === 'adesivo' ? [{ chiave: v.id, nome: v.nome, tela: () => daRisorsa(v.dati.risorsa) }] : v.tipo === 'componente' ? [{ chiave: v.id, nome: v.nome, tela: () => daElementi(v.dati.elementi) }] : []));
/** I soggetti scontornati e gli adesivi di un progetto, ognuno una volta. */
export function daProgetto(p: Progetto): PezzoAdesivo[] {
  const visti = new Set<string>(); return p.pagine.flatMap((q) => q.elementi.flatMap((e): PezzoAdesivo[] => {
    if (e.tipo === 'soggetto' && e.maschera && e.riquadro) { const f = trova(q, e.foto); return f?.tipo === 'foto' && f.risorsa ? [{ chiave: e.id, nome: e.nome, tela: () => ritaglio(q, f, e, 1300) }] : []; }
    if (e.tipo !== 'adesivo' || !e.visibile) return []; const k = e.risorsa ?? `${e.disegno}|${e.colore}`; if (visti.has(k)) return []; visti.add(k); return [{ chiave: e.id, nome: e.nome, tela: () => daElementi([{ ...e, rot: 0, ombra: 0, bordo: 0 }]) }];
  }));
}

const LATI = { '35': 'Piccoli', '55': 'Medi', '85': 'Grandi' } as const;
export function FoglioAdesivi({ pezzi, titolo, chiudi }: { pezzi: readonly PezzoAdesivo[]; titolo: string; chiudi: () => void }): ReactElement {
  const [spenti, setSpenti] = useState<ReadonlySet<string>>(new Set()), [o, set] = useState<OpzioniAdesivi>({ foglio: /-(US|CA)$/i.test(navigator.language) ? 'lettera' : 'a4', lato: 55, copie: 1, riempi: pezzi.length < 5, linea: true }), [tele, setTele] = useState<ReadonlyMap<string, Tela> | null>(null), [mancano, setMancano] = useState(0), [quale, setQuale] = useState(0), [lavora, setLavora] = useState<number | null>(null), [puoMandare] = useState(() => puoCondividere(new Blob([], { type: 'application/pdf' }), 'adesivi.pdf')), tela = useRef<HTMLCanvasElement>(null), pronto = useRef<{ segno: string; b: Blob } | null>(null);
  useEffect(() => {
    let vivo = true; const m = new Map<string, Tela>();
    void (async () => { let no = 0; for (const p of pezzi) { if (!vivo) return; try { m.set(p.chiave, rifila(await p.tela())); } catch { no++; } } if (vivo) { setTele(m); setMancano(no); } })();
    return () => { vivo = false; for (const x of m.values()) x.width = 0; };
  }, [pezzi]);
  const accesi = useMemo(() => pezzi.filter((p) => !spenti.has(p.chiave) && tele?.has(p.chiave)), [pezzi, spenti, tele]), dati = useMemo(() => accesi.map((p) => { const x = tele!.get(p.chiave)!; return { chiave: p.chiave, rapporto: x.width / Math.max(1, x.height) }; }), [accesi, tele]), { messi, fogli } = useMemo(() => disponiAdesivi(dati, o), [dati, o]), ora = Math.min(quale, Math.max(0, fogli - 1)), segno = JSON.stringify([o, accesi.map((p) => p.chiave)]);
  useEffect(() => { const x = tela.current; if (!x || !tele || !fogli) return; const id = requestAnimationFrame(() => disegnaFoglio(messi, ora, tele, o, 96, x)); return () => cancelAnimationFrame(id); }, [messi, ora, tele, o, fogli]);
  const file = async (): Promise<Blob> => { if (pronto.current?.segno === segno) return pronto.current.b; setLavora(0); try { const b = await pdfAdesivi(messi, fogli, tele!, o, titolo, setLavora); pronto.current = { segno, b }; return b; } finally { setLavora(null); } };
  const nome = `${nomeFile(titolo)}.pdf`, salva = async (): Promise<void> => { try { const r = await salvaFile(await file(), nome); avvisa(t('Salvato in {1}. Stampalo a grandezza reale, senza «adatta alla pagina»', r.dove), { dura: 9000 }); } catch (e) { segnalaErrore(e); } }, manda = async (): Promise<void> => { try { await condividiFile(await file(), nome); } catch (e) { if ((e as Error).name === 'NotAllowedError') avvisa('Il file è pronto: tocca di nuovo «Condividi».'); else segnalaErrore(e); } };
  const alterna = (k: string): void => setSpenti((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; }), puo = !!tele && fogli > 0 && lavora === null;
  return (
    <Finestra titolo="Foglio di adesivi" ampia nome="foglio-adesivi" chiudi={chiudi} piede={<>{lavora !== null && <span className="riga tenue" role="status"><LoaderCircle size={17} className="gira" />{t('Preparo il foglio {1} di {2}', lavora + 1, fogli)}</span>}{puoMandare && <button type="button" className="p spinge" disabled={!puo} onClick={() => void manda()}><Share2 size={17} />Condividi</button>}<button type="button" className={`p primo${puoMandare ? '' : ' spinge'}`} disabled={!puo} onClick={() => void salva()}><Download size={17} />Salva il PDF</button></>}>
      {!pezzi.length ? <Invito disegno="forbici" titolo="Qui non c’è niente da ritagliare">Scontorna un soggetto o aggiungi un adesivo: poi lo trovi qui.</Invito> : (
        <div className="foglio-adesivi">
          <div className="anteprima-foglio">{!tele ? <p className="tenue riga" role="status"><LoaderCircle size={18} className="gira" />Preparo i ritagli…</p> : fogli ? <canvas ref={tela} role="img" aria-label={t('Foglio {1} di {2}, {3}', ora + 1, fogli, tn(messi.filter((m) => m.foglio === ora).length, 'un adesivo', '{1} adesivi'))} /> : <p className="tenue">Scegli almeno un pezzo.</p>}
            {fogli > 1 && <div className="riga"><button type="button" className="pi" aria-label="Foglio prima" disabled={!ora} onClick={() => setQuale(ora - 1)}><ChevronLeft size={20} /></button><span>{t('Foglio {1} di {2}', ora + 1, fogli)}</span><button type="button" className="pi" aria-label="Foglio dopo" disabled={ora >= fogli - 1} onClick={() => setQuale(ora + 1)}><ChevronRight size={20} /></button></div>}</div>
          <div className="colonna">
            <div className="campo"><span className="nome">Quanto grandi</span><Scelte etichetta="Quanto grandi" valore={String(o.lato) as keyof typeof LATI} voci={(Object.keys(LATI) as (keyof typeof LATI)[]).map((v) => ({ v, nome: LATI[v], titolo: t('Lato lungo {1} cm', (Number(v) / 10).toLocaleString(linguaApp())) }))} cambia={(v) => set({ ...o, lato: Number(v) })} /></div>
            <Levetta nome="Riempi il foglio" spiega="Ripete gli adesivi finché c’è posto" attiva={o.riempi} cambia={(riempi) => set({ ...o, riempi })} />
            {!o.riempi && <Cursore nome="Copie di ognuno" valore={o.copie} min={1} max={MASSIMO} base={1} cambia={(copie) => set({ ...o, copie })} />}
            <Levetta nome="Linea di taglio" spiega="Un filo grigio poco fuori dal bordo bianco" attiva={o.linea} cambia={(linea) => set({ ...o, linea })} />
            <div className="campo"><span className="nome">Carta</span><Scelte etichetta="Carta" valore={o.foglio} voci={(['a4', 'lettera'] as const).map((v) => ({ v, nome: FOGLI[v].nome }))} cambia={(foglio) => set({ ...o, foglio })} /></div>
            {mancano > 0 && <p className="minuto">{tn(mancano, 'Un’immagine non si è aperta e non c’è.', '{1} immagini non si sono aperte e non ci sono.')}</p>}
            {pezzi.length > 1 && <fieldset className="pezzi-foglio"><legend>{t('Quali: {1} di {2}', accesi.length, pezzi.length)}</legend>{pezzi.map((p) => <label key={p.chiave}><input type="checkbox" checked={!spenti.has(p.chiave)} onChange={() => alterna(p.chiave)} /><span className="taglia">{p.nome}</span></label>)}</fieldset>}
            <p className="minuto">Va bene la carta adesiva da stampante. Nella finestra di stampa scegli «Dimensioni effettive» o «100%».</p>
          </div>
        </div>)}
    </Finestra>
  );
}
