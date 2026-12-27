// Più dispositivi attraverso una cartella: due profili separati del browser fanno da due computer, e la prova fa da servizio che copia i file dall'uno all'altro.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { Page } from 'playwright-core';
import { avvia, finche, FOTO, importa, MOTORE, pulita, scheda, stato, tabella, vai, type Prova, type Scheda } from './aiuti.ts';

type Lib = { showDirectoryPicker: () => Promise<FileSystemDirectoryHandle> };
type Cartella = FileSystemDirectoryHandle & { entries: () => AsyncIterable<[string, FileSystemHandle]> };
let v: Prova; before(async () => { v = await avvia(); }); after(() => v?.chiudi());
/** Al posto della finestra del sistema: una cartella privata del profilo, con gli stessi comandi di una vera. */
async function computer(): Promise<Scheda> { const s = await scheda(v); await s.c.addInitScript(() => { (window as unknown as Lib).showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Documenti', { create: true }); }); await s.p.reload(); await s.p.waitForSelector('#contenuto'); return s; }
const leggi = (p: Page): Promise<Record<string, string>> => p.evaluate(async () => {
  const r: Record<string, string> = {}, giro = async (d: Cartella, via: string): Promise<void> => { for await (const [n, h] of d.entries()) { if (h.kind === 'directory') await giro(h as Cartella, `${via}${n}/`); else { const b = new Uint8Array(await (await (h as FileSystemFileHandle).getFile()).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); r[via + n] = btoa(s); } } };
  await giro((await (await navigator.storage.getDirectory()).getDirectoryHandle('Documenti', { create: true })) as Cartella, ''); return r;
});
const scrivi = (p: Page, f: Record<string, string>): Promise<void> => p.evaluate(async (f) => { const base = await (await navigator.storage.getDirectory()).getDirectoryHandle('Documenti', { create: true }); for (const [via, b] of Object.entries(f)) { const l = via.split('/'); let d = base; for (const x of l.slice(0, -1)) d = await d.getDirectoryHandle(x, { create: true }); const w = await (await d.getFileHandle(l.at(-1)!, { create: true })).createWritable(); await w.write(Uint8Array.from(atob(b), (c) => c.charCodeAt(0))); await w.close(); } }, f);
/** Porta i file dall'uno all'altro, come farebbe Drive. Ognuno scrive solo il suo: si copia tutto e basta. */
const porta = async (da: Page, a: Page, togli: (nome: string) => boolean = () => false): Promise<void> => { const f = await leggi(da); await scrivi(a, Object.fromEntries(Object.entries(f).filter(([n]) => !togli(n)))); };
const fermo = async (p: Page): Promise<void> => { await p.waitForTimeout(250); await finche(() => p.getByRole('button', { name: 'Aggiorna adesso' }).isEnabled(), Boolean, 'il giro finisce'); await p.waitForTimeout(150); };
const collega = async (p: Page): Promise<string> => { await vai(p, '/impostazioni/dati'); await p.getByRole('button', { name: 'Scegli la cartella' }).click(); const d = p.locator('dialog[open]'); await d.waitFor(); const t = (await d.textContent())!; await d.getByRole('button', { name: /Unisci|Usa questa cartella/ }).click(); await p.getByText(/^Cartella «/).waitFor({ timeout: 20_000 }); await fermo(p); return t; };
const aggiorna = async (p: Page): Promise<void> => { await vai(p, '/impostazioni/dati'); await p.getByRole('button', { name: 'Aggiorna adesso' }).click(); await fermo(p); };
interface Riga { id: string; titolo: string; pagine: { elementi: { tipo: string }[] }[] }
const progetti = (p: Page): Promise<Riga[]> => tabella<Riga>(p, 'progetti');
const intitola = async (p: Page, id: string, titolo: string): Promise<void> => { await vai(p, `/progetto/${id}`); await p.waitForSelector('.tela-pagina'); await p.waitForTimeout(400); await p.getByLabel('Titolo del progetto').fill(titolo); await p.keyboard.press('Tab'); await finche(() => stato(p), (x) => x.titolo === titolo && x.salvataggio === 'salvato', 'il titolo salvato'); await vai(p, '/'); await p.waitForTimeout(400); };

describe('più dispositivi con una cartella', { skip: MOTORE === 'chromium' || MOTORE === 'edge' ? false : 'solo Chrome ed Edge danno le cartelle ai siti' }, () => {
  it('ciò che si fa su un computer si ritrova sull’altro; vince la versione più recente e quella di prima resta', async () => {
    const a = await computer(), b = await computer(); await importa(a.p, FOTO('procione')); await finche(() => stato(a.p), (x) => x.salvataggio === 'salvato', 'il salvataggio'); const id = (await progetti(a.p))[0]!.id; await intitola(a.p, id, 'Il procione');
    assert.match(await collega(a.p), /senza password/, 'dice che cosa finisce nella cartella'); const file = Object.keys(await leggi(a.p)); assert.equal(file.filter((x) => /\/dispositivi\/disp-[\w-]+\.json$/.test(x)).length, 1); assert.ok(file.some((x) => /\/risorse\/foto-/.test(x))); assert.ok(file.some((x) => x.endsWith('LEGGIMI.txt')));
    await porta(a.p, b.p); assert.match(await collega(b.p), /c’è già/, 'dice chi c’è'); assert.deepEqual((await progetti(b.p)).map((x) => x.titolo), ['Il procione']); assert.ok((await tabella<{ tipo: string }>(b.p, 'risorse')).some((r) => r.tipo === 'foto'), 'con la sua foto');
    await intitola(b.p, id, 'Il procione del secondo'); await aggiorna(b.p); await porta(b.p, a.p); await aggiorna(a.p); assert.equal((await progetti(a.p))[0]!.titolo, 'Il procione del secondo');
    // Cambiato di qua e di là senza parlarsi
    await intitola(a.p, id, 'Versione di A'); await b.p.waitForTimeout(60); await intitola(b.p, id, 'Versione di B'); await aggiorna(b.p); await porta(b.p, a.p); await aggiorna(a.p); assert.equal((await progetti(a.p))[0]!.titolo, 'Versione di B'); assert.ok((await tabella<{ progetto: Riga }>(a.p, 'versioni')).some((x) => x.progetto.titolo === 'Versione di A'), 'quella di A è tra le versioni precedenti');
    pulita(a); pulita(b); await a.c.close(); await b.c.close();
  });

  it('ciò che si elimina altrove si propone, non sparisce da solo; e non torna indietro', async () => {
    const a = await computer(), b = await computer(); for (const n of ['procione', 'gatto']) { await importa(a.p, FOTO(n)); await finche(() => stato(a.p), (x) => x.salvataggio === 'salvato', 'il salvataggio'); const id = (await a.p.evaluate(() => location.hash)).split('/')[2]!.split('?')[0]!; await intitola(a.p, id, `Progetto ${n}`); }
    await collega(a.p); await porta(a.p, b.p); await collega(b.p); assert.equal((await progetti(b.p)).length, 2); await porta(b.p, a.p);
    await vai(a.p, '/'); await a.p.getByRole('button', { name: 'Azioni su «Progetto gatto»' }).first().click(); await a.p.getByRole('menuitem', { name: 'Elimina' }).click(); await a.p.locator('dialog[open]').getByRole('button', { name: 'Elimina', exact: true }).click(); await finche(() => progetti(a.p), (l) => l.length === 1, 'eliminato di qua');
    await aggiorna(a.p); assert.equal((await progetti(a.p)).length, 1, 'il file di B non lo riporta'); await porta(a.p, b.p); await aggiorna(b.p); assert.equal((await progetti(b.p)).length, 2, 'di là c’è ancora'); await b.p.getByText('Una cosa eliminata su un altro dispositivo').waitFor();
    await b.p.getByRole('button', { name: 'Elimina anche qui' }).click(); await b.p.locator('dialog[open]').getByRole('button', { name: 'Elimina', exact: true }).click(); await finche(() => progetti(b.p), (l) => l.length === 1, 'eliminato anche di là'); pulita(a); pulita(b); await a.c.close(); await b.c.close();
  });

  it('un file a metà si salta, una foto ancora in viaggio si aspetta', async () => {
    const a = await computer(), b = await computer(); await importa(a.p, FOTO('procione')); await finche(() => stato(a.p), (x) => x.salvataggio === 'salvato', 'il salvataggio'); await vai(a.p, '/'); await collega(a.p);
    await porta(a.p, b.p, (n) => /\/risorse\/foto-/.test(n)); await collega(b.p); assert.equal((await progetti(b.p)).length, 0, 'senza la foto il progetto non entra'); await porta(a.p, b.p); await aggiorna(b.p); assert.equal((await progetti(b.p)).length, 1, 'arrivata la foto, entra');
    const f = await leggi(a.p), n = Object.keys(f).find((x) => x.includes('/dispositivi/'))!; await scrivi(b.p, { [n]: f[n]!.slice(0, Math.floor(f[n]!.length / 8) * 4) }); await aggiorna(b.p); assert.equal((await progetti(b.p)).length, 1); assert.equal(await b.p.getByText(/^Non è andata/).count(), 0); pulita(b); await a.c.close(); await b.c.close();
  });
});
