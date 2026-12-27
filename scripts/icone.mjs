// Disegna le icone dell'app a partire dal marchio (rondine che esce dall'inquadratura) e le salva in public/icone e, se c'è, nel progetto Android.
// Uso: node scripts/icone.mjs   (serve un Chromium: variabile CHROMIUM, oppure quello di Playwright)
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { disegno } from '../src/modelli/disegni.ts';
import { pennellate } from '../src/nucleo/tratto.ts';
import { apriChromium } from './browser.mjs';

const radice = resolve(import.meta.dirname, '..'), f = (n) => n.toFixed(2), tratto = (p) => p.map((q) => `M${q.map((v) => `${f(v.x)} ${f(v.y)}`).join('L')}Z`).join('');
const linea = (q, s) => tratto(pennellate(q.map(([x, y]) => ({ x, y })), { spessore: 5, tremolio: 11, seme: s, punte: 0.35 }));
const angoli = linea([[9, 35], [9, 13], [32, 12]], 2) + linea([[9, 67], [10, 90], [33, 90]], 3) + linea([[67, 90], [90, 89], [90, 66]], 4);
const segno = `<path d="${angoli}"/><g transform="translate(27 7) scale(.66)"><path d="${disegno('rondine').pieni[0]}"/></g>`;
const cielo = '<linearGradient id="c" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="#141c44"/><stop offset=".42" stop-color="#4b4893"/><stop offset=".74" stop-color="#c47f97"/><stop offset="1" stop-color="#ffbe8e"/></linearGradient>';
/** @param {number} scala quanto occupa il marchio @param {number} raggio angoli arrotondati */
const svg = (scala, raggio, fondo = true, colore = '#fffaf4') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>${cielo}</defs>${fondo ? `<rect width="512" height="512" rx="${raggio}" fill="url(#c)"/>` : ''}<g transform="translate(${256 - 50 * scala} ${256 - 50 * scala}) scale(${scala})" fill="${colore}">${segno}</g></svg>`;

const b = await apriChromium(), p = await b.newPage();
async function png(file, codice, w, h = w, sfondo = 'transparent', lato = Math.min(w, h)) {
  await p.setViewportSize({ width: w, height: h });
  await p.setContent(`<style>*{margin:0}body{width:${w}px;height:${h}px;display:grid;place-items:center;background:${sfondo}}svg{width:${lato}px;height:${lato}px;display:block}</style>${codice}`);
  mkdirSync(join(file, '..'), { recursive: true }); await p.screenshot({ path: file, omitBackground: sfondo === 'transparent' });
}
const icone = join(radice, 'public/icone');
mkdirSync(icone, { recursive: true });
writeFileSync(join(icone, 'icona.svg'), svg(3.75, 116));
for (const n of [192, 512]) await png(join(icone, `icona-${n}.png`), svg(3.75, 116), n);
for (const n of [192, 512]) await png(join(icone, `ritagliabile-${n}.png`), svg(2.95, 0), n); // «maskable»: il marchio sta nella zona sicura
await png(join(icone, 'icona-180.png'), svg(3.5, 0), 180);
await png(join(icone, 'icona-32.png'), svg(4.1, 100), 32);

const res = join(radice, 'android/app/src/main/res');
if (existsSync(res)) {
  for (const [d, k] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) {
    await png(join(res, `mipmap-${d}/ic_launcher.png`), svg(3.6, 116), 48 * k); await png(join(res, `mipmap-${d}/ic_launcher_round.png`), svg(3.05, 256), 48 * k);
    await png(join(res, `mipmap-${d}/ic_launcher_foreground.png`), svg(2.25, 0, false), 108 * k);
    await png(join(res, `mipmap-${d}/ic_launcher_background.png`), svg(0.0001, 0), 108 * k);
    await png(join(res, `drawable-${d}/avvio.png`), svg(2.15, 0, false), 288 * k); // schermata di avvio: Android mostra solo il cerchio centrale, due terzi del lato
  }
}
await b.close();
console.log(`Icone scritte in public/icone${existsSync(res) ? ' e nel progetto Android' : ''}`);
