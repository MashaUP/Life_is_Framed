// Calcola i suoni dell'app in un filo a parte: una musica sono centinaia di note, e la pagina non deve aspettarle.
import { suonoPronto } from './sintesi.ts';

self.onmessage = (e: MessageEvent<{ id: number; chiave: string; seme: number }>) => { const { id, chiave, seme } = e.data, o = suonoPronto(chiave)?.fai(seme); if (o) (self as unknown as Worker).postMessage({ id, ...o }, [o.s.buffer, o.d.buffer]); else postMessage({ id }); };
