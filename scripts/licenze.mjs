// Raccoglie in public/licenze.txt le licenze di tutto ciò che viaggia con l'app. Da rilanciare quando cambiano le dipendenze: node scripts/licenze.mjs
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const RADICE = resolve(import.meta.dirname, '..'), legge = (f) => readFileSync(join(RADICE, f), 'utf8').trim(), riga = '='.repeat(78), pkg = JSON.parse(legge('package.json'));
/** Solo ciò che finisce davvero nell'app: le dipendenze, più le quattro librerie usate in costruzione che ci entrano come codice o disegni. */
const NOMI = [...Object.keys(pkg.dependencies), 'scheduler', 'libheif-js', 'lucide-react', 'onnxruntime-web'].sort();
const APACHE = readFileSync(join(RADICE, 'public/font/LICENZE.txt'), 'utf8').split('TESTO DELLA APACHE LICENSE 2.0').length > 1;
if (!APACHE) throw new Error('In public/font/LICENZE.txt manca il testo della Apache License 2.0, a cui rimanda la rete neurale.');
/** Il pacchetto npm di ONNX Runtime dichiara la licenza MIT ma non ne porta il testo: è quello del suo repository. */
const ONNX = `MIT License\n\nCopyright (c) Microsoft Corporation\n\n${legge('LICENSE').split('\n').slice(4).join('\n')}`;
const voci = NOMI.map((n) => { const d = join('node_modules', n), p = JSON.parse(legge(join(d, 'package.json'))), f = readdirSync(join(RADICE, d)).find((x) => /^licen[cs]e(\.\w+)?$/i.test(x)); if (!f && n !== 'onnxruntime-web') throw new Error(`${n}: manca il file della licenza`); return `${riga}\n${n} ${p.version} (${p.license})\n${riga}\n\n${f ? legge(join(d, f)) : ONNX}`; });

writeFileSync(join(RADICE, 'public/licenze.txt'), `LICENZE DI LIFE IS FRAMED

Codice, disegni, adesivi, carte, modelli, icone e scena 3D: MIT, © 2026 MashaUP.
Font: autori e licenze nel file font/LICENZE.txt, con i testi completi.

Reti neurali per il riconoscimento (cartella ai): girano sul dispositivo, i testi delle licenze sono in font/LICENZE.txt
  EfficientDet-Lite2 (ai/efficientdet-lite2.onnx) e MobileNet V3 EdgeTPU (ai/mobilenet-v3.onnx), degli autori di TensorFlow.
  Licenza Apache 2.0. Dalla raccolta https://github.com/google-coral/test_data, convertite in ONNX senza riaddestrarle (scripts/ai/converti.py).

Rete neurale per ritagliare il soggetto (ai/u2netp.onnx)
  U²-Net-P, di Xuebin Qin, Zichen Zhang, Chenyang Huang, Masood Dehghan, Osmar Zaiane e Martin Jagersand.
  Licenza Apache 2.0: il testo è in font/LICENZE.txt. Repository: https://github.com/xuebinqin/U-2-Net

Lettore delle foto HEIC (si scarica solo aprendo la prima)
  libheif, © Dirk Farin e struktur AG, con dentro libde265, © struktur AG e Dirk Farin. Licenza LGPL 3.0, senza modifiche, dal pacchetto libheif-js.
  Sta in un file a sé (assets/libheif-….wasm) e si può sostituire con una propria versione ricostruendo l'app: il codice è tutto su https://github.com/MashaUP/Life_is_Framed
  Codice della libreria: https://github.com/strukturag/libheif e https://github.com/strukturag/libde265. Il testo della LGPL è più sotto, quello della GPL a cui rimanda in licenze-gpl-3.txt.

Mappa del mondo (schermata Luoghi)
  Natural Earth, 1:110m, pubblico dominio. Presa dal pacchetto world-atlas di Michael Bostock (licenza ISC) e semplificata.

Foto d'esempio
  Gatto: «Chelsea», di Stéfan van der Walt, CC0.
  Caffè: di Rachel Michetti, Pikolo Espresso Bar, CC0.
  Procione: pubblico dominio, distribuita con SciPy.
  Scrivania, finestra, macchina fotografica, quaderno, giochi: scena 3D fatta per questa app (scripts/scena3d).

Life is Framed è un progetto di appassionati, non affiliato a Square Enix, Dontnod Entertainment o Deck Nine.
Non contiene immagini, loghi, musiche, font o testi presi dai giochi.

${voci.join('\n\n\n')}
`);
console.log(`public/licenze.txt: ${voci.length} librerie`);
