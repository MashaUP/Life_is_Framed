// Una riga di adesivi che c'entrano con la foto. Compare solo con il riconoscimento acceso, e tiene il suo posto fin dall'inizio: quando arriva non sposta niente.
import { useEffect, useState, type ReactElement } from 'react';
import { LoaderCircle } from 'lucide-react';
import { adesiviPer } from '../../ai/adesiviPer.ts';
import { valore } from '../../ai/guarda.ts';
import { conCose, guarda } from '../../ai/scena.ts';
import { componente } from '../../modelli/componenti.ts';
import { annota } from '../../servizi/diagnostica.ts';
import { motore } from '../occhi.ts';
import { Pezzo } from './Componenti.tsx';
import { useEditore, usePagina } from './stato.ts';

export default function PerQuestaFoto(): ReactElement | null {
  const ed = useEditore(), p = usePagina(), f = ed.fotoAttiva, id = f?.risorsa ?? null, [l, set] = useState<readonly string[] | null>(null);
  useEffect(() => {
    set(null); const chi = motore(); if (!id || !f || !chi) { set([]); return; } const c = new AbortController();
    void guarda(f, chi, () => {}, c.signal).then((a) => { if (!c.signal.aborted) set(adesiviPer(conCose(a).filter((x) => x.punti > 0.35).sort((x, y) => valore(y) - valore(x)).map((x) => x.cosa.chiave))); }).catch((e: unknown) => { if (c.signal.aborted) return; annota(e); set([]); });
    return () => c.abort();
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps -- conta solo la foto, non come è regolata
  if (!id || (l && !l.length)) return null; void p;
  return <section className="gruppo-pezzi per-questa-foto"><h3>Per questa foto</h3>{l ? <div className="pezzi in-fila">{l.flatMap((k) => { const x = componente(`adesivo:${k}`); return x ? [<Pezzo key={k} x={x} />] : []; })}</div> : <p className="tenue riga"><LoaderCircle size={16} className="gira" />Guardo la foto…</p>}</section>;
}
