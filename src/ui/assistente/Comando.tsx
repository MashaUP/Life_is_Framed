// Il campo di comando: Ctrl+K da qualsiasi schermata. Va dove si chiede, apre un progetto per nome, oppure passa la frase all'assistente.
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, BookOpen, FileImage, Gamepad2, GraduationCap, Lock, LayoutTemplate, MapPin, PackageOpen, Search, Shapes, Sparkles, X } from 'lucide-react';
import { elencoFoto, type VoceFoto } from '../../dati/foto.ts';
import { attivi } from '../../dati/progetti.ts';
import { dataLunga } from '../../dati/ricordi.ts';
import { semplice } from '../../ai/capisci.ts';
import { nativo } from '../../servizi/piattaforma.ts';
import { cercaComponenti, NOMI_COMPONENTI, type GruppoComponente } from '../../modelli/componenti.ts';
import { MODELLI } from '../../modelli/modelli.ts';
import { NOMI_TIPO } from '../../nucleo/valori.ts';
import { t } from '../../nucleo/lingue.ts';
import { ConFoto } from '../ScegliModello.tsx';
import type { ModelloPronto } from '../../modelli/modelli.ts';
import { vai } from '../percorso.ts';
import { GUIDE } from '../guide/elenco.ts';
import { Foto } from '../comuni.tsx';
import { NOMI_VOCI } from '../libreria/voci.tsx';
import { useDelDiario, useModale, usePreferenze, useSerrato, useTabella } from '../usa.ts';
import * as cervello from './cervello.ts';
import { idee } from './idee.ts';
import './assistente.css';

interface Voce { chiave: string; nome: string; sotto: string; icona: ReactElement; fai: () => void }
const PEZZI = Object.keys(NOMI_COMPONENTI) as GruppoComponente[];
const LUOGHI: readonly [string, string, string][] = [['/', 'Home', ''], ['/editor', 'I tuoi progetti', 'Editor'], ['/studio', 'Monta una scena', 'Studio'], ['/studio/storie', 'Storie', 'Studio'], ['/studio/tavole', 'Storyboard e fumetti', 'Studio'], ['/studio/personaggi', 'Personaggi', 'Studio'], ['/diario', 'Il tuo diario', 'Diario'], ['/diario/pagine', 'Pagine', 'Diario'], ['/diario/pagine/nuova', 'Scrivi una pagina nuova', 'Diario'], ['/diario/linea', 'Linea del tempo', 'Diario'], ['/diario/luoghi', 'Luoghi', 'Diario'], ['/diario/muri', 'Muri', 'Diario'], ['/diario/sfide', 'Sfide', 'Diario'], ['/libreria', 'Adesivi', 'Libreria'], ['/libreria/atmosfere', 'Atmosfere', 'Libreria'], ['/libreria/temi', 'Temi', 'Libreria'], ['/collezione', 'Tutti i giochi', 'Collezione'], ['/collezione/statistiche', 'Statistiche', 'Collezione'], ['/assistente', 'Impostazioni dell’assistente', 'Assistente'], ['/assistente/cronologia', 'Che cosa ha fatto', 'Assistente'], ['/impostazioni', 'Impostazioni', ''], ['/impostazioni/gesti', 'Con le dita', 'Impostazioni'], ['/impostazioni/scorciatoie', 'Scorciatoie da tastiera', 'Impostazioni'], ['/impostazioni/dati', 'Dati e backup', 'Impostazioni'], ['/impostazioni/eliminati', 'Eliminati di recente', 'Impostazioni'], ['/libreria/foto', 'Le tue foto', 'Libreria'], ['/libreria/suoni', 'Suoni', 'Libreria'], ['/libreria/moodboard', 'Moodboard', 'Libreria'], ['/diario/giochi', 'Ricordi di gioco', 'Diario'], ['/studio/cornice', 'Cornice digitale', 'Studio'], ['/impara', 'Impara facendo', ''], nativo ? ['/impostazioni/aggiornamenti', 'Aggiornamenti', 'Impostazioni'] : ['/scarica', 'Scarica l’app per Android', '']];

export default function Comando({ chiudi }: { chiudi: () => void }): ReactElement {
  const r = useRef<HTMLDialogElement>(null), lista = useRef<HTMLUListElement>(null), [testo, set] = useState(''), [scelto, setScelto] = useState(0), progetti = useTabella('progetti'), giochi = useTabella('giochi'), diario = useDelDiario('diario'), ricordi = useDelDiario('ricordi'), luoghi = useDelDiario('luoghi'), rg = useDelDiario('ricordiGioco'), mie = useTabella('libreria'), chiuso = useSerrato(), [foto, setFoto] = useState<readonly VoceFoto[]>(), invio = useRef(false), { assistente } = usePreferenze(), [modello, setModello] = useState<ModelloPronto | null>(null);
  useModale(r);
  // Le foto si leggono solo quando si comincia a scrivere: di solito si va da qualche parte e basta
  const q = semplice(testo), scrive = !!q; useEffect(() => { if (!scrive) return; let vivo = true; void elencoFoto().then((l) => { if (vivo) setFoto(l); }).catch(() => { if (vivo) setFoto((x) => x ?? []); /* senza foto si cerca il resto */ }); return () => { vivo = false; }; }, [scrive]);
  // L'archivio si legge mentre si scrive. Quello che viene dopo una parte non ancora letta aspetta: l'elenco cresce solo in fondo, e nessuna riga scivola via da sotto il dito proprio mentre la si tocca
  const { voci, tutte } = useMemo((): { voci: Voce[]; tutte: boolean } => {
    const parole = q.split(' ').filter(Boolean), si = (s: string): boolean => { const x = ` ${semplice(s)}`; return parole.every((p) => x.includes(` ${p}`)); }, va = (a: string) => (): void => { chiudi(); vai(a); }, l: Voce[] = [], m = cervello.momento(0), richiesta = assistente.acceso && parole.length > 2, finQui = { voci: richiesta ? [] : l, tutte: false };
    const chiede: Voce = { chiave: 'chiedi', nome: testo.trim() ? t('Chiedi all’assistente: «{1}»', testo.trim()) : t('Apri l’assistente'), sotto: '', icona: <Sparkles size={18} />, fai: () => { const x = testo.trim(); chiudi(); if (x) void cervello.chiedi(x); else cervello.apri(true); } };
    if (!q) return { tutte: true, voci: [...(assistente.acceso ? [chiede, ...idee(m).slice(0, 4).map((x): Voce => ({ chiave: x.testo, nome: t(x.testo), sotto: t('Assistente'), icona: <Sparkles size={18} />, fai: () => { chiudi(); void cervello.chiedi(t(x.testo), [], x.passi); } }))] : []), ...LUOGHI.slice(0, 6).map(([a, n, s]): Voce => ({ chiave: a, nome: t(n), sotto: s ? t(s) : '', icona: <ArrowRight size={18} />, fai: va(a) }))] };
    for (const [a, n, s] of LUOGHI) if (si(`${t(n)} ${s ? t(s) : ''}`)) l.push({ chiave: a, nome: t(n), sotto: s ? t(s) : '', icona: <ArrowRight size={18} />, fai: va(a) });
    if (!progetti) return finQui;
    for (const p of attivi(progetti).filter((x) => si(`${x.titolo} ${x.luogo} ${x.tag.join(' ')}`)).sort((a, b) => b.modificato - a.modificato).slice(0, 6)) l.push({ chiave: p.id, nome: p.titolo, sotto: NOMI_TIPO[p.tipo], icona: <FileImage size={18} />, fai: va(`/progetto/${p.id}`) });
    if (!diario) return finQui;
    for (const d of diario.filter((x) => si(`${x.titolo} ${x.luogo} ${x.tag.join(' ')} ${x.fogli.map((f) => f.testo).join(' ')}`)).sort((a, b) => b.data.localeCompare(a.data)).slice(0, 4)) l.push({ chiave: d.id, nome: d.titolo || d.fogli[0]?.testo.slice(0, 60) || t('Senza titolo'), sotto: dataLunga(d.data), icona: <BookOpen size={18} />, fai: va(`/diario/pagine/${d.id}`) });
    if (!ricordi) return finQui;
    for (const x of ricordi.filter((y) => si(`${y.titolo} ${y.luogo} ${y.descrizione} ${y.tag.join(' ')}`)).slice(0, 3)) l.push({ chiave: x.id, nome: x.titolo || t('Senza titolo'), sotto: t('Ricordo'), icona: <BookOpen size={18} />, fai: va(`/diario/linea/${x.id}`) });
    if (!luoghi) return finQui;
    for (const x of luoghi.filter((y) => si(`${y.nome} ${y.citta} ${y.paese} ${y.tag.join(' ')}`)).slice(0, 3)) l.push({ chiave: x.id, nome: x.nome, sotto: t('Luogo'), icona: <MapPin size={18} />, fai: va(`/diario/luoghi/${x.id}`) });
    if (!rg) return finQui;
    for (const x of rg.filter((y) => si(`${y.titolo} ${y.testo} ${y.tag.join(' ')}`)).slice(0, 3)) l.push({ chiave: x.id, nome: x.titolo || x.testo.slice(0, 60) || t('Senza titolo'), sotto: t('Ricordo di gioco'), icona: <Gamepad2 size={18} />, fai: va(`/diario/giochi/${x.id}`) });
    if (!giochi) return finQui;
    for (const g of giochi.filter((x) => si(x.titolo)).slice(0, 4)) l.push({ chiave: g.id, nome: g.titolo, sotto: t('Collezione'), icona: <Gamepad2 size={18} />, fai: va(`/collezione/gioco/${g.id}`) });
    for (const x of MODELLI.filter((y) => si(y.nome)).slice(0, 4)) l.push({ chiave: `m-${x.chiave}`, nome: x.nome, sotto: t('Modello'), icona: <LayoutTemplate size={18} />, fai: () => setModello(x) });
    if (q.length > 1) {
      if (!foto) return finQui;
      for (const x of foto.filter((y) => si(`${y.nome} ${y.descrizione} ${y.tag.join(' ')}`)).slice(0, 4)) l.push({ chiave: `f-${x.id}`, nome: x.nome || t('Foto'), sotto: t('Foto'), icona: <Foto id={x.id} alt="" />, fai: va(`/libreria/foto/${x.id}`) });
      for (const x of cercaComponenti(testo, PEZZI).slice(0, 5)) l.push({ chiave: `p-${x.chiave}`, nome: x.nome, sotto: NOMI_COMPONENTI[x.gruppo], icona: <Shapes size={18} />, fai: va(`/libreria?pezzo=${encodeURIComponent(x.chiave)}`) });
      if (!mie) return finQui;
      for (const x of mie.filter((y) => si(`${y.nome} ${(y.tag ?? []).join(' ')}`)).slice(0, 4)) l.push({ chiave: x.id, nome: x.nome, sotto: NOMI_VOCI[x.tipo][0], icona: <PackageOpen size={18} />, fai: va(x.tipo === 'raccolta' ? '/libreria/raccolte' : '/libreria/tuoi') });
      for (const g of GUIDE.filter((y) => si(`${t(y.titolo)} ${t(y.descrizione)}`)).slice(0, 3)) l.push({ chiave: `g-${g.chiave}`, nome: t(g.titolo), sotto: t('Lezione'), icona: <GraduationCap size={18} />, fai: va(`/impara/${g.chiave}`) });
      if (chiuso) l.push({ chiave: 'chiuso', nome: t('Il diario è chiuso: aprilo per cercare anche lì'), sotto: '', icona: <Lock size={18} />, fai: va('/diario') });
    }
    // Più parole di solito sono una richiesta: l'assistente passa davanti, a meno che non ci sia già qualcosa che si chiama proprio così
    return { tutte: true, voci: assistente.acceso ? (richiesta && !l.some((x) => semplice(x.nome) === q) ? [chiede, ...l] : [...l, chiede]) : l };
  }, [testo, q, progetti, giochi, diario, ricordi, luoghi, rg, mie, foto, chiuso, assistente.acceso, chiudi]);
  // Invio premuto prima che ci sia qualcosa da aprire: si apre appena c'è
  useEffect(() => { if (!invio.current || !(voci.length || tutte)) return; invio.current = false; voci[0]?.fai(); }, [voci, tutte]);
  const i = Math.min(scelto, voci.length - 1); useEffect(() => { lista.current?.children[i]?.scrollIntoView({ block: 'nearest' }); }, [i]);
  if (modello) return <ConFoto m={modello} chiudi={chiudi} />;
  return createPortal(
    <dialog ref={r} className="comando" aria-label="Vai o chiedi" onCancel={(e) => { e.preventDefault(); chiudi(); }} onPointerDown={(e) => { if (e.target === r.current) chiudi(); }}>
      <div className="campo-comando"><Search size={20} /><input data-primo type="text" role="combobox" aria-expanded="true" aria-controls="voci-comando" aria-activedescendant={voci[i] ? `comando-${i}` : undefined} aria-label="Vai da qualche parte, apri un progetto o chiedi qualcosa" placeholder="Vai, apri, chiedi…" autoComplete="off" maxLength={600} value={testo} onChange={(e) => { invio.current = false; set(e.target.value); setScelto(0); }} onKeyDown={(e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setScelto((i + (e.key === 'ArrowDown' ? 1 : -1) + voci.length) % Math.max(1, voci.length)); } else if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); if (voci[i]) voci[i].fai(); else invio.current = !tutte; } }} /><button type="button" className="pi mini" aria-label="Chiudi" onClick={chiudi}><X size={18} /></button></div>
      {voci.length > 0 ? <ul ref={lista} id="voci-comando" role="listbox" aria-label="Risultati" aria-busy={!tutte}>{voci.map((v, k) => <li key={v.chiave} id={`comando-${k}`} role="option" aria-selected={k === i} onPointerMove={() => setScelto(k)} onClick={v.fai}>{v.icona}<strong className="taglia">{v.nome}</strong>{v.sotto && <span className="minuto">{v.sotto}</span>}</li>)}</ul> : <p className="tenue" style={{ padding: '4px 18px 18px' }}>{tutte ? 'Niente con questo nome.' : 'Un momento…'}</p>}
    </dialog>, document.body,
  );
}
