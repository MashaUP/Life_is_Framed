# Novità

Le versioni sono `x.y.z`: la prima cifra cambia se i dati vanno convertiti, la seconda con le funzioni nuove, la terza con le correzioni.

## 1.6.2 — 30 dicembre 2026

Solo correzioni, senza funzioni nuove: per questo cambia la terza cifra. Progetti, backup e preferenze restano come sono.

**Corretto**
- *Cercando con la lente, una riga poteva spostarsi proprio mentre la si toccava*, e si apriva un'altra cosa: di solito l'assistente. L'app legge l'archivio a pezzi, e ogni pezzo arrivato dopo spingeva in giù le righe già sullo schermo. Per un attimo l'unica riga era «Chiedi all'assistente». Ora l'elenco cresce solo in fondo: ciò che si vede resta dov'è. Premendo Invio senza aspettare si apre il primo risultato vero.
- *Sulla scena, un colpetto di due dita o due tocchi di fila potevano non valere se il telefono era occupato a disegnare.* L'app contava il tempo da quando riusciva a leggere il dito, non da quando il dito si era mosso: un colpetto le sembrava una pressione. Ora usa l'ora vera del tocco.
- *Due dita intorno a un elemento piccolo ingrandivano la scena invece di lui*, che per di più non restava scelto. La prima delle due dita cade per forza accanto all'elemento, e contava come un tocco fuori. Ora, quando arriva la seconda, la scelta torna com'era.

**Prove**
- Su GitHub ne erano fallite sedici, per tre cause sole. La prima è la riga che si sposta nella ricerca, corretta qui sopra: il tocco finiva sull'assistente, e il suo pannello copriva la pagina alla prova dopo. Le altre due erano sbagli delle prove. Una misurava la foto un attimo prima che fosse ridisegnata, metteva le dita nel posto vecchio e ne trascinava con sé altre dodici. L'altra chiedeva all'effetto «Polvere» di cambiare almeno l'1,5% della foto: i granelli cadono a caso, e una volta su quindici ne cambiano un po' meno.
- Le prove non scommettono più sul tempo. Prima di guardare o di toccare aspettano che la pagina abbia finito, e le dita di prova hanno un orologio loro. Se una prova cade, le altre ripartono da una pagina pulita.
- Tre prove nuove, una per ogni correzione: sulla 1.6.1 pubblicata falliscono tutte e tre.
- Con `LENTO=1` le stesse prove girano su un computer affaticato apposta, e quelle fragili si vedono prima di arrivare su GitHub. Ne sono uscite altre due, che finora non erano cadute: i comandi delle proprietà e il controller. Corrette anche quelle.
- La prova del calendario sarebbe caduta ogni giorno dal 1° gennaio 2027: il calendario si apre sul mese di oggi, e i ricordi di prova finiscono a dicembre 2026. Ora passa in qualunque mese, e prova anche «Vai a…» da un mese vuoto. L'app funzionava.
- Su GitHub le prove nel browser sono divise in quattro lavori che partono insieme: finiscono prima, e restano lontane dal limite di tempo.

## 1.6.1 — 30 dicembre 2026

Una correzione sola, senza funzioni nuove: per questo cambia la terza cifra. Progetti, backup e preferenze restano come sono.

**Corretto**
- *L'ultima cosa fatta un attimo prima di chiudere l'app, o di ricaricare la pagina, poteva andare persa*: un'impostazione, il titolo di un progetto, una riga di diario. Sullo schermo era già cambiata, ma il browser la tiene per buona solo quando la pagina ha letto la risposta dell'archivio. La Home, appena aperta, rilegge gran parte dell'archivio e quella risposta restava in fila: se la pagina spariva prima, la modifica veniva buttata. Ora la conferma parte insieme alla modifica, per tutto ciò che l'app salva.

**Prove**
- Se n'è accorta su GitHub la prova delle novità: chiuse con un tocco, dopo il ricarico erano di nuovo lì. Con l'archivio occupato, qui la 1.6.0 perde quel tocco 17 volte su 24 e questa versione mai.
- Tre prove nuove chiudono la pagina subito dopo aver cambiato un'impostazione, un titolo e una pagina di diario. Sulla 1.6.0 pubblicata falliscono tutte e tre.
- La prova dei filmati poteva fallire a caso su un computer lento: rileggeva una GIF e lasciava aperto un fotogramma. Ora lo chiude. L'app lo faceva già.

## 1.6.0 — 29 dicembre 2026

Lavorare più in fretta, soprattutto con le dita: ci sono le 120 idee dell'elenco di dicembre, la pagina per scaricare l'APK dal sito e quella per aggiornarlo dall'app. Resta da fare la prova su un telefono vero. Progetti, backup e preferenze di prima si aprono senza conversioni: per questo cambia la seconda cifra.

**Abitudini che cambiano**
- Eliminare non chiede più conferma, se si può tornare indietro. Progetti, pagine, ricordi e giochi restano trenta giorni in Impostazioni › Eliminati. La domanda resta dove non c'è ritorno, come per le foto della Libreria.
- In basso, sul telefono, al posto di «Studio» c'è il «+»: foto, fotocamera, una riga di diario, gioco, modello. Lo Studio si apre da lì e dalla Home.
- Chiudendo l'editor si torna da dove si era partiti, allo stesso punto dell'elenco e con gli stessi filtri.
- Le foto condivise dalla galleria chiedono dove andare: scena nuova, progetto aperto, diario di oggi. Prima nasceva sempre un progetto.
- Guardando una storia, un tocco sui lati cambia scena. Al centro mette in pausa, come prima.
- Sul telefono l'assistente sale dal basso e lascia vedere la scena.
- Nel Montaggio, con le dita, i bordi si afferrano solo sulla scena o sul suono scelti: sugli altri il dito scorre il tempo.

**Con le dita**
- Gli avvisi si buttano via trascinandoli. Più eliminazioni di fila fanno un avviso solo, con «Annulla tutto»; una linea dice quanto tempo resta, e toccandolo il tempo si ferma. Quelli già passati si rileggono in Impostazioni › Informazioni.
- Sulla scena: due dita annullano, tre ripetono, due tocchi avvicinano, tenere premuto mostra la foto com'era o il menu di un elemento, trascinare in fondo elimina. Le misure si leggono mentre si gira e si ingrandisce, e una lente mostra il punto coperto dal dito.
- «Annulla» tenuto premuto riavvolge la scena sotto gli occhi, o apre l'elenco dei passi.
- Il pannello ha tre altezze e sparisce mentre si regola un cursore. Con il telefono di lato si mette a fianco.
- Un adesivo si porta dal cassetto alla scena, il timbro ne lascia tanti, contorni e atmosfere si provano tenendoli premuti. Su un testo due tocchi e si scrive lì.
- Una riga si scorre per eliminarla o nasconderla, una scheda tenuta premuta comincia la scelta multipla, una griglia si stringe con due dita.
- Ogni gesto ha un pulsante che fa la stessa cosa, e si può spegnere: sono 28, tutti in Impostazioni › Con le dita, con una lezione per provarli.

**Produrre di più**
- Stessa scena con altre foto, «Prossima foto» con lo stesso stile, un effetto su tutte le scene, scelta delle foto a carte, «Ripeti qui».
- Il video si prepara mentre lavori ad altro. «Esporta» tenuto premuto usa le ultime scelte, e «Più formati» fa insieme 4:5, 9:16 e 16:9 con il soggetto al centro.
- I passi si registrano e diventano un'automazione. Le automazioni avviate a mano hanno un pulsante in Atmosfera.
- Una riga al volo, da qualunque schermata, finisce nella pagina di diario di oggi.
- Due versioni della stessa scena si tengono aperte come un bivio, e poi si sceglie.

**Trovare e tenere in ordine**
- «Cerca ovunque» trova progetti, giochi, pagine, luoghi, foto, pezzi e impostazioni. Nell'editor una ricerca sola guarda in tutti i cassetti.
- Cartelle per i progetti, elenco compatto, calendario del diario, scelta multipla anche in Collezione e Libreria.
- In ogni cassetto gli ultimi pezzi usati e quelli adatti alla foto; i colori della foto e il contagocce; i caratteri scritti con la tua frase; cassetti e barra nell'ordine che vuoi.

**Come si vede**
- Tema chiaro, alto contrasto, scritte fino al 150%, mano sinistra, modalità essenziale.
- Nella Home la scrivania mostra le tue scene, e «Riprendi» sta in cima.

**Storie e cose da mandare**
- Scene che cambiano a tempo di musica, «Racconti tu», barra da trascinare, scena girata di lato, controller vero in «Esplora», profondità inclinando il telefono, cornice digitale per un vecchio tablet o la TV.
- Una storia con le scelte in un file solo, che si apre in qualunque browser. Il video «Com'è nata», il prima e dopo che scorre, il foglio di adesivi da ritagliare.
- Una sfida in due con un file: stessa foto, due scene, poi una accanto all'altra.

**App Android e sito**
- Il sito ha la pagina «L'app per Android»: scarica l'ultimo APK, dice come installarlo e dà l'impronta SHA-256. Ci si arriva dalla Home, dal piè di pagina e da Informazioni.
- L'app ha Impostazioni › Aggiornamenti: cerca la versione nuova, la scarica, ne controlla impronta e firma e apre l'installatore. Installa solo se dici di sì.
- Scorciatoie dall'icona, widget «In questo giorno», un promemoria al mese, file `.lifeframed` che si aprono con un tocco, «Scatta», vibrazione, anteprima del gesto indietro.
- Diario chiuso con l'impronta o con un codice: non si vede nelle ricerche, nella Home e tra le app recenti.
- *Permessi nuovi:* installare pacchetti (solo per l'aggiornamento, e Android chiede comunque), notifiche (solo se accendi il promemoria), avvio del telefono (per non perdere il promemoria dopo un riavvio), vibrazione.

**Corretti**
- *Eliminando più cose di fila, il primo «Annulla» spariva dopo due secondi.* Ne restavano in vista solo tre, e con due progetti dallo stesso nome uno si perdeva davvero. Ora l'avviso è uno e li rimette tutti.
- *Dopo aver trascinato in fretta sulla scena, il primo tocco su un pulsante si perdeva.* Il browser credeva che la pagina stesse ancora scorrendo. Ora il movimento lo prende l'app, e il tocco vale.
- *Scegliendo un progetto dopo aver aperto l'editor, la sua scheda diventava minuscola.* Due stili diversi avevano lo stesso nome. Ora ne hanno due.
- *Sul telefono, dall'editor, un progetto non si poteva eliminare*, e il menu mostrava tasti che non ci sono. Ora la voce c'è, e i tasti compaiono solo con una tastiera.
- *«Annulla» non diceva che cosa aveva annullato.* Il testo era pronto, ma nessuno lo mostrava. Ora si legge.
- *Con il telefono di lato, aprendo un cassetto la foto diventava un francobollo.* Il pannello prendeva tutta l'altezza. Ora sta a destra.
- *Con il telefono di lato, nella Home le scritte della scrivania coprivano i pulsanti.* Si disponevano senza guardare il titolo. Ora gli girano intorno.
- *La lezione sulle storie diceva «Trascinale», ma con le dita le scene non si spostavano.* Funzionava solo con il mouse. Ora si tengono premute e si portano.
- *Nel Montaggio le maniglie erano larghe 13 pixel*, meno di quanto previsto, perché una regola ne copriva un'altra. Ora con le dita sono 32.

**Prove**
- Ognuno dei difetti qui sopra ha una prova che sulla 1.5.0 pubblicata fallisce e adesso passa.
- Il passaggio dalla 1.5.0 è stato provato con un archivio pieno, su computer e a misura di telefono: dati e preferenze restano identici.
- I 28 gesti hanno una prova ciascuno, con dita simulate: più di una insieme, tenute ferme, trascinate. Chi aggiunge un gesto senza provarlo ferma il giro.
- Sette cose che si fanno spesso hanno un numero massimo di tocchi: se una modifica ne aggiunge uno, la prova lo dice.
- Il codice Java nuovo dell'app Android è controllato contro le firme dell'SDK, ma l'APK lo costruisce GitHub ([che cosa provare](docs/ANDROID.md#che-cosa-va-provato-sul-telefono)).

## 1.5.0 — 28 dicembre 2026

Correzioni e funzioni nuove. Progetti, backup e preferenze di prima si aprono senza conversioni: per questo cambia la seconda cifra.

**Nuovo**
- «Cerchia una cosa»: scegli «Più giri» o «Un giro», trascini intorno a qualcosa nella foto e i giri si disegnano lì. Quella cosa diventa anche un soggetto: il nome, la freccia e le azioni che le dai si mettono fuori dai giri. Sta in «Seleziona», «Disegna» e «Adesivi»; con la tastiera è il tasto Q.
- La freccia può partire dai tasti invece che dal nome: si sceglie tra «Dal nome», «Dai tasti» e «Nessuna» nel pannello del soggetto. È curva, ha la punta piena, i tasti si mettono alla distanza giusta, e se li sposti continua a indicare lo stesso punto.
- In cima agli «Adesivi» c'è «Come nel gioco»: i quindici disegni che si vedono nelle schermate, con il loro nome. Cerchi, cerchio e ovale si mettono intorno al soggetto scelto e si allargano anche da un lato solo.
- Un pezzo nuovo, «Scelte fatte, con spunta e x», in «Dialoghi». E ogni scelta che hai già può dire com'è andata: «Con la spunta», «Con la x», colori a parte.
- La spunta e la x si cambiano toccandole sulla scena. Vale anche per le caselle dei biglietti.
- L'assistente capisce «cerchia il gatto», toglie un effetto per nome («togli la pioggia») e riporta la foto com'era («togli il bianco e nero»).

**Corretti**
- *Gli effetti non si toglievano.* Ripremendo un effetto l'app rispondeva «c'è già» e lo lasciava lì, anche se l'aiuto diceva il contrario; per toglierlo bisognava trovarlo nei livelli. Ora un tocco lo mette e un altro lo toglie, il riquadro resta acceso finché c'è, e in alto ognuno ha il suo cestino, con «Togli tutti». Anche cornici, atmosfere e contorni pronti si tolgono ripremendoli, e tra i contorni c'è «Nessuno».
- *I cerchi c'erano, ma non si trovavano.* L'adesivo stava dopo più di centocinquanta altri disegni e arrivava piccolo in mezzo alla pagina; il contorno a cerchi era il quindicesimo e chiedeva prima un soggetto ritagliato. Ora si trascina e basta.
- *Le tre scelte con la spunta e la x si scomponevano in «Diario» e «Ibrido».* Erano nove pezzi separati, e cambiando modalità ognuno si spostava per conto suo: le spunte finivano sulle parole, i testi diventavano scuri sulla foto e un biglietto copriva la terza scelta. Ora sono un pezzo solo. I pezzi raggruppati si muovono insieme, ciò che sta sulla foto resta chiaro e le decorazioni vanno solo dove c'è posto. Una scena già rovinata si sistema tornando «In gioco» e poi di nuovo in «Diario».
- *In una scelta l'icona non si vedeva mai se c'era anche il tasto.* Si disegnava uno solo dei due. Ora stanno accanto.
- *Una scelta senza tasto, riaperta da un backup, si ritrovava la X.* Il controllo dei file la prendeva per rovinata. Ora la lascia com'è.
- *Con dei cerchi intorno, nome e azioni finivano sopra le linee.* Contavano solo la cosa, non i giri. Ora stanno fuori, e la freccia si ferma lì.
- *Passando da un cassetto all'altro si restava a metà elenco*, e la prima parte non si vedeva. Ora ognuno si apre dall'inizio. Sul telefono l'avviso con «Annulla» non copre più i cassetti.
- *«Togli la vignettatura» toglieva i dialoghi*, e «aggiungi la vignettatura» apriva un fumetto. L'assistente scambiava le due parole.
- Senza una foto, l'invito «Aggiungi una foto» non finisce più sopra le scritte, e nel file salvato non compare.
- In inglese, francese e tedesco due effetti avevano lo stesso nome.

**App Android** (cambia solo il repository: il sito e le pagine dell'app sono identici, per questo il numero resta 1.5.0)
- L'APK si costruisce a ogni push su `main`. Si scarica dalla pagina del lavoro senza uno zip intorno: dal telefono si apre e si installa.
- *Un APK nuovo non si installava sopra quello vecchio.* Senza una chiave nei segreti, ogni costruzione aveva una firma diversa. Ora c'è una chiave pubblica nel repository, sempre la stessa, come in GameNight Show: non c'è niente da preparare. Chi mette una chiave sua nei segreti continua a usare quella.
- `Life_is_Framed-prova.apk` non esce più. Chi l'ha installato fa un backup, lo disinstalla, installa `Life_is_Framed.apk` e ripristina: succede una volta sola.
- La chiave è pubblica, quindi la firma da sola non dice chi ha fatto l'APK: va preso solo dalle release di questo repository ([perché](docs/ANDROID.md#firma)).
- Prima di uscire, l'APK si controlla da sé: nome, versione, firma, e che le pagine siano le stesse del sito.

**Prove**
- Su GitHub una prova con la sola tastiera falliva: contava i tasti prima che lo «Studio» avesse finito di aprirsi. Era la prova, non l'app: ora aspetta la pagina.
- I lavori di GitHub usano le versioni nuove dei loro strumenti: quelle di prima davano un avviso.

## 1.4.0 — 28 dicembre 2026

Funzioni nuove e correzioni. Progetti, backup e preferenze di prima si aprono senza conversioni: per questo cambia la seconda cifra.

**Foto dipinta**
- La foto diventa un'illustrazione: piani di colore, pennellate, ombre tinte, volti più curati. Si regolano quanto è dipinta, il segno del pennello, i dettagli, le ombre e lo sfondo. Sta in «Atmosfera».
- Gira sul dispositivo e non manda niente fuori. Nel file esportato la pittura si rifà alla misura piena. È ispirata allo stile delle foto che si vedono nei giochi, e non usa nessuna loro immagine.
- Due atmosfere nuove: «Colori accesi» e «Sottobosco».

**Contorni, tasti, frecce ed effetti**
- Dentro la sagoma: linee inclinate, zig zag o gesso, più o meno fitte. Contorni a ciuffi, con un cerchio intorno, con più cerchi intorno, e i dettagli interni ripassati (pieghe, petali).
- Istantanea accanto: il primo piano del soggetto su una foto appoggiata in un angolo libero. In più carta vissuta, altre foto sotto, sfondo con la stessa foto sfocata e il modello «Sfoglia le foto».
- Tasti: accanto a quelli con un'azione restano gli altri, spenti, chiari o nascosti. Con le lettere o con le forme.
- Frecce a onda, a gomito, a uncino, con il ricciolo, di gesso, con la punta grande.
- Effetti: luce di pellicola, bordo scuro, riflessi sulla stampa, pioggia, lampi e neve. Interfaccia: data della macchina, conseguenza con la farfalla, «tieni premuto per riavvolgere», comandi per sfogliare, bivio con il mouse.
- Adesivi nuovi, tra cui «Cerchi»: più giri a mano intorno alla stessa cosa. Tutti disegnati per l'app.
- «Aggiungi i tuoi PNG»: lo sfondo nero, bianco o a quadretti se ne va da solo, e si può riavere. «Tutto di un colore» fa diventare bianco un disegno nero.

**Filmati**
- Disegni vivi: contorni, frecce, tasti e adesivi tremano appena, come rifatti a mano, e la farfalla batte le ali.
- Si disegna da sola: prima il contorno, poi le linee dentro, il nome, i tasti e il resto, uno alla volta. Vale anche per una scena sola.
- La luce cambia da un'atmosfera a un'altra mentre la scena scorre. Camera «in mano», che si muove appena.
- L'anteprima del filmato si vede prima di salvare. Tutto si può spegnere.

**Collezione**
- Quattro viste: copertine grandi con titolo, piattaforma e stato (è quella di partenza), libreria con l'elenco e il gioco scelto accanto, scaffale con un ripiano per piattaforma e la vetrina, catalogo con copie, acquisti e totali.
- «Dettagli» è diventato «Libreria» ed «Elenco» è diventato «Catalogo»: chi li usava si ritrova lì.
- I giochi si dividono per serie, partita, piattaforma, oppure stanno tutti insieme.
- Le tue copertine: si incollano sopra un gioco, si trascinano o si scelgono tutte insieme, e ognuna trova il suo gioco dal nome del file. L'app non ne contiene e non ne scarica: quelle ufficiali non sono nostre.

**Assistente**
- Capisce le cose nuove, nelle cinque lingue: «riempi il contorno di linee», «trasforma la foto in un dipinto», «metti un'istantanea accanto», «la luce passa dal tramonto alla notte». Gli strumenti sono 58.

**Corretti**
- *Salvando un'immagine uscivano solo gli effetti, senza la foto.* Per risparmiare memoria l'esportazione prepara soltanto i file citati nel progetto, e non riconosceva quelli delle scene d'esempio: foto e contorno restavano fuori, senza dirlo. Ora ci sono sempre. Se un file manca davvero, l'app lo dice prima di salvare.
- *«Istantanea» e le altre cornici non si vedevano.* Con la foto a tutta pagina la cornice veniva disegnata fuori dal foglio. Ora la foto si rimpicciolisce quanto basta, e togliendo la cornice torna com'era.
- *Polvere, graffi, pulviscolo e bordi scuri si notavano appena.* Partivano con una forza troppo bassa. Ora si vedono da subito, e si abbassano se servono leggeri.
- *Dopo il ripristino di un backup, un'azione scritta da te diventava «Guarda» se si cambiava la lingua dei tasti.* Il controllo dei file prendeva un'azione senza verbo per una rovinata e ne metteva una di serie. Ora la lascia com'è.

## 1.3.0 — 27 dicembre 2026

Funzioni nuove e correzioni. I progetti e i backup delle versioni precedenti si aprono senza conversioni: per questo cambia la seconda cifra.

**Assistente**
- Scrivi che cosa vuoi («rendila più cinematografica», «fanne una storia con una musica triste»): prepara i passi, li mostra in una bozza e li applica quando dici tu. Ogni cosa si annulla in un colpo.
- Lavora con 56 strumenti dell'app e nient'altro. Non può eliminare, condividere o pubblicare. Si sceglie quanto fa da solo e che cosa può toccare, oppure si spegne.
- Capisce le richieste senza rete, in cinque lingue: anche più cose insieme, con errori di battitura (dice sempre che cosa ha letto) e i seguiti come «ancora» o «un po' meno».
- Sa anche di chi si parla: «seleziona il cane, la barca e il faro», «una corona sopra Briciola», «un fumetto «Ciao!» al gatto», «togli la foglia».
- Facoltativi tre motori che scrivono testi su misura: quello dentro Chrome, Ollama sul proprio computer, un proprio server ([server/](server/LEGGIMI.md)). Ricevono solo testo, mai foto, e il server chiede prima di ogni invio.
- Automazioni: «quando importo una foto, prepara la scena». Nove occasioni, otto già pronte, tutte spente finché non le scegli. Lavorano solo con l'app aperta.
- Più foto insieme: le divide per giorno, propone un titolo e che cosa farne, e si annulla tutto.
- Ctrl+K per andare ovunque o chiedere.

**Storie**
- Montaggio: scene e suoni su una linea del tempo, canzoni, rumori e la tua voce registrata, anche nell'app Android.
- Ventidue suoni composti dall'app sul dispositivo: sei musiche, sette ambienti, nove effetti. Di musiche e ambienti se ne chiede un'altra versione quante volte si vuole. Sono originali e si possono pubblicare: di altri non c'è niente.
- Camera che si avvicina, si allontana o scorre; elementi che compaiono uno alla volta; capitoli; scelte che portano a una scena diversa.
- Personaggi: nome, volto e colore scelti una volta valgono in ogni dialogo, e si aggiornano dappertutto.
- Video fotogramma per fotogramma, in MP4 o WebM: non si guarda più mentre si registra e si può cambiare finestra. Dove il browser non sa farlo resta la registrazione dal vivo. In più GIF animate e fotogrammi separati.
- Modello «Fine del capitolo», con le scelte fatte.

**Foto**
- Si aprono anche le foto HEIC dell'iPhone. La prima volta scarica un lettore da 1,5 MB dall'app stessa.
- Ingrandendo si vede il dettaglio dell'originale, non più l'anteprima sgranata.
- «Raddrizza»: quattro angoli e un quadro fotografato di lato torna dritto. L'originale si riprende con un tocco.
- «Annulla» funziona anche dopo aver chiuso il progetto o ricaricato l'app: gli ultimi 40 passi degli ultimi otto progetti, per un mese.
- Impara i nomi che correggi: se «Gatto» diventa «Briciola», la cerca anche nelle foto dopo. Mai per le persone, e si spegne.
- Formati per la stampa in centimetri veri, con margine e punti per pollice, più pagina di diario, albo a fumetti e storyboard.

**Libreria**
- Le tue foto e i tuoi suoni: dove li usi, etichette, preferiti, quelli che non usa nessuno.
- Moodboard: foto, colori, frasi e disegni su una tavola, che poi diventa una pagina.
- Pacchetti: i tuoi adesivi, temi e modelli in un file da dare ad altri. Chi lo apre guarda prima e sceglie. Dentro ci sono solo dati, mai programmi.
- Elenco delle esportazioni, con «Rifai».

**Home, Diario, Collezione, dati**
- Più computer con gli stessi dati, attraverso una cartella tua (anche di Drive o Dropbox) e senza account. Solo con Chrome o Edge. Ciò che elimini su uno non sparisce dagli altri senza chiedere.
- Home a riquadri: si scelgono e si mettono in ordine. Ispirazioni che cambiano ogni giorno.
- Dieci lezioni da un minuto, sull'app vera, e tre esempi in più: una storia con due finali, una tavola a fumetti, una pagina di diario.
- Linea del tempo con filtri. Nei luoghi, tutte le volte che ci sei stato. In ogni scheda, le altre cose che parlano della stessa.
- Collezione a scaffale, statistiche per anno e per serie, importazione ed esportazione come tabella (CSV).
- I dati di un gioco si possono cercare su Wikidata: parte solo il titolo, solo quando premi «Cerca», e scegli tu che cosa aggiungere.
- Backup di una parte sola e controllo dell'archivio.

**Corretti**
- *Nella Home e in «Esplora» i pulsanti di un oggetto sparivano prima di riuscire a premerli.* Uscendo dall'oggetto tutto si spegneva, e i pulsanti stanno fuori. Ora l'ultimo oggetto resta acceso, e passando sopra a un altro per strada non cambia finché non ci si ferma.
- *Aggiungendo un backup dopo aver aperto la Collezione, voti e partite dei giochi già in catalogo non arrivavano.* Le schede del catalogo nascono con la data di oggi e sembravano più nuove delle tue. Ora una scheda mai toccata non copre mai quella di un backup.
- *Un tema personale non si vedeva finché non si ricaricava la pagina.* L'elenco si leggeva solo all'avvio; lo stesso per i font arrivati da un file. Ora si rilegge quando la Libreria cambia.
- *Aprendo un backup dall'Editor, i dati si aggiungevano senza chiedere.* Ora si vede che cosa contiene e si conferma, come nelle Impostazioni.
- *In un'altra lingua, modelli ed esempi avevano le azioni e qualche data in italiano.* Le azioni nascevano sempre nella lingua predefinita. Ora seguono quella scelta.
- *In inglese, tedesco e spagnolo il pulsante per tornare indietro diceva «Cancel» invece di «Undo».* In italiano sono la stessa parola, e il dizionario ne teneva una sola. Ora le parole con due sensi hanno due voci.
- *Un animale che l'app non conosce prendeva un nome sbagliato:* un procione diventava «Gatto». Se i due modelli non sono d'accordo, ora scrive «Animale».
- *I video WebM non dicevano quanto duravano*, e in molti lettori non si poteva andare avanti e indietro. Il browser scrive la durata solo se la sa in partenza: ora la aggiunge l'app.
- *Con la finestra stretta il nome di un'icona finiva fuori dallo schermo.* Si metteva di fianco, come nella barra laterale, anche quando le icone sono in fila in basso.
- *Su schermi da 320 pixel la scheda di un gioco e le pagine di diario uscivano dal bordo*, e in francese due nomi della barra in basso si toccavano. Le caselle con la data non si stringevano, e ogni nome aveva lo stesso spazio.

**Pubblicazione**
- L'annuncio su Discord è un lavoro a parte: arriva anche se l'APK non si costruisce, e si può rimandare da solo.

**Permessi nuovi**
- Microfono, chiesto solo premendo «Registra». Nell'app Android sono due voci: registrare (`RECORD_AUDIO`) e regolare l'ingresso audio (`MODIFY_AUDIO_SETTINGS`), che serve al primo.
- L'app può parlare con `www.wikidata.org`, solo quando premi «Cerca» in «Cerca online».
- La cartella condivisa la scegli tu, e il browser chiede di nuovo il permesso quando serve.

## 1.2.0 — 27 dicembre 2026

Funzioni nuove, nessun dato da convertire: per questo cambia la seconda cifra.

**Scena automatica**
- «Crea la scena da sola»: riconosce le cose nella foto, le ritaglia una per una, disegna i contorni e scrive nomi e azioni. È un passo solo della cronologia: «Annulla» toglie tutto.
- L'elenco «Trovato nella foto» mostra ciò che ha visto e quanto ne è sicura. Un tocco mette o toglie ogni cosa. Si scelgono quanti soggetti, quante azioni, e se scrivere i nomi.
- Conosce circa 220 tra persone, animali, oggetti e luoghi, con il nome in cinque lingue. Delle persone dice solo «Qualcuno».
- Gira sul dispositivo con tre piccole reti neurali. La prima volta chiede il permesso e scarica 30 MB dall'app stessa. La foto non esce mai.
- Il lavoro si può interrompere, e non blocca più la pagina.

**Lingue**
- L'app è in italiano, inglese, francese, tedesco e spagnolo. Parte nella lingua del dispositivo e si cambia dalla Home o dalle Impostazioni.
- Date, numeri, plurali e ordine alfabetico seguono la lingua.

**Libreria e Studio**
- 69 adesivi nuovi disegnati a gesso e 32 parole scritte a mano, tutti originali.
- Sei impaginazioni che li usano: scarabocchi sulla foto, cielo disegnato, pagina scarabocchiata, playlist, diario di campo, muro scarabocchiato.

**Corretti**
- *Nella striscia delle scene il conteggio diceva «1 pagine».* Mancava la forma al singolare.

## 1.1.0 — 27 dicembre 2026

Funzioni nuove e correzioni, nessun dato da convertire: per questo cambia la seconda cifra.

**Schermo intero**
- *Che cosa succedeva:* su un monitor le pagine restavano in una colonna al centro, con due grandi vuoti ai lati e schede piccole.
- *Perché:* il contenitore comune a tutte le pagine si fermava a 1240 pixel, e ogni griglia aveva misure sue.
- *Adesso:* margini, spazi e larghezza delle schede sono in un posto solo e seguono la finestra. Più lo schermo è largo, più schede stanno in una riga. Testi e comandi crescono un po' sui monitor grandi. I limiti restano dove servono a leggere: paragrafi, quaderno, finestre.
- Le pagine vuote hanno l'invito al centro dello spazio che resta. In Editor c'è anche qualcosa da cui partire.
- La scheda di un gioco, le Impostazioni e le statistiche si dispongono su più colonne. La mappa riempie la finestra.
- In una finestra bassa si raggiungono tutte le voci del menu.

**Eliminare**
- Un cestino accanto all'elemento scelto sulla foto, su ogni livello, su ogni progetto e su ogni voce della linea del tempo. Si può sempre tornare indietro con «Annulla».
- «Seleziona» per eliminare o archiviare più cose insieme. I progetti archiviati spariscono dagli elenchi ma restano nella linea del tempo e nel backup.
- Un progetto si elimina anche dal menu dell'editor, e si può segnare come finito.

**Interfaccia**
- Barra laterale che si stringe alle sole icone. I nomi dei comandi compaiono passandoci sopra o arrivandoci con la tastiera.
- Densità compatta, standard o spaziosa, in Impostazioni.
- Anche Diario › Pagine ha titolo e descrizione.

**Corretti**
- *Nella Home il nome di un oggetto finiva sotto le sue azioni* se la finestra era larga e bassa. Le azioni venivano messe al loro posto dopo il nome, senza più controllare. Ora il nome si sposta.
- *Sui tablet il titolo della Home copriva le foto appese al muro.* La scena era troppo alta e il disegno veniva tagliato ai lati.

## 1.0.0 — 25 dicembre 2026

Prima versione pubblica. Parte da 1.0.0 perché l'app è completa nelle sue sei aree e il formato dei dati è fissato: da qui in poi ogni cambiamento avrà la sua migrazione.

**Editor**
- Selezione del soggetto a mano: ricerca guidata, pennello, gomma, lazo, lazo magnetico, poligono, punti del bordo, bacchetta. Facoltativa quella automatica, che gira sul dispositivo.
- Contorni che seguono la sagoma, con 10 stili pronti e ogni dettaglio regolabile.
- Nomi, azioni e tasti che si dispongono da soli senza coprirsi. Cinque lingue.
- Tre modalità, livelli, gruppi, guide, copia e incolla dello stile, cronologia, salvataggio automatico.
- 12 atmosfere e regolazioni della foto, mai distruttive. 15 effetti sopra la scena.

**Studio, Diario, Libreria, Collezione**
- 35 modelli: scene di gioco, storie, storyboard, fumetti, cartoline, album, scrapbook, muri.
- Riquadri di storyboard e fumetti: ordine, spazio, margine e bordo si regolano tutti insieme.
- Pagine di diario, ricordi e altri progetti si appoggiano su muri e album con un tocco.
- Scene esplorabili e storie da guardare a tutto schermo.
- Diario personale, linea del tempo, luoghi su mappa, ricordi di gioco, sfide.
- 314 pezzi disegnati per l'app, 6 temi, 31 font, temi e modelli propri.
- Collezione di giochi con copie, edizioni, piattaforme, partite, voti e statistiche.

**Esportazione e dati**
- PNG, JPEG, PDF, ZIP di immagini, foglio unico, vignette separate, video.
- Backup e ripristino completi, progetti come file, controllo dei file importati.
- Nell'app Android, una seconda copia dei dati che si aggiorna da sola.

**Dove gira**
- Browser, app installabile che funziona senza rete, progetto Android.
- Si usa col mouse, con le dita o con la sola tastiera.

**Permessi dell'app Android:** rete (solo per versione e link) e, fino ad Android 10, scrittura dei file per salvare in Immagini.
