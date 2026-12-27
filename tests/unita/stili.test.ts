// Ogni area si carica da sola, con i suoi stili. Se usa una classe definita solo nel foglio di un'altra area, si vede senza stile
// finché non si apre quell'area: difetto già successo con l'editor dei temi. Qui si controlla per tutte.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { describe, it } from 'node:test';

const SRC = resolve(import.meta.dirname, '../../src'), leggi = (f: string): string => readFileSync(f, 'utf8');
const importati = (f: string): string[] => [...leggi(f).matchAll(/(?:^|\n)\s*(?:import|export)\s(?:[^;]*?from\s+)?'(\.[^']+)'/g)].map((m) => join(dirname(f), m[1]!)).filter((x) => existsSync(x));
function raggiunti(da: string): Set<string> { const v = new Set<string>(), coda = [da]; while (coda.length) { const f = coda.pop()!; if (v.has(f)) continue; v.add(f); if (!f.endsWith('.css')) coda.push(...importati(f)); } return v; }
const fogli = (readdirSync(SRC, { recursive: true }) as string[]).filter((f) => f.endsWith('.css')).map((f) => join(SRC, f)), definite = new Map<string, Set<string>>();
for (const f of fogli) for (const m of leggi(f).replace(/\/\*[\s\S]*?\*\/|url\([^)]*\)/g, '').matchAll(/\.([a-zA-Z][\w-]*)/g)) definite.set(m[1]!, (definite.get(m[1]!) ?? new Set()).add(f));
/** Le parole dentro className: abbastanza per trovare le classi scritte per intero. */
const usate = (f: string): Set<string> => { const s = new Set<string>(); for (const m of leggi(f).matchAll(/className=(?:"([^"]*)"|\{((?:[^{}]|\{[^{}]*\})*)\})/g)) for (const p of (m[1] ?? [...(m[2] ?? '').matchAll(/[`'"]([^`'"]*)[`'"]/g)].map((x) => x[1]).join(' ')).match(/[a-zA-Z][\w-]*/g) ?? []) s.add(p); return s; };

describe('stili', () => {
  const base = raggiunti(join(SRC, 'main.tsx'));
  for (const area of ['ui/Progetti.tsx', 'ui/Studio.tsx', 'ui/diario/Diario.tsx', 'ui/libreria/Libreria.tsx', 'ui/collezione/Collezione.tsx', 'ui/Impostazioni.tsx', 'ui/Condivise.tsx', 'ui/editor/Editor.tsx']) it(`${area} ha tutti gli stili che usa`, () => {
    const file = new Set([...raggiunti(join(SRC, area)), ...base]), caricati = new Set([...file].filter((f) => f.endsWith('.css'))), manca: string[] = [];
    for (const f of file) if (f.endsWith('.tsx') && !base.has(f)) for (const c of usate(f)) { const dove = definite.get(c); if (dove && ![...dove].some((x) => caricati.has(x))) manca.push(`${relative(SRC, f)}: .${c} è solo in ${[...dove].map((x) => relative(SRC, x)).join(', ')}`); }
    assert.deepEqual(manca, []);
  });
});
