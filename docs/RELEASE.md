# Pubblicare una versione

## La prima volta

1. **Crea il repository** `Life_is_Framed`, pubblico, e carica il contenuto della cartella `Life_is_Framed_GitHub`. Sono circa 370 file: dal sito di GitHub se ne caricano 100 alla volta, con [GitHub Desktop](https://desktop.github.com) tutti insieme. Attenzione alla cartella `.github`, che su Mac è nascosta.
2. **Accendi il sito:** Settings › Pages › Source: «GitHub Actions». Poi Actions › CI › Run workflow. Il sito esce su `https://mashaup.github.io/Life_is_Framed/`.
3. **Facoltativo, segreti** (Settings › Secrets and variables › Actions):
   - `DISCORD_WEBHOOK_URL` per l'annuncio su Discord. Senza, la release esce lo stesso con un avviso.
   - i quattro `ANDROID_…` per un APK che si possa aggiornare: [ANDROID.md](ANDROID.md#firma). Meglio crearli prima di distribuire il primo APK.
4. **Prova l'APK** prima della release: Actions › App Android › Run workflow.
5. **Facoltativo, altri browser:** Actions › Altri browser › Run workflow esegue le prove di editor, diario e collezione su Firefox, Edge e WebKit.

Il nome del repository conta: è scritto in `src/servizi/link.ts` (`REPO`), in `links.json` e nel README. Se lo cambi, cambialo lì.

## Ogni versione

1. Decidi il numero. Prima cifra: i dati vanno convertiti o qualcosa non è più compatibile. Seconda: funzioni nuove. Terza: correzioni.
2. Aggiorna `version.json`: numero, data, novità in parole semplici (al massimo 12). Sono quelle che compaiono in «Cerca aggiornamento».
3. Stesso numero in `package.json` e `package-lock.json`: `npm version 1.0.1 --no-git-tag-version`.
4. Scrivi la sezione nel [CHANGELOG](../CHANGELOG.md).
5. Controlla: `npm test`, `npm run build`, `npm run test:e2e`.
6. Se sono cambiati pezzi o schermate: `node scripts/catalogo.mjs` e `node scripts/schermate.mjs`.
7. Carica i file. La CI rifà le prove e aggiorna il sito.
8. Pubblica una release con tag `v1.0.1`.

`npm run check` si ferma se i numeri non coincidono, se manca la sezione nel CHANGELOG, se c'è un segreto nel repository, se un file di altri non ha la sua licenza scritta.

Una versione pubblicata non si cambia più: se serve una correzione, è una versione nuova.

## Che cosa succede dopo la pubblicazione

`release.yml`, da solo:

1. controlla che il tag sia `v` più la versione di `version.json`;
2. rifà controlli, lint, tipi e prove di unità;
3. costruisce l'APK e controlla firma e numero di versione;
4. allega alla release APK e SHA-256;
5. annuncia su Discord, se c'è il webhook.

Chi usa il sito vede «È pronta una versione nuova» e decide quando ricaricare. Chi usa l'APK la trova con «Cerca aggiornamento».

## Se qualcosa si ferma

| Che cosa si vede | Perché | Che cosa fare |
| --- | --- | --- |
| «Il tag è … ma version.json dice …» | Tag e versione diversi | Cancella release e tag, correggi, pubblica di nuovo |
| «Il sito non è stato pubblicato» | Pages è spento | Passo 2 qui sopra |
| Errore nella costruzione dell'APK | Il riepilogo del lavoro mostra le righe importanti di Gradle | Correggi, poi Actions › Release › Run workflow con lo stesso tag: sostituisce i file |
| «Manca il segreto ANDROID_KEYSTORE_B64» | Non è un errore | L'APK esce in versione di prova |
| «Nessun annuncio» | Manca il webhook | Aggiungilo e rilancia con «Annuncia anche su Discord» |

## Cambiare i link senza una versione nuova

Ko-fi, Discord e gli altri indirizzi stanno in `links.json`. Modificalo su GitHub e aumenta `revision`: le app aperte lo leggono da sole. `"enabled": false` nasconde un link. Sono ammessi solo GitHub, Discord e Ko-fi: un indirizzo diverso viene ignorato.

## Lo zip per GitHub

`npm run package` controlla tutto e crea `dist/Life_is_Framed_GitHub.zip`, senza `node_modules`, sito costruito, chiavi o file di lavoro.
