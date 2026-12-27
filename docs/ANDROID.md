# App Android

È la stessa app del sito, dentro un involucro Android fatto con Capacitor. I file sono già nell'APK: funziona senza rete dal primo avvio.

**Stato.** L'APK si costruisce su GitHub in pochi minuti, senza installare niente: la prima costruzione, con la 1.0.0 del 27 dicembre 2026, è riuscita. Su un telefono vero non è ancora stato provato. Che cosa è già stato controllato: [in fondo](#che-cosa-è-già-controllato).

## Ottenere l'APK da GitHub

1. Carica il repository su GitHub.
2. Apri **Actions › App Android › Run workflow**.
3. Alla fine, nella pagina del lavoro, scarica **app-android**. È uno zip con l'APK e il suo SHA-256.

Senza la tua chiave di firma esce `Life_is_Framed-prova.apk`: si installa e si prova, ma ogni costruzione ha una firma diversa, quindi non si può aggiornare. Per distribuirla crea prima la chiave.

Quando pubblichi una release, lo stesso lavoro parte da solo e allega l'APK.

## Firma

Android accetta un aggiornamento solo se ha la stessa firma della versione installata. La chiave si crea una volta e si conserva per sempre: se si perde, chi ha l'app deve disinstallarla per avere la versione nuova.

**1. Crea la chiave** sul tuo computer. `keytool` è dentro qualsiasi Java, anche in quello di Android Studio (cartella `jbr/bin`).

```bash
keytool -genkeypair -v -keystore life-is-framed.jks -alias lifeisframed -keyalg RSA -keysize 4096 -validity 10000
```

Chiede una password e un nome. Conserva il file e la password in un posto sicuro, fuori dal repository.

**2. Trasformala in testo.** Su Windows, in PowerShell (finisce negli appunti):

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$PWD\life-is-framed.jks")) | Set-Clipboard
```

Su Mac o Linux: `base64 < life-is-framed.jks | tr -d '\n'`

**3. Mettila nei segreti** del repository: Settings › Secrets and variables › Actions › New repository secret.

| Segreto | Valore |
| --- | --- |
| `ANDROID_KEYSTORE_B64` | Il testo del passo 2 |
| `ANDROID_KEYSTORE_PASSWORD` | La password |
| `ANDROID_KEY_ALIAS` | `lifeisframed` |
| `ANDROID_KEY_PASSWORD` | Solo se la chiave ha una password sua. Con il comando qui sopra è la stessa: puoi non metterlo |

Da qui in poi esce `Life_is_Framed.apk`. File `.jks`, `.keystore` e `keystore.properties` sono esclusi da git, e `npm run check` si ferma se ne trova uno.

Chi ha installato una versione di prova deve fare un backup dall'app, disinstallarla, installare quella firmata e ripristinare.

## Costruirlo sul proprio computer

Servono:

| Che cosa | Versione | Dove |
| --- | --- | --- |
| Node | 22.18 o più recente | [nodejs.org](https://nodejs.org) |
| Java | 21 o più recente | Già dentro Android Studio (cartella `jbr`): imposta `JAVA_HOME` lì |
| Android SDK | piattaforma 36 | [Android Studio](https://developer.android.com/studio) › Settings › Android SDK › Android API 36 |

Gradle (8.14.3), il plugin Android (8.13.0) e le librerie AndroidX si scaricano da soli la prima volta: serve la rete verso `services.gradle.org`, `dl.google.com` e `repo.maven.apache.org`.

```bash
npm ci
npm run apk:debug     # dist/Life_is_Framed-debug.apk, da provare con il telefono collegato
npm run apk           # dist/Life_is_Framed.apk, oppure -prova.apk se non c'è la chiave
```

Il comando controlla Java e SDK prima di cominciare e dice che cosa manca. Per firmare in locale crea `android/keystore.properties`:

```properties
storeFile=C:/chiavi/life-is-framed.jks
storePassword=…
keyAlias=lifeisframed
```

Per lavorare con Android Studio: `npm run android`, poi apri la cartella `android`.

## Installarlo

1. Sul telefono scarica l'APK e aprilo.
2. La prima volta Android chiede di permettere l'installazione da quell'app (il browser o il gestore file): consenti e torna indietro.
3. Google Play Protect può chiedere conferma, perché l'app non viene dal Play Store.

Serve Android 7 o più recente, con «Android System WebView» 111 o più recente. Si aggiorna dal Play Store; se è troppo vecchio l'app lo dice.

Per controllare che il file sia quello giusto, confronta il suo SHA-256 con quello allegato alla release: `sha256sum Life_is_Framed.apk`, o su Windows `certutil -hashfile Life_is_Framed.apk SHA256`.

## Aggiornarlo

«Cerca aggiornamento» confronta la versione con quella su GitHub e apre la pagina della release: si scarica l'APK e si installa sopra. Progetti, foto e collezione restano. Android non permette a un'app di sostituirsi da sola.

Il numero interno (`versionCode`) nasce da `version.json`: `1.2.3` diventa `1002003`. Cresce sempre con la versione, quindi basta cambiare quella.

## Che cosa cambia rispetto al sito

| | Nell'app Android |
| --- | --- |
| Immagini esportate | In Immagini/Life is Framed, quindi nella galleria |
| PDF, ZIP, backup | In Documenti/Life is Framed |
| Condividere | Pannello di Android |
| Ricevere foto | Dalla galleria: Condividi › Life is Framed, una o più foto |
| Tasto indietro | Chiude pannelli e finestre, poi torna alla Home, poi esce |
| Riconoscimento automatico | Le reti sono già dentro l'APK |
| Voce | «Registra» nel Montaggio e nella Libreria. Android chiede il permesso la prima volta |
| Rete | Versione e link, e Wikidata se cerchi i dati di un gioco |
| Dati | Oltre all'archivio, una [seconda copia](DATI.md#seconda-copia-su-android) nei file privati dell'app |

Se il sistema non lascia scrivere in Immagini, l'app prova in Documenti; se non può nemmeno lì, apre il pannello di condivisione. Un file esistente non viene mai sovrascritto.

## Com'è fatto

| File | Compito |
| --- | --- |
| `capacitor.config.json` | Nome, identificativo `io.github.mashaup.lifeisframed`, cartella del sito |
| `android/app/build.gradle` | Versione da `version.json`, firma dai segreti |
| `android/app/src/main/AndroidManifest.xml` | Permessi (rete, microfono, file fino ad Android 10), menu Condividi, copie nel cloud spente |
| `…/CondivisePlugin.java` | Riceve le foto dal menu Condividi e le consegna alla pagina |
| `src/servizi/nativo.ts`, `salva.ts`, `seconda-copia.ts` | La parte dell'app che parla con Android |
| `scripts/apk.mjs`, `.github/workflows/apk.yml` | Costruzione |

L'identificativo non va più cambiato dopo la prima distribuzione: per Android sarebbe un'altra app.

Si può distribuire anche sul Play Store, ma chiede un account sviluppatore, un file `.aab` (`./gradlew bundleRelease`) e una revisione. Non è previsto.

## Che cosa è già controllato

- Le due classi Java si compilano contro l'SDK 36 e il codice di Capacitor.
- Le risorse e il manifest sono coerenti: nomi, riferimenti, misure delle icone (controllo statico, non lo strumento di Google).
- Lo script Gradle dà versione, numero interno, identificativo e firma giusti nei tre casi: chiave dai segreti, chiave dal file, nessuna chiave (con un finto plugin Android).
- La parte web gira insieme al vero ponte di Capacitor e a un finto Android: esportazioni, cartelle, condivisione, tasto indietro, foto ricevute, seconda copia, errori ([prove](../tests/e2e/8-android.test.ts)).

## Che cosa va provato sul telefono

In quest'ordine, perché le prime cose reggono le altre:

1. L'app si apre, la Home si vede intera sotto la barra di stato.
2. Importa una foto dalla galleria.
3. Seleziona un soggetto con il dito e aggiungi nome e azioni.
4. Esporta: la foto è nella galleria?
5. Dalla galleria, Condividi › Life is Framed.
6. Chiudi l'app a metà lavoro e riaprila. In Impostazioni › Dati e backup la seconda copia risulta aggiornata?
7. Backup, disinstallazione, installazione, ripristino.
8. Installa sopra una versione firmata più nuova: i dati ci sono ancora?
9. Una storia con un suono dell'app e la tua voce registrata: guarda l'anteprima, poi esporta video e GIF. Android chiede il microfono? Si aprono dalla galleria, e il video si sente?
10. Scrivi all'assistente «aggiungi grana» e applica la bozza.
11. Se hai una foto HEIC, importala.

Se qualcosa non va, il report di Impostazioni › Informazioni dice versione, WebView ed errori.
