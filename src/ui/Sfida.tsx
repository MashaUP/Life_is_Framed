// Una sfida in due, con un file: si manda la stessa foto a un amico, ognuno fa la sua scena, poi si guardano una accanto all'altra. Nessun server: vanno e vengono solo file.
import { useState, type ReactElement } from 'react';
import { Download, Share2 } from 'lucide-react';
import { backupProgetto, nomeFile } from '../dati/backup.ts';
import { tutti } from '../dati/db.ts';
import { salvaTela } from '../dati/risorse.ts';
import { rendiPagina, scalaOriginale } from '../esporta/rendi.ts';
import { compagni, duePerUna, invito, scenaDa, type Lato } from '../modelli/sfida.ts';
import { nuovoId } from '../nucleo/id.ts';
import { t } from '../nucleo/lingue.ts';
import type { Pagina, Progetto, Sfida } from '../nucleo/tipi.ts';
import { temaDi } from '../nucleo/valori.ts';
import { VERSIONE } from '../servizi/aggiornamenti.ts';
import { condividiFile, puoCondividere, salvaFile } from '../servizi/salva.ts';
import { avvisa, conferma, segnalaErrore } from './avvisi.tsx';
import { Campo, Finestra, Testo } from './comuni.tsx';
import { crea } from './nuovi.ts';
import { vai } from './percorso.ts';
import { cambiaPreferenze, preferenze, temi } from './usa.ts';

/** Una scena ferma, com'è adesso. */
async function ferma(p: Progetto): Promise<Lato> {
  const q = p.pagine[0]!, k = Math.min(scalaOriginale(q), 2400 / Math.max(q.w, q.h)), { tela, mancano } = await rendiPagina(q, { w: Math.round(q.w * k), h: Math.round(q.h * k), adatta: 'contieni', colore: '#0e1428' });
  try { if (mancano.length) throw new Error('Una foto di questa scena non è più su questo dispositivo.'); return { risorsa: (await salvaTela(tela, 'istantanea', p.titolo, 'image/jpeg')).id, w: tela.width, h: tela.height, nome: p.sfida?.chi || p.titolo }; } finally { tela.width = 0; }
}
/** Mette le due scene su una pagina nuova. A sinistra la propria. */
export async function confrontaSfida(a: Progetto, b: Progetto): Promise<void> {
  const [mia, sua] = a.sfida?.ruolo === 'risposta' ? [b, a] : [a, b]; avvisa('Metto le due scene una accanto all’altra…', { chiave: 'sfida' });
  try { const p = duePerUna(temaDi(mia.tema, temi()), await ferma(mia), await ferma(sua)); await crea('scena', [p], { titolo: t('La stessa foto: {1} e {2}', mia.sfida?.chi || t('io'), sua.sfida?.chi || t('l’altra scena')), tema: mia.tema, lingua: mia.lingua }); } catch (e) { segnalaErrore(e, 'Non riesco a preparare il confronto.'); }
}
/** Dal menu dell'editor: si cerca l'altra scena e, se c'è, si mettono insieme. */
export async function confrontaCon(p: Progetto): Promise<void> { const sua = compagni(p, await tutti('progetti')).sort((a, b) => b.modificato - a.modificato)[0]; if (!sua) { avvisa(p.sfida?.ruolo === 'ricevuta' ? 'Per confrontarle serve la scena di chi ti ha sfidato: fattela mandare, poi apri il file.' : 'Non è ancora arrivata nessuna risposta: quando ti mandano il file, aprilo con l’app.', { dura: 8000 }); return; } await confrontaSfida(p, sua); }
/** Un file arrivato da un'altra persona. */
export async function arrivaSfida(p: Progetto): Promise<void> {
  const s = p.sfida!, chi = (s.ruolo === 'risposta' ? s.chi : s.da) || t('Qualcuno');
  if (s.ruolo !== 'risposta') { vai(`/progetto/${p.id}`); await conferma({ titolo: t('{1} ti sfida', chi), testo: `${s.messaggio ? `«${s.messaggio}»\n\n` : ''}${t('Avete la stessa foto: fai la tua scena come vuoi. Quando è pronta, dal menu dell’editor scegli «Rispondi alla sfida» e rimanda il file.')}`, si: 'Comincio', no: 'Più tardi' }); return; }
  const altri = compagni(p, await tutti('progetti')), mia = altri.sort((a, b) => b.modificato - a.modificato)[0];
  if (!mia) { vai(`/progetto/${p.id}`); avvisa(t('È la scena di {1}. La tua non è su questo dispositivo, quindi non c’è niente con cui confrontarla.', chi), { dura: 9000 }); return; }
  if (await conferma({ titolo: t('{1} ha finito', chi), testo: 'La stessa foto, due scene: si possono guardare una accanto all’altra. Restano tutte e due com’erano.', si: 'Guardale', no: 'Apri la sua' })) await confrontaSfida(mia, p); else vai(`/progetto/${p.id}`);
}

/** «invito»: si manda la foto. «scena»: si manda la propria scena, perché l'altra persona possa confrontarla. */
export function FinestraSfida({ che, progetto, pagina, segna, chiudi }: { che: 'invito' | 'scena'; progetto: Progetto; pagina: Pagina; /** Scrive nel progetto aperto a quale sfida appartiene. */ segna: (s: Sfida) => void; chiudi: () => void }): ReactElement {
  const [chi, setChi] = useState(preferenze().firma), [messaggio, setMessaggio] = useState(che === 'invito' ? progetto.sfida?.messaggio ?? '' : ''), [lavora, set] = useState(false), [puo] = useState(() => puoCondividere(new Blob([], { type: 'application/zip' }), 'sfida.lifeframed'));
  const manda = async (condividi: boolean): Promise<void> => {
    const nome = chi.trim(); set(true); cambiaPreferenze({ firma: nome });
    try {
      const s: Sfida = { ...progetto.sfida, id: progetto.sfida?.id ?? nuovoId(), ruolo: progetto.sfida?.ruolo ?? 'mia', chi: nome, messaggio: che === 'invito' ? messaggio.trim() : progetto.sfida?.messaggio ?? '' }, p = che === 'invito' ? invito(pagina, progetto, s, nome ? t('Sfida di {1}', nome) : t('Una sfida')) : scenaDa(pagina, progetto, s, nome ? t('La scena di {1}', nome) : t('L’altra scena'));
      const b = await backupProgetto(p, VERSIONE), file = `${nomeFile(p.titolo)}.lifeframed`; segna(s);
      if (condividi) { if (!(await condividiFile(b, file))) return; } else avvisa(t('Salvato in {1}: mandalo come preferisci', (await salvaFile(b, file)).dove), { dura: 7000 }); chiudi();
    } catch (e) { if ((e as Error).name === 'NotAllowedError') avvisa('Il file è pronto: tocca di nuovo «Condividi».'); else segnalaErrore(e); } finally { set(false); }
  };
  return (
    <Finestra titolo={che === 'invito' ? 'Sfida un amico' : progetto.sfida?.ruolo === 'ricevuta' ? 'Rispondi alla sfida' : 'Manda la tua scena'} nome="sfida" chiudi={chiudi} piede={<><button type="button" className={`p${puo ? '' : ' primo'} spinge`} disabled={lavora} onClick={() => void manda(false)}><Download size={17} />Salva il file</button>{puo && <button type="button" className="p primo" disabled={lavora} onClick={() => void manda(true)}><Share2 size={17} />Condividi</button>}</>}>
      <div className="colonna">
        <p>{che === 'invito' ? 'Manda la stessa foto a qualcuno: ognuno fa la sua scena, e alla fine le guardate una accanto all’altra.' : 'Mandagli la tua scena: quando apre il file, l’app gli mostra le due scene una accanto all’altra.'}</p>
        <Campo nome="Il tuo nome"><Testo value={chi} maxLength={40} placeholder="Comparirà sotto la tua scena" onChange={(e) => setChi(e.target.value)} /></Campo>
        {che === 'invito' && <Campo nome="Un messaggio, se vuoi"><Testo value={messaggio} maxLength={200} placeholder="Per esempio: falla diventare una scena triste" onChange={(e) => setMessaggio(e.target.value)} /></Campo>}
        <p className="minuto">{che === 'invito' ? 'Nel file c’è solo la foto, senza ciò che le hai aggiunto. Chi lo riceve lo apre con Life is Framed, nel browser o nell’app.' : 'Nel file ci sono la scena e le foto che usa.'}</p>
      </div>
    </Finestra>
  );
}
