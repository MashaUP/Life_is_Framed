# Dati

## Dove stanno

IndexedDB, archivio `life-is-framed`, versione 1. Nel browser appartiene al sito; nell'app Android sta nella memoria privata dell'app. Alla prima scena salvata l'app chiede al browser di non cancellarlo quando ha poco spazio.

| Tabella | Contenuto |
| --- | --- |
| `progetti` | Un progetto per riga: pagine, elementi, tema, data, luogo, gioco collegato |
| `risorse` | Foto originali, maschere, adesivi, miniature, font, copertine |
| `versioni` | Copie precedenti dei progetti, per tornare indietro |
| `diario`, `ricordi`, `luoghi` | Pagine personali, ricordi sciolti, posti |
| `franchise`, `giochi`, `copie`, `ricordiGioco` | Collezione |
| `sfide`, `sfideFatte` | Sfide proprie e stato di tutte |
| `libreria` | Adesivi, temi, modelli, stili, interazioni, dialoghi e composizioni, atmosfere, font, raccolte, formati personali |
| `valori` | Preferenze |

I tipi sono in `src/nucleo/tipi.ts` (progetti) e `src/dati/tipi-dati.ts` (tutto il resto).

## Progetti

```
Progetto  schema, tipo, titolo, revisione, tema, lingua, data, luogo, giocoId…
└─ Pagina  w × h, modo (gioco, diario, ibrido), sfondo, durata, transizione, note
   └─ Elemento  id, nome, x, y, rotazione, scala, opacità, visibile, bloccato, gruppo, dietro
```

Elementi: foto, soggetto, azioni, nome, testo, dialogo, scelta, tasto, adesivo, disegno, freccia, biglietto, fumetto, effetto, interfaccia, capitolo, mirino, confronto.

- Un **soggetto** punta a una foto e a una maschera. Nomi e azioni puntano al soggetto. Spostando la foto si muove tutto.
- La **maschera** vive nello spazio della foto originale: ritagli e rotazioni non la rovinano.
- Una **foto** conserva ritaglio, giri e regolazioni come numeri. L'originale è una risorsa a parte, usata da quanti progetti si vuole.
- Ogni elemento ha un **seme**, che rende ripetibile il tratto a mano.

## Salvataggio sicuro

- Si salva da solo 0,7 secondi dopo l'ultima modifica, quando si cambia scheda e quando si chiude.
- Ogni scrittura è una transazione: se si interrompe, resta la versione di prima.
- Il progetto ha un numero di revisione. Se è aperto in due schede, la seconda se ne accorge e propone di salvare una copia: nessuna sovrascrive l'altra.
- Ogni 4 minuti di lavoro si conserva una versione precedente (menu dell'editor › Versioni precedenti; se ne tengono dieci).
- Se lo spazio finisce, l'app lo dice, tiene il lavoro in memoria e riprova.
- Riaprendo l'app dopo una chiusura improvvisa, la Home propone di riprendere da lì.
- Nell'app Android c'è anche una [seconda copia](#seconda-copia-su-android).

## Eliminare, e ripensarci

- Dopo un'eliminazione per sette secondi c'è «Annulla», che rimette tutto: le copie di un gioco, le versioni di un progetto, le foto.
- Le foto e le maschere che nessuno cita più si cancellano quando «Annulla» è sparito e mezzo minuto dopo ogni avvio. Quelle importate da meno di un giorno aspettano. «Togli le foto non usate», nelle Impostazioni, lo fa subito.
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

## Backup

Un file `.lifeframed` è uno ZIP:

```
manifesto.json   format "life-is-framed", schema 1, tipo, versione dell'app, conteggi, elenco delle risorse
dati.json        le tabelle
risorse/…        foto, maschere, font e adesivi, così come sono
```

Ne esistono tre tipi: `completo`, `progetto` (menu del progetto › Salva come file) e `libreria` (Libreria › I tuoi).

**Fare un backup:** Impostazioni › Dati e backup › «Fai un backup». Nel browser finisce nei download, su Android in Documenti/Life is Framed.

**Ripristinare:** stesso posto, «Ripristina». L'app controlla formato, codici di controllo e ogni riga, dice che cosa contiene e chiede se aggiungere ai dati presenti o sostituirli. Finché non si conferma non scrive niente. Righe non valide restano fuori e vengono contate.

Un backup di una versione più nuova dell'app viene rifiutato con un messaggio, senza toccare i dati.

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
- `tests/dati/backup-schema-1.lifeframed` è un backup vero fatto con la 1.0.0. Non si rigenera mai: a ogni versione una prova controlla che si riapra tutto.
