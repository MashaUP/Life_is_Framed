# Piano delle prove

## Come si lanciano

```bash
npm test              # controlli del repository, lint, tipi, prove di unità
npm run build         # serve prima delle prove nel browser
npm run test:e2e      # tutte le prove nel browser, circa 10 minuti
node --test tests/e2e/1-editor.test.ts          # una sola
node tests/a-caso.ts editor 7 400               # 400 azioni a caso nell'editor; «app» per il resto, «telefono» in fondo per lo schermo piccolo
BROWSER=firefox node --test tests/e2e/1-editor.test.ts   # altro browser: firefox, webkit, edge
```

Serve un Chromium: quello di sistema, Chrome, oppure `npx playwright-core install chromium`. Le prove nel browser usano il sito finito, servito sotto `/Life_is_Framed/` come su GitHub Pages, e passano dall'interfaccia: clic, trascinamenti, tasti, file scelti e scaricati. La rete verso l'esterno è bloccata.

## Risultati della 1.0.0

Ultima esecuzione completa: 25 dicembre 2026, Linux, Chromium senza finestra. **259 prove superate su 259.**

| Gruppo | Superate | Che cosa copre |
| --- | ---: | --- |
| Unità | 109 / 109 | Maschere, contorni, disposizione, operazioni sulle pagine, riquadri delle tavole, modelli, traduzioni, ZIP, PDF, controllo dei file, collezione, statistiche, linea del tempo, versioni, report |
| `1-editor` | 14 / 14 | Importazione, tutti gli strumenti di selezione, annulla e ripeti, nome e azioni, contorno, modalità, trascinamento, salvataggio, PNG e JPEG a piena misura, poca memoria |
| `2-studio` | 25 / 25 | Dialoghi, scelte, schermata completa, più soggetti, esplorazione, storie, PDF, ZIP, storyboard, video, vignette, ordine e misure dei riquadri, esportazione interrotta, condivisione, confronto tra foto e scena, tutti gli effetti, animazioni, copia dello stile, disegno, ritaglio, pezzi propri, versioni |
| `3-diario-collezione` | 16 / 16 | Pagine, linea del tempo, luoghi, sfide, moduli lasciati a metà, ricordi portati su un muro, copie, partite, recensioni, filtri, statistiche, file di scambio |
| `4-dati` | 22 / 22 | File rovinati, backup completo confrontato riga per riga, due schede aperte, chiusura improvvisa, spazio finito, eliminare e ripensarci senza perdere le foto, temi, font, scorciatoie, link, report, backup della prima versione |
| `5-installata` | 7 / 7 | Installazione, uso a server spento, aggiornamento senza perdere dati, foto condivise, mancato avvio, nessun contatto con altri siti |
| `6-schermi` | 18 / 18 | Otto misure da 360×640 a 2560×1440 su tutte le schermate, nome di ogni comando, editor con le dita, una scena creata, esplorata ed esportata con la sola tastiera, movimento ridotto |
| `7-prestazioni` | 5 / 5 | Foto da 24 megapixel, 80 elementi, 300 modifiche di fila, 1010 giochi, 301 progetti |
| `8-android` | 11 / 11 | Il codice dell'app Android con il vero ponte di Capacitor e un finto sistema: salvataggi, permessi negati, condivisione, tasto indietro, seconda copia dei dati |
| `9-comandi` | 19 / 19 | Ogni cursore, tendina, levetta e casella delle proprietà di 18 tipi di pezzo cambia davvero la scena |
| `10-organizzare` | 13 / 13 | Rifiniture della selezione, livelli, gruppi, allineamento, profondità, righelli, guide, cronologia, copia, taglia e incolla anche tra scene, foto trascinate e incollate, foto che trovano posto sul muro |

Ogni gruppo nel browser finisce controllando che la console non abbia errori.

### Prestazioni

Misurate su due processori e senza scheda grafica: un computer normale fa meglio, un telefono economico può fare peggio.

| Che cosa | Tempo |
| --- | ---: |
| Importare una foto da 24 megapixel | 2,5 s |
| Ricerca guidata del soggetto | 2,0 s |
| Esportarla a 6000 × 4000 | 0,6 s |
| Ridisegnare una scena con 82 elementi | 4 ms |
| Salvare la stessa scena | 0,4 s |
| Memoria prima e dopo 300 spostamenti annullati | 11 → 11 MB |
| Aprire una collezione di 1010 giochi, cercare | 0,8 s, 0,3 s |
| Elenco di 301 progetti | 0,4 s |

### Controlli fatti a parte

- Prove a caso (`tests/a-caso.ts`): circa 5850 azioni in 18 giri tra editor e resto dell'app, computer e telefono, le ultime 1900 sulla versione definitiva. Nessun errore, nessun progetto rovinato, niente che esca dallo schermo.
- Le due classi Java dell'app Android compilate contro l'SDK 36 e il codice di Capacitor: nessun errore.
- Manifest e risorse Android: nomi, riferimenti e misure coerenti (controllo statico).
- Script Gradle valutato con un finto plugin Android: versione, identificativo e firma giusti in tre casi.
- `npm run apk` provato con SDK e Gradle finti: chiave presente, assente, sbagliata, Java vecchio, SDK mancante.
- Le 42 schermate di [SCHERMATE.md](SCHERMATE.md) guardate una per una.

## Che cosa non è provato

| Che cosa | Perché |
| --- | --- |
| **L'APK**, su qualsiasi telefono | Non si può costruire dove è stata scritta l'app |
| **Un telefono vero**, anche nel browser | Provati il tocco e le misure, non la velocità, la fotocamera, la memoria poca davvero |
| **Firefox, Edge, Safari** | Non disponibili lì. C'è il lavoro «Altri browser» su GitHub |
| **I lavori di GitHub** | Sintassi controllata, mai eseguiti |
| **La stampa** dei PDF | Aperti e controllati nella struttura, non stampati |
| **Lettori di schermo** | Nomi, ruoli e giro con la tastiera controllati, non ascoltati |

## Da provare a mano, in quest'ordine

Le prime reggono le altre: se una non va, conviene fermarsi lì.

1. **Dal telefono, nel sito:** importa una foto tua, scegli il soggetto con il dito, aggiungi nome e azioni, esporta. Guarda l'immagine nella galleria: i testi si leggono?
2. **Chiudi e riapri** a metà lavoro.
3. **APK da GitHub:** elenco in [ANDROID.md](ANDROID.md#che-cosa-va-provato-sul-telefono).
4. **Installata e senza rete:** aggiungi il sito alla schermata Home, metti la modalità aereo, aprila.
5. **Collezione e backup:** segna qualche gioco, fai un backup, cancella tutto, ripristina.
6. **Actions › Altri browser:** prova editor, diario e collezione su Firefox, Edge e WebKit.
7. **iPhone**, se c'è: importazione, selezione, condivisione dell'immagine.

## Aggiungere prove

- Un difetto si riproduce prima con una prova che fallisce, poi si corregge.
- Le funzioni senza pagina web vanno in `tests/unita`, i flussi in `tests/e2e`.
- Un comando nuovo nelle proprietà viene controllato da solo da `9-comandi`. Se per sua natura non cambia la scena, va aggiunto all'elenco `GIUSTI` con il motivo.
- `tests/dati/backup-schema-1.lifeframed` non si rigenera: serve a garantire che i dati della 1.0.0 si riaprano sempre.
