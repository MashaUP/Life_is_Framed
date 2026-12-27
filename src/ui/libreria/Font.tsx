// I caratteri: si provano con una frase propria, e se ne possono importare altri (restano sul dispositivo).
import { useRef, useState, type ReactElement } from 'react';
import { Plus } from 'lucide-react';
import { scrivi } from '../../dati/db.ts';
import type { Risorsa } from '../../nucleo/tipi.ts';
import { FONT, famigliaCss, NOMI_GRUPPI, type GruppoFont } from '../../nucleo/font.ts';
import { nuovoId } from '../../nucleo/id.ts';
import { avvisa, segnalaErrore } from '../avvisi.tsx';
import { Testo } from '../comuni.tsx';
import { attivaFont, useLibreria, type VoceDi } from '../usa.ts';
import { MenuVoce } from './voci.tsx';
import { t as tt } from '../../nucleo/lingue.ts';

const TIPI: Record<string, string> = { ttf: 'font/ttf', otf: 'font/otf', woff: 'font/woff', woff2: 'font/woff2' };
export async function importaFont(f: File): Promise<void> {
  const est = f.name.toLowerCase().split('.').pop() ?? '', mime = TIPI[est];
  if (!mime) throw new Error(`«${f.name}» non è un font: servono file TTF, OTF, WOFF o WOFF2.`);
  if (f.size > 1.5e7) throw new Error(`«${f.name}» è troppo grande (massimo 15 MB).`);
  try { await new FontFace('prova', await f.arrayBuffer()).load(); } catch { throw new Error(`Il browser non riesce a leggere «${f.name}»: il file è rovinato o protetto.`); }
  const ora = Date.now(), id = nuovoId('font'), nome = f.name.replace(/\.\w+$/, '').replace(/[-_]+/g, ' ').trim() || 'Font', r: Risorsa = { id, tipo: 'font', nome, mime, w: 0, h: 0, byte: f.size, creato: ora, scatto: '', blob: new Blob([await f.arrayBuffer()], { type: mime }) }, v: VoceDi<'font'> = { id: nuovoId('voce'), tipo: 'font', nome, creato: ora, modificato: ora, dati: { risorsa: id, chiave: `personale-${id}` } };
  await scrivi([{ t: 'risorse', metti: r }, { t: 'libreria', metti: v }]); await attivaFont(v);
}

export function CaratteriLibreria(): ReactElement {
  const miei = useLibreria('font'), [t, set] = useState('Tutto cambia in un attimo'), r = useRef<HTMLInputElement>(null), gruppi = (Object.keys(NOMI_GRUPPI) as GruppoFont[]).filter((g) => g !== 'personale');
  const scelti = async (l: File[]): Promise<void> => { let n = 0; for (const f of l) { try { await importaFont(f); n++; } catch (e) { segnalaErrore(e); } } if (n) avvisa(n === 1 ? 'Font importato: lo trovi in ogni testo' : `${n} font importati`); };
  return (
    <>
      <div className="attrezzi"><div className="cerca" style={{ maxWidth: 460 }}><Testo value={t} aria-label="Frase di prova" placeholder="Scrivi una frase per provarli" style={{ paddingLeft: 14 }} maxLength={80} onChange={(e) => set(e.target.value)} /></div><button type="button" className="p primo spinge" onClick={() => r.current?.click()}><Plus size={17} />Importa un font</button><input ref={r} type="file" multiple hidden accept=".ttf,.otf,.woff,.woff2,font/*" aria-label="File dei font" onChange={(e) => { const l = [...(e.target.files ?? [])]; e.target.value = ''; void scelti(l); }} /></div>
      {miei.length > 0 && <section className="sezione prima"><header><h2>I tuoi font</h2></header><ul className="campioni">{miei.map((v) => <li key={v.id}><span style={{ fontFamily: famigliaCss(v.dati.chiave) }}>{t || 'Era qui'}</span><span className="minuto">{v.nome}</span><MenuVoce v={v} /></li>)}</ul></section>}
      {gruppi.map((g) => { const l = FONT.filter((f) => f.gruppo === g); return l.length ? <section key={g} className="sezione"><header><h2>{NOMI_GRUPPI[g]}</h2></header><ul className="campioni">{l.map((f) => <li key={f.chiave}><span style={{ fontFamily: famigliaCss(f.chiave), fontWeight: f.peso }}>{t || 'Era qui'}</span><span className="minuto">{f.nome}{f.peso === 700 || f.peso === 600 ? ` ${tt('grassetto')}` : f.peso === 300 ? ` ${tt('sottile')}` : ''}</span></li>)}</ul></section> : null; })}
      <p className="tenue" style={{ marginTop: 30 }}>I font di serie hanno licenze libere (SIL Open Font License e Apache 2.0) e stanno dentro l’app. Quelli che importi restano sul tuo dispositivo: controlla che la loro licenza ti permetta di usarli.</p>
    </>
  );
}
