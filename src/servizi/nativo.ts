// Ciò che serve solo dentro l'app Android: tasto indietro, uscita, foto arrivate dal menu «Condividi», file aperti da un'altra app, scorciatoie dell'icona.
import { Capacitor, registerPlugin, SystemBars, SystemBarsStyle, type PluginListenerHandle } from '@capacitor/core';
import { nativo } from './piattaforma.ts';
import { telefono, type AzioneTelefono } from './telefono.ts';

/** Parte nativa in android/app/src/main/java/…/CondivisePlugin.java. */
interface Condivise { prendi(): Promise<{ foto: { percorso: string; nome: string; tipo: string }[]; perse: number }>; libera(): Promise<void>; addListener(evento: 'arrivate', f: () => void): Promise<PluginListenerHandle> }

/** Mette le foto dove le cerca la schermata «condivise», la stessa usata dal sito installato, e la apre. */
async function accogli(c: Condivise): Promise<void> {
  const { foto, perse: gia } = await c.prendi(); let perse = gia;
  if (foto.length) {
    const deposito = await caches.open('lif-condivisi');
    for (const [i, f] of foto.entries()) { const r = await fetch(Capacitor.convertFileSrc(f.percorso)).catch(() => null); if (r?.ok) await deposito.put(new URL(`condiviso-${Date.now()}-${i}?nome=${encodeURIComponent(f.nome)}`, document.baseURI), new Response(await r.blob(), { headers: { 'content-type': f.tipo } })); else perse++; }
    await c.libera();
    if (perse - gia < foto.length) { location.hash = '/condivise'; dispatchEvent(new Event('foto-condivise')); } // l'evento serve se quella schermata è già aperta
  }
  if (perse) throw new Error(`${perse === 1 ? 'Una foto condivisa non si riesce a leggere: prova a importarla' : `${perse} foto condivise non si riescono a leggere: prova a importarle`} da qui.`);
}

/** Orologio e batteria si leggono su qualunque colore: chiari sullo scuro, scuri sul chiaro. Nel browser ci pensa «theme-color». */
export function coloraBarre(scuro: boolean): void { if (nativo) void SystemBars.setStyle({ style: scuro ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => { /* telefono che non lo permette */ }); }

/** Collega il tasto indietro del telefono: prima chiude finestre e pannelli, poi torna alla schermata precedente, infine esce. */
export function avviaNativo(errore: (e: unknown) => void, fai: { /** Una scorciatoia, il widget o la notifica. */ azione: (a: AzioneTelefono) => void; /** Un file .lifeframed toccato in un'altra app. */ apri: (f: File) => void }): void {
  if (!nativo) return;
  const arrivo = async (): Promise<void> => {
    const { azione } = await telefono!.azione(); if (azione) fai.azione(azione as AzioneTelefono);
    const { percorso, nome } = await telefono!.file(); if (!percorso) return;
    const r = await fetch(Capacitor.convertFileSrc(percorso)); if (!r.ok) throw new Error('Il file non si riesce a leggere: prova con «Apri un file», in Editor.');
    fai.apri(new File([await r.blob()], nome || 'file.lifeframed', { type: 'application/zip' })); await telefono!.liberaFile();
  };
  void telefono!.addListener('arrivo', () => void arrivo().catch(errore)); void arrivo().catch(errore);
  const c = registerPlugin<Condivise>('Condivise');
  void c.addListener('arrivate', () => void accogli(c).catch(errore)); void accogli(c).catch(errore);
  void import('@capacitor/app').then(({ App }) => {
    void App.addListener('backButton', ({ canGoBack }) => {
      const e = new CustomEvent('indietro', { cancelable: true }); // chi ha qualcosa da chiudere lo ferma
      if (!document.dispatchEvent(e)) return;
      const d = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1) /* l'ultima aperta sta sopra */; if (d) { d.dispatchEvent(new Event('cancel', { cancelable: true })); return; }
      if (document.querySelector('.menu')) { document.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); return; }
      if (location.hash && location.hash !== '#/' && canGoBack) history.back(); else if (location.hash && location.hash !== '#/') location.hash = '#/'; else void App.exitApp();
    });
    // Con il gesto «indietro» Android fa vedere dove si torna, prima di tornarci. Può farlo solo quando tocca a lui: nella Home, senza niente di aperto sopra. Altrove comanda l'app, come sempre
    let nostro = true, attesa = 0; const guarda = (): void => { cancelAnimationFrame(attesa); attesa = requestAnimationFrame(() => { const si = !(!location.hash || location.hash === '#/') || !!document.querySelector('dialog[open], .menu, .assistente, .guida-nuvola'); if (si !== nostro) { nostro = si; void App.toggleBackButtonHandler({ enabled: si }).catch(() => { /* telefono vecchio: resta tutto com'era */ }); } }); };
    guarda(); addEventListener('hashchange', guarda); new MutationObserver(guarda).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['open'] });
  });
}
