// «Ripeti qui»: ciò che è appena cambiato in un elemento si rifà su un altro. Passano solo i campi cambiati davvero: se al gatto si è fatto rosso il contorno, il cane tiene il suo spessore.
import type { StileCopiato } from '../dati/tipi-dati.ts';
import type { Elemento, Pagina } from '../nucleo/tipi.ts';
import { copiaStile, incollaStile, partiPer, type ParteStile } from './operazioni.ts';

export interface Ripetibile { /** L'elemento cambiato. */ da: Elemento; prima: Elemento; parti: ParteStile[] }
type Campi = Record<string, unknown>;
const uguali = (a: unknown, b: unknown): boolean => a === b || JSON.stringify(a) === JSON.stringify(b);
const campi = (s: StileCopiato, k: ParteStile): Campi => ((k === 'aspetto' ? s.aspetto?.valori : s[k]) ?? {}) as Campi;
const diversi = (a: Campi, b: Campi): string[] => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => !uguali(a[k], b[k]));

/** Che cosa è cambiato tra due momenti della stessa pagina, se riguarda l'aspetto di un elemento solo. Spostamenti, testi ed elementi nuovi non si ripetono. */
export function cheCosaRipetere(prima: Pagina | undefined, ora: Pagina | undefined): Ripetibile | null {
  if (!prima || !ora || prima.id !== ora.id || prima === ora) return null;
  const vecchi = new Map(prima.elementi.map((e) => [e.id, e])), cambiati = ora.elementi.filter((e) => vecchi.has(e.id) && vecchi.get(e.id) !== e); if (cambiati.length !== 1) return null;
  const da = cambiati[0]!, p = vecchi.get(da.id)!, a = copiaStile(p), b = copiaStile(da);
  const parti = (Object.keys(b) as (keyof StileCopiato)[]).map((k) => (k === 'testo2' ? 'testo' : k)).filter((k, i, l) => l.indexOf(k) === i).filter((k): k is ParteStile => (k === 'testo' ? !uguali(a.testo, b.testo) || !uguali(a.testo2, b.testo2) : !uguali(campi(a, k), campi(b, k))));
  return parti.length ? { da, prima: p, parti } : null;
}

/** Le parti che hanno senso anche su questo elemento. */
export const ripetibili = (x: Ripetibile, e: Elemento): ParteStile[] => (e.id === x.da.id || e.bloccato && e.tipo !== 'foto' ? [] : partiPer(e, copiaStile(x.da)).filter((k) => x.parti.includes(k)));

/** Rifà la stessa modifica su un altro elemento, un campo alla volta. */
export function ripeti(x: Ripetibile, e: Elemento): Elemento {
  const parti = ripetibili(x, e); if (!parti.length) return e;
  const a = copiaStile(x.prima), b = copiaStile(x.da), mio = copiaStile(e), s = { ...mio } as Record<string, unknown>;
  const unisci = (io: Campi | undefined, da: Campi | undefined, verso: Campi | undefined): Campi | undefined => (io && da && verso ? { ...io, ...Object.fromEntries(diversi(da, verso).map((k) => [k, verso[k]])) } : io);
  for (const k of parti) if (k === 'aspetto') s.aspetto = { tipo: e.tipo, valori: unisci(mio.aspetto!.valori, a.aspetto?.valori, b.aspetto?.valori) }; else { s[k] = unisci(mio[k] as unknown as Campi, a[k] as unknown as Campi, b[k] as unknown as Campi); if (k === 'testo') s.testo2 = unisci(mio.testo2 as unknown as Campi, a.testo2 as unknown as Campi, b.testo2 as unknown as Campi); }
  return incollaStile(e, s as StileCopiato, parti);
}
