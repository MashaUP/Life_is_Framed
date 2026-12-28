// I nomi delle cose e dei disegni, al singolare e al plurale, in cinque lingue. Si confrontano parole intere: con le sole radici «foglio» diventa una foglia, «porto» una porta e «cani» niente.
import { DISEGNI } from '../modelli/disegni.ts';
import { linguaApp, t } from '../nucleo/lingue.ts';
import type { Lingua } from '../nucleo/tipi.ts';
import { COSE } from './cose.ts';
import { dentro, semplice } from './testo.ts';

const senzaUltima = (p: string, n = 1): string => p.slice(0, -n);
/** I plurali possibili di una parola sola. Se una regola ne produce uno che non esiste non fa danno: nessuno lo scriverà. */
const PLURALI: Readonly<Record<Lingua, (p: string) => string[]>> = {
  it: (p) => (/ie$/.test(p) ? [] : /[cg]ia$/.test(p) ? [`${senzaUltima(p)}e`, ...(/[^aeiou][cg]ia$/.test(p) ? [`${senzaUltima(p, 2)}e`] : [])] : /[cg]a$/.test(p) ? [`${senzaUltima(p)}he`] : /[cg]o$/.test(p) ? [`${senzaUltima(p)}hi`, `${senzaUltima(p)}i`] : /io$/.test(p) ? [senzaUltima(p)] : /(?:ista|pianeta|panorama)$/.test(p) ? [`${senzaUltima(p)}i`] : /a$/.test(p) ? [`${senzaUltima(p)}e`] : /[oe]$/.test(p) ? [`${senzaUltima(p)}i`] : []),
  en: (p) => (/^(?:fish|sheep|deer)$/.test(p) ? [] : /(?:^|wo)man$/.test(p) ? [p.replace(/an$/, 'en')] : p === 'mouse' ? ['mice'] : p === 'goose' ? ['geese'] : /(?:s|x|z|ch|sh)$/.test(p) ? [`${p}es`] : /[^aeiou]y$/.test(p) ? [`${senzaUltima(p)}ies`] : /[^f]fe?$/.test(p) ? [p.replace(/fe?$/, 'ves'), `${p}s`] : [`${p}s`]),
  fr: (p) => (p === 'oeil' ? ['yeux'] : /[sxz]$/.test(p) ? [] : /(?:eau|eu|ou)$/.test(p) ? [`${p}x`, `${p}s`] : /al$/.test(p) ? [`${senzaUltima(p)}ux`, `${p}s`] : [`${p}s`]),
  de: (p) => (/e$/.test(p) ? [`${p}n`] : /(?:e[lrn]|lein)$/.test(p) ? [`${p}n`, `${p}s`] : /s$/.test(p) ? ['e', 'en', 'er', 'ern', 'se', 'sen'].map((x) => p + x) : ['e', 'en', 'er', 'ern', 's', 'es'].map((x) => p + x)),
  es: (p) => (/z$/.test(p) ? [`${senzaUltima(p)}ces`] : /[aeiou]$/.test(p) ? [`${p}s`] : /s$/.test(p) ? [] : [`${p}es`]),
};
/** «Macchina fotografica» → anche «macchine fotografiche»: cambia la prima parola, l'ultima o tutte. Il primo della lista è il nome com'è. */
export function forme(nome: string, l: Lingua): string[] {
  const w = semplice(nome).split(' '), f = w.map((x) => PLURALI[l](x)); if (w.length < 2) return [w[0]!, ...f[0]!];
  return [...new Set([w.join(' '), ...f[0]!.map((x) => [x, ...w.slice(1)].join(' ')), ...f.at(-1)!.map((x) => [...w.slice(0, -1), x].join(' ')), w.map((x, i) => f[i]![0] ?? x).join(' ')])];
}

/** Certi disegni si chiamano al plurale («Gabbiani», «Palazzi»): se ne può chiedere anche uno. */
const singolari = (nome: string, l: Lingua): string[] => { const p = semplice(nome); if (p.includes(' ')) return []; return l === 'it' ? { cuffie: ['cuffia'], orme: ['orma'], virgolette: ['virgoletta'] }[p] ?? (/i$/.test(p) ? [`${senzaUltima(p)}o`, `${senzaUltima(p)}io`] : []) : l === 'de' ? (/en$/.test(p) ? [senzaUltima(p), senzaUltima(p, 2)] : []) : /[^s]s$/.test(p) && p.length > 4 ? [senzaUltima(p)] : []; };
/** Altri modi di dire le stesse cose, parola per parola. */
const ALTRI: Readonly<Record<Lingua, string>> = {
  it: 'persona:persona persone gente qualcuna ragazzo ragazza ragazzi ragazze uomo uomini donna donne bambino bambina bambini bambine viso visi volto volti faccia facce amico amica amici amiche;gatto:gatta gatte micio micia mici gattino gattina gattini gattine gattone;cane:cagna cagnolino cagnolina cagnolini cucciolo cuccioli;uccello:uccellino uccellini;auto:macchina macchine automobile automobili;bicicletta:bici;telefono:cellulare cellulari smartphone;televisore:tv televisione;computer:pc portatile;fotocamera:fotocamera fotocamere;fiore:fiorellino fiorellini;barca:barchetta barche',
  en: 'persona:person people man men woman women girl girls boy boys child children kid kids face faces friend friends;gatto:kitty kitten kittens;cane:puppy puppies;auto:automobile;bicicletta:bike bikes;telefono:smartphone cellphone;televisore:television;aereo:plane planes;fotocamera:cameras',
  fr: 'persona:personne personnes gens homme hommes femme femmes fille filles garcon garcons enfant enfants visage visages ami amie amis amies;gatto:chaton chatons minou;cane:chienne chiot chiots;telefono:smartphone portable;televisore:tele tv',
  de: 'persona:person personen mensch menschen mann manner frau frauen madchen junge jungen kind kinder gesicht gesichter freund freunde freundin;gatto:kater katzchen;cane:welpe welpen hundchen;auto:wagen;bicicletta:rad;telefono:handy handys smartphone;televisore:tv',
  es: 'persona:persona personas gente hombre hombres mujer mujeres chico chica chicos chicas nino nina ninos ninas cara caras amigo amiga amigos amigas;gatto:gata gatas gatito gatita gatitos;cane:perra perrito perrita perritos cachorro cachorros;bicicletta:bici bicis;telefono:movil moviles smartphone;televisore:tele tv television;fumetto:tebeo tebeos',
};
/** Nomi che in un'altra lingua vogliono dire tutt'altro («scène» è un palco, «scene» no): valgono solo se l'app parla la loro lingua. */
const FALSI = new Set('scene carta seta vela cometa cubo see four pain pull mono brief hut tie safe box fan lit collar manta mando bol mesa cama tarta bar ente tier bank batte manette stage sign kind cara junge rad portable mann torch plate glas pier pont mur tal lac vin sac'.split(' '));
/** Articoli e paroline: uguali al nome di qualcosa (in francese «des» è anche più di un dado), ma non lo sono quasi mai. */
const MAI = new Set('a i e o y il lo la le li gli un una uno di de des du les une the an and of to at on in der die das den dem ein eine el los las al con mit avec with sur son ses et und se si su mi me'.split(' '));
/** Le cose che sono anche un disegno della Libreria con lo stesso significato (una «tenda» no: di là è un sipario). */
const ANCHE_DISEGNI = new Map('gatto cane uccello gufo cervo volpe coniglio balena tartaruga chiocciola medusa farfalla coccinella ape pesce bicicletta aereo furgone panchina zaino ombrello valigia aquilone skateboard tazza ciotola pizza ciambella fungo sedia fiore televisore telefono orologio clessidra forbici libro quaderno chitarra cassetta lampada torcia candela occhiali cappello scarpa bussola porta altalena faro montagna barca fotocamera persona polaroid:istantanea busta:lettera palloncino:mongolfiera'.split(' ').map((x) => x.split(':') as [string, string?]).map(([a, b]) => [a, b ?? a]));

/** Parola o frase → chiave. Le frasi stanno a parte, dalla più lunga: «macchina fotografica» si legge prima di «macchina». */
interface Indice { parole: Map<string, string>; frasi: [string, string][]; /** Solo i nomi veri, senza le chiavi. */ propri: Set<string>; /** Le parole che ne indicano più di uno. */ molti: Set<string> }
type Voce = readonly [nome: string, lingua: Lingua, chiave: string, proprio?: boolean];
function indicizza(voci: readonly Voce[]): Indice {
  const mia = linguaApp(), tutte = new Map<string, string>(), propri = new Set<string>(), molti = new Set<string>('uomini gente children people gens kinder'.split(' '));
  // Prima la lingua dell'app, poi le altre; in ciascuna prima i nomi com'è scritti, poi i plurali
  for (const casa of [true, false]) for (const plurali of [false, true]) for (const [nome, l, chiave, proprio = true] of voci) {
    if ((l === mia) !== casa) continue; const f = forme(nome, l); if (plurali) for (const x of f.slice(1)) molti.add(x);
    for (const x of plurali ? f.slice(1) : f.slice(0, 1)) { if (MAI.has(x) || (!casa && FALSI.has(x))) continue; if (!tutte.has(x)) tutte.set(x, chiave); if (proprio && tutte.get(x) === chiave) propri.add(x); }
  }
  const l = [...tutte]; return { parole: new Map(l.filter(([x]) => !x.includes(' '))), frasi: l.filter(([x]) => x.includes(' ')).sort((a, b) => b[0].length - a[0].length), propri, molti };
}
const LINGUE: readonly Lingua[] = ['it', 'en', 'fr', 'de', 'es'];
const vociCose = (): Voce[] => [...[...COSE.values()].flatMap((c) => LINGUE.map((l): Voce => [c.nomi[l], l, c.chiave])), ...LINGUE.flatMap((l) => ALTRI[l].split(';').flatMap((x) => { const [k, v] = x.split(':') as [string, string]; return v.split(' ').map((p): Voce => [p, l, k]); }))];
const vociDisegni = (): Voce[] => [...DISEGNI.flatMap((d): Voce[] => [[t(d.nome), linguaApp(), d.chiave], [d.nome, 'it', d.chiave], [d.chiave.replaceAll('-', ' '), 'it', d.chiave, false]]), ...DISEGNI.flatMap((d) => singolari(t(d.nome), linguaApp()).map((x): Voce => [x, linguaApp(), d.chiave, false])) /* dopo tutti i nomi: «cerchio» è il disegno che si chiama così, non uno dei «Cerchi» */, ...vociCose().flatMap(([n, l, k]): Voce[] => { const d = ANCHE_DISEGNI.get(k); return d ? [[n, l, d]] : []; })];
let fatti: { lingua: string; cose: Indice; disegni: Indice } | null = null;
const indici = (): NonNullable<typeof fatti> => (fatti?.lingua === linguaApp() ? fatti : (fatti = { lingua: linguaApp(), cose: indicizza(vociCose()), disegni: indicizza(vociDisegni()) }));

/** Un nome già riconosciuto si scrive così nella frase, perché le sue parole non vengano lette una seconda volta con un altro senso. Un «+» in fondo dice che era al plurale. */
const SEGNI = { cose: 'zz', disegni: 'yy' } as const;
export type Elenco = keyof typeof SEGNI;
/** Tutto ciò che si riconosce, nell'ordine in cui è scritto. */
function cerca(q: Elenco, s: string): string[] {
  const i = indici()[q], l: [number, string][] = []; let r = ` ${s} `, qui = 0;
  for (const [f, k] of i.frasi) { const a = r.indexOf(` ${f} `); if (a >= 0) { l.push([a, k]); r = `${r.slice(0, a + 1)}${'·'.repeat(f.length)}${r.slice(a + 1 + f.length)}`; } }
  for (const p of r.split(' ')) { const k = p.startsWith(SEGNI[q]) ? p.slice(2).replace('+', '') : i.parole.get(p); if (k) l.push([qui, k]); qui += p.length + 1; }
  return [...new Set(l.sort((a, b) => a[0] - b[0]).map(([, k]) => k))];
}
export const coseIn = (s: string): string[] => cerca('cose', s);
export const disegniIn = (s: string): string[] => cerca('disegni', s);
/** Vero se nella frase quella cosa è al plurale, o se si dice quante: «i gatti», «tutti i cani», «due persone». */
export function piuDiUno(s: string, chiave: string, quanti: number | null): boolean {
  const i = indici().cose, r = ` ${s} `; if ((quanti ?? 1) > 1 || dentro('tutti|tutte|entrambi|entrambe|all|both|tous|toutes|les deux|alle|beide|beiden|todos|todas|ambos|ambas', s)) return true;
  return r.includes(` ${SEGNI.cose}${chiave}+ `) || [...i.parole, ...i.frasi].some(([f, k]) => k === chiave && i.molti.has(f) && r.includes(` ${f} `));
}
/** Segna nella frase i nomi di più parole e, se uno dei «soli» (ciò che resta della frase senza verbi e articoli) è un nome intero, anche quello. */
export function segna(q: Elenco, s: string, soli: readonly string[], tranne: ReadonlySet<string>): string {
  const i = indici()[q], segno = (f: string, k: string): string => ` ${SEGNI[q]}${k}${i.molti.has(f) ? '+' : ''} `; let r = ` ${s} `;
  for (const [f, k] of i.frasi) if (!tranne.has(k) && i.propri.has(f) && r.includes(` ${f} `)) r = r.replace(` ${f} `, segno(f, k));
  for (const x of soli) { const k = i.propri.has(x) ? i.parole.get(x) : undefined; if (k && !tranne.has(k)) return r.replace(` ${x} `, segno(x, k)).trim(); }
  return r.trim();
}
/** Le parole di tutti i nomi, per sapere che cosa è scritto giusto. I plurali tedeschi qui sono fatti a regola e non sempre esistono: restano fuori. */
export const paroleNomi = (): string[] => [...new Set([...vociDisegni(), ...vociCose()].flatMap(([n, l]) => forme(n, l).slice(0, l === 'de' ? 1 : undefined)).flatMap((x) => x.split(' ')))];
/** Le parole che indicano queste cose, come voci per `dentro`. */
export const paroleDi = (chiavi: readonly string[]): string => { const { cose } = indici(); return [...cose.frasi, ...cose.parole].flatMap(([f, k]) => (chiavi.includes(k) ? [f] : [])).join('|') || 'qqq'; };
/** Tutti i modi di scrivere la stessa cosa: «cani» → cane, cani, dog, dogs… Vuoto se non è il nome di niente. */
export function sinonimi(parola: string): string[] { const { cose } = indici(), k = cose.parole.get(semplice(parola)); return k ? [...cose.parole].filter(([, x]) => x === k).map(([x]) => x) : []; }
