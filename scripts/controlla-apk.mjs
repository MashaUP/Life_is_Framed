// Rilegge l'APK finito, come farebbe Android, e si ferma se qualcosa non torna: nome, versione, firma, pagine del sito. Poi scrive il suo SHA-256.
// Uso: node scripts/controlla-apk.mjs dist/Life_is_Framed.apk   (lo chiamano .github/workflows/apk.yml e «npm run apk»)
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, delimiter, join, relative, resolve } from 'node:path';
import { leggiZip } from '../src/dati/zip.ts';

const RADICE = resolve(import.meta.dirname, '..'), WIN = process.platform === 'win32', AAPT = WIN ? 'aapt2.exe' : 'aapt2', APP = 'io.github.mashaup.lifeisframed';
const impronta = (b) => createHash('sha256').update(b).digest('hex');

/** La chiave che firma ogni APK. Sta nel repository con la sua password, di proposito, come in GameNight Show: niente segreti da preparare, e ogni versione si installa sopra quella prima.
 *  Il prezzo è scritto in docs/ANDROID.md. Non va mai rifatta: con un'altra, chi ha già l'app non potrebbe più aggiornarla. `impronta` è quella del file, `firma` quella del certificato, che è ciò che Android confronta. */
export const PUBBLICA = { file: 'android/keystore/life-is-framed-pubblica.jks', password: 'life-is-framed-pubblica', impronta: 'ccd208f0b950dac4502377c47c5a20864b8e64035c3e593ac202b5e7197f7614', firma: '513b197f1b9a6c8a8f984a8481abc647702e145ab6b946a59c51510ccdfe2d74' };

/** La chiave personale, se ce n'è una: dai segreti di GitHub o da android/keystore.properties. Stessa regola di android/app/build.gradle, dove il percorso parte da android/app. */
export function chiaveMia(ambiente = process.env, android = join(RADICE, 'android')) {
  const f = join(android, 'keystore.properties'), scritta = existsSync(f) ? /^\s*storeFile\s*[=:]\s*(.+?)\s*$/m.exec(readFileSync(f, 'utf8'))?.[1]?.replaceAll('\\\\', '\\') : '', chiave = ambiente.ANDROID_KEYSTORE_FILE || scritta;
  return chiave ? resolve(android, 'app', chiave) : '';
}

/** Che cosa non va, dal testo di aapt2 e da quello di apksigner. `attesa` è la firma che deve esserci; senza, basta che ce ne sia una. */
export function problemi(badging, certificati, versione, attesa) {
  const guai = [], dice = (r) => r.exec(badging)?.[1] ?? 'niente', [a, b, c] = versione.split('.').map(Number), codice = String(a * 1e6 + b * 1e3 + c), firma = /certificate SHA-256 digest: ([0-9a-f]{64})/.exec(certificati)?.[1] ?? '';
  const nome = dice(/package: name='([^']*)'/), v = dice(/versionName='([^']*)'/), n = dice(/versionCode='([^']*)'/);
  if (nome !== APP) guai.push(`l'identificativo è ${nome}, non ${APP}`);
  if (v !== versione || n !== codice) guai.push(`la versione è ${v} (${n}), in version.json è ${versione} (${codice})`);
  if (!firma) guai.push('non è firmato'); else if (attesa && firma !== attesa) guai.push(`la firma è ${firma}, quella del progetto è ${attesa}: chi ha già l'app non potrebbe aggiornarla`);
  return { guai, firma };
}

/** Le pagine del sito che nell'APK mancano o sono diverse. */
export async function pagineDiverse(apk, sito) {
  const dentro = await leggiZip(new Uint8Array(apk)), tutti = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? tutti(join(d, e.name)) : [join(d, e.name)])), file = tutti(sito);
  return { quante: file.length, diverse: file.filter((f) => { const x = dentro.get(`assets/public/${relative(sito, f).replaceAll('\\', '/')}`); return !x || Buffer.compare(x, readFileSync(f)); }).map((f) => relative(sito, f)) };
}

/** Gli strumenti di Google, dall'ultima versione installata. Mai una di prova, se ce n'è una stabile: GitHub le tiene insieme. */
export function strumenti(sdk) {
  const d = join(sdk, 'build-tools'), numeri = (n) => [...n.split(/[.-]/), 0, 0].map((x) => Number.parseInt(x, 10) || 0), nomi = (existsSync(d) ? readdirSync(d) : []).filter((n) => existsSync(join(d, n, AAPT))).sort((x, y) => { const a = numeri(x), b = numeri(y); return a[0] - b[0] || a[1] - b[1] || a[2] - b[2]; });
  const n = nomi.findLast((x) => /^[\d.]+$/.test(x)) ?? nomi.at(-1); if (!n) throw new Error(`Nell'Android SDK (${sdk}) mancano i build-tools.`);
  return join(d, n);
}

/** Controlla il file e restituisce una riga che lo descrive. Se qualcosa non va lancia un errore che dice che cosa. */
export async function controlla(apk, sdk, { mia = !!chiaveMia(), sito = join(RADICE, 'www') } = {}) {
  const dove = strumenti(sdk), { version } = JSON.parse(readFileSync(join(RADICE, 'version.json'), 'utf8')), dati = readFileSync(apk);
  const java = process.env.JAVA_HOME ? join(process.env.JAVA_HOME, 'bin') : '', env = java && !WIN ? { ...process.env, PATH: `${java}${delimiter}${process.env.PATH ?? ''}` } : process.env;
  const chiama = (comando, a, basta) => { const r = spawnSync(comando, a, { encoding: 'utf8', env, maxBuffer: 64 << 20 }); if (r.status !== 0 && !basta?.test(r.stdout ?? '')) throw new Error(`${basename(comando)} si è fermato: ${`${r.stderr ?? ''}${r.stdout ?? ''}`.trim().slice(0, 600) || r.error?.message}`); return r.stdout; };
  // Su Windows apksigner è un file .bat, che con gli spazi nel percorso si inceppa: si chiama direttamente il programma Java che c'è sotto
  const verifica = ['verify', '--print-certs', apk], certificati = WIN ? chiama(java ? join(java, 'java.exe') : 'java', ['-jar', join(dove, 'lib', 'apksigner.jar'), ...verifica]) : chiama(join(dove, 'apksigner'), verifica);
  // Di aapt2 serve una riga sola: se l'ha scritta, un suo lamento sul resto non ferma tutto
  const { guai, firma } = problemi(chiama(join(dove, AAPT), ['dump', 'badging', apk], /^package: name=/m), certificati, version, mia ? '' : PUBBLICA.firma), { quante, diverse } = await pagineDiverse(dati, sito);
  if (diverse.length) guai.push(`${diverse.length} file del sito mancano o sono diversi: ${diverse.slice(0, 5).join(', ')}`);
  if (guai.length) throw new Error(guai.join('; '));
  const sha = impronta(dati); writeFileSync(`${apk}.sha256`, `${sha}  ${basename(apk)}\n`);
  return `${basename(apk)}: versione ${version}, ${(dati.length / 1048576).toFixed(1)} MB, ${quante} file identici a quelli del sito\nFirmato con ${mia ? 'la tua chiave' : 'la chiave pubblica del progetto: si installa sopra le versioni precedenti'} (certificato ${firma.slice(0, 16)}…)\nSHA-256 ${sha}`;
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  try { console.log(await controlla(process.argv[2], process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || '')); } catch (e) {
    // Su GitHub il motivo va tra le Annotations: si leggono dalla pagina del lavoro, senza aprire i log
    const t = `L'APK non va bene: ${e.message.replaceAll('\n', ' ')}`; console.log(process.env.GITHUB_ACTIONS ? `::error title=APK::${t.replaceAll('%', '%25')}` : t); process.exitCode = 1;
  }
}
