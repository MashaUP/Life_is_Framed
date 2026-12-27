// Il campo di comando: Ctrl+K da qualsiasi schermata. Va dove si chiede, apre un progetto per nome, oppure passa la frase all'assistente.
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, FileImage, Gamepad2, LayoutTemplate, Search, Sparkles } from 'lucide-react';
import { attivi } from '../../dati/progetti.ts';
import { semplice } from '../../ai/capisci.ts';
import { MODELLI } from '../../modelli/modelli.ts';
import { NOMI_TIPO } from '../../nucleo/valori.ts';
import { t } from '../../nucleo/lingue.ts';
import { ConFoto } from '../ScegliModello.tsx';
import type { ModelloPronto } from '../../modelli/modelli.ts';
import { vai } from '../percorso.ts';
import { useModale, usePreferenze, useTabella } from '../usa.ts';
import * as cervello from './cervello.ts';
import { idee } from './idee.ts';
import './assistente.css';

interface Voce { chiave: string; nome: string; sotto: string; icona: ReactElement; fai: () => void }
const LUOGHI: readonly [string, string, string][] = [['/', 'Home', ''], ['/editor', 'I tuoi progetti', 'Editor'], ['/studio', 'Monta una scena', 'Studio'], ['/studio/storie', 'Storie', 'Studio'], ['/studio/tavole', 'Storyboard e fumetti', 'Studio'], ['/studio/personaggi', 'Personaggi', 'Studio'], ['/diario', 'Il tuo diario', 'Diario'], ['/diario/pagine', 'Pagine', 'Diario'], ['/diario/pagine/nuova', 'Scrivi una pagina nuova', 'Diario'], ['/diario/linea', 'Linea del tempo', 'Diario'], ['/diario/luoghi', 'Luoghi', 'Diario'], ['/diario/muri', 'Muri', 'Diario'], ['/diario/sfide', 'Sfide', 'Diario'], ['/libreria', 'Adesivi', 'Libreria'], ['/libreria/atmosfere', 'Atmosfere', 'Libreria'], ['/libreria/temi', 'Temi', 'Libreria'], ['/collezione', 'Tutti i giochi', 'Collezione'], ['/collezione/statistiche', 'Statistiche', 'Collezione'], ['/assistente', 'Impostazioni dell’assistente', 'Assistente'], ['/assistente/cronologia', 'Che cosa ha fatto', 'Assistente'], ['/impostazioni', 'Impostazioni', ''], ['/impostazioni/scorciatoie', 'Scorciatoie da tastiera', 'Impostazioni'], ['/impostazioni/dati', 'Dati e backup', 'Impostazioni']];

export default function Comando({ chiudi }: { chiudi: () => void }): ReactElement {
  const r = useRef<HTMLDialogElement>(null), lista = useRef<HTMLUListElement>(null), [testo, set] = useState(''), [scelto, setScelto] = useState(0), progetti = useTabella('progetti'), giochi = useTabella('giochi'), { assistente } = usePreferenze(), [modello, setModello] = useState<ModelloPronto | null>(null);
  useModale(r);
  const voci = useMemo((): Voce[] => {
    const q = semplice(testo), parole = q.split(' ').filter(Boolean), si = (s: string): boolean => { const x = ` ${semplice(s)}`; return parole.every((p) => x.includes(` ${p}`)); }, va = (a: string) => (): void => { chiudi(); vai(a); }, l: Voce[] = [], m = cervello.momento(0);
    const chiede: Voce = { chiave: 'chiedi', nome: testo.trim() ? t('Chiedi all’assistente: «{1}»', testo.trim()) : t('Apri l’assistente'), sotto: '', icona: <Sparkles size={18} />, fai: () => { const x = testo.trim(); chiudi(); if (x) void cervello.chiedi(x); else cervello.apri(true); } };
    if (!q) return [...(assistente.acceso ? [chiede, ...idee(m).slice(0, 4).map((x): Voce => ({ chiave: x.testo, nome: t(x.testo), sotto: t('Assistente'), icona: <Sparkles size={18} />, fai: () => { chiudi(); void cervello.chiedi(t(x.testo), [], x.passi); } }))] : []), ...LUOGHI.slice(0, 6).map(([a, n, s]): Voce => ({ chiave: a, nome: t(n), sotto: s ? t(s) : '', icona: <ArrowRight size={18} />, fai: va(a) }))];
    for (const [a, n, s] of LUOGHI) if (si(`${t(n)} ${s ? t(s) : ''}`)) l.push({ chiave: a, nome: t(n), sotto: s ? t(s) : '', icona: <ArrowRight size={18} />, fai: va(a) });
    for (const p of attivi(progetti).filter((x) => si(`${x.titolo} ${x.luogo} ${x.tag.join(' ')}`)).sort((a, b) => b.modificato - a.modificato).slice(0, 6)) l.push({ chiave: p.id, nome: p.titolo, sotto: NOMI_TIPO[p.tipo], icona: <FileImage size={18} />, fai: va(`/progetto/${p.id}`) });
    for (const g of (giochi ?? []).filter((x) => si(x.titolo)).slice(0, 4)) l.push({ chiave: g.id, nome: g.titolo, sotto: t('Collezione'), icona: <Gamepad2 size={18} />, fai: va(`/collezione/gioco/${g.id}`) });
    for (const x of MODELLI.filter((y) => si(y.nome)).slice(0, 4)) l.push({ chiave: `m-${x.chiave}`, nome: x.nome, sotto: t('Modello'), icona: <LayoutTemplate size={18} />, fai: () => setModello(x) });
    // Più parole di solito sono una richiesta: l'assistente passa davanti, a meno che non ci sia già qualcosa che si chiama proprio così
    return assistente.acceso ? (parole.length > 2 && !l.some((x) => semplice(x.nome) === q) ? [chiede, ...l] : [...l, chiede]) : l;
  }, [testo, progetti, giochi, assistente.acceso, chiudi]);
  const i = Math.min(scelto, voci.length - 1); useEffect(() => { lista.current?.children[i]?.scrollIntoView({ block: 'nearest' }); }, [i]);
  if (modello) return <ConFoto m={modello} chiudi={chiudi} />;
  return createPortal(
    <dialog ref={r} className="comando" aria-label="Vai o chiedi" onCancel={(e) => { e.preventDefault(); chiudi(); }} onPointerDown={(e) => { if (e.target === r.current) chiudi(); }}>
      <div className="campo-comando"><Search size={20} /><input data-primo type="text" role="combobox" aria-expanded="true" aria-controls="voci-comando" aria-activedescendant={voci[i] ? `comando-${i}` : undefined} aria-label="Vai da qualche parte, apri un progetto o chiedi qualcosa" placeholder="Vai, apri, chiedi…" autoComplete="off" maxLength={600} value={testo} onChange={(e) => { set(e.target.value); setScelto(0); }} onKeyDown={(e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setScelto((i + (e.key === 'ArrowDown' ? 1 : -1) + voci.length) % Math.max(1, voci.length)); } else if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); voci[i]?.fai(); } }} /></div>
      {voci.length > 0 ? <ul ref={lista} id="voci-comando" role="listbox" aria-label="Risultati">{voci.map((v, k) => <li key={v.chiave} id={`comando-${k}`} role="option" aria-selected={k === i} onPointerMove={() => setScelto(k)} onClick={v.fai}>{v.icona}<strong className="taglia">{v.nome}</strong>{v.sotto && <span className="minuto">{v.sotto}</span>}</li>)}</ul> : <p className="tenue" style={{ padding: '4px 18px 18px' }}>Niente con questo nome.</p>}
    </dialog>, document.body,
  );
}
