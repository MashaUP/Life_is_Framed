# Sistema visivo

## L'idea

Una stanza in penombra: la luce la fanno le foto. L'interfaccia è blu notte, piatta, con un solo accento. Il segno a mano non è una decorazione: compare nelle scene, nei nomi e dove l'app parla alla persona. I comandi restano sobri.

Tre superfici, sempre riconoscibili:

| | Aspetto |
| --- | --- |
| Interfaccia dell'app | Blu notte, carattere Cabin, icone sottili, niente texture |
| Foglio di lavoro | La scena, unica cosa illuminata, con l'ombra intorno |
| Elementi della scena | Bianco a mano, carta, nastro: tutto ciò che si esporta |

Maniglie, guide e righelli sono lavanda e stanno su una tela separata: non possono finire nell'esportazione.

## Colori

Definiti una volta sola in `src/stile/base.css`: nei fogli di stile si usano solo i nomi, mai un valore scritto a mano, perché il tema chiaro e l'alto contrasto (`src/stile/aspetti.css`) cambiano gli stessi nomi. La scena, la stanza e lo scaffale restano scuri in ogni tema: la luce la fanno le foto. Il contrasto qui sotto è quello del tema scuro, sulla superficie più comune (indaco); in tutti e tre una [prova](../tests/e2e/28-ritrovare.test.ts) controlla che i testi stiano sopra 4,5.

| Nome | Valore | Uso | Contrasto |
| --- | --- | --- | ---: |
| notte | `#0e1428` | Fondo dell'app | |
| indaco, indaco-su | `#161e38`, `#1f2947` | Pannelli, controlli | |
| bruma, bruma-su | `#2c3860`, `#3d4b7c` | Bordi, linee | |
| gesso | `#f1f3fc` | Testo | 14,9 |
| gesso-2 | `#bac3e0` | Testo secondario | 9,4 |
| gesso-3 | `#919cc2` | Note brevi | 6,1 |
| lavanda | `#a9acff` | Unico accento: azione principale, scelto, fuoco | 7,9 |
| tramonto | `#ffb98a` | Sostegno e avvisi gentili | 9,8 |
| rosa | `#ff94a4` | Errori, eliminare, preferiti | 7,9 |
| menta | `#8fe3bb` | Fatto | 10,9 |
| carta, inchiostro | `#e9e0cf`, `#2b3353` | Pagine del diario | 9,4 tra loro |

## Caratteri

| Ruolo | Carattere | Misure |
| --- | --- | --- |
| Interfaccia | Cabin, 400 e 650 | 0,78 · 0,9 · 1 · 1,2 rem |
| Titoli e inviti | Coming Soon, a mano | 1,65 e 2,4 rem |
| Pagine personali | Shadows Into Light, a mano | nelle pagine del diario |
| Scene | Dipende dal tema | 31 font, elenco in [LIBRERIA](LIBRERIA.md#font) |

## Comandi

- **Un'azione principale per schermata**, piena e lavanda. Il resto è scuro o senza fondo.
- **Bersagli da 40 pixel, 44 con le dita.** Solo gli attrezzi dell'editor sul computer sono più piccoli.
- **Ogni comando ha un nome** leggibile dai lettori di schermo, anche quando mostra solo un'icona.
- **Un comando che non cambia niente non si mostra.** Il pannello delle proprietà mostra solo ciò che ha effetto sull'elemento scelto; una [prova](../tests/e2e/9-comandi.test.ts) li muove uno per uno e controlla la scena.
- **Lo stesso tocco mette e toglie.** Effetti, cornici, atmosfere e contorni pronti restano accesi finché ci sono, e ripremendoli se ne vanno. Ciò che si può mettere più volte, come un adesivo, si toglie dal foglio.
- **Ogni cassetto si apre dall'inizio.** In cima sta ciò che si cerca più spesso.
- **Si usa anche senza mouse.** Il fuoco è sempre visibile. Aprendo una finestra il cursore è già nel primo campo; chiudendola si torna al comando di partenza. Nell'editor Tab passa da un elemento all'altro della scena e poi esce verso i comandi, le frecce spostano, Invio apre le proprietà, F6 salta da una zona all'altra. Solo le selezioni a mano libera chiedono un puntatore: da tastiera c'è quella automatica.
- **Colore mai da solo:** ogni stato ha anche un'icona o una parola.
- **Movimento** solo in risposta a un gesto o dentro le scene. Rispetta la richiesta di ridurre le animazioni del sistema, e c'è un interruttore.

## Con le dita

I gesti stanno in `src/ui/gesti.ts`, con le misure uguali per tutta l'app, e sono elencati in `src/modelli/gesti.ts`. Chi ne aggiunge uno segue cinque regole:

- **Ogni gesto ha un pulsante che fa la stessa cosa.** Nell'elenco il campo `invece` è obbligatorio: chi non può trascinare o tenere premuto non perde niente.
- **Nessun gesto fa qualcosa che non si può annullare.** Una riga che scorre scopre «Elimina», non elimina.
- **Si può spegnere**, e la pressione lunga dura quanto si vuole.
- **Si misura con l'ora del dito** (`event.timeStamp`), non con quella in cui il programma lo legge: mentre il telefono disegna passa anche mezzo secondo, e un colpetto sembrerebbe una pressione.
- **Ha la sua prova** in [26-gesti](../tests/e2e/26-gesti.test.ts), con dita vere: senza, il giro si ferma.

Vicino ai bordi dello schermo comanda Android. Dove il dito scorre una lista, un gesto parte solo di lato. Nella ricerca l'elenco si riempie mentre si legge l'archivio, e cresce solo in fondo: niente si sposta sotto il dito.

Sul telefono i pannelli sono uno solo (`src/ui/Foglio.tsx`): tre altezze, una maniglia, «Indietro» che prima abbassa e poi chiude. Gli avvisi hanno un posto loro nella pagina e non coprono mai un comando; sopra una finestra al centro stanno in fondo allo schermo, così arrivando e sparendo non spostano i suoi pulsanti. Sui telefoni stretti l'azione principale di una pagina viene per prima e la ricerca ha sempre posto per scrivere. Le cose che si fanno di più hanno un numero massimo di tocchi, contato da una prova: riprendere l'ultimo progetto uno, scrivere nel diario di oggi tre, eliminarne tre e ripensarci quattro.

## Parole

Frasi brevi, dalla parte di chi usa l'app. I pulsanti dicono che cosa succede («Riprendi», «Salva come file»). Gli errori dicono che cosa fare. Gli spazi vuoti invitano a cominciare.

## Dal telefono al monitor

| Larghezza | Navigazione | Editor |
| --- | --- | --- |
| Fino a 820 | Barra in basso, con il «+» nel mezzo; scorrendo in giù si nasconde | Foglio in alto, strumenti sotto, pannelli che salgono dal basso |
| Telefono di lato | Barra in basso | Foglio a sinistra, pannello a destra |
| Oltre | Colonna a sinistra | Cassetti a sinistra, foglio al centro, proprietà a destra |

Sul telefono l'interfaccia non copre mai la foto.

### Quanto spazio prende una pagina

Tutto. Nessuna pagina ha una larghezza massima: ce l'hanno solo le cose da leggere.

| Misura (in `src/stile/base.css`) | A che serve |
| --- | --- |
| `--lato`, `--tra`, `--righe` | Margini della pagina, spazio tra le schede, spazio tra le righe |
| `--scheda`, `--tassello`, `--costa`, `--costa-grande`, `--voce`, `--blocco` | Larghezza minima di anteprime, pezzi, copertine, schede di testo, gruppi di comandi |
| `--lettura` | Righe da leggere: 68 caratteri |

- **Una griglia sola** per tutte le raccolte, in `guscio.css`: ogni raccolta dice soltanto quanto è larga almeno una sua scheda. Il numero di colonne viene da sé.
- **Poche schede si allargano**, invece di lasciare mezzo schermo vuoto.
- **Il corpo del testo cresce** fino a un quarto in più tra 1536 e 2560 pixel, e con lui comandi, spazi e icone. Negli stili si scrivono pixel: `vite.config.ts` li converte in rem.
- **La densità** scelta nelle Impostazioni moltiplica tutto insieme (`--denso`).

- **I gruppi piccoli si affiancano**, sulle stesse colonne degli altri: modelli e copertine.

Provato a dieci misure, da 360×640 a 2560×1440, più finestre basse e larghissime, telefoni di lato e scritte al 150%.

## La Collezione

Quattro modi di guardare le stesse cose. Le **copertine** si aprono per prime: grandi, con titolo, piattaforma e stato. La **libreria** tiene l'elenco a sinistra e il gioco scelto a destra. Lo **scaffale** è l'unico posto dove l'interfaccia imita un oggetto: legno, targhette d'ottone, scatole di tre quarti che si girano al passaggio. Il **catalogo** è una tabella, e sul telefono diventa una scheda per gioco.

Lo stato ha sempre un colore, un segno e una parola. Tra i propri giochi, chi non si possiede è più spento.

## Le scene

- Le azioni si dispongono accanto al soggetto, dentro il foglio e senza coprirsi (`src/modelli/disposizione.ts`).
- I testi hanno un'ombra morbida, non un riquadro: si leggono anche sul chiaro.
- Il tratto a mano nasce da un seme: trema sempre allo stesso modo, sullo schermo e nell'esportazione.

Le schermate sono in [SCHERMATE.md](SCHERMATE.md), l'origine delle scelte in [RIFERIMENTI.md](RIFERIMENTI.md).
