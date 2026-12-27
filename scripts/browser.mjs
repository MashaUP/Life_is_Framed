// Trova un Chromium per le prove e per disegnare le icone: variabile CHROMIUM, quello scaricato da Playwright, o quello di sistema.
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

export function trovaChromium() {
  if (process.env.CHROMIUM && existsSync(process.env.CHROMIUM)) return process.env.CHROMIUM;
  for (const base of [process.env.PLAYWRIGHT_BROWSERS_PATH, join(homedir(), '.cache/ms-playwright'), '/opt/pw-browsers'].filter(Boolean)) {
    if (!existsSync(base)) continue;
    for (const d of readdirSync(base).filter((x) => /^chromium-\d+$/.test(x)).sort().reverse()) for (const e of ['chrome-linux64/chrome', 'chrome-linux/chrome', 'chrome-win/chrome.exe', 'chrome-mac/Chromium.app/Contents/MacOS/Chromium']) if (existsSync(join(base, d, e))) return join(base, d, e);
  }
  return ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((x) => existsSync(x));
}
export async function apriChromium(opzioni = {}) {
  const executablePath = trovaChromium();
  if (!executablePath) throw new Error('Nessun Chromium trovato. Esegui «npx playwright-core install chromium», oppure indica il percorso nella variabile CHROMIUM.');
  return chromium.launch({ executablePath, args: ['--no-sandbox', '--force-color-profile=srgb'], ...opzioni });
}
