// Scrive docs/LIBRERIA.md leggendo il codice: pezzi, azioni, contorni, atmosfere, temi, modelli, formati, scorciatoie. Così il documento non invecchia.
// Uso: node scripts/catalogo.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { AZIONI, NOMI_LINGUE } from '../src/modelli/azioni.ts';
import { COMPONENTI, NOMI_COMPONENTI } from '../src/modelli/componenti.ts';
import { DISEGNI, NOMI_CATEGORIE_DISEGNI } from '../src/modelli/disegni.ts';
import { MODELLI, NOMI_GRUPPI_MODELLI } from '../src/modelli/modelli.ts';
import { PRESET } from '../src/modelli/preset.ts';
import { PROFILI } from '../src/modelli/profili.ts';
import { TEMI } from '../src/modelli/temi.ts';
import { FONT } from '../src/nucleo/font.ts';

const RADICE = resolve(import.meta.dirname, '..'), legge = (f) => readFileSync(join(RADICE, f), 'utf8'), o = [], r = (...x) => o.push(...x), font = (k) => FONT.find((f) => f.chiave === k)?.nome ?? k;
const contorni = [...legge('src/ui/editor/controlli.tsx').match(/CONTORNI_PRONTI[\s\S]*?\n\];/)[0].matchAll(/nome: '([^']+)'/g)].map((m) => m[1]);
const comandi = [...legge('src/ui/editor/scorciatoie.ts').matchAll(/id: '[^']+', nome: (?:tt\()?'([^'¦]+)(?:¦[^']*)?'\)?, gruppo: '([^']+)', tasti: (?:'([^']*)'|"([^"]*)")/g)].map((m) => ({ nome: m[1], gruppo: m[2], tasti: m[3] ?? m[4] })), strumenti = [...legge('src/ui/editor/scorciatoie.ts').matchAll(/\bs\('[^']+', '([^']+)', '([^']+)'\)/g)].map((m) => ({ nome: m[1], gruppo: 'Strumenti', tasti: m[2] }));

r('# Pezzi, atmosfere, temi e modelli', '', '> Scritto da `node scripts/catalogo.mjs` leggendo il codice. Non si modifica a mano.', '');
r(`La Libreria ha **${COMPONENTI.length} pezzi**, ${contorni.length} contorni, ${PRESET.length} atmosfere, ${TEMI.length} temi, ${MODELLI.length} modelli e ${FONT.length} font. Tutto è disegnato dal codice dell'app: nessuna immagine viene da un gioco.`, '');
r('Ogni pezzo diventa un elemento normale della scena: si sposta, si ruota, si ridimensiona, si cambia di colore e di testo. Si definisce in `src/modelli/componenti.ts` con una riga: chiave, nome, gruppo e una funzione che crea gli elementi a partire dal tema.', '');
r('## Pezzi', '', '| Gruppo | Quanti | Quali |', '| --- | ---: | --- |');
for (const [g, nome] of Object.entries(NOMI_COMPONENTI)) { const l = COMPONENTI.filter((c) => c.gruppo === g); r(`| ${nome} | ${l.length} | ${g === 'azioni' ? 'Tutte le azioni qui sotto, più croce da 2, 3 e 4, elenco, arco intorno al mouse, riga, tastiera' : g === 'adesivi' ? 'I disegni qui sotto' : l.map((c) => c.nome).join(', ')} |`); }
r('', '### Adesivi e disegni', '', 'Tracciati originali in `src/modelli/disegni.ts`, ridisegnati ogni volta con un tratto a mano: spessore, tremolio e colore si cambiano.', '');
const perCat = new Map(); for (const [k, d] of Object.entries(DISEGNI)) { const c = d.categoria ?? 'altro'; perCat.set(c, [...(perCat.get(c) ?? []), d.nome ?? k]); }
for (const [c, l] of perCat) r(`- **${NOMI_CATEGORIE_DISEGNI[c] ?? c}** (${l.length}): ${l.join(', ')}`);
r('', '### Azioni', '', `${AZIONI.length} azioni, ognuna in ${Object.keys(NOMI_LINGUE).length} lingue (${Object.values(NOMI_LINGUE).join(', ').toLowerCase()}). Sono suggerimenti per comporre le scene, non l'elenco dei comandi di un gioco. Se ne possono scrivere altre a mano.`, '', AZIONI.map((a) => a.testi.it).join(', ') + '.', '');
r('## Contorni', '', `Seguono la sagoma vera della selezione: ${contorni.join(', ')}. Di ognuno si cambiano colore, spessore, distanza dalla sagoma, opacità, bagliore, sfocatura, tremolio, levigatura, velo interno, animazione e velocità.`, '');
r('## Atmosfere', '', 'Regolazioni della foto, mai distruttive: l\'originale resta intatto. Definite in `src/modelli/preset.ts`.', '', '| Nome | Effetto | Valori |', '| --- | --- | --- |', ...PRESET.map((p) => `| ${p.nome} | ${p.descrizione} | ${Object.entries(p.valori).map(([k, v]) => `${k} ${v}`).join(', ') || 'nessuno'} |`), '');
r('## Temi', '', 'Un tema decide caratteri, colori, tasti, contorni e fondi dei pezzi nuovi, e si può applicare a tutta la pagina. Se ne creano altri dalla Libreria, si esportano e si importano come file. Definiti in `src/modelli/temi.ts`.', '', '| Nome | In gioco | A mano | Titoli | Contorno | Dialogo |', '| --- | --- | --- | --- | --- | --- |', ...TEMI.map((t) => `| ${t.nome} | ${font(t.fontGioco)} | ${font(t.fontDiario)} | ${font(t.fontTitoli)} | ${t.contorno.stile} | ${t.dialogo} |`), '');
r('## Modelli', '', 'Composizioni già pronte in `src/modelli/modelli.ts`: si scelgono le foto e si parte. Qualunque progetto si può salvare come modello proprio.', '');
for (const [g, nome] of Object.entries(NOMI_GRUPPI_MODELLI)) { const l = MODELLI.filter((m) => m.gruppo === g); if (l.length) r(`**${nome}** (${l.length})`, '', ...l.map((m) => `- ${m.nome}: ${m.descrizione}`), ''); }
r('## Formati di esportazione', '', 'Definiti in `src/modelli/profili.ts`; se ne salvano altri dalla finestra «Esporta».', '', '| Nome | Pixel |', '| --- | --- |', ...PROFILI.map((p) => `| ${p.nome} | ${p.w ? `${p.w} × ${p.h}` : 'quelli della foto, almeno 1080 sul lato corto'} |`), '');
r('## Font', '', 'Autori e licenze in [public/font/LICENZE.txt](../public/font/LICENZE.txt). Se ne possono importare altri (TTF, OTF, WOFF, WOFF2): restano sul dispositivo.', '', FONT.map((f) => f.nome).join(', ') + '.', '');
r('## Scorciatoie da tastiera', '', 'Si cambiano in Impostazioni › Scorciatoie. Su Mac, Cmd al posto di Ctrl.', '', '| Gruppo | Comandi |', '| --- | --- |');
for (const g of ['Modifica', 'Strumenti', 'Vista', 'Elementi']) r(`| ${g} | ${[...strumenti, ...comandi].filter((c) => c.gruppo === g).map((c) => `${c.nome} \`${c.tasti}\``).join(', ')} |`);
r(''); writeFileSync(join(RADICE, 'docs/LIBRERIA.md'), o.join('\n')); console.log(`docs/LIBRERIA.md: ${o.join('\n').split('\n').length} righe`);
