// Lo schermo resta acceso mentre si guarda una storia o si prepara un video. Si chiede al browser e si rilascia appena non serve più; dove non si può, si va avanti lo stesso.
let quanti = 0, blocco: WakeLockSentinel | null = null, chiede = false;
export const puoRestareAcceso = (): boolean => typeof navigator !== 'undefined' && 'wakeLock' in navigator;
async function prendi(): Promise<void> {
  if (blocco || chiede || !quanti || !puoRestareAcceso() || document.visibilityState !== 'visible') return; chiede = true;
  try { const b = await navigator.wakeLock.request('screen'); if (!quanti) { void b.release().catch(() => {}); return; } blocco = b; b.addEventListener('release', () => { if (blocco === b) blocco = null; }); } catch { /* batteria scarica o permesso negato */ } finally { chiede = false; }
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { void prendi(); }); // il sistema lo toglie quando l'app va dietro: al ritorno si richiede
/** Restituisce come rilasciarlo. Più richieste insieme valgono finché ne resta una. */
export function tieniAcceso(): () => void { quanti++; void prendi(); let fatto = false; return () => { if (fatto) return; fatto = true; if (--quanti === 0) { const b = blocco; blocco = null; void b?.release().catch(() => {}); } }; }
