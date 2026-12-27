// Le parole vere, per correggere gli errori di battitura senza inventare: node scripts/lingue/parole.mjs
// Dai testi dell'app in cinque lingue si prendono le parole che l'assistente conosce (SCRITTE: si corregge solo in una di queste) e quelle vere che ci somigliano (VERE: non si toccano mai).
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { conosciuta, semplice, vicina } from '../../src/ai/capisci.ts';
import { estrai, LINGUE } from './estrai.mjs';

const RADICE = resolve(import.meta.dirname, '../..'), legge = (f) => readFileSync(join(RADICE, f), 'utf8'), FUORI = join(RADICE, 'src/ai/parole-vere.ts');
/** Parole di tutti i giorni che nell'app non compaiono, o quasi, ma che in una richiesta si scrivono. */
const COMUNI = readFileSync(join(import.meta.dirname, 'parole-comuni.txt'), 'utf8').split('\n').filter((r) => !r.startsWith('#')).join(' ');
export function parole() {
  const conta = Object.fromEntries(['it', ...LINGUE, 'altre'].map((l) => [l, new Map()])), metti = (l, t, peso) => { for (const [x] of t.matchAll(/\p{L}{5,}/gu)) { const p = semplice(x); if (p.length > 4 && !p.includes(' ')) conta[l].set(p, (conta[l].get(p) ?? 0) + peso); } };
  metti('it', [...estrai().testi.keys()].join(' '), 1); for (const l of LINGUE) metti(l, Object.values(JSON.parse(legge(`src/lingue/${l}.json`))).join(' '), 1); metti('altre', COMUNI, 1);
  // I documenti sono in italiano e parlano dell'app: solo parole vere, senza codice e indirizzi
  for (const f of ['README.md', 'CHANGELOG.md', 'SECURITY.md', ...readdirSync(join(RADICE, 'docs')).filter((f) => f.endsWith('.md')).map((f) => `docs/${f}`)]) metti('it', legge(f).replace(/```[\s\S]*?```|`[^`]*`|https?:\S+|\]\([^)]*\)/g, ' '), 0.1);
  return Object.fromEntries(Object.entries(conta).map(([l, m]) => [l, [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([p]) => p)]));
}
if (process.argv[1] === import.meta.filename) {
  const scrivi = (scritte, vere) => writeFileSync(FUORI, `// Scritto da «node scripts/lingue/parole.mjs» leggendo i testi dell'app: non si modifica a mano. Serve a correggere gli errori di battitura (capisci.ts).\n/** Le parole dei comandi per intero, lingua per lingua, dalle più usate. */\nexport const SCRITTE = { ${Object.entries(scritte).map(([l, p]) => `${l}: '${p.join(' ')}'`).join(', ')} };\n/** Parole vere che somigliano a quelle dei comandi: non sono errori. */\nexport const VERE = '${vere.join(' ')}';\n`), tutte = parole();
  // Due giri, perché il secondo si serve di ciò che scrive il primo
  if (process.argv[2] === 'vere') { const m = await import('../../src/ai/parole-vere.ts'), vere = [...new Set(Object.values(tutte).flat())].filter((p) => vicina(p)).sort(); scrivi(Object.fromEntries(Object.entries(m.SCRITTE).map(([l, p]) => [l, p.split(' ')])), vere); console.log(vere.length, 'parole vere da non toccare'); }
  else { const scritte = Object.fromEntries(['it', ...LINGUE].map((l) => [l, tutte[l].filter(conosciuta)])); scrivi(scritte, []); console.log(Object.values(scritte).flat().length, 'parole dei comandi'); execFileSync(process.execPath, [import.meta.filename, 'vere'], { stdio: 'inherit' }); }
}
