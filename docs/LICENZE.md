# Licenze e provenienza

Il codice e tutti i disegni dell'app sono originali, con licenza [MIT](../LICENSE). Qui c'è tutto ciò che è di altri, e ciò che è stato fatto apposta. `npm run check` si ferma se nella cartella `public` compare un file che non è in questa pagina o nell'elenco dei font.

## Immagini d'esempio

| File in `public/demo` | Che cos'è | Autore e licenza |
| --- | --- | --- |
| `gatto.jpg` | «Chelsea», la gatta delle immagini di prova di scikit-image, ritagliata e ingrandita | Stéfan van der Walt, CC0 |
| `caffe.jpg` | Una tazzina di caffè, dalle immagini di prova di scikit-image | Rachel Michetti per Pikolo Espresso Bar, CC0 |
| `procione.jpg` | Un procione, l'immagine «face» di SciPy | Pubblico dominio |
| `scrivania.jpg`, `scrivania-o.jpg`, `scrivania-v.jpg` | La scena della Home | Originali: render 3D fatti per l'app con `scripts/scena3d` |
| `quaderno.jpg`, `macchina.jpg`, `giochi.jpg`, `finestra.jpg` | Particolari della stessa scena | Originali |
| `maschera-procione.lfm`, `maschera-…` | Sagome dei soggetti e degli oggetti | Originali, calcolate dall'app o dalla scena 3D |

I dischi, la fotocamera, il quaderno e i poster della scena sono inventati: nessun marchio, nessuna copertina vera.

Le 14 immagini di riferimento ricevute all'inizio del progetto non sono nel repository: alcune mostrano persone vere, altre fotogrammi del gioco. Sono servite solo per guardare.

## Rete neurale

| File | Che cos'è | Licenza |
| --- | --- | --- |
| `public/ai/u2netp.onnx` | U²-Net-P, la versione piccola di U²-Net (Qin e altri, 2020), per trovare il soggetto di una foto. 4,6 MB, SHA-256 `309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8` | Apache 2.0, [xuebinqin/U-2-Net](https://github.com/xuebinqin/U-2-Net) |

## Font

28 famiglie, tutte con licenza SIL Open Font License o Apache 2.0, che permettono di includerle in un'app. Autori e licenze uno per uno in [public/font/LICENZE.txt](../public/font/LICENZE.txt). Sono versioni ridotte ai caratteri delle lingue dell'app.

Il font di Life is Strange non c'è: l'app usa alternative libere con un'aria simile, e chi possiede altri font può importarli. Restano sul suo dispositivo.

## Mappa

Il profilo delle terre emerse viene da [Natural Earth](https://www.naturalearthdata.com) 1:110m, pubblico dominio, attraverso il pacchetto `world-atlas` (ISC). È stato semplificato e ridisegnato con il tratto dell'app.

## Librerie dentro l'app

| Libreria | Licenza |
| --- | --- |
| React, React DOM | MIT |
| Capacitor e i suoi moduli App, Filesystem, Share | MIT |
| Lucide (icone dei comandi) | ISC, alcune da Feather (MIT) |
| ONNX Runtime Web | MIT |
| AndroidX, solo nell'APK | Apache 2.0 |

I testi completi si leggono nell'app: Impostazioni › Informazioni › «Leggi tutte le licenze». Il file `public/licenze.txt` si rigenera con `node scripts/licenze.mjs`.

## Disegni fatti per l'app

Contorni, tasti di controller e tastiera, 121 disegni, carte, nastri, cornici, adesivi, fumetti, atmosfere, frontespizi dei giochi, icona e marchio: scritti come codice in `src/disegno` e `src/modelli`. Sono ricostruzioni libere di un linguaggio visivo, non copie di file del gioco, e l'app non li presenta mai come originali.

I tasti dei controller usano lettere e forme geometriche semplici disegnate da zero, senza loghi delle console.

## Marchi

Life is Strange è un marchio di Square Enix. I titoli della serie compaiono nella Collezione solo per indicare i giochi di cui si parla. L'app non contiene loghi, copertine, immagini, musiche, testi o font dei giochi, e non è approvata da chi li ha fatti.

Le copertine nella Collezione le aggiunge chi usa l'app, per sé.

## Se aggiungi qualcosa

Prima di mettere un file di altri in `public`: controlla che la licenza permetta di distribuirlo, aggiungi qui nome, autore, licenza e indirizzo, poi `npm run check`. Se la provenienza non è chiara, non si mette.
