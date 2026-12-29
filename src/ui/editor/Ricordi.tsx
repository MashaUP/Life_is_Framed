// Dai propri ricordi al foglio: una pagina di diario, un momento o un altro progetto diventano una stampa e un biglietto da appoggiare dove si vuole.
// Sono copie: spostarle, cambiarle o buttarle non tocca l'originale.
import { useMemo, useState, type ReactElement } from 'react';
import { Check, Plus } from 'lucide-react';
import { prendi } from '../../dati/db.ts';
import { apriProgetto } from '../../dati/progetti.ts';
import { cercaLinea, componiLinea, dataLunga, titoliGiochi, type OrigineRicordo, type VoceLinea } from '../../dati/ricordi.ts';
import { salvaTela } from '../../dati/risorse.ts';
import { sullaPagina } from '../../disegno/misure.ts';
import { componi } from '../../disegno/testo.ts';
import { rendiPagina, scalaOriginale } from '../../esporta/rendi.ts';
import { aggiungi } from '../../modelli/operazioni.ts';
import { conFoto, istantanea, type FotoScelta } from '../../modelli/pagine.ts';
import { nuovoId } from '../../nucleo/id.ts';
import type { Elemento, ElFoto, ElNota, Id, Pagina, Tema } from '../../nucleo/tipi.ts';
import { creaNota, stileDiario } from '../../nucleo/valori.ts';
import { avvisa, segnalaErrore } from '../avvisi.tsx';
import { Attesa, Cerca, Finestra, Foto, Invito } from '../comuni.tsx';
import { useDelDiario, useTabella } from '../usa.ts';
import { colloca } from './Componenti.tsx';
import { useEditore, type Editore } from './stato.ts';

const NOMI: Record<OrigineRicordo, string> = { progetto: 'Progetti', diario: 'Diario', ricordo: 'Ricordi', gioco: 'Giochi' };

/** Una stampa della prima scena di un progetto, com'è adesso. */
async function stampaDi(id: Id): Promise<FotoScelta | null> {
  const p = await apriProgetto(id), q = p?.pagine[0]; if (!p || !q) return null;
  const k = Math.min(scalaOriginale(q), 1600 / Math.max(q.w, q.h)), { tela, mancano } = await rendiPagina(q, { w: Math.round(q.w * k), h: Math.round(q.h * k), adatta: 'contieni', colore: '#0e1428' });
  if (mancano.length) avvisa('Nella stampa manca una foto, che non è più su questo dispositivo.', { errore: true });
  try { const r = await salvaTela(tela, 'istantanea', p.titolo, 'image/jpeg'); return { id: r.id, w: r.w, h: r.h, nome: p.titolo }; } finally { tela.width = 0; }
}
const accorcia = (t: string, max = 170): string => { const s = t.trim(); return s.length <= max ? s : `${s.slice(0, Math.max(s.lastIndexOf(' ', max), max - 30))}…`; };

/** Il testo scritto a mano su un biglietto alto quanto serve. */
function biglietto(t: Tema, nome: string, testo: string, righe: boolean): ElNota { const w = 460, stile = stileDiario(t, 34); return creaNota(t, { nome, carta: righe ? 'righe' : 'strappata', testo, stile, allinea: 'sinistra', w, h: Math.max(150, componi(testo, stile, w * 0.74).h + 84), rot: 1.6 }); }

/** Più foto ha un ricordo, più le stampe sono piccole: insieme occupano sempre lo spazio di una. */
function stampe(p: Pagina, foto: readonly FotoScelta[], titolo: string): ElFoto[] {
  const col = foto.length > 1 ? 2 : 1, quante = p.elementi.filter((e) => e.tipo === 'foto').length + foto.length, l = foto.map((f, i) => { const e = istantanea(p, f, i, quante); return { ...e, w: e.w / col, h: e.h / col }; }), w = Math.max(...l.map((e) => e.w)) * 1.16, h = Math.max(...l.map((e) => e.h)) * 1.34;
  return l.map((e, i) => ({ ...e, nome: titolo, x: p.w / 2 + ((i % col) - (col - 1) / 2) * w, y: p.h / 2 + (Math.floor(i / col) - (Math.ceil(l.length / col) - 1) / 2) * h, cornice: { ...e.cornice, didascalia: i ? '' : titolo } }));
}

/** Foto e biglietto di un ricordo. Le note private restano dove sono: qui si finisce in un'immagine da mostrare. */
async function daRicordo(p: Pagina, t: Tema, x: VoceLinea): Promise<{ foto: ElFoto[]; nota: ElNota | null }> {
  const f = x.origine === 'progetto' ? [await stampaDi(x.id)] : await Promise.all(x.foto.map(async (id) => { const r = await prendi('risorse', id); return r ? { id: r.id, w: r.w, h: r.h, nome: r.nome } : null; })), foto = stampe(p, f.filter((q) => q !== null), x.titolo);
  const testo = x.origine === 'progetto' ? '' : x.origine === 'ricordo' ? (await prendi('ricordi', x.id))?.descrizione ?? '' : x.testo;
  return { foto, nota: testo.trim() || !foto.length ? biglietto(t, x.titolo, [foto.length ? '' : x.titolo, accorcia(testo), dataLunga(x.data)].filter(Boolean).join('\n'), x.origine === 'diario') : null };
}

/** Appoggia un ricordo sulla pagina. Se ci sono posti vuoti le foto vanno lì, con il biglietto accanto alla prima; altrimenti si aggiungono come un gruppo solo. */
async function appoggia(ed: Editore, x: VoceLinea): Promise<void> {
  const { foto, nota } = await daRicordo(ed.pagina, ed.tema, x), p = ed.pagina, nome = `Aggiungi «${x.titolo}»`, vuoti = p.elementi.filter((e): e is ElFoto => e.tipo === 'foto' && !e.risorsa && e.visibile && !e.bloccato), pieni = foto.slice(0, vuoti.length).map((f, i): ElFoto => { const v = vuoti[i]!; return { ...conFoto(v, { id: f.risorsa!, w: f.origine.w, h: f.origine.h, nome: f.nome }), nome: f.nome, cornice: v.cornice.tipo === 'polaroid' ? { ...v.cornice, didascalia: v.cornice.didascalia || f.cornice.didascalia } : v.cornice }; }), primo = pieni[0];
  if (!primo) {
    const a = foto[0], g = foto.length + (nota ? 1 : 0) > 1 ? nuovoId('gruppo') : null;
    if (a && nota) { const u = foto.at(-1)!; nota.x = Math.max(a.x + a.w / 2, u.x + u.w / 2) + nota.w * 0.34; nota.y = u.y + u.h / 2 + nota.h * 0.2; }
    ed.metti(nome, colloca(ed, [...foto, ...(nota ? [nota] : [])].map((e) => ({ ...e, gruppo: g })))); return;
  }
  const r = sullaPagina(primo, p), k = Math.max(0.5, Math.min(1, (r.w * 0.85) / (nota?.w ?? 1))), libere = foto.slice(pieni.length), nuovi: Elemento[] = libere.length ? colloca(ed, libere) : [];
  if (nota) { const w = nota.w * k, h = nota.h * k, destra = r.x + r.w + w * 0.36, cx = destra + w / 2 < p.w - 16 ? destra : r.x - w * 0.36; nuovi.push({ ...nota, scala: k, x: Math.max(w / 2 + 16, Math.min(p.w - w / 2 - 16, cx)), y: Math.max(h / 2 + 16, Math.min(p.h - h / 2 - 16, r.y + r.h * 0.68)) }); }
  const messi = new Map(pieni.map((e) => [e.id, e])); ed.modifica(nome, (q) => ed.risistema(aggiungi({ ...q, elementi: q.elementi.map((e) => messi.get(e.id) ?? e) }, nuovi)), null, [primo.id, ...nuovi.filter((e) => e.tipo === 'nota').map((e) => e.id)]);
}

export function DaiRicordi({ chiudi }: { chiudi: () => void }): ReactElement {
  const ed: Editore = useEditore(), progetti = useTabella('progetti'), diario = useDelDiario('diario'), ricordi = useDelDiario('ricordi'), rg = useDelDiario('ricordiGioco'), giochi = useTabella('giochi');
  const [t, setT] = useState(''), [origini, setO] = useState<OrigineRicordo[]>([]), [messi, setMessi] = useState<ReadonlySet<Id>>(new Set()), [lavora, setLavora] = useState<Id | null>(null), io = ed.stato.progetto.id;
  const tutto = useMemo(() => (progetti && diario && ricordi && rg && giochi ? componiLinea({ progetti: progetti.filter((p) => p.id !== io), diario, ricordi, giochi: rg, titoli: titoliGiochi(giochi) }) : null), [progetti, diario, ricordi, rg, giochi, io]), l = useMemo(() => cercaLinea(tutto ?? [], { testo: t, origini, tag: '', conFoto: false }), [tutto, t, origini]);
  const porta = async (x: VoceLinea): Promise<void> => { setLavora(x.id); try { await appoggia(ed, x); setMessi(new Set([...messi, x.id])); } catch (e) { segnalaErrore(e, 'Non riesco ad aggiungerlo.'); } finally { setLavora(null); } };
  return (
    <Finestra titolo="Dai tuoi ricordi" nome="dai-ricordi" chiudi={chiudi} piede={<button type="button" className="p primo" onClick={chiudi}>Fatto</button>}>
      {!tutto ? <Attesa /> : !tutto.length ? <Invito disegno="orologio" titolo="Qui non c’è ancora niente">Pagine di diario, ricordi e altri progetti compaiono qui, pronti da appoggiare sul foglio.</Invito> : (
        <div className="colonna">
          <Cerca valore={t} cambia={setT} segnaposto="Cerca nei ricordi" />
          <div className="gettoni">{(Object.keys(NOMI) as OrigineRicordo[]).filter((o) => tutto.some((x) => x.origine === o)).map((o) => <button key={o} type="button" className="gettone" aria-pressed={origini.includes(o)} onClick={() => setO(origini.includes(o) ? origini.filter((x) => x !== o) : [...origini, o])}>{NOMI[o]}</button>)}</div>
          <ul className="dai-ricordi">{l.map((x) => <li key={x.origine + x.id}><button type="button" aria-label={`Aggiungi «${x.titolo}»`} disabled={lavora !== null} onClick={() => void porta(x)}>{x.foto[0] ? <Foto id={x.foto[0]} alt="" /> : <span className="senza" />}<span className="testi"><strong className="taglia">{x.titolo}</strong><span className="minuto taglia">{NOMI[x.origine]}, {dataLunga(x.data)}</span></span>{messi.has(x.id) ? <Check size={18} /> : <Plus size={18} />}</button></li>)}</ul>
          {!l.length && <p className="tenue">Niente con queste parole.</p>}
          <p className="minuto">Sul foglio arriva una copia: l’originale resta dov’è.</p>
        </div>
      )}
    </Finestra>
  );
}
