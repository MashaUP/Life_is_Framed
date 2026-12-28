// I valori di un passo, da regolare con comandi normali invece che a parole. Ogni campo del registro degli strumenti ha qui il suo nome e le sue scelte.
import type { ReactElement } from 'react';
import type { Passo } from '../../ai/capisci.ts';
import { COSE } from '../../ai/cose.ts';
import { DOVE, GENERI, PASSAGGI, REGOLE, RITOCCABILI, strumento, TOGLI } from '../../ai/strumenti.ts';
import { SUONI_PRONTI } from '../../dati/sintesi.ts';
import { DISEGNI, disegno } from '../../modelli/disegni.ts';
import { FORMATI } from '../../modelli/pagine.ts';
import { PRESET } from '../../modelli/preset.ts';
import { TEMI } from '../../modelli/temi.ts';
import { inOrdine, linguaApp, t } from '../../nucleo/lingue.ts';
import { NOMI_EFFETTI, NOMI_HUD, NOMI_MODO } from '../../nucleo/valori.ts';
import { Area, Campo, CampoEtichette, Colori, Cursore, Levetta, Tendina, Testo } from '../comuni.tsx';

type Voci = Record<string, string>;
const cose = (vuoto: string) => (): Voci => ({ '': vuoto, ...Object.fromEntries([...COSE.values()].map((c) => [c.chiave, c.nomi[linguaApp()]] as const).sort((a, b) => inOrdine(a[1], b[1]))) });
const atmosfere = (): Voci => Object.fromEntries(PRESET.map((p) => [p.id, p.nome]));
const dove: Voci = { alto: 'In alto', centro: 'Al centro', basso: 'In basso' }, grande = (s: string): string => s.charAt(0).toLocaleUpperCase() + s.slice(1);
/** Nome del campo e, per le scelte, i nomi delle voci. La chiave è «strumento.campo». «libera»: si può non scegliere, e qui c'è come si dice. */
const CAMPI: Record<string, { nome: string; voci?: () => Voci; libera?: true | string }> = {
  'formato.rapporto': { nome: 'Formato', voci: () => Object.fromEntries(FORMATI.map((f) => [String(f.rapporto), f.nome])) }, 'modo.modo': { nome: 'Linguaggio', voci: () => ({ ...NOMI_MODO }) },
  'scena.quanti': { nome: 'Quanti soggetti' }, 'scena.nomi': { nome: 'Scrivi il nome' }, 'scena.azioni': { nome: 'Quante azioni' },
  'soggetto.cosa': { nome: 'Che cosa cercare', voci: cose(t('Il soggetto principale')) }, 'soggetto.tutti': { nome: 'Tutti quelli che trova' }, 'soggetto.nome': { nome: 'Scrivi il nome' }, 'soggetto.azioni': { nome: 'Quante azioni' },
  'contorno.colore': { nome: 'Colore' }, 'contorno.stile': { nome: 'Tratto', libera: true, voci: () => ({ pulito: 'Pulito', schizzo: 'A schizzo', doppio: 'Doppio', gesso: 'A gesso', tratteggio: 'Tratteggiato', alone: 'Luminoso', cerchi: 'A cerchi', cerchio: 'Un cerchio intorno', pelo: 'A ciuffi' }) }, 'contorno.spessore': { nome: 'Spessore', libera: true, voci: () => ({ sottile: 'Sottile', spesso: 'Spesso' }) },
  'contorno.dentro': { nome: 'Dentro la sagoma', libera: 'Niente', voci: () => ({ linee: 'Linee', zigzag: 'Zigzag', gesso: 'Gesso' }) }, 'contorno.dettagli': { nome: 'Ripassa anche le pieghe' },
  'atmosfera.quale': { nome: 'Atmosfera', voci: atmosfere }, 'atmosfera.forza': { nome: 'Intensità' }, 'luce.da': { nome: 'All’inizio', libera: 'Com’è adesso', voci: atmosfere }, 'luce.verso': { nome: 'Alla fine', voci: atmosfere }, 'tema.tema': { nome: 'Tema', voci: () => Object.fromEntries(TEMI.map((x) => [x.id, x.nome])) },
  'cornice.tipo': { nome: 'Cornice', voci: () => ({ nessuna: 'Nessuna', polaroid: 'Istantanea', cartolina: 'Cartolina', strappata: 'Bordo strappato', nastro: 'Fissata con nastro', angoli: 'Angolini da album', pellicola: 'Pellicola', pennello: 'Fondo a pennellate', 'bordo-mano': 'Cornice disegnata', sottile: 'Filo sottile', fumetto: 'Vignetta' }) }, 'cornice.consumata': { nome: 'Carta vissuta' }, 'cornice.pila': { nome: 'Altre foto sotto' },
  'istantanea.cosa': { nome: 'Primo piano di', voci: cose(t('Il soggetto principale')) }, 'camera.come': { nome: 'Movimento', voci: () => ({ ferma: 'Ferma', avvicina: 'Si avvicina', allontana: 'Si allontana', destra: 'Scorre verso destra', sinistra: 'Scorre verso sinistra', su: 'Sale', giu: 'Scende', mano: 'In mano, si muove appena' }) },
  'titolo.testo': { nome: 'Titolo (vuoto: lo propone)' }, 'titolo.aspetto': { nome: 'Composizione', libera: true, voci: () => ({ minimo: 'Essenziale', cinema: 'Da cinema', luogo: 'Arrivo in un luogo', diario: 'Pagina di diario' }) }, 'titolo.dove': { nome: 'Dove', libera: true, voci: () => dove },
  'testo.testo': { nome: 'Testo' }, 'testo.colore': { nome: 'Colore' }, 'testo.dove': { nome: 'Dove', libera: true, voci: () => dove }, 'testo.mano': { nome: 'Scritto a mano' },
  'dialogo.battute': { nome: 'Battute, una per riga: «Marta: Ci sei?»' }, 'dialogo.aspetto': { nome: 'Aspetto', libera: true, voci: () => ({ sottotitolo: 'Sottotitolo', riquadro: 'Riquadro', cinema: 'Cinematografico', messaggi: 'Messaggi', fumetto: 'Fumetto' }) }, 'dialogo.vicino': { nome: 'Accanto a', voci: cose(t('Dove c’è posto')) },
  'scelta.domanda': { nome: 'Domanda' }, 'scelta.opzioni': { nome: 'Risposte' }, 'effetto.quali': { nome: 'Effetti', voci: () => ({ ...NOMI_EFFETTI }) }, 'interfaccia.pezzi': { nome: 'Pezzi', voci: () => ({ ...NOMI_HUD }) }, 'adesivi.quali': { nome: 'Adesivi (vuoto: li sceglie dalla foto)' }, 'adesivi.vicino': { nome: 'Accanto a', voci: cose(t('Dove c’è posto')) },
  'ritocca.che': { nome: 'Che cosa', voci: () => Object.fromEntries(Object.entries(RITOCCABILI).filter(([k]) => k !== 'scelto').map(([k, v]) => [k, grande(v)])) }, 'ritocca.dove': { nome: 'Dove', libera: true, voci: () => Object.fromEntries(Object.entries(DOVE).map(([k, v]) => [k, grande(v)])) }, 'ritocca.misura': { nome: 'Più grande o più piccolo' }, 'ritocca.colore': { nome: 'Colore' }, 'ritocca.testo': { nome: 'Testo nuovo' },
  'passaggi.tipo': { nome: 'Passaggio', voci: () => Object.fromEntries(Object.entries(PASSAGGI).map(([k, v]) => [k, grande(v)])) }, 'durata.secondi': { nome: 'Secondi per scena' }, 'capitoli.ogni': { nome: 'Quante scene per capitolo' }, 'riordina.per': { nome: 'Ordine', voci: () => ({ data: 'Per data di scatto', inverso: 'Al contrario' }) },
  'suono.quale': { nome: 'Suono', voci: () => Object.fromEntries(SUONI_PRONTI.map((x) => [x.chiave, x.nome])) }, 'suono.volume': { nome: 'Volume' },
  'togli.che': { nome: 'Che cosa togliere', voci: () => Object.fromEntries(Object.entries(TOGLI).map(([k, v]) => [k, grande(v)])) }, 'togli.cosa': { nome: 'Solo per', voci: cose(t('Tutta la scena')) }, 'togli.effetti': { nome: 'Solo questi effetti', voci: () => ({ ...NOMI_EFFETTI }) }, 'varianti.quante': { nome: 'Quante' },
  'scrivi.che': { nome: 'Che testo', voci: () => ({ titolo: 'Titolo', didascalia: 'Didascalia', descrizione: 'Descrizione', dialogo: 'Dialogo', scelta: 'Scelta' }) }, 'crea.che': { nome: 'Che cosa', voci: () => ({ ...GENERI }) }, 'crea.titolo': { nome: 'Titolo (vuoto: lo propone)' }, 'crea.viaggio': { nome: 'Con le foto dell’ultimo viaggio' }, 'crea.capitolo': { nome: 'Aperto da un titolo di capitolo' },
  'ricordo.titolo': { nome: 'Titolo (vuoto: lo propone)' }, 'diario.titolo': { nome: 'Titolo (vuoto: lo propone)' }, 'pagina-gioco.nome': { nome: 'Gioco (vuoto: quello che hai davanti)' }, 'riepilogo.anno': { nome: 'Anno' }, 'riepilogo.scorso': { nome: 'Sempre l’anno prima' },
  'cerca.che': { nome: 'Dove cercare', voci: () => ({ tutto: 'Dappertutto', adesivi: 'Libreria', ricordi: 'Ricordi', progetti: 'Progetti', foto: 'Foto', giochi: 'Giochi' }) }, 'cerca.testo': { nome: 'Che cosa cercare' },
  'organizza.che': { nome: 'Che cosa', voci: () => ({ progetti: 'Progetti', libreria: 'Libreria', collezione: 'Collezione' }) }, 'etichetta.tag': { nome: 'Etichette (vuoto: le propone)' },
};
for (const [k, [piu]] of Object.entries({ esposizione: ['Luce'], contrasto: ['Contrasto'], saturazione: ['Saturazione'], temperatura: ['Calore'], ombre: ['Ombre'], luci: ['Luci'], neri: ['Neri'], dipinto: ['Pittura'], matita: ['Matita'], sfocatura: ['Sfondo sfocato'], bloom: ['Luce diffusa'], morbido: ['Morbidezza'], vignetta: ['Bordi scuri'], grana: ['Grana'] } satisfies Record<(typeof REGOLE)[number], [string]>)) CAMPI[`regola.${k}`] = { nome: piu };

/** Un passo appena aggiunto parte da valori sensati: così si vede subito che cosa fa. */
export const DI_PARTENZA: Readonly<Record<string, Record<string, unknown>>> = { formato: { rapporto: 16 / 9 }, modo: { modo: 'gioco' }, contorno: { colore: '#ffffff' }, atmosfera: { quale: 'autunno' }, regola: { grana: 14 }, tema: { tema: 'gesso' }, cornice: { tipo: 'polaroid' }, luce: { verso: 'notte' }, camera: { come: 'avvicina' }, testo: { testo: t('Scrivi qui') }, effetto: { quali: ['polvere'] }, interfaccia: { pezzi: ['obiettivo'] }, adesivi: { quali: ['*'] }, togli: { che: ['adesivi'] }, varianti: { quante: 3 }, scrivi: { che: 'titolo' }, crea: { che: 'album' }, cerca: { che: 'ricordi' }, organizza: { che: 'progetti' }, ritocca: { che: 'titolo', dove: 'basso' }, passaggi: { tipo: 'dissolvenza' }, durata: { secondi: 4 }, capitoli: { ogni: 4 }, riordina: { per: 'data' }, suono: { quale: 'ottobre', volume: 60 } };

const NIENTE = '';
export function CampiPasso({ passo, cambia }: { passo: Passo; cambia: (p: Passo) => void }): ReactElement | null {
  const s = strumento(passo.strumento), l = Object.entries(s?.campi ?? {}).filter(([k]) => CAMPI[`${passo.strumento}.${k}`]); if (!s || !l.length) return null;
  const su = (k: string, v: unknown): void => { const { [k]: _, ...resto } = passo.valori; cambia({ ...passo, valori: v === undefined || v === '' ? resto : { ...resto, [k]: v } }); };
  return (
    <div className="campi-passo">{l.map(([k, c]) => {
      const i = CAMPI[`${passo.strumento}.${k}`]!, v = passo.valori[k], nome = t(i.nome), voci = i.voci?.();
      if (voci && c.t !== 'elenco') return <Campo key={k} nome={nome}><Tendina valore={v === undefined ? NIENTE : String(v)} voci={[...(i.libera ? [{ v: NIENTE, nome: t(i.libera === true ? 'Come viene meglio' : i.libera) }] : []), ...Object.entries(voci).map(([x, n]) => ({ v: x, nome: t(n) })), ...(typeof v === 'string' && v && !(v in voci) ? [{ v, nome: v }] : [])]} cambia={(x) => su(k, c.t === 'numero' && x ? Number(x) : x)} /></Campo>;
      switch (c.t) {
        case 'numero': if (k === 'anno') return <Campo key={k} nome={nome}><Testo type="number" min={c.da} max={c.a} value={v === undefined ? '' : String(v)} onChange={(e) => su(k, e.target.value ? Number(e.target.value) : undefined)} /></Campo>; return <Cursore key={k} nome={nome} valore={typeof v === 'number' ? v : { quanti: 3, azioni: passo.strumento === 'scena' ? 2 : 0, forza: 100, quante: 3, secondi: 4, ogni: 4, volume: 60 }[k] ?? 0} min={c.da} max={c.a} base={0} cambia={(x) => su(k, passo.strumento === 'regola' && !x ? undefined : x)} />;
        case 'si': return <Levetta key={k} nome={nome} attiva={v === undefined ? passo.strumento === 'scena' : v === true} cambia={(x) => su(k, x)} />;
        case 'colore': return <Colori key={k} nome={nome} valore={typeof v === 'string' ? v : null} cambia={(x) => su(k, x)} nessuno={() => su(k, undefined)} />;
        case 'testo': return <Campo key={k} nome={nome}><Testo value={typeof v === 'string' ? v : ''} maxLength={c.max} onChange={(e) => su(k, e.target.value)} /></Campo>;
        case 'battute': return <Campo key={k} nome={nome}><Area value={((v as { chi: string; testo: string }[] | undefined) ?? []).map((b) => (b.chi ? `${b.chi}: ${b.testo}` : b.testo)).join('\n')} onChange={(e) => su(k, e.target.value ? e.target.value.split('\n').slice(0, c.max).map((r) => { const m = /^([^:]{1,40}):\s?(.*)$/.exec(r); return m ? { chi: m[1]!, testo: m[2]! } : { chi: '', testo: r }; }) : undefined)} /></Campo>;
        case 'elenco': {
          const ora = (v as string[] | undefined) ?? [];
          if (passo.strumento === 'adesivi') { const nomi = new Map(DISEGNI.map((d) => [t(d.nome), d.chiave])); return <CampoEtichette key={k} nome={nome} valori={ora.filter((x) => x !== '*').map((x) => t(disegno(x)?.nome ?? x))} suggerite={[...nomi.keys()]} segnaposto={t('Cerca un disegno')} cambia={(x) => { const q = x.map((n) => nomi.get(n)).filter((n) => !!n); su(k, q.length ? q : ['*']); }} />; }
          if (!voci) return <CampoEtichette key={k} nome={nome} valori={ora} cambia={(x) => su(k, x.length ? x : undefined)} />;
          return <div key={k} className="campo"><span className="nome">{nome}</span><div className="gettoni" role="group" aria-label={nome}>{(c.di ?? []).filter((x) => voci[x]).map((x) => { const si = ora.includes(x); return <button key={x} type="button" className="gettone" aria-pressed={si} disabled={si && ora.length === 1} onClick={() => su(k, si ? ora.filter((y) => y !== x) : [...ora, x].slice(0, c.max))}>{t(voci[x]!)}</button>; })}</div></div>;
        }
        default: return null;
      }
    })}</div>
  );
}
