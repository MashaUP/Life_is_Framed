# Architettura

Un solo codice per sito, app installata e APK. Tutto gira sul dispositivo. L'unico pezzo fuori è `server/`, facoltativo: chi vuole lo installa per sé.

## In breve

```
 Home   Editor   Studio   Diario   Libreria   Collezione        src/ui
   \      |        |        |         |          /
    ──────┴── stesso progetto, stesso motore ───┴──
                         │
   modelli (pezzi, temi, modelli, operazioni)                   src/modelli
                         │
   disegno (una pagina → una tela)     maschere (sagome)        src/disegno, src/maschere
                         │
   dati (IndexedDB, backup, controllo)     esporta              src/dati, src/esporta
```

- **Un progetto è un elenco di pagine, una pagina è un elenco di elementi.** Una scena di gioco, un album e un muro di foto sono lo stesso tipo di dato: per questo un modello del Diario si apre nell'Editor e un adesivo dello Studio finisce sul muro.
- **Un solo disegnatore.** `disegnaPagina` serve editor, anteprime, miniature, esplorazione, video ed esportazione. Ciò che si vede è ciò che si esporta, solo con più pixel.
- **Dati immutabili.** Le operazioni restituiscono una pagina nuova che condivide con la vecchia tutto ciò che non è cambiato. Annulla e ripeti conservano questi stati, non copie di immagini.
- **L'originale non si tocca.** Regolazioni, ritaglio, selezioni e contorni sono numeri accanto alla foto.

## Cartelle

| Cartella | Compito | A chi si appoggia |
| --- | --- | --- |
| `src/nucleo` | Tipi, geometria, rumore, tratto a mano, colori, font, cronologia, valori di partenza | solo ai temi e alle azioni di `modelli`, per i valori di partenza |
| `src/maschere` | Selezioni: ricerca guidata, lazo magnetico, campo di distanza, contorni, worker | nucleo |
| `src/immagini` | Controllo dei file, foto HEIC, data di scatto, GPS, prospettiva, regolazioni sui pixel, «Foto dipinta», volti, sfondo dei PNG | nucleo, atmosfere di `modelli` |
| `src/disegno` | Dal modello alla tela: foto, contorni, testi, tasti, carta, effetti | nucleo, maschere, immagini, disegni pronti di `modelli` |
| `src/modelli` | Pezzi, disegni, contorni pronti, cornici, temi, atmosfere, modelli, azioni, catalogo, operazioni sulle pagine e sui riquadri delle tavole | nucleo, calcoli geometrici di `disegno` |
| `src/dati` | Archivio, risorse, backup, cronologia che resta, controllo dei dati importati, collezione e tabelle, linea del tempo, legami, suoni e loro sintesi, personaggi, moodboard, pacchetti | nucleo, immagini, maschere, catalogo di `modelli` |
| `src/esporta` | Immagini, stampa, PDF, ZIP, foglio, vignette, video e i loro contenitori, GIF, audio | disegno, dati |
| `src/ai` | Assistente (capire, controllare, fare), automazioni, riconoscimento facoltativo dietro un'interfaccia sostituibile, scena automatica, nomi imparati | maschere, modelli, dati |
| `src/lingue` | I dizionari: una voce per ogni testo italiano del codice | |
| `src/servizi` | Aggiornamenti, link, diagnostica, salvataggio dei file, cartella condivisa, Wikidata, parte Android | dati |
| `src/ui` | Schermate. Ogni area si carica quando la si apre | tutto il resto |

`nucleo`, `maschere`, `modelli`, `dati` ed `esporta/pdf.ts` non toccano la pagina web: le prove di unità li eseguono direttamente con Node.

## Che cosa succede quando…

**…si importa una foto.** `controllo.ts` guarda se il file è intero e cancella il GPS. Una foto HEIC passa prima da `heic.ts`: un worker carica libheif, la decifra e ne fa un JPEG, tenendo solo la data. Poi il browser la apre davvero: se non ci riesce, niente entra nell'archivio. Si salvano l'originale e, se serve, una copia piccola per le liste. L'editor lavora su un'anteprima di 2048 pixel (1600 sui dispositivi con poca memoria); ingrandendo, una terza tela ridisegna dall'originale solo la parte che si vede.

**…si sceglie un soggetto.** Il riquadro diventa un problema di taglio minimo: due miscele di colori, dentro e fuori, e un confine che costa meno dove la foto ha un bordo (GrabCut, con il taglio di Boykov e Kolmogorov). «Sì» e «No» aggiungono vincoli e il calcolo riparte. Gira in un worker, in pochi secondi. Il risultato è una maschera a 8 bit, al massimo 1536 pixel di lato, compressa con un formato proprio.

**…si cerchia una cosa.** Lo strumento `cerchia` del selettore disegna i giri mentre si trascina, con lo stesso seme che avranno dopo. Al rilascio l'ovale diventa una maschera e nasce un soggetto col contorno a cerchi: da lì in poi è un soggetto come gli altri.

**…si disegna il contorno.** Dalla maschera si calcola il campo di distanza, da lì le linee (marching squares), poi il tratto a mano le fa tremare quanto basta. La stessa sagoma serve anche per mettere un elemento dietro al soggetto.

**…si dipinge una foto.** `dipinta.ts` lavora in due tempi. Prima *pensa* il quadro, a 1152 pixel: divide la foto in piani di colore che seguono i bordi, sceglie una tavolozza con le ombre tinte e prepara le pennellate, più fitte dove ci sono un volto (`volti.ts`) o il soggetto. Poi lo *stende* a qualunque misura: per questo l'anteprima e il file finale coincidono, senza ingrandire niente. Il pensiero sta in un worker, due o tre secondi; `quadri.ts` lo conserva, e muovendo un cursore si vede l'ultimo finito finché arriva il nuovo.

**…si mette una cornice.** Se la foto occupa la pagina, si fa più piccola quanto basta e porta con sé ciò che le sta sopra; togliendola torna tutto dov'era (`modelli/cornici.ts`).

**…si cambia modalità.** `cambiaModo` sposta tutto insieme alla foto. I pezzi di un gruppo restano rigidi tra loro, ciò che sta sopra una foto tiene i colori chiari, e le decorazioni si mettono solo dove non coprono niente. La pagina ricorda con `rigidi` che i gruppi sono stati mossi così: quelle passate in «Diario» con una versione vecchia tornano indietro con i conti di allora.

**…si ripreme un effetto.** `giaMesso` dice se un pezzo della Libreria è già sulla scena. Per effetti e cornici il secondo tocco lo toglie; tutti gli altri pezzi si possono mettere più volte.

**…si sposta un elemento.** Il tavolo ridisegna la pagina riusando i pezzi già pronti (foto regolata, contorni, carte). Al rilascio nasce un passo di cronologia e parte il salvataggio, 0,7 secondi dopo l'ultima modifica.

**…si tocca la scena.** `tavolo.ts` riceve tutte le dita. Un tocco sceglie, due di fila aprono, tenere premuto apre il menu o mostra l'originale; con due dita si ingrandisce la vista o l'elemento, e un colpetto fermo annulla. Le soglie stanno in `src/ui/gesti.ts`, con gli stessi numeri per tutta l'app, e l'elenco che si legge nelle Impostazioni in `modelli/gesti.ts`. Due cose del browser vanno sapute: dopo un gesto manda anche i finti eventi del mouse, che chiuderebbero ciò che si è appena aperto; e dopo un colpo veloce crede che la pagina scorra ancora e butta via il tocco dopo. `ditaMie`, `ditaLibere` e `zittisciClic` servono a questo.

**…si elimina qualcosa.** `dati/cestino.ts` toglie le righe e nella stessa transazione ne mette una copia in `valori`. L'avviso con «Annulla» e la pagina «Eliminati di recente» rimettono la stessa copia. La domanda prima di eliminare resta solo dove una copia non c'è.

**…si porta un ricordo sul foglio.** Una pagina di diario, un ricordo o un altro progetto diventano istantanee e un biglietto (`Ricordi.tsx`). Le foto sono le stesse dell'archivio, non copie; di un progetto si stampa la prima scena com'è in quel momento. L'originale non cambia più insieme alla copia, e le note private non escono dal diario.

**…si chiede qualcosa all'assistente.** La frase diventa un elenco di passi (sotto, [Assistente](#assistente)). I passi lavorano su una copia della scena, la bozza. «Applica» la mette al posto dell'originale in un solo passo di cronologia; se nel frattempo la scena è cambiata, la bozza si rifà.

**…si guarda una storia.** `cinema.ts` tiene il tempo: scena, camera, comparse, passaggi, scelte e suoni. Lo usano Montaggio, Anteprima e video, quindi ciò che si vede montando è ciò che esce. Quando la scena scorre i disegni sono *vivi*: ogni segno a mano alterna quattro versioni di sé, sei volte al secondo. «Si disegna» scopre un elemento lungo il suo stesso tracciato. `perFilmato` applica le scelte della finestra «Esporta» a una copia delle pagine: il progetto non cambia.

**…si aggiorna l'app Android.** `servizi/aggiorna-apk.ts` legge `version.json` e passa il numero a `AggiornaPlugin.java`, che scarica l'APK di quella release, controlla impronta, nome, versione e firma e lo consegna all'installatore di Android.

**…si esporta.** Il lavoro entra in una coda (`ui/lavori.ts`): la finestra si può chiudere, si continua altrove e alla fine arriva il file. `rendi.ts` apre le foto originali, crea una tela della misura chiesta e ridisegna tutto. Se il dispositivo non regge quella misura, si riduce e lo dice. Non si fotografa mai lo schermo, quindi maniglie, guide e pannelli non possono finirci dentro. Chi disegna segna ogni file che ha chiesto e non ha trovato: se ne manca uno, l'app lo dice prima di salvare.

## Esportazione

| Che cosa | Come |
| --- | --- |
| PNG, anche trasparente, e JPEG | Tela a piena misura, poi codifica del browser |
| Per la stampa | Foglio in centimetri, margine e punti per pollice, scritti anche dentro il file (`stampa.ts`) |
| PDF | Una pagina per scena, immagini JPEG, scritto da `pdf.ts` senza librerie |
| Tutte le scene, vignette separate | ZIP di immagini |
| Storyboard | Un foglio con tutte le scene, numeri e nomi; le note solo se si vogliono |
| Video | Le scene in sequenza con suoni, camera e passaggi. `filmato.ts` disegna un fotogramma alla volta e lo fa comprimere al browser (WebCodecs), i suoni si mescolano a parte, `contenitori.ts` scrive il file: MP4 (H.264 con AAC, oppure Opus) o WebM (VP9 o VP8 con Opus). Dove WebCodecs manca si registra dal vivo con MediaRecorder, e ai WebM si aggiunge la durata (`webm.ts`) |
| GIF | 256 colori scelti fotogramma per fotogramma, retino fisso, solo ciò che cambia da un fotogramma all'altro. Codificatore in `gif.ts`, senza librerie |
| Fotogrammi | ZIP di JPEG numerati, per chi monta altrove |

## Collezione

Le quattro viste (`ui/collezione`) leggono lo stesso elenco, già filtrato, ordinato e diviso in gruppi da `dati/collezione.ts`. Sono `Copertine.tsx`, `LibreriaGiochi.tsx`, `Scaffale.tsx` e `Catalogo.tsx`; il menu di un gioco è uno solo (`azioni.tsx`). Le copertine proprie passano tutte da `copertine.ts`, da dovunque arrivino, e `dati/copertine.ts` trova il gioco dal nome del file.

## Suoni dell'app

`sintesi.ts` calcola i suoni campione per campione: corde pizzicate con l'algoritmo di Karplus e Strong, rumori filtrati, inviluppi. Una **ricetta** («ottobre/3») dice quale suono e quale versione; la stessa ricetta dà sempre lo stesso suono. Il calcolo sta in un worker, e il risultato si comprime e diventa un file come gli altri (`suoni-pronti.ts`). Musica e ambienti sono anelli: la coda dell'ultima nota finisce sull'inizio, così ripetendoli non si sente il punto di giunzione.

## Senza rete

`src/sw.js` conserva i file dell'app al primo avvio, tranne reti neurali e lettore HEIC, che si conservano solo se si usano. Una versione nuova si scarica in silenzio e parte solo quando si preme «Ricarica e aggiorna»: mai un ricaricamento a metà di un lavoro. Dentro l'app Android il service worker è spento, i file sono già nell'APK.

Se l'app non riesce a partire (browser troppo vecchio, un file che non arriva), `public/avvio.js` lo dice al posto della rotellina. È scritto con la sintassi di dieci anni fa, perché deve funzionare proprio dove il resto non funziona.

## Assistente

| Passo | Dove |
| --- | --- |
| Dalla frase ai passi | `capisci.ts` con le parole di `lessico.ts`, in cinque lingue. La frase si divide in pezzi, e un verbo vale anche per quelli dopo («togli adesivi e scritte»). I nomi di cose e disegni si leggono prima del resto e a parole intere, plurali compresi (`nomi.ts`): così «foglio» non è una foglia, e «barattolo di lucciole» non accende le particelle. Se una parola non si conosce ma somiglia molto a una dei comandi, si prova con quella e si tiene solo se la frase si capisce meglio; le parole vere non si toccano (`parole-vere.ts`, scritto da `scripts/lingue/parole.mjs`). Se non basta e c'è un motore, chiede a lui (`motori.ts`) |
| Che cosa si può fare | `strumenti.ts`: 58 strumenti, ciascuno con i suoi valori ammessi e il permesso che gli serve |
| Il controllo | `controlla`: ogni passo, da chiunque arrivi, passa da qui. Ciò che non è nell'elenco si scarta |
| Il lavoro | `esegui.ts` cambia una bozza, mai l'originale. Per le pagine usa le stesse operazioni dei comandi a mano |
| Vedere, applicare, annullare | `ui/assistente/cervello.ts` |

- **I motori ricevono solo testo** e possono solo restituire passi o frasi. Aggiungerne uno vuol dire scrivere un oggetto `Motore`; il resto non cambia.
- **Le automazioni** (`automazioni.ts`, `ui/assistente/flussi.ts`) sono passi salvati, con un evento e delle condizioni. Gli eventi li segnalano gli stessi punti dell'app che fanno la cosa. Se l'app è chiusa non succede niente.
- **Il lavoro su più foto** divide per giorno e ora (`gruppi.ts`), propone e crea tutto insieme.
- **`server/worker.js`** inoltra il testo a un modello. Controlla origine, codice, misura e frequenza; non scrive registri.

## Riconoscimento e scena automatica

`src/ai/fornitori.ts` definisce che cosa deve saper fare un motore: dire se può funzionare, ritagliare un soggetto, riconoscere le cose. Oggi ce n'è uno. Aggiungerne un altro non tocca l'editor. Se manca o fallisce, restano tutti gli strumenti a mano.

| Passo | Chi lo fa |
| --- | --- |
| Dove sono le cose | EfficientDet-Lite2. `guarda.ts` ne decifra i riquadri e toglie i doppioni |
| Che cosa sono | MobileNet V3 su ogni riquadro. `decidi` mette d'accordo i due modelli: delle persone non si dice altro |
| Come si chiamano, che azioni hanno | `cose.ts`: circa 220 voci in cinque lingue |
| Quali diventano soggetti | `scegli`: sicure, grandi abbastanza, non una sull'altra |
| Il ritaglio | U²-Net-P sul riquadro. Se non convince, la ricerca guidata; se nemmeno quella, un ovale |
| La scena | `scena.ts` compone contorni, nomi e azioni con le stesse funzioni dei comandi a mano, e avvicina le azioni al loro soggetto |

**Nomi imparati** (`firma.ts`, `impara.ts`). Le mille uscite di MobileNet, ridotte a mille numeri da un byte, fanno da firma di una cosa. Correggendo un nome si conserva la firma; nelle foto dopo, la cosa con la firma più simile oltre una soglia prende quel nome. Mai per le persone.

Le reti girano in `motore.worker.ts`, un filo a parte: interrompere vuol dire chiuderlo. `npm run check` non le rigenera: si rifanno con `scripts/ai/converti.py`.

## Lingue

Nel codice i testi si scrivono in italiano e basta. Durante la costruzione `scripts/lingue/testi.mjs` li avvolge in una chiamata al dizionario: la frase italiana è la chiave. `src/main.tsx` carica gli stili, poi la lingua, poi tutto il resto, così anche i cataloghi letti all'avvio sono già tradotti. Cambiare lingua ricarica la pagina.

- Sembra un testo ciò che ha più parole, o una parola con la maiuscola. Una parola sola e minuscola si segna a mano con `t('…')`.
- I valori diventano `{1}`, `{2}`: ogni lingua li può spostare. Singolare e plurale con `tn(n, '{1} gioco', '{1} giochi')`.
- Se in italiano due cose diverse si dicono allo stesso modo, si aggiunge una nota dopo «¦», che non si vede mai: `t('Annulla¦passo')` è «Undo», `Annulla` è «Cancel».
- Un nome messo dall'app si riconosce con `eNomeDato`, mai con `===`: può essere nato in un'altra lingua.
- Il catalogo dei giochi resta in italiano nell'archivio e si traduce quando si legge.
- `node scripts/lingue/estrai.mjs mancanti` elenca ciò che manca, `aggiungi` lo carica, `pulisci` toglie ciò che non serve più. `npm run check` si ferma se un dizionario è incompleto.
- In `tests/e2e/13-lingue.test.ts` ogni testo tradotto torna tra parentesi speciali: se una pagina mostra qualcosa senza, è sfuggito.

## Dipendenze

| Libreria | Licenza | Perché |
| --- | --- | --- |
| React 19 | MIT | Interfaccia |
| Capacitor 8 | MIT | App Android, file, condivisione, tasto indietro |
| lucide-react | ISC | Icone dei comandi, incluse una per una |
| onnxruntime-web | MIT | Solo se si accende il riconoscimento |
| libheif-js | LGPL 3.0 | Solo se si apre una foto HEIC: i browser, tranne Safari, non la leggono. Sta in un file a sé |

In costruzione e per le prove: Vite, TypeScript, ESLint, playwright-core. Archivio, ZIP, PDF, GIF, MP4, WebM, suoni, disegno, selezione e navigazione sono scritti qui, perché bastano poche righe o perché le librerie esistenti non facevano ciò che serviva.

## Scelte da ricordare

- **Navigazione dopo il cancelletto** (`#/diario/linea`): funziona su GitHub Pages, in locale e dentro Android senza configurare niente.
- **Il codice parla italiano**, come il resto dei progetti. I file si importano con l'estensione: così Node esegue TypeScript senza passaggi in mezzo e le prove sono semplici.
- **Le unità della pagina** hanno il lato corto a 1080: un corpo 48 è un corpo 48 su ogni foto.
- **Il caso è ripetibile.** Ogni elemento ha un seme: il tratto trema sempre allo stesso modo, sullo schermo e nell'esportazione.
- **La scena della Home** è un render fatto con Blender da `scripts/scena3d`: le trame le disegna il motore dell'app. Le sagome degli oggetti arrivano dalla scena, e i contorni li disegna l'app.

## Script

| Comando | A che cosa serve |
| --- | --- |
| `node scripts/check.mjs` | Versioni, link, segreti, privacy, licenze, permessi Android |
| `node scripts/catalogo.mjs` | Riscrive `docs/LIBRERIA.md` leggendo il codice |
| `node scripts/lingue/parole.mjs` | Riscrive l'elenco delle parole vere, quando cambiano i testi |
| `node scripts/schermate.mjs` | Rifotografa le schermate di `docs/schermate` |
| `node scripts/icone.mjs` | Ridisegna le icone del sito e di Android |
| `node scripts/licenze.mjs` | Riscrive `public/licenze.txt` quando cambiano le dipendenze |
| `node scripts/demo.mjs <render>` | Prepara le foto d'esempio dai render di `scripts/scena3d` |
| `node scripts/apk.mjs` | Costruisce l'APK sul proprio computer |
| `node scripts/controlla-apk.mjs <apk>` | Rilegge un APK finito: nome, versione, firma, pagine |
| `node scripts/pacchetto.mjs` | Prepara lo zip per GitHub |
