# Piano delle prove

## Come si lanciano

```bash
npm test              # controlli del repository, lint, tipi, prove di unità
npm run build         # serve prima delle prove nel browser
npm run test:e2e      # tutte le prove nel browser, circa 45 minuti su due processori
node --test tests/e2e/1-editor.test.ts          # una sola
node tests/a-caso.ts editor 7 400               # 400 azioni a caso nell'editor; «app» per il resto, «telefono» in fondo per lo schermo piccolo
BROWSER=firefox node --test tests/e2e/1-editor.test.ts   # altro browser: firefox, webkit, edge
LENTO=1 node --test tests/e2e/1-editor.test.ts  # su un computer affaticato apposta
```

Serve un Chromium: quello di sistema, Chrome, oppure `npx playwright-core install chromium`. Le prove nel browser usano il sito finito, servito sotto `/Life_is_Framed/` come su GitHub Pages, e passano dall'interfaccia: clic, trascinamenti, tasti, file scelti e scaricati. La rete verso l'esterno è bloccata.

### Una prova non scommette sul tempo

I server di GitHub sono lenti in modo irregolare: ciò che qui prende un fotogramma lì può prendere mezzo secondo. Una prova che «di solito ce la fa» prima o poi cade, e su quasi quattrocento prove basta che ne cada una. Per questo gli attrezzi comuni, in [aiuti.ts](../tests/e2e/aiuti.ts), aspettano la pagina e non l'orologio:

- `p.waitForTimeout(300)`, dopo il tempo chiesto, aspetta anche che la pagina abbia finito: archivio, animazioni, disegno.
- `foglio()` e `centro()` misurano solo ciò che sta fermo, e `disegnata()` aspetta che la scena sia ridisegnata. L'editor sa subito dov'è la foto, ma la disegna al fotogramma dopo.
- Le dita di `dita()` hanno un orologio loro: un colpetto dura 50 millesimi anche se il computer si ferma a metà. I tasti del controller finto restano giù finché l'app li ha visti.
- `finche()` riprova finché è vero; un confronto secco vale solo per ciò che è già successo.
- `seCade()` chiude ciò che una prova fallita ha lasciato aperto, e scrive dov'era arrivata. Nel registro resta la causa, non una fila di conseguenze.
- Dove c'è il caso, come nei granelli di «Polvere», la soglia si sceglie misurando molte disposizioni.
- Oggi non è sempre lo stesso giorno: i ricordi del backup di prova finiscono a dicembre 2026, e ciò che si apre sul mese di oggi può essere vuoto.

Prima di consegnare una prova nuova la si fa girare anche con `LENTO=1`: blocca la pagina ogni tanto, ritarda i fotogrammi, rallenta l'archivio. Se cade solo così, è fragile lei o è l'app che perde qualcosa quando il telefono è occupato. `7-prestazioni` è l'eccezione: misura i tempi, e rallentata non ha senso.

## Risultati della 1.6.2

Ultima esecuzione completa: 30 dicembre 2026, Linux, Chromium senza finestra. **1039 prove superate su 1039.** 645 di unità e 394 nel browser, queste in 19 minuti: quattro parti insieme su quattro processori, con lo stesso comando di GitHub. Tutti i gruppi tranne le prestazioni sono stati rifatti in condizioni peggiori, correggendo finché non è caduto più niente: con un processore solo per gruppo e l'orologio avanti al 1° gennaio 2027, e su un computer affaticato apposta (`LENTO=1`) con l'orologio avanti a luglio 2027. Le prove di unità sono passate anche il 31 dicembre, il 1° e il 31 gennaio, il 1° marzo e il 29 febbraio, sempre con l'orologio spostato.

| Gruppo | Superate | Che cosa copre |
| --- | ---: | --- |
| Unità | 645 / 645 | Riconoscimento, maschere, contorni, scelte con spunta e x, cambio di modalità dei gruppi, nome e azioni fuori dai giri, freccia dei tasti, cornici, foto dipinta, volti, sfondo dei PNG, disegni che si tracciano, copertine abbinate dal nome, disposizione, operazioni sulle pagine, riquadri delle tavole, modelli, traduzioni, ZIP, PDF, GIF, stampa, controllo dei file, pacchetti, collezione e tabelle, statistiche, linea del tempo, legami, assistente, automazioni, contenitori dei video, suoni dell'app, nomi imparati, personaggi, dati da Wikidata, foto HEIC, server facoltativo, annuncio su Discord, versioni, report; chiave e firma dell'APK, controllo dell'APK finito, passi del lavoro che lo costruisce |
| `1-editor` | 14 / 14 | Importazione, tutti gli strumenti di selezione, annulla e ripeti, nome e azioni, contorno, modalità, trascinamento, salvataggio, PNG e JPEG a piena misura, poca memoria |
| `2-studio` | 26 / 26 | Dialoghi, scelte, schermata completa, più soggetti, esplorazione fino a premere le azioni, storie, PDF, ZIP, storyboard, video, vignette, ordine e misure dei riquadri, esportazione interrotta, condivisione, confronto tra foto e scena, tutti gli effetti, animazioni, copia dello stile, disegno, ritaglio, pezzi propri, versioni |
| `3-diario-collezione` | 16 / 16 | Pagine, linea del tempo, luoghi, sfide, moduli lasciati a metà, ricordi portati su un muro, copie, partite, recensioni, filtri, statistiche, file di scambio |
| `4-dati` | 26 / 26 | File rovinati, backup completo confrontato riga per riga, due schede aperte, chiusura improvvisa, un'impostazione, un titolo e una riga di diario cambiati un attimo prima di chiudere, spazio finito, eliminare e ripensarci senza perdere le foto, eliminati di recente, temi, font, scorciatoie, link, report, backup della prima versione |
| `5-installata` | 7 / 7 | Installazione, uso a server spento, aggiornamento senza perdere dati, foto condivise che chiedono dove andare, mancato avvio, nessun contatto con altri siti |
| `6-schermi` | 31 / 31 | Undici misure da 320×568 a 2560×1440 su 45 schermate: niente fuori bordo, nome di ogni comando, larghezza usata, forma delle schede. Home a quindici misure, le sue azioni raggiunte col mouse, nomi delle icone, pagine vuote, foglio dell'editor, barra stretta, densità, finestra bassa, editor con le dita, una scena fatta con la sola tastiera, movimento ridotto |
| `7-prestazioni` | 5 / 5 | Foto da 24 megapixel, 80 elementi, 300 modifiche di fila, 1010 giochi, 301 progetti |
| `8-android` | 14 / 14 | Il codice dell'app Android con il vero ponte di Capacitor e un finto sistema: salvataggi, permessi negati, condivisione, tasto indietro, seconda copia dei dati; aggiornamento cercato, scaricato, interrotto e installato; diario chiuso con lo sblocco, widget e promemoria che si svuotano subito; scorciatoie e file `.lifeframed` ricevuti |
| `9-comandi` | 19 / 19 | Ogni cursore, tendina, levetta e casella delle proprietà di 18 tipi di pezzo cambia davvero la scena |
| `10-organizzare` | 13 / 13 | Rifiniture della selezione, livelli, gruppi, allineamento, profondità, righelli, guide, cronologia, copia, taglia e incolla anche tra scene, foto trascinate e incollate, foto che trovano posto sul muro |
| `11-eliminare` | 8 / 8 | Il cestino sulla foto, nei livelli e sui progetti, «Annulla», scelta multipla, archivio, voci della linea del tempo |
| `12-automatica` | 9 / 9 | Il permesso, la scena composta da sola, un solo passo di «Annulla», cose aggiunte e tolte con un tocco, interruzione, soggetti scelti a mano, telefono, nessuna foto in uscita |
| `13-lingue` | 12 / 12 | Lingua del dispositivo, scelta della lingua, scene, modelli ed esempi in un'altra lingua, nessun testo fuori dai dizionari, parole con due sensi, quattro lingue a quattro misure su ogni pagina e a 320 pixel nelle parti nuove |
| `14-assistente` | 18 / 18 | Bozza, applica e annulla, passi tolti, scena cambiata nel frattempo, livelli, interruzione, cronologia, spento. Motori finti: solo testo in uscita, risposte senza senso, errori, attesa scaduta, limite del giorno, consenso prima dell'invio, codice mai salvato. Automazioni e lavoro su più foto |
| `15-montaggio` | 9 / 9 | Suoni, camera, comparse, bivi, voce con un microfono finto che poi si spegne; GIF, video con l'audio e fotogrammi riaperti e misurati; video dal vivo in un browser vecchio e la sua durata; prospettiva; stampa in centimetri |
| `16-libreria` | 10 / 10 | Pacchetti fatti, guardati, presi e tolti; file guasti, con codice dentro o gonfiati; temi subito attivi, suoni, foto, moodboard, «Rifai»; Home personalizzata, una lezione dall'inizio alla fine |
| `17-raccolte` | 9 / 9 | Filtri della linea del tempo, visite, collegamenti, sfide che si contano da sole, tabelle CSV nei due sensi, conti della collezione, backup di una parte, controllo dell'archivio |
| `18-cartella` | 3 / 3 | Due profili del browser fanno da due computer: ciò che si fa su uno arriva sull'altro, vince la versione più recente, le eliminazioni si propongono, i file a metà si aspettano |
| `19-novita` | 12 / 12 | Foto HEIC, zoom sull'originale, «Annulla» dopo aver chiuso e ricaricato, video MP4 e WebM fotogramma per fotogramma riaperti e ascoltati dal codice, suoni dell'app, storie con l'assistente, richieste al plurale e «accanto a», personaggi, esempi nuovi, nomi imparati, Wikidata con risposte registrate, backup aggiunto dopo il catalogo |
| `20-come-si-vede` | 10 / 10 | Ogni esempio salvato viene confrontato con ciò che si vede: foto, contorni e tutto il resto. Un file che manca si dice prima di salvare |
| `21-foto-dipinta` | 3 / 3 | Il filtro dal cassetto, le sue regolazioni, la stessa pittura nel file a piena misura |
| `22-disegni-vivi` | 9 / 9 | Ogni cornice cambia davvero la pagina, istantanea accanto, tasti spenti, linee dentro la sagoma, PNG propri con e senza sfondo, disegni vivi, luce che cambia, anteprima e video di una scena sola |
| `23-collezione` | 13 / 13 | Le quattro viste, i gruppi, le viste di prima ritrovate, il catalogo in ordine, cinque larghezze di schermo; copertine scelte, trascinate, incollate, abbinate dal nome, annullate; un indirizzo web al posto dell'immagine |
| `24-togliere-e-cerchiare` | 7 / 7 | Ogni effetto messo e tolto con lo stesso tocco, uno per uno; cestini e «Togli tutti»; cornici, atmosfere e contorni ripremuti; cerchiare una cosa col mouse, con Q e col dito; la freccia dai tasti, spostata e tolta; «Fine del capitolo» in ogni modalità, spunta e x toccate sulla scena e riaperte; le tre scelte una alla volta nel filmato; tasto e icona insieme |
| `25-difetti` | 13 / 13 | I dieci difetti trovati nella 1.5.0 e i tre della 1.6.1: righe della ricerca che si spostano, colpetti persi mentre il telefono disegna, due dita intorno a un elemento piccolo. Sulle versioni pubblicate falliscono tutti |
| `26-gesti` | 30 / 30 | I 28 gesti, uno per uno, con più dita, tenute ferme e trascinate. Un gesto nuovo senza la sua prova ferma il giro |
| `27-produrre` | 23 / 23 | Una riga al volo, prossima foto, stessa scena con altre foto, effetti su tutte le scene, «Il mio stile», due strade, passi registrati, consigli, più formati, storia in un file aperta e sfogliata, «Com'è nata»; quanti tocchi servono per sette cose comuni |
| `28-ritrovare` | 17 / 17 | Eliminati di recente dopo la chiusura e dopo trenta giorni, cartelle, cerca ovunque, scelta multipla, elenco ritrovato com'era, barra che si nasconde, calendario, diario chiuso con un codice e che cosa nasconde, contrasto dei testi nei tre temi e scritte al 150% su ogni pagina, telefono stretto, finestre che non si spostano con gli avvisi, novità mostrate una volta sola, pagina dell'APK |
| `29-scambi` | 8 / 8 | Una sfida tra due persone dall'invito al confronto, foglio di adesivi in PDF, cornice digitale, scene sul battito della musica, storia a tutto schermo con le dita e con un controller finto |

Ogni gruppo nel browser finisce controllando che la console non abbia errori.

### Prestazioni

Misurate su due processori e senza scheda grafica: un computer normale fa meglio, un telefono economico può fare peggio.

| Che cosa | Tempo |
| --- | ---: |
| Importare una foto da 24 megapixel | 2,9 s |
| Ricerca guidata del soggetto | 2,0 s |
| Esportarla a 6000 × 4000 | 0,7 s |
| Dipingere una foto, piccola o da 24 megapixel (misura di una versione prima) | 2,3-2,9 s |
| Esportarla dipinta a 6000 × 4000 (misura di una versione prima) | 3,5 s |
| Ridisegnare una scena con 82 elementi | 6 ms |
| Salvare la stessa scena | 0,3 s |
| Memoria prima e dopo 300 spostamenti annullati | 15 → 16 MB |
| Aprire una collezione di 1010 giochi, cercare | 1,7 s, 0,1 s |
| Elenco di 301 progetti | 0,5 s |

### Controlli fatti a parte

Sulla 1.6.2:

- I sedici fallimenti visti su GitHub con la 1.6.1, rifatti qui. Ritardando un solo fotogramma cadono le stesse tredici prove dei gesti, con gli stessi numeri fino all'ultima cifra. Rallentando l'archivio cadono insieme le due di `28-ritrovare`.
- Gli stessi sbagli rifatti apposta con le prove di adesso: ne cade una per gruppo, più quella che conta i gesti, e le altre vanno avanti.
- «Polvere» misurata su 120 disposizioni: cambia dall'1,42 al 2,05% della foto. Gli altri venti effetti, su 40, restano tutti sopra il 2,6%.

Sulla 1.6.1, e non ripetuti:

- Una scelta fatta con l'archivio occupato e la pagina ricaricata subito: la 1.6.0 pubblicata la perde 17 volte su 24, questa nessuna.
- La prova delle novità, fallita su GitHub con la 1.6.0, qui passa anche su quella versione se il computer è libero. Per vedere il difetto servono le tre prove nuove di `4-dati`: sulla 1.6.0 falliscono tutte.
- Il passaggio dal sito online, la 1.6.0, alla 1.6.1, con il service worker vero e un archivio pieno, su computer e a misura di telefono: tutte le 72 righe identiche, preferenze comprese, e le novità già chiuse non tornano.

Sulla 1.6.0, e non ripetuti:

- I dieci difetti riprodotti sulla 1.5.0 pubblicata, con le stesse prove: falliscono tutti.
- Il passaggio vero dalla 1.5.0 alla 1.6.0, con il service worker e un archivio pieno, su computer e su telefono: l'avviso, «Ricarica e aggiorna», dodici tabelle identiche a prima, nessuna preferenza cambiata, 45 pagine a posto, un progetto di prima che si apre.
- Le sette classi Java dell'app Android si compilano con Java 21 contro classi finte, scritte a mano; i metodi Android che usano ci sono tutti nelle definizioni prese dall'SDK, con lo stesso numero di parametri. **Non è una compilazione con l'SDK vero:** quella la fa GitHub.
- Guardate una per una, a nove misure, le pagine cambiate: tema chiaro, alto contrasto, scritte al 150%, telefono dritto e di lato, tablet, monitor da 2560.
- Le 66 schermate di [SCHERMATE.md](SCHERMATE.md) rifatte e guardate una per una: nessun errore nella console. Lo stesso, a parte, per le 45 pagine dell'app a 360 pixel, per l'aggiornamento dell'app Android con il finto sistema, per la sfida in due e per il foglio di adesivi.
- Otto giri di azioni a caso (`tests/a-caso.ts`), quattro nell'editor e quattro nel resto dell'app, metà a misura di telefono: 2559 azioni, nessun errore, nessuna pagina che sborda, tutti i progetti ancora validi.

Sulla 1.5.0, e non ripetuti:

- Script Gradle eseguito dal Gradle vero con un finto plugin Android: versione, identificativo e firma giusti in cinque casi.
- `npm run apk` con SDK e Gradle finti: nessuna chiave, chiave tua, chiave indicata che non c'è, firma sbagliata, Gradle che si ferma, Java vecchio, SDK mancante, versione di sviluppo.
- Il controllo dell'APK su un APK vero, quello di GameNight Show, fatto da GitHub con gli stessi Gradle, plugin Android e Capacitor: ritrova identiche le sue 159 pagine, e si accorge di una cambiata e di una che manca.
- La chiave dell'app firma davvero un file, con gli strumenti di Java. Rotta apposta in cinque modi, i controlli se ne accorgono sempre.
- I quattro lavori di GitHub passati con actionlint.

Sulla 1.4.0, e non ripetuti:

- Un video esportato con i disegni vivi, guardato fotogramma per fotogramma: contorno, linee, nome, tasti uno alla volta, farfalla, luce che passa alla notte.
- «Foto dipinta» provata su sedici foto: persone, animali, oggetti, stanze, paesaggi.
- Le 31 frasi che l'assistente suggerisce fanno la stessa cosa in tutte e cinque le lingue. Chiesti per nome, in ogni lingua, si trovano i 196 disegni e le 219 cose riconoscibili, con undici eccezioni elencate nella prova.
- Nessuna delle circa 12 300 parole diverse dei testi dell'app viene presa per un errore di battitura.

Sulle versioni prima, e non ripetuti:

- Le due classi Java dell'app Android compilate contro l'SDK 36 e il codice di Capacitor: nessun errore.
- Manifest e risorse Android: nomi, riferimenti e misure coerenti (controllo statico).
- Un backup della 1.3.0, con suoni dell'app, personaggi e nomi imparati, riaperto nella 1.2.0: 19 progetti, nessun errore.
- Nomi imparati, fuori dall'app: 158 foto di 30 soggetti. A soglia 0,55 il nome torna nel 76% delle foto con un esempio e nell'86% con tre; un cane diverso lo prende per sbaglio una volta su mille. Con 365 foto di animali l'etichetta sbagliata scende da 39 a 14, e 26 diventano «Animale».
- Quarantaquattro frasi con più soggetti, aggettivi in fila, «accanto a», plurali e parole che ne somigliano ad altre danno esattamente i passi attesi.
- Errori di battitura: su 599 errori finti nelle parole dei comandi, l'81% si corregge bene, il 18% resta com'è e l'1% diventa un'altra parola.
- Ogni difetto corretto nella 1.3.0 verificato anche sulla 1.2.0, dove lo stesso controllo fallisce: pulsanti della Home e di «Esplora», temi personali, backup aperto dall'Editor, voti coperti dal catalogo, modelli in un'altra lingua, nomi delle icone e della barra in basso, schede a 320 pixel, durata dei WebM.
- Il messaggio per Discord provato fino all'invio, che è finto.

## Che cosa non è provato

| Che cosa | Perché |
| --- | --- |
| **L'APK della 1.6.2** | Qui l'SDK di Android non c'è: lo costruisce GitHub a ogni push. Se quello della 1.6.0, con cinque classi Java nuove, è riuscito, da qui non si legge |
| **L'app su un telefono Android** | Non è ancora stata installata. Vale per aggiornamento, widget, promemoria, sblocco, scorciatoie, file ricevuti, fotocamera, vibrazione |
| **L'APK nell'ultima release** | GitHub ha risposto «troppe richieste»: non è stato controllato che ci sia davvero. La pagina «Scarica» e gli aggiornamenti prendono quello |
| **Un telefono vero**, anche nel browser | I gesti sono dita simulate: due, tre, ferme, trascinate. Non provati la velocità, i gesti di Android vicino ai bordi, la tastiera vera, la fotocamera, la memoria poca davvero |
| **Un controller vero** | Provato uno finto, da PlayStation |
| **Il telefono inclinato** (Profondità) | Serve il sensore |
| **Firefox, Edge, Safari, Brave** | Non disponibili lì. C'è il lavoro «Altri browser» su GitHub |
| **Due lavori di GitHub** | Release (con l'annuncio su Discord) e Altri browser non sono ancora partiti. Quello con le prove nel browser è riuscito il 28 dicembre 2026, con la 1.5.0; con la 1.6.0 è fallita la prova delle novità, corretta nella 1.6.1; con la 1.6.1 ne sono fallite sedici, corrette nella 1.6.2. La divisione in quattro lavori è nuova: qui è provato il comando, non il lavoro su GitHub |
| **Motori di testo veri** | Chrome, Ollama e il server sono provati con risposte finte |
| **Un microfono vero** | Provato quello finto di Chromium |
| **Video MP4 con audio AAC** | Il Chromium delle prove non comprime in AAC: lì l'MP4 esce con audio Opus. Chrome ed Edge di solito lo sanno fare |
| **Una cartella vera** di Drive, Dropbox o OneDrive | Provata una cartella privata del browser, con gli stessi comandi |
| **Wikidata dal vivo** dentro l'app | Le risposte sono quelle vere, registrate il 27 dicembre 2026. Dall'app la chiamata non è ancora partita |
| **Un'immagine trascinata da un altro sito** | Nelle prove il trascinamento è simulato: che cosa arrivi davvero dipende dal browser. Se arriva solo l'indirizzo, l'app lo dice |
| **I suoni dell'app, ascoltati** | Controllati volume, distorsione, intonazione e giunzioni, non da un orecchio |
| **Foto HEIC di vari telefoni** | Una sola, fatta apposta, con data e posizione |
| **La stampa** su carta | Misure e punti per pollice riletti dai file, non stampati |
| **Lettori di schermo** | Nomi, ruoli e giro con la tastiera controllati, non ascoltati |

## Da provare a mano, in quest'ordine

Le prime reggono le altre: se una non va, conviene fermarsi lì.

1. **Dal telefono, nel sito:** importa una foto tua, scegli il soggetto con il dito, aggiungi nome e azioni, esporta. Guarda l'immagine nella galleria: i testi si leggono?
2. **Chiudi e riapri** a metà lavoro.
3. **APK da GitHub,** in Actions › App Android: elenco in [ANDROID.md](ANDROID.md#che-cosa-va-provato-sul-telefono). Prima un backup, poi si installa sopra.
4. **Installata e senza rete:** aggiungi il sito alla schermata Home, metti la modalità aereo, aprila.
5. **Collezione e backup:** segna qualche gioco, fai un backup, cancella tutto, ripristina.
6. **Montaggio:** una storia con una musica dell'app, una canzone tua e la tua voce, esportata in MP4. Si sente? Si apre dalla galleria?
7. **Assistente:** «rendila più cinematografica», guarda la bozza, applica, annulla.
8. **Una foto HEIC** dal tuo iPhone, su Chrome o Firefox.
9. **Più computer:** «Scegli la cartella» dentro Drive o Dropbox, su due computer.
10. **«Cerca online»** nella scheda di un gioco. Poi una copertina: da un altro sito, tasto destro, «Copia immagine», Ctrl+V sopra il gioco. E la stessa immagine trascinata.
11. **Actions › Altri browser:** prova editor, diario e collezione su Firefox, Edge e WebKit.
12. **iPhone**, se c'è: importazione, selezione, gesti, condivisione dell'immagine.
13. **La pagina «L'app per Android»** aperta dal telefono: il file si scarica?

## Aggiungere prove

- Un difetto si riproduce prima con una prova che fallisce, poi si corregge.
- Le funzioni senza pagina web vanno in `tests/unita`, i flussi in `tests/e2e`.
- Un gesto nuovo va in `src/modelli/gesti.ts` e in `26-gesti`: se manca da una parte, l'altra si ferma.
- Un comando nuovo nelle proprietà viene controllato da solo da `9-comandi`. Se per sua natura non cambia la scena, va aggiunto all'elenco `GIUSTI` con il motivo.
- `tests/dati/backup-schema-1.lifeframed` non si rigenera: serve a garantire che i dati della 1.0.0 si riaprano sempre.
