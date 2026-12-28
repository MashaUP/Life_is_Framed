// Costruisce l'APK su questo computer: sito, progetto Android, Gradle. Prima di cominciare controlla che ci sia tutto e dice che cosa manca.
// Uso: npm run apk (versione da distribuire) oppure npm run apk:debug (per provare con il telefono collegato)
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { chiaveMia, controlla } from './controlla-apk.mjs';

const RADICE = resolve(import.meta.dirname, '..'), ANDROID = join(RADICE, 'android'), WIN = process.platform === 'win32', DEBUG = process.argv.includes('--debug'), AMB = { ...process.env };
const JAVA_MIN = 21, SDK = Number(readFileSync(join(ANDROID, 'variables.gradle'), 'utf8').match(/compileSdkVersion = (\d+)/)?.[1]);
const manca = [];

// ── Java ──
const java = AMB.JAVA_HOME ? join(AMB.JAVA_HOME, 'bin', WIN ? 'java.exe' : 'java') : 'java', risposta = spawnSync(java, ['-version'], { encoding: 'utf8' }), versioneJava = Number(/version "(\d+)/.exec(`${risposta.stderr ?? ''}${risposta.stdout ?? ''}`)?.[1] ?? 0);
if (versioneJava < JAVA_MIN) manca.push(`Java ${JAVA_MIN} o più recente (${versioneJava ? `qui c'è la ${versioneJava}` : 'non trovato'}). Android Studio lo contiene già: imposta JAVA_HOME sulla sua cartella «jbr». Oppure: https://adoptium.net`);

// ── Android SDK ──
const consueti = WIN ? [join(AMB.LOCALAPPDATA ?? homedir(), 'Android', 'Sdk')] : [join(homedir(), 'Library/Android/sdk'), join(homedir(), 'Android/Sdk')], locale = join(ANDROID, 'local.properties');
const scritto = existsSync(locale) ? /^sdk\.dir=(.+)$/m.exec(readFileSync(locale, 'utf8'))?.[1]?.replaceAll('\\\\', '\\').replace('\\:', ':') : '';
const sdk = [AMB.ANDROID_HOME, AMB.ANDROID_SDK_ROOT, scritto, ...consueti].find((d) => d && existsSync(d));
if (!sdk) manca.push(`l'Android SDK. Installa Android Studio (https://developer.android.com/studio), aprilo una volta e completa la configurazione guidata. Se l'SDK è in una cartella particolare, imposta ANDROID_HOME`);
else {
  const c = (d) => existsSync(join(sdk, d)) ? readdirSync(join(sdk, d)) : [];
  if (!c('platforms').some((n) => n === `android-${SDK}` || n.startsWith(`android-${SDK}.`)) && !existsSync(join(sdk, 'licenses'))) manca.push(`la piattaforma Android ${SDK} nell'SDK (${sdk}). In Android Studio: Settings › Languages & Frameworks › Android SDK, spunta «Android API ${SDK}» e premi Apply`);
}

// ── Firma ──
const mia = DEBUG ? '' : chiaveMia();
if (mia && !existsSync(mia)) manca.push(`la tua chiave di firma: ${mia} non esiste. Correggi il percorso in android/keystore.properties, oppure togli quel file: si usa la chiave pubblica del progetto`);
if (manca.length) { console.error(`Per costruire l'APK qui manca:\n- ${manca.join('\n- ')}\n\nSenza installare niente lo costruisce GitHub, a ogni push: Actions › App Android (docs/ANDROID.md).`); process.exit(1); }

// ── Costruzione ──
const lancia = (comando, argomenti, dove) => { const r = spawnSync(comando, argomenti, { cwd: dove, stdio: 'inherit', env: { ...AMB, ANDROID_HOME: sdk }, shell: false }); if (r.status !== 0) { console.error(`\nSi è fermato qui: ${[comando, ...argomenti].join(' ')}${r.error ? ` (${r.error.message})` : ''}`); process.exit(r.status || 1); } };
const nodo = (f, ...a) => lancia(process.execPath, [join(RADICE, 'node_modules', f), ...a], RADICE);
nodo('vite/bin/vite.js', 'build');
nodo('@capacitor/cli/bin/capacitor', 'sync', 'android');
writeFileSync(locale, `sdk.dir=${sdk.replaceAll('\\', '\\\\').replace(/^([A-Za-z]):/, '$1\\:')}\n`);
const compito = DEBUG ? 'assembleDebug' : 'assembleRelease';
// Gradle si lancia attraverso la shell: così funziona anche se lo zip ha perso il permesso di esecuzione, e su Windows parte il file .bat
if (WIN) lancia(AMB.ComSpec ?? 'cmd.exe', ['/d', '/c', 'gradlew.bat', compito], ANDROID); else lancia('sh', ['./gradlew', compito], ANDROID);

const uscita = join(ANDROID, 'app/build/outputs/apk', DEBUG ? 'debug' : 'release', DEBUG ? 'app-debug.apk' : 'app-release.apk'), apk = join(RADICE, 'dist', DEBUG ? 'Life_is_Framed-debug.apk' : 'Life_is_Framed.apk');
mkdirSync(join(RADICE, 'dist'), { recursive: true }); copyFileSync(uscita, apk);
if (DEBUG) console.log(`\ndist/Life_is_Framed-debug.apk: ${(statSync(apk).size / 1048576).toFixed(1)} MB, da provare su questo computer`);
else try { console.log(`\ndist/${await controlla(apk, sdk, { mia: !!mia })}`); } catch (e) { rmSync(apk, { force: true }); rmSync(`${apk}.sha256`, { force: true }); console.error(`\nL'APK non va bene, e non è stato tenuto: ${e.message}`); process.exit(1); }
const adb = join(sdk, 'platform-tools', WIN ? 'adb.exe' : 'adb');
console.log(existsSync(adb) ? `Per installarlo sul telefono collegato: "${adb}" install -r "${apk}"` : 'Per installarlo: copia il file sul telefono e aprilo.');
