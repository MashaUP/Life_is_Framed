# Life is Framed

Le tue foto, come scene di un'avventura narrativa: il contorno bianco disegnato a mano intorno a chi ami, il suo nome, le azioni da scegliere, i dialoghi, le pagine di diario. In più, uno scaffale per i giochi che hai amato.

**Nel browser:** https://mashaup.github.io/Life_is_Framed/ · **Android:** [ultima release](https://github.com/MashaUP/Life_is_Framed/releases/latest) · [Discord](https://discord.gg/EPsbQCuAkx) · [Ko-fi](https://ko-fi.com/mashaup)

Gratis, senza account, senza pubblicità. Le foto restano sul tuo dispositivo.

| | |
| --- | --- |
| ![La Home è una scrivania da esplorare](docs/schermate/01-home.jpg) | ![Un procione con contorno, nome e azioni nell'editor](docs/schermate/04-editor.jpg) |
| ![Una scena esplorabile a tutto schermo](docs/schermate/11-esplorazione.jpg) | ![Una pagina di diario scritta a mano](docs/schermate/28-pagina-di-diario.jpg) |
| ![Uno storyboard di sei riquadri](docs/schermate/16-storyboard.jpg) | ![La collezione dei giochi](docs/schermate/34-collezione.jpg) |

Tutte le schermate: [docs/SCHERMATE.md](docs/SCHERMATE.md).

## Che cosa fa

- **Home.** Una scrivania da esplorare: ogni oggetto porta a un'area. Sotto, gli ultimi progetti e le novità di diario e collezione.
- **Editor.** Scegli un soggetto nella foto, e il contorno segue la sua sagoma vera. Poi nome, azioni, testi, adesivi, nastro, luce e atmosfera. Tre modalità: in gioco, diario, ibrido.
- **Studio.** Dialoghi, scelte, stanze da esplorare, storie a più scene, storyboard, fumetti, titoli di capitolo, confronti nel tempo, mirino della fotocamera. Si parte da 35 modelli.
- **Diario.** Cartoline, album, scrapbook, pagine personali, linea del tempo, luoghi su una mappa, muri di foto, ricordi di gioco, sfide senza scadenze.
- **Libreria.** Più di 300 pezzi disegnati per l'app, contorni, atmosfere, temi, font, i tuoi adesivi e i tuoi modelli. Elenco completo: [docs/LIBRERIA.md](docs/LIBRERIA.md).
- **Collezione.** I giochi che possiedi e quelli che hai giocato, segnati separatamente. Parte dalla serie Life is Strange, ma accetta qualsiasi gioco.

## La prima scena, in un minuto

1. Nella Home premi **Importa una foto**.
2. Trascina un riquadro intorno al soggetto: il bordo si trova da solo. Per correggere, tocca con «Sì, questo» o «No, questo», oppure usa pennello, gomma e lazo.
3. Tocca **Persona**, **Animale**, **Oggetto** o **Luogo**: compaiono nome e azioni. Cambiali come vuoi.
4. Aggiungi un dialogo, un adesivo, un'atmosfera. Tutto si sposta e si annulla.
5. **Esporta** in PNG o JPEG, alla risoluzione della foto. Le storie anche in PDF, in un unico foglio o in video.

Si salva da solo mentre lavori.

## Installarla

**Computer e telefono, dal browser.** Apri il sito e scegli «Installa app» o «Aggiungi alla schermata Home» dal menu del browser. Su iPhone: Safari, menu Condividi, «Aggiungi alla schermata Home». Dopo il primo avvio funziona anche senza rete. Servono Chrome o Edge 111, Firefox 115, Safari 16.4 o versioni più recenti.

**Android, con l'APK.** Dalla pagina delle [release](https://github.com/MashaUP/Life_is_Framed/releases/latest) scarica `Life_is_Framed.apk` e aprilo. La prima volta Android chiede di permettere l'installazione dal browser: è normale per le app fuori dal Play Store. Serve Android 7 o più recente. Dettagli in [docs/ANDROID.md](docs/ANDROID.md).

Sito e APK hanno archivi separati: per passare dall'uno all'altro usa il backup.

## Backup e aggiornamenti

- **Backup:** Impostazioni › Dati e backup › «Fai un backup». Esce un file `.lifeframed` con progetti, foto, diario e collezione. «Ripristina» lo apre, dice che cosa contiene e aggiunge tutto senza creare doppioni.
- **Un solo progetto:** nel menu del progetto, «Salva come file».
- **Aggiornamento:** «Cerca aggiornamento», in fondo alla Home o in Impostazioni › Informazioni. Il sito si ricarica con la versione nuova; l'APK si scarica e si installa sopra a quello vecchio. Progetti e collezione restano.

Il browser può cancellare i dati dei siti se il dispositivo è pieno o se svuoti i dati di navigazione. Se ci tieni, fai un backup ogni tanto.

## Privacy

Non c'è un server: foto, testi e collezione stanno solo sul dispositivo. L'app legge da internet due piccoli file pubblici di questo repository, versione e link, e si può spegnere anche quello. La posizione GPS si toglie dalle foto quando le importi. I particolari sono in [SECURITY.md](SECURITY.md).

## Se qualcosa non va

| Problema | Che cosa fare |
| --- | --- |
| «Lo spazio del browser è finito» | Fai un backup, poi in Impostazioni › Dati e backup libera spazio o elimina progetti vecchi |
| Una foto HEIC non si apre | Molti browser non leggono quel formato: esportala in JPEG dalla galleria |
| L'app non si aggiorna | Impostazioni › Informazioni › «Cerca aggiornamento», poi «Ricarica e aggiorna» |
| Dopo l'aggiornamento Android dice che l'app non è installata | L'APK nuovo ha una firma diversa. Fai un backup, disinstalla, installa, ripristina ([perché](docs/ANDROID.md#firma)) |
| Il video non compare tra le esportazioni | Il browser non sa registrarlo: prova con Chrome o Edge |
| Altro | [Segnala un problema](https://github.com/MashaUP/Life_is_Framed/issues/new?template=bug.yml) con il report di Impostazioni › Informazioni |

Che cosa manca ancora e che cosa non è stato provato: [docs/STATO.md](docs/STATO.md).

## Per chi vuole lavorarci

Serve Node 22.18 o più recente.

```bash
npm ci
npm run sviluppo      # sito locale su http://localhost:5173
npm test              # controlli, lint, tipi, prove di unità
npm run build         # sito finito in www/
npm run test:e2e      # prove nel browser sul sito finito (serve Chromium o Chrome)
npm run apk           # APK, se c'è l'Android SDK
npm run package       # dist/Life_is_Framed_GitHub.zip
```

React, TypeScript, Vite, Canvas 2D, IndexedDB e Capacitor. A runtime entrano solo React e Capacitor, più ONNX Runtime se accendi la selezione automatica.

| Documento | Contenuto |
| --- | --- |
| [ARCHITECTURE](docs/ARCHITECTURE.md) | Moduli, flussi, esportazione, dipendenze, scelte |
| [DATI](docs/DATI.md) | Modelli dei dati, archivio, backup, collezione, migrazioni |
| [LIBRERIA](docs/LIBRERIA.md) | Pezzi, atmosfere, temi, modelli, formati, scorciatoie |
| [ANDROID](docs/ANDROID.md) | Costruire, firmare, installare e aggiornare l'APK |
| [TEST_PLAN](docs/TEST_PLAN.md) | Prove fatte, risultati, che cosa resta da provare a mano |
| [RELEASE](docs/RELEASE.md) | Pubblicare una versione, accendere il sito, segreti |
| [DESIGN](docs/DESIGN.md) | Colori, caratteri, comandi, misure |
| [RIFERIMENTI](docs/RIFERIMENTI.md) | Ricerca visiva, fonti, catalogo dei giochi |
| [LICENZE](docs/LICENZE.md) | Da dove viene ogni file |
| [STATO](docs/STATO.md) | Che cosa è completo, parziale, assente o bloccato |

## Licenza

Codice e disegni con licenza [MIT](LICENSE). Font, icone, mappa, rete neurale e foto d'esempio hanno le loro: [docs/LICENZE.md](docs/LICENZE.md).

Life is Framed è un progetto di appassionati, ispirato alle avventure narrative e in particolare a Life is Strange. Non è affiliato, sponsorizzato o approvato da Square Enix, Dontnod Entertainment o Deck Nine. Non contiene immagini, loghi, musiche, font o testi presi dai giochi. Life is Strange è un marchio di Square Enix.
