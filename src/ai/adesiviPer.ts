// Quali disegni stanno bene con ciò che si vede in una foto: impronte per il cane, onde per il mare. È una tabella, non un modello: si legge e si corregge.
import { disegno } from '../modelli/disegni.ts';

/** cose riconosciute (chiavi di cose.ts) = disegni (chiavi di disegni.ts), i più adatti per primi. */
const TABELLA = `
cane lupo volpe felino=zampa cane orme cuoricini
gatto=zampa gatto cuoricini luccichii
cavallo pecora mucca maiale lama cammello criceto coniglio riccio scoiattolo tasso=zampa coniglio foglia cuoricini
cervo orso panda scimmia elefante zebra giraffa animale=cervo foglia pino orme
uccello gallina anatra=uccello rondine piuma nota
gufo=gufo luna stella piuma
pesce balena medusa tartaruga granchio stella sub=onda pesce medusa conchiglia increspature
rana lucertola serpente chiocciola insetto libellula ragno=foglia chiocciola goccia coccinella
farfalla ape coccinella fiore pianta vaso serra=farfalla fiore ape coccinella
persona=cuore luccichii pensiero raggi
spiaggia molo scogliera surf nave barca=onda conchiglia gabbiani ancora barca sole
lago fontana secchio=increspature goccia onda foglia
montagna valle vulcano=montagna pino nuvola sole bussola
sci=fiocco montagna pino
tenda-campeggio camper=tenda falo luna costellazione
faro=faro onda gabbiani luna
chiesa castello torre ponte statua muro steccato fienile=palazzi uccello luna foglia
negozio libreria-negozio ristorante cinema palco semaforo cartello stop idrante parchimetro taxi autobus=palazzi strada cartello segnaposto
biblioteca libreria libro quaderno menu=libro matita virgolette occhiali
auto moto furgone fuoristrada trattore distributore=strada furgone mappa segnaposto
bicicletta=bicicletta strada sole mappa
treno=binari valigia mappa clessidra
aereo=aereo nuvola valigia mappa
valigia zaino borsa bussola binocolo=valigia mappa bussola segnaposto
chitarra piano violino batteria fiato microfono radio altoparlante lettore cassetta=nota spartito cuffie cassetta suono
fotocamera polaroid proiettore telecamera=fotocamera istantanea rullino pellicola
tazza caffe caffettiera teiera bicchiere vino bottiglia=tazza bicchiere luccichii cuore
torta ciambella gelato frutta banana mela arancia pizza pane panino piatto ciotola=pizza ciambella ghiacciolo cuore
fungo=fungo foglia pino coccinella
candela lampada torcia lampadina=candela lampadina luccichii stella
ombrello=ombrello pioggia goccia nuvola
palloncino regalo giostra=palloncino coriandoli ruota regalo
aquilone altalena pallone frisbee skateboard=aquilone altalena sole skateboard
joystick televisore schermo computer mouse tastiera=joypad televisore a-cerchiata mouse-cerchio
telefono busta cassetta-posta=telefono lettera fumetto
orologio clessidra=orologio clessidra riavvolgi
finestra porta tenda letto divano cuscino coperta=finestra luna sedia lampada
occhiali cappello scarpa maglia=occhiali cappello scarpa felpa
peluche puzzle=cuore stella puzzle palloncino
zucca=foglia luna gufo candela`;

const MAPPA: ReadonlyMap<string, readonly string[]> = new Map(TABELLA.trim().split('\n').flatMap((r) => { const [a, b] = r.split('='); return a!.split(' ').map((k): [string, string[]] => [k, b!.trim().split(' ')]); }));
/** I disegni per una fila di cose, dalla più importante. Prima uno per ciascuna cosa, poi i secondi: così nella riga c'entrano tutte. */
export function adesiviPer(cose: readonly string[], quanti = 8): string[] {
  const file = cose.map((c) => [...(disegno(c) ? [c] : []), ...(MAPPA.get(c) ?? [])]), l: string[] = [];
  for (let giro = 0; l.length < quanti && giro < 8; giro++) for (const f of file) { const k = f[giro]; if (k && !l.includes(k) && disegno(k) && l.length < quanti) l.push(k); }
  return l;
}
