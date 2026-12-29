// Foto arrivate dal menu «Condividi» del telefono. Prima si chiede dove metterle; finché non si sceglie restano da parte, e uscendo di qui non si perdono.
import { useCallback, useEffect, useMemo, useState, type ReactElement } from 'react';
import { BookOpen, FileImage, FolderHeart, ImagePlus, Images, ListOrdered, Sparkles, X } from 'lucide-react';
import { annotaFoto } from '../dati/foto.ts';
import { attivi } from '../dati/progetti.ts';
import { oggi, scriviAlVolo } from '../dati/ricordi.ts';
import { t, tn } from '../nucleo/lingue.ts';
import { mandaAlProgetto } from './arrivi.ts';
import { portaAlLotto } from './assistente/porta.ts';
import { avvisa, segnalaErrore } from './avvisi.tsx';
import { avviaCoda } from './coda.ts';
import { Attesa, Invito, leggiFoto, type FotoLetta } from './comuni.tsx';
import { daFoto } from './nuovi.ts';
import { vai } from './percorso.ts';
import { cambiaPreferenze, usePreferenze, useTabella } from './usa.ts';
import './condivise.css';

const DEPOSITO = 'lif-condivisi';
interface Posto { chiave: string; nome: string; spiega: string; icona: ReactElement; fai: (v: FotoLetta[]) => Promise<unknown> }

export function Condivise(): ReactElement {
  const [file, setFile] = useState<File[] | null>(null), [lavora, setLavora] = useState(false), { condivise: ultima, ultimoProgetto, assistente } = usePreferenze(), progetti = useTabella('progetti'), aperto = ultimoProgetto ? attivi(progetti).find((p) => p.id === ultimoProgetto.id) : undefined;
  const leggi = useCallback(async (): Promise<void> => { const c = await caches.open(DEPOSITO), f: File[] = []; for (const r of await c.keys()) { const x = await c.match(r); if (x) { const b = await x.blob(); f.push(new File([b], new URL(r.url).searchParams.get('nome') ?? 'Foto', { type: b.type })); } } setFile(f); }, []);
  useEffect(() => { const f = (): void => void leggi().catch((e: unknown) => { segnalaErrore(e); setFile([]); }); f(); addEventListener('foto-condivise', f); return () => removeEventListener('foto-condivise', f); }, [leggi]);
  const url = useMemo(() => (file ?? []).slice(0, 12).map((f) => URL.createObjectURL(f)), [file]); useEffect(() => () => { for (const u of url) URL.revokeObjectURL(u); }, [url]);
  if (!file || !progetti) return <Attesa />;
  if (!file.length) return <Invito disegno="istantanea" titolo="Nessuna foto da importare" azioni={<button type="button" className="p primo" onClick={() => vai('/')}>Vai alla Home</button>} />;
  const n = file.length, tante = n > 1, svuota = (): Promise<unknown> => caches.delete(DEPOSITO);
  const posti: Posto[] = [
    { chiave: 'nuova', nome: tante ? 'Una storia nuova' : 'Una scena nuova', spiega: tante ? 'Una scena per ogni foto' : 'Scegli il soggetto e cominci', icona: <ImagePlus size={24} />, fai: daFoto },
    ...(aperto ? [{ chiave: 'progetto', nome: t('In «{1}»', aperto.titolo), spiega: aperto.pagine.length > 1 || aperto.tipo === 'storia' ? tn(n, 'Una scena in più', '{1} scene in più') : t('Sulla scena a cui stavi lavorando'), icona: <FileImage size={24} />, fai: async (v: FotoLetta[]) => { mandaAlProgetto(aperto.id, v); vai(`/progetto/${aperto.id}/${Math.min(ultimoProgetto!.pagina, aperto.pagine.length - 1)}`); } }] : []),
    { chiave: 'diario', nome: 'Nel diario di oggi', spiega: 'In fondo alla pagina di oggi', icona: <BookOpen size={24} />, fai: async (v) => { const id = await scriviAlVolo('', v.map((x) => x.id), oggi()); vai(`/diario/pagine/${id}`); } },
    ...(tante ? [{ chiave: 'coda', nome: 'Una dopo l’altra', spiega: 'Ogni foto la sua scena, con lo stesso aspetto', icona: <ListOrdered size={24} />, fai: avviaCoda }] : []),
    ...(tante && assistente.acceso ? [{ chiave: 'lotto', nome: 'Tante foto insieme', spiega: 'L’assistente le divide e propone', icona: <Sparkles size={24} />, fai: async (v: FotoLetta[]) => { portaAlLotto(v); vai('/assistente/foto'); } }] : []),
    { chiave: 'libreria', nome: 'Solo tra le mie foto', spiega: 'Le usi quando vuoi', icona: <FolderHeart size={24} />, fai: async (v) => { for (const x of v) await annotaFoto(x.id, { tieni: true }); vai('/libreria/foto'); avvisa(tn(v.length, 'Una foto nella Libreria', '{1} foto nella Libreria')); } },
  ];
  const ordine = [...posti].sort((a, b) => Number(b.chiave === ultima) - Number(a.chiave === ultima));
  const scegli = async (p: Posto): Promise<void> => {
    setLavora(true);
    try { const v = await leggiFoto(file, 'foto', (x) => void leggiFoto([x]).then((y) => (y.length ? p.fai(y) : undefined)).catch((e: unknown) => segnalaErrore(e))); await svuota(); if (!v.length) { setFile([]); return; } cambiaPreferenze({ condivise: p.chiave }); await p.fai(v); } catch (e) { segnalaErrore(e); } finally { setLavora(false); }
  };
  return (
    <div className="pagina-area condivise">
      <header className="testata"><div><h1>{tante ? 'Dove metto queste foto?' : 'Dove metto questa foto?'}</h1><p>{tn(n, 'Una foto in attesa. Resta qui finché non scegli.', '{1} foto in attesa. Restano qui finché non scegli.')}</p></div></header>
      <ul className="in-attesa" aria-hidden="true">{url.map((u) => <li key={u}><img src={u} alt="" onError={(e) => { e.currentTarget.hidden = true; }} /></li>)}{n > url.length && <li className="altre">+{n - url.length}</li>}</ul>
      {lavora ? <Attesa testo={tante ? 'Importo le foto…' : 'Importo la foto…'} /> : <ul className="posti-foto">{ordine.map((p, i) => <li key={p.chiave}><button type="button" className={i === 0 ? 'primo' : undefined} onClick={() => void scegli(p)}>{p.icona}<span><strong className="taglia">{p.nome}</strong><span>{p.spiega}{p.chiave === ultima && <em>. {t('Come l’ultima volta')}</em>}</span></span></button></li>)}</ul>}
      {!lavora && <p className="riga capo"><button type="button" className="p vuoto" onClick={() => void svuota().then(() => vai('/'), (e: unknown) => segnalaErrore(e))}><X size={17} />Lascia perdere</button>{tante && <span className="minuto"><Images size={14} /> {t('Gli originali nella tua galleria non si toccano.')}</span>}</p>}
    </div>
  );
}
