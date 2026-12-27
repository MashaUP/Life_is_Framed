// Installazione della PWA: il browser avvisa quando si può fare, e qui si tiene da parte l'invito fino a quando serve.
interface EventoInstalla extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }
let invito: EventoInstalla | null = null;
const sentono = new Set<() => void>();
const emetti = (): void => { for (const f of sentono) f(); };
if (typeof window !== 'undefined') {
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); invito = e as EventoInstalla; emetti(); });
  addEventListener('appinstalled', () => { invito = null; emetti(); });
}
export const siPuoInstallare = (): boolean => !!invito;
export const quandoCambiaInstalla = (f: () => void): (() => void) => { sentono.add(f); return () => { sentono.delete(f); }; };
export async function installa(): Promise<boolean> { const e = invito; if (!e) return false; await e.prompt(); const r = await e.userChoice; if (r.outcome === 'accepted') invito = null; emetti(); return r.outcome === 'accepted'; }
