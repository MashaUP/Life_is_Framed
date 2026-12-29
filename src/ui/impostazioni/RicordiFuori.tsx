// Impostazioni, solo nell'app Android: il widget «In questo giorno» e il promemoria. Spenti di partenza, perché mostrano cose personali a chi guarda il telefono.
import { useEffect, useState, useSyncExternalStore, type ReactElement } from 'react';
import { telefono } from '../../servizi/telefono.ts';
import { avvisa, segnalaErrore } from '../avvisi.tsx';
import { Levetta } from '../comuni.tsx';
import { mandaRicordi, quandoWidget, widgetMessi } from '../ricordi-fuori.ts';
import { cambiaPreferenze, preferenze, usePreferenze } from '../usa.ts';

export function RicordiFuori(): ReactElement {
  const p = usePreferenze(), messi = useSyncExternalStore(quandoWidget, widgetMessi), [nega, setNega] = useState(false), chiuso = !!p.diarioChiuso;
  // Entrando si conta quanti widget ci sono: può averlo messo o tolto dopo. Accendere e spegnere lo dice al telefono ricordi-fuori.ts
  useEffect(() => { if (preferenze().widget && !preferenze().diarioChiuso) void mandaRicordi().catch((e: unknown) => segnalaErrore(e)); }, []);
  const promemoria = async (si: boolean): Promise<void> => { setNega(false); try { if (si && !(await telefono!.avvisi()).si) { setNega(true); return; } cambiaPreferenze({ promemoria: si }); if (si) avvisa('Al massimo una notifica al mese, verso le dieci'); } catch (e) { segnalaErrore(e); } };
  return (
    <section><h2>In questo giorno</h2><p className="tenue">{chiuso ? 'Con il diario chiuso restano spenti: mostrerebbero fuori quello che vuoi tenere dentro.' : 'Mostrano foto e titoli a chi guarda il telefono. Per questo sono spenti finché non li accendi.'}</p>
      <Levetta nome="Sulla schermata del telefono" spiega="Un widget con la foto di questo giorno in un altro anno" attiva={p.widget && !chiuso} spenta={chiuso} cambia={(widget) => cambiaPreferenze({ widget })} />
      {p.widget && !chiuso && messi === 0 && <p className="minuto">Adesso mettilo: tieni premuto un punto vuoto della schermata del telefono, tocca Widget e cerca Life is Framed.</p>}
      <Levetta nome="Un promemoria al mese" spiega="Una notifica il giorno che ha più da raccontare: «Un anno fa, Trieste»" attiva={p.promemoria && !chiuso} spenta={chiuso} cambia={(si) => void promemoria(si)} />
      {nega && <p className="errore" role="alert">Le notifiche di Life is Framed sono spente. Si accendono nelle impostazioni del telefono, sotto App.</p>}</section>
  );
}
