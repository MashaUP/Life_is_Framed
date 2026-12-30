# Dati

## Dove stanno

IndexedDB, archivio `life-is-framed`, versione 1. Nel browser appartiene al sito; nell'app Android sta nella memoria privata dell'app. Alla prima scena salvata l'app chiede al browser di non cancellarlo quando ha poco spazio.

| Tabella | Contenuto |
| --- | --- |
| `progetti` | Un progetto per riga: pagine, elementi, tema, data, luogo, gioco collegato |
| `risorse` | Foto originali, maschere, adesivi, suoni, miniature, font, copertine. Foto e suoni possono avere nome, descrizione, etichette e «tienila nella Libreria» |
| `versioni` | Copie precedenti dei progetti, per tornare indietro |
| `diario`, `ricordi`, `luoghi` | Pagine personali, ricordi sciolti, posti |
| `franchise`, `giochi`, `copie`, `ricordiGioco` | Collezione |
| `sfide`, `sfideFatte` | Sfide proprie e stato di tutte |
| `libreria` | Adesivi, temi, modelli, stili, interazioni, dialoghi e composizioni, atmosfere, font, raccolte, formati personali |
| `valori` | Una riga per ogni elenco piccolo: `preferenze`, `moodboard`, `personaggi`, `nomi-imparati`, `automazioni`, `pacchetti` presi e fatti. Solo su questo dispositivo, fuori dai backup: `cestino-…` (ciò che si è eliminato), `esportazioni`, `assistente-storia`, `assistente-consumi`, `cartella` e `cartella-stato`, `cronologia-…` di ogni progetto |

I tipi sono in `src/nucleo/tipi.ts` (progetti) e `src/dati/tipi-dati.ts` (tutto il resto).

## Progetti

```
Progetto  schema, tipo, titolo, revisione, tema, lingua, data, luogo, giocoId…
├─ TracciaAudio  risorsa, genere, scena a cui è legata, inizio, durata, volume, entrata, uscita
└─ Pagina  w × h, modo (gioco, diario, ibrido), sfondo, durata, transizione, note, camera, capitolo, poi
   └─ Elemento  id, nome, x, y, rotazione, scala, opacità, visibile, bloccato, gruppo, dietro, entrata, uscita
```

Elementi: foto, soggetto, azioni, nome, testo, dialogo, scelta, tasto, adesivo, disegno, freccia, biglietto, fumetto, effetto, interfaccia, capitolo, mirino, confronto.

- Un **soggetto** punta a una foto e a una maschera. Nomi e azioni puntano al soggetto. Spostando la foto si muove tutto.
- La **maschera** vive nello spazio della foto originale: ritagli e rotazioni non la rovinano.
- Una **foto** conserva ritaglio, giri e regolazioni come numeri. L'originale è una risorsa a parte, usata da quanti progetti si vuole. «Raddrizza» è l'unica che crea una foto nuova: ricorda da quale viene, e si torna indietro.
- Un **suono dell'app** è un file come gli altri, con in più la `ricetta` da cui è nato («pioggia/2»): la stessa versione non si salva due volte.
- Un **personaggio** sta in `personaggi`. Le battute ne copiano nome, colore e ritratto, così un progetto si apre anche dove quel personaggio non c'è.
- Una **scelta** può portare a un'altra scena (`vai`), e una scena può dire che cosa viene dopo (`poi`). Eliminando una scena spariscono i salti e i suoni che la citavano.
- Ogni elemento ha un **seme**, che rende ripetibile il tratto a mano.
- La **foto dipinta** sono cinque numeri tra le regolazioni (`quadro…`). Il quadro non si salva: si rifà dalla foto.

## Salvataggio sicuro

- Si salva da solo 0,7 secondi dopo l'ultima modifica, quando si cambia scheda e quando si chiude.
- Ogni scrittura è una transazione: se si interrompe, resta la versione di prima. Finisce con `commit()`, così la conferma parte insieme ai dati e la pagina può chiudersi anche subito dopo. Gli elenchi in `valori` e le note di foto e suoni si leggono e riscrivono nella stessa transazione (`aggiorna`): due modifiche ravvicinate non si cancellano a vicenda.
- Il progetto ha un numero di revisione. Se è aperto in due schede, la seconda se ne accorge e propone di salvare una copia: nessuna sovrascrive l'altra.
- Gli ultimi 40 passi di «Annulla» restano nella riga `cronologia-…` del progetto. Valgono solo se da allora il progetto non è cambiato altrove; si tengono quelli degli ultimi otto progetti, per un mese (`src/dati/cronologia.ts`).
- Ogni 4 minuti di lavoro si conserva una versione precedente (menu dell'editor › Versioni precedenti; se ne tengono dieci).
- Se lo spazio finisce, l'app lo dice, tiene il lavoro in memoria e riprova.
- Riaprendo l'app dopo una chiusura improvvisa, la Home propone di riprendere da lì.
- Nell'app Android c'è anche una [seconda copia](#seconda-copia-su-android).

## Eliminare, e ripensarci

- Dopo un'eliminazione per sette secondi c'è «Annulla», che rimette tutto: le copie di un gioco, le versioni di un progetto, le foto. Se si continua a eliminare l'avviso resta uno, con «Annulla tutto».
- Nella stessa transazione ogni eliminazione lascia una riga `cestino-…` in `valori`, con le righe tolte e quelle cambiate. Da lì, per trenta giorni, si rimette tutto da Impostazioni › Eliminati (`src/dati/cestino.ts`). Finché c'è, le sue foto non si cancellano. Non serve una versione nuova dell'archivio.
- Le foto e le maschere che nessuno cita più, nemmeno il cestino, si cancellano quando «Annulla» è sparito e mezzo minuto dopo ogni avvio. Quelle importate da meno di un giorno aspettano. «Togli le foto non usate», nelle Impostazioni, lo fa subito.
- La pulizia si ferma finché in una scheda qualsiasi c'è una scena o una bozza aperta, un «Annulla» ancora valido o un ripristino in corso: potrebbero richiamare una foto che i dati salvati non citano più. Il blocco è uno solo per tutte le schede (`trattieniFoto` in `src/dati/progetti.ts`, Web Locks) e cade da solo se la pagina si chiude.
- Chiudere un modulo con qualcosa di scritto chiede conferma. Le pagine di diario e le schede dei giochi invece si salvano da sole.

## Collezione

```
Franchise  nome, descrizione, colore
└─ Gioco  titolo, tipo, uscita, piattaforme, copertina, voto, recensione, preferiti, campi liberi
   ├─ progresso  stato, inizio, fine, ultima volta, note
   ├─ Copia  formato, piattaforma, negozio, edizione, acquisto, prezzo, note      (0 o più)
   └─ RicordoGioco  tipo, testo, note, data, con chi, voto, foto                    (0 o più, anche senza gioco)
```

- **Possesso e partita sono indipendenti.** Il possesso si ricava dalle copie: nessuna, fisica, digitale, più formati. Lo stato della partita si segna a mano. Si può aver finito un gioco mai posseduto.
- **Le espansioni non sono giochi interi**: hanno un tipo e possono indicare il gioco a cui appartengono.
- **Il catalogo iniziale** (`src/modelli/catalogo.ts`) aggiunge solo le voci nuove rispetto alla versione già vista. Non tocca i dati personali e non fa ricomparire un gioco eliminato.
- **Le statistiche** si calcolano ogni volta dai dati salvati.
- **I collegamenti sono riferimenti**: una pagina di diario punta al gioco, non ne copia i dati. La linea del tempo legge progetti, diario, ricordi e ricordi di gioco senza duplicarli.

Dal menu «File» la collezione si esporta e si importa da sola, in JSON. All'arrivo ogni campo viene controllato, i giochi già presenti si riconoscono (identificativo, catalogo o titolo nella stessa serie) e le copie identiche non si raddoppiano. Prima di scrivere, l'app mostra che cosa cambierà.

**Come tabella (CSV):** una riga per copia, oppure una per i giochi che non si possiedono. Si rilegge anche una tabella fatta da altri: contano i nomi delle colonne, in cinque lingue. L'app dice quali ha capito e quali restano fuori. Una cella vuota non cancella niente. I voti su 10 o su 100 diventano stelle, le date si leggono in vari formati; se giorno e mese sono ambigui si legge prima il giorno.

**Da Wikidata:** `src/servizi/enciclopedia.ts` cerca il titolo, legge una voce e ne ricava uscita, sviluppatore, editore, piattaforme, serie, generi e una riga di descrizione. Si sceglie campo per campo; quelli già pieni non sono spuntati.

## Backup

Un file `.lifeframed` è uno ZIP:

```
manifesto.json   format "life-is-framed", schema 1, tipo, versione dell'app, conteggi, elenco delle risorse
dati.json        le tabelle
risorse/…        foto, maschere, font e adesivi, così come sono
```

Ne esistono quattro tipi: `completo`, `parziale` (Impostazioni › Dati e backup › Solo una parte), `progetto` (menu del progetto › Salva come file) e `libreria` (Libreria › I tuoi, oppure un pacchetto).

Un **pacchetto** è un file `libreria` con in più, nel manifesto, nome, autore, descrizione, licenza e versione. Contiene solo i pezzi scelti e i file che usano: niente preferenze, note o altri dati. Chi lo apre vede prima che cosa c'è e prende ciò che vuole.

**Fare un backup:** Impostazioni › Dati e backup › «Fai un backup». Nel browser finisce nei download, su Android in Documenti/Life is Framed.

**Ripristinare:** stesso posto, «Ripristina». L'app controlla formato, codici di controllo e ogni riga, dice che cosa contiene e chiede se aggiungere ai dati presenti o sostituirli. Finché non si conferma non scrive niente. Righe non valide restano fuori e vengono contate. Un backup parziale si può solo aggiungere. Le automazioni che arrivano così entrano spente.

**Controllare l'archivio:** stesso posto, «Controlla». Prova ad aprire ogni progetto e cerca foto e suoni che mancano, senza cambiare niente.

Un backup di una versione più nuova dell'app viene rifiutato con un messaggio, senza toccare i dati.

## Più computer con una cartella

Con Chrome o Edge si sceglie una cartella (`src/servizi/cartella.ts`). Dentro ce n'è una nostra:

```
Life is Framed/
├─ LEGGIMI.txt
├─ dispositivi/disp-….json   un file per computer: i suoi dati, l'elenco delle foto, ciò che ha eliminato
└─ risorse/…                 foto, maschere, suoni: non cambiano mai, si scrivono una volta sola
```

- Ognuno scrive solo il suo file e legge quelli degli altri: due computer non possono sovrascriversi.
- Di ogni cosa vince la versione più recente. Se un progetto è cambiato da tutte e due le parti, quella che perde resta tra le versioni precedenti.
- Un file a metà si salta, una foto ancora in viaggio si aspetta, un progetto aperto nell'editor non si tocca.
- Ciò che è stato eliminato altrove si propone, non si elimina da solo.
- Si aggiorna 15 secondi dopo una modifica e ogni 5 minuti, con l'app aperta. Preferenze e versioni precedenti restano su ogni computer.
- Le schede del catalogo mai toccate non coprono mai quelle vere, qui e nei backup (`cambiata` in `src/dati/backup.ts`).

## Seconda copia su Android

Con la memoria quasi piena Android può svuotare l'archivio di una WebView. Per questo l'app Android tiene da sola una seconda copia nei propri file privati, cartella `copia` (`src/servizi/seconda-copia.ts`).

- Parte 20 secondi dopo l'ultima modifica, al massimo una volta al minuto, e quando si lascia l'app.
- Le foto non cambiano mai: si scrivono una volta sola. I dati si scrivono interi in un file nuovo, e il vecchio si toglie solo dopo aver controllato il nuovo. Un'interruzione a metà lascia valida la copia di prima.
- All'avvio, se l'archivio è vuoto e la copia no, l'app dice che cosa contiene e chiede se riprendere. Se si rimanda, lo richiede al prossimo avvio, finché non si crea qualcosa di nuovo.
- Ciò che si elimina nell'app sparisce anche da qui. «Cancella tutti i dati» la cancella.
- Non contiene le versioni precedenti dei progetti. Occupa quanto le foto, e si spegne da Impostazioni › Dati e backup.
- Se si disinstalla l'app sparisce: **non sostituisce il backup.**

## Quando cambiano i dati

- I campi nuovi prendono un valore di partenza: `migra` in `src/dati/progetti.ts` e `completa` in `src/dati/convalida.ts`.
- Se cambia la forma di qualcosa, si aumentano `SCHEMA_PROGETTO` o `VERSIONE_DB` e si scrive il passaggio nello stesso punto, con una prova.
- I campi arrivati con la 1.3.0 (camera, comparse, suoni, capitoli, salti, visite, etichette, ricette) sono tutti facoltativi: chi apre un progetto vecchio non se ne accorge. Provato anche al contrario: la 1.2.0 riapre un backup della 1.3.0 e ignora ciò che non conosce.
- Lo stesso vale per quelli della 1.4.0: linee e dettagli dentro il contorno, carta vissuta e pila nella cornice, cambio di luce di una foto, disegni fermi, colore unico di un adesivo, foto dipinta. Nelle preferenze, le viste «elenco» e «dettagli» della Collezione si leggono come «catalogo» e «libreria».
- E per quelli della 1.5.0: com'è andata una scelta (`esito`, `coloreSi`, `coloreNo`), la freccia che parte dai tasti (`punta` e `freccia` nelle azioni) e il segno `rigidi` di una pagina in «Diario». Un'opzione può avere `glifo: null`: vuol dire senza tasto, e così resta.
- `tests/dati/backup-schema-1.lifeframed` è un backup vero fatto con la 1.0.0. Non si rigenera mai: a ogni versione una prova controlla che si riapra tutto.
