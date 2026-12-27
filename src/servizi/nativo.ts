// Ciò che serve solo dentro l'app Android: tasto indietro, uscita, foto arrivate dal menu «Condividi».
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { nativo } from './piattaforma.ts';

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

/** Collega il tasto indietro del telefono: prima chiude finestre e pannelli, poi torna alla schermata precedente, infine esce. */
export function avviaNativo(errore: (e: unknown) => void): void {
  if (!nativo) return;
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
  });
}
