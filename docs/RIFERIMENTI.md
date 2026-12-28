# Riferimenti

Che cosa è stato guardato prima di disegnare, che cosa se n'è ricavato, da dove vengono le date dei giochi. Consultazione: 24 dicembre 2026.

Riferimento principale: l'interfaccia del primo Life is Strange (2015). Di Before the Storm si è guardata la struttura. Life is Strange 2 e True Colors usano un linguaggio diverso: non sono stati mescolati, e l'app non dice di riprodurli.

## Di che cosa è fatta l'app

| Classe | Nell'app |
| --- | --- |
| File originali dei giochi | **Nessuno** |
| Ricostruzioni nostre a partire da ciò che si vede | Contorni, tasti, disposizione delle azioni, spirale del tempo, avvisi, dialoghi, scelte |
| Materiale fatto da altri appassionati | **Nessuno.** È servito solo da guardare |
| Disegni generici originali | Adesivi, carte, nastri, cornici, frecce, fondi, icona, marchio, scena della Home |

## Catalogo

Le immagini non sono copiate qui: si vedono alla fonte. I numeri tra parentesi quadre rimandano all'elenco delle [fonti](#fonti); «R» sono le immagini ricevute all'inizio del progetto, «R2» quelle del 27 dicembre 2026.

### Interazione con un oggetto

| | |
| --- | --- |
| Gioco e scena | Life is Strange, esplorazione |
| Fonti | [1], [2], [6], R |
| Aspetto | Linea bianca schizzata, irregolare, intorno all'oggetto vicino. Accanto, il nome a mano con una freccetta, poi le azioni |
| Posizione | Azioni di fianco o sotto il soggetto, mai sopra. Fino a quattro, disposte intorno al puntatore o a croce come i tasti del controller |
| Colori e caratteri | Bianco sulla foto, tasti chiari con lettera scura. Scrittura a mano semplice, minuta, un po' spaziata |
| Comportamento | Compare quando si è vicini all'oggetto |
| Come l'abbiamo rifatto | Contorno calcolato dalla maschera, 16 stili pronti (`contorno.ts`). Tasti ridisegnati da zero (`glifi.ts`). Disposizione automatica che evita soggetto e bordi (`disposizione.ts`). Comparsa in «Esplora» |
| Classe | Ricostruzione |

### Conseguenze di un'azione

| | |
| --- | --- |
| Gioco e scena | Life is Strange, dopo un'azione che conta |
| Fonti | [1], [2], R |
| Aspetto | Una farfalla disegnata e una frase breve |
| Posizione | In alto a sinistra |
| Come l'abbiamo rifatto | Farfalla nostra e testo scelto da chi crea. Anche con altri simboli, per non legarsi a un solo gioco |
| Classe | Ricostruzione |

### Decisione importante

| | |
| --- | --- |
| Gioco e scena | Life is Strange, i bivi della storia |
| Fonti | [1], [2] |
| Aspetto | La scena si ferma e propone due strade |
| Posizione | Le fonti non la descrivono |
| Comportamento | Tutto resta fermo finché non si sceglie |
| Come l'abbiamo rifatto | Elemento «Scelta»: da 2 a 4 strade, ai lati o a croce, sfondo velato, un bagliore su quella evidenziata, frase di conseguenza facoltativa. Posizione e velo sono scelte nostre |
| Classe | Ricostruzione |

### Riavvolgimento

| | |
| --- | --- |
| Gioco e scena | Life is Strange, potere della protagonista |
| Fonti | [1], [2], [7], R |
| Aspetto | Spirale bianca con un punto grigio |
| Posizione | In alto a sinistra |
| Come l'abbiamo rifatto | «Spirale del tempo» con percentuale. Effetti «Riavvolgimento», «Scie di movimento», «Distorsione», «Doppia esposizione». Confronto con linea «strappo» o «riavvolgi». Il blu e le scie sono un'interpretazione nostra |
| Classe | Ricostruzione |

### Dialogo

| | |
| --- | --- |
| Gioco e scena | Life is Strange e Before the Storm, conversazioni |
| Fonti | [1], [2], [3], R |
| Aspetto | Sottotitolo in basso, chiaro con ombra. Risposte nello stesso stile delle azioni; fino a tre in Before the Storm |
| Come l'abbiamo rifatto | Quattro forme: sottotitolo, riquadro, cinema, telefono. Nome, ritratto, più battute |
| Classe | Ricostruzione; il riquadro con ritratto è un'idea nostra |

### Diario

| | |
| --- | --- |
| Gioco e scena | Life is Strange e Before the Storm, menu del diario |
| Fonti | [1], [2], [3] |
| Aspetto | Un quaderno con pagine scritte a mano, foto, persone, ricordi, messaggi |
| Avvisi | Icona in basso a sinistra ai punti di salvataggio; messaggi in basso a destra |
| Come l'abbiamo rifatto | L'idea del quaderno, non le sue pagine: carta generata, istantanee, nastro, scrittura libera. Tutti i testi sono di chi usa l'app o scritti per i modelli |
| Classe | Disegni generici originali |

### Mirino della fotocamera

| | |
| --- | --- |
| Gioco e scena | Fotografia, tema ricorrente del primo gioco |
| Fonti | R per la frase «Usa … e … per mettere a fuoco» |
| Come l'abbiamo rifatto | Cornici, griglia, fuoco, esposizione, zoom, data e batteria presi dalle fotocamere vere |
| Classe | Disegni generici originali |

### Titoli di capitolo e luoghi

| | |
| --- | --- |
| Gioco e scena | Apertura di un episodio, linguaggio comune al cinema |
| Come l'abbiamo rifatto | Quattro aperture nostre: essenziale, cinema, luogo, diario |
| Classe | Disegni generici originali |

### Le foto dentro i giochi

| | |
| --- | --- |
| Gioco e scena | Life is Strange e Life is Strange 2: istantanee e foto che si trovano nel mondo di gioco |
| Fonti | [15], [7], R2 |
| Aspetto | Piani di colore netti, poche pennellate larghe, ombre tinte e mai nere, sfondi semplificati, colori un po' sbiaditi |
| Nelle fonti | Edouard Caplain, che ha disegnato i bozzetti del primo gioco, parla di forme realistiche con superfici dipinte a mano, di gradini di luce lasciati apposta e di due tavolozze, una calda da tramonto e una blu [15] |
| Come l'abbiamo rifatto | «Foto dipinta»: un calcolo nostro sui pixel della foto di chi usa l'app (`src/immagini/dipinta.ts`). Nessuna immagine dei giochi, nessuna rete addestrata sulle loro immagini. Non riproduce lo stile di un'illustrazione precisa |
| Classe | Ricostruzione |

### Effetti degli appassionati

| | |
| --- | --- |
| Dove | Foto trasformate in scene, pubblicate da appassionati |
| Fonti | R2 |
| Aspetto | Sagome riempite di linee inclinate, istantanea con il primo piano in un angolo, cerchi veloci, tasti spenti accanto a quelli attivi, luce di pellicola, data arancione, disegni che tremano |
| Come l'abbiamo rifatto | Disegni e calcoli nostri. Dalle schermate si è preso che cosa c'è e dove, non i segni: niente è stato ricalcato, e le scritte sono altre |
| Classe | Disegni generici originali |

## Le immagini ricevute

| Che cosa | Quante | A che cosa sono servite |
| --- | ---: | --- |
| Foto di viaggio con contorni, nomi e azioni, fatte da un'altra persona | 9 | Capire la prova da superare: una foto vera che sembri una scena giocabile. Distanze, grandezza dei testi, frecce curve, cerchi veloci intorno agli oggetti |
| Bozze dell'app | 2 | Aree, blu notte e viola, struttura dell'editor |
| Fogli di adesivi | 3 | Vocabolario di segni: farfalle, spirali, nastri, cartigli, istantanee |
| Schermate del 27 dicembre 2026 (R2): scene di appassionati, foto dentro i giochi, coppie di fotogrammi | 91 | Effetti, «Foto dipinta», disegni vivi |

Non sono nel repository: mostrano persone vere, un fotogramma del gioco e lavori di altri.

## Che cosa ne è uscito

- La linea bianca segue la sagoma, non un'ellisse: è ciò che rende credibile la scena.
- I testi sono piccoli. Una scena sembra un gioco quando l'interfaccia lascia spazio alla foto.
- Le azioni si leggono grazie all'ombra, non a un riquadro. Il riquadro resta una scelta dei temi.
- Il tratto a mano deve essere uguale a ogni apertura, altrimenti la scena «balla» senza motivo.
- L'interfaccia dell'app non imita il gioco: blu notte, un solo accento, icone sobrie. La luce la fanno le foto. Il segno a mano compare nelle scene e nei titoli.

## Catalogo dei giochi

Dieci voci in `src/modelli/catalogo.ts`: solo titoli, date, sviluppatori, piattaforme. Le descrizioni sono scritte da noi, senza anticipazioni sulla trama. Niente copertine.

| Voce | Data | Fonti |
| --- | --- | --- |
| Life is Strange | 30 gennaio 2015, poi 24 marzo, 19 maggio, 28 luglio, 20 ottobre | [8] |
| Before the Storm | 31 agosto 2017, poi 19 ottobre, 20 dicembre | [8] |
| Farewell | 6 marzo 2018. PC, PlayStation 4, Xbox One | [8], [9] |
| Captain Spirit | 25 giugno 2018. PC, PlayStation 4, Xbox One (qui il 26 secondo una fonte) | [8], [10] |
| Life is Strange 2 | 27 settembre 2018, ultimo episodio 3 dicembre 2019. Switch più tardi | [8] |
| True Colors | 10 settembre 2021. Switch 7 dicembre 2021 | [8] |
| Wavelengths | 30 settembre 2021. Switch 8 dicembre 2021 | [11], [12] |
| Remastered Collection | Febbraio 2022. Switch 27 settembre 2022, come Arcadia Bay Collection | [8] |
| Double Exposure | 29 ottobre 2024. Switch 19 novembre 2024 | [8], [13] |
| Reunion | 26 marzo 2026. PC, PlayStation 5, Xbox Series X\|S | [8], [14] |

**Da prendere con cautela.** Le piattaforme servono da promemoria: gli store cambiano (Stadia ha chiuso nel 2023, le versioni mobili possono sparire). La data esatta dell'uscita di Life is Strange 2 su Switch non è scritta nella pagina [8]: nel catalogo c'è solo l'anno. Tutto si può correggere dalla scheda del gioco.

**Aggiungere un gioco al catalogo.** Una riga in `catalogo.ts` con `dal: 2` e `VERSIONE_CATALOGO` portata a 2: chi ha già l'app riceve solo la voce nuova, senza che cambi niente di suo.

## Regole di Square Enix

La società pubblica una [politica sull'uso dei suoi materiali][5]. In breve: niente loghi, niente uso commerciale, niente mescolanze con materiali di altri, avviso di copyright, niente che faccia pensare a un'approvazione. Non parla di app fatte da appassionati, quindi qui si è scelta la strada più prudente: nessun materiale loro, un avviso nell'app e nel README. È una lettura da non esperti, non un parere legale.

## Fonti

1. Feral Interactive, [manuale di Life is Strange](https://support.feralinteractive.com/docs/en/lifeisstrange/latest/linux/manual/) per Linux
2. Feral Interactive, [manuale di Life is Strange](https://www.feralinteractive.com/en/manual/lifeisstrange/latest/steam/), edizione Steam
3. Feral Interactive, [manuale di Before the Storm](https://support.feralinteractive.com/docs/en/lisbeforethestorm/latest/linux/manual/)
4. Feral Interactive, [manuale di Life is Strange 2](https://support.feralinteractive.com/docs/en/lifeisstrange2/latest/linux/manual), guardato solo per separare i linguaggi
5. Square Enix, [Material Usage Policy][5]
6. PC Gamer, [recensione del primo episodio](https://www.pcgamer.com/uk/life-is-strange-episode-one-review)
7. Wikipedia, [Life Is Strange (video game)](https://en.wikipedia.org/wiki/Life_Is_Strange_(video_game))
8. Wikipedia, [Life Is Strange](https://en.wikipedia.org/wiki/Life_Is_Strange), la serie
9. Square Enix, [uscita di Farewell](https://www.square-enix-games.com/news/storms-bonus-episode-farewell-out-now)
10. MobyGames, [uscite di Captain Spirit](https://www.mobygames.com/game/110684/the-awesome-adventures-of-captain-spirit/releases/)
11. PlayStation Store, [Wavelengths](https://store.playstation.com/en-au/product/EP0082-PPSA02047_00-4710292192980616)
12. Nintendo, [Wavelengths](https://ec.nintendo.com/AU/en/aocs/70050000027804)
13. Engadget, [Double Exposure su Switch](https://www.engadget.com/gaming/nintendo/life-is-strange-double-exposure-comes-to-nintendo-switch-today-130005279.html)
14. Gematsu, [annuncio di Reunion](https://www.gematsu.com/2026/01/life-is-strange-reunion-announced-for-ps5-xbox-series-and-pc)
15. 80 Level, [intervista a Edouard Caplain](https://80.lv/articles/life-is-strange-concept-artist-talks-about-art/), consultata il 27 dicembre 2026

[5]: https://www.square-enix-games.com/documents/materialusagepolicy
