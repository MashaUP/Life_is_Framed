// Temi: quelli di serie e quelli creati da chi usa l'app. Un tema decide caratteri, colori, tasti, contorni e frecce dei pezzi nuovi.
import { useState, type ReactElement } from 'react';
import { Check, Copy, Pencil } from 'lucide-react';
import { metti } from '../../dati/db.ts';
import { TEMI } from '../../modelli/temi.ts';
import { nuovoId } from '../../nucleo/id.ts';
import type { FondoPrompt, StileDialogo, Tema } from '../../nucleo/tipi.ts';
import { avvisa, chiudiModulo, segnalaErrore } from '../avvisi.tsx';
import { Campo, Colori, Cursore, Finestra, Tendina, Testo } from '../comuni.tsx';
import { Anteprima, paginaContorno, paginaTema } from '../editor/anteprime.tsx';
import { ScegliFont } from '../editor/Caratteri.tsx';
import { ContornoEditor, FrecciaEditor, GlifoEditor, Sezione } from '../editor/controlli.tsx';
import { cambiaPreferenze, useLibreria, usePreferenze, type VoceDi } from '../usa.ts';
import { TesseraVoce } from './voci.tsx';

const FONDI: Record<FondoPrompt, string> = { nessuno: 'Nessuno', striscia: 'Striscia scura', pennello: 'Pennellata', nastro: 'Nastro di carta', carta: 'Carta', riquadro: 'Riquadro' };
const DIALOGHI: Record<StileDialogo, string> = { sottotitolo: 'Sottotitolo', riquadro: 'Riquadro', cinema: 'Cinema', messaggi: 'Messaggi' };

export function Temi(): ReactElement {
  const miei = useLibreria('tema'), { tema } = usePreferenze(), [m, set] = useState<VoceDi<'tema'> | null>(null);
  const nuovo = (da: Tema): void => { const id = nuovoId('tema'), ora = Date.now(), nome = `${da.nome} mio`; set({ id, tipo: 'tema', nome, creato: ora, modificato: 0, dati: { ...da, id, nome } }); }, usa = (t: Tema): void => { cambiaPreferenze({ tema: t.id }); avvisa(`I progetti nuovi useranno «${t.nome}»`); };
  return (
    <>
      <ul className="griglia-voci larghe">{TEMI.map((t) => <li key={t.id} className="tessera-voce larga"><button type="button" className="quadro" aria-pressed={tema === t.id} aria-label={`Usa il tema «${t.nome}» per i progetti nuovi`} onClick={() => usa(t)}><Anteprima chiave={`tema-l|${t.id}`} pagina={() => paginaTema(t)} lato={420} alt="" /></button><div className="sotto"><strong>{t.nome}</strong>{tema === t.id && <span className="minuto"><Check size={14} /> per i progetti nuovi</span>}<button type="button" className="p piccolo spinge" onClick={() => nuovo(t)}><Copy size={15} />Personalizza</button></div></li>)}</ul>
      <header className="testatina" style={{ marginTop: 40 }}><h2>I tuoi temi</h2></header>
      {miei.length ? <ul className="griglia-voci larghe">{miei.map((v) => <TesseraVoce key={v.id} v={v} t={v.dati} larga apri={() => set(v)} prima={[{ nome: 'Modifica', icona: <Pencil size={16} />, fai: () => set(v) }, { nome: 'Usa per i progetti nuovi', icona: <Check size={16} />, fai: () => usa(v.dati) }]} />)}</ul> : <p className="tenue">Parti da uno di quelli sopra e premi «Personalizza»: cambi caratteri, colori, tasti e contorni, e lo ritrovi in ogni progetto.</p>}
      {m && <ModuloTema v={m} chiudi={() => set(null)} />}
    </>
  );
}

function ModuloTema({ v: iniziale, chiudi }: { v: VoceDi<'tema'>; chiudi: () => void }): ReactElement {
  const [t, set] = useState(iniziale.dati), su = (x: Partial<Tema>): void => set((q) => ({ ...q, ...x })), k = JSON.stringify(t), esci = (): void => void chiudiModulo(iniziale.dati, t, chiudi);
  const salva = async (): Promise<void> => { try { await metti('libreria', { ...iniziale, nome: t.nome.trim(), dati: { ...t, nome: t.nome.trim() }, modificato: Date.now() }); chiudi(); avvisa('Tema salvato'); } catch (e) { segnalaErrore(e); } };
  return (
    <Finestra ampia titolo={iniziale.modificato ? 'Modifica il tema' : 'Nuovo tema'} nome="tema" chiudi={esci} piede={<><button type="button" className="p vuoto" onClick={esci}>Annulla</button><button type="button" className="p primo" disabled={!t.nome.trim()} onClick={() => void salva()}>Salva il tema</button></>}>
      <div className="modulo-tema">
        <div className="prova-tema"><Anteprima chiave={`t|${k}`} pagina={() => paginaTema(t)} lato={520} alt="Come si presenta il tema" /><Anteprima chiave={`c|${k}`} pagina={() => paginaContorno(t, t.contorno)} lato={230} alt="Il contorno del tema" /></div>
        <div className="colonna">
          <Campo nome="Nome"><Testo value={t.nome} maxLength={60} onChange={(e) => su({ nome: e.target.value })} /></Campo>
          <Sezione titolo="Caratteri"><p className="minuto">Nomi, azioni e dialoghi</p><ScegliFont valore={t.fontGioco} cambia={(fontGioco) => su({ fontGioco })} /><p className="minuto">Biglietti e pagine di diario</p><ScegliFont valore={t.fontDiario} cambia={(fontDiario) => su({ fontDiario })} /><p className="minuto">Titoli dei capitoli</p><ScegliFont valore={t.fontTitoli} cambia={(fontTitoli) => su({ fontTitoli })} /><div className="due"><Cursore nome="Spazio tra lettere" valore={t.spaziatura * 100} min={-5} max={30} cambia={(x) => su({ spaziatura: x / 100 })} /><Cursore nome="Rinforzo del tratto" valore={t.rinforzo} min={0} max={4} passo={0.1} cambia={(rinforzo) => su({ rinforzo })} /></div></Sezione>
          <Sezione titolo="Colori"><Colori nome="Testi sulla foto" valore={t.colore} cambia={(colore) => su({ colore })} /><Colori nome="Inchiostro sulla carta" valore={t.inchiostro} cambia={(inchiostro) => su({ inchiostro })} /><Colori nome="Accento" valore={t.accento} cambia={(accento) => su({ accento })} /><Colori nome="Fondi" valore={t.coloreFondo} cambia={(coloreFondo) => su({ coloreFondo })} /></Sezione>
          <GlifoEditor titolo="Tasti" s={t.glifo} cambia={(x) => su({ glifo: { ...t.glifo, ...x } })} />
          <Sezione titolo="Contorno" chiusa><ContornoEditor k={t.contorno} cambia={(x) => su({ contorno: { ...t.contorno, ...x } })} /></Sezione>
          <Sezione titolo="Frecce" chiusa><FrecciaEditor s={t.freccia} cambia={(x) => su({ freccia: { ...t.freccia, ...x } })} /></Sezione>
          <Sezione titolo="Fondi e dialoghi" chiusa><Campo nome="Sotto le azioni"><Tendina valore={t.fondoPrompt} voci={FONDI} cambia={(fondoPrompt) => su({ fondoPrompt })} /></Campo><Campo nome="Dialoghi"><Tendina valore={t.dialogo} voci={DIALOGHI} cambia={(dialogo) => su({ dialogo })} /></Campo></Sezione>
        </div>
      </div>
    </Finestra>
  );
}
