// L'app Android: la chiave che firma ogni APK resta sempre quella, l'APK finito si controlla da sé, e i passi del lavoro di GitHub fanno ciò che dicono.
// Gli strumenti di Google e Gradle qui sono finti: rispondono con le stesse righe di quelli veri.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { connect, createServer, type TLSSocket } from 'node:tls';
import { chiaveMia, controlla, PUBBLICA, problemi, strumenti } from '../../scripts/controlla-apk.mjs';
import { creaZip } from '../../src/dati/zip.ts';

const RADICE = resolve(import.meta.dirname, '../..'), legge = (f: string): string => readFileSync(join(RADICE, f), 'utf8'), VERSIONE = (JSON.parse(legge('version.json')) as { version: string }).version;
const cartella = (): string => mkdtempSync(join(tmpdir(), 'apk-')), scrive = (f: string, t: string | Uint8Array, eseguibile = false): void => { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, t); if (eseguibile) chmodSync(f, 0o755); };
const numero = (v: string): number => { const [a, b, c] = v.split('.').map(Number) as [number, number, number]; return a * 1e6 + b * 1e3 + c; }, ALTRA = 'ab'.repeat(32), UNIX = process.platform === 'win32' ? { skip: 'i passi del lavoro sono scritti per Linux' } : {};
const badging = (v = VERSIONE, nome = 'io.github.mashaup.lifeisframed', n = numero(v)): string => `package: name='${nome}' versionCode='${n}' versionName='${v}' platformBuildVersionName='16' platformBuildVersionCode='36' compileSdkVersion='36' compileSdkVersionCodename='16'\nminSdkVersion:'24'\ntargetSdkVersion:'36'\n`;
const certificati = (firma = PUBBLICA.firma): string => `Signer #1 certificate DN: CN=Life is Framed, O=MashaUP, C=IT\nSigner #1 certificate SHA-256 digest: ${firma}\nSigner #1 certificate SHA-1 digest: ${'c'.repeat(40)}\nSigner #1 certificate MD5 digest: ${'d'.repeat(32)}\n`;

const PAGINE: Record<string, string> = { 'index.html': '<!doctype html><title>Life is Framed</title>', 'assets/app-1a2b.js': 'console.log("ciao");'.repeat(40), 'font/a.woff2': '\u0000\u0001\u0002' };
/** Un APK in piccolo: lo stesso contenitore, con dentro le pagine del sito. */
const apk = (pagine = PAGINE): Uint8Array => { const t = new TextEncoder(); return Buffer.concat(creaZip([{ nome: 'AndroidManifest.xml', dati: t.encode('x') }, { nome: 'classes.dex', dati: t.encode('dex') }, ...Object.entries(pagine).map(([f, x]) => ({ nome: `assets/public/${f}`, dati: t.encode(x) })), { nome: 'assets/public/cordova.js', dati: t.encode('') }])); };
/** Un Android SDK finto, con più versioni degli strumenti come sui server di GitHub: risponde solo quella giusta. */
function sdkFinto(d: string, b = badging(), c = certificati()): string {
  for (const v of ['9.0.0', '35.0.1', '36.0.0', '36.1.0-rc1']) for (const [nome, testo] of [['aapt2', b], ['apksigner', c]] as const) { scrive(join(d, 'build-tools', v, `${nome}.txt`), testo); scrive(join(d, 'build-tools', v, nome), v === '36.0.0' ? '#!/bin/sh\ncat "$0.txt"\n' : '#!/bin/sh\necho "versione sbagliata degli strumenti" >&2; exit 9\n', true); }
  return d;
}

describe('la chiave che firma ogni APK', () => {
  it('è quella di sempre: con un’altra, chi ha già l’app non potrebbe aggiornarla', () => {
    assert.equal(PUBBLICA.impronta, 'ccd208f0b950dac4502377c47c5a20864b8e64035c3e593ac202b5e7197f7614'); assert.equal(PUBBLICA.firma, '513b197f1b9a6c8a8f984a8481abc647702e145ab6b946a59c51510ccdfe2d74');
    assert.equal(createHash('sha256').update(readFileSync(join(RADICE, PUBBLICA.file))).digest('hex'), PUBBLICA.impronta);
  });
  it('si apre con la password scritta in build.gradle, e il suo certificato è quello che ci si aspetta nell’APK', async () => {
    const g = legge('android/app/build.gradle'), scritta = /rootProject\.file\('([^']+)'\)\s+storePassword '([^']+)'\s+keyAlias '([^']+)'\s+keyPassword '([^']+)'/.exec(g)!; assert.deepEqual(scritta.slice(1), [PUBBLICA.file.replace('android/', ''), PUBBLICA.password, 'life-is-framed', PUBBLICA.password]);
    const server = createServer({ pfx: readFileSync(join(RADICE, PUBBLICA.file)), passphrase: scritta[2]! }, (s) => s.end()); await new Promise<void>((ok) => { server.listen(0, '127.0.0.1', ok); });
    try { const porta = (server.address() as { port: number }).port, impronta = await new Promise<string>((ok, no) => { const s: TLSSocket = connect({ port: porta, host: '127.0.0.1', rejectUnauthorized: false }, () => { ok(s.getPeerCertificate().fingerprint256); s.end(); }); s.on('error', no); }); assert.equal(impronta.replaceAll(':', '').toLowerCase(), PUBBLICA.firma); } finally { server.close(); }
  });
  it('git la porta nel repository così com’è, e continua a scartare ogni altra chiave', (t) => {
    const d = cartella(), git = (...a: string[]): string => spawnSync('git', ['-c', 'core.autocrlf=true', ...a], { cwd: d, encoding: 'utf8' }).stdout ?? ''; if (!git('--version')) { t.skip('qui git non c’è'); return; }
    for (const f of ['.gitignore', '.gitattributes', 'android/.gitignore', PUBBLICA.file]) scrive(join(d, f), readFileSync(join(RADICE, f)));
    for (const f of ['mia.jks', 'android/mia.jks', 'android/keystore/mia.jks', 'android/keystore/mia.keystore', 'android/keystore.properties', 'android/local.properties']) scrive(join(d, f), 'segreto');
    git('init', '-q'); git('add', '-A'); assert.deepEqual(git('ls-files').trim().split('\n').sort(), ['.gitattributes', '.gitignore', 'android/.gitignore', PUBBLICA.file].sort());
    assert.match(git('check-attr', 'text', '--', PUBBLICA.file), /text: unset/); assert.equal(git('hash-object', PUBBLICA.file), git('hash-object', '--no-filters', PUBBLICA.file));
  });
  it('se ne indichi una tua vale quella, dai segreti o dal file', () => {
    const d = cartella(); assert.equal(chiaveMia({}, d), ''); assert.equal(chiaveMia({ ANDROID_KEYSTORE_FILE: '' }, d), ''); assert.equal(chiaveMia({ ANDROID_KEYSTORE_FILE: '/da/qualche/parte.jks' }, d), resolve('/da/qualche/parte.jks'));
    scrive(join(d, 'keystore.properties'), 'storePassword=x\nstoreFile = ../chiavi/mia.jks\nkeyAlias=y\n'); assert.equal(chiaveMia({}, d), join(d, 'chiavi/mia.jks')); assert.equal(chiaveMia({ ANDROID_KEYSTORE_FILE: '/altra.jks' }, d), resolve('/altra.jks'));
  });
});

describe('l’APK finito', () => {
  it('va bene se nome, versione e firma sono quelli giusti', () => { assert.deepEqual(problemi(badging('1.5.0'), certificati(), '1.5.0', PUBBLICA.firma), { guai: [], firma: PUBBLICA.firma }); });
  it('dice che cosa non torna, una cosa per volta', () => {
    const guai = (b: string, c = certificati(), attesa = PUBBLICA.firma): string => problemi(b, c, '1.5.0', attesa).guai.join('\n');
    assert.match(guai(badging('1.4.0')), /la versione è 1\.4\.0 \(1004000\), in version\.json è 1\.5\.0 \(1005000\)/); assert.match(guai(badging('1.5.0', undefined, 7)), /1\.5\.0 \(7\)/); assert.match(guai(badging('1.5.0', 'com.altro')), /com\.altro/); assert.match(guai(''), /niente/);
    assert.match(guai(badging('1.5.0'), certificati(ALTRA)), /non potrebbe aggiornarla/); assert.match(guai(badging('1.5.0'), 'DOES NOT VERIFY'), /non è firmato/); assert.equal(guai(badging('1.5.0'), certificati(ALTRA), ''), '');
  });
  it('contiene le stesse pagine del sito, e il suo SHA-256 è scritto accanto', UNIX, async () => {
    const d = cartella(), sito = join(d, 'www'), f = join(d, 'Life_is_Framed.apk'), sdk = sdkFinto(join(d, 'sdk')); for (const [n, x] of Object.entries(PAGINE)) scrive(join(sito, n), x); writeFileSync(f, apk());
    const detto = await controlla(f, sdk, { mia: false, sito }), sha = createHash('sha256').update(readFileSync(f)).digest('hex'); assert.match(detto, new RegExp(`versione ${VERSIONE.replaceAll('.', '\\.')}, .* MB, 3 file identici`)); assert.match(detto, /chiave pubblica del progetto/); assert.ok(detto.endsWith(sha)); assert.equal(readFileSync(`${f}.sha256`, 'utf8'), `${sha}  Life_is_Framed.apk\n`);
    writeFileSync(f, apk({ ...PAGINE, 'index.html': 'un’altra pagina' })); await assert.rejects(controlla(f, sdk, { mia: false, sito }), /1 file del sito mancano o sono diversi: index\.html/); const { 'font/a.woff2': _, ...meno } = PAGINE; writeFileSync(f, apk(meno)); await assert.rejects(controlla(f, sdk, { mia: false, sito }), /font/);
  });
  it('un lamento di aapt2 non ferma tutto, se la riga che serve c’è; uno di apksigner sì', UNIX, async () => {
    const d = cartella(), sito = join(d, 'www'), f = join(d, 'Life_is_Framed.apk'), sdk = sdkFinto(join(d, 'sdk')), t = join(sdk, 'build-tools/36.0.0'); for (const [n, x] of Object.entries(PAGINE)) scrive(join(sito, n), x); writeFileSync(f, apk());
    scrive(join(t, 'aapt2'), '#!/bin/sh\ncat "$0.txt"; echo "error: icona" >&2; exit 1\n', true); assert.match(await controlla(f, sdk, { mia: false, sito }), /3 file identici/); scrive(join(t, 'aapt2'), '#!/bin/sh\necho "error: non è un APK" >&2; exit 1\n', true); await assert.rejects(controlla(f, sdk, { mia: false, sito }), /aapt2 si è fermato: error: non è un APK/);
    scrive(join(t, 'aapt2'), '#!/bin/sh\ncat "$0.txt"\n', true); scrive(join(t, 'apksigner'), '#!/bin/sh\necho "DOES NOT VERIFY"; exit 1\n', true); await assert.rejects(controlla(f, sdk, { mia: false, sito }), /apksigner si è fermato: DOES NOT VERIFY/);
  });
  it('si legge con gli ultimi strumenti stabili, mai con quelli di prova; senza, lo dice', UNIX, () => { const d = cartella(); assert.throws(() => strumenti(d), /mancano i build-tools/); assert.equal(strumenti(sdkFinto(d)), join(d, 'build-tools/36.0.0')); });
});

describe('il lavoro «App Android» su GitHub', () => {
  const y = legge('.github/workflows/apk.yml'), release = legge('.github/workflows/release.yml');
  it('parte a ogni push su main, a mano e con una release', () => { assert.match(y, /\non:\n {2}push:\n {4}branches: \[main\]\n {2}workflow_dispatch:\n/); assert.match(release, /uses: \.\/\.github\/workflows\/apk\.yml\n {4}with:\n {6}ref: \$\{\{ needs\.controlli\.outputs\.tag \}\}\n {4}secrets: inherit/); });
  it('lascia l’APK senza uno zip intorno, e alla release passa lo stesso file che lei si aspetta', () => {
    const passo = (nome: string): string => { const da = y.indexOf(`- name: ${nome}\n`); assert.ok(da > 0, nome); return y.slice(da, y.indexOf('\n      - ', da)); };
    assert.match(passo('APK da scaricare'), /if: \$\{\{ !inputs\.ref \}\}[\s\S]*path: dist\/Life_is_Framed\.apk\n {10}archive: false/); assert.match(passo('APK per la release'), /if: \$\{\{ inputs\.ref \}\}[\s\S]*name: app-android\n {10}path: dist\/Life_is_Framed\.apk\*/);
    assert.match(release, /download-artifact@v\d+\n {8}with:\n {10}name: app-android\n {10}path: dist\n/); assert.match(release, /gh release upload "\$TAG" dist\/Life_is_Framed\.apk dist\/Life_is_Framed\.apk\.sha256 --clobber/);
  });

  /** I comandi di un passo, così come li esegue GitHub. */
  const comandi = (nome: string): string => { const da = y.indexOf(`- name: ${nome}\n`), r = y.indexOf('run: |\n', da); assert.ok(da > 0 && r > 0, nome); return /^(?: {10}.*\n|\n)+/.exec(y.slice(r + 7))![0].replace(/^ {10}/gm, ''); };
  /** Una copia in piccolo del repository, con un Gradle e un SDK finti, dove far girare i passi uno dopo l'altro. */
  function banco(gradle: string, firma = PUBBLICA.firma): { d: string; passo: (nome: string, env?: Record<string, string>, dove?: string) => { esce: number | null; dice: string }; file: (f: string) => string } {
    const d = cartella(), tmp = join(d, 'runner'); mkdirSync(tmp); for (const f of ['scripts/controlla-apk.mjs', 'src/dati/zip.ts', 'version.json', 'package.json']) cpSync(join(RADICE, f), join(d, f)); for (const [n, x] of Object.entries(PAGINE)) scrive(join(d, 'www', n), x);
    writeFileSync(join(d, 'pronto.apk'), apk()); scrive(join(d, 'android/gradlew'), gradle); sdkFinto(join(d, 'sdk'), badging(), certificati(firma)); for (const f of ['env', 'riepilogo']) writeFileSync(join(tmp, f), ''); // gradlew senza il permesso di esecuzione, come dopo uno zip
    const letto = (): Record<string, string> => Object.fromEntries(readFileSync(join(tmp, 'env'), 'utf8').split('\n').filter(Boolean).map((r) => { const i = r.indexOf('='); return [r.slice(0, i), r.slice(i + 1)]; }));
    return { d, file: (f) => (existsSync(join(d, f)) ? readFileSync(join(d, f), 'utf8') : ''), passo: (nome, env = {}, dove = '.') => { const r = spawnSync('bash', ['-e', '-c', comandi(nome)], { cwd: join(d, dove), encoding: 'utf8', env: { PATH: process.env.PATH, HOME: d, GITHUB_ACTIONS: 'true', RUNNER_TEMP: tmp, GITHUB_ENV: join(tmp, 'env'), GITHUB_STEP_SUMMARY: join(tmp, 'riepilogo'), ANDROID_HOME: join(d, 'sdk'), ...letto(), ...env } }); return { esce: r.status, dice: `${r.stdout}${r.stderr}` }; } };
  }
  const BUONO = '#!/bin/sh\nmkdir -p app/build/outputs/apk/release && cp ../pronto.apk app/build/outputs/apk/release/app-release.apk\necho "chiave: ${ANDROID_KEYSTORE_FILE:-pubblica}"\necho "BUILD SUCCESSFUL in 1m 41s"\n';

  it('senza segreti: costruisce, controlla e mette il link nel riepilogo', UNIX, () => {
    const b = banco(BUONO); assert.deepEqual(b.passo('Chiave personale, se c\'è', { CHIAVE: '' }), { esce: 0, dice: 'Si usa la chiave pubblica del progetto.\n' }); const g = b.passo('APK', {}, 'android'); assert.equal(g.esce, 0, g.dice); assert.match(g.dice, /chiave: pubblica/); assert.equal(b.file('android/local.properties'), `sdk.dir=${join(b.d, 'sdk')}\n`);
    const c = b.passo('Controllo dell\'APK'); assert.equal(c.esce, 0, c.dice); assert.match(c.dice, /3 file identici/); assert.ok(b.file('dist/Life_is_Framed.apk.sha256').endsWith('  Life_is_Framed.apk\n')); assert.equal(b.passo('Riepilogo', { DOVE: 'https://github.com/x/y/actions/runs/1/artifacts/2' }).esce, 0); const r = b.file('runner/riepilogo'); assert.match(r, /\*\*\[Scarica Life_is_Framed\.apk\]\(https:\/\/github\.com\/x\/y\/actions\/runs\/1\/artifacts\/2\)\*\*/); assert.match(r, /```\nLife_is_Framed\.apk: versione /);
  });
  it('con una firma diversa si ferma e dice perché, senza dare la colpa a Gradle', UNIX, () => { const b = banco(BUONO, ALTRA); b.passo('APK', {}, 'android'); const c = b.passo('Controllo dell\'APK'); assert.equal(c.esce, 1); assert.match(c.dice, /::error title=APK::L'APK non va bene: la firma è (ab)+, quella del progetto è 513b/); assert.deepEqual(b.passo('Che cosa è andato storto'), { esce: 0, dice: '' }); assert.equal(b.file('runner/riepilogo'), ''); });
  it('con una chiave tua nei segreti usa quella', UNIX, () => {
    const b = banco(BUONO, ALTRA), chiave = Buffer.from('una chiave qualunque'), testo = chiave.toString('base64'); assert.equal(b.passo('Chiave personale, se c\'è', { CHIAVE: `${testo.slice(0, 10)}\r\n${testo.slice(10)}\n` }).esce, 0); assert.equal(b.file('runner/chiave.jks'), 'una chiave qualunque'); assert.match(b.passo('APK', {}, 'android').dice, /chiave: .*chiave\.jks/); const c = b.passo('Controllo dell\'APK'); assert.equal(c.esce, 0, c.dice); assert.match(c.dice, /Firmato con la tua chiave/);
  });
  it('se Gradle non riesce, il motivo arriva nella pagina del lavoro', UNIX, () => {
    const b = banco('#!/bin/sh\necho "> Task :app:processReleaseResources FAILED"\necho; echo "FAILURE: Build failed with an exception."; echo; echo "* What went wrong:"; echo "Execution failed for task \':app:processReleaseResources\'."; echo "> 100% sbagliato"; echo; echo "* Try:"; echo "> Run with --info"; echo "BUILD FAILED in 40s"; exit 1\n'); const g = b.passo('APK', {}, 'android'); assert.equal(g.esce, 1);
    const p = b.passo('Che cosa è andato storto'); assert.equal(p.esce, 0, p.dice); assert.match(p.dice, /^::error title=Gradle::Execution failed for task ':app:processReleaseResources'\.%0A> 100%25 sbagliato%0A/); assert.equal(p.dice.trim().split('\n').length, 1); assert.match(b.file('runner/riepilogo'), /## Errore nella costruzione\n```\n[\s\S]*BUILD FAILED in 40s\n```/);
    const rete = banco('#!/bin/sh\necho "Exception in thread \\"main\\" java.net.UnknownHostException: services.gradle.org"\nexit 1\n'); assert.equal(rete.passo('APK', {}, 'android').esce, 1); assert.match(rete.passo('Che cosa è andato storto').dice, /UnknownHostException/);
  });
});
