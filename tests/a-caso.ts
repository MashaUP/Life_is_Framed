// Prove a caso: preme, trascina e scrive senza un piano, e controlla che niente si rompa. Con lo stesso seme ripete le stesse azioni.
//   node tests/a-caso.ts editor 7 400            nell'editor, 400 azioni
//   node tests/a-caso.ts app 7 400 telefono      nel resto dell'app, a misura di telefono
import type { Locator } from 'playwright-core';
import { progettoValido } from '../src/dati/convalida.ts';
import { avvia, ripristina, scheda, stato, vai } from './e2e/aiuti.ts';

const [area = 'editor', semeScelto = '1', quanteScelte = '400', misura = 'computer'] = process.argv.slice(2), quante = Number(quanteScelte), editor = area === 'editor';
let seme = Number(semeScelto);
const caso = (): number => { seme = (seme * 1103515245 + 12345) & 0x7fffffff; return seme / 0x7fffffff; }, uno = <T>(l: readonly T[]): T => l[Math.floor(caso() * l.length)]!;
const v = await avvia(), s = await scheda(v, misura === 'telefono' ? { w: 390, h: 844, tocco: true } : { w: 1360, h: 900 }), p = s.p;
await ripristina(p); p.setDefaultTimeout(2500); p.on('dialog', (d) => void d.accept());

/** Tutto ciò che apre finestre del sistema, esce dall'app o cancella l'archivio: qui non si tocca. */
const VIETATI = editor ? /^(Esporta|Condividi|Importa|Aggiungi foto|Scegli|Sostituisci|Metti la tua|Cerca aggiornamento|Sostieni|Apri un file|Salva come file|Selezione automatica|Chiudi l’editor|Torna|Personalizzale|Crea un tema)/ : /^(Importa|Scegli|Aggiungi foto|Metti la tua|Cambia$|Cerca aggiornamento|Sostieni|Apri un file|Salva come file|Salva tutto|Cancella tutt|Fai un backup|Ripristina|Storia dalle|Esporta|Schermate|File$|Usa il riconoscimento|Registra|Aggiungi un suono|Apri un pacchetto|Salva il file|Dalle tue foto)/;
const VIE = ['/', '/editor', '/studio', '/studio/storie', '/studio/tavole', '/studio/personaggi', '/diario', '/diario/pagine', '/diario/linea', '/diario/luoghi', '/diario/muri', '/diario/giochi', '/diario/sfide', '/libreria', '/libreria/contorni', '/libreria/atmosfere', '/libreria/modelli', '/libreria/temi', '/libreria/font', '/libreria/raccolte', '/libreria/tuoi', '/libreria/foto', '/libreria/suoni', '/libreria/moodboard', '/libreria/pacchetti', '/libreria/esportazioni', '/impara', '/assistente', '/assistente/automazioni', '/assistente/foto', '/assistente/cronologia', '/collezione', '/collezione/statistiche', '/collezione/serie', '/collezione/gioco/gioco-lis1', '/collezione/gioco/gioco-lis2', '/impostazioni', '/impostazioni/scorciatoie', '/impostazioni/dati', '/impostazioni/informazioni'];
const PAROLE = ['faro', 'Trieste', '12/2015', '29,90', '2015-10-07', '😀 é ß', 'x'.repeat(150), '<b>ciao</b>', '-5', '', '   ', 'l’ultima «volta»'];
const TASTI = ['Control+z', 'Control+z', 'Control+Shift+Z', 'Control+c', 'Control+v', 'Control+d', 'Control+a', 'Delete', 'Escape', 'Control+g', 'Control+Shift+G', 'ArrowLeft', 'ArrowDown', 'Shift+ArrowUp', 'Control+]', 'Control+[', 'v', 'b', 'e', 'l', 'm', 'q', 'p', 'n', 'w', 's', 'd', 'h', 'c', '[', ']', 'Control+l', 'Control+Shift+H', 'Control+x', 'Enter', 'o', 'o', 'Tab', 'Control+r', 'Control+0', 'Control+1', 'Control+Alt+c', 'Control+Alt+v'];

const tutti = (): Promise<{ id: string; pagine: { elementi: unknown[] }[] }[]> => p.evaluate(() => new Promise((si) => { const q = indexedDB.open('life-is-framed'); q.onsuccess = () => { const k = q.result.transaction('progetti').objectStore('progetti').getAll(); k.onsuccess = () => si(JSON.parse(JSON.stringify(k.result)) as { id: string; pagine: { elementi: unknown[] }[] }[]); }; }));
const PROGETTI = (await tutti()).map((x) => x.id), uneDi = async (l: Locator): Promise<Locator | null> => { const n = await l.count(); return n ? l.nth(Math.floor(caso() * n)) : null; }, nomeDi = async (b: Locator): Promise<string> => ((await b.getAttribute('aria-label')) ?? (await b.innerText())).trim();
const premi = async (dove: string): Promise<string> => { const b = await uneDi(p.locator(`${dove} button:visible${editor ? '' : `, ${dove} a:visible`}`)); if (!b) return ''; const nome = await nomeDi(b); if (VIETATI.test(nome) || /^https?:/.test((await b.getAttribute('href')) ?? '') || !(await b.isEnabled())) return ''; await b.click({ timeout: 900 }); return `bottone ${nome.slice(0, 50)}`; };
const cursore = async (dove: string): Promise<string> => { const b = await uneDi(p.locator(`${dove} input[type=range]:visible`)); if (!b) return ''; await b.focus({ timeout: 600 }); await p.keyboard.press(uno(['Home', 'End', 'PageUp', 'PageDown', 'ArrowRight'])); return `cursore ${await b.getAttribute('id')}`; };
const tendina = async (dove: string): Promise<string> => { const b = await uneDi(p.locator(`${dove} select:visible`)); if (!b) return ''; const n = await b.locator('option').count(); if (n) await b.selectOption({ index: Math.floor(caso() * n) }, { timeout: 600 }); return `tendina ${await b.getAttribute('aria-label')}`; };
const scrivi = async (dove: string): Promise<string> => { const b = await uneDi(p.locator(`${dove} input:not([type=file]):not([type=color]):not([type=range]):visible, ${dove} textarea:visible`)); if (!b) return ''; const t = await b.getAttribute('type'); if (t === 'checkbox' || t === 'radio') await b.click({ timeout: 500 }); else { await b.fill(t === 'date' ? uno(['2015-10-07', '2026-12-25', '']) : uno(PAROLE), { timeout: 500 }); if (caso() < 0.4) await p.keyboard.press('Enter'); } return `campo ${await b.getAttribute('aria-label')}`; };
const trascina = async (): Promise<string> => { const t = await p.locator('.tela-pagina').boundingBox(); if (!t) return ''; const q = (): [number, number] => [t.x + caso() * t.width, t.y + caso() * t.height], a = q(), b = q(), muove = caso() < 0.6; await p.mouse.move(...a); await p.mouse.down(); if (muove) await p.mouse.move(...b, { steps: 4 }); await p.mouse.up(); if (caso() < 0.12) await p.mouse.dblclick(...a); return `${muove ? 'trascina' : 'clic'} ${a.map(Math.round).join(',')} ${b.map(Math.round).join(',')}`; };
const tasto = async (l: readonly string[]): Promise<string> => { const k = uno(l); await p.keyboard.press(k); return `tasto ${k}`; };

let fatte = 0, guai = 0, ultime: string[] = [];
const guaio = (che: string): void => { guai++; console.log(`${che}\nultime azioni:\n  ${ultime.join('\n  ')}`); };
for (let i = 0; i < quante; i++) {
  if (editor ? i % 60 === 0 || !(await p.locator('.editor').count()) : i % 14 === 0 || (await p.locator('.editor').count())) {
    for (let k = 0; k < 6 && (await p.locator('dialog[open]').count()); k++) { await p.keyboard.press('Escape'); await p.waitForTimeout(60); const b = p.getByRole('button', { name: 'Butta via' }); if (await b.count()) await b.click().catch(() => {}); }
    const d = editor ? `/progetto/${uno(PROGETTI)}` : uno(VIE); await vai(p, d); if (editor) await p.waitForSelector('.tela-pagina', { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(300); ultime.push(`— ${d}`);
  }
  const dove = (await p.locator('dialog[open]').count()) ? 'dialog[open]:last-of-type' : (await p.locator('.menu').count()) ? '.menu' : editor ? '.editor' : '#contenuto', c = caso(); let che = '';
  try { che = editor ? (c < 0.3 ? await tasto(TASTI) : c < 0.62 ? await trascina() : c < 0.94 ? await premi(dove) : c < 0.98 ? await cursore(dove) : await tendina(dove)) : c < 0.62 ? await premi(dove) : c < 0.82 ? await scrivi(dove) : c < 0.86 ? await cursore(dove) : c < 0.94 ? await tendina(dove) : await tasto(['Escape', 'Tab', 'Enter', 'ArrowDown']); } catch { /* un comando coperto o sparito nel frattempo: si passa oltre */ }
  if (che) { fatte++; ultime = [...ultime, che].slice(-14); }
  try {
    if (s.errori.length) { guaio(`Errore nella pagina: ${s.errori.join(' | ')}`); s.errori.length = 0; }
    if (await p.getByText('Qualcosa si è rotto qui').count()) { guaio('Una schermata si è rotta'); await vai(p, '/'); }
    if (!editor && (await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) > 1) guaio(`La pagina sborda in ${p.url().split('#')[1]}`);
    if (editor && i % 40 === 39) { const e = (await stato(p).catch(() => null))?.elementi ?? []; if (new Set(e.map((x) => x.id)).size !== e.length) guaio('Due elementi con lo stesso id'); }
  } catch (e) {
    // Scegliendo un'altra lingua la pagina si ricarica: si aspetta che torni, e si rimette l'italiano
    if (!/context was destroyed|navigation/i.test(String(e))) throw e; await p.waitForSelector('#contenuto', { timeout: 20_000 }); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForSelector('#contenuto');
  }
}
await p.waitForTimeout(1500); // il tempo dell'ultimo salvataggio
const progetti = await tutti(), rotti = progetti.filter((x) => { const y = progettoValido(x); return !y || y.pagine.some((q, i) => q.elementi.length !== x.pagine[i]!.elementi.length); });
if (rotti.length) guaio(`Progetti non validi: ${rotti.map((x) => x.id).join(', ')}`);
console.log(`${area}, seme ${semeScelto}, ${misura}: ${fatte} azioni, ${progetti.length} progetti, ${guai ? `${guai} problemi` : 'nessun problema'}`);
await s.c.close(); await v.chiudi(); process.exit(guai ? 1 : 0); // l'archivio dell'app tiene aperto un canale tra le schede: da solo il processo non finirebbe
