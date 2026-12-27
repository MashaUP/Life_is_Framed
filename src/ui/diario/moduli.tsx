// Moduli del diario: finestre per ricordi, luoghi, ricordi di gioco e sfide. Salvano solo quando si preme Salva.
import { useState, type ReactElement, type ReactNode } from 'react';
import { MapPin, Trash2 } from 'lucide-react';
import { metti, togli, type NomeTabella, type Tabelle } from '../../dati/db.ts';
import type { Luogo, Ricordo, RicordoGioco } from '../../dati/tipi-dati.ts';
import { chiudiModulo, conferma, eliminaPerOra, segnalaErrore } from '../avvisi.tsx';
import { Area, Campo, CampoEtichette, FilaFoto, Finestra, Levetta, Stelle, Tendina, Testo } from '../comuni.tsx';
import { useTabella } from '../usa.ts';
import { Mappa } from './Mappa.tsx';

/** Stato di un modulo con salvataggio ed eliminazione. */
export function useModulo<T extends NomeTabella>(tabella: T, iniziale: Tabelle[T], chiudi: () => void): { v: Tabelle[T]; su: (x: Partial<Tabelle[T]>) => void; salva: () => Promise<void>; elimina: (nome: string) => Promise<void>; /** Chiude, chiedendo conferma se c'è qualcosa di non salvato. */ esci: () => void } {
  const [prima] = useState(iniziale), [v, set] = useState(iniziale);
  return {
    v, su: (x) => set((p) => ({ ...p, ...x })), esci: () => void chiudiModulo(prima, v, chiudi),
    salva: async () => { try { await metti(tabella, { ...v, modificato: Date.now() } as Tabelle[T]); chiudi(); } catch (e) { segnalaErrore(e); } },
    elimina: async (nome) => { if (!(await conferma({ titolo: `Eliminare «${nome || 'Senza titolo'}»?`, si: 'Elimina', pericolo: true }))) return; if (await eliminaPerOra(`«${nome || 'Senza titolo'}» eliminato`, async () => { await togli(tabella, v.id); return () => metti(tabella, iniziale); })) chiudi(); },
  };
}

export function Piede({ nuovo, elimina, salva, valido = true, chiudi }: { nuovo: boolean; elimina: () => void; salva: () => void; valido?: boolean; chiudi: () => void }): ReactNode {
  return <>{!nuovo && <button type="button" className="p vuoto" style={{ marginRight: 'auto' }} onClick={elimina}><Trash2 size={17} />Elimina</button>}<button type="button" className="p vuoto" onClick={chiudi}>Annulla</button><button type="button" className="p primo" disabled={!valido} onClick={salva}>Salva</button></>;
}

/** Luogo scritto a mano, collegato ai Luoghi se il nome coincide. */
export function CampoLuogo({ valore, cambia }: { valore: string; cambia: (nome: string, id: string | null) => void }): ReactElement { const l = useTabella('luoghi') ?? []; return <Campo nome="Luogo"><Testo value={valore} list="tutti-luoghi" placeholder="Scrivilo tu" onChange={(e) => cambia(e.target.value, l.find((x) => x.nome === e.target.value)?.id ?? null)} /><datalist id="tutti-luoghi">{l.map((x) => <option key={x.id} value={x.nome} />)}</datalist></Campo>; }
export function CampoGioco({ valore, cambia, nome = 'Gioco collegato' }: { valore: string | null; cambia: (id: string | null) => void; nome?: string }): ReactElement | null { const g = [...(useTabella('giochi') ?? [])].sort((a, b) => a.titolo.localeCompare(b.titolo, 'it')); return g.length ? <Campo nome={nome}><Tendina valore={valore ?? ''} voci={[{ v: '', nome: 'Nessuno' }, ...g.map((x) => ({ v: x.id, nome: x.titolo }))]} cambia={(v) => cambia(v || null)} /></Campo> : null; }

export function ModuloRicordo({ iniziale, nuovo, chiudi }: { iniziale: Ricordo; nuovo: boolean; chiudi: () => void }): ReactElement {
  const { v, su, salva, elimina, esci } = useModulo('ricordi', iniziale, chiudi);
  return <Finestra titolo={nuovo ? 'Nuovo ricordo' : 'Modifica il ricordo'} nome="ricordo" chiudi={esci} piede={<Piede nuovo={nuovo} valido={!!v.titolo.trim() || v.foto.length > 0} salva={() => void salva()} elimina={() => void elimina(v.titolo)} chiudi={esci} />}><div className="colonna">
    <Campo nome="Titolo"><Testo autoFocus={nuovo} value={v.titolo} maxLength={120} placeholder="Quel giorno in cui…" onChange={(e) => su({ titolo: e.target.value })} /></Campo>
    <div className="due"><Campo nome="Data"><input type="date" className="testo" value={v.data} onChange={(e) => su({ data: e.target.value })} /></Campo><CampoLuogo valore={v.luogo} cambia={(luogo, luogoId) => su({ luogo, luogoId })} /></div>
    <Campo nome="Descrizione"><Area value={v.descrizione} onChange={(e) => su({ descrizione: e.target.value })} /></Campo><FilaFoto nome="Foto" foto={v.foto} cambia={(foto) => su({ foto })} />
    <Campo nome="Note private"><Area value={v.note} onChange={(e) => su({ note: e.target.value })} /></Campo><CampoEtichette nome="Etichette" valori={v.tag} cambia={(tag) => su({ tag })} /><CampoGioco valore={v.giocoId} cambia={(giocoId) => su({ giocoId })} />
  </div></Finestra>;
}

const numero = (t: string, max: number): number | null => { const n = Number(t.replace(',', '.')); return t.trim() && Number.isFinite(n) && Math.abs(n) <= max ? Math.round(n * 1e5) / 1e5 : null; };
export function ModuloLuogo({ iniziale, nuovo, chiudi }: { iniziale: Luogo; nuovo: boolean; chiudi: () => void }): ReactElement {
  const { v, su, salva, elimina, esci } = useModulo('luoghi', iniziale, chiudi), tutti = useTabella('luoghi') ?? [], raccolte = [...new Set(tutti.map((l) => l.raccolta).filter(Boolean))], paesi = [...new Set(tutti.map((l) => l.paese).filter(Boolean))], [mappa, setMappa] = useState(v.lat !== null), [lat, setLat] = useState(v.lat === null ? '' : String(v.lat)), [lon, setLon] = useState(v.lon === null ? '' : String(v.lon));
  const punto = (a: string, b: string): void => { setLat(a); setLon(b); const x = numero(a, 90), y = numero(b, 180); su({ lat: x !== null && y !== null ? x : null, lon: x !== null && y !== null ? y : null }); };
  return <Finestra titolo={nuovo ? 'Nuovo luogo' : 'Modifica il luogo'} nome="luogo" chiudi={esci} piede={<Piede nuovo={nuovo} valido={!!v.nome.trim()} salva={() => void salva()} elimina={() => void elimina(v.nome)} chiudi={esci} />}><div className="colonna">
    <Campo nome="Nome"><Testo autoFocus={nuovo} value={v.nome} maxLength={120} placeholder="Il molo vecchio" onChange={(e) => su({ nome: e.target.value })} /></Campo>
    <div className="due"><Campo nome="Città"><Testo value={v.citta} onChange={(e) => su({ citta: e.target.value })} /></Campo><Campo nome="Paese"><Testo value={v.paese} list="paesi" onChange={(e) => su({ paese: e.target.value })} /></Campo></div><datalist id="paesi">{paesi.map((p) => <option key={p} value={p} />)}</datalist>
    <Campo nome="Descrizione"><Area value={v.descrizione} onChange={(e) => su({ descrizione: e.target.value })} /></Campo><FilaFoto nome="Foto" foto={v.foto} cambia={(foto) => su({ foto })} />
    <div className="due"><Campo nome="Quando ci sei stato"><input type="date" className="testo" value={v.visitato} onChange={(e) => su({ visitato: e.target.value })} /></Campo><Campo nome="Raccolta"><Testo value={v.raccolta} list="raccolte" placeholder="Per esempio: Fari" onChange={(e) => su({ raccolta: e.target.value })} /></Campo></div><datalist id="raccolte">{raccolte.map((r) => <option key={r} value={r} />)}</datalist>
    <Campo nome="Note private"><Area value={v.note} onChange={(e) => su({ note: e.target.value })} /></Campo><CampoEtichette nome="Etichette" valori={v.tag} cambia={(tag) => su({ tag })} /><Levetta nome="Preferito" attiva={v.preferito} cambia={(preferito) => su({ preferito })} />
    <Levetta nome={<><MapPin size={15} style={{ verticalAlign: '-2px' }} /> Segnalo sulla mappa</>} spiega="Le coordinate le scrivi tu: l’app non legge il GPS né la posizione nelle foto." attiva={mappa} cambia={(s) => { setMappa(s); if (!s) punto('', ''); }} />
    {mappa && <><Mappa luoghi={v.lat !== null ? [v] : []} scegli={(a, b) => punto(a.toFixed(3), b.toFixed(3))} /><div className="due"><Campo nome="Latitudine" errore={lat && numero(lat, 90) === null ? 'Da −90 a 90' : undefined}><Testo value={lat} inputMode="decimal" placeholder="44.41" onChange={(e) => punto(e.target.value, lon)} /></Campo><Campo nome="Longitudine" errore={lon && numero(lon, 180) === null ? 'Da −180 a 180' : undefined}><Testo value={lon} inputMode="decimal" placeholder="8.93" onChange={(e) => punto(lat, e.target.value)} /></Campo></div></>}
  </div></Finestra>;
}

export const TIPI_RICORDO: Record<RicordoGioco['tipo'], string> = { 'prima-volta': 'La prima volta', scena: 'Scena preferita', personaggio: 'Personaggio preferito', momento: 'Momento memorabile', impressione: 'Impressioni', compagnia: 'Con chi giocavo', perche: 'Perché conta per me', altro: 'Altro' };
export function ModuloRicordoGioco({ iniziale, nuovo, chiudi }: { iniziale: RicordoGioco; nuovo: boolean; chiudi: () => void }): ReactElement {
  const { v, su, salva, elimina, esci } = useModulo('ricordiGioco', iniziale, chiudi);
  return <Finestra titolo={nuovo ? 'Nuovo ricordo di gioco' : 'Modifica il ricordo'} nome="ricordo-gioco" chiudi={esci} piede={<Piede nuovo={nuovo} valido={!!(v.titolo.trim() || v.testo.trim() || v.foto.length)} salva={() => void salva()} elimina={() => void elimina(v.titolo)} chiudi={esci} />}><div className="colonna">
    <CampoGioco nome="Gioco" valore={v.giocoId} cambia={(giocoId) => su({ giocoId })} /><Campo nome="Che ricordo è"><Tendina valore={v.tipo} voci={TIPI_RICORDO} cambia={(tipo) => su({ tipo })} /></Campo>
    <Campo nome="Titolo"><Testo value={v.titolo} maxLength={120} onChange={(e) => su({ titolo: e.target.value })} /></Campo><Campo nome="Racconto"><Area value={v.testo} placeholder="Dov’eri, cosa hai provato, cosa ti è rimasto" onChange={(e) => su({ testo: e.target.value })} /></Campo>
    <div className="due"><Campo nome="Quando"><input type="date" className="testo" value={v.data} onChange={(e) => su({ data: e.target.value })} /></Campo><Campo nome="Con chi"><Testo value={v.conChi} onChange={(e) => su({ conChi: e.target.value })} /></Campo></div>
    <div className="campo"><span className="nome">Quanto conta</span><Stelle valore={v.voto} cambia={(voto) => su({ voto })} nome="Importanza" /></div><FilaFoto nome="Foto e schermate" foto={v.foto} cambia={(foto) => su({ foto })} /><Campo nome="Note private"><Area value={v.note} onChange={(e) => su({ note: e.target.value })} /></Campo><CampoEtichette nome="Etichette" valori={v.tag} cambia={(tag) => su({ tag })} />
  </div></Finestra>;
}
