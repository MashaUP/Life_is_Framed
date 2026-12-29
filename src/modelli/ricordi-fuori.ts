// Quali ricordi possono comparire fuori dall'app, sul widget e nel promemoria: uno per giorno, da qui a un anno. Qui si sceglie; le foto e il telefono stanno in ui/ricordi-fuori.ts.
import { tn } from '../nucleo/lingue.ts';
import type { Id } from '../nucleo/tipi.ts';

export interface VoceDiAllora { titolo: string; data: string; luogo: string; foto: readonly Id[]; /** Data dedotta, non scritta a mano: non è un ricordo da festeggiare. */ stimata: boolean }
export interface GiornoScelto { /** «2027-01-03»: il giorno in cui compare. */ giorno: string; titolo: string; testo: string; foto: Id | null; /** Da mandare come promemoria: al massimo uno al mese. */ avvisa: boolean }

const due = (n: number): string => String(n).padStart(2, '0'), scrivi = (d: Date): string => `${d.getFullYear()}-${due(d.getMonth() + 1)}-${due(d.getDate())}`;
const punti = (v: VoceDiAllora): number => (v.foto.length ? 2 : 0) + (v.luogo ? 1 : 0);
export function scegliGiorni(voci: readonly VoceDiAllora[], da: Date, quanti = 365): GiornoScelto[] {
  const per = new Map<string, VoceDiAllora[]>(); for (const v of voci) if (!v.stimata && /^\d{4}-\d{2}-\d{2}$/.test(v.data)) { const k = v.data.slice(5), l = per.get(k); if (l) l.push(v); else per.set(k, [v]); }
  const r: (GiornoScelto & { punti: number })[] = [];
  for (let i = 0; i < quanti; i++) {
    const d = new Date(da.getFullYear(), da.getMonth(), da.getDate() + i, 12), giorno = scrivi(d), anno = d.getFullYear(), v = (per.get(giorno.slice(5)) ?? []).filter((x) => Number(x.data.slice(0, 4)) < anno).sort((a, b) => punti(b) - punti(a) || b.data.localeCompare(a.data))[0]; if (!v) continue;
    r.push({ giorno, titolo: tn(anno - Number(v.data.slice(0, 4)), 'Un anno fa', '{1} anni fa'), testo: [v.titolo, v.luogo && !v.titolo.includes(v.luogo) ? v.luogo : ''].filter(Boolean).join(', '), foto: v.foto[0] ?? null, avvisa: false, punti: punti(v) });
  }
  // Un promemoria al mese, il giorno che ha più da dire. Quello di oggi non conta: chi sta usando l'app lo vede già
  const oggi = scrivi(da), mesi = new Map<string, GiornoScelto & { punti: number }>(); for (const x of r) { if (x.giorno === oggi) continue; const m = x.giorno.slice(0, 7), prima = mesi.get(m); if (!prima || x.punti > prima.punti) mesi.set(m, x); }
  for (const x of mesi.values()) x.avvisa = true;
  return r.map(({ punti: _, ...x }) => x);
}
