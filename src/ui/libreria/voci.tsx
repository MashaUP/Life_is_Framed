// Le cose salvate da chi usa l'app: anteprima, rinomina, copia, esportazione ed eliminazione valgono per ogni tipo.
import { useState, type ReactElement, type ReactNode } from 'react';
import { Copy, Download, Heart, MoreHorizontal, Pencil, Tags, Trash2 } from 'lucide-react';
import { metti, tutti } from '../../dati/db.ts';
import { backupLibreria, nomeFile } from '../../dati/backup.ts';
import type { TipoVoceLibreria, VoceLibreria } from '../../dati/tipi-dati.ts';
import { togli } from '../../dati/db.ts';
import { nuovoId } from '../../nucleo/id.ts';
import type { Tema } from '../../nucleo/tipi.ts';
import { creaEtichetta, creaFoto, creaFreccia, creaGlifo, creaPrompt, creaTesto, stileGioco } from '../../nucleo/valori.ts';
import { famigliaCss } from '../../nucleo/font.ts';
import { VERSIONE } from '../../servizi/aggiornamenti.ts';
import { salvaFile } from '../../servizi/salva.ts';
import { avvisa, chiediTesto, conferma, eliminaPerOra, segnalaErrore } from '../avvisi.tsx';
import { CampoEtichette, Finestra, Foto, Menu, type VoceMenu } from '../comuni.tsx';
import { useTabella } from '../usa.ts';
import { Anteprima, paginaContorno, paginaPer, paginaPreset, paginaTema } from '../editor/anteprime.tsx';

export const NOMI_VOCI: Record<TipoVoceLibreria, [string, string]> = { adesivo: ['Adesivi', 'adesivo'], componente: ['Composizioni', 'composizione'], interazione: ['Interazioni', 'interazione'], stile: ['Stili', 'stile'], preset: ['Atmosfere', 'atmosfera'], tema: ['Temi', 'tema'], modello: ['Modelli', 'modello'], font: ['Font', 'font'], raccolta: ['Raccolte', 'raccolta'], profilo: ['Formati di esportazione', 'formato'] };
/** Foto d'esempio per mostrare le atmosfere. */
export const fotoEsempio = (): ReturnType<typeof creaFoto> => creaFoto({ risorsa: 'demo:finestra', origine: { w: 1440, h: 960 }, w: 720, h: 480 });

export function AnteprimaVoce({ v, t, lato = 220, famiglia }: { v: VoceLibreria; t: Tema; lato?: number; /** Un font non ancora importato si mostra con questo nome. */ famiglia?: string }): ReactElement {
  const k = `voce|${v.id}|${v.modificato}|${lato}`, A = (pagina: () => ReturnType<typeof paginaTema>): ReactElement => <Anteprima chiave={k} pagina={pagina} lato={lato} alt="" />;
  switch (v.tipo) {
    case 'adesivo': return <Foto id={v.dati.risorsa} alt="" className="anteprima contieni" />;
    case 'componente': return A(() => paginaPer(v.dati.elementi, '#2c3860'));
    case 'interazione': return A(() => paginaPer([creaEtichetta(t, { testo: v.dati.nome || v.nome, x: 200, y: 60, frecciaVisibile: false }), creaPrompt(t, { azioni: v.dati.azioni, disposizione: v.dati.disposizione, glifo: v.dati.glifo, lingua: v.dati.lingua, x: 200, y: 180 })], '#2c3860'));
    case 'tema': return A(() => paginaTema(v.dati));
    case 'modello': return A(() => v.dati.pagine[0]!);
    case 'preset': return A(() => paginaPreset(fotoEsempio(), v.dati));
    case 'font': return <span className="anteprima campione" style={{ fontFamily: famiglia ? `'${famiglia}'` : famigliaCss(v.dati.chiave) }}>Era qui</span>;
    case 'stile': return v.dati.contorno ? A(() => paginaContorno(t, v.dati.contorno!)) : v.dati.testo ? A(() => paginaPer([creaTesto(t, { testo: 'Era qui', stile: v.dati.testo! })], '#2c3860')) : v.dati.glifo ? A(() => paginaPer([creaGlifo(t, { stile: v.dati.glifo! })], '#2c3860')) : v.dati.freccia ? A(() => paginaPer([creaFreccia(t, { stile: v.dati.freccia! })], '#2c3860')) : v.dati.regolazioni ? A(() => paginaPreset(fotoEsempio(), v.dati.regolazioni!)) : v.dati.cornice ? A(() => paginaPer([creaFoto({ ...fotoEsempio(), cornice: v.dati.cornice! })], '#2c3860')) : A(() => paginaPer([creaTesto(t, { testo: v.nome, stile: stileGioco(t, 44) })], '#2c3860'));
    case 'raccolta': return <span className="anteprima campione">{v.dati.voci.length}</span>;
    case 'profilo': return <span className="anteprima campione piccolo">{v.dati.w ? `${v.dati.w} × ${v.dati.h}` : 'Originale'}<br />{v.dati.formato.toUpperCase()}</span>;
  }
}

/** Una raccolta si porta dietro gli adesivi e le composizioni personali che contiene. */
export function conPezzi(voci: readonly VoceLibreria[], tutte: readonly VoceLibreria[]): VoceLibreria[] { const miei = new Set(voci.flatMap((v) => (v.tipo === 'raccolta' ? v.dati.voci.filter((k) => k.startsWith('mio:')).map((k) => k.slice(4)) : []))); return [...voci, ...tutte.filter((v) => miei.has(v.id) && !voci.some((x) => x.id === v.id))]; }
export async function esportaVoci(voci: readonly VoceLibreria[], nome: string): Promise<void> {
  try { const r = await salvaFile(await backupLibreria(conPezzi(voci, await tutti('libreria')), VERSIONE), `${nomeFile(nome)}.lifeframed`); avvisa(`Salvato in ${r.dove}`); } catch (e) { segnalaErrore(e); }
}
export async function duplicaVoce(v: VoceLibreria): Promise<VoceLibreria> { const ora = Date.now(), id = nuovoId(v.tipo), n = { ...v, id, nome: `${v.nome} (copia)`, creato: ora, modificato: ora, ...(v.tipo === 'tema' ? { dati: { ...v.dati, id, nome: `${v.nome} (copia)` } } : v.tipo === 'profilo' ? { dati: { ...v.dati, id, nome: `${v.nome} (copia)` } } : {}) } as VoceLibreria; await metti('libreria', n); return n; }
export async function rinominaVoce(v: VoceLibreria): Promise<void> { const nome = await chiediTesto(`Rinomina ${NOMI_VOCI[v.tipo][1]}`, v.nome); if (nome) await metti('libreria', { ...v, nome, modificato: Date.now(), ...(v.tipo === 'tema' || v.tipo === 'profilo' ? { dati: { ...v.dati, nome } } : {}) } as VoceLibreria); }
const RESTA: Partial<Record<TipoVoceLibreria, string>> = { font: 'I testi che lo usano passeranno a un altro carattere.', tema: 'Le scene già fatte non cambiano.', modello: 'I progetti già creati non cambiano.', adesivo: 'Nelle scene in cui l’hai già messo resta.', raccolta: 'I pezzi che contiene restano nella Libreria.' };
export async function eliminaVoce(v: VoceLibreria): Promise<void> { if (!(await conferma({ titolo: `Eliminare «${v.nome}»?`, ...(RESTA[v.tipo] ? { testo: RESTA[v.tipo]! } : {}), si: 'Elimina', pericolo: true }))) return; await eliminaPerOra(`«${v.nome}» eliminato`, async () => { await togli('libreria', v.id); return () => metti('libreria', v); }); }

export function MenuVoce({ v, prima = [], children }: { v: VoceLibreria; prima?: readonly (VoceMenu | null)[]; children?: ReactNode }): ReactElement {
  const prova = (f: () => Promise<unknown>) => (): void => { void f().catch((e: unknown) => segnalaErrore(e)); }, [etichette, apri] = useState(false);
  return <><Menu etichetta={`Azioni su «${v.nome}»`} voci={[...prima, { nome: 'Rinomina', icona: <Pencil size={16} />, fai: prova(() => rinominaVoce(v)) }, { nome: 'Etichette', icona: <Tags size={16} />, fai: () => apri(true) }, { nome: v.preferita ? 'Togli dai preferiti' : 'Metti nei preferiti', icona: <Heart size={16} />, fai: prova(() => metti('libreria', { ...v, preferita: !v.preferita })) }, ...(v.tipo === 'font' ? [] : [{ nome: 'Duplica', icona: <Copy size={16} />, fai: prova(() => duplicaVoce(v)) }]), { nome: 'Salva come file', icona: <Download size={16} />, fai: prova(() => esportaVoci([v], v.nome)) }, null, { nome: 'Elimina', icona: <Trash2 size={16} />, pericolo: true, fai: prova(() => eliminaVoce(v)) }]}>{children ?? <MoreHorizontal size={18} />}</Menu>{etichette && <EtichetteVoce v={v} chiudi={() => apri(false)} />}</>;
}
function EtichetteVoce({ v, chiudi }: { v: VoceLibreria; chiudi: () => void }): ReactElement {
  const tutte = useTabella('libreria') ?? [], [tag, set] = useState<string[]>(v.tag ?? []);
  return <Finestra titolo={`Etichette di «${v.nome}»`} nome="etichette" chiudi={chiudi} piede={<><button type="button" className="p vuoto spinge" onClick={chiudi}>Annulla</button><button type="button" className="p primo" onClick={() => void metti('libreria', { ...v, tag }).then(chiudi, (e: unknown) => segnalaErrore(e))}>Salva</button></>}><CampoEtichette nome="Etichette" valori={tag} suggerite={[...new Set(tutte.flatMap((x) => x.tag ?? []))].sort()} cambia={set} /></Finestra>;
}
export function TesseraVoce({ v, t, prima, apri, larga }: { v: VoceLibreria; t: Tema; prima?: readonly (VoceMenu | null)[]; apri?: () => void; larga?: boolean }): ReactElement {
  return <li className={`tessera-voce${larga ? ' larga' : ''}`}>{apri ? <button type="button" className="quadro" aria-label={`Apri «${v.nome}»`} onClick={apri}><AnteprimaVoce v={v} t={t} /></button> : <span className="quadro"><AnteprimaVoce v={v} t={t} /></span>}<div className="sotto"><strong className="taglia">{v.preferita && <Heart size={13} fill="currentColor" className="segno-preferita" aria-label="Preferita" />}{v.nome}</strong><MenuVoce v={v} {...(prima ? { prima } : {})} /></div></li>;
}
