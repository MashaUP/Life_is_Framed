// Solo nell'app Android: prepara i ricordi per il widget e per il promemoria e li consegna al telefono. Escono solo se si accendono, e mai se il diario è chiuso.
import { ascolta, prendi, tutti } from '../dati/db.ts';
import { attivi } from '../dati/progetti.ts';
import { componiLinea, titoliGiochi } from '../dati/ricordi.ts';
import { scegliGiorni } from '../modelli/ricordi-fuori.ts';
import { t } from '../nucleo/lingue.ts';
import type { Id } from '../nucleo/tipi.ts';
import { telefono, type GiornoDaRicordare } from '../servizi/telefono.ts';
import { segnalaErrore } from './avvisi.tsx';
import { preferenze, quandoPreferenze } from './usa.ts';

/** Solo i prossimi due mesi hanno la foto: riaprendo l'app si preparano i successivi. */
const CON_FOTO = 60, LARGA = 720;
async function piccola(id: Id): Promise<string> {
  const r = await prendi('risorse', id); if (!r) return ''; const b = await createImageBitmap(r.blob), k = Math.min(1, LARGA / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height); b.close();
  const u = c.toDataURL('image/jpeg', 0.74); c.width = 0; return u.slice(u.indexOf(',') + 1);
}
/** Quanti widget ci sono sulla schermata del telefono; -1 se non lo si sa ancora. */
let quanti = -1; const sentono = new Set<() => void>(); export const widgetMessi = (): number => quanti; export const quandoWidget = (f: () => void): (() => void) => { sentono.add(f); return () => { sentono.delete(f); }; };
/** Che cosa può uscire adesso: con il diario chiuso, niente. */
const fuori = (): { widget: boolean; promemoria: boolean } => { const p = preferenze(), apre = !p.diarioChiuso; return { widget: p.widget && apre, promemoria: p.promemoria && apre }; };
let giro = 0;
export async function mandaRicordi(): Promise<void> {
  if (!telefono) return; const mio = ++giro, { widget, promemoria } = fuori(), giorni: GiornoDaRicordare[] = [];
  if (widget || promemoria) {
    const [progetti, diario, ricordi, rg, giochi] = await Promise.all([tutti('progetti'), tutti('diario'), tutti('ricordi'), tutti('ricordiGioco'), tutti('giochi')]), scelti = scegliGiorni(componiLinea({ progetti: attivi(progetti), diario, ricordi, giochi: rg, titoli: titoliGiochi(giochi) }), new Date()), fine = Date.now() + CON_FOTO * 86_400_000;
    for (const x of scelti) giorni.push({ giorno: x.giorno, titolo: x.titolo, testo: x.testo, avvisa: x.avvisa, foto: widget && x.foto && new Date(x.giorno).getTime() < fine ? await piccola(x.foto).catch(() => '') : '' });
  }
  // Mentre si preparavano le foto il diario può essersi chiuso, o i dati cancellati: vale solo l'ultima richiesta
  if (mio !== giro) return;
  quanti = (await telefono.ricordi({ widget, promemoria, vuoto: t('Oggi, negli altri anni, niente di segnato'), canale: t('Ricordi'), giorni })).widget; for (const f of sentono) f();
}
let attesa: ReturnType<typeof setTimeout> | undefined;
function tra(ms: number, errore: (e: unknown) => void): void { clearTimeout(attesa); attesa = setTimeout(() => { attesa = undefined; void mandaRicordi().catch(errore); }, ms); }
/** Si rifà tutto con calma, quando le modifiche si fermano. */
export function programmaRicordi(errore: (e: unknown) => void): void { const { widget, promemoria } = fuori(); if (telefono && (widget || promemoria)) tra(6000, errore); }
export async function avviaRicordi(errore: (e: unknown) => void): Promise<void> {
  if (!telefono) return;
  // All'avvio si manda anche «tutto spento»: se i dati sono spariti mentre il widget era acceso, il telefono se ne libera
  tra(12_000, errore);
  // Accendere, spegnere, chiudere il diario, ripristinare un backup: da qualunque parte arrivi, il telefono lo sa subito
  let prima = JSON.stringify(fuori()); quandoPreferenze(() => { const ora = JSON.stringify(fuori()); if (ora !== prima) { prima = ora; tra(0, segnalaErrore); } });
  ascolta((e) => { if (e === 'diario' || e === 'ricordi' || e === 'progetti' || e === 'ricordiGioco') programmaRicordi(errore); });
  // Uscendo dall'app non si aspetta: una foto appena eliminata non deve restare sulla schermata del telefono
  const { App } = await import('@capacitor/app'); void App.addListener('pause', () => { if (attesa !== undefined) tra(0, errore); });
}
/** Prima di cancellare tutti i dati: il telefono butta subito foto e titoli che teneva per il widget e per il promemoria. */
export async function togliRicordi(): Promise<void> { giro++; clearTimeout(attesa); attesa = undefined; await telefono?.ricordi({ widget: false, promemoria: false, vuoto: '', canale: '', giorni: [] }); }
