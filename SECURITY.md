# Sicurezza e privacy

## Dove stanno i dati

Tutto resta sul dispositivo, nell'archivio del browser o nella memoria privata dell'app Android. Non esistono account, server o statistiche d'uso. Nessuno, nemmeno chi ha scritto l'app, può vedere foto, diario o collezione.

## Che cosa esce dal dispositivo

| Che cosa | Verso chi | Perché | Si può spegnere |
| --- | --- | --- | --- |
| La lettura di `version.json` e `links.json` | GitHub (`raw.githubusercontent.com`) | Sapere se c'è una versione nuova e avere i link aggiornati | Sì: Impostazioni › Generali › Rete |
| Un link che tocchi tu (Ko-fi, Discord, GitHub) | Il sito che apri | Lo hai chiesto | Basta non toccarlo |
| Una foto o un file che condividi tu | L'app che scegli nel pannello di condivisione | Lo hai chiesto | Basta non usarlo |

Come ogni sito, GitHub vede l'indirizzo IP di chi legge quei due file. L'app non aggiunge nient'altro alla richiesta: niente cookie, niente identificativi.

La pagina ha una regola (Content Security Policy) che impedisce al codice di parlare con altri indirizzi. `npm run check` si ferma se qualcuno la cambia.

## Selezione automatica

È spenta. Se la accendi, l'app scarica dal suo stesso sito il motore e la rete neurale (circa 19 MB la prima volta; nell'app Android sono già dentro). Il calcolo avviene sul dispositivo: la foto non viene mandata a nessuno.

## Foto e posizione

- Quando importi una foto JPEG o WebP, le coordinate GPS vengono cancellate dalla copia salvata nell'app. L'originale nella tua galleria non viene toccato.
- Dai metadati si legge solo la data dello scatto.
- Le immagini esportate sono ridisegnate da zero: non hanno metadati.
- I luoghi del diario si scrivono a mano e le coordinate sono facoltative. La mappa è dentro l'app: nessun servizio sa quali posti guardi. I luoghi con coordinate finiscono nel backup, quindi pensaci prima di darlo a qualcuno.

## File che arrivano da fuori

Backup, progetti, temi, collezioni e font importati si controllano prima di entrare: formato, codici di controllo dello ZIP, campi uno per uno. Ciò che non è valido si scarta e viene detto. Le immagini SVG si trasformano in PNG, così non possono contenere codice. Nessun testo importato diventa HTML.

## App Android

- Permessi: rete, e la scrittura dei file solo fino ad Android 10.
- Le copie automatiche nel cloud di Google sono disattivate.
- La seconda copia dei dati resta nei file privati dell'app: nessun'altra app può leggerla.
- Le foto ricevute dal menu «Condividi» passano da una cartella temporanea che si svuota subito dopo.
- Le altre app possono leggere soltanto il file che stai condividendo in quel momento.

## Report diagnostico

Contiene versione, browser, schermo, lingua, spazio usato, quanti elementi ci sono in ogni parte dell'archivio e gli ultimi errori tecnici. Mai titoli, testi, foto o luoghi: lo verifica una prova.

## Segnalare un problema di sicurezza

Apri una segnalazione privata da GitHub: scheda **Security** del repository, «Report a vulnerability». Per il resto va bene una [segnalazione normale](https://github.com/MashaUP/Life_is_Framed/issues/new?template=bug.yml).
