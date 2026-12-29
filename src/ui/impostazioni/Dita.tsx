// Impostazioni › Con le dita: tutti i gesti con il loro disegno, quali tenere, quanto premere, da che parte sta il pollice.
import { useState, type CSSProperties, type ReactElement } from 'react';
import { GraduationCap, RotateCcw } from 'lucide-react';
import { DOVE_GESTI, GESTI, type Gesto } from '../../modelli/gesti.ts';
import { numero, t, tn } from '../../nucleo/lingue.ts';
import { avvisa } from '../avvisi.tsx';
import { Levetta, Scelte } from '../comuni.tsx';
import { NOMI_CASSETTI } from '../editor/nomi-cassetti.ts';
import { usePressione } from '../gesti.ts';
import { fruscio } from '../suonini.ts';
import { puoVibrare, vibra } from '../tatto.ts';
import { cambiaPreferenze, PREFERENZE, usePreferenze } from '../usa.ts';
import { azzeraUsi } from '../usi.ts';
import { MioTratto } from './MioTratto.tsx';
import { SegnoGesto } from './SegnoGesto.tsx';
import './impostazioni.css';

const ATTESE = [{ v: '300', nome: 'Breve' }, { v: '450', nome: 'Normale' }, { v: '700', nome: 'Lunga' }, { v: '1000', nome: 'Molto lunga' }] as const;
const POSTI = { 'giu-dx': 'In basso a destra', 'giu-sx': 'In basso a sinistra', 'mezzo-dx': 'A metà, a destra', 'mezzo-sx': 'A metà, a sinistra' } as const;

export function Dita(): ReactElement {
  const p = usePreferenze(), g = p.gesti, su = (x: Partial<typeof g>): void => cambiaPreferenze({ gesti: { ...g, ...x } }), posto = p.postoAssistente ? (p.postoAssistente.y < 0.7 ? 'mezzo' : 'giu') + (p.postoAssistente.x < 0.5 ? '-sx' : '-dx') : 'giu-dx';
  const comEra = (): void => { const prima = { gesti: g, misure: p.misure, lente: p.lente, tatto: p.tatto, suoni: p.suoni, manoSinistra: p.manoSinistra, postoAssistente: p.postoAssistente }; cambiaPreferenze({ gesti: PREFERENZE.gesti, misure: PREFERENZE.misure, lente: PREFERENZE.lente, tatto: PREFERENZE.tatto, suoni: PREFERENZE.suoni, manoSinistra: PREFERENZE.manoSinistra, postoAssistente: null }); avvisa('Tutto com’era all’inizio', { azione: { nome: t('Annulla¦passo'), fai: () => cambiaPreferenze(prima) } }); };
  return (
    <>
      <div className="gruppi-impostazioni">
        <section><h2>Quali gesti usare</h2><p className="tenue">Spegnerli non toglie niente: ognuno ha un pulsante che fa la stessa cosa.</p>
          <Levetta nome="Colpetto con due o tre dita" spiega="Due annullano, tre ripetono" attiva={g.dita} cambia={(dita) => su({ dita })} />
          <Levetta nome="Tenere premuto" spiega="Menu, originale, scelta multipla, nomi delle icone" attiva={g.lungo} cambia={(lungo) => su({ lungo })} />
          {g.lungo && <div className="campo"><span className="nome">Quanto devi tenere premuto</span><Scelte capo etichetta="Quanto devi tenere premuto" valore={String(ATTESE.reduce((a, x) => (Math.abs(Number(x.v) - g.attesa) < Math.abs(Number(a.v) - g.attesa) ? x : a)).v)} voci={ATTESE.map((x) => ({ v: x.v as string, nome: x.nome }))} cambia={(v) => su({ attesa: Number(v) })} /><Provala /></div>}
          <Levetta nome="Scorrere di lato" spiega="Le righe scoprono i pulsanti, il calendario cambia mese" attiva={g.scorri} cambia={(scorri) => su({ scorri })} />
          <Levetta nome="Due tocchi avvicinano la foto" spiega="Se no, aprono le sue proprietà" attiva={g.ingrandisci} cambia={(ingrandisci) => su({ ingrandisci })} />
          <p><button type="button" className="p piccolo" onClick={comEra}><RotateCcw size={15} />Rimetti com’era</button></p></section>
        <section><h2>Mentre tocchi</h2>
          <Levetta nome="Una lente sotto il dito" spiega="Mostra il punto coperto quando serve precisione: ritaglio, selezione, maniglie" attiva={p.lente} cambia={(lente) => cambiaPreferenze({ lente })} />
          <Levetta nome="Gradi e percentuali" spiega="Accanto al dito, mentre giri o ingrandisci" attiva={p.misure} cambia={(misure) => cambiaPreferenze({ misure })} />
          <Levetta nome="Risposta al tatto" spiega={puoVibrare() ? 'Un colpetto quando qualcosa si aggancia, parte o si elimina' : 'Un colpetto quando qualcosa si aggancia, parte o si elimina. Questo dispositivo non lo fa.'} attiva={p.tatto} cambia={(tatto) => { cambiaPreferenze({ tatto }); if (tatto) vibra('fatto'); }} />
          <Levetta nome="Suoni di matita e di carta" spiega="Un fruscio quando compare un contorno, un clic quando arriva una foto" attiva={p.suoni} cambia={(suoni) => { cambiaPreferenze({ suoni }); if (suoni) fruscio('matita'); }} /></section>
        <section><h2>Da che parte sta il pollice</h2><Levetta nome="Uso la mano sinistra" spiega="Pulsanti, menu e barra delle azioni passano a sinistra" attiva={p.manoSinistra} cambia={(manoSinistra) => cambiaPreferenze({ manoSinistra })} />
          {p.assistente.acceso && <div className="campo"><span className="nome">Il pulsante dell’assistente</span><Scelte capo etichetta="Il pulsante dell’assistente" valore={posto} voci={Object.entries(POSTI).map(([v, nome]) => ({ v, nome }))} cambia={(v) => cambiaPreferenze({ postoAssistente: v === 'giu-dx' ? null : { x: v.endsWith('-sx') ? 0 : 1, y: v.startsWith('mezzo') ? 0.45 : 0.86 } })} /><p className="minuto">Sul telefono. Lo puoi anche trascinare.</p></div>}</section>
        <MioTratto />
        <Usi />
      </div>
      <section className="tutti-gesti"><header className="testatina"><h2>Tutti i gesti</h2><a className="p piccolo spinge" href="#/impara/dita"><GraduationCap size={16} />Provali in una lezione</a></header>
        {(Object.keys(DOVE_GESTI) as Gesto['dove'][]).map((d) => <div key={d}><h3>{DOVE_GESTI[d]}</h3><ul>{GESTI.filter((x) => x.dove === d).map((x) => { const spento = !!x.spegne && !g[x.spegne]; return <li key={x.chiave} className={spento ? 'spento' : undefined}><SegnoGesto che={x.segno} /><div><strong>{x.nome}{spento && <span className="minuto"> {t('spento¦gesto')}</span>}</strong><p>{x.fa}</p><p className="tenue">{t('Oppure: {1}', x.invece)}</p></div></li>; })}</ul></div>)}</section>
    </>
  );
}

/** Si prova subito quanto bisogna tenere premuto: il riquadro si riempie, e dice quando ci si è. */
function Provala(): ReactElement {
  const [preso, set] = useState(0), premi = usePressione('button', () => set((n) => n + 1), undefined, false), { gesti } = usePreferenze();
  return <span data-lungo {...premi}><button type="button" className="p prova-lungo" style={{ '--attesa': `${gesti.attesa}ms` } as CSSProperties}><span>{preso ? tn(preso, 'Presa! Ancora?', 'Presa {1} volte') : 'Prova: tieni premuto qui'}</span></button></span>;
}

const AZIONI: Record<string, string> = { annulla: 'Annullamenti', elimina: 'Eliminazioni', esporta: 'Esportazioni', riavvolgi: 'Volte che hai riavvolto' };
function Usi(): ReactElement {
  const { usi } = usePreferenze(), c = Object.entries(usi.cassetti).filter(([k]) => NOMI_CASSETTI[k]).sort((a, b) => b[1] - a[1]), a = Object.entries(usi.azioni).filter(([k]) => AZIONI[k]), max = c[0]?.[1] ?? 1;
  return (
    <section><h2>Che cosa usi di più</h2><Levetta nome="Conta i cassetti che apri" spiega="Solo numeri, solo qui: servono a proporti un ordine per la cassettiera" attiva={usi.conta} cambia={(conta) => cambiaPreferenze({ usi: { ...usi, conta } })} />
      {c.length > 0 && <ul className="usi-cassetti">{c.slice(0, 8).map(([k, n]) => <li key={k}><span>{t(NOMI_CASSETTI[k]!)}</span><i aria-hidden="true"><b style={{ width: `${(n / max) * 100}%` }} /></i><span className="minuto">{numero(n)}</span></li>)}</ul>}
      {a.length > 0 && <p className="tenue">{a.map(([k, n]) => `${t(AZIONI[k]!)}: ${numero(n)}`).join(' · ')}</p>}
      {(c.length > 0 || a.length > 0) && <p><button type="button" className="p piccolo" onClick={() => { const prima = usi; azzeraUsi(); avvisa('Contatori a zero', { azione: { nome: t('Annulla¦passo'), fai: () => cambiaPreferenze({ usi: prima }) } }); }}>Azzera</button></p>}</section>
  );
}
