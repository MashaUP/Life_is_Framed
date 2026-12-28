// «Istantanea accanto»: il primo piano del soggetto appoggiato sulla scena, con la data dello scatto scritta a mano se la foto la conosce.
import { prendi } from '../../dati/db.ts';
import { perEditor } from '../../dati/risorse.ts';
import { sullaSagoma } from '../../disegno/misure.ts';
import { istantaneaAccanto } from '../../modelli/cornici.ts';
import { data, t } from '../../nucleo/lingue.ts';
import type { ElFoto, ElSoggetto } from '../../nucleo/tipi.ts';
import { stileDiario } from '../../nucleo/valori.ts';
import { avvisa } from '../avvisi.tsx';
import type { Editore } from './stato.ts';

/** «3 agosto 2024», oppure niente se la foto non dice quando è stata scattata. */
async function quandoScattata(id: string | null): Promise<string> {
  const s = id && !id.startsWith('demo:') ? (await prendi('risorse', id).catch(() => undefined))?.scatto ?? '' : '', [a, m, g] = s.slice(0, 10).split('-').map(Number);
  return a && m && g ? data(new Date(a, m - 1, g), { day: 'numeric', month: 'long', year: 'numeric' }) : '';
}

export async function aggiungiIstantanea(ed: Editore, f: ElFoto | null | undefined, s: ElSoggetto | null = null): Promise<void> {
  if (!f?.risorsa) { avvisa('Aggiungi prima una foto.'); return; }
  const scritta = await quandoScattata(f.risorsa), p = ed.pagina, ora = p.elementi.find((e): e is ElFoto => e.id === f.id && e.tipo === 'foto'); if (!ora) return;
  // Senza un soggetto scelto si prende il più grande: è quasi sempre quello della foto
  const suoi = p.elementi.filter((e): e is ElSoggetto => e.tipo === 'soggetto' && e.foto === f.id && !!e.riquadro), di = s ?? suoi.sort((a, b) => b.riquadro!.w * b.riquadro!.h - a.riquadro!.w * a.riquadro!.h)[0] ?? null;
  ed.metti(t('Istantanea accanto'), [istantaneaAccanto(p, ora, { soggetto: di, scritta, stile: stileDiario(ed.tema, 40, { colore: '#2b3353' }), dentroDi: (x) => { const m = perEditor.maschera(x.maschera); return m && sullaSagoma(p, x, m); } })]);
}
