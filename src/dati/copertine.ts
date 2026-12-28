// Le copertine che hai già sul dispositivo trovano da sole il loro gioco, dal nome del file. Solo confronto di parole: niente rete.
import type { Gioco } from './tipi-dati.ts';

/** Come si accorciano di solito i titoli della serie nei nomi dei file. */
const ABBREVIATE: readonly (readonly [RegExp, string])[] = [[/\blis(?=\b|\d)/g, 'life is strange '], [/\bbts\b/g, 'before the storm'], [/\blistc\b/g, 'life is strange true colors'], [/\blisde\b/g, 'life is strange double exposure']];
/** Parole che dicono che cos'è il file, non di che gioco è. */
const DI_CONTORNO = new Set('the a an of and il lo la i gli le un una di del della e et le les der die das und el los las y cover covers copertina copertine couverture portada titelbild box boxart boxshot art artwork front fronte retro back poster locandina capsule library grid hero header banner logo key keyart hd hq uhd 4k 2k full high res resolution edition edizione ps3 ps4 ps5 pc mac xbox switch steam gog epic nintendo playstation sony microsoft square enix image immagine img foto photo picture screenshot download scaricata final finale new nuovo copy copia png jpg jpeg webp avif bmp wallpaper sfondo thumbnail thumb small large medium big original originale'.split(' '));
const ROMANI: Readonly<Record<string, string>> = { ii: '2', iii: '3', iv: '4', vi: '6', vii: '7', viii: '8' };

/** Le parole che contano di un titolo o di un nome di file. */
export function paroleTitolo(s: string): string[] {
  let t = s.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/([a-zà-ÿ])([A-Z])/g, '$1 $2').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/([a-z]{3,})(\d)(?=\s|$)/g, '$1 $2').trim();
  for (const [r, v] of ABBREVIATE) t = t.replace(r, v); const l = t.split(/\s+/).map((x) => ROMANI[x] ?? x).filter((x) => x && !DI_CONTORNO.has(x) && !/^\d{3,}(x\d+)?$/.test(x)); return [...new Set(l)];
}

/** Per ogni file, l'identificativo del gioco a cui somiglia di più, oppure null se nessuno somiglia abbastanza. Un gioco prende un file solo. */
export function abbinaCopertine(file: readonly string[], giochi: readonly (Pick<Gioco, 'id' | 'titolo'> & { madreId?: string | null })[]): (string | null)[] {
  // Un'espansione si chiama spesso con il gioco davanti: quelle parole non contano contro di lei
  const titoli = giochi.map((g) => ({ id: g.id, p: paroleTitolo(g.titolo), madre: g.madreId ? paroleTitolo(giochi.find((x) => x.id === g.madreId)?.titolo ?? '') : [] })), quante = new Map<string, number>(); for (const t of titoli) for (const x of t.p) quante.set(x, (quante.get(x) ?? 0) + 1);
  // Una parola che sta in tutti i titoli («strange») dice poco; una che sta in uno solo dice quasi tutto
  const peso = (x: string): number => 1 / (quante.get(x) ?? 1), somma = (l: readonly string[]): number => l.reduce((s, x) => s + peso(x), 0), prove: { f: number; g: string; voto: number }[] = [];
  file.forEach((nome, f) => { const a = paroleTitolo(nome); if (!a.length) return; for (const t of titoli) { if (!t.p.length) continue; const insieme = t.p.filter((x) => a.includes(x)), solo = a.filter((x) => !t.p.includes(x) && !t.madre.includes(x)), voto = somma(insieme) / (somma(t.p) + solo.reduce((s, x) => s + (quante.has(x) ? 0.7 * peso(x) : 0.12), 0)); if (voto >= 0.5) prove.push({ f, g: t.id, voto }); } });
  const r: (string | null)[] = file.map(() => null), presi = new Set<string>(); for (const x of prove.sort((a, b) => b.voto - a.voto)) if (r[x.f] === null && !presi.has(x.g)) { r[x.f] = x.g; presi.add(x.g); } return r;
}
