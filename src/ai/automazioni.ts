// Le automazioni: quando succede qualcosa parte una fila di passi. Gli strumenti sono quelli dell'assistente, con gli stessi controlli e la stessa bozza da guardare.
// Lavorano solo mentre l'app è aperta: un sito non può fare niente di nascosto quando è chiuso, e qui non si fa finta.
import { NOMI_CATEGORIE } from '../modelli/azioni.ts';
import { nuovoId } from '../nucleo/id.ts';
import type { CategoriaSoggetto, Id, Progetto } from '../nucleo/tipi.ts';
import { NOMI_TIPO } from '../nucleo/valori.ts';
import { data, eNomeDato, mesi, t } from '../nucleo/lingue.ts';
import type { FotoAi } from './bozza.ts';
import type { Passo } from './capisci.ts';
import { controlla, strumento, STRUMENTI } from './strumenti.ts';

export type Evento = 'foto' | 'foto-molte' | 'progetto' | 'finito' | 'esportato' | 'ricordo' | 'gioco' | 'giorno' | 'mano';
/** «porta»: su che cosa possono lavorare i passi quando succede. */
export const EVENTI: Record<Evento, { nome: string; quando: string; porta: readonly ('foto' | 'pagina' | 'gioco')[] }> = {
  foto: { nome: 'Importi una foto', quando: 'Quando importi una foto', porta: ['foto', 'pagina'] },
  'foto-molte': { nome: 'Importi più foto insieme', quando: 'Quando importi più foto insieme', porta: ['foto', 'pagina'] },
  progetto: { nome: 'Cominci un progetto', quando: 'Quando cominci un progetto', porta: ['foto', 'pagina'] },
  finito: { nome: 'Segni un progetto come finito', quando: 'Quando segni un progetto come finito', porta: ['foto'] },
  esportato: { nome: 'Esporti un progetto', quando: 'Dopo un’esportazione', porta: ['foto', 'pagina'] },
  ricordo: { nome: 'Salvi un ricordo', quando: 'Quando salvi un ricordo nuovo', porta: ['foto'] },
  gioco: { nome: 'Completi un gioco', quando: 'Quando completi un gioco', porta: ['gioco'] },
  giorno: { nome: 'Apri l’app la prima volta nel giorno', quando: 'La prima volta che apri l’app nel giorno', porta: [] },
  mano: { nome: 'La avvii tu', quando: 'Quando la avvii tu', porta: ['foto', 'pagina'] },
};

export type Ogni = 'sempre' | 'giorno' | 'settimana' | 'mese' | 'anno';
export const NOMI_OGNI: Record<Ogni, string> = { sempre: 'Ogni volta', giorno: 'Al massimo una volta al giorno', settimana: 'Al massimo una volta a settimana', mese: 'Al massimo una volta al mese', anno: 'Al massimo una volta all’anno' };

/** Che cosa si sa nel momento in cui succede. */
export interface Successo { evento: Evento; foto: readonly FotoAi[]; progetto: Progetto | null; giocoId: Id | null; /** Le famiglie di cose viste nella prima foto; null = non si è guardato. */ viste: readonly CategoriaSoggetto[] | null; adesso: Date }

type Scelte = Readonly<Record<string, string>>;
interface InfoCondizione { nome: string; eventi: readonly Evento[]; base: string; scelte: () => Scelte; dice: (v: string) => string; vale: (v: string, s: Successo) => boolean }
const SI_NO = (): Scelte => ({ si: t('Sì'), no: t('No') }), CON_FOTO: readonly Evento[] = ['foto', 'foto-molte', 'progetto', 'finito', 'esportato', 'ricordo'];
/** Da lunedì a domenica: il 1 gennaio 2024 era un lunedì. */
const settimana = (): string[] => Array.from({ length: 7 }, (_, i) => data(new Date(2024, 0, 1 + i), { weekday: 'long' }));
export const CONDIZIONI = {
  orientamento: { nome: 'La foto è', eventi: CON_FOTO, base: 'orizzontale', scelte: () => ({ orizzontale: t('orizzontale'), verticale: t('verticale') }), dice: (v) => (v === 'verticale' ? 'se la foto è verticale' : 'se la foto è orizzontale'), vale: (v, s) => !!s.foto[0] && (v === 'verticale') === s.foto[0].h > s.foto[0].w },
  almeno: { nome: 'Le foto sono almeno', eventi: ['foto-molte', 'progetto', 'finito'], base: '3', scelte: () => Object.fromEntries([2, 3, 4, 5, 6, 8, 10, 15, 20].map((n) => [String(n), String(n)])), dice: (v) => `se le foto sono almeno ${v}`, vale: (v, s) => s.foto.length >= Number(v) },
  scatto: { nome: 'La foto dice quando è stata scattata', eventi: CON_FOTO, base: 'si', scelte: SI_NO, dice: (v) => (v === 'si' ? 'se la foto dice quando è stata scattata' : 'se la foto non dice quando è stata scattata'), vale: (v, s) => (v === 'si') === !!s.foto[0]?.scatto },
  vede: { nome: 'Nella foto si vede', eventi: CON_FOTO, base: 'persona', scelte: () => ({ persona: NOMI_CATEGORIE.persona, animale: NOMI_CATEGORIE.animale, oggetto: NOMI_CATEGORIE.oggetto }), dice: (v) => (v === 'persona' ? 'se nella foto c’è una persona' : v === 'animale' ? 'se nella foto c’è un animale' : 'se nella foto c’è un oggetto che riconosco'), vale: (v, s) => !!s.viste?.includes(v as CategoriaSoggetto) },
  tipo: { nome: 'Il progetto è', eventi: ['progetto', 'finito', 'esportato'], base: 'scena', scelte: () => ({ ...NOMI_TIPO }), dice: (v) => `se il progetto è: ${(NOMI_TIPO as Scelte)[v] ?? v}`, vale: (v, s) => s.progetto?.tipo === v },
  titolo: { nome: 'Il progetto ha già un titolo', eventi: ['foto', 'progetto', 'finito', 'esportato'], base: 'no', scelte: SI_NO, dice: (v) => (v === 'si' ? 'se il progetto ha già un titolo' : 'se il progetto non ha ancora un titolo'), vale: (v, s) => !!s.progetto && (v === 'si') === !(eNomeDato(s.progetto.titolo, 'Senza titolo') || eNomeDato(s.progetto.titolo, 'Storia senza titolo')) },
  gioco: { nome: 'Il progetto è collegato a un gioco', eventi: ['progetto', 'finito', 'esportato'], base: 'si', scelte: SI_NO, dice: (v) => (v === 'si' ? 'se il progetto è collegato a un gioco' : 'se il progetto non è collegato a un gioco'), vale: (v, s) => !!s.progetto && (v === 'si') === !!s.progetto.giocoId },
  mese: { nome: 'È il mese di', eventi: ['giorno', 'mano'], base: '1', scelte: () => Object.fromEntries(mesi().map((m, i) => [String(i + 1), m])), dice: (v) => `se è ${mesi()[Number(v) - 1] ?? ''}`, vale: (v, s) => s.adesso.getMonth() + 1 === Number(v) },
  giorno: { nome: 'Il giorno è', eventi: ['giorno', 'mano'], base: '1', scelte: () => Object.fromEntries(settimana().map((g, i) => [String(i + 1), g])), dice: (v) => `se è ${settimana()[Number(v) - 1] ?? ''}`, vale: (v, s) => ((s.adesso.getDay() + 6) % 7) + 1 === Number(v) },
} satisfies Record<string, InfoCondizione>;
export type NomeCondizione = keyof typeof CONDIZIONI;
export const infoCondizione = (c: string): InfoCondizione | undefined => (Object.hasOwn(CONDIZIONI, c) ? (CONDIZIONI[c as NomeCondizione] as InfoCondizione) : undefined);
export interface Condizione { c: NomeCondizione; v: string }

export interface Automazione {
  id: Id; nome: string; descrizione: string; evento: Evento; condizioni: Condizione[]; azioni: Passo[];
  /** 1 = consiglia, 2 = prepara e mostra, 3 = fa da sola ciò che si annulla con un tocco. */ livello: 1 | 2 | 3;
  ogni: Ogni; accesa: boolean; /** Può guardare le foto. */ vede: boolean; /** Può usare il motore che scrive, se ce n'è uno. */ scrive: boolean;
  creata: number; modificata: number; ultima: number; volte: number; /** Com'è andata l'ultima volta, in parole. */ esito: string;
}
export const nuovaAutomazione = (x: Partial<Automazione> = {}): Automazione => { const ora = Date.now(); return { id: nuovoId('auto'), nome: '', descrizione: '', evento: 'foto', condizioni: [], azioni: [], livello: 2, ogni: 'sempre', accesa: true, vede: true, scrive: false, creata: ora, modificata: ora, ultima: 0, volte: 0, esito: '', ...x }; };

/** Gli strumenti che hanno senso per quell'evento. Annullare, spostarsi e chiedere aiuto restano gesti della persona. */
export function strumentiPer(e: Evento): string[] {
  const p = EVENTI[e].porta, MAI = new Set(['annulla', 'aiuto', 'apri', 'esporta', 'scheda', 'online', 'personaggio', 'informazioni', 'progetto']), SENZA_FOTO = new Set(['crea', 'riepilogo', 'pagina-gioco']);
  return STRUMENTI.filter((s) => !MAI.has(s.id) && (s.dove === 'pagina' || s.dove === 'storia' || s.id === 'palette' || s.id === 'scrivi' ? p.includes('pagina') : s.id === 'modelli' ? p.includes('foto') : s.id === 'pagina-gioco' ? p.includes('gioco') : s.dove === 'nuovo' ? p.includes('foto') || SENZA_FOTO.has(s.id) : true)).map((s) => s.id);
}

/** Legge un'automazione arrivata dall'archivio o da un file: ciò che non è previsto sparisce. */
export function automazioneValida(x: unknown): Automazione | null {
  const o = x as Partial<Record<keyof Automazione, unknown>> | null; if (!o || typeof o !== 'object' || typeof o.id !== 'string' || typeof o.evento !== 'string' || !Object.hasOwn(EVENTI, o.evento)) return null;
  const evento = o.evento as Evento, s = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max) : ''), n = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0), ammessi = new Set(strumentiPer(evento));
  const condizioni = (Array.isArray(o.condizioni) ? o.condizioni : []).flatMap((c: unknown): Condizione[] => { const q = c as { c?: unknown; v?: unknown } | null, i = typeof q?.c === 'string' ? infoCondizione(q.c) : undefined; return i && i.eventi.includes(evento) && typeof q!.v === 'string' && Object.hasOwn(i.scelte(), q!.v) ? [{ c: q!.c as NomeCondizione, v: q!.v }] : []; }).slice(0, 6);
  return { id: o.id, nome: s(o.nome, 80), descrizione: s(o.descrizione, 300), evento, condizioni, azioni: controlla(o.azioni).filter((p) => ammessi.has(p.strumento)), livello: o.livello === 1 || o.livello === 3 ? o.livello : 2, ogni: typeof o.ogni === 'string' && Object.hasOwn(NOMI_OGNI, o.ogni) ? (o.ogni as Ogni) : 'sempre', accesa: o.accesa === true, vede: o.vede !== false, scrive: o.scrive === true, creata: n(o.creata), modificata: n(o.modificata), ultima: n(o.ultima), volte: Math.round(n(o.volte)), esito: s(o.esito, 240) };
}

/** Vero se da quella volta è passato il periodo scelto. Conta il calendario: «una volta al giorno» ricomincia a mezzanotte. */
export function tocca(a: Pick<Automazione, 'ogni' | 'ultima'>, adesso: Date): boolean {
  if (a.ogni === 'sempre' || !a.ultima) return true; const u = new Date(a.ultima), lunedi = (d: Date): number => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x.getTime(); };
  if (a.ogni === 'giorno') return u.toDateString() !== adesso.toDateString(); if (a.ogni === 'settimana') return lunedi(u) !== lunedi(adesso);
  return u.getFullYear() !== adesso.getFullYear() || (a.ogni === 'mese' && u.getMonth() !== adesso.getMonth());
}
export const valgono = (a: Pick<Automazione, 'condizioni'>, s: Successo): boolean => a.condizioni.every((c) => infoCondizione(c.c)?.vale(c.v, s) ?? false);
/** Per decidere bisogna prima guardare la foto. */
export const vuoleVedere = (a: Pick<Automazione, 'condizioni'>): boolean => a.condizioni.some((c) => c.c === 'vede');
export const usaVista = (a: Pick<Automazione, 'condizioni' | 'azioni'>): boolean => vuoleVedere(a) || a.azioni.some((p) => strumento(p.strumento)?.guarda || p.strumento === 'scrivi' || p.strumento === 'titolo');

const p = (s: string, valori: Record<string, unknown> = {}): Passo => ({ strumento: s, valori });
/** Automazioni già pronte: si aggiungono con un tocco e si cambiano come le altre. Nessuna parte da sola. */
export const PRONTE: readonly (Pick<Automazione, 'nome' | 'descrizione' | 'evento' | 'azioni'> & Partial<Automazione> & { chiave: string; disegno: string })[] = [
  { chiave: 'scena', disegno: 'luccichii', nome: 'Scena pronta', descrizione: 'Trova le cose nella foto, le ritaglia e scrive nomi e azioni. Tu controlli e ritocchi.', evento: 'foto', azioni: [p('scena'), p('atmosfera', { quale: 'autunno' }), p('interfaccia', { pezzi: ['obiettivo'] })] },
  { chiave: 'idee', disegno: 'lampadina', nome: 'Idee per la foto', descrizione: 'Un titolo, qualche etichetta e i modelli che stanno bene con quella foto.', evento: 'foto', azioni: [p('scrivi', { che: 'titolo' }), p('etichetta'), p('modelli')] },
  { chiave: 'storia', disegno: 'ciak', nome: 'Storia dalle foto', descrizione: 'Mette le foto in ordine di scatto, dà un titolo e prepara i passaggi tra una scena e l’altra.', evento: 'foto-molte', condizioni: [{ c: 'almeno', v: '3' }], azioni: [p('crea', { che: 'storia' })] },
  { chiave: 'diario', disegno: 'quaderno', nome: 'Dal progetto al diario', descrizione: 'Finito un progetto, prepara la sua pagina di diario: le foto, la data, il luogo. Il racconto lo scrivi tu.', evento: 'finito', azioni: [p('diario')] },
  { chiave: 'gioco', disegno: 'joypad', nome: 'Il gioco è finito', descrizione: 'Prepara una pagina con la tua copertina, le date, il voto e le tue parole.', evento: 'gioco', azioni: [p('pagina-gioco')] },
  { chiave: 'ordine', disegno: 'graffetta', nome: 'Un po’ d’ordine', descrizione: 'Una volta a settimana guarda se ci sono progetti senza etichette, foto doppie e foto che nessuno usa.', evento: 'giorno', ogni: 'settimana', azioni: [p('organizza', { che: 'progetti' }), p('doppioni'), p('inutili')] },
  { chiave: 'anno', disegno: 'stella', nome: 'L’anno in un album', descrizione: 'A gennaio raccoglie in un album ciò che hai scritto e fotografato l’anno prima.', evento: 'giorno', ogni: 'anno', condizioni: [{ c: 'mese', v: '1' }], azioni: [p('riepilogo', { scorso: true })] },
  { chiave: 'stile', disegno: 'matita', nome: 'Lo stesso stile dappertutto', descrizione: 'Con un tocco dà a tutte le scene del progetto la stessa luce e la stessa grana.', evento: 'mano', livello: 3, azioni: [p('ovunque'), p('atmosfera', { quale: 'autunno' }), p('regola', { grana: 14 })] },
];
export const daPronta = (x: (typeof PRONTE)[number]): Automazione => { const { chiave: _, disegno: _d, ...a } = x; return nuovaAutomazione({ ...a, azioni: structuredClone(a.azioni) as Passo[], condizioni: structuredClone(a.condizioni ?? []) }); };
