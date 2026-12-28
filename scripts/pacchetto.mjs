// Prepara dist/Life_is_Framed_GitHub.zip: la cartella Life_is_Framed_GitHub/ con tutti i file del repository, pronta da caricare su GitHub.
// Uso: npm run package
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { creaZip, leggiZip } from '../src/dati/zip.ts';
import { PUBBLICA } from './controlla-apk.mjs';

const RADICE = resolve(import.meta.dirname, '..'), NOME = 'Life_is_Framed_GitHub', FUORI = join(RADICE, 'dist', `${NOME}.zip`);
execFileSync(process.execPath, [join(RADICE, 'scripts/check.mjs')], { stdio: 'inherit' });

/** Ciò che si ricrea da solo, o che non deve uscire dal computer. L'unica chiave che esce è quella pubblica dell'app Android. */
const SALTA = new Set(['node_modules', 'www', 'dist', '.git', '.idea', '.vscode', 'build', '.gradle', 'capacitor-cordova-android-plugins', '.DS_Store', 'Thumbs.db']), VIA = [/^android\/app\/src\/main\/assets(\/|$)/, /^android\/app\/src\/main\/res\/xml\/config\.xml$/, /(^|\/)(local|keystore)\.properties$/, /\.(jks|keystore|p12|pfx|log)$/, /(^|\/)\.env/];
const tutti = (d = RADICE) => readdirSync(d).sort().flatMap((n) => { const p = join(d, n), r = relative(RADICE, p).replaceAll('\\', '/'); if (SALTA.has(n) || (r !== PUBBLICA.file && VIA.some((x) => x.test(r)))) return []; return statSync(p).isDirectory() ? tutti(p) : [r]; });
const file = tutti();
for (const f of ['README.md', 'LICENSE', 'package.json', 'package-lock.json', 'version.json', 'links.json', 'index.html', 'src/main.tsx', 'public/manifest.webmanifest', 'android/gradlew', 'android/gradle/wrapper/gradle-wrapper.jar', '.github/workflows/ci.yml', '.github/workflows/apk.yml', '.github/workflows/release.yml', '.gitignore', '.gitattributes', PUBBLICA.file]) if (!file.includes(f)) throw new Error(`Nel pacchetto manca ${f}`);

mkdirSync(join(RADICE, 'dist'), { recursive: true }); if (existsSync(FUORI)) rmSync(FUORI);
writeFileSync(FUORI, Buffer.concat(creaZip(file.map((f) => ({ nome: `${NOME}/${f}`, dati: new Uint8Array(readFileSync(join(RADICE, f))) })))));
const b = readFileSync(FUORI), dentro = await leggiZip(new Uint8Array(b)); // si rilegge: controlla nomi e codici di controllo di ogni file
if (dentro.size !== file.length) throw new Error(`Nello zip ci sono ${dentro.size} file invece di ${file.length}`);
console.log(`dist/${NOME}.zip: ${file.length} file, ${(b.length / 1048576).toFixed(1)} MB, SHA-256 ${createHash('sha256').update(b).digest('hex')}`);
