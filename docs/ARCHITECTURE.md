# Architettura

Un solo codice per sito, app installata e APK. Tutto gira sul dispositivo: non c'è un server.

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
| `src/immagini` | Controllo dei file, data di scatto, GPS, regolazioni sui pixel | nucleo, atmosfere di `modelli` |
| `src/disegno` | Dal modello alla tela: foto, contorni, testi, tasti, carta, effetti | nucleo, maschere, immagini, disegni pronti di `modelli` |
| `src/modelli` | Pezzi, disegni, temi, atmosfere, modelli, azioni, catalogo, operazioni sulle pagine e sui riquadri delle tavole | nucleo, calcoli geometrici di `disegno` |
| `src/dati` | Archivio, risorse, backup, controllo dei dati importati, collezione, linea del tempo | nucleo, immagini, maschere, catalogo di `modelli` |
| `src/esporta` | Immagini, PDF, ZIP, foglio, vignette, video | disegno, dati |
| `src/ai` | Selezione automatica facoltativa, dietro un'interfaccia sostituibile | maschere |
| `src/servizi` | Aggiornamenti, link, diagnostica, salvataggio dei file, parte Android | dati |
| `src/ui` | Schermate. Ogni area si carica quando la si apre | tutto il resto |

`nucleo`, `maschere`, `modelli`, `dati` ed `esporta/pdf.ts` non toccano la pagina web: le prove di unità li eseguono direttamente con Node.

## Che cosa succede quando…

**…si importa una foto.** `controllo.ts` guarda se il file è intero e cancella il GPS. Il browser lo apre davvero: se non ci riesce, niente entra nell'archivio. Si salvano l'originale e, se serve, una copia piccola per le liste. L'editor lavora su un'anteprima di 2048 pixel (1600 sui dispositivi con poca memoria).

**…si sceglie un soggetto.** Il riquadro diventa un problema di taglio minimo: due miscele di colori, dentro e fuori, e un confine che costa meno dove la foto ha un bordo (GrabCut, con il taglio di Boykov e Kolmogorov). «Sì» e «No» aggiungono vincoli e il calcolo riparte. Gira in un worker, in pochi secondi. Il risultato è una maschera a 8 bit, al massimo 1536 pixel di lato, compressa con un formato proprio.

**…si disegna il contorno.** Dalla maschera si calcola il campo di distanza, da lì le linee (marching squares), poi il tratto a mano le fa tremare quanto basta. La stessa sagoma serve anche per mettere un elemento dietro al soggetto.

**…si sposta un elemento.** Il tavolo ridisegna la pagina riusando i pezzi già pronti (foto regolata, contorni, carte). Al rilascio nasce un passo di cronologia e parte il salvataggio, 0,7 secondi dopo l'ultima modifica.

**…si porta un ricordo sul foglio.** Una pagina di diario, un ricordo o un altro progetto diventano istantanee e un biglietto (`Ricordi.tsx`). Le foto sono le stesse dell'archivio, non copie; di un progetto si stampa la prima scena com'è in quel momento. L'originale non cambia più insieme alla copia, e le note private non escono dal diario.

**…si esporta.** `rendi.ts` apre le foto originali, crea una tela della misura chiesta e ridisegna tutto. Se il dispositivo non regge quella misura, si riduce e lo dice. Non si fotografa mai lo schermo, quindi maniglie, guide e pannelli non possono finirci dentro.

## Esportazione

| Che cosa | Come |
| --- | --- |
| PNG, anche trasparente, e JPEG | Tela a piena misura, poi codifica del browser |
| PDF | Una pagina per scena, immagini JPEG, scritto da `pdf.ts` senza librerie |
| Tutte le scene, vignette separate | ZIP di immagini |
| Storyboard | Un foglio con tutte le scene, numeri e nomi; le note solo se si vogliono |
| Video | Le scene in sequenza, con transizioni e animazioni, registrate in tempo reale con MediaRecorder: MP4 o WebM secondo il browser |

Il GIF non c'è: con sfumature e grana verrebbe pesante e brutto, il video fa lo stesso lavoro.

## Senza rete

`src/sw.js` conserva i file dell'app al primo avvio, tranne la rete neurale che si conserva solo se la si usa. Una versione nuova si scarica in silenzio e parte solo quando si preme «Ricarica e aggiorna»: mai un ricaricamento a metà di un lavoro. Dentro l'app Android il service worker è spento, i file sono già nell'APK.

Se l'app non riesce a partire (browser troppo vecchio, un file che non arriva), `public/avvio.js` lo dice al posto della rotellina. È scritto con la sintassi di dieci anni fa, perché deve funzionare proprio dove il resto non funziona.

## Selezione automatica

`src/ai/fornitori.ts` definisce che cosa deve saper fare un motore: dire se può funzionare e, data una foto, restituire una maschera. Oggi ce n'è uno, U²-Net-P con ONNX Runtime Web. Aggiungerne un altro non tocca l'editor. Se manca o fallisce, restano tutti gli strumenti a mano.

## Dipendenze

| Libreria | Licenza | Perché |
| --- | --- | --- |
| React 19 | MIT | Interfaccia |
| Capacitor 8 | MIT | App Android, file, condivisione, tasto indietro |
| lucide-react | ISC | Icone dei comandi, incluse una per una |
| onnxruntime-web | MIT | Solo se si accende la selezione automatica |

In costruzione e per le prove: Vite, TypeScript, ESLint, playwright-core. Archivio, ZIP, PDF, disegno, selezione e navigazione sono scritti qui, perché bastano poche righe o perché le librerie esistenti non facevano ciò che serviva.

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
| `node scripts/schermate.mjs` | Rifotografa le schermate di `docs/schermate` |
| `node scripts/icone.mjs` | Ridisegna le icone del sito e di Android |
| `node scripts/licenze.mjs` | Riscrive `public/licenze.txt` quando cambiano le dipendenze |
| `node scripts/demo.mjs <render>` | Prepara le foto d'esempio dai render di `scripts/scena3d` |
| `node scripts/pacchetto.mjs` | Prepara lo zip per GitHub |
