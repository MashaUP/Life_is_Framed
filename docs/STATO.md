# Stato delle funzioni

Versione 1.0.0, 25 dicembre 2026. «Completa» vuol dire realizzata e provata nel browser (Chromium), dall'interfaccia. I risultati sono in [TEST_PLAN.md](TEST_PLAN.md).

## Completo

| Area | Funzioni |
| --- | --- |
| Foto | JPEG, PNG, WebP, GIF, BMP, SVG e ciò che il browser sa aprire, fino a 200 megapixel. Trascinare, incollare, menu Condividi. Ritaglio, rotazione, raddrizzamento, specchio. L'originale non cambia mai |
| Selezione a mano | Ricerca guidata con «Sì» e «No», pennello, gomma, lazo, lazo magnetico, poligono, punti sul bordo, bacchetta. Allargare, stringere, sfumare, levigare, invertire, aderire al bordo. Più soggetti con maschere indipendenti |
| Contorni | Segue la sagoma. 10 stili pronti; colore, spessore, opacità, bagliore, sfocatura, distanza, tratteggio, tratto a mano, movimento |
| Interazioni | Nome e azioni con un tocco, suggerimenti per categoria, tasti di Xbox, PlayStation, Nintendo, tastiera e mouse, cinque lingue, disposizione automatica, più soggetti, descrizione e stato |
| Editor | Spostare, ridimensionare, ruotare, duplicare, copiare e incollare anche tra scene, raggruppare, bloccare, allineare, distribuire, guide, righelli, agganci, livelli, cronologia con anteprima, copia dello stile, scorciatoie modificabili |
| Atmosfera | 12 preset, 17 regolazioni, 15 effetti, sfocatura selettiva, bande da cinema |
| Modalità | In gioco, diario, ibrido |
| Studio | Esplorazione, dialoghi, scelte, schermata completa, storie a più scene, storyboard e fumetti con ordine, spazio, margine e bordo dei riquadri regolabili insieme, capitoli, confronto tra due foto o tra la foto e la scena finita, riavvolgimento, mirino, etichette in prospettiva, elementi dietro al soggetto, disegni animati |
| Diario | Cartoline, album, scrapbook, pagine personali, linea del tempo, luoghi con mappa, muri con foto, pagine di diario, ricordi e altri progetti, ricordi di gioco, sfide |
| Libreria | 314 pezzi, preferiti, recenti, ricerca, raccolte, temi, font, modelli, adesivi, interazioni, dialoghi e composizioni propri, soggetti ritagliati come adesivi |
| Collezione | Più serie, catalogo iniziale, copie, edizioni, piattaforme, partita, voti, recensioni, campi liberi, filtri, ordinamenti, tre viste, statistiche, file di scambio |
| Esportazione | PNG anche trasparente, JPEG, PDF, ZIP, foglio unico, vignette, video, misure salvate |
| Dati | Salvataggio automatico, versioni precedenti, ripresa dopo una chiusura improvvisa, backup, progetti come file, avviso se un progetto è aperto in due schede |
| Piattaforma | Sito adatto a ogni schermo, installabile, funzionante senza rete, aggiornamento a comando |
| Sostegno | Ko-fi in fondo alla Home, nel piè di pagina e in Impostazioni. Si nasconde, e sparisce da solo se il link non è disponibile |

## Parziale

| Funzione | Che cosa c'è | Che cosa manca |
| --- | --- | --- |
| Selezione automatica | Trova il soggetto principale con una rete neurale sul dispositivo | Riconoscere **che cosa** è il soggetto, separare più soggetti in un colpo |
| Suggerimenti di testo e azioni | Un elenco scritto a mano, scelto in base alla categoria | Suggerimenti che guardano la foto. L'interfaccia per aggiungere un motore c'è (`src/ai/fornitori.ts`) |
| Foto HEIC | Si aprono dove il sistema lo permette | Un convertitore interno: peserebbe diversi megabyte |
| Persistenza su Android | Archivio della WebView più una seconda copia nei file privati | Conferma su un telefono vero |

## Non realizzato

| Funzione | Perché | Come si potrebbe fare |
| --- | --- | --- |
| GIF animate | 256 colori: sfumature e grana verrebbero male, e il file sarebbe pesante. C'è il video | Un codificatore come `gifenc` a partire da `disegnaSequenza` |
| Sincronizzazione tra dispositivi | Richiederebbe un account e un server, che il progetto esclude | Backup in una cartella già sincronizzata dall'utente |
| Prezzi e copertine da internet | Vorrebbe dire dipendere da servizi esterni e distribuire immagini protette | Le copertine si aggiungono a mano |

## Bloccato dall'ambiente in cui è stata scritta

| Che cosa | Che cosa manca | Come sbloccarlo |
| --- | --- | --- |
| Costruire l'APK | Android SDK (piattaforma 36) e librerie di Google: i loro siti non sono raggiungibili da lì | Actions › App Android, oppure `npm run apk` sul proprio computer: [ANDROID.md](ANDROID.md) |
| Provare su un telefono | Un dispositivo | Elenco di prove in [ANDROID.md](ANDROID.md#che-cosa-va-provato-sul-telefono) |
| Firefox, Edge, Safari | Quei browser | Actions › Altri browser esegue le prove di editor, diario e collezione su Firefox, Edge e WebKit. Safari su iPhone va provato a mano |
| I lavori automatici di GitHub | Un repository pubblicato | Al primo caricamento dicono da soli se qualcosa non va |

## Limiti noti

- Il **browser può cancellare i dati** dei siti se il disco è pieno, e Safari dopo circa una settimana senza visite, se il sito non è installato sulla schermata Home. L'app chiede di conservarli, ma la garanzia vera è il backup.
- Il **video si registra in tempo reale**: dieci secondi di storia richiedono dieci secondi, con l'app aperta davanti. Il formato (MP4 o WebM) dipende dal browser. Non c'è audio.
- L'**editor lavora su un'anteprima** di 2048 pixel: ingrandendo molto la foto appare morbida. L'esportazione usa l'originale.
- La **ricerca guidata fatica** quando soggetto e sfondo hanno gli stessi colori: aiutano «Sì», «No» e il pennello.
- La **prima selezione automatica** richiede qualche secondo, e circa 19 MB da scaricare.
- **Annulla e ripeti** valgono finché il progetto è aperto. Dopo, restano le versioni precedenti.
- Su **iPhone** non si può scegliere in che cartella salvare: decide Safari.
- I **testi dell'interfaccia** sono solo in italiano. Le azioni nelle scene sono in cinque lingue.

## Idee per dopo

Non richieste, solo annotate: scatto diretto dalla fotocamera, altre lingue per l'interfaccia, audio nei video, più cataloghi di giochi pronti.
