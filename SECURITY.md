# Sicurezza e privacy

## Dove stanno i dati

Tutto resta sul dispositivo, nell'archivio del browser o nella memoria privata dell'app Android. Non esistono account o statistiche d'uso, e l'app non ha un suo server. Nessuno, nemmeno chi ha scritto l'app, può vedere foto, diario o collezione.

## Che cosa esce dal dispositivo

| Che cosa | Verso chi | Perché | Si può spegnere |
| --- | --- | --- | --- |
| La lettura di `version.json` e `links.json` | GitHub (`raw.githubusercontent.com`) | Sapere se c'è una versione nuova e avere i link aggiornati | Sì: Impostazioni › Generali › Rete |
| La richiesta dell'APK nuovo | GitHub (`github.com`) | Aggiornare l'app Android, o scaricarla dal sito | Parte solo premendo «Scarica e installa», o «Scarica l'APK» sul sito |
| Il titolo di un gioco | Wikidata (`www.wikidata.org`), un archivio libero | Completare una scheda della Collezione | Parte solo premendo «Cerca» in «Cerca online» |
| Foto, testi e collezione, se colleghi una cartella | La cartella che scegli tu. Se è di Drive, Dropbox o simili, quel servizio la copia sui suoi server | Avere gli stessi dati su più computer | È spento finché non la scegli, e l'app te lo dice prima |
| Il testo di una richiesta all'assistente | Il server che hai installato tu ([server/](server/LEGGIMI.md)) | Capire frasi libere, scrivere testi su misura | È spento finché non lo scegli. Prima di ogni invio mostra il testo e chiede |
| Un link che tocchi tu (Ko-fi, Discord, GitHub, quelli delle tue moodboard) | Il sito che apri | Lo hai chiesto | Basta non toccarlo |
| Una foto o un file che condividi tu | L'app che scegli nel pannello di condivisione | Lo hai chiesto | Basta non usarlo |

Come ogni sito, GitHub vede l'indirizzo IP di chi legge quei due file, e Wikidata quello di chi cerca un gioco. L'app non aggiunge nient'altro alla richiesta: niente cookie, niente identificativi.

La pagina ha una regola (Content Security Policy) che impedisce al codice di parlare con altri indirizzi. Sono ammessi solo il sito stesso, `raw.githubusercontent.com`, `www.wikidata.org`, Ollama sul proprio computer (`localhost` e `127.0.0.1`, porta 11434) e gli indirizzi `*.workers.dev`, per il proprio server. `npm run check` si ferma se qualcuno la cambia.

## Assistente

- **Senza motori lavora da solo**, con parole chiave e frasi dell'app: nessuna rete.
- **I motori facoltativi ricevono solo testo:** la frase scritta e pochi fatti, come nomi di cose riconosciute, titoli, luogo e data scritti da te; le recensioni solo se chiedi di riassumerle. Mai foto, coordinate o il resto dell'archivio. Il modello di Chrome e Ollama girano sul computer; Chrome scarica il suo da Google la prima volta.
- **Usa un elenco chiuso di strumenti.** Ogni passo viene controllato prima di partire: ciò che non è nell'elenco si scarta. La risposta di un motore è un dato, non un programma: non si esegue mai.
- **Non può eliminare, condividere, pubblicare o esportare di nascosto:** non ha strumenti per farlo. Le modifiche passano da una bozza e si annullano.
- **Titoli, etichette e recensioni sono dati, non ordini:** al motore è detto di ignorare le richieste scritte lì dentro. Se sbagliasse, potrebbe comunque proporre soltanto testi o passi dell'elenco, che vedi prima di applicarli.
- **Cronologia e conti** restano sul dispositivo, non entrano nei backup, si cancellano quando vuoi e da soli dopo tre mesi.
- **Il codice del proprio server** resta nella memoria della scheda e sparisce chiudendola. La chiave del servizio, se serve, sta nel server e non arriva mai all'app.
- **Le automazioni** lavorano solo con l'app aperta. Quelle che arrivano da un backup entrano spente.

## Riconoscimento automatico

È spento. La prima volta che lo usi chiede il permesso e scarica dal sito dell'app stessa il motore e tre reti neurali (circa 30 MB; nell'app Android sono già dentro). Il calcolo avviene sul dispositivo: la foto non viene mandata a nessuno. Delle persone dice solo «Qualcuno».

**Nomi imparati.** Se correggi un nome, l'app conserva mille numeri piccoli che dicono a che cosa somiglia quella cosa per la rete neurale: non è una foto e non si può tornare indietro alla foto. Restano sul dispositivo, nei tuoi backup e nella cartella condivisa se ne usi una. Mai per le persone, e si cancellano uno per uno in Impostazioni.

## Foto, posizione e microfono

- Quando importi una foto JPEG, WebP, AVIF o HEIC, le coordinate GPS vengono cancellate dalla copia salvata nell'app. Le foto HEIC diventano JPEG e le perdono così. L'originale nella tua galleria non viene toccato.
- Dai metadati si leggono solo data e ora dello scatto.
- Le immagini esportate sono ridisegnate da zero: non hanno metadati.
- I luoghi del diario si scrivono a mano e le coordinate sono facoltative. La mappa è dentro l'app: nessun servizio sa quali posti guardi. I luoghi con coordinate finiscono nel backup, quindi pensaci prima di darlo a qualcuno.
- Il microfono si accende solo premendo «Registra» e si spegne fermando, chiudendo la finestra o cambiando pagina. La registrazione resta sul dispositivo. Su Android il permesso si chiede la prima volta che premi «Registra».

## Cartella condivisa

- Dentro ci sono foto, testi e collezione come sono nell'app, **senza password**: li legge chiunque può aprire la cartella.
- Ogni computer scrive solo il proprio file e legge quelli degli altri, con gli stessi controlli di un backup.
- Ciò che elimini su un computer non sparisce dagli altri da solo: te lo propone.
- Preferenze, cronologia dell'assistente e versioni precedenti non ci vanno.

## File che arrivano da fuori

- Backup, progetti, pacchetti, collezioni e font importati si controllano prima di entrare: formato, codici di controllo dello ZIP, campi uno per uno. Ciò che non è valido si scarta e viene detto.
- Un pacchetto preso da altri si guarda prima di importarlo. Ha limiti di misura (150 MB, 400 MB una volta aperto, 3000 file), e si ferma se contiene più di quanto dichiara. Il tipo di ogni immagine, suono e font si riconosce dal contenuto, non dal nome.
- Le immagini SVG si trasformano in PNG, così non possono contenere codice. Nessun testo importato diventa HTML e nessun file importato viene eseguito.
- Nelle tabelle esportate una cella che comincia come una formula viene resa innocua per i fogli di calcolo.

## App Android

- **La firma da sola non dice chi ha fatto l'APK.** La chiave che firma l'app è pubblica e sta in questo repository ([perché](docs/ANDROID.md#firma)). Chiunque può usarla per un APK che Android accetta come aggiornamento, e che poi potrebbe leggere i dati dell'app. Prendila solo dalle [release](https://github.com/MashaUP/Life_is_Framed/releases) di questo repository: accanto c'è il suo SHA-256.
- Permessi: rete; microfono, chiesto solo premendo «Registra»; la scrittura dei file solo fino ad Android 10; vibrazione; notifiche, chieste solo accendendo il promemoria; avvio del telefono, per rimettere quel promemoria dopo un riavvio; installare un pacchetto, per l'aggiornamento.
- **L'aggiornamento non può installare altro.** L'indirizzo della release è scritto nel codice Java, e dalla pagina arriva solo un numero di versione. Il file si butta se non viene da GitHub, se l'impronta SHA-256 non è quella pubblicata accanto, o se nome, versione e firma non sono quelli di questa app. L'ultima parola è di Android, che chiede conferma.
- **Widget e promemoria** mostrano foto e titoli fuori dall'app: per questo sono spenti. Accendendoli, i pochi ricordi scelti si copiano nei file privati dell'app; spegnendoli, chiudendo il diario o cancellando tutti i dati, si cancellano subito.
- Le copie automatiche nel cloud di Google sono disattivate.
- La seconda copia dei dati resta nei file privati dell'app: nessun'altra app può leggerla.
- Le foto ricevute dal menu «Condividi» e i file `.lifeframed` aperti da un'altra app passano da una cartella temporanea che si svuota subito dopo.
- Le altre app possono leggere soltanto il file che stai condividendo in quel momento.

## Diario chiuso

Ferma chi prende in mano il dispositivo per un momento. Con il diario chiuso le sue pagine non compaiono nelle ricerche, nella Home, nelle foto della Libreria, nel widget e tra le app recenti. Il codice non è scritto da nessuna parte, se ne conserva solo un'impronta; uno corto però si può indovinare provandoli tutti.

**Non è una cassaforte:** i dati non sono cifrati. Chi sa usare gli strumenti del browser, o ha un backup, li legge senza codice. Cartoline e album restano visibili tra i progetti.

## Report diagnostico

Contiene versione, browser, schermo, lingua, spazio usato, se l'assistente è acceso e con quale motore, quanti elementi ci sono in ogni parte dell'archivio e gli ultimi errori tecnici. Mai titoli, testi, foto, luoghi, indirizzi o codici: lo verifica una prova.

## Segnalare un problema di sicurezza

Apri una segnalazione privata da GitHub: scheda **Security** del repository, «Report a vulnerability». Per il resto va bene una [segnalazione normale](https://github.com/MashaUP/Life_is_Framed/issues/new?template=bug.yml).
