// I riquadri della Home. Ognuno mostra una cosa sola e sparisce se non ha niente da dire; quali tenere e in che ordine lo decide chi usa l'app.
import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { BookOpen, Gamepad2, HardDriveDownload, ImagePlus, LayoutTemplate, Palette, PenLine, ShieldCheck, Sparkles, TriangleAlert } from 'lucide-react';
import { copiePerGioco, NOMI_POSSESSO, NOMI_STATO, possesso } from '../../dati/collezione.ts';
import { spazio, type Spazio } from '../../dati/db.ts';
import { attivi } from '../../dati/progetti.ts';
import { componiLinea, dataLunga, titoliGiochi, type VoceLinea } from '../../dati/ricordi.ts';
import { ideeDi, type Ispirazione } from '../../modelli/ispirazioni.ts';
import { modello, type ModelloPronto } from '../../modelli/modelli.ts';
import { SFIDE } from '../../modelli/sfide.ts';
import { numero, t, tn } from '../../nucleo/lingue.ts';
import type { Id } from '../../nucleo/tipi.ts';
import { chiediAssistente } from '../assistente/porta.ts';
import { Assaggio, fa, Foto, peso, ScegliFoto } from '../comuni.tsx';
import { faiBackup, statoBackup } from '../copie.ts';
import { Disegno } from '../disegno.tsx';
import { frontespizio } from '../frontespizio.ts';
import { GUIDE } from '../guide/elenco.ts';
import { daFoto } from '../nuovi.ts';
import { vai } from '../percorso.ts';
import { StampaProgetto } from '../pezzi.tsx';
import { ConFoto, Esempi, GrigliaModelli } from '../ScegliModello.tsx';
import { nativo } from '../../servizi/piattaforma.ts';
import { useAssistenteStoria } from '../assistente/storia.ts';
import { useDelDiario, usePreferenze, useSerrato, useTabella } from '../usa.ts';

const Testa = ({ titolo, dove, altro }: { titolo: string; dove?: string; altro?: string }): ReactElement => <header><h2>{titolo}</h2>{dove && <a href={`#${dove}`}>{altro}</a>}</header>;
/** Una riga con immagine, titolo e una nota sotto. */
export interface Riga { chiave: string; vai: string; titolo: string; sotto: string; foto?: Id | null; disegno: string; sfondo?: string }
const Righe = ({ l }: { l: readonly Riga[] }): ReactElement => <ul className="righe-diario">{l.map((x) => <li key={x.chiave}><a href={`#${x.vai}`}>{x.foto ? <Foto id={x.foto} alt="" /> : <span className="senza" style={x.sfondo ? { background: x.sfondo, color: '#fff' } : undefined}><Disegno chiave={x.disegno} lato={30} spessore={x.sfondo ? 5 : 6} /></span>}<span><strong className="taglia">{x.titolo}</strong><span className="minuto">{x.sotto}</span></span></a></li>)}</ul>;
const daLinea = (x: VoceLinea): Riga => ({ chiave: x.id, vai: x.origine === 'diario' ? `/diario/pagine/${x.id}` : x.origine === 'progetto' ? `/progetto/${x.id}` : x.origine === 'gioco' ? '/diario/giochi' : '/diario/linea', titolo: x.titolo, sotto: `${dataLunga(x.data)}${x.luogo ? `, ${x.luogo}` : ''}`, foto: x.foto[0] ?? null, disegno: 'quaderno' });

// ── I riquadri ──────────────────────────────────────────────────────────────────────────────────────────────

function Comincia(): ReactElement {
  const { assistente } = usePreferenze();
  return <section className="sezione"><div className="comincia"><ScegliFoto piu className="passo-rapido" dopo={(v) => daFoto(v).then(() => {})}><ImagePlus size={20} /><span>Importa foto</span></ScegliFoto><a className="passo-rapido" href="#/studio"><LayoutTemplate size={20} /><span>Parti da un modello</span></a><a className="passo-rapido" href="#/diario/pagine/nuova"><PenLine size={20} /><span>Scrivi nel diario</span></a><a className="passo-rapido" href="#/libreria/moodboard"><Palette size={20} /><span>Una moodboard</span></a><a className="passo-rapido" href="#/collezione"><Gamepad2 size={20} /><span>La Collezione</span></a>{assistente.acceso && <a className="passo-rapido" href="#/assistente/foto"><Sparkles size={20} /><span>Tante foto insieme</span></a>}</div></section>;
}

function Recenti(): ReactElement | null {
  const progetti = useTabella('progetti'), l = useMemo(() => attivi(progetti).sort((a, b) => b.modificato - a.modificato), [progetti]); if (!progetti) return null;
  return l.length ? <section className="sezione"><Testa titolo="Ultimi progetti" dove="/editor" altro={l.length > 8 ? `Tutti e ${l.length}` : 'Tutti'} /><Assaggio className="stampe" almeno={4}>{l.map((p) => <StampaProgetto key={p.id} p={p} />)}</Assaggio></section>
    : <section className="sezione"><Testa titolo="Guarda come viene" /><p className="tenue sotto-titolo">Scene già montate, tutte da smontare: aprine una e prova a spostare le cose.</p><Esempi /></section>;
}
function Storie(): ReactElement | null { const progetti = useTabella('progetti'), l = attivi(progetti).filter((p) => p.tipo === 'storia' && p.stato !== 'finito').sort((a, b) => b.modificato - a.modificato); return l.length ? <section className="sezione"><Testa titolo="Storie in corso" dove="/studio/storie" altro="Tutte le storie" /><Assaggio className="stampe" almeno={4}>{l.map((p) => <StampaProgetto key={p.id} p={p} />)}</Assaggio></section> : null; }

function Ispirazioni(): ReactElement {
  const [salta, set] = useState(0), l = useMemo(() => ideeDi(new Date(), salta), [salta]), [m, setM] = useState<ModelloPronto | null>(null), { assistente } = usePreferenze();
  const Prova = ({ x }: { x: Ispirazione }): ReactElement => x.modello ? <button type="button" className="p piccolo" onClick={() => setM(modello(x.modello!) ?? null)}>Provala</button> : x.vai ? <a className="p piccolo" href={`#${x.vai}`}>Vai</a> : assistente.acceso ? <ScegliFoto piu={!!x.chiedi!.piu} className="p piccolo" dopo={(f) => chiediAssistente(t(x.chiedi!.frase), x.chiedi!.passi, f)}><ImagePlus size={15} />{x.chiedi!.piu ? 'Scegli le foto' : 'Scegli la foto'}</ScegliFoto> : <ScegliFoto piu className="p piccolo" dopo={(f) => daFoto(f).then(() => {})}><ImagePlus size={15} />Scegli la foto</ScegliFoto>;
  return <section className="sezione"><header><h2>Ispirazioni</h2><button type="button" className="link spinge" onClick={() => set(salta + 1)}>Altre idee</button></header><ul className="idee-home">{l.map((x) => <li key={x.chiave}><Disegno chiave={x.disegno} lato={64} spessore={4.4} /><h3>{t(x.titolo)}</h3><p className="tenue">{t(x.testo)}</p><Prova x={x} /></li>)}</ul>{m && <ConFoto m={m} chiudi={() => setM(null)} />}</section>;
}

/** Le voci del diario di oggi e, se c'è, quello che è successo lo stesso giorno in un altro anno. */
function useLinea(): VoceLinea[] | undefined { const progetti = useTabella('progetti'), diario = useDelDiario('diario'), ricordi = useDelDiario('ricordi'), rg = useDelDiario('ricordiGioco'), giochi = useTabella('giochi'); return useMemo(() => (progetti && diario && ricordi && rg && giochi ? componiLinea({ progetti: attivi(progetti), diario, ricordi, giochi: rg, titoli: titoliGiochi(giochi) }) : undefined), [progetti, diario, ricordi, rg, giochi]); }
function DalDiario(): ReactElement | null {
  const v = useLinea(), chiuso = useSerrato(); if (!v || chiuso) return null; const l = v.filter((x) => x.origine !== 'progetto').slice(0, 3);
  return <section className="sezione"><Testa titolo="Dal diario" dove="/diario/linea" altro="Linea del tempo" />{l.length ? <Righe l={l.map(daLinea)} /> : <a className="riga-vuota" href="#/diario/pagine/nuova"><Disegno chiave="matita" lato={40} /><span><strong className="mano">Com’è andata oggi?</strong><span className="tenue">Scrivi la prima pagina</span></span></a>}</section>;
}
function InQuestoGiorno(): ReactElement | null {
  const v = useLinea(), o = new Date(), md = `-${String(o.getMonth() + 1).padStart(2, '0')}-${String(o.getDate()).padStart(2, '0')}`, l = (v ?? []).filter((x) => x.data.endsWith(md) && !x.data.startsWith(String(o.getFullYear())) && !x.stimata).slice(0, 3); if (!l.length) return null;
  return <section className="sezione"><Testa titolo="In questo giorno" dove="/diario/linea" altro="Linea del tempo" /><Righe l={l.map((x) => ({ ...daLinea(x), sotto: tn(o.getFullYear() - Number(x.data.slice(0, 4)), 'Un anno fa', '{1} anni fa') + (x.luogo ? `, ${x.luogo}` : '') }))} /></section>;
}
function DaiGiochi(): ReactElement | null {
  const giochi = useTabella('giochi'), copie = useTabella('copie'), l = useMemo(() => { const c = copiePerGioco(copie ?? []); return (giochi ?? []).filter((g) => g.modificato > g.creato).sort((a, b) => b.modificato - a.modificato).slice(0, 3).map((g): Riga => ({ chiave: g.id, vai: `/collezione/gioco/${g.id}`, titolo: g.titolo, sotto: `${NOMI_STATO[g.progresso.stato]}, ${NOMI_POSSESSO[possesso(g, c.get(g.id) ?? [])].toLowerCase()}`, foto: g.copertina, disegno: frontespizio(g).disegno, sfondo: frontespizio(g).sfondo })); }, [giochi, copie]); if (!giochi) return null;
  return <section className="sezione"><Testa titolo="In collezione" dove="/collezione" altro="Tutti i giochi" />{l.length ? <Righe l={l} /> : <a className="riga-vuota" href="#/collezione"><Disegno chiave="joypad" lato={40} /><span><strong className="mano">Che cosa hai giocato?</strong><span className="tenue">La serie Life is Strange è già in lista</span></span></a>}</section>;
}
function Preferiti(): ReactElement | null {
  const progetti = useTabella('progetti'), diario = useDelDiario('diario'), luoghi = useDelDiario('luoghi'), l: Riga[] = [
    ...attivi(progetti).filter((p) => p.preferito).map((p): Riga & { q: number } => ({ q: p.modificato, chiave: p.id, vai: `/progetto/${p.id}`, titolo: p.titolo, sotto: fa(p.modificato), foto: p.miniatura, disegno: 'cuore' })),
    ...(diario ?? []).filter((d) => d.preferito).map((d): Riga & { q: number } => ({ q: d.modificato, chiave: d.id, vai: `/diario/pagine/${d.id}`, titolo: d.titolo || t('Senza titolo'), sotto: dataLunga(d.data), foto: d.fogli.flatMap((f) => f.foto)[0] ?? null, disegno: 'quaderno' })),
    ...(luoghi ?? []).filter((x) => x.preferito).map((x): Riga & { q: number } => ({ q: x.modificato, chiave: x.id, vai: '/diario/luoghi', titolo: x.nome, sotto: [x.citta, x.paese].filter(Boolean).join(', ') || t('Luogo'), foto: x.foto[0] ?? null, disegno: 'segnaposto' })),
  ].sort((a, b) => b.q - a.q).slice(0, 4);
  return l.length ? <section className="sezione"><Testa titolo="Preferiti" /><Righe l={l} /></section> : null;
}
function Attivita(): ReactElement | null {
  const progetti = useTabella('progetti'), diario = useDelDiario('diario'), ricordi = useDelDiario('ricordi'), giochi = useTabella('giochi'), luoghi = useDelDiario('luoghi'), l = useMemo(() => [
    ...attivi(progetti).map((p) => ({ q: p.modificato, r: { chiave: p.id, vai: `/progetto/${p.id}`, titolo: p.titolo, sotto: p.modificato - p.creato < 60_000 ? t('Progetto cominciato') : p.stato === 'finito' ? t('Progetto finito') : t('Progetto modificato'), foto: p.miniatura, disegno: 'fotocamera' } })),
    ...(diario ?? []).map((d) => ({ q: d.modificato, r: { chiave: d.id, vai: `/diario/pagine/${d.id}`, titolo: d.titolo || t('Senza titolo'), sotto: t('Pagina di diario'), foto: d.fogli.flatMap((f) => f.foto)[0] ?? null, disegno: 'quaderno' } })), ...(ricordi ?? []).map((x) => ({ q: x.modificato, r: { chiave: x.id, vai: '/diario/linea', titolo: x.titolo, sotto: t('Ricordo'), foto: x.foto[0] ?? null, disegno: 'istantanea' } })),
    ...(giochi ?? []).filter((g) => g.modificato > g.creato).map((g) => ({ q: g.modificato, r: { chiave: g.id, vai: `/collezione/gioco/${g.id}`, titolo: g.titolo, sotto: NOMI_STATO[g.progresso.stato], foto: g.copertina, disegno: frontespizio(g).disegno, sfondo: frontespizio(g).sfondo } })), ...(luoghi ?? []).map((x) => ({ q: x.modificato, r: { chiave: x.id, vai: '/diario/luoghi', titolo: x.nome, sotto: t('Luogo'), foto: x.foto[0] ?? null, disegno: 'segnaposto' } })),
  ].sort((a, b) => b.q - a.q).slice(0, 5).map((x): Riga => ({ ...x.r, sotto: `${x.r.sotto}, ${fa(x.q)}` })), [progetti, diario, ricordi, giochi, luoghi]);
  return l.length > 1 ? <section className="sezione"><Testa titolo="Attività recenti" /><Righe l={l} /></section> : null;
}
function Modelli(): ReactElement { const { preferiti: k } = usePreferenze(), preferiti = k.filter((x) => x.startsWith('modello:') && modello(x.slice(8))).map((x) => x.slice(8)); return <section className="sezione"><Testa titolo={preferiti.length ? 'I tuoi modelli preferiti' : 'Da dove cominciare'} dove="/studio" altro="Tutti i modelli" /><GrigliaModelli titoli={false} gruppi={['scene', 'racconti', 'tavole', 'ricordi', 'album', 'collage', 'muri']} solo={preferiti.length ? preferiti.slice(0, 8) : ['esplora', 'conversazione', 'fumetto-4', 'istantanea']} /></section>; }

function Copie(): ReactElement | null {
  const { ultimoBackup } = usePreferenze(), progetti = useTabella('progetti'), diario = useTabella('diario'), ricordi = useTabella('ricordi'), [s, set] = useState<Spazio | null>(null), [lavora, setLavora] = useState(''); useEffect(() => { void spazio().then(set).catch(() => {}); }, [ultimoBackup]);
  if (!progetti || !diario || !ricordi) return null; const n = progetti.length + diario.length + ricordi.length, stato = statoBackup(ultimoBackup, n), serve = stato === 'mai' || stato === 'vecchio';
  return <section className="sezione"><Testa titolo="I tuoi dati" dove="/impostazioni/dati" altro="Dati e backup" /><div className={`stato-dati${serve ? ' serve' : ''}`}>{serve ? <TriangleAlert size={24} /> : <ShieldCheck size={24} />}<div><strong>{stato === 'mai' ? 'Non hai ancora una copia' : stato === 'vecchio' ? 'La copia comincia a essere vecchia' : stato === 'recente' ? 'Hai una copia recente' : 'Tutto salvato qui'}</strong><p className="tenue">{lavora || [ultimoBackup ? t('Ultimo backup {1}', fa(ultimoBackup)) : t('I dati stanno solo su questo dispositivo'), s ? t('{1} usati', peso(s.usato)) : ''].filter(Boolean).join('. ')}</p></div><button type="button" className={`p piccolo${serve ? ' primo' : ''}`} disabled={!!lavora || !n} onClick={() => void faiBackup(setLavora)}><HardDriveDownload size={16} />Fai un backup</button></div></section>;
}
function DallAssistente(): ReactElement | null { const l = useAssistenteStoria(), { assistente } = usePreferenze(), v = (l ?? []).filter((x) => x.esito === 'fatto').slice(0, 3); return assistente.acceso && v.length ? <section className="sezione"><Testa titolo="Dall’assistente" dove="/assistente/cronologia" altro="Tutto l’elenco" /><Righe l={v.map((x) => ({ chiave: x.id, vai: x.dove || '/assistente/cronologia', titolo: x.richiesta, sotto: fa(x.quando), disegno: 'luccichii' }))} /></section> : null; }
function Sfida(): ReactElement | null {
  const fatte = useTabella('sfideFatte'), g = Math.floor(Date.now() / 86_400_000), libere = SFIDE.filter((s) => !(fatte ?? []).some((f) => f.id === s.id && f.fatta)), x = libere[g % Math.max(1, libere.length)]; if (!fatte || !x) return null;
  return <section className="sezione"><Testa titolo="Una sfida, se ti va" dove="/diario/sfide" altro="Tutte le sfide" /><a className="riga-vuota" href="#/diario/sfide"><Disegno chiave={x.icona} lato={46} spessore={5} /><span><strong className="mano">{x.titolo}</strong><span className="tenue">{x.descrizione}</span></span></a></section>;
}
function Impara(): ReactElement | null {
  const { impara } = usePreferenze(), fatti = GUIDE.filter((g) => impara.fatti.includes(g.chiave)).length, prossima = GUIDE.find((g) => !impara.fatti.includes(g.chiave)); if (impara.spento || !prossima) return null;
  return <section className="sezione"><Testa titolo="Impara facendo" dove="/impara" altro="Tutte le lezioni" /><button type="button" className="riga-vuota" onClick={() => vai(`/impara/${prossima.chiave}`)}><BookOpen size={34} strokeWidth={1.5} /><span><strong className="mano">{t(prossima.titolo)}</strong><span className="tenue">{fatti ? t('{1} lezioni su {2}. La prossima dura un minuto.', numero(fatti), numero(GUIDE.length)) : t('Lezioni da un minuto, sull’app vera')}</span></span></button></section>;
}

/** Solo sul sito: chi ha un telefono Android può avere l'app. */
function PerAndroid(): ReactElement | null {
  return nativo ? null : <section className="sezione"><Testa titolo="Anche sul telefono" /><a className="riga-vuota" href="#/scarica"><Disegno chiave="telefono" lato={46} spessore={5} /><span><strong className="mano">Scarica l’app per Android</strong><span className="tenue">Un file APK: salva nella galleria e compare in «Condividi»</span></span></a></section>;
}

export interface Riquadro { id: string; nome: string; spiega: string; largo?: true; Vista: () => ReactElement | null }
export const RIQUADRI: readonly Riquadro[] = [
  { id: 'comincia', nome: 'Comincia', spiega: 'Importare, scrivere, scegliere un modello', largo: true, Vista: Comincia }, { id: 'recenti', nome: 'Ultimi progetti', spiega: 'I progetti su cui hai lavorato', largo: true, Vista: Recenti },
  { id: 'ispirazioni', nome: 'Ispirazioni', spiega: 'Tre idee al giorno, senza rete', largo: true, Vista: Ispirazioni }, { id: 'diario', nome: 'Dal diario', spiega: 'Le ultime pagine e gli ultimi ricordi', Vista: DalDiario }, { id: 'giochi', nome: 'In collezione', spiega: 'I giochi che hai toccato di recente', Vista: DaiGiochi },
  { id: 'storie', nome: 'Storie in corso', spiega: 'Le storie che non hai ancora finito', largo: true, Vista: Storie }, { id: 'giorno', nome: 'In questo giorno', spiega: 'Che cosa facevi oggi, gli altri anni', Vista: InQuestoGiorno }, { id: 'preferiti', nome: 'Preferiti', spiega: 'Progetti, pagine e luoghi con il cuore', Vista: Preferiti },
  { id: 'attivita', nome: 'Attività recenti', spiega: 'Le ultime cose fatte, di ogni tipo', Vista: Attivita }, { id: 'sfida', nome: 'Una sfida', spiega: 'Uno spunto creativo, senza scadenze', Vista: Sfida }, { id: 'copie', nome: 'I tuoi dati', spiega: 'Se serve un backup, e quanto spazio usi', Vista: Copie }, { id: 'assistente', nome: 'Dall’assistente', spiega: 'Le ultime cose fatte insieme', Vista: DallAssistente },
  { id: 'impara', nome: 'Impara facendo', spiega: 'La prossima lezione', Vista: Impara }, ...(nativo ? [] : [{ id: 'apk', nome: 'App per Android', spiega: 'Da dove si scarica l’APK', Vista: PerAndroid }]), { id: 'modelli', nome: 'Modelli', spiega: 'I tuoi preferiti, o qualcuno da provare', largo: true, Vista: Modelli },
];
/** L'ordine scelto, con in coda i riquadri arrivati dopo. */
export const inOrdineDi = (ordine: readonly string[]): Riquadro[] => [...ordine.map((id) => RIQUADRI.find((r) => r.id === id)).filter((r) => !!r), ...RIQUADRI.filter((r) => !ordine.includes(r.id))];
