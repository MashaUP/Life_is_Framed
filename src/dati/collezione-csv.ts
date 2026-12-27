// La Collezione come tabella: una riga per ogni copia, oppure una sola per i giochi che non si possiedono.
// Rileggendo, le righe dello stesso gioco tornano una scheda sola con più copie. Si riconoscono anche tabelle fatte da altri: conta il nome delle colonne, in cinque lingue.
import { t } from '../nucleo/lingue.ts';
import { componiFile, copiePerGioco, leggiFile, NOMI_STATO, NOMI_VOCE, nuovaCopia, nuovoGioco, type FileCollezione } from './collezione.ts';
import { DETTE, STATI, type Colonna } from './collezione-nomi.ts';
import { leggiCsv, scriviCsv } from './csv.ts';
import type { Copia, Franchise, Gioco, StatoGioco, TipoVoce } from './tipi-dati.ts';
import { nuovoId } from '../nucleo/id.ts';

const NOMI: Record<Colonna, string> = { titolo: t('Titolo'), serie: t('Serie'), tipo: t('Tipo'), uscita: t('Uscita'), sviluppatore: t('Sviluppatore'), editore: t('Editore'), piattaforme: t('Uscito su'), stato: t('Partita'), voto: t('Voto'), desiderato: t('Nei desideri'), vuole: t('Da giocare'), inizio: t('Iniziato il'), fine: t('Finito il'), categorie: t('Categorie'), note: t('Note'), recensione: t('Recensione'), formato: t('Formato'), piattaforma: t('Piattaforma'), negozio: t('Negozio'), edizione: t('Edizione'), acquisto: t('Comprato il'), prezzo: t('Prezzo'), valuta: t('Valuta') };
const semplice = (s: string): string => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}%]+/gu, ' ').trim();
const una = (v: string, l: string): boolean => l.split('|').includes(v);

const statoDi = (v: string): StatoGioco | null => { const s = semplice(v); return s ? (Object.keys(NOMI_STATO) as StatoGioco[]).find((k) => semplice(t(NOMI_STATO[k])) === s || semplice(NOMI_STATO[k]) === s) ?? STATI.find(([, l]) => una(s.replace('%', '').trim(), l))?.[0] ?? null : null; };
const si = (v: string): boolean => /^(s[iì]|yes|y|x|1|true|vero|oui|vrai|ja|wahr|s[ií]|verdadero|✓|✔)$/i.test(v.trim());
/** Date scritte in molti modi. Dove giorno e mese si possono scambiare, si legge prima il giorno. */
export function dataLibera(v: string): string {
  const s = v.trim(), due = (n: string): string => n.padStart(2, '0'), ok = (a: string, m: string, g: string): string => (Number(m) >= 1 && Number(m) <= 12 && Number(g) >= 1 && Number(g) <= 31 ? `${a}-${due(m)}-${due(g)}` : ''); let m = /^(\d{4})(?:[-/.](\d{1,2})(?:[-/.](\d{1,2}))?)?/.exec(s);
  if (m) return m[3] ? ok(m[1]!, m[2]!, m[3]) : m[2] && Number(m[2]) >= 1 && Number(m[2]) <= 12 ? `${m[1]}-${due(m[2])}` : m[1]!;
  m = /^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{4})/.exec(s); if (m) return Number(m[2]) > 12 ? ok(m[3]!, m[1]!, m[2]!) : ok(m[3]!, m[2]!, m[1]!); return /\b(19[6-9]\d|20[0-4]\d)\b/.exec(s)?.[1] ?? '';
}
const VALUTE: readonly (readonly [RegExp, string])[] = [[/€|eur/i, 'EUR'], [/£|gbp/i, 'GBP'], [/chf/i, 'CHF'], [/¥|jpy/i, 'JPY'], [/\$|usd/i, 'USD']];
export function prezzoLibero(v: string): { prezzo: number; valuta: string | null } | null { const n = v.replace(/[^\d.,-]/g, ''); if (!/\d/.test(n)) return null; const u = Math.max(n.lastIndexOf(','), n.lastIndexOf('.')), decimali = u >= 0 && n.length - u - 1 <= 2, x = Number(decimali ? `${n.slice(0, u).replace(/[.,]/g, '')}.${n.slice(u + 1)}` : n.replace(/[.,]/g, '')); return Number.isFinite(x) && x >= 0 && x < 1e6 ? { prezzo: x, valuta: VALUTE.find(([r]) => r.test(v))?.[1] ?? null } : null; }
const votoGrezzo = (v: string): { n: number; su: number | null } | null => { const m = /(\d+(?:[.,]\d+)?)\s*(?:\/\s*(\d+)|(%))?/.exec(v); if (!m) { const stelle = (v.match(/★|⭐/g) ?? []).length; return stelle ? { n: stelle, su: 5 } : null; } return { n: Number(m[1]!.replace(',', '.')), su: m[2] ? Number(m[2]) : m[3] ? 100 : null }; };

/** Più cose in una cella. Se dice ciò che c'è già non cambia niente; altrimenti si divide come lo scrive l'app, o come capita nelle tabelle degli altri. «Xbox Series X|S» è un nome solo. */
export function elencoIn(v: string, ora: readonly string[] = []): string[] {
  if (semplice(v) === semplice(ora.join(' | '))) return [...ora];
  return v.replace(/\bX\s?[|/]\s?S\b/gi, 'X¦S').split(/\s\|\s/.test(v) ? /\s+\|\s+/ : /\s*[|;,/]\s*/).map((x) => x.replace('¦', '|').trim()).filter(Boolean);
}

/** I nomi delle colonne nell'ordine in cui si scrivono. */
const ORDINE = Object.keys(NOMI) as Colonna[];
export function collezioneInCsv(d: { franchise: readonly Franchise[]; giochi: readonly Gioco[]; copie: readonly Copia[] }, sep = ';'): string {
  const per = copiePerGioco(d.copie), serie = new Map(d.franchise.map((f) => [f.id, f.nome])), decimale = (n: number): string => (sep === ';' ? String(n).replace('.', ',') : String(n)), righe: string[][] = [ORDINE.map((k) => NOMI[k])];
  for (const g of d.giochi) for (const c of per.get(g.id)?.length ? per.get(g.id)! : [null]) {
    const v: Record<Colonna, string> = { titolo: g.titolo, serie: serie.get(g.franchiseId) ?? '', tipo: t(NOMI_VOCE[g.tipo]), uscita: g.uscita, sviluppatore: g.sviluppatore, editore: g.editore, piattaforme: g.piattaforme.join(' | '), stato: t(NOMI_STATO[g.progresso.stato]), voto: g.voto ? decimale(g.voto) : '', desiderato: g.desiderato ? t('Sì') : '', vuole: g.vuoleGiocare ? t('Sì') : '', inizio: g.progresso.inizio, fine: g.progresso.fine, categorie: g.categorie.join(' | '), note: g.note, recensione: g.recensione,
      formato: c ? (c.formato === 'fisico' ? t('Fisico') : t('Digitale')) : '', piattaforma: c?.piattaforma ?? '', negozio: c?.negozio ?? '', edizione: c?.edizione ?? '', acquisto: c?.acquisto ?? '', prezzo: c?.prezzo !== null && c?.prezzo !== undefined ? decimale(c.prezzo) : '', valuta: c && c.prezzo !== null ? c.valuta : '' };
    righe.push(ORDINE.map((k) => v[k]));
  }
  return scriviCsv(righe, sep);
}

export interface TabellaLetta { file: FileCollezione; /** Colonne capite: com'è scritta nel file, che cos'è per l'app. */ colonne: { nel: string; e: string }[]; ignote: string[]; righe: number; senzaTitolo: number; /** Quante righe non dicono a quale serie appartengono. */ senzaSerie: number }
/** Legge una tabella e la trasforma nel formato della Collezione. Le schede che ci sono già si completano: una cella vuota non cancella mai niente. */
export function csvInCollezione(testo: string, ora: { franchise: readonly Franchise[]; giochi: readonly Gioco[]; copie: readonly Copia[] }, serieBase: string): TabellaLetta {
  const [testa, ...righe] = leggiCsv(testo); if (!testa) throw new Error('Il file è vuoto.');
  const di = new Map<Colonna, number>(), ignote: string[] = [];
  testa.forEach((h, i) => { const s = semplice(h), k = ORDINE.find((x) => !di.has(x) && (semplice(NOMI[x]) === s || una(s, DETTE[x]))); if (k) di.set(k, i); else if (h.trim()) ignote.push(h.trim()); });
  if (!di.has('titolo')) throw new Error('Nella prima riga manca la colonna con il titolo dei giochi. Chiamala «Titolo» e riprova.');
  const cella = (r: readonly string[], k: Colonna): string => { const i = di.get(k); return i === undefined ? '' : r[i] ?? ''; }, voti = righe.map((r) => votoGrezzo(cella(r, 'voto'))), massimo = Math.max(0, ...voti.map((v) => (v && !v.su ? v.n : 0))), scala = massimo > 10 ? 100 : massimo > 5 ? 10 : 5;
  const franchise = [...ora.franchise], giochi = new Map<string, Gioco>(), copie: Copia[] = [], adesso = Date.now(); let senzaTitolo = 0, senzaSerie = 0;
  const serieDi = (nome: string): Franchise => { const s = semplice(nome), f = franchise.find((x) => semplice(x.nome) === s); if (f) return f; const n: Franchise = { id: nuovoId('franchise'), nome: nome.trim().slice(0, 120), descrizione: '', colore: ['#8fb7e8', '#a5a8ff', '#ffb98a', '#7fc58a', '#f4c95d', '#ff94a4'][franchise.length % 6]!, predefinito: null, creato: adesso + franchise.length, modificato: adesso }; franchise.push(n); return n; };
  righe.forEach((r, i) => {
    const titolo = cella(r, 'titolo').trim(); if (!titolo) { senzaTitolo++; return; } const nome = cella(r, 'serie').trim(); if (!nome) senzaSerie++;
    // Senza serie: se il titolo c'è già in una qualsiasi, è quello
    const gia = nome ? undefined : ora.giochi.find((g) => semplice(g.titolo) === semplice(titolo)), f = gia ? franchise.find((x) => x.id === gia.franchiseId)! : serieDi(nome || serieBase), k = `${f.id}/${semplice(titolo)}`; let g = giochi.get(k);
    if (!g) { const mio = ora.giochi.find((x) => x.franchiseId === f.id && semplice(x.titolo) === semplice(titolo)); g = mio ? structuredClone(mio) : nuovoGioco(f.id, { titolo, creato: adesso + i, modificato: adesso }); giochi.set(k, g); }
    const prima = JSON.stringify(g), metti = (campo: 'sviluppatore' | 'editore' | 'note' | 'recensione', v: string): void => { if (v.trim()) g[campo] = v.trim(); },  unisci = (a: readonly string[], b: readonly string[]): string[] => [...a, ...b.filter((x) => !a.some((y) => semplice(y) === semplice(x)))];
    metti('sviluppatore', cella(r, 'sviluppatore')); metti('editore', cella(r, 'editore')); metti('note', cella(r, 'note')); metti('recensione', cella(r, 'recensione'));
    const uscita = dataLibera(cella(r, 'uscita')); if (uscita && !g.uscita.startsWith(uscita)) g.uscita = uscita; const tipo = (Object.keys(NOMI_VOCE) as TipoVoce[]).find((x) => [semplice(t(NOMI_VOCE[x])), semplice(NOMI_VOCE[x])].includes(semplice(cella(r, 'tipo')))); if (tipo) g.tipo = tipo;
    g.piattaforme = unisci(g.piattaforme, elencoIn(cella(r, 'piattaforme'), g.piattaforme)); g.categorie = unisci(g.categorie, elencoIn(cella(r, 'categorie'), g.categorie));
    const stato = statoDi(cella(r, 'stato')); if (stato) g.progresso.stato = stato; const inizio = dataLibera(cella(r, 'inizio')), fine = dataLibera(cella(r, 'fine')); if (inizio) g.progresso.inizio = inizio; if (fine) { g.progresso.fine = fine; if (!stato && g.progresso.stato === 'non-iniziato') g.progresso.stato = 'completato'; }
    const v = voti[i]; if (v && v.n > 0) g.voto = Math.max(0.5, Math.min(5, Math.round((v.n / (v.su ?? scala)) * 10) / 2)); if (si(cella(r, 'desiderato'))) g.desiderato = true; if (si(cella(r, 'vuole'))) g.vuoleGiocare = true;
    if (JSON.stringify(g) !== prima) g.modificato = adesso;
    const formato = semplice(cella(r, 'formato')), pz = prezzoLibero(cella(r, 'prezzo')), piattaforma = cella(r, 'piattaforma').trim(), acquisto = dataLibera(cella(r, 'acquisto')), negozio = cella(r, 'negozio').trim(), edizione = cella(r, 'edizione').trim(), quale = /fisic|physi|disc|disk|cartridge|cartuc|boxed|retail|scatol|physisch/.test(formato) ? 'fisico' : /digit|download|numerique|steam|gog|epic/.test(formato) ? 'digitale' : null;
    // C'è una copia se la riga dice qualcosa di suo. La sola piattaforma vale, ma non per un gioco che è solo nei desideri
    if (quale || acquisto || pz || negozio || (piattaforma && !si(cella(r, 'desiderato')))) { if (piattaforma && !g.piattaforme.length) g.piattaforme = [piattaforma]; copie.push(nuovaCopia(g.id, { formato: quale ?? 'digitale', piattaforma: piattaforma || g.piattaforme[0] || '', negozio, edizione: edizione || 'Standard', acquisto, prezzo: pz?.prezzo ?? null, valuta: (/^[A-Z]{3}$/.test(cella(r, 'valuta').toUpperCase()) ? cella(r, 'valuta').toUpperCase() : null) ?? pz?.valuta ?? 'EUR' })); }
  });
  const usate = new Set([...giochi.values()].map((g) => g.franchiseId)), l = leggiFile(componiFile(franchise.filter((f) => usate.has(f.id)), [...giochi.values()], copie, []));
  return { file: l.file, colonne: [...di].map(([k, i]) => ({ nel: testa[i]!, e: NOMI[k] })), ignote, righe: righe.length, senzaTitolo, senzaSerie };
}
