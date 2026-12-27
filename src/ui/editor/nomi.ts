// Quando si cambia il nome di un soggetto l'app lo tiene a mente: nelle foto dopo riprova a riconoscerlo. Lavora in sottofondo, solo con il riconoscimento acceso, e mai sulle persone.
import { COSE } from '../../ai/cose.ts';
import { comuni, uguali } from '../../ai/guarda.ts';
import { dimentica, eSuo, impara } from '../../ai/impara.ts';
import { conCose, guarda } from '../../ai/scena.ts';
import { pixelFoto } from '../../dati/risorse.ts';
import { nomeDi, soggetti, trova } from '../../modelli/operazioni.ts';
import { t } from '../../nucleo/lingue.ts';
import type { ElFoto, ElSoggetto, Id, Pagina, Rett } from '../../nucleo/tipi.ts';
import { annota } from '../../servizi/diagnostica.ts';
import { avvisa, segnalaErrore } from '../avvisi.tsx';
import { motore } from '../occhi.ts';
import { preferenze } from '../usa.ts';
import type { Editore } from './stato.ts';

const area = (r: Rett): number => r.w * r.h;
/** Il nome che si legge: quello scritto nella scena, se c'è. */
const nomeOra = (p: Pagina, s: ElSoggetto): string => (nomeDi(p, s)?.testo ?? s.nome).trim();

/** Guarda i nomi della pagina aperta poco dopo ogni modifica. Restituisce come smettere. */
export function osservaNomi(ed: Editore): () => void {
  const visti = new Map<Id, string>(); let attesa: ReturnType<typeof setTimeout> | undefined, lavora = false, vivo = true;
  for (const p of ed.stato.progetto.pagine) for (const s of soggetti(p)) visti.set(s.id, nomeOra(p, s));
  const controlla = async (): Promise<void> => {
    if (!vivo || ed.chiuso) return; if (lavora || ed.stato.gesto || ed.stato.occupato) { tra(1500); return; }
    const p = ed.pagina, cambiati = soggetti(p).filter((s) => visti.get(s.id) !== nomeOra(p, s)).map((s) => ({ s, nome: nomeOra(p, s), prima: visti.get(s.id) })); if (!cambiati.length) return; for (const x of cambiati) visti.set(x.s.id, x.nome);
    const pr = preferenze(), chi = motore(); if (!pr.ai || !pr.nomiMiei || !chi?.firma) return; lavora = true;
    try { for (const { s, nome, prima } of cambiati) { const f = trova(p, s.foto); if (f?.tipo === 'foto' && f.risorsa && s.riquadro && s.categoria !== 'persona' && (eSuo(nome) || (prima && eSuo(prima)))) await uno(s, f, nome); } } catch (e) { annota(e); /* un nome non imparato non è un guaio per chi lavora */ } finally { lavora = false; }
  };
  const uno = async (s: ElSoggetto, f: ElFoto, nome: string): Promise<void> => {
    const chi = motore()!, r = s.riquadro!, a = await guarda(f, chi), i = a.trovati.findIndex((v) => v.firma && uguali(v.riquadro, r) > 0.5), v = a.trovati[i];
    // Se lì c'è una persona ci si ferma, anche quando chi ha scelto il soggetto non l'ha segnato come persona
    if (!v && a.trovati.some((x) => COSE.get(x.chiave)?.categoria === 'persona' && comuni(x.riquadro, r) > 0.35 * Math.min(area(x.riquadro), area(r)))) return;
    // Un nome comune si tiene a mente solo per correggere uno imparato che qui non c'entrava
    if (!eSuo(nome) && !conCose(a).some((x) => x.suo && uguali(x.riquadro, r) > 0.5)) return;
    const firma = v?.firma ?? (await chi.firma!(await pixelFoto(f.risorsa!, f.origine.w, f.origine.h), r)), { nuovo } = await impara({ nome: eSuo(nome) ? nome : '', chiave: v?.chiave ?? '', categoria: s.categoria, firma });
    if (nuovo && vivo) avvisa(t('Se lo rivedo in un’altra foto, lo chiamo «{1}».', nome), { azione: { nome: 'No, dimentica', fai: () => void dimentica(nome).catch((e: unknown) => segnalaErrore(e)) } });
  };
  const tra = (ms: number): void => { clearTimeout(attesa); attesa = setTimeout(() => void controlla(), ms); }, via = ed.iscrivi(() => tra(1800));
  return () => { vivo = false; clearTimeout(attesa); via(); };
}
