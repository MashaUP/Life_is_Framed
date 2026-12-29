# App Android

È la stessa app del sito, dentro un involucro Android fatto con Capacitor. I file sono già nell'APK: funziona senza rete dal primo avvio.

**Stato.** GitHub costruisce l'APK a ogni push su `main`, in pochi minuti. Su un telefono vero non è ancora stato provato: [che cosa guardare](#che-cosa-va-provato-sul-telefono). Che cosa è già stato controllato: [in fondo](#che-cosa-è-già-controllato).

## Avere l'APK senza installare niente

**A ogni push** su `main` GitHub lo costruisce da solo:

1. Nel repository apri **Actions › App Android** e scegli il lavoro più in alto.
2. Sotto **Artifacts** tocca `Life_is_Framed.apk`. È il file così com'è, senza zip: dal telefono si scarica, si apre e si installa sopra quello di prima. Serve aver fatto l'accesso a GitHub; dopo 30 giorni il file sparisce.

Se qualcosa non va, il motivo è scritto nella stessa pagina, sotto **Annotations**. Per rifarlo senza caricare niente c'è **Run workflow**.

**Con una release** l'APK e la sua impronta SHA-256 finiscono da soli tra i file della release, pochi minuti dopo averla pubblicata. Da quel momento li danno anche la [pagina del sito](https://mashaup.github.io/Life_is_Framed/#/scarica) e Impostazioni › Aggiornamenti: puntano sempre all'ultima release, quindi **senza una release non c'è niente da scaricare**.

## Firma

Android accetta un aggiornamento solo se ha la stessa firma della versione installata.

**Non c'è niente da preparare.** Ogni APK è firmato con la chiave in `android/keystore/life-is-framed-pubblica.jks`, sempre la stessa, come in GameNight Show: una versione nuova si installa sopra quella vecchia e i dati restano. La chiave non va mai rifatta: `npm run check` e il lavoro di GitHub si fermano se non è quella.

**È pubblica, di proposito.** Chiunque può usarla per firmare un APK che Android scambia per un aggiornamento di Life is Framed. Per questo l'app va presa solo dalle [release](https://github.com/MashaUP/Life_is_Framed/releases) di questo repository, che è dove scaricano la pagina del sito e l'app stessa.

**Hai ancora `Life_is_Framed-prova.apk`?** Era firmato con una chiave usa e getta, e quello nuovo non ci si installa sopra. Una volta sola: Impostazioni › Dati e backup › «Fai un backup», disinstalla l'app, installa `Life_is_Framed.apk`, poi «Ripristina».

**Se un giorno vuoi una chiave solo tua:**

```bash
keytool -genkeypair -v -keystore life-is-framed.jks -alias lifeisframed -keyalg RSA -keysize 4096 -validity 10000
```

`keytool` è dentro qualsiasi Java, anche in quello di Android Studio (cartella `jbr/bin`). Poi mettila nei segreti del repository (Settings › Secrets and variables › Actions): GitHub la usa al posto di quella pubblica.

| Segreto | Valore |
| --- | --- |
| `ANDROID_KEYSTORE_B64` | Il file in base64: `base64 < life-is-framed.jks`, oppure in PowerShell `[Convert]::ToBase64String([IO.File]::ReadAllBytes("$PWD\life-is-framed.jks"))` |
| `ANDROID_KEYSTORE_PASSWORD` | La password |
| `ANDROID_KEY_ALIAS` | `lifeisframed` |
| `ANDROID_KEY_PASSWORD` | Solo se la chiave ha una password sua. Con il comando qui sopra è la stessa: puoi non metterlo |

Chi ha già l'app deve disinstallarla una volta, come per la versione di prova. Conserva file e password fuori dal repository: se li perdi si ricomincia da capo. Git ignora ogni altra chiave, e `npm run check` si ferma se ne trova una.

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
npm run apk           # dist/Life_is_Framed.apk
```

Il comando controlla Java e SDK prima di cominciare e dice che cosa manca. Alla fine rilegge l'APK, e lo butta se versione, firma o una sola pagina non sono quelle giuste.

Per firmare con una chiave tua crea `android/keystore.properties`:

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

**Impostazioni › Aggiornamenti**, nell'app: «Cerca aggiornamento» confronta la versione con quella su GitHub, «Scarica e installa» prende l'APK della release, lo controlla e lo passa ad Android. La prima volta Android chiede di permettere l'installazione da Life is Framed: si accende l'interruttore, si torna indietro e si preme «Installa». Progetti, foto e collezione restano.

- L'app da sola guarda soltanto se c'è una versione nuova, una volta al giorno, e mette un pallino sulle Impostazioni. Si spegne lì. Scaricare e installare lo decide sempre chi usa il telefono.
- L'indirizzo è scritto nel codice Java: dalla pagina arriva solo il numero di versione. Il file si scarta se l'impronta SHA-256 non è quella della release, o se nome, versione e firma non sono i suoi.
- Se qualcosa non va, il pulsante apre la pagina della release e si fa a mano, come la prima volta.

Il numero interno (`versionCode`) nasce da `version.json`: `1.2.3` diventa `1002003`. Cresce sempre con la versione, quindi basta cambiare quella.

## Che cosa cambia rispetto al sito

| | Nell'app Android |
| --- | --- |
| Immagini esportate | In Immagini/Life is Framed, quindi nella galleria |
| PDF, ZIP, backup | In Documenti/Life is Framed |
| Aggiornamento | Impostazioni › Aggiornamenti: scarica, controlla, apre l'installatore |
| Fotocamera | «Scatta» apre quella del telefono. L'app non chiede il permesso: riceve solo la foto |
| Icona, tenuta premuta | Nuova scena, Riprendi, Diario, Collezione |
| Widget e promemoria | «In questo giorno», spenti finché non si accendono in Impostazioni. Chiudendo il diario o cancellando tutti i dati il telefono butta subito foto e titoli |
| Diario chiuso | Si apre anche con impronta, viso o codice del telefono; tra le app recenti la schermata non si vede |
| File `.lifeframed` | Toccati in una chat o tra i file si aprono nell'app |
| Vibrazione | Un colpetto quando qualcosa si aggancia, si solleva o si elimina. Si spegne |
| Condividere | Pannello di Android |
| Ricevere foto | Dalla galleria: Condividi › Life is Framed, una o più foto. L'app chiede dove metterle |
| Tasto indietro | Abbassa e chiude pannelli e finestre, poi torna alla Home, poi esce. Da Android 13 il gesto mostra prima dove si torna |
| Riconoscimento automatico | Le reti sono già dentro l'APK |
| Voce | «Registra» nel Montaggio e nella Libreria. Android chiede il permesso la prima volta |
| Rete | Versione e link, l'APK nuovo se lo scarichi, e Wikidata se cerchi i dati di un gioco |
| Dati | Oltre all'archivio, una [seconda copia](DATI.md#seconda-copia-su-android) nei file privati dell'app |

Se il sistema non lascia scrivere in Immagini, l'app prova in Documenti; se non può nemmeno lì, apre il pannello di condivisione. Un file esistente non viene mai sovrascritto.

## Com'è fatto

| File | Compito |
| --- | --- |
| `capacitor.config.json` | Nome, identificativo `io.github.mashaup.lifeisframed`, cartella del sito |
| `android/app/build.gradle` | Versione da `version.json`, firma |
| `android/keystore/life-is-framed-pubblica.jks` | La chiave che firma ogni APK |
| `android/app/src/main/AndroidManifest.xml` | Permessi (rete, microfono, file fino ad Android 10, vibrazione, notifiche, avvio del telefono, installare un pacchetto), menu Condividi, file `.lifeframed`, scorciatoie, widget, copie nel cloud spente |
| `…/CondivisePlugin.java` | Riceve le foto dal menu Condividi e le consegna alla pagina |
| `…/TelefonoPlugin.java` | Sblocco, schermata nascosta tra le app recenti, scorciatoie, file `.lifeframed`, ricordi per widget e promemoria |
| `…/RicordiFuori.java`, `RicordoWidget.java`, `Promemoria.java` | I pochi ricordi scelti dalla pagina, il widget che li mostra, la notifica al mese |
| `…/AggiornaPlugin.java` | Scarica l'APK della release, ne controlla impronta, versione e firma, apre l'installatore |
| `src/servizi/nativo.ts`, `salva.ts`, `seconda-copia.ts` | La parte dell'app che parla con Android |
| `scripts/apk.mjs`, `.github/workflows/apk.yml` | Costruzione, sul computer e su GitHub |
| `scripts/controlla-apk.mjs` | Rilegge l'APK finito: nome, versione, firma, pagine |

L'identificativo non va più cambiato dopo la prima distribuzione: per Android sarebbe un'altra app.

Si può distribuire anche sul Play Store, ma chiede un account sviluppatore, un file `.aab` (`./gradlew bundleRelease`) e una revisione. Non è previsto.

## Che cosa è già controllato

- Le due classi Java della 1.5.0 si compilano contro l'SDK 36 e il codice di Capacitor. Le cinque nuove no: l'SDK qui non c'è. Si compilano con Java 21 contro classi finte, e i metodi Android che usano ci sono tutti nelle definizioni prese dall'SDK, con lo stesso numero di parametri. Quelli più recenti di Android 7 stanno dietro il loro controllo di versione.
- Le risorse e il manifest sono coerenti: nomi, riferimenti, misure delle icone (controllo statico, non lo strumento di Google).
- Lo script Gradle, eseguito dal Gradle vero con un finto plugin Android, dà versione, numero interno, identificativo e firma giusti in cinque casi: nessuna chiave tua, segreti vuoti, chiave dai segreti, chiave dal file, file che non c'è.
- La chiave si apre con la password scritta lì, e il suo certificato è quello che il controllo si aspetta.
- I passi del lavoro di GitHub girano con Gradle e strumenti di Google finti: tutto bene, firma diversa, chiave tua, Gradle che si ferma ([prove](../tests/unita/apk.test.ts)).
- GitHub ha costruito davvero la 1.0.0, il 27 dicembre 2026, quando la firma era ancora quella di prova.
- La parte web gira insieme al vero ponte di Capacitor e a un finto Android: esportazioni, cartelle, condivisione, tasto indietro, foto ricevute, seconda copia, aggiornamento, diario chiuso, widget, promemoria, scorciatoie, file ricevuti, errori ([prove](../tests/e2e/8-android.test.ts)).

## Che cosa va provato sul telefono

In quest'ordine, perché le prime cose reggono le altre:

0. **Prima di tutto un backup**, se hai già l'app: poi installa questa sopra e guarda che i dati ci siano ancora.
1. L'app si apre, la Home si vede intera sotto la barra di stato.
2. Importa una foto dalla galleria.
3. Seleziona un soggetto con il dito e aggiungi nome e azioni.
4. Esporta: la foto è nella galleria?
5. Dalla galleria, Condividi › Life is Framed.
6. Chiudi l'app a metà lavoro e riaprila. In Impostazioni › Dati e backup la seconda copia risulta aggiornata?
7. Backup, disinstallazione, installazione, ripristino.
8. Installa sopra l'APK di un push più recente: i dati ci sono ancora?
9. Una storia con un suono dell'app e la tua voce registrata: guarda l'anteprima, poi esporta video e GIF. Android chiede il microfono? Si aprono dalla galleria, e il video si sente?
10. Scrivi all'assistente «aggiungi grana» e applica la bozza.
11. Se hai una foto HEIC, importala.
12. Elimina tre progetti di fila: un avviso solo? Buttalo via con il dito e tocca subito un pulsante: risponde? Li ritrovi in Impostazioni › Eliminati?
13. I gesti vicino ai bordi: una riga che scorre, la storia a tocchi, il pannello. Il gesto «indietro» di Android si mette in mezzo?
14. Il pannello alle tre altezze, con la tastiera aperta, dritto e di lato.
15. «Scatta», la vibrazione, un file `.lifeframed` ricevuto in una chat, le scorciatoie dell'icona.
16. Widget e promemoria: accendili, metti il widget, riavvia il telefono. Poi chiudi il diario: il widget si svuota?
17. Diario chiuso con l'impronta: tra le app recenti si vede?
18. **Aggiornamenti:** si può provare solo dalla release dopo questa. Cerca, scarica, installa: i dati ci sono ancora?

Se qualcosa non va, il report di Impostazioni › Informazioni dice versione, WebView ed errori.
