// Le cose che l'app sa riconoscere: nome in cinque lingue, categoria, azioni che le stanno bene e numeri delle classi dei due modelli.
// «coco» = EfficientDet-Lite2 (90 voci), «imagenet» = MobileNet V3 (1001 voci, la 0 è lo sfondo). Il nome è solo una proposta: si cambia sempre.
import type { CategoriaSoggetto, Lingua } from '../nucleo/tipi.ts';

export interface Cosa { chiave: string; categoria: CategoriaSoggetto; azioni: readonly string[]; nomi: Record<Lingua, string>; /** Quanto merita di diventare il soggetto della scena (1 = normale). */ peso: number }

// chiave;categoria;peso;azioni;it|en|fr|de|es;coco;imagenet
const TABELLA = `
animale;animale;1.3;guarda segui scatta;Animale|Animal|Animal|Tier|Animal;;
persona;persona;1.4;guarda parla scatta;Qualcuno|Someone|Quelqu’un|Jemand|Alguien;0;982 983
sub;persona;1.3;guarda segui scatta;Subacqueo|Scuba diver|Plongeur|Taucher|Buceador;;984
gatto;animale;1.4;accarezza guarda gioca;Gatto|Cat|Chat|Katze|Gato;16;282-286
cane;animale;1.4;accarezza gioca chiama;Cane|Dog|Chien|Hund|Perro;17;152-269
uccello;animale;1.3;guarda ascolta scatta;Uccello|Bird|Oiseau|Vogel|Pájaro;15;11-24 81-96 128-147
gufo;animale;1.3;guarda ascolta scatta;Gufo|Owl|Chouette|Eule|Búho;;25
gallina;animale;1.2;guarda nutri scatta;Gallina|Chicken|Poule|Huhn|Gallina;;8 9
anatra;animale;1.3;guarda nutri scatta;Anatra|Duck|Canard|Ente|Pato;;98-101
cavallo;animale;1.3;accarezza guarda nutri;Cavallo|Horse|Cheval|Pferd|Caballo;18;340
pecora;animale;1.2;guarda accarezza scatta;Pecora|Sheep|Mouton|Schaf|Oveja;19;349-351
mucca;animale;1.2;guarda accarezza scatta;Mucca|Cow|Vache|Kuh|Vaca;20;346-348
maiale;animale;1.2;guarda accarezza scatta;Maiale|Pig|Cochon|Schwein|Cerdo;;342-344
cervo;animale;1.3;guarda avviati scatta;Cervo|Deer|Cerf|Hirsch|Ciervo;;352-354
lama;animale;1.2;guarda accarezza scatta;Lama|Llama|Lama|Lama|Llama;;356
cammello;animale;1.2;guarda sali scatta;Cammello|Camel|Chameau|Kamel|Camello;;355
elefante;animale;1.3;guarda scatta ricorda;Elefante|Elephant|Éléphant|Elefant|Elefante;21;102 386 387
orso;animale;1.3;guarda scatta nasconditi;Orso|Bear|Ours|Bär|Oso;22;295-298
panda;animale;1.3;guarda scatta;Panda|Panda|Panda|Panda|Panda;;388 389
zebra;animale;1.2;guarda scatta;Zebra|Zebra|Zèbre|Zebra|Cebra;23;341
giraffa;animale;1.2;guarda scatta;Giraffa|Giraffe|Girafe|Giraffe|Jirafa;24;
lupo;animale;1.3;guarda ascolta scatta;Lupo|Wolf|Loup|Wolf|Lobo;;270-273
volpe;animale;1.3;guarda segui scatta;Volpe|Fox|Renard|Fuchs|Zorro;;278-281
felino;animale;1.3;guarda scatta nasconditi;Felino|Big cat|Félin|Raubkatze|Felino;;287-294
coniglio;animale;1.3;guarda accarezza nutri;Coniglio|Rabbit|Lapin|Kaninchen|Conejo;;331-333
criceto;animale;1.3;guarda accarezza nutri;Criceto|Hamster|Hamster|Hamster|Hámster;;334 339
scoiattolo;animale;1.3;guarda nutri scatta;Scoiattolo|Squirrel|Écureuil|Eichhörnchen|Ardilla;;336
riccio;animale;1.2;guarda scatta;Istrice|Porcupine|Porc-épic|Stachelschwein|Puercoespín;;335
scimmia;animale;1.3;guarda nutri scatta;Scimmia|Monkey|Singe|Affe|Mono;;366-385
tasso;animale;1.3;guarda nutri scatta;Tasso|Badger|Blaireau|Dachs|Tejón;;357-363
pesce;animale;1.2;guarda nutri scatta;Pesce|Fish|Poisson|Fisch|Pez;;1-7 390-398
balena;animale;1.3;guarda scatta ricorda;Balena|Whale|Baleine|Wal|Ballena;;148-151
rana;animale;1.2;guarda ascolta scatta;Rana|Frog|Grenouille|Frosch|Rana;;26-33
tartaruga;animale;1.2;guarda nutri scatta;Tartaruga|Turtle|Tortue|Schildkröte|Tortuga;;34-38
lucertola;animale;1.1;guarda scatta;Lucertola|Lizard|Lézard|Eidechse|Lagartija;;39-51
serpente;animale;1.1;guarda lascia scatta;Serpente|Snake|Serpent|Schlange|Serpiente;;53-69
ragno;animale;1.1;guarda lascia scatta;Ragno|Spider|Araignée|Spinne|Araña;;71-79
chiocciola;animale;1.2;guarda segui scatta;Chiocciola|Snail|Escargot|Schnecke|Caracol;;114-116
granchio;animale;1.1;guarda scatta;Granchio|Crab|Crabe|Krabbe|Cangrejo;;119-126
medusa;animale;1.2;guarda scatta;Medusa|Jellyfish|Méduse|Qualle|Medusa;;108-110
stella;animale;1.2;guarda raccogli;Stella marina|Starfish|Étoile de mer|Seestern|Estrella de mar;;328-330
farfalla;animale;1.5;guarda scatta segui;Farfalla|Butterfly|Papillon|Schmetterling|Mariposa;;322-327
coccinella;animale;1.2;guarda scatta;Coccinella|Ladybug|Coccinelle|Marienkäfer|Mariquita;;302
ape;animale;1.2;guarda ascolta scatta;Ape|Bee|Abeille|Biene|Abeja;;309 310
libellula;animale;1.2;guarda scatta;Libellula|Dragonfly|Libellule|Libelle|Libélula;;320 321
insetto;animale;1;guarda scatta;Insetto|Insect|Insecte|Insekt|Insecto;;301 303-308 311-319
bicicletta;oggetto;1.1;guarda sali;Bicicletta|Bicycle|Vélo|Fahrrad|Bicicleta;1;445 672 871 881
auto;oggetto;1.1;guarda sali scatta;Auto|Car|Voiture|Auto|Coche;2;437 512 628 662 752 818
taxi;oggetto;1.1;chiama sali;Taxi|Taxi|Taxi|Taxi|Taxi;;469
moto;oggetto;1.1;guarda sali;Moto|Motorcycle|Moto|Motorrad|Moto;3;666 671
aereo;oggetto;1.1;guarda scatta ricorda;Aereo|Airplane|Avion|Flugzeug|Avión;4;405 896 909
autobus;oggetto;1.1;guarda sali aspetta;Autobus|Bus|Bus|Bus|Autobús;5;655 780 875
treno;oggetto;1.1;guarda sali aspetta;Treno|Train|Train|Zug|Tren;6;467 548 706 821 830 566
furgone;oggetto;1.1;guarda apri;Furgone|Truck|Camion|Lastwagen|Camión;7;556 570 657 676 718 865 868
fuoristrada;oggetto;1.1;guarda sali;Fuoristrada|Jeep|Jeep|Geländewagen|Todoterreno;;610
camper;oggetto;1.2;guarda entra bussa;Camper|Camper van|Camping-car|Wohnmobil|Caravana;;661 758
barca;oggetto;1.1;guarda sali;Barca|Boat|Bateau|Boot|Barco;8;473 485 555 577 626 781 815 872 915
nave;oggetto;1.1;guarda scatta;Nave|Ship|Navire|Schiff|Barco;;404 511 629
trattore;oggetto;1;guarda sali;Trattore|Tractor|Tracteur|Traktor|Tractor;;596 867
semaforo;oggetto;.8;guarda aspetta;Semaforo|Traffic light|Feu tricolore|Ampel|Semáforo;9;921
idrante;oggetto;.9;guarda scatta;Idrante|Hydrant|Bouche d’incendie|Hydrant|Boca de incendios;10;
stop;oggetto;.9;leggi guarda;Cartello di stop|Stop sign|Panneau stop|Stoppschild|Señal de stop;12;
cartello;oggetto;1;leggi guarda;Cartello|Sign|Panneau|Schild|Cartel;;920
parchimetro;oggetto;.8;guarda usa;Parchimetro|Parking meter|Parcmètre|Parkuhr|Parquímetro;13;705
panchina;oggetto;1;siediti guarda;Panchina|Bench|Banc|Bank|Banco;14;704
zaino;oggetto;1.1;apri prendi;Zaino|Backpack|Sac à dos|Rucksack|Mochila;26;415
ombrello;oggetto;1;apri prendi;Ombrello|Umbrella|Parapluie|Regenschirm|Paraguas;27;880
borsa;oggetto;1;apri guarda;Borsa|Bag|Sac|Tasche|Bolso;30;637 749
cravatta;oggetto;.6;guarda;Cravatta|Tie|Cravate|Krawatte|Corbata;31;452 458 907
valigia;oggetto;1;apri guarda;Valigia|Suitcase|Valise|Koffer|Maleta;32;
frisbee;oggetto;1;prendi gioca;Frisbee|Frisbee|Frisbee|Frisbee|Frisbee;33;
sci;oggetto;.9;usa guarda;Sci|Skis|Skis|Ski|Esquís;34;796
tavola;oggetto;1;usa guarda;Snowboard|Snowboard|Snowboard|Snowboard|Snowboard;35;
pallone;oggetto;1;gioca prendi;Pallone|Ball|Ballon|Ball|Balón;36;430 431 523 575 723 769 806 853 891
aquilone;oggetto;1.1;guarda prendi;Aquilone|Kite|Cerf-volant|Drachen|Cometa;37;
mazza;oggetto;.9;prendi guarda;Mazza da baseball|Baseball bat|Batte|Baseballschläger|Bate;38;
skateboard;oggetto;1.1;usa guarda;Skateboard|Skateboard|Skateboard|Skateboard|Monopatín;40;
surf;oggetto;1.1;usa guarda;Tavola da surf|Surfboard|Planche de surf|Surfbrett|Tabla de surf;41;
racchetta;oggetto;.9;prendi gioca;Racchetta|Racket|Raquette|Schläger|Raqueta;42;753
bottiglia;oggetto;.9;guarda bevi;Bottiglia|Bottle|Bouteille|Flasche|Botella;43;441 738 899-900 902
vino;oggetto;.9;guarda;Vino|Wine|Vin|Wein|Vino;;908 967
bicchiere;oggetto;.9;bevi guarda;Bicchiere|Glass|Verre|Glas|Vaso;45;442 573
tazza;oggetto;1.1;bevi guarda;Tazza|Mug|Tasse|Tasse|Taza;46;505 969
caffe;oggetto;1.1;bevi annusa;Caffè|Coffee|Café|Kaffee|Café;;968
caffettiera;oggetto;1;usa annusa;Caffettiera|Coffee pot|Cafetière|Kaffeekanne|Cafetera;;506 551
teiera;oggetto;1;usa guarda;Teiera|Teapot|Théière|Teekanne|Tetera;;850
posate;oggetto;.6;prendi guarda;Posate|Cutlery|Couverts|Besteck|Cubiertos;47 48;
cucchiaio;oggetto;.6;prendi guarda;Cucchiaio|Spoon|Cuillère|Löffel|Cuchara;49;911
ciotola;oggetto;.8;assaggia guarda;Ciotola|Bowl|Bol|Schüssel|Cuenco;50;660 810 926
piatto;oggetto;.8;assaggia guarda;Piatto|Plate|Assiette|Teller|Plato;;924
frutta;oggetto;.8;assaggia prendi;Frutta|Fruit|Fruit|Obst|Fruta;;949 950 952-954 956-958
banana;oggetto;.8;assaggia prendi;Banana|Banana|Banane|Banane|Plátano;51;955
mela;oggetto;.8;assaggia prendi;Mela|Apple|Pomme|Apfel|Manzana;52;
arancia;oggetto;.8;assaggia prendi;Arancia|Orange|Orange|Orange|Naranja;54;951
verdura;oggetto;.7;assaggia prendi;Verdura|Vegetables|Légumes|Gemüse|Verdura;55 56;937-947 988
panino;oggetto;.9;assaggia guarda;Panino|Sandwich|Sandwich|Sandwich|Bocadillo;53 57;934 935 966
pizza;oggetto;1;assaggia annusa;Pizza|Pizza|Pizza|Pizza|Pizza;58;964
ciambella;oggetto;1;assaggia guarda;Ciambella|Donut|Donut|Donut|Dónut;59;932 933
torta;oggetto;1.1;assaggia guarda;Torta|Cake|Gâteau|Kuchen|Tarta;60;928
gelato;oggetto;1;assaggia;Gelato|Ice cream|Glace|Eis|Helado;;929 930
pane;oggetto;.8;assaggia annusa;Pane|Bread|Pain|Brot|Pan;;931 962
fungo;oggetto;1;guarda raccogli;Fungo|Mushroom|Champignon|Pilz|Seta;;948 992-998
sedia;oggetto;.7;siediti sposta;Sedia|Chair|Chaise|Stuhl|Silla;61;424 560 766 858
divano;oggetto;.7;siediti;Divano|Couch|Canapé|Sofa|Sofá;62;832
pianta;oggetto;1;guarda annusa;Pianta|Plant|Plante|Pflanze|Planta;63;739
fiore;oggetto;1.1;annusa guarda raccogli;Fiore|Flower|Fleur|Blume|Flor;;986 987
letto;oggetto;.6;siediti guarda;Letto|Bed|Lit|Bett|Cama;64;565
tavolo;oggetto;.3;guarda siediti;Tavolo|Table|Table|Tisch|Mesa;66;533
scrivania;oggetto;.5;guarda siediti;Scrivania|Desk|Bureau|Schreibtisch|Escritorio;;527
bagno;oggetto;.4;usa;Bagno|Toilet|Toilettes|Toilette|Baño;69;862
vasca;oggetto;.6;usa guarda;Vasca|Bathtub|Baignoire|Badewanne|Bañera;;436 877
televisore;oggetto;1;accendi guarda;Televisore|TV|Télévision|Fernseher|Televisor;71;599 852
schermo;oggetto;.9;guarda usa;Schermo|Screen|Écran|Bildschirm|Pantalla;;665 783
computer;oggetto;1.1;usa guarda;Computer|Computer|Ordinateur|Computer|Ordenador;72;528 621 682
mouse;oggetto;.7;usa;Mouse|Mouse|Souris|Maus|Ratón;73;674
telecomando;oggetto;.7;usa prendi;Telecomando|Remote|Télécommande|Fernbedienung|Mando;74;762
tastiera;oggetto;.8;usa scrivi;Tastiera|Keyboard|Clavier|Tastatur|Teclado;75;509 811
telefono;oggetto;1.1;usa guarda;Telefono|Phone|Téléphone|Telefon|Teléfono;76;488 529 591 708
microonde;oggetto;.6;apri accendi;Microonde|Microwave|Micro-ondes|Mikrowelle|Microondas;77;652
forno;oggetto;.6;apri accendi;Forno|Oven|Four|Ofen|Horno;78;545 828
tostapane;oggetto;.7;usa;Tostapane|Toaster|Grille-pain|Toaster|Tostadora;79;860
lavandino;oggetto;.5;usa;Lavandino|Sink|Évier|Waschbecken|Lavabo;80;897
frigorifero;oggetto;.7;apri guarda;Frigorifero|Fridge|Frigo|Kühlschrank|Nevera;81;761
libro;oggetto;1.1;leggi prendi;Libro|Book|Livre|Buch|Libro;83;922
fumetto;oggetto;1.1;leggi prendi;Fumetto|Comic book|Bande dessinée|Comic|Cómic;;918
quaderno;oggetto;1.1;leggi scrivi;Quaderno|Notebook|Carnet|Notizbuch|Cuaderno;;447
menu;oggetto;1;leggi guarda;Menu|Menu|Menu|Speisekarte|Menú;;923
libreria;oggetto;.8;guarda prendi;Libreria|Bookcase|Bibliothèque|Bücherregal|Estantería;;454
orologio;oggetto;1;guarda ripara;Orologio|Clock|Horloge|Uhr|Reloj;84;410 531 532 893 827
clessidra;oggetto;1.2;guarda riavvolgi;Clessidra|Hourglass|Sablier|Sanduhr|Reloj de arena;;605
vaso;oggetto;.9;guarda annusa;Vaso|Vase|Vase|Vase|Jarrón;85;884
forbici;oggetto;.9;prendi usa;Forbici|Scissors|Ciseaux|Schere|Tijeras;86;
peluche;oggetto;1.3;abbraccia prendi;Orsacchiotto|Teddy bear|Ours en peluche|Teddybär|Osito de peluche;87;851
asciugacapelli;oggetto;.6;usa;Asciugacapelli|Hair dryer|Sèche-cheveux|Föhn|Secador;88;590
spazzolino;oggetto;.6;usa;Spazzolino|Toothbrush|Brosse à dents|Zahnbürste|Cepillo de dientes;89;
polaroid;oggetto;1.5;scatta guarda;Macchina istantanea|Instant camera|Appareil instantané|Sofortbildkamera|Cámara instantánea;;733
fotocamera;oggetto;1.4;scatta guarda;Macchina fotografica|Camera|Appareil photo|Kamera|Cámara;;760 623
proiettore;oggetto;1;accendi guarda;Proiettore|Projector|Projecteur|Projektor|Proyector;;746
chitarra;oggetto;1.4;suona guarda;Chitarra|Guitar|Guitare|Gitarre|Guitarra;;403 547 421
piano;oggetto;1.2;suona guarda;Pianoforte|Piano|Piano|Klavier|Piano;;580 882
violino;oggetto;1.2;suona guarda;Violino|Violin|Violon|Geige|Violín;;487 890
batteria;oggetto;1.1;suona guarda;Tamburo|Drum|Tambour|Trommel|Tambor;;542 643 823
fiato;oggetto;1.1;suona guarda;Strumento a fiato|Wind instrument|Instrument à vent|Blasinstrument|Instrumento de viento;;433 514 559 567 594 684 685 700 777 876
microfono;oggetto;1;parla usa;Microfono|Microphone|Micro|Mikrofon|Micrófono;;651
radio;oggetto;1.2;ascolta accendi;Radio|Radio|Radio|Radio|Radio;;755 849 483 486
cassetta;oggetto;1.2;ascolta riavvolgi;Musicassetta|Cassette|Cassette|Kassette|Casete;;482
altoparlante;oggetto;.9;ascolta;Altoparlante|Speaker|Enceinte|Lautsprecher|Altavoz;;633
lettore;oggetto;1;ascolta usa;Lettore musicale|Music player|Baladeur|Musikplayer|Reproductor;;606
joystick;oggetto;1.2;gioca prendi;Controller|Controller|Manette|Controller|Mando;;614
macchina-da-scrivere;oggetto;1.3;scrivi guarda;Macchina da scrivere|Typewriter|Machine à écrire|Schreibmaschine|Máquina de escribir;;879
penna;oggetto;.8;scrivi prendi;Penna|Pen|Stylo|Stift|Bolígrafo;;419 564 750
pennello;oggetto;1;disegna prendi;Pennello|Paintbrush|Pinceau|Pinsel|Pincel;;697
astuccio;oggetto;.9;apri guarda;Astuccio|Pencil case|Trousse|Mäppchen|Estuche;;710
busta;oggetto;1.2;apri leggi;Lettera|Letter|Lettre|Brief|Carta;;550 624
puzzle;oggetto;1;gioca guarda;Puzzle|Puzzle|Puzzle|Puzzle|Rompecabezas;;612 919
lampada;oggetto;1;accendi spegni;Lampada|Lamp|Lampe|Lampe|Lámpara;;620 847 819
torcia;oggetto;1;accendi prendi;Torcia|Torch|Torche|Fackel|Antorcha;;863
candela;oggetto;1.1;accendi guarda;Candela|Candle|Bougie|Kerze|Vela;;471
zucca;oggetto;1.2;guarda accendi;Zucca intagliata|Jack-o’-lantern|Citrouille sculptée|Kürbislaterne|Calabaza tallada;;608
occhiali;oggetto;1;prendi guarda;Occhiali|Sunglasses|Lunettes|Sonnenbrille|Gafas;;837 838
cappello;oggetto;1;prendi guarda;Cappello|Hat|Chapeau|Hut|Sombrero;;453 516 809
scarpa;oggetto;.9;guarda;Scarpa|Shoe|Chaussure|Schuh|Zapato;;503 515 631 771 775
maglia;oggetto;.7;guarda;Maglia|Sweater|Pull|Pullover|Jersey;;475 611 842
collana;oggetto;1;guarda prendi;Collana|Necklace|Collier|Halskette|Collar;;680
maschera;oggetto;1;guarda prendi;Maschera|Mask|Masque|Maske|Máscara;;644 797
portafoglio;oggetto;.9;apri guarda;Portafoglio|Wallet|Portefeuille|Geldbörse|Cartera;;894
profumo;oggetto;.9;annusa guarda;Profumo|Perfume|Parfum|Parfüm|Perfume;;712
medicine;oggetto;.9;leggi guarda;Flacone|Pill bottle|Flacon|Pillendose|Frasco;;649 721
lente;oggetto;1;esamina usa;Lente|Magnifying glass|Loupe|Lupe|Lupa;;634
bussola;oggetto;1.2;guarda usa;Bussola|Compass|Boussole|Kompass|Brújula;;636
binocolo;oggetto;1.1;guarda usa;Binocolo|Binoculars|Jumelles|Fernglas|Prismáticos;;448
lucchetto;oggetto;1;esamina apri;Lucchetto|Padlock|Cadenas|Vorhängeschloss|Candado;;508 696
cassaforte;oggetto;1.1;apri esamina;Cassaforte|Safe|Coffre-fort|Tresor|Caja fuerte;;772
scatola;oggetto;.9;apri guarda;Scatola|Box|Boîte|Kiste|Caja;;479 493 520 693
cestino;oggetto;.6;guarda apri;Cestino|Trash can|Poubelle|Mülleimer|Papelera;;413
salvadanaio;oggetto;1.1;guarda prendi;Salvadanaio|Piggy bank|Tirelire|Sparschwein|Hucha;;720
attrezzo;oggetto;.9;usa prendi;Attrezzo|Tool|Outil|Werkzeug|Herramienta;;588 597 741 784 785 793 478
secchio;oggetto;.8;prendi guarda;Secchio|Bucket|Seau|Eimer|Cubo;;464
macchina-da-cucire;oggetto;1;usa guarda;Macchina da cucire|Sewing machine|Machine à coudre|Nähmaschine|Máquina de coser;;787
stampante;oggetto;.8;usa guarda;Stampante|Printer|Imprimante|Drucker|Impresora;;714 743
lavatrice;oggetto;.6;apri accendi;Lavatrice|Washing machine|Lave-linge|Waschmaschine|Lavadora;;898 535
ventilatore;oggetto;.8;accendi guarda;Ventilatore|Fan|Ventilateur|Ventilator|Ventilador;;546
cuscino;oggetto;.7;abbraccia guarda;Cuscino|Pillow|Coussin|Kissen|Almohada;;722
coperta;oggetto;.6;guarda;Coperta|Blanket|Couverture|Decke|Manta;;751
armadio;oggetto;.6;apri guarda;Armadio|Wardrobe|Armoire|Schrank|Armario;;494 496 895
porta;oggetto;1;apri bussa;Porta|Door|Porte|Tür|Puerta;;800 878
tenda;oggetto;.6;guarda;Tenda|Curtain|Rideau|Vorhang|Cortina;;795 855 906
cassetta-posta;oggetto;1.1;apri guarda;Cassetta della posta|Mailbox|Boîte aux lettres|Briefkasten|Buzón;;638
altalena;oggetto;1.3;siediti guarda ricorda;Altalena|Swing|Balançoire|Schaukel|Columpio;;844
giostra;oggetto;1.2;sali guarda;Giostra|Carousel|Manège|Karussell|Tiovivo;;477
palloncino;oggetto;1.2;guarda prendi;Mongolfiera|Hot-air balloon|Montgolfière|Heißluftballon|Globo aerostático;;418
bandiera;oggetto;.9;guarda;Bandiera|Flag|Drapeau|Flagge|Bandera;;558
statua;oggetto;1.1;guarda esamina;Totem|Totem|Totem|Totem|Tótem;;864
tenda-campeggio;oggetto;1.2;entra guarda;Tenda da campeggio|Tent|Tente|Zelt|Tienda de campaña;;673
fontana;luogo;1.1;guarda ascolta;Fontana|Fountain|Fontaine|Brunnen|Fuente;;563
faro;luogo;1.6;guarda esplora scatta;Faro|Lighthouse|Phare|Leuchtturm|Faro;;438
molo;luogo;1.2;esplora guarda;Molo|Pier|Jetée|Pier|Muelle;;537 719
ponte;luogo;1.1;guarda esplora;Ponte|Bridge|Pont|Brücke|Puente;;822 840 889
spiaggia;luogo;1.2;esplora ascolta ricorda;Spiaggia|Beach|Plage|Strand|Playa;;979 978 461
lago;luogo;1.2;esplora ascolta ricorda;Lago|Lake|Lac|See|Lago;;976
montagna;luogo;1.2;esplora guarda scatta;Montagna|Mountain|Montagne|Berg|Montaña;;971
scogliera;luogo;1.3;guarda esplora ricorda;Scogliera|Cliff|Falaise|Klippe|Acantilado;;973 977
valle;luogo;1.1;esplora guarda;Valle|Valley|Vallée|Tal|Valle;;980 985
vulcano;luogo;1.1;guarda scatta;Vulcano|Volcano|Volcan|Vulkan|Volcán;;981 975
chiesa;luogo;1.1;entra guarda;Chiesa|Church|Église|Kirche|Iglesia;;443 498 664
castello;luogo;1.2;entra esplora;Castello|Castle|Château|Schloss|Castillo;;484 699
fienile;luogo;1.2;entra esplora;Fienile|Barn|Grange|Scheune|Granero;;426
negozio;luogo;1;entra guarda;Negozio|Shop|Boutique|Geschäft|Tienda;;468 583 789 866 510 861
libreria-negozio;luogo;1.1;entra guarda;Libreria|Bookshop|Librairie|Buchladen|Librería;;455
biblioteca;luogo;1.1;esplora leggi;Biblioteca|Library|Bibliothèque|Bibliothek|Biblioteca;;625
ristorante;luogo;1.1;entra siediti;Ristorante|Restaurant|Restaurant|Restaurant|Restaurante;;763 416
cinema;luogo;1.2;entra guarda;Cinema|Cinema|Cinéma|Kino|Cine;;499
palco;luogo;1.2;sali guarda;Palco|Stage|Scène|Bühne|Escenario;;820
serra;luogo;1.1;entra esplora;Serra|Greenhouse|Serre|Gewächshaus|Invernadero;;581
steccato;luogo;.7;guarda;Steccato|Fence|Clôture|Zaun|Valla;;490 717 913
muro;luogo;.7;guarda;Muro|Wall|Mur|Mauer|Muro;;826
torre;luogo;1.1;guarda sali;Torre dell’acqua|Water tower|Château d’eau|Wasserturm|Depósito de agua;;901
distributore;luogo;1;usa guarda;Distributore di benzina|Gas pump|Pompe à essence|Zapfsäule|Surtidor;;572
macchinetta;oggetto;1;usa guarda;Distributore automatico|Vending machine|Distributeur|Automat|Máquina expendedora;;887
`;

const LINGUE = ['it', 'en', 'fr', 'de', 'es'] as const, VOCI = new Map<string, Cosa>(), COCO = new Map<number, Cosa>(), IMAGENET = new Map<number, Cosa>();
const numeri = (t: string): number[] => t.split(' ').filter(Boolean).flatMap((x) => { const [a, b] = x.split('-').map(Number) as [number, number?]; return b === undefined ? [a] : Array.from({ length: b - a + 1 }, (_, i) => a + i); });
for (const r of TABELLA.trim().split('\n')) {
  const [chiave = '', categoria, peso, azioni = '', nomi = '', coco = '', imagenet = ''] = r.split(';'), n = nomi.split('|');
  const c: Cosa = { chiave, categoria: categoria as CategoriaSoggetto, peso: Number(peso), azioni: azioni.split(' '), nomi: Object.fromEntries(LINGUE.map((l, i) => [l, n[i] ?? n[0] ?? chiave])) as Record<Lingua, string> };
  VOCI.set(chiave, c); for (const i of numeri(coco)) COCO.set(i, c); for (const i of numeri(imagenet)) IMAGENET.set(i, c);
}
/** Tutte le voci, per chiave. */
export const COSE: ReadonlyMap<string, Cosa> = VOCI;
export const daCoco = (classe: number): Cosa | undefined => COCO.get(classe);
export const daImagenet = (classe: number): Cosa | undefined => IMAGENET.get(classe);
/** Una cosa che i modelli non conoscono, ma che la persona ha già chiamato per nome. */
export const QUALUNQUE: Cosa = { chiave: '', categoria: 'oggetto', azioni: ['guarda', 'esamina'], peso: 1, nomi: { it: 'Qualcosa', en: 'Something', fr: 'Quelque chose', de: 'Etwas', es: 'Algo' } };
