// I testi del codice e i dizionari.
//   node scripts/lingue/estrai.mjs mancanti [file]   scrive l'elenco numerato dei testi senza traduzione
//   node scripts/lingue/estrai.mjs aggiungi <file>   legge righe «numero|inglese|francese|tedesco|spagnolo» riferite a quell'elenco
//   node scripts/lingue/estrai.mjs controlla         ogni testo tradotto, stessi valori e stessi pezzi, niente di troppo (lo usa «npm run check»)
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { lavora } from './testi.mjs';

const RADICE = resolve(import.meta.dirname, '../..'), S = join(RADICE, 'src'), D = join(S, 'lingue');
export const LINGUE = ['en', 'fr', 'de', 'es'];
/** File senza testi dell'interfaccia: tabelle ed elenchi di parole già in cinque lingue, formati, il report per chi sviluppa (resta in italiano). */
const FUORI = [/\/ai\/(adesiviPer|cose|lessico|nomi|parole-vere)\.ts$/, /\/dati\/(collezione-nomi|copertine)\.ts$/, /\/esporta\/(pdf|tar)\.ts$/, /\/immagini\/controllo\.ts$/, /\/sw\.js$/, /\/servizi\/diagnostica\.ts$/];
/** Cose che hanno la maiuscola o uno spazio ma non si leggono: tasti, errori del browser, formati, caratteri, tracciati. */
const NO = [
  /", "LF |, cursive$|, sans-serif$/, /^html,body\{/,
  /^(Ctrl|Alt|Shift|Meta|Cmd|Maiusc)\+/, /^(Escape|Enter|Tab|Backspace|Delete|Home|End|PageUp|PageDown|Arrow\w+|Esc|F\d+)$/, /^\w+(Error|Exception)$/, /^[MmLlHhVvCcSsQqTtAaZz]\s?-?\.?[\d{]/, /^#|^var\(|^url\(|^rgba?\(|^calc\(|^translate|^rotate|^scale|^cubic-bezier|^linear|^radial|^min\(|^max\(|^repeat\(/,
  /^LF |^OFL|^Apache|^SIL /, /^https?:|^mailto:|^data:|^blob:|^\.{0,2}\//, /^[\w-]+\/[\w.+*-]+(;.*)?$/, /^(image|video|audio|text|application|font)\//, /^[A-Z]{1,4}$/, /^\{\d\}(px|rem|em|%|deg|fr|vh|vw|ms|s)?( \{\d\}(px|rem|em|%|deg|fr|vh|vw)?)*$/, /^\w+:\{\d\}/, /^(GET|POST|HEAD|NFD|NFC|UTF-8|SHA-256|Files|MacIntel|Android|Linux|PNG|JPEG|WebP|MP4|WebM|ZIP|PDF|JSON)$/, /^(\(|@media)/,
];
const eNo = (k) => NO.some((r) => r.test(k));
export const file = (d = S) => readdirSync(d).sort().flatMap((n) => { const p = join(d, n), q = p.replaceAll('\\', '/'); return statSync(p).isDirectory() ? file(p) : /\.tsx?$/.test(n) && !/\/src\/(lingue|nucleo\/lingue|ui\/testi)/.test(q) && !FUORI.some((r) => r.test(q)) ? [p] : []; });
const leggi = (l) => { try { return JSON.parse(readFileSync(join(D, `${l}.json`), 'utf8')); } catch { return {}; } };
export const esclusi = () => new Set(JSON.parse(readFileSync(join(import.meta.dirname, 'non-testi.json'), 'utf8')));

export function estrai() {
  const m = new Map(), dubbi = [], fuori = esclusi();
  for (const p of file()) { const f = relative(RADICE, p).replaceAll('\\', '/'), r = lavora(readFileSync(p, 'utf8'), p, null); for (const x of r.trovati) { if ((x.tipo !== 't' && x.tipo !== 'tt' && x.tipo !== 'tn' && x.tipo !== 'tr') && (eNo(x.k) || fuori.has(x.k))) continue; const v = m.get(x.k) ?? { dove: [] }; v.dove.push(`${f}:${x.riga}`); m.set(x.k, v); } for (const x of r.dubbi) if (!eNo(x.k) && !fuori.has(x.k)) dubbi.push({ ...x, f }); }
  return { testi: m, dubbi };
}
const pezzi = (s) => [...s.matchAll(/\{\d\}|<\/?[a-z]+>/g)].map((x) => x[0]).sort().join(' ');
/** Tutto ciò che non torna, a parole. */
export function guasti() {
  const { testi, dubbi } = estrai(), g = [];
  for (const l of LINGUE) {
    const d = leggi(l), manca = [...testi.keys()].filter((k) => !(k in d)), inPiu = Object.keys(d).filter((k) => !testi.has(k));
    if (manca.length) g.push(`${l}: ${manca.length} testi da tradurre, per esempio «${manca[0]}» (${testi.get(manca[0]).dove[0]})`);
    if (inPiu.length) g.push(`${l}: ${inPiu.length} testi che il codice non usa più, per esempio «${inPiu[0]}»`);
    for (const [k, v] of Object.entries(d)) if (testi.has(k)) { if (typeof v !== 'string' || !v.trim()) g.push(`${l}: vuoto «${k}»`); else if (pezzi(k) !== pezzi(v)) g.push(`${l}: valori diversi in «${k}» → «${v}»`); }
  }
  for (const x of dubbi) if (testi.has(x.k)) g.push(`${x.f}:${x.riga}: confronto con un testo che si traduce, «${x.k}»: usa eNomeDato o t()`);
  return g;
}
/** In francese i segni doppi hanno uno spazio che non va a capo. */
const fine = (l, v) => (l === 'fr' ? v.replace(/ ([:;?!»%])/g, '\u00a0$1').replace(/« /g, '«\u00a0') : v);
const scrivi = (l, d) => writeFileSync(join(D, `${l}.json`), `${JSON.stringify(Object.fromEntries(Object.entries(d).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([k, v]) => [k, fine(l, v)])), null, 1)}\n`);

if (process.argv[1] === import.meta.filename) {
  const [, , che, f = '/tmp/mancanti.txt'] = process.argv, elenco = `${f}.json`;
  if (che === 'mancanti') { const d = leggi('es'), { testi } = estrai(), l = [...testi].filter(([k]) => !(k in d)); writeFileSync(elenco, JSON.stringify(l.map(([k]) => k))); writeFileSync(f, `${l.map(([k, v], i) => `${i + 1}|${k.replaceAll('\n', '⏎')}\t${v.dove[0].replace(/^src\//, '')}`).join('\n')}\n`); console.log(l.length, 'testi da tradurre in', f); }
  else if (che === 'aggiungi') {
    const k = JSON.parse(readFileSync('/tmp/mancanti.txt.json', 'utf8')), d = Object.fromEntries(LINGUE.map((l) => [l, leggi(l)])); let n = 0;
    for (const r of readFileSync(f, 'utf8').split('\n')) { if (!r.trim()) continue; const [i, ...v] = r.split('|'), c = k[Number(i) - 1]; if (!c || v.length !== 4) { console.log('riga strana:', r.slice(0, 120)); continue; } LINGUE.forEach((l, j) => { const x = (v[j] === '=' ? c : v[j]).replaceAll('⏎', '\n'); if (pezzi(x) !== pezzi(c)) console.log(`valori diversi ${l}: «${c}» → «${x}»`); d[l][c] = x; }); n++; }
    for (const l of LINGUE) scrivi(l, d[l]); console.log(n, 'aggiunti');
  } else if (che === 'pulisci') { const { testi } = estrai(); for (const l of LINGUE) { const d = leggi(l); scrivi(l, Object.fromEntries(Object.entries(d).filter(([k]) => testi.has(k)))); } }
  else { const g = guasti(); for (const x of g) console.log(x); console.log(g.length ? `${g.length} cose da sistemare` : 'Dizionari completi'); process.exitCode = g.length ? 1 : 0; }
}
