// Il carattere si sceglie vedendolo: la propria frase scritta in ognuno. I file si caricano man mano che si scorre; quelli preferiti stanno in cima.
import { createContext, useContext, useEffect, useState, type ReactElement } from 'react';
import { ChevronDown, Heart } from 'lucide-react';
import { famigliaCss, font, NOMI_GRUPPI, tuttiIFont, type GruppoFont, type VoceFont } from '../../nucleo/font.ts';
import { t } from '../../nucleo/lingue.ts';
import { Campo, Cerca, Finestra } from '../comuni.tsx';
import { alternaPreferito, usePreferenze } from '../usa.ts';
import { useVicino } from './anteprime.tsx';

/** Ciò che c'è scritto nell'elemento scelto: i caratteri si provano con le proprie parole. */
export const CtxFrase = createContext('');

const PER_FONT = 'font:', peso = (f: VoceFont): string => (f.peso === 700 || f.peso === 600 ? ` ${t('grassetto')}` : f.peso === 300 ? ` ${t('sottile')}` : '');

export function ScegliFont({ valore, cambia }: { valore: string; cambia: (v: string) => void }): ReactElement {
  const [apre, set] = useState(false), frase = useContext(CtxFrase), f = font(valore);
  return <Campo nome="Carattere"><button type="button" className="p scegli-font" aria-haspopup="dialog" style={{ fontFamily: famigliaCss(valore) }} onClick={() => set(true)}><span className="taglia">{f.nome}{peso(f)}</span><ChevronDown size={16} className="spinge" /></button>{apre && <Elenco valore={valore} frase={frase} cambia={cambia} chiudi={() => set(false)} />}</Campo>;
}

function Elenco({ valore, frase, cambia, chiudi }: { valore: string; frase: string; cambia: (v: string) => void; chiudi: () => void }): ReactElement {
  const { preferiti } = usePreferenze(), [cerca, setCerca] = useState(''), prova = frase.replace(/\s+/g, ' ').trim().slice(0, 60) || t('Questa volta è diverso'), tutti = tuttiIFont(), q = cerca.trim().toLowerCase(), vale = (f: VoceFont): boolean => !q || `${f.nome} ${NOMI_GRUPPI[f.gruppo]}`.toLowerCase().includes(q), miei = tutti.filter((f) => preferiti.includes(PER_FONT + f.chiave) && vale(f));
  const uno = (f: VoceFont, dove = ''): ReactElement => <Voce key={dove + f.chiave} f={f} prova={prova} scelto={valore === f.chiave} amato={preferiti.includes(PER_FONT + f.chiave)} usa={() => { cambia(f.chiave); chiudi(); }} />, gruppi = (Object.keys(NOMI_GRUPPI) as GruppoFont[]).map((g) => ({ g, l: tutti.filter((f) => f.gruppo === g && vale(f)) })).filter((x) => x.l.length);
  return (
    <Finestra titolo="Scegli il carattere" nome="caratteri" chiudi={chiudi}>
      <div className="caratteri"><div className="cerca-ferma"><Cerca valore={cerca} cambia={setCerca} segnaposto="Cerca per nome o per tipo" /></div>
        {miei.length > 0 && <section><h3 className="titoletto">Preferiti</h3><ul>{miei.map((f) => uno(f, 'p'))}</ul></section>}
        {gruppi.map(({ g, l }) => <section key={g}><h3 className="titoletto">{NOMI_GRUPPI[g]}</h3><ul>{l.map((f) => uno(f))}</ul></section>)}
        {!gruppi.length && <p className="tenue">Niente con «{cerca}».</p>}
      </div>
    </Finestra>
  );
}
function Voce({ f, prova, scelto, amato, usa }: { f: VoceFont; prova: string; scelto: boolean; amato: boolean; usa: () => void }): ReactElement {
  const [r, vicino] = useVicino<HTMLLIElement>(), [pronto, set] = useState(false);
  useEffect(() => { if (!vicino) return; let vivo = true; void document.fonts.load(`24px "${f.famiglia}"`, 'Aàè').catch(() => []).then(() => { if (vivo) set(true); }); return () => { vivo = false; }; }, [vicino, f.famiglia]);
  return <li ref={r}><button type="button" className="carattere" aria-pressed={scelto} data-primo={scelto || undefined} onClick={usa}><span className="prova-font" style={pronto ? { fontFamily: famigliaCss(f.chiave) } : { opacity: 0.4 }}>{prova}</span><span className="minuto">{f.nome}{peso(f)}</span></button><button type="button" className="pi mini" aria-pressed={amato} aria-label={amato ? t('Togli «{1}» dai preferiti', f.nome) : t('Metti «{1}» nei preferiti', f.nome)} onClick={() => alternaPreferito(PER_FONT + f.chiave)}><Heart size={16} fill={amato ? 'currentColor' : 'none'} /></button></li>;
}
