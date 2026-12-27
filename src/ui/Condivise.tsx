// Foto arrivate dal menu «Condividi» del telefono (solo app installata): si importano e si apre l'editor.
import { useEffect, useState, type ReactElement } from 'react';
import { segnalaErrore } from './avvisi.tsx';
import { Attesa, Invito, leggiFoto } from './comuni.tsx';
import { daFoto } from './nuovi.ts';
import { vai } from './percorso.ts';

export function Condivise(): ReactElement {
  const [vuoto, set] = useState(false), [volta, setVolta] = useState(0);
  useEffect(() => { const f = (): void => { set(false); setVolta((n) => n + 1); }; addEventListener('foto-condivise', f); return () => removeEventListener('foto-condivise', f); }, []);
  useEffect(() => {
    void (async () => {
      const c = await caches.open('lif-condivisi'), f: File[] = [];
      for (const r of await c.keys()) { const x = await c.match(r); if (x) { const b = await x.blob(); f.push(new File([b], new URL(r.url).searchParams.get('nome') ?? 'Foto', { type: b.type })); } await c.delete(r); }
      // Anche se nel frattempo si è cambiata pagina: qualcuno le ha mandate qui, non devono perdersi
      const v = await leggiFoto(f); if (v.length) await daFoto(v); else set(true);
    })().catch((e: unknown) => { segnalaErrore(e); set(true); });
  }, [volta]);
  return vuoto ? <Invito disegno="istantanea" titolo="Nessuna foto da importare" azioni={<button type="button" className="p primo" onClick={() => vai('/')}>Vai alla Home</button>} /> : <Attesa testo="Importo le foto…" />;
}
