// Nell'editor ogni scelta di colore offre quelli della foto e un contagocce, che legge il punto dal disegno: così funziona anche dove il browser non ne ha uno.
import { useEffect, useMemo, useState } from 'react';
import { perEditor, quandoPronta } from '../../dati/risorse.ts';
import { creaTela } from '../../disegno/tela.ts';
import { colori } from '../../immagini/tinte.ts';
import type { Id } from '../../nucleo/tipi.ts';
import type { AiutoColori } from '../comuni.tsx';
import { segnaColore } from '../usa.ts';
import type { Editore } from './stato.ts';

const gia = new Map<Id, readonly string[]>();
/** I colori principali, letti una volta sola da una copia piccola. Null finché la foto non è arrivata. */
function tinte(id: Id): readonly string[] | null {
  const prima = gia.get(id); if (prima) return prima; const img = perEditor.immagine(id); if (!img) return null;
  const k = Math.min(1, 140 / Math.max(img.width, img.height)), { tela, g } = creaTela(Math.max(1, Math.round(img.width * k)), Math.max(1, Math.round(img.height * k))); g.drawImage(img, 0, 0, tela.width, tela.height);
  try { const l = colori({ w: tela.width, h: tela.height, dati: g.getImageData(0, 0, tela.width, tela.height).data }, 6); gia.set(id, l); return l; } catch { return []; } finally { tela.width = 0; }
}
export function useAiutoColori(ed: Editore, risorsa: Id | null): AiutoColori {
  const [foto, set] = useState<readonly string[]>([]);
  useEffect(() => { if (!risorsa) { set([]); return; } const prova = (): boolean => { const l = tinte(risorsa); if (l) set(l); return !!l; }; if (prova()) return; const via = quandoPronta(() => { if (prova()) via(); }); return via; }, [risorsa]);
  return useMemo(() => ({ foto, prendi: (dopo) => { const { foglio } = ed.stato, t = ed.tavolo; if (!t) return; t.quandoColore = (c) => { t.quandoColore = null; dopo(c); segnaColore(c); if (foglio) ed.imposta({ foglio }); }; ed.usa('contagocce', { foglio: null }); } }), [ed, foto]);
}
