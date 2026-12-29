// Che cosa si è esportato: quando, com'era, e un tasto per rifarlo uguale. I file stanno dove li si è salvati, qui c'è solo la scheda.
import { useEffect, useState, type ReactElement } from 'react';
import { Download, ExternalLink, MoreHorizontal, Trash2 } from 'lucide-react';
import { ascolta } from '../../dati/db.ts';
import { leggiEsportazioni, togliEsportazioni, type Esportata } from '../../dati/esportazioni.ts';
import { data, t, tn } from '../../nucleo/lingue.ts';
import { conferma, segnalaErrore } from '../avvisi.tsx';
import { Attesa, Foto, Invito, Menu, peso } from '../comuni.tsx';
import { lasciaRifai, type Cosa } from '../editor/rifai.ts';
import { vai } from '../percorso.ts';
import { useTabella } from '../usa.ts';

const CHE: Record<Cosa, string> = { pagina: 'Immagine', tutte: 'Tutte le pagine', pdf: 'PDF', foglio: 'Storyboard', pannelli: 'Vignette', video: 'Video', gif: 'GIF', fotogrammi: 'Fotogrammi', formati: 'Più formati', nascita: 'Com’è nata', interattiva: 'Storia da aprire' };

export function Esportazioni(): ReactElement {
  const [l, set] = useState<Esportata[]>(), progetti = useTabella('progetti');
  useEffect(() => { let vivo = true; const f = (): void => { void leggiEsportazioni().then((x) => { if (vivo) set(x); }).catch((e: unknown) => segnalaErrore(e)); }; f(); const via = ascolta((e) => { if (e === 'valori') f(); }); return () => { vivo = false; via(); }; }, []);
  if (!l || !progetti) return <Attesa />;
  if (!l.length) return <Invito disegno="fotocamera" titolo="Non hai ancora esportato niente" azioni={<button type="button" className="p primo" onClick={() => vai('/editor')}>Vai ai progetti</button>}>Quando salvi un’immagine, un PDF o un video, qui resta la scheda: che cos’era, quanto pesava, dov’è finito. E lo rifai uguale con un tocco.</Invito>;
  const svuota = async (): Promise<void> => { if (await conferma({ titolo: 'Svuoto l’elenco?', testo: 'I file che hai salvato restano dove sono.', si: 'Svuota' })) await togliEsportazioni(null); };
  return (
    <>
      <div className="attrezzi"><p className="tenue">{tn(l.length, '{1} esportazione', '{1} esportazioni')}. I file sono dove li hai salvati: qui c’è solo l’elenco, e resta su questo dispositivo.</p><button type="button" className="p piccolo spinge" onClick={() => void svuota().catch((e: unknown) => segnalaErrore(e))}><Trash2 size={15} />Svuota l’elenco</button></div>
      <ul className="esportate">{l.map((x) => { const p = progetti.find((y) => y.id === x.progettoId), che = Object.hasOwn(CHE, x.cosa) ? t(CHE[x.cosa as Cosa]) : x.cosa; return (
        <li key={x.id}><span className="foto-esportata">{p?.miniatura ? <Foto id={p.miniatura} alt="" /> : null}</span>
          <div><strong className="taglia">{x.nome}</strong><p className="minuto">{[che, x.w ? `${x.w} × ${x.h}` : '', peso(x.byte), data(new Date(x.quando), { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })].filter(Boolean).join(', ')}</p><p className="minuto">{x.dove ? t('Salvato in {1}', x.dove) : t('Condiviso')}{p ? '' : `. ${t('Il progetto non c’è più')}`}</p></div>
          {p && <button type="button" className="p piccolo" onClick={() => { lasciaRifai(p.id, { cosa: x.cosa as Cosa, prof: x.prof }); vai(`/progetto/${p.id}`); }}><Download size={15} />Rifai</button>}
          <Menu etichetta={`Azioni su «${x.nome}»`} voci={[...(p ? [{ nome: 'Apri il progetto', icona: <ExternalLink size={16} />, fai: () => vai(`/progetto/${p.id}`) }, null] : []), { nome: 'Togli dall’elenco', icona: <Trash2 size={16} />, fai: () => void togliEsportazioni([x.id]).catch((e: unknown) => segnalaErrore(e)) }]}><MoreHorizontal size={18} /></Menu></li>); })}</ul>
    </>
  );
}
