// Un adesivo da una propria foto: il soggetto ritagliato, con il bordo bianco, sulla scena e nella Libreria per tutti i progetti.
import { metti } from '../../dati/db.ts';
import { ritagliaSoggetto } from '../../esporta/ritaglia.ts';
import { trova } from '../../modelli/operazioni.ts';
import { nuovoId } from '../../nucleo/id.ts';
import type { ElSoggetto } from '../../nucleo/tipi.ts';
import { creaAdesivo } from '../../nucleo/valori.ts';
import { avvisa, segnalaErrore } from '../avvisi.tsx';
import type { Editore } from './stato.ts';

export async function adesivoDa(ed: Editore, s: ElSoggetto): Promise<void> {
  const p = ed.pagina, f = trova(p, s.foto); if (f?.tipo !== 'foto') return;
  ed.imposta({ occupato: 'Ritaglio il soggetto…' });
  try {
    const r = await ritagliaSoggetto(p, f, s), k = 420 / Math.max(r.w, r.h), ora = Date.now(); await metti('libreria', { id: nuovoId(), tipo: 'adesivo', nome: s.nome, creato: ora, modificato: ora, dati: { risorsa: r.id, w: r.w, h: r.h } });
    ed.metti(`Adesivo da «${s.nome}»`, [creaAdesivo(ed.tema, { nome: s.nome, disegno: null, risorsa: r.id, w: r.w * k, h: r.h * k, x: p.w / 2, y: p.h / 2, bordo: 8, ombra: 30 })]); avvisa('Adesivo creato: lo trovi anche nella Libreria.');
  } catch (x) { segnalaErrore(x); } finally { ed.imposta({ occupato: null }); }
}
