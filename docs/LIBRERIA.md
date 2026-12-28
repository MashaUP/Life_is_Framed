# Pezzi, atmosfere, temi e modelli

> Scritto da `node scripts/catalogo.mjs` leggendo il codice. Non si modifica a mano.

La Libreria ha **448 pezzi**, 16 contorni, 14 atmosfere, 6 temi, 43 modelli e 31 font. Tutto è disegnato dal codice dell'app: nessuna immagine viene da un gioco.

Ogni pezzo diventa un elemento normale della scena: si sposta, si ruota, si ridimensiona, si cambia di colore e di testo. Si definisce in `src/modelli/componenti.ts` con una riga: chiave, nome, gruppo e una funzione che crea gli elementi a partire dal tema.

## Pezzi

| Gruppo | Quanti | Quali |
| --- | ---: | --- |
| Azioni | 54 | Tutte le azioni qui sotto, più croce da 2, 3 e 4, elenco, arco intorno al mouse, riga, tastiera |
| Tasti | 54 | A, B, X, Y, L, R, LT, RT, LB, RB, Triangolo, Riquadro, Cerchio, Croce, Freccia in su, Freccia in giù, Freccia a sinistra, Freccia a destra, Croce direzionale, Clic sinistro, Clic destro, Rotella del mouse, Muovi il mouse, Tasto E, Tasto F, Tasto Q, Tasto R, Tasto Tab, Tasto Esc, Tasto Spazio, Tasto Maiusc, Tasto 1, Tasto 2, Tasto 3, Tasto 4, Occhio, Lente, Fumetto, Fotocamera, Mano, Porta, Libro aperto, Cuffie, Riavvolgi, Zampa, Cuore, Stella, Punto di domanda, Punto esclamativo, Nota musicale, Lampadina, Orologio, Croce, Spunta |
| Nomi ed etichette | 9 | Nome con freccia, Oggetto, Nome e descrizione, Nome con stato, Linea tratteggiata, Su nastro di carta, In prospettiva, Annotazione, Segnaposto |
| Testi | 6 | Testo, Scritto a mano, Titolo sottile, Pennarello, Macchina da scrivere, Pensiero |
| Dialoghi | 8 | Sottotitolo, Chi parla, e cosa dice, Riquadro di dialogo, Con ritratto, Conversazione a due, Più battute, una alla volta, Cinematografico, Messaggi sul telefono |
| Scelte | 5 | Due strade, Tre risposte, Quattro opzioni a croce, Con icone e conseguenze, Scelte fatte, con spunta e x |
| Interfaccia di gioco | 14 | Obiettivo, Avviso di conseguenza, Spirale del tempo, Salvataggio, Nuovo messaggio, Indicatore, Data e ora, Oggetti raccolti, Data della macchina, Conseguenza con la farfalla, Tieni premuto per riavvolgere, Precedente, successiva, indietro, Due strade e il mouse, Mirino della fotocamera |
| Titoli e luoghi | 4 | Capitolo essenziale, Capitolo da cinema, Nome del luogo, Apertura da diario |
| Carta e nastro | 12 | Foglio strappato, Pagina a righe, Pagina a quadretti, Foglietto adesivo, Cartoncino, Cartellino, Striscia di nastro, Nastro azzurro, Nastro rosa, Nastro da pacchi, Elenco con caselle, Biglietto con nastro |
| Adesivi | 228 | I disegni qui sotto |
| Frecce | 15 | Freccia curva, Freccia dritta, Tratteggiata, Punta piena, Punta grande, A onda, Con un ricciolo, A gomito, Uncino, Di gesso, Due punte, Linea con punto, Linea con cerchio, Molto incerta, Freccia che si muove |
| Fumetti | 5 | Parlato, Pensiero, Grido, Didascalia, Rumore |
| Effetti | 21 | Vignettatura, Grana, Infiltrazione di luce, Polvere, Graffi, Bande nere, Foschia, Velo di colore, Riavvolgimento, Scie di movimento, Distorsione, Pulviscolo, Doppia esposizione, Bordi di pellicola, Dissolvenza, Luce di pellicola, Bordo scuro, Riflessi sulla stampa, Pioggia, Lampi, Neve |
| Cornici | 13 | Senza cornice, Istantanea, Istantanea consumata, Pila di istantanee, Cartolina, Bordo strappato, Fissata con nastro, Angolini da album, Pellicola, Fondo a pennellate, Cornice disegnata, Filo sottile, Vignetta |

### Adesivi e disegni

Tracciati originali in `src/modelli/disegni.ts`, ridisegnati ogni volta con un tratto a mano: spessore, tremolio e colore si cambiano.

- **Simboli** (23): Cuore, Stella, Stella di getto, Asterisco, Spirale, Occhio, Lente, Fumetto, Punto di domanda, Punto esclamativo, Croce, Spunta, Riavvolgi, Riproduci, Pausa, Fulmine, Corona, Faccina felice, Faccina triste, Virgolette, Nota musicale, Infinito, Pace
- **Oggetti** (61): Fotocamera, Macchina istantanea, Musicassetta, Vinile, Cuffie, Chitarra, Zaino, Quaderno, Istantanea scarabocchiata, Mouse nel cerchio, Diario chiuso, Accendino acceso, Libro aperto, Matita, Lettera, Telefono, Tazza, Caffè da asporto, Lampadina, Orologio, Chiave, Joypad, Televisore, Ciak, Cinepresa, Pellicola, Sedia, Lampada, Occhiali, Berretto, Scarpa, Skateboard, Ciotola, Dado, Puntina, Graffetta, Forbici, Regalo, Clessidra, Rullino, Fotocamera a soffietto, Giradischi, Stereo portatile, Musica nell’aria, Candela, Barattolo di lucciole, Ombrello, Felpa, Spilla, Biglietto, Palloncino, Aquilone, Torcia, Megafono, Pennarello, Tessera di puzzle, Fetta di pizza, Ghiacciolo, Ciambella, Lanterna, Calendario
- **Natura e animali** (43): Rondine, Farfalla a tratti, Farfalla, Passero, Gabbiani, Gatto, Cane, Zampa, Pesce, Margherita, Foglia, Piuma, Pino, Albero, Montagne, Sole, Luna, Nuvola, Nuvola con la pioggia, Onde, Tromba d’aria, Fiocco di neve, Volpe, Cervo, Coniglio, Gufo, Balena, Medusa, Conchiglia, Fungo, Ape, Coccinella, Chiocciola, Tartaruga, Stella cadente, Arcobaleno, Pianeta, Costellazione, Goccia, Quadrifoglio, Ramo, Cactus, Cristalli
- **Persone** (7): Mano, Dito che indica, Persona, Amici, Orme, Bacio, Occhi chiusi
- **Luoghi** (9): Porta, Finestra, Casa, Faro, Tenda, Falò, Palazzi, Altalena, Panchina
- **Viaggio** (14): Strada, Binari, Mappa, Bussola, Segnaposto, Valigia, Bicicletta, Furgone, Aeroplanino di carta, Ancora, Mongolfiera, Barca a vela, Cartello, Ruota panoramica
- **Segni e decorazioni** (29): Raggi, Tre segni, Sottolineatura, Sottolineatura veloce, Ghirigoro, Groviglio, Scarabocchio, Cerchi, Cerchio, Ovale a mano, Cerchi nell’acqua, Passaggio per altrove, Triangolo con l’occhio, A cerchiata, Riquadro, Angoli, Triangolo, Linea tratteggiata, Festone, Coriandoli, Cuoricini, Luccichii, Nuvola di pensiero, Nastro per il titolo, Parentesi, Tris, Lista, Onda sonora, Macchia d’inchiostro
- **Frecce** (10): Freccione a sinistra, Freccione a destra, Freccia, Freccia curva, Freccia in giù, Freccia con ricciolo, Freccia tratteggiata, Freccia doppia, Freccia che torna, Freccia a zigzag

### Azioni

44 azioni, ognuna in 5 lingue (italiano, inglese, spagnolo, francese, tedesco). Sono suggerimenti per comporre le scene, non l'elenco dei comandi di un gioco. Se ne possono scrivere altre a mano.

Guarda, Esamina, Parla, Scatta una foto, Usa, Apri, Chiudi, Leggi, Raccogli, Ascolta, Riavvolgi, Accarezza, Dagli da mangiare, Segui, Chiama, Saluta, Abbraccia, Fai un complimento, Chiedi, Consola, Aiuta, Prendi, Lascia stare, Sposta, Accendi, Spegni, Suona, Bevi un sorso, Assaggia, Annusa, Siediti, Entra, Bussa, Esplora, Apri la mappa, Ricorda, Disegna, Scrivi, Nasconditi, Aspetta, Ripara, Sali, Avvicinati, Gioca.

## Contorni

Seguono la sagoma vera della selezione: Bianco sottile, Bianco spesso, Con bagliore, Alone morbido, Linee dentro, Scarabocchiato, Gesso pieno, Cerchi, Cerchio, A ciuffi, Con i dettagli, Tratteggiato, Schizzato, Gesso, Animato, Memoria blu. Di ognuno si cambiano colore, spessore, distanza dalla sagoma, opacità, bagliore, sfocatura, tremolio, levigatura, velo interno, animazione e velocità.

## Atmosfere

Regolazioni della foto, mai distruttive: l'originale resta intatto. Definite in `src/modelli/preset.ts`.

| Nome | Effetto | Valori |
| --- | --- | --- |
| Originale | La foto com’è. | quadro 0 |
| Autunno | Ombre blu, luce calda, contrasto morbido: l’atmosfera da avventura narrativa. | filtro autunno, filtroForza 90, neri 14, contrasto -4, luci -10, bloom 24, dipinto 18, vignetta 20, grana 8 |
| Dipinto a mano | Pennellate al posto dei dettagli: la foto sembra lo sfondo di un gioco illustrato. | quadro 100, filtro autunno, filtroForza 45, contrasto 4, saturazione 6, bloom 14 |
| Ora dorata | Il sole basso di fine giornata. | filtro dorata, filtroForza 92, temperatura 26, esposizione 4, neri 10, bloom 38, morbido 14, vignetta 18 |
| Memorie blu | Freddo e lontano, come un ricordo. | filtro blu, filtroForza 95, temperatura -16, neri 18, contrasto -8, vignetta 28, grana 12 |
| Quaderno di schizzi | Disegno a matita su carta. | matita 100, contrasto 10 |
| Sogno | Rosa, soffice, un po’ fuori fuoco. | filtro sogno, filtroForza 90, neri 22, morbido 46, bloom 40, contrasto -14, esposizione 6 |
| Vintage | Pellicola lasciata al sole. | filtro vintage, filtroForza 95, neri 26, contrasto -10, grana 26, vignetta 24, aberrazione 12 |
| Tempesta | Cielo scuro e colori spenti. | filtro tempesta, filtroForza 95, esposizione -10, contrasto 14, ombre -10, vignetta 34, grana 10 |
| Colori accesi | Rossi, gialli e turchesi pieni, come sotto il sole di mezzogiorno. | saturazione 34, contrasto 20, luci -14, ombre -6, temperatura 4, vignetta 10 |
| Sottobosco | Verdi scuri e ombre fonde: la luce passa solo tra i rami. | filtro sottobosco, filtroForza 85, esposizione -14, contrasto 26, ombre -34, luci 8, saturazione 6, vignetta 38 |
| Notte | Trasforma il giorno in una notte di luna. | filtro notte, filtroForza 100, esposizione -38, contrasto 10, bloom 26, vignetta 46, grana 16 |
| Camera oscura | La luce rossa dello sviluppo. | filtro camera-oscura, filtroForza 100, contrasto 16, esposizione -8, vignetta 50, grana 22 |
| Bianco e nero | Contrasto pieno, grana fine. | filtro grigio, filtroForza 100, contrasto 18, grana 18, vignetta 16 |

## Temi

Un tema decide caratteri, colori, tasti, contorni e fondi dei pezzi nuovi, e si può applicare a tutta la pagina. Se ne creano altri dalla Libreria, si esportano e si importano come file. Definiti in `src/modelli/temi.ts`.

| Nome | In gioco | A mano | Titoli | Contorno | Dialogo |
| --- | --- | --- | --- | --- | --- |
| Gesso | Coming Soon | Shadows Into Light | Josefin Sans | schizzo | sottotitolo |
| Schizzo | Patrick Hand | Indie Flower | Rock Salt | doppio | riquadro |
| Nitido | Mali | Patrick Hand | Oswald | pulito | sottotitolo |
| Notte blu | Zen Kurenaido | Over the Rainbow | Josefin Sans | alone | cinema |
| Ora dorata | Coming Soon | La Belle Aurore | Cormorant Garamond | schizzo | sottotitolo |
| Quaderno | Shadows Into Light | Reenie Beanie | Permanent Marker | gesso | riquadro |

## Modelli

Composizioni già pronte in `src/modelli/modelli.ts`: si scelgono le foto e si parte. Qualunque progetto si può salvare come modello proprio.

**Scene di gioco** (20)

- Incontro: Un soggetto, il suo nome e due azioni: la schermata più semplice.
- Esplora la stanza: Più oggetti nella stessa foto, ognuno con il suo nome e le sue azioni.
- Dialogo: Una battuta in basso, con il nome di chi parla.
- Conversazione: Due persone che si parlano, una battuta dopo l’altra.
- Scelta: Il tempo si ferma, due strade davanti.
- Schermata essenziale: Nome, azioni e obiettivo. Nient’altro.
- Schermata completa: Tutta l’interfaccia: obiettivo, spirale, dialogo, oggetti, avvisi. Ogni pezzo si può togliere.
- Capitolo essenziale: Numero e titolo, al centro, senza fretta.
- Capitolo da cinema: Bande nere e titolo largo, come i titoli di testa.
- Arrivo in un luogo: Il nome del posto in basso a sinistra, con data e ora.
- Apertura da diario: Il capitolo scritto a pennarello su una pagina di quaderno.
- Fine del capitolo: Le scelte fatte, una sotto l’altra, con una spunta o una croce di gesso. Nella storia compaiono una alla volta.
- Prima e dopo: Due foto divise da una linea tracciata a mano.
- Fianco a fianco: Le due versioni intere, una accanto all’altra.
- Riavvolgimento: Il passato e il presente separati da un lampo blu, con i segni del tempo.
- Nel mirino: La scena vista dalla fotocamera: terzi, fuoco, esposizione, data.
- Videocamera: Il punto rosso che registra e lo zoom, come in un vecchio filmino.
- Foto da cinema: Solo atmosfera: colore, luce, grana e bande nere.
- Scarabocchi sulla foto: La foto resta vera, il disegno le gira intorno: raggi, stelle, frecce che si muovono.
- Cielo disegnato: Notte, costellazioni a gesso e il titolo di un capitolo sotto le stelle.

**Storie** (3)

- Sfoglia le foto: Una pila di istantanee sopra la foto sfocata, una frase sotto: come guardare un mazzo di ricordi. Ogni foto è una scena.
- Una scena per foto: Scegli le foto: ognuna diventa una scena da raccontare.
- Storia in quattro scene: Un titolo, un incontro, una scelta e ciò che resta.

**Storyboard e fumetti** (5)

- Storyboard: Sei riquadri numerati con lo spazio per le note.
- Fumetto classico: Quattro vignette pulite, due per riga.
- Fumetto d’azione: Vignette inclinate e una grande in mezzo.
- Striscia: Tre vignette in fila, per una battuta veloce.
- Panorama e dettagli: Una foto larga in alto e tre dettagli sotto, con numeri e frecce.

**Cartoline ricordo** (3)

- Istantanea: La foto, la data e due righe scritte a mano.
- Cartolina: Il bordo dentellato, il luogo in grande, un saluto.
- Ricordo con lettera: Foto a sinistra, una lettera a righe a destra.

**Album** (2)

- Album classico: Copertina e pagine già impaginate, da allungare quanto vuoi.
- Album di viaggio: Mappe, tappe e biglietti tra una foto e l’altra.

**Scrapbook** (6)

- Pagina di quaderno: Foto sovrapposte, nastro, scarabocchi e pensieri sparsi.
- Viaggio: Mappa, biglietti e tre istantanee.
- Pagina scarabocchiata: Una foto sola, e tutto intorno i disegni fatti pensando ad altro.
- La mia playlist: La copertina, le canzoni del momento, cuffie e cassette disegnate.
- Diario di campo: Foglie, orme e due foto, come il taccuino di chi osserva.
- Pagina bianca: Solo la carta: il resto lo metti tu.

**Muri di foto** (4)

- Bacheca di sughero: Foto e biglietti appuntati, come sopra la scrivania.
- Parete della camera: Istantanee attaccate alla parete con il nastro.
- Assi di legno: Uno sfondo caldo per i ricordi di casa.
- Muro scarabocchiato: Parete scura, disegni di gesso e istantanee attaccate dove capita.

## Formati di esportazione

Definiti in `src/modelli/profili.ts`; se ne salvano altri dalla finestra «Esporta».

| Nome | Pixel |
| --- | --- |
| Risoluzione originale | quelli della foto, almeno 1080 sul lato corto |
| Instagram quadrato | 1080 × 1080 |
| Instagram verticale 4:5 | 1080 × 1350 |
| Storie e Reel | 1080 × 1920 |
| Social verticale 3:4 | 1080 × 1440 |
| Sfondo per il computer | 3840 × 2160 |
| Sfondo per il telefono | 1440 × 3120 |
| Orizzontale 3:2 | 3000 × 2000 |
| Verticale 2:3 | 2000 × 3000 |
| Pagina di diario, A5 | 1748 × 2480 |
| Albo a fumetti, 17 × 26 cm | 2008 × 3071 |
| Storyboard, A4 | 2480 × 3508 |

## Font

Autori e licenze in [public/font/LICENZE.txt](../public/font/LICENZE.txt). Se ne possono importare altri (TTF, OTF, WOFF, WOFF2): restano sul dispositivo.

Coming Soon, Zen Kurenaido, Mali, Mali, Short Stack, Fredoka, Patrick Hand, Shadows Into Light, Indie Flower, Caveat, Caveat, Reenie Beanie, Kalam, Over the Rainbow, La Belle Aurore, Homemade Apple, Permanent Marker, Rock Salt, Covered By Your Grace, Special Elite, Courier Prime, Josefin Sans, Josefin Sans, Cormorant Garamond, Bebas Neue, Oswald, Bangers, Comic Neue, Comic Neue, Share Tech Mono, VT323.

## Scorciatoie da tastiera

Si cambiano in Impostazioni › Scorciatoie. Su Mac, Cmd al posto di Ctrl.

| Gruppo | Comandi |
| --- | --- |
| Modifica | Annulla `Ctrl+Z`, Ripeti `Ctrl+Shift+Z`, Copia `Ctrl+C`, Taglia `Ctrl+X`, Duplica `Ctrl+D`, Copia lo stile `Ctrl+Alt+C`, Incolla lo stile `Ctrl+Alt+V`, Seleziona tutto `Ctrl+A`, Elimina `Delete`, Salva subito `Ctrl+S`, Esporta `Ctrl+E` |
| Strumenti | Seleziona e sposta `V`, Sposta la vista `H`, Selezione guidata `S`, Pennello `B`, Gomma `E`, Lazo `L`, Lazo magnetico `M`, Poligono `P`, Punti del bordo `N`, Bacchetta `W`, Cerchia una cosa `Q`, Ritaglia la foto `C`, Disegna `D`, Pennello più piccolo `[`, Pennello più grande `]` |
| Vista | Adatta alla finestra `Ctrl+0`, Dimensioni reali `Ctrl+1`, Ingrandisci `Ctrl++`, Riduci `Ctrl+-`, Mostra o nascondi le guide `Ctrl+'`, Righelli `Ctrl+R`, Vedi la foto originale `O`, Anteprima a tutto schermo `F`, Vai alla zona successiva `F6`, Vai alla zona precedente `Shift+F6`, Elenco delle scorciatoie `?` |
| Elementi | Porta avanti `Ctrl+]`, Porta indietro `Ctrl+[`, Porta davanti a tutto `Ctrl+Shift+]`, Porta dietro a tutto `Ctrl+Shift+[`, Crea la scena da sola `Shift+A`, Raggruppa `Ctrl+G`, Separa il gruppo `Ctrl+Shift+G`, Blocca o sblocca `Ctrl+L`, Mostra o nascondi `Ctrl+Shift+H` |
