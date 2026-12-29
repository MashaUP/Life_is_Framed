// Diario personale: pagine scritte a mano, indipendenti dai progetti. Si salvano da sole mentre si scrive.
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { ChevronLeft, ChevronRight, FilePlus2, Heart, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { aggiorna } from '../../dati/db.ts';
import { butta } from '../../dati/cestino.ts';
import { dataLunga, nuovaVoce } from '../../dati/ricordi.ts';
import type { VoceDiario } from '../../dati/tipi-dati.ts';
import { disegnaPagina } from '../../disegno/pagina.ts';
import { creaTela } from '../../disegno/tela.ts';
import { DISEGNI } from '../../modelli/disegni.ts';
import { nuovoId } from '../../nucleo/id.ts';
import { creaPagina, sfondoBase } from '../../nucleo/valori.ts';
import { eliminaPerOra, segnalaErrore } from '../avvisi.tsx';
import { Attesa, CampoEtichette, Cerca, FilaFoto, Finestra, Foto, Invito } from '../comuni.tsx';
import { Disegno } from '../disegno.tsx';
import { useRicordato, vai } from '../percorso.ts';
import { useBozza, useTabella, useTelefono } from '../usa.ts';
import { Collegati } from '../collegati.tsx';
import { CampoGioco, CampoLuogo, CampoProgetto, CampoUmore } from './moduli.tsx';
import { mesi, t } from '../../nucleo/lingue.ts';

const DECORI = ['rondine', 'spirale', 'stella', 'cuore', 'luna', 'sole', 'fiore', 'foglia', 'tazza', 'gatto', 'farfalla', 'nuvola', 'nota', 'faro', 'onda', 'cuffie'];

let carta: string | null = null;
/** Il foglio a righe è lo stesso delle scene, disegnato una volta sola. */
function useCarta(): string | null { const [u, set] = useState(carta); useEffect(() => { if (carta) return; const { tela, g } = creaTela(1000, 1400); disegnaPagina(g, { ...creaPagina({ w: 1080, h: 1512, sfondo: sfondoBase('carta', '#e9e0cc', '#6d86b8') }), sfondo: { tipo: 'carta', colore: '#e9e0cc', colore2: '#6d86b8', seme: 41 } }, { k: 1000 / 1080, finale: true, risorse: { immagine: () => null, maschera: () => null } }); carta = tela.toDataURL('image/jpeg', 0.86); tela.width = 0; set(carta); }, []); return u; }

export function Pagine({ id }: { id: string | undefined }): ReactElement {
  const tutte = useTabella('diario'), telefono = useTelefono(), [t, setT] = useRicordato('pagine-cerca', '', true), l = useMemo(() => (tutte ?? []).filter((v) => !t.trim() || `${v.titolo} ${v.luogo} ${v.tag.join(' ')} ${v.umore} ${v.fogli.map((f) => f.testo).join(' ')}`.toLocaleLowerCase().includes(t.trim().toLocaleLowerCase())).sort((a, b) => b.data.localeCompare(a.data) || b.creato - a.creato), [tutte, t]);
  const [nuova, setNuova] = useState<VoceDiario | null>(null);
  useEffect(() => { if (id === 'nuova') { const v = nuovaVoce(); setNuova(v); vai(`/diario/pagine/${v.id}`, true); } }, [id]);
  if (!tutte) return <Attesa />;
  const aperta = tutte.find((v) => v.id === id) ?? (nuova?.id === id ? nuova : undefined) ?? (!telefono && !id ? l[0] : undefined);
  let mese = '';
  const elenco = (
    <div className="diario-elenco">
      <div className="riga"><Cerca valore={t} cambia={setT} segnaposto="Cerca nel diario" /><button type="button" className="p primo" data-guida="scrivi" onClick={() => vai('/diario/pagine/nuova')}><Plus size={17} />Scrivi</button></div>
      {l.map((v) => { const m = v.data.slice(0, 7), testa = m !== mese; mese = m; return <div key={v.id}>{testa && <h3>{mesi()[Number(m.slice(5)) - 1]} {m.slice(0, 4)}</h3>}<a href={`#/diario/pagine/${v.id}`} aria-current={aperta?.id === v.id ? 'page' : undefined}><span className="giorno"><b>{Number(v.data.slice(8))}</b></span><span><strong className="taglia">{v.titolo || v.fogli[0]?.testo.slice(0, 50) || 'Pagina bianca'}</strong><span className="minuto taglia">{[v.umore, v.luogo].filter(Boolean).join(', ') || v.fogli[0]?.testo.slice(0, 60)}</span></span>{v.preferito && <Heart size={13} fill="var(--rosa)" color="var(--rosa)" aria-label="Preferita" />}</a></div>; })}
      {!l.length && t && <p className="tenue">Nessuna pagina con «{t}».</p>}
    </div>
  );
  if (!tutte.length && !aperta) return <Invito disegno="quaderno" titolo="Le prime pagine sono le più belle" azioni={<button type="button" className="p primo" data-guida="scrivi" onClick={() => vai('/diario/pagine/nuova')}>Scrivi la prima pagina</button>}>Un posto solo tuo: testi, foto, luoghi, umori. Resta tutto su questo dispositivo.</Invito>;
  if (telefono) return aperta ? <Quaderno key={aperta.id} v={aperta} /> : elenco;
  return <div className="diario-due">{elenco}{aperta ? <Quaderno key={aperta.id} v={aperta} /> : <Invito disegno="matita" titolo="Scegli una pagina" />}</div>;
}

function Quaderno({ v: iniziale }: { v: VoceDiario }): ReactElement {
  const { v, su, ora: ultima, ferma } = useBozza('diario', iniziale, segnalaErrore), [f, setF] = useState(0), [dettagli, setDettagli] = useState(false), sfondo = useCarta(), telefono = useTelefono(), area = useRef<HTMLTextAreaElement>(null), titolo = useRef<HTMLTextAreaElement>(null);
  const foglio = v.fogli[Math.min(f, v.fogli.length - 1)]!, cambiaFoglio = (x: Partial<typeof foglio>): void => su({ fogli: ultima.current.fogli.map((q) => (q.id === foglio.id ? { ...q, ...x } : q)) });
  useEffect(() => { const t = area.current; if (t) { t.style.height = 'auto'; t.style.height = `${Math.max(300, t.scrollHeight)}px`; } }, [foglio.testo, foglio.id]);
  // Il titolo va a capo invece di tagliarsi; si rimisura quando il carattere scritto a mano è arrivato
  useEffect(() => { const misura = (): void => { const t = titolo.current; if (t) { t.style.height = 'auto'; t.style.height = `${t.scrollHeight}px`; } }; misura(); void document.fonts.ready.then(misura); }, [v.titolo]);
  const elimina = async (): Promise<void> => { const c = ferma(); if (await eliminaPerOra('Pagina eliminata', () => butta([{ genere: 'diario', titolo: c.titolo || t('Senza titolo'), foto: c.fogli.flatMap((q) => q.foto)[0] ?? null, via: [{ t: 'diario', togli: v.id }], righe: [{ t: 'diario', metti: c }] }]), 'diario')) vai('/diario/pagine', true); else su({}); };
  // Il foglio si può rimettere anche se intanto si è andati altrove: allora si riscrive nell'archivio
  const viva = useRef(true); useEffect(() => { viva.current = true; return () => { viva.current = false; }; }, []);
  const viaFoglio = (): void => {
    const tolto = foglio, dove = ultima.current.fogli.findIndex((q) => q.id === tolto.id), conLui = (l: typeof v.fogli): typeof v.fogli => (l.some((q) => q.id === tolto.id) ? l : [...l.slice(0, dove), tolto, ...l.slice(dove)]); su({ fogli: ultima.current.fogli.filter((q) => q.id !== tolto.id) }); setF(Math.max(0, f - 1));
    void eliminaPerOra('Foglio eliminato', () => Promise.resolve(async () => { if (viva.current) su({ fogli: conLui(ultima.current.fogli) }); else await aggiorna('diario', v.id, (x) => (x ? { ...x, fogli: conLui(x.fogli), modificato: Date.now() } : undefined)); }));
  };
  return (
    <article className="quaderno" style={sfondo ? { backgroundImage: `url(${sfondo})` } : undefined}>
      <header>
        {telefono && <button type="button" className="pi" aria-label="Torna all’elenco" onClick={() => vai('/diario/pagine')}><ChevronLeft size={21} /></button>}
        <input type="date" aria-label="Data" value={v.data} onChange={(e) => { if (e.target.value) su({ data: e.target.value }); }} />
        <span className="minuto stato" role="status">Si salva da sola</span>
        <button type="button" className="pi" aria-pressed={v.preferito} aria-label="Preferita" onClick={() => su({ preferito: !v.preferito })}><Heart size={18} fill={v.preferito ? 'currentColor' : 'none'} /></button><button type="button" className="pi" aria-label="Umore, luogo e dettagli" title="Umore, luogo e dettagli" onClick={() => setDettagli(true)}><SlidersHorizontal size={18} /></button><button type="button" className="pi" aria-label="Elimina la pagina" onClick={() => void elimina()}><Trash2 size={18} /></button>
      </header>
      <p className="data-lunga">{dataLunga(v.data)}{v.luogo ? `, ${v.luogo}` : ''}</p>
      <textarea ref={titolo} className="titolo-diario" rows={1} value={v.titolo} placeholder="Titolo" aria-label="Titolo" maxLength={120} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); area.current?.focus(); } }} onChange={(e) => su({ titolo: e.target.value.replace(/\s*\n\s*/g, ' ') })} />
      {v.decoro && <span className="decoro"><Disegno chiave={v.decoro} lato={telefono ? 58 : 88} spessore={4} /></span>}
      {foglio.foto.length > 0 && <div className="foto-diario">{foglio.foto.map((x, i) => <figure key={x} style={{ rotate: `${[-3, 2, -1.5, 3][i % 4]}deg` }}><Foto id={x} alt={`Foto ${i + 1}`} /></figure>)}</div>}
      <textarea ref={area} className="testo-diario" value={foglio.testo} placeholder="Oggi…" aria-label="Testo della pagina" autoFocus={!v.titolo && !foglio.testo && !telefono} onChange={(e) => cambiaFoglio({ testo: e.target.value })} />
      <FilaFoto nome="Foto di questa pagina" foto={foglio.foto} cambia={(foto) => cambiaFoglio({ foto })} />
      <footer>{v.umore && <span className="umore">{v.umore}</span>}{v.tag.map((x) => <span key={x} className="umore">#{x}</span>)}
        <span className="spinge riga">{v.fogli.length > 1 && <><button type="button" className="pi mini" aria-label="Foglio precedente" disabled={!f} onClick={() => setF(f - 1)}><ChevronLeft size={18} /></button><span>{f + 1} di {v.fogli.length}</span><button type="button" className="pi mini" aria-label="Foglio successivo" disabled={f >= v.fogli.length - 1} onClick={() => setF(f + 1)}><ChevronRight size={18} /></button><button type="button" className="pi mini" aria-label="Elimina questo foglio" onClick={viaFoglio}><Trash2 size={16} /></button></>}<button type="button" className="pi mini" aria-label="Aggiungi un foglio" title="Aggiungi un foglio" onClick={() => { su({ fogli: [...ultima.current.fogli, { id: nuovoId(), testo: '', foto: [] }] }); setF(v.fogli.length); }}><FilePlus2 size={18} /></button></span></footer>
      <Collegati genere="diario" id={v.id} />
      {dettagli && <Finestra titolo="Dettagli della pagina" chiudi={() => setDettagli(false)} piede={<button type="button" className="p primo" onClick={() => setDettagli(false)}>Fatto</button>}><div className="colonna">
        <CampoUmore nome="Umore o categoria" valore={v.umore} cambia={(umore) => su({ umore })} />
        <CampoLuogo valore={v.luogo} cambia={(luogo, luogoId) => su({ luogo, luogoId })} /><CampoEtichette nome="Etichette" valori={v.tag} cambia={(tag) => su({ tag })} /><CampoGioco valore={v.giocoId} cambia={(giocoId) => su({ giocoId })} /><CampoProgetto valore={v.progettoId} cambia={(progettoId) => su({ progettoId })} />
        <div className="campo"><span className="nome">Disegno in alto</span><div className="decori"><button type="button" aria-pressed={!v.decoro} onClick={() => su({ decoro: '' })}>–</button>{DECORI.map((d) => <button key={d} type="button" aria-pressed={v.decoro === d} aria-label={DISEGNI.find((x) => x.chiave === d)?.nome ?? d} onClick={() => su({ decoro: d })}><Disegno chiave={d} lato={30} /></button>)}</div></div>
      </div></Finestra>}
    </article>
  );
}
