// Costruisce l'APK su questo computer: sito, progetto Android, Gradle. Prima di cominciare controlla che ci sia tutto e dice che cosa manca.
// Uso: npm run apk (versione da distribuire) oppure npm run apk:debug (per provare con il telefono collegato)
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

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
if (manca.length) { console.error(`Per costruire l'APK qui manca:\n- ${manca.join('\n- ')}\n\nSenza installare niente puoi farlo fare a GitHub: Actions › App Android › Run workflow (docs/ANDROID.md).`); process.exit(1); }

// ── Costruzione ──
const lancia = (comando, argomenti, dove) => { const r = spawnSync(comando, argomenti, { cwd: dove, stdio: 'inherit', env: { ...AMB, ANDROID_HOME: sdk }, shell: false }); if (r.status !== 0) { console.error(`\nSi è fermato qui: ${[comando, ...argomenti].join(' ')}${r.error ? ` (${r.error.message})` : ''}`); process.exit(r.status || 1); } };
const nodo = (f, ...a) => lancia(process.execPath, [join(RADICE, 'node_modules', f), ...a], RADICE);
nodo('vite/bin/vite.js', 'build');
nodo('@capacitor/cli/bin/capacitor', 'sync', 'android');
writeFileSync(locale, `sdk.dir=${sdk.replaceAll('\\', '\\\\').replace(/^([A-Za-z]):/, '$1\\:')}\n`);
const compito = DEBUG ? 'assembleDebug' : 'assembleRelease';
// Gradle si lancia attraverso la shell: così funziona anche se lo zip ha perso il permesso di esecuzione, e su Windows parte il file .bat
if (WIN) lancia(AMB.ComSpec ?? 'cmd.exe', ['/d', '/c', 'gradlew.bat', compito], ANDROID); else lancia('sh', ['./gradlew', compito], ANDROID);

// Stessa regola di android/app/build.gradle: la chiave vale solo se il file esiste davvero (il percorso parte da android/app)
const prop = existsSync(join(ANDROID, 'keystore.properties')) ? /^\s*storeFile\s*[=:]\s*(.+?)\s*$/m.exec(readFileSync(join(ANDROID, 'keystore.properties'), 'utf8'))?.[1]?.replaceAll('\\\\', '\\') : '', chiave = AMB.ANDROID_KEYSTORE_FILE || prop;
const firmata = !DEBUG && !!chiave && existsSync(resolve(ANDROID, 'app', chiave));
const uscita = join(ANDROID, 'app/build/outputs/apk', DEBUG ? 'debug' : 'release', DEBUG ? 'app-debug.apk' : 'app-release.apk'), nome = DEBUG ? 'Life_is_Framed-debug.apk' : firmata ? 'Life_is_Framed.apk' : 'Life_is_Framed-prova.apk';
mkdirSync(join(RADICE, 'dist'), { recursive: true }); copyFileSync(uscita, join(RADICE, 'dist', nome));
console.log(`\ndist/${nome}: ${(statSync(uscita).size / 1048576).toFixed(1)} MB${firmata || DEBUG ? '' : '. Firmato con la chiave di prova di questo computer: va bene per provare, non per distribuirlo (docs/ANDROID.md)'}`);
const adb = join(sdk, 'platform-tools', WIN ? 'adb.exe' : 'adb');
console.log(existsSync(adb) ? `Per installarlo sul telefono collegato: "${adb}" install -r "${join(RADICE, 'dist', nome)}"` : 'Per installarlo: copia il file sul telefono e aprilo.');
