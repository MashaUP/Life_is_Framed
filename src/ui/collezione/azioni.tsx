// Il menu di un gioco, uguale in tutte le viste della Collezione.
import { useState, type ReactElement } from 'react';
import { Check, Copy, Heart, ImageOff, ImagePlus, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react';
import { NOMI_STATO } from '../../dati/collezione.ts';
import { metti } from '../../dati/db.ts';
import type { Gioco } from '../../dati/tipi-dati.ts';
import { segnalaErrore } from '../avvisi.tsx';
import { Menu } from '../comuni.tsx';
import { copiaPer, duplicaGioco, eliminaGioco, ModuloCopia, ModuloGioco, segnaStato, type Dati } from './comuni.tsx';
import { scegliCopertina } from './copertine.ts';

export function AzioniGioco({ g, d }: { g: Gioco; d: Dati }): ReactElement {
  const [apri, set] = useState<'copia' | 'scheda' | null>(null), salva = (x: Partial<Gioco>): void => void metti('giochi', { ...g, ...x, modificato: Date.now() }).catch((e: unknown) => segnalaErrore(e));
  return <><Menu etichetta={`Azioni su «${g.titolo}»`} voci={[{ nome: 'Ne ho una copia', icona: <Plus size={16} />, fai: () => set('copia') }, { nome: g.desiderato ? 'Togli dai desideri' : 'Metti nei desideri', icona: <Heart size={16} />, fai: () => salva({ desiderato: !g.desiderato }) }, null, ...(['in-corso', 'giocato', 'completato'] as const).map((s) => ({ nome: `Segna: ${NOMI_STATO[s].toLowerCase()}`, icona: <Check size={16} style={{ opacity: g.progresso.stato === s ? 1 : 0.25 }} />, fai: () => void segnaStato(g, s) })), null, { nome: g.copertina ? 'Cambia la copertina' : 'Metti la tua copertina', icona: <ImagePlus size={16} />, fai: () => scegliCopertina(g) }, ...(g.copertina ? [{ nome: 'Togli la copertina', icona: <ImageOff size={16} />, fai: () => salva({ copertina: null }) }] : []), { nome: 'Modifica la scheda', icona: <Pencil size={16} />, fai: () => set('scheda') }, { nome: 'Duplica', icona: <Copy size={16} />, fai: () => void duplicaGioco(g).catch((e: unknown) => segnalaErrore(e)) }, { nome: 'Elimina', icona: <Trash2 size={16} />, pericolo: true, fai: () => void eliminaGioco(g).catch((e: unknown) => segnalaErrore(e)) }]}><MoreHorizontal size={18} /></Menu>
    {apri === 'copia' && <ModuloCopia iniziale={copiaPer(g)} nuovo titolo={g.titolo} piattaforme={g.piattaforme} chiudi={() => set(null)} />}{apri === 'scheda' && <ModuloGioco iniziale={g} nuovo={false} d={d} chiudi={() => set(null)} />}</>;
}
