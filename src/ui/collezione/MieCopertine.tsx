// Tante copertine in un colpo solo: ogni immagine propone il suo gioco, chi sceglie controlla e corregge.
import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { abbinaCopertine } from '../../dati/copertine.ts';
import { tn } from '../../nucleo/lingue.ts';
import { segnalaErrore } from '../avvisi.tsx';
import { Finestra } from '../comuni.tsx';
import type { Dati } from './comuni.tsx';
import { mettiCopertine } from './copertine.ts';

export function MieCopertine({ file, d, chiudi }: { file: readonly File[]; d: Dati; chiudi: () => void }): ReactElement {
  const [scelte, setScelte] = useState<(string | null)[]>(() => abbinaCopertine(file.map((f) => f.name), d.giochi)), [fatte, setFatte] = useState<number | null>(null), url = useMemo(() => file.map((f) => URL.createObjectURL(f)), [file]);
  useEffect(() => () => { for (const u of url) URL.revokeObjectURL(u); }, [url]);
  const coppie = file.flatMap((f, i) => { const g = d.giochi.find((x) => x.id === scelte[i]); return g ? [{ g, f }] : []; }), doppi = new Set(scelte.filter((x, i) => x && scelte.indexOf(x) !== i)), trovate = scelte.filter(Boolean).length;
  const salva = async (): Promise<void> => { setFatte(0); try { await mettiCopertine(coppie, setFatte); chiudi(); } catch (e) { segnalaErrore(e); setFatte(null); } };
  return (
    <Finestra ampia titolo="Le tue copertine" nome="copertine" chiudi={chiudi} piede={<><span className="minuto spinge-sx" role="status">{fatte !== null ? `${fatte} di ${coppie.length}` : doppi.size ? 'Due immagini vanno sullo stesso gioco: resterà l’ultima.' : ''}</span><button type="button" className="p vuoto" disabled={fatte !== null} onClick={chiudi}>Annulla</button><button type="button" className="p primo" disabled={!coppie.length || fatte !== null} onClick={() => void salva()}>{fatte !== null ? 'Un momento…' : tn(Math.max(1, coppie.length), 'Metti {1} copertina', 'Metti {1} copertine')}</button></>}>
      <div className="colonna"><p>{trovate === file.length ? tn(file.length, 'Ho trovato il gioco dal nome del file. Controlla che sia quello giusto.', 'Ho trovato i giochi dai nomi dei file. Controlla che siano quelli giusti.') : 'Per qualche immagine il nome non dice di che gioco è: sceglilo tu.'} <span className="tenue">Le immagini restano su questo dispositivo.</span></p>
        <ul className="abbinate">{file.map((f, i) => <li key={`${f.name}${i}`} className={scelte[i] ? '' : 'da-scegliere'}><img src={url[i]} alt="" /><div><span className="minuto taglia" title={f.name}>{f.name}</span><select className="testo" aria-label={`Gioco di «${f.name}»`} value={scelte[i] ?? ''} onChange={(e) => setScelte(scelte.map((x, j) => (j === i ? e.target.value || null : x)))}><option value="">Non usarla</option>{d.franchise.map((s) => <optgroup key={s.id} label={s.nome}>{d.giochi.filter((g) => g.franchiseId === s.id).sort((a, b) => a.uscita.localeCompare(b.uscita)).map((g) => <option key={g.id} value={g.id}>{g.titolo.replace(/^Life is Strange: /, '')}</option>)}</optgroup>)}</select>{d.giochi.find((g) => g.id === scelte[i])?.copertina && <span className="minuto">Prende il posto di quella che c’è.</span>}</div></li>)}</ul></div>
    </Finestra>
  );
}
