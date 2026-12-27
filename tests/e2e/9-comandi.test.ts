// Nessun comando finto: per ogni tipo di pezzo si muovono uno per uno cursori, tendine, levette, scelte e caselle di testo delle proprietà,
// e la scena deve cambiare. Un comando che non cambia niente va nascosto, oppure va spiegato qui sotto.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { Locator } from 'playwright-core';
import { avvia, FOTO, importa, pulita, scheda, type Prova, type Scheda } from './aiuti.ts';

let v: Prova, s: Scheda;
const P = (): Scheda['p'] => s.p, pannello = (): Locator => P().locator('aside.pannello');
/** Ciò che per sua natura non si vede sulla scena, o si vede solo con un contenuto diverso da quello di partenza. */
const GIUSTI = [/Nome del livello/, /Animazione/ /* si vede nel tempo, non in un istante */, /Larghezza \(0 = libera\)|Interlinea/ /* servono più righe */, /Direzione del movimento/];
const PEZZI: readonly [cassetto: string, nome: string][] = [['Testo', 'Scritto a mano'], ['Testo', 'Nome e descrizione'], ['Testo', 'Capitolo da cinema'], ['Dialoghi', 'Con ritratto'], ['Dialoghi', 'Cinematografico'], ['Dialoghi', 'Messaggi sul telefono'], ['Dialoghi', 'Due strade'], ['Dialoghi', 'Parlato'], ['Adesivi', 'Farfalla'], ['Disegna', 'Freccia curva'], ['Carta', 'Foglio strappato'], ['Carta', 'Elenco con caselle'], ['Carta', 'Striscia di nastro'], ['Interfaccia', 'Obiettivo'], ['Interfaccia', 'Indicatore'], ['Interfaccia', 'Mirino della fotocamera'], ['Effetti', 'Riavvolgimento'], ['Effetti', 'Pulviscolo']];

const passo = (): Promise<number> => P().evaluate(() => (window as unknown as { __lif: { ed: { stato: { passo: number } } } }).__lif.ed.stato.passo);
/** Impronta di ciò che si vede sul foglio, dopo che si è ridisegnato. */
const vista = (): Promise<string> => P().evaluate(() => new Promise<string>((si) => { requestAnimationFrame(() => requestAnimationFrame(() => { const t = document.querySelector<HTMLCanvasElement>('.tela-pagina')!, u = new Uint32Array(t.getContext('2d')!.getImageData(0, 0, t.width, t.height).data.buffer); let h = 0; for (let i = 0; i < u.length; i++) h = (Math.imul(h, 31) + u[i]!) | 0; si(`${h}`); })); }));
const annullaFino = async (n: number): Promise<void> => { for (let i = 0; i < 90 && (await passo()) > n; i++) await P().keyboard.press('Control+z'); };
const apriSezioni = async (): Promise<void> => { for (let i = 0; i < 14; i++) { const b = pannello().locator('.blocco > header > button[aria-expanded=false]').first(); if (!(await b.count())) return; await b.click(); } };
const chi = (l: Locator): Promise<string> => l.evaluate((e) => `${(e.closest('.blocco')?.querySelector('header')?.textContent ?? '').trim()} › ${e.getAttribute('aria-label') ?? (e.closest('.cursore, label, .campo')?.textContent ?? '').trim().slice(0, 50)}`);

describe('ogni comando delle proprietà fa qualcosa', { concurrency: false }, () => {
  before(async () => { v = await avvia(); s = await scheda(v, { w: 1360, h: 860 }); P().setDefaultTimeout(6000); await importa(P(), FOTO('gatto')); });
  after(async () => { await s.c.close(); await v.chiudi(); });

  for (const [cassetto, nome] of PEZZI) it(nome, async () => {
    const zero = await passo(), b = P().locator('.cassettiera').getByRole('button', { name: cassetto, exact: true }); if ((await b.getAttribute('aria-pressed')) !== 'true') await b.click();
    await P().locator('.cassetto').getByRole('button', { name: `Aggiungi «${nome}»`, exact: true }).click(); await P().waitForTimeout(200); const qui = await passo(), finti: string[] = []; let provati = 0; await apriSezioni();
    const ogni = async (quali: Locator, fai: (l: Locator, base: string) => Promise<boolean>): Promise<void> => {
      for (let i = 0, n = await quali.count(); i < n; i++) { const l = quali.nth(i); if (!(await l.isVisible()) || await l.isDisabled()) continue; const come = await chi(l); if (GIUSTI.some((r) => r.test(come))) continue; provati++; if (!(await fai(l, await vista()))) finti.push(come); await annullaFino(qui); await apriSezioni(); }
    };
    await ogni(pannello().locator('input[type=range]'), async (l, base) => { const [min, max] = await l.evaluate((e) => [Number((e as HTMLInputElement).min), Number((e as HTMLInputElement).max)] as const); for (const x of [max, min, min + (max - min) * 0.7]) { await l.fill(String(x)).catch(() => {}); if ((await vista()) !== base) return true; } return false; });
    await ogni(pannello().locator('select'), async (l, base) => { for (const x of await l.locator('option').evaluateAll((o) => o.map((q) => (q as HTMLOptionElement).value).slice(0, 8))) { await l.selectOption(x); if ((await vista()) !== base) return true; } return false; });
    await ogni(pannello().getByRole('switch'), async (l, base) => { await l.click(); return (await vista()) !== base; });
    await ogni(pannello().locator('.scelte'), async (l, base) => { for (let i = 0, n = await l.locator('button').count(); i < n; i++) { await l.locator('button').nth(i).click(); if ((await vista()) !== base) return true; } return false; });
    await ogni(pannello().locator('textarea, input.testo:not([type=number])'), async (l, base) => { await l.fill('Prova 42'); return (await vista()) !== base; });
    assert.deepEqual(finti, []); assert.ok(provati >= 2, `solo ${provati} comandi trovati`); await annullaFino(zero);
  });
  it('nessun errore nella console', () => pulita(s));
});
