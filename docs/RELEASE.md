# Pubblicare una versione

## La prima volta

1. **Crea il repository** `Life_is_Framed`, pubblico, e carica il contenuto della cartella `Life_is_Framed_GitHub`. Sono circa 690 file: dal sito di GitHub se ne caricano 100 alla volta, con [GitHub Desktop](https://desktop.github.com) tutti insieme. Attenzione alla cartella `.github`, che su Mac è nascosta.
2. **Accendi il sito:** Settings › Pages › Source: «GitHub Actions». Poi Actions › CI › Run workflow. Il sito esce su `https://mashaup.github.io/Life_is_Framed/`.
3. **Facoltativo, Discord:** segreto `DISCORD_WEBHOOK_URL` per l'annuncio, [come si fa](#lannuncio-su-discord). Senza, la release esce lo stesso con un avviso.
4. **App Android:** niente da preparare, la chiave è già nel repository ([perché](ANDROID.md#firma)). L'APK si costruisce a ogni push: prendilo da Actions › App Android e provalo prima della release.
5. **Facoltativo, altri browser:** Actions › Altri browser › Run workflow esegue le prove di editor, diario e collezione su Firefox, Edge e WebKit.

Il nome del repository conta: è scritto in `src/servizi/link.ts` (`REPO`), in `links.json` e nel README. Se lo cambi, cambialo lì.

## Ogni versione

1. Decidi il numero. Prima cifra: i dati vanno convertiti o qualcosa non è più compatibile. Seconda: funzioni nuove. Terza: correzioni.
2. Aggiorna `version.json`: numero, data, novità in parole semplici (al massimo 12). Sono quelle che compaiono in «Cerca aggiornamento».
3. Stesso numero in `package.json` e `package-lock.json`: `npm version 1.0.1 --no-git-tag-version`.
4. Scrivi la sezione nel [CHANGELOG](../CHANGELOG.md).
5. Controlla: `npm test`, `npm run build`, `npm run test:e2e`.
6. Se sono cambiati pezzi o schermate: `node scripts/catalogo.mjs` e `node scripts/schermate.mjs`.
7. Carica i file. La CI rifà le prove e aggiorna il sito; il lavoro App Android costruisce l'APK, da provare prima di pubblicarlo.
8. Pubblica una release con tag `v1.0.1`.

`npm run check` si ferma se i numeri non coincidono, se manca la sezione nel CHANGELOG, se c'è un segreto nel repository, se la chiave dell'app Android è cambiata, se un file di altri non ha la sua licenza scritta.

Una versione pubblicata non si cambia più: se serve una correzione, è una versione nuova.

## Che cosa succede dopo la pubblicazione

`release.yml`, da solo:

1. controlla che il tag sia `v` più la versione di `version.json`;
2. rifà controlli, lint, tipi e prove di unità;
3. costruisce l'APK e controlla nome, versione, firma e pagine;
4. allega alla release APK e SHA-256;
5. annuncia su Discord, se c'è il webhook. Parte anche se l'APK non è riuscito: il sito è già aggiornato, e nel messaggio finisce solo ciò che c'è davvero.

Chi usa il sito vede «È pronta una versione nuova» e decide quando ricaricare. Chi usa l'APK la trova in Impostazioni › Aggiornamenti, che scarica il file della release. La pagina [L'app per Android](https://mashaup.github.io/Life_is_Framed/#/scarica) dà sempre l'APK dell'ultima release: se ce n'è una senza APK, da lì non si scarica niente finché il lavoro non è rifatto.

## L'annuncio su Discord

Si prepara una volta sola.

1. **Discord:** ingranaggio del canale › Integrazioni › Webhook › Nuovo webhook › Copia URL.
2. **GitHub:** Settings › Secrets and variables › Actions › New repository secret. Nome `DISCORD_WEBHOOK_URL`, valore l'indirizzo copiato.

Chi ha quell'indirizzo può scrivere nel canale: non va messo in un file, in una segnalazione o in una chat. Se esce, su Discord si elimina il webhook e se ne crea un altro.

Nel messaggio ci sono titolo e testo della release, il link al sito, l'APK se c'è, un'immagine e la data. Il testo si prende da ciò che scrivi pubblicando la release: due o tre righe bastano. Non chiama nessuno per nome.

- **Rimandarlo da solo:** Actions › Release › Run workflow, scrivi il tag e spunta «Manda solo l'annuncio». Ci mette un minuto. Serve anche se il segreto è arrivato dopo la release.
- **Vederlo prima:** `gh release view v1.0.0 --json tagName,name,body,url,publishedAt,isPrerelease,assets > r.json`, poi `node scripts/annuncio.mjs r.json --prova`.
- **Niente doppioni:** rilanciando un lavoro già annunciato («Re-run») il messaggio non parte una seconda volta. Se Discord non risponde bene lo script si ferma, perché il messaggio potrebbe essere arrivato: prima si guarda nel canale.

## Se qualcosa si ferma

| Che cosa si vede | Perché | Che cosa fare |
| --- | --- | --- |
| «Il tag è … ma version.json dice …» | Tag e versione diversi | Cancella release e tag, correggi, pubblica di nuovo |
| «Il sito non è stato pubblicato» | Pages è spento | Passo 2 qui sopra |
| Errore nella costruzione dell'APK | Il motivo è nella pagina del lavoro, sotto Annotations | Correggi, poi Actions › Release › Run workflow con lo stesso tag: sostituisce i file |
| «Non è più la chiave di sempre» | `android/keystore/life-is-framed-pubblica.jks` è cambiato | Rimetti il file di prima: con un altro, chi ha già l'app non può aggiornarla |
| «Nessun annuncio» | Manca il webhook | Aggiungilo e rilancia con «Manda solo l'annuncio» |
| «Discord non riconosce più questo webhook» | Il webhook è stato eliminato | Creane un altro e aggiorna il segreto |

## Cambiare i link senza una versione nuova

Ko-fi, Discord e gli altri indirizzi stanno in `links.json`. Modificalo su GitHub e aumenta `revision`: le app aperte lo leggono da sole. `"enabled": false` nasconde un link. Sono ammessi solo GitHub, Discord e Ko-fi: un indirizzo diverso viene ignorato.

## Lo zip per GitHub

`npm run package` controlla tutto e crea `dist/Life_is_Framed_GitHub.zip`, senza `node_modules`, sito costruito o file di lavoro. L'unica chiave dentro è quella pubblica dell'app Android.
