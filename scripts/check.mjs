// Controlli del repository: versioni, file di configurazione, segreti, privacy, licenze, progetto Android. Se qualcosa non va, la release si ferma.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join, relative, resolve } from 'node:path';
import { PUBBLICA } from './controlla-apk.mjs';
import { guasti } from './lingue/estrai.mjs';

const RADICE = resolve(import.meta.dirname, '..'), guai = [], legge = (f) => readFileSync(join(RADICE, f), 'utf8'), guaio = (t) => guai.push(t);
const SALTA = new Set(['node_modules', 'www', 'dist', '.git', 'build', '.gradle', 'capacitor-cordova-android-plugins']), GENERATI = ['android/app/src/main/assets', 'android/app/src/main/res/xml/config.xml', 'android/local.properties'];
const tutti = (d = RADICE) => readdirSync(d).flatMap((n) => { const p = join(d, n), r = relative(RADICE, p).replaceAll('\\', '/'); if (SALTA.has(n) || GENERATI.some((g) => r.startsWith(g))) return []; return statSync(p).isDirectory() ? tutti(p) : [r]; });
const file = tutti(), json = (f) => { try { return JSON.parse(legge(f)); } catch (e) { guaio(`${f}: JSON non valido (${e.message})`); return {}; } };

// ── Versione: comanda version.json ──
const versione = json('version.json'), v = versione.version ?? '', pkg = json('package.json'), lock = json('package-lock.json');
if (!/^\d+\.\d+\.\d+$/.test(v)) guaio(`version.json: «${v}» non è nella forma x.y.z`);
for (const [f, x] of [['package.json', pkg.version], ['package-lock.json', lock.version], ['package-lock.json, pacchetto principale', lock.packages?.['']?.version]]) if (x !== v) guaio(`${f}: la versione è ${x}, in version.json è ${v}`);
if (!/^\d{4}-\d{2}-\d{2}$/.test(versione.date ?? '')) guaio('version.json: manca la data nella forma aaaa-mm-gg');
if (!Array.isArray(versione.notes) || !versione.notes.length || versione.notes.length > 12) guaio('version.json: «notes» deve avere da 1 a 12 voci'); else for (const n of versione.notes) if (typeof n !== 'string' || !n.trim() || n.length > 300) guaio(`version.json: nota vuota o più lunga di 300 caratteri: «${String(n).slice(0, 40)}…»`);
if (existsSync(join(RADICE, 'CHANGELOG.md')) && !new RegExp(`^## ${v.replaceAll('.', '\\.')}(?:\\s|$)`, 'm').test(legge('CHANGELOG.md'))) guaio(`CHANGELOG.md: manca la sezione «## ${v}»`);

// ── Collegamenti ──
const HOST = { github: ['github.com'], discord: ['discord.gg', 'discord.com'], kofi: ['ko-fi.com'] }, OVUNQUE = ['github.com', 'discord.gg', 'discord.com', 'ko-fi.com', 'mashaup.github.io'], links = json('links.json');
if (links.schemaVersion !== 1 || !Number.isInteger(links.revision)) guaio('links.json: mancano schemaVersion 1 e revision');
for (const k of ['github', 'discord', 'kofi', 'documentation', 'changelog', 'bugs', 'ideas']) if (!links.links?.[k]) guaio(`links.json: manca «${k}»`);
for (const [k, x] of Object.entries(links.links ?? {})) { let u; try { u = new URL(x.url); } catch { guaio(`links.json: indirizzo non valido in «${k}»`); continue; } if (u.protocol !== 'https:' || !(HOST[k] ?? OVUNQUE).includes(u.hostname)) guaio(`links.json: «${k}» punta a ${u.origin}, che non è tra gli indirizzi ammessi`); if (typeof x.enabled !== 'boolean' || typeof x.label !== 'string') guaio(`links.json: «${k}» senza enabled o label`); }

// ── File che devono esserci ──
for (const f of ['README.md', 'CHANGELOG.md', 'LICENSE', 'SECURITY.md', 'docs/ARCHITECTURE.md', 'docs/TEST_PLAN.md', 'docs/RELEASE.md', '.github/ISSUE_TEMPLATE/bug.yml', '.github/ISSUE_TEMPLATE/idea.yml', '.github/workflows/ci.yml', '.github/workflows/release.yml', '.github/workflows/apk.yml', 'public/licenze.txt', 'public/font/LICENZE.txt', 'public/manifest.webmanifest', 'android/gradle/wrapper/gradle-wrapper.jar', PUBBLICA.file]) if (!existsSync(join(RADICE, f))) guaio(`Manca ${f}`);
for (const f of file) if (/\.(json|webmanifest)$/.test(f) && !['package.json', 'package-lock.json', 'version.json', 'links.json'].includes(f) && basename(f) !== 'tsconfig.json') json(f);
if (existsSync(join(RADICE, 'README.md'))) { const n = legge('README.md').split('\n').length; if (n > 220) guaio(`README.md: ${n} righe, il massimo è circa 200`); }
for (const f of file) if (f.endsWith('.md')) for (const m of legge(f).matchAll(/\]\((?!https?:|#|mailto:)([^)\s#]+)(?:#[^)]*)?\)/g)) if (!existsSync(join(RADICE, f, '..', decodeURIComponent(m[1])))) guaio(`${f}: il collegamento a «${m[1]}» non porta da nessuna parte`);

// ── Lingue: ogni testo dell'interfaccia ha le sue quattro traduzioni ──
for (const g of guasti()) guaio(`Dizionari, ${g}`);
for (const [l, n] of Object.entries(versione.translations ?? {})) if (!Array.isArray(n) || n.length !== versione.notes?.length) guaio(`version.json: le novità in «${l}» non sono tante quante in italiano`);

// ── Segreti ──
const SEGRETI = [[/-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/, 'chiave privata'], [/\bgh[pousr]_[A-Za-z0-9]{30,}/, 'token di GitHub'], [/\bgithub_pat_[A-Za-z0-9_]{30,}/, 'token di GitHub'], [/\bAIza[0-9A-Za-z_-]{30,}/, 'chiave di Google'], [/discord(?:app)?\.com\/api\/webhooks\/\d{10,}\/[\w-]{20,}/, 'webhook di Discord'], [/\bAKIA[0-9A-Z]{16}\b/, 'chiave AWS'], [/\bxox[abprs]-[\w-]{10,}/, 'token di Slack'], [/\bnpm_[A-Za-z0-9]{30,}/, 'token di npm']];
for (const f of file) {
  if (f === PUBBLICA.file) continue; // l'unica chiave che può stare qui: è pubblica di proposito (docs/ANDROID.md)
  if (/\.(jks|keystore|p12|pfx|pem)$|(^|\/)(keystore\.properties|\.env(\..+)?)$/i.test(f)) guaio(`${f}: un file con chiavi o password non può stare nel repository`);
  if (/\.(png|jpe?g|webp|woff2|onnx|lfm|jar|lifeframed|ico)$/.test(f)) continue;
  const t = legge(f); for (const [r, nome] of SEGRETI) if (r.test(t)) guaio(`${f}: sembra esserci un segreto (${nome})`);
}

// ── Privacy: l'app parla solo con sé stessa, con i due file pubblici su GitHub, con Wikidata quando si preme «Cerca» e con i due motori di testo che si accendono a mano ──
const regole = legge('vite.config.ts').match(/connect-src ([^"]+)"/)?.[1] ?? '';
if (regole.trim() !== "'self' blob: data: https://raw.githubusercontent.com https://www.wikidata.org http://localhost:11434 http://127.0.0.1:11434 https://*.workers.dev") guaio(`vite.config.ts: connect-src è cambiato («${regole}»). Se l'app deve parlare con un altro sito va scritto in SECURITY.md e deciso insieme.`);
const NOTI = /^https?:\/\/(?:ns\.adobe\.com|raw\.githubusercontent\.com|github\.com|(?:www\.)?ko-fi\.com|discord\.gg|discord\.com|www\.w3\.org|mashaup\.github\.io|localhost|127\.0\.0\.1)(?:[/:"'`$]|$)/;
// Gli esempi scritti nei campi vuoti hanno i puntini; l'indirizzo di una moodboard lo scrive chi usa l'app, e si apre solo con un clic
const ESEMPI = /^https?:\/\/(?:[^/]*…|\$\{s\.trim\()/, SOLO_QUI = { 'src/servizi/enciclopedia.ts': /^https:\/\/www\.wikidata\.org\// };
for (const f of file) if (/^(src|index\.html)/.test(f)) { const t = legge(f); for (const m of t.matchAll(/https?:\/\/[^\s"'`<>)\\]+/g)) if (!NOTI.test(m[0]) && !ESEMPI.test(m[0]) && !SOLO_QUI[f]?.test(m[0]) && !/^\s*(\/\/|\*)/.test(t.slice(t.lastIndexOf('\n', m.index) + 1, m.index + 1))) guaio(`${f}: indirizzo esterno non previsto ${m[0]}`); if (/dangerouslySetInnerHTML|\.innerHTML\s*=|\beval\(|new Function\(/.test(t)) guaio(`${f}: HTML o codice costruito da testo`); }

// ── Licenze: ogni file di altri ha un nome e una provenienza ──
const provenienza = existsSync(join(RADICE, 'docs/LICENZE.md')) ? legge('docs/LICENZE.md') : '', font = existsSync(join(RADICE, 'public/font/LICENZE.txt')) ? legge('public/font/LICENZE.txt') : '';
for (const f of file) { if (/^public\/font\/.+\.woff2$/.test(f) && !font.includes(basename(f))) guaio(`${f}: manca in public/font/LICENZE.txt`); if (/^public\/(demo|ai)\//.test(f) && !provenienza.includes(basename(f).replace(/^(maschera-)[osv]-.*/, '$1'))) guaio(`${f}: manca in docs/LICENZE.md da dove viene`); }

// ── Android ──
const manifesto = legge('android/app/src/main/AndroidManifest.xml'), PERMESSI = ['INTERNET', 'READ_EXTERNAL_STORAGE', 'WRITE_EXTERNAL_STORAGE', 'RECORD_AUDIO', 'MODIFY_AUDIO_SETTINGS', 'VIBRATE', 'POST_NOTIFICATIONS', 'RECEIVE_BOOT_COMPLETED', 'REQUEST_INSTALL_PACKAGES'];
if (!manifesto.includes('android:allowBackup="false"')) guaio('AndroidManifest.xml: allowBackup deve restare false, altrimenti Android copia foto e diario nel cloud');
for (const m of manifesto.matchAll(/uses-permission android:name="android\.permission\.(\w+)"/g)) if (!PERMESSI.includes(m[1])) guaio(`AndroidManifest.xml: permesso nuovo ${m[1]}. Va spiegato nel CHANGELOG e aggiunto qui.`);
for (const m of legge('android/app/build.gradle').matchAll(/(?:store|key)Password\s+['"]([^'"]*)/g)) if (m[1] !== PUBBLICA.password) guaio('android/app/build.gradle: c’è una password scritta nel file, e non è quella della chiave pubblica');
if (existsSync(join(RADICE, PUBBLICA.file)) && createHash('sha256').update(readFileSync(join(RADICE, PUBBLICA.file))).digest('hex') !== PUBBLICA.impronta) guaio(`${PUBBLICA.file}: non è più la chiave di sempre. Con un'altra, chi ha già l'app non potrebbe aggiornarla.`);

if (guai.length) { console.error(`${guai.length} ${guai.length === 1 ? 'problema' : 'problemi'}:\n- ${guai.join('\n- ')}`); process.exit(1); }
console.log(`Controlli superati: versione ${v}, ${file.length} file.`);
