import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type CSSOptions, type Plugin } from 'vite';
import { lingue } from './scripts/lingue/testi.mjs';


const versione = (JSON.parse(readFileSync(new URL('./version.json', import.meta.url), 'utf8')) as { version: string }).version;
const FUORI = 'www';
type Innesto = Extract<NonNullable<Exclude<NonNullable<CSSOptions['postcss']>, string>['plugins']>[number], { postcssPlugin: string }>;

// La pagina può parlare con sé stessa, con il file pubblico delle versioni su GitHub e con i due motori facoltativi dell'assistente:
// Ollama su questo computer e un proprio server su workers.dev. A loro va solo testo (src/ai/motori.ts). Wikidata riceve il titolo di un gioco, quando si preme «Cerca online».
// Nessuna parte dell'app manda foto.
const REGOLE = ["default-src 'self'", "script-src 'self' 'wasm-unsafe-eval'", "style-src 'self' 'unsafe-inline'", "img-src 'self' blob: data:", "media-src 'self' blob:", "font-src 'self' blob: data:", "connect-src 'self' blob: data: https://raw.githubusercontent.com https://www.wikidata.org http://localhost:11434 http://127.0.0.1:11434 https://*.workers.dev", "worker-src 'self' blob:", "object-src 'none'", "base-uri 'self'", "form-action 'self'"].join('; ');

const tutti = (d: string): string[] => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? tutti(p) : [p]; });

/** Scrive sw.js con l'elenco dei file da tenere per l'uso senza rete. Il modello dell'AI e il suo motore si salvano solo al primo uso. */
function senzaRete(): Plugin {
  return {
    name: 'senza-rete', apply: 'build',
    transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: REGOLE }, injectTo: 'head-prepend' }],
    writeBundle() {
      const file = tutti(FUORI).map((p) => relative(FUORI, p).replaceAll('\\', '/')).filter((p) => p !== 'sw.js' && !p.startsWith('ai/') && !p.endsWith('.wasm') && !p.endsWith('.map') && !p.startsWith('.')).sort();
      const impronta = createHash('sha256'); for (const p of file) impronta.update(p).update(readFileSync(join(FUORI, p)));
      const modello = readFileSync('src/sw.js', 'utf8');
      writeFileSync(join(FUORI, 'sw.js'), modello.replace("'__CACHE__'", JSON.stringify(`lif-${versione}-${impronta.digest('hex').slice(0, 10)}`)).replace('[/*__FILE__*/]', JSON.stringify(['./', ...file.filter((p) => p !== 'index.html')])));
    },
  };
}

/**
 * Su uno schermo che si tocca l'ultimo tasto premuto resta «sotto il dito» e sembrerebbe ancora acceso:
 * gli effetti al passaggio valgono solo dove c'è un puntatore vero.
 */
const passaggio: Innesto = {
  postcssPlugin: 'passaggio',
  Rule(r, { AtRule }) {
    if (!r.selector.includes(':hover') || (r.parent?.type === 'atrule' && 'params' in r.parent && String(r.parent.params).includes('hover'))) return;
    const con = r.selectors.filter((s) => s.includes(':hover')), senza = r.selectors.filter((s) => !s.includes(':hover')), m = new AtRule({ name: 'media', params: '(hover: hover)' });
    m.append(r.clone({ selectors: con })); r.after(m); if (senza.length) r.selectors = senza; else r.remove();
  },
};

/**
 * Testi, comandi e spazi crescono insieme sugli schermi grandi: quanto, lo dice il corpo di partenza su «html» in base.css.
 * Negli stili si scrivono i pixel dello schermo normale e qui diventano rem. Restano in pixel i filetti fino a 2 e i punti di svolta (@media).
 */
const misure: Innesto = {
  postcssPlugin: 'misure',
  Declaration(d) {
    const v = d.value.split(/(url\([^)]*\))/).map((t, i) => (i % 2 ? t : t.replace(/(?<![\w.])(-?\d*\.?\d+)px\b/g, (u, n: string) => (Math.abs(Number(n)) <= 2 ? u : `${Number((Number(n) / 16).toFixed(4))}rem`)))).join('');
    if (v !== d.value) d.value = v;
  },
};

/**
 * Impostazioni › Aspetto › «Grandezza delle scritte»: ogni corpo scritto negli stili si moltiplica per --testo, e il resto non si muove.
 * Restano fuori le misure relative (em, %), che seguono già quelle di chi le contiene, e ciò che imita la carta: il quaderno e le copertine disegnate.
 */
const FERMI = /^html$|quaderno|-diario|data-lunga|titolo-copertina|costola|fascia|mensole|\.anteprima/, CORPO = /(^|\s)((?:clamp|min|max|calc)\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)|\d*\.?\d+rem)(?=\s*\/|\s|$)/;
const scritte: Innesto = {
  postcssPlugin: 'scritte',
  Declaration(d) {
    if ((d.prop !== 'font-size' && d.prop !== 'font') || d.value.includes('--testo') || (d.parent?.type === 'rule' && 'selector' in d.parent && FERMI.test(String(d.parent.selector)))) return;
    const v = d.value.replace(CORPO, (_, prima: string, corpo: string) => `${prima}calc(${corpo} * var(--testo, 1))`); if (v !== d.value) d.value = v;
  },
};

/** Le ombre nere pesano troppo su uno sfondo chiaro: --ombre dice quanta parte ne resta. */
const ombre: Innesto = {
  postcssPlugin: 'ombre',
  Declaration(d) {
    if (!/^(?:box-shadow|text-shadow|filter)$/.test(d.prop) || d.value.includes('--ombre')) return;
    const v = d.value.replace(/#000[0-9a-f]?\b/gi, (c) => `color-mix(in srgb, ${c} var(--ombre, 100%), transparent)`); if (v !== d.value) d.value = v;
  },
};

export default defineConfig({
  css: { postcss: { plugins: [passaggio, misure, scritte, ombre] } },
  base: './',
  plugins: [lingue(() => new Set(Object.keys(JSON.parse(readFileSync('src/lingue/en.json', 'utf8')) as Record<string, string>))), react(), senzaRete()],
  define: { __VERSIONE__: JSON.stringify(versione) },
  worker: { format: 'es' },
  build: { outDir: FUORI, target: ['es2022', 'chrome111', 'safari16.4', 'firefox115'], chunkSizeWarningLimit: 900, assetsInlineLimit: 2048 },
  server: { port: 5173, strictPort: false },
});
