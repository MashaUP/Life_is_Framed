// Prepara le foto d'esempio: dai render della scena 3D (scripts/scena3d) crea i JPEG e le maschere compresse in public/demo.
// Uso: node scripts/demo.mjs <cartella dei render>
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { comprimi, misuraMaschera } from '../src/maschere/maschera.ts';
import { apriChromium } from './browser.mjs';

const da = resolve(process.argv[2] ?? 'render'), verso = resolve(import.meta.dirname, '../public/demo'), b = await apriChromium(), p = await b.newPage();
const legge = (f) => `data:image/png;base64,${readFileSync(f).toString('base64')}`;
/** Dal render verticale si toglie la striscia di parete sotto la scrivania. */
const ALTO = { verticale: 1240 / 1274 };
const jpeg = (f, w, h, q, alto = 1) => p.evaluate(async ([u, w, h, q, alto]) => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, i.width, i.height * alto, 0, 0, w, h); return c.toDataURL('image/jpeg', q).split(',')[1]; }, [legge(f), w, h, q, alto]);
const grigi = (f, lato, alto = 1) => p.evaluate(async ([u, lato, alto]) => { const i = new Image(); i.src = u; await i.decode(); const k = Math.min(1, lato / Math.max(i.width, i.height)), w = Math.round(i.width * k), h = Math.round(i.height * alto * k), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, i.width, i.height * alto, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data, o = []; for (let j = 0; j < d.length; j += 4) o.push(d[j]); return { w, h, d: o }; }, [legge(f), lato, alto]);

// nome, render, larghezza, altezza, qualità
const FOTO = [['scrivania-o', 'largo', 2100, 1000, 0.82], ['scrivania-v', 'verticale', 1080, 1240, 0.82], ['scrivania', 'orizzontale', 1600, 1000, 0.82], ['finestra', 'finestra', 1440, 960, 0.84], ['macchina', 'macchina', 1200, 800, 0.84], ['giochi', 'giochi', 1200, 800, 0.84], ['quaderno', 'quaderno', 1200, 800, 0.84]];
for (const [nome, render, w, h, q] of FOTO) { const f = join(da, `scrivania-${render}.png`); if (!existsSync(f)) { console.log(`manca ${f}`); continue; } const d = Buffer.from(await jpeg(f, w, h, q, ALTO[render]), 'base64'); writeFileSync(join(verso, `${nome}.jpg`), d); console.log(`${nome}.jpg  ${Math.round(d.length / 1024)} KB`); }
let tot = 0;
for (const [sigla, render] of [['o', 'largo'], ['v', 'verticale'], ['s', 'orizzontale']]) for (const g of ['camera', 'foto', 'studio', 'diario', 'libreria', 'collezione', ...(sigla === 's' ? ['finestra'] : [])]) {
  const f = join(da, `maschera-${render}-${g}.png`); if (!existsSync(f)) { console.log(`manca ${f}`); continue; }
  const m = await grigi(f, misuraMaschera(9999, 9999).w, ALTO[render]), dati = Uint8Array.from(m.d, (v) => (v < 24 ? 0 : v > 231 ? 255 : v)), c = comprimi({ w: m.w, h: m.h, dati }); writeFileSync(join(verso, `maschera-${sigla}-${g}.lfm`), c); tot += c.length;
}
console.log(`maschere: ${Math.round(tot / 1024)} KB in tutto`);
await b.close();
