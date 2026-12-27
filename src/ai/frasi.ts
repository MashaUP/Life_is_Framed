// Testi suggeriti senza alcun modello: si parte da ciò che si sa davvero (data e ora dello scatto, luogo scritto dalla persona, cose riconosciute)
// e si aggiungono frasi generiche, che non raccontano fatti. Ogni proposta dice da dove viene, così non si scambia per un ricordo vero.
import { data, t, tn } from '../nucleo/lingue.ts';
import type { CategoriaSoggetto } from '../nucleo/tipi.ts';

/** «dati» = metadati o parole della persona, «visto» = riconosciuto nella foto, «idea» = inventato: è solo uno spunto. */
export type Origine = 'dati' | 'visto' | 'idea';
export const NOMI_ORIGINE: Record<Origine, string> = { dati: 'dai tuoi dati', visto: 'da ciò che si vede', idea: 'idea inventata' };
export interface Proposta { testo: string; origine: Origine }
/** Ciò che si sa della foto o del progetto. «ora» è null se la foto non la dice. */
export interface Fatti { cose: { nome: string; categoria: CategoriaSoggetto }[]; luogo: string; giorno: string; ora: number | null; foto: number; tag: readonly string[] }

const maiuscola = (s: string): string => s.charAt(0).toLocaleUpperCase() + s.slice(1);
const inData = (g: string, o: Intl.DateTimeFormatOptions): string => { const [a, m, d] = g.split('-').map(Number); return a ? data(new Date(a, (m || 1) - 1, d || 15), o) : ''; };
/** Mattina, pomeriggio, sera, notte: solo se l'ora dello scatto c'è. */
const momento = (o: number | null): string => (o === null ? '' : o < 5 ? t('notte') : o < 12 ? t('mattina') : o < 18 ? t('pomeriggio') : o < 22 ? t('sera') : t('notte'));
const p = (testo: string, origine: Origine): Proposta[] => (testo ? [{ testo, origine }] : []);
/** Sceglie senza caso: la stessa foto riceve sempre le stesse proposte, foto diverse ne ricevono di diverse. */
const giro = <T>(l: readonly T[], seme: number, quanti: number): T[] => { const r: T[] = [], passo = [3, 5, 7][seme % 3]!; for (let i = 0; r.length < Math.min(quanti, l.length) && i < l.length * 8; i++) { const x = l[(seme + i * passo) % l.length]!; if (!r.includes(x)) r.push(x); } for (const x of l) if (r.length < Math.min(quanti, l.length) && !r.includes(x)) r.push(x); return r; };
export const seme = (s: string): number => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 9973; };

const TITOLI = ['Fermo immagine', 'Prima che cambi la luce', 'Un momento così', 'Il posto di sempre', 'Quello che resta', 'Senza dirlo a nessuno', 'La prima di molte', 'Ancora cinque minuti', 'Come se niente fosse', 'Tutto il resto dopo'];
const DIDASCALIE = ['proprio così', 'senza fretta', 'da ricordare', 'uno di quei giorni', 'niente di speciale, e invece', 'ancora un po’', 'qui è cominciato tutto', 'poi abbiamo riso', 'prima di tornare', 'il rumore, la luce, tutto'];
const BATTUTE: Record<CategoriaSoggetto, readonly string[]> = {
  persona: ['Aspetta. Voglio ricordarmelo così.', 'Dici che ce ne accorgeremo, quando sarà passato?', 'Non guardare in camera. Ecco, perfetto.', 'E adesso?', 'Rimaniamo ancora un po’.', 'Promettimi che ci torniamo.'],
  animale: ['Ehi, tu. Non scappare.', 'Chissà che cosa ha visto oggi.', 'Mi sta guardando. O guarda me, o guarda il panino.', 'Fermo così… quasi…', 'Lui sì che ha capito tutto.', 'Piano. Un passo alla volta.'],
  oggetto: ['Questo ha una storia, me lo sento.', 'L’avevo dimenticato qui?', 'Se potesse parlare…', 'Meglio non toccare niente.', 'Lo tengo. Non so ancora perché.', 'C’è scritto qualcosa, qui sotto.'],
  luogo: ['È più piccolo di come lo ricordavo.', 'Qui il tempo va più piano.', 'Riconoscerei questo posto a occhi chiusi.', 'Da che parte si comincia?', 'Non c’è nessuno. Ancora meglio.', 'Tra un’ora qui sarà tutto diverso.'],
};
const SCELTE: Record<CategoriaSoggetto, readonly (readonly [string, string, string])[]> = {
  persona: [['Che cosa le dico?', 'La verità', 'Che va tutto bene'], ['Mi avvicino?', 'Sì, adesso', 'Aspetto ancora']],
  animale: [['Lo chiamo?', 'Piano, per nome', 'Resto fermo'], ['E se fosse di qualcuno?', 'Cerco il padrone', 'Lo porto con me']],
  oggetto: [['Che cosa ne faccio?', 'Lo prendo', 'Lo lascio dov’è'], ['Guardo dentro?', 'Solo un attimo', 'Meglio di no']],
  luogo: [['Da che parte?', 'Avanti, verso la luce', 'Indietro, da dove vengo'], ['Entro?', 'Sì', 'Prima busso']],
};

export function titoli(f: Fatti, s: number, quanti = 5): Proposta[] {
  const c = f.cose.map((x) => x.nome), mese = inData(f.giorno, { month: 'long' }), q = momento(f.ora), l: Proposta[] = [];
  if (f.luogo) l.push(...p(q ? `${f.luogo}, ${q}` : mese ? `${f.luogo}, ${mese}` : f.luogo, 'dati'));
  if (c[0] && c[1] && c[0] !== c[1]) l.push(...p(t('{1} e {2}', c[0], c[1].toLocaleLowerCase()), 'visto')); else if (c[0]) l.push(...p(q ? `${c[0]}, ${q}` : c[0], 'visto'));
  if (!f.luogo && f.giorno) l.push(...p(maiuscola(inData(f.giorno, { day: 'numeric', month: 'long' })), 'dati'));
  return [...l, ...giro(TITOLI, s, Math.max(2, quanti - l.length)).map((x): Proposta => ({ testo: t(x), origine: 'idea' }))].slice(0, quanti);
}
export function didascalie(f: Fatti, s: number, quanti = 5): Proposta[] {
  const l: Proposta[] = [], giorno = inData(f.giorno, { day: 'numeric', month: 'long', year: 'numeric' });
  if (f.luogo || giorno) l.push(...p([f.luogo, giorno].filter(Boolean).join(', '), 'dati'));
  if (f.cose[0]) l.push(...p(f.cose.slice(0, 3).map((x, i) => (i ? x.nome.toLocaleLowerCase() : x.nome)).join(', '), 'visto'));
  return [...l, ...giro(DIDASCALIE, s, quanti).map((x): Proposta => ({ testo: t(x), origine: 'idea' }))].slice(0, quanti);
}
/** Una descrizione fatta solo di ciò che è scritto nei dati o si vede: niente che non si possa controllare. */
export function descrizioni(f: Fatti): Proposta[] {
  const giorno = inData(f.giorno, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), foto = tn(f.foto, 'Una foto', '{1} foto'), quando = giorno && f.luogo ? t('{1}: {2}, {3}.', foto, f.luogo, giorno) : giorno ? `${foto}, ${giorno}.` : f.luogo ? `${foto}: ${f.luogo}.` : '', c = f.cose.slice(0, 4).map((x) => x.nome.toLocaleLowerCase()), vede = c.length ? t('Si vedono: {1}.', c.join(', ')) : '', q = momento(f.ora);
  return [...p([quando, vede].filter(Boolean).join(' '), vede && !quando ? 'visto' : 'dati'), ...p(quando && vede ? vede : '', 'visto'), ...p(q && f.cose[0] ? `${f.cose[0].nome}, ${q}.` : '', 'visto')];
}
const chi = (f: Fatti): CategoriaSoggetto => f.cose[0]?.categoria ?? 'luogo';
export const battute = (f: Fatti, s: number, quanti = 4): Proposta[] => giro(BATTUTE[chi(f)], s, quanti).map((x) => ({ testo: t(x), origine: 'idea' }));
export const scelte = (f: Fatti, s: number): { domanda: string; opzioni: string[] }[] => giro(SCELTE[chi(f)], s, 2).map(([d, a, b]) => ({ domanda: t(d), opzioni: [t(a), t(b)] }));
