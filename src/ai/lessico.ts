// Le parole che l'assistente capisce, in cinque lingue tutte insieme: chi scrive in italiano può dire «outline» o «polaroid» e funziona lo stesso.
// «parol*» vale per ogni parola che comincia così, «due parole» vale come frase. Sono dati, non testi dell'interfaccia: qui non si traduce niente.

/** Le parole di un gruppo, divise da «|». */
const g = (s: string): string => s;

export const LESSICO = {
  // ── Che cosa fare ──
  togli: g('togli*|toglie*|rimuov*|elimin*|cancell*|leva*|senza|nascond*|remove|delete|erase|hide|without|no more|drop the|enlev*|supprim*|retir*|efface*|cache*|sans|entfern*|losch*|ohne|ausblend*|versteck*|quita*|borra*|oculta*|sin'),
  aggiungi: g('aggiung*|mett*|metti*|inserisc*|crea|creami|creane|creare|crear|creates|creating|disegna*|fai|fammi|add|put|insert|create|draw|make|ajout*|mets|insere*|cree|creer|creez|dessin*|fais|hinzu*|fug|fuge|fugt|fugen|setz*|erstell*|zeichne|zeichnen|mach|mache|machen|macht|agreg*|anad*|pon|ponme|ponle|ponlo|ponla|poner|ponga|dibuj*|haz'),
  scegli: g('selezion*|scegli*|ritagli* il|ritagli* la|scontorn*|individu*|select*|pick|cut out|find the|selectionn*|choisi*|detour*|auswahl*|wahl*|markier|markiere|markieren|freistell*|seleccion*|elig*|escog*|recort* el|recort* la'),
  trova: g('trova*|cerca*|mostra*|elenca*|quali|dove|find|search|show|list|which|where|look for|trouve*|cherche*|montre moi|montre les|montre mes|montre tous|montre toutes|montrer|montrez|affiche*|liste|quels|quelles|finde|finden|such die|such das|such den|such alle|such meine|suche|suchen|sucht|zeig|zeige|zeigen|zeigt|welche|busca*|encuentr*|muestra*|ensena*|cuales'),
  apri: g('apri|aprimi|aprila|aprilo|aprire|aprirla|aprirlo|vai|portami|open|go to|take me|ouvre|ouvrir|ouvrez|va a|va au|aller|offne|offnen|geh|gehe|gehen|abre|abreme|abrela|abrelo|abrir|ve a|ir a|llevame'),
  esporta: g('esport*|scarica*|salva come|export*|download*|save as|telecharg*|exportier*|herunterlad*|descarg*'),
  annulla: g('annulla*|torna indietro|disfa*|undo|revert|annule*|defaire|ruckgangig|deshac*|deshaz'),
  organizza: g('organizz*|riordin*|sistem*|metti in ordine|metti ordine|fai ordine|organiz*|organis*|tidy*|sort out|clean up|range|ranger|rangez|mets de l ordre|ordne|ordnen|sortier*|aufraum*|ordena|ordename|ordenar|ordenalo|ordenala|ordenalos|ordenalas|organiza*'),
  suggerisci: g('suggeri*|suggere*|sugiere*|sugier*|propon*|consigli*|scrivi*|scriver*|scrivo|invent|inventa|inventami|inventane|inventare|inventati|invente|inventer|inventez|genera|generami|generane|generare|generar|generate|generates|genere|generer|idea|idee|suggest*|propos*|recommend*|write|generate*|ideas|ecris|ecrire|ecrivez|imagin*|vorschlag*|schlag*|schreib|schreibe|schreiben|schreibt|erfind*|suger*|recomiend*|escrib*'),
  trasforma: g('trasform*|rend*|convert*|fai diventare|diventa*|turn*|transform*|make this|make it|change into|transforme*|fais en|verwandel*|mach* daraus|umwandel*|mach* aus|transform*|conviert*|haz que|vuelve'),
  aiuto: g('aiuto|aiutami|cosa sai fare|che cosa sai fare|cosa puoi fare|help|what can you do|aide|que sais tu faire|que peux tu faire|hilfe|was kannst du|ayuda|que sabes hacer|que puedes hacer'),

  // ── Che cosa ──
  contorno: g('contorn*|outline*|border around|contour*|kontur*|umriss*|umrand*|silhouett*|sagom*|siluet*'),
  /** Chi dice «cerchia» vuole proprio i cerchi, non un contorno qualsiasi. */
  cerchiare: g('cerchia|cerchialo|cerchiala|cerchiami|cerchiare|circle the|circle my|circle it|entoure*|umkreis*|einkreis*|kreis die|kreis den|kreis das|kreise die|kreise den|kreise das|rodea*'),
  evidenzia: g('evidenzi*|destaca*|cerchia|cerchialo|cerchiala|cerchiami|highlight*|circle the|circle my|circle it|entoure*|surlign*|mets en evidence|hervorheb*|hebe|umkreis*|einkreis*|kreis die|kreis den|kreis das|kreise die|kreise den|kreise das|resalta*|rodea*'),
  soggetto: g('soggett*|subject*|sujet*|motiv*|objekt*|sujeto*'),
  sfondo: g('sfond*|background*|arriere plan|fond|hintergrund*|fondo'),
  scena: g('scena|scene|schermata|screenshot|screen|esplorativ*|esplorazione|explor*|ecran|szene*|bildschirm*|spielbildschirm*|spielszene*|spielansicht*|escena*|pantalla*|erkund*'),
  gioco: g('life is strange|videogioc*|videogam*|video game*|gioco|in gioco|game|in game|jeu|jeu video|spiel|videospiel*|spielbildschirm*|spielszene*|spielansicht*|juego|videojuego*'),
  diario: g('diario|quaderno|journal|diary|scrapbook|notebook|carnet|cahier|tagebuch*|notizbuch*|cuaderno'),
  ibrido: g('ibrid*|misto|mista|hybrid*|mixed|mixte*|gemischt*|hibrid*|mixt*'),
  titolo: g('titol*|title*|heading|titre*|titel*|uberschrift*|titulo*'),
  capitolo: g('capitol*|chapter*|chapitre*|kapitel*|capitul*'),
  testo: g('testo|testi|scritta|scritte|scritti|scritto|frase|text|texts|words|writing|texte|texten|textes|phrase*|satz|schrift*|texto|textos|frase*'),
  didascalia: g('didascali*|caption*|legend*|bildunterschrift*|leyenda*|pie de foto'),
  descrizione: g('descri*|description*|beschreib*'),
  dialogo: g('dialog*|battut*|conversazion*|conversation*|dialogue*|line of dialogue|replique*|gesprach*|unterhaltung*|conversacion*|frase de dialogo'),
  sottotitolo: g('sottotitol*|subtitle*|sous titre*|untertitel*|subtitul*'),
  scelta: g('scelta|scelte|bivio|choice*|decision*|choix|entscheidung*|auswahlmoglichkeit*|eleccion*|opciones'),
  adesivo: g('adesiv*|sticker*|disegn*|scarabocch*|element* grafic*|grafic*|asset*|graphic element*|doodle*|autocollant*|dessins|gribouill*|element* graphiq*|aufkleber*|kritzel*|zeichnung*|grafikelement*|pegatin*|dibujo*|garabat*|element* grafico*'),
  interfaccia: g('hud|interfacci*|interface*|oberflache*|interfaz'),
  obiettivo: g('obiettiv*|objective*|goal|objectif*|ziel|aufgabe|objetiv*|mision'),
  spirale: g('spirale|spiral*|rewind icon'),
  salvataggio: g('salvataggi*|saving|save icon|sauvegarde*|speicher*|guardado'),
  messaggio: g('messaggi*|notific*|message*|notification*|nachricht*|benachrichtig*|mensaje*'),
  orario: g('orario|the time|heure|uhrzeit*|datum|hora|fecha'),
  inventario: g('inventari*|inventory|inventaire*|inventar'),
  avviso: g('conseguenz*|consequence*|avra conseguenze|konsequenz*|folgen|consecuencia*'),
  mirino: g('mirino|viewfinder|camera view|viseur|sucher|visor'),
  cornice: g('cornic*|frame*|cadre*|encadr*|rahmen|marco|enmarca*'),
  nome: g('nome|nomi|etichetta con il nome|name|names|label*|nom|noms|namen|nombre|nombres'),
  azioni: g('azion*|tasti|pulsant*|action*|button*|prompt*|bouton*|touches|aktion*|tasten|accion*|botones'),
  effetti: g('effett*|effect*|effet*|effekt*|efecto*'),
  colore: g('colori|regolazion*|filtro|filtri|colors|colours|adjustments|filter*|couleurs|reglages|filtre*|farben|anpassung*|colores|ajustes'),
  tutto: g('tutto|tutti|tutte|everything|all|tout|tous|toutes|alles|alle|todo|todos|todas'),
  stile: g('stil|stile|stili|stils|style*|look|versioni|versione|variant*|version*|varianti|fassung*|estilo*|versiones'),
  palette: g('palett*|colori della foto|colou*rs of the photo|colou*rs from the photo|couleurs de la photo|farbpalett*|farben des fotos|paleta*|colores de la foto'),
  inquadratura: g('inquadratur*|ritaglio miglior*|taglio miglior*|framing|crop|cadrage|recadr*|bildausschnitt*|ausschnitt*|zuschnitt*|encuadr*|recorte'),
  formato: g('formato|proporzion*|format*|aspect ratio|ratio|size|proportion*|seitenverhaltnis*|proporcion*'),
  movimento: g('camera a mano|camera in mano|handheld*|hand held camera|camera a l epaule|camera portee|handkamera|camara en mano|movimento di camera|movimenti di camera|muovi la camera|muovi l inquadratura|camera in movimento|zoom*|carrellat*|panoramic*|avvicina la camera|allontana la camera|avvicinati|allontanati|camera move*|move the camera|camera motion|pan left|pan right|pan up|pan down|slow pan|panning|ken burns|dolly|mouvement de camera|mouvements de camera|bouge la camera|travelling*|panoramique|kamerafahrt*|kamerabewegung*|beweg* die kamera|heranzoom*|herauszoom*|schwenk*|movimiento de camara|movimientos de camara|mueve la camara|barrido'),
  comparire: g('si disegn* da sol*|disegnar* da sol*|disegnat* da sol*|draw* itself|draw themselves|draws itself|se dessine* tout*|zeichne* sich selbst|se dibuja* sol*|una cosa alla volta|uno alla volta|una alla volta|un po alla volta|compai*|compar*|appai*|one at a time|one by one|appear*|une chose a la fois|un par un|une a une|un a la fois|apparai*|nacheinander|eins nach dem anderen|erschein*|einblend*|una cosa a la vez|uno a uno|una a una|de uno en uno|aparec*'),
  coprire: g('senza coprire|non coprire|without covering|don t cover|do not cover|sans couvrir|sans cacher|ohne zu verdecken|ohne zu bedecken|sin tapar|sin cubrir'),
  disponi: g('riordina i testi|sposta le scritte|sposta i testi|riposiziona*|rearrange*|reposition*|repositionn*|neu anordn*|recoloca*'),

  ovunque: g('tutte le scene|tutte le pagine|tutte le foto|ogni scena|ogni pagina|ogni foto|ovunque|tutto il progetto|all scenes|all the scenes|all pages|all the pages|all photos|all the photos|every scene|every page|every photo|everywhere|the whole project|toutes les scenes|toutes les pages|toutes les photos|chaque scene|chaque page|chaque photo|partout|tout le projet|alle szenen|alle seiten|alle fotos|allen szenen|allen seiten|allen fotos|jede szene|jede seite|jedes foto|uberall|das ganze projekt|im ganzen projekt|todas las escenas|todas las paginas|todas las fotos|cada escena|cada pagina|cada foto|en todas partes|todo el proyecto'),

  // ── Da creare ──
  storia: g('storia|storie|racconta*|raccontare|racconto|narra*|story|stories|tell|histoire*|raconte*|geschichte*|erzahl*|historia*|cuent*|contar|contarme|relato'),
  fumetto: g('fumett*|vignetta|vignette|comic*|bande dessinee|bd|manga|comics|vineta*|tebeo*|historieta'),
  nuvoletta: g('nuvoletta|nuvolette|balloon*|speech bubble*|bubble|bubbles|bulle|bulles|phylactere*|sprechblase*|bocadillo*|globo de dialogo|globos de dialogo|globo de texto'),
  storyboard: g('storyboard*'),
  album: g('album*|fotoalbum*|albumes'),
  scrapbook: g('scrapbook*|collage*|pagina di diario|pagina del diario|pagina di quaderno|diary page|journal page|page de journal|page de carnet|tagebuchseite*|pagina de diario|layout da diario|impaginazione da diario'),
  cartolina: g('cartolin*|postcard*|carte postale|cartes postales|postkarte*|postal|postales|tarjeta postal'),
  ricordo: g('memory card|ricordo|ricordi|memory|memories|souvenir*|erinnerung*|recuerdo*'),
  muro: g('muro|parete|bacheca|photo wall|wall|mur|fotowand|wand|pinnwand|pared|corcho'),
  progetto: g('progett*|project*|projet*|projekt*|proyecto*'),
  foto: g('foto|fotos|fotografia|fotografie|fotografias|immagine|immagini|scatto|scatti|photo|photos|photograph*|picture*|image|images|bild|bilder|imagen|imagenes'),
  viaggio: g('viaggi*|vacanz*|gita|trip|journey|travel*|holiday*|vacation*|voyage*|vacances|reise*|urlaub*|ausflug*|viaje*|vacacion*'),
  libreria: g('libreria|library|bibliothe*|biblioteca'),
  collezione: g('collezion*|collection*|sammlung*|coleccion*'),
  giochi: g('gioco|giochi|videogioch*|game|games|jeu|jeux|spiel|spiele|juego|juegos'),
  modello: g('modell*|template*|layout*|impaginazion*|modele*|mise en page|vorlage*|plantilla*|diseno*'),
  salva: g('salva|salvala|salvalo|salvali|salvale|salvami|salvare|salvarla|salvarlo|conserva*|registra|registrala|registralo|registrare|save|keep|store|enregistr*|garde|garder|gardez|sauvegard*|speicher*|sicher|sichere|sichern|guarda|guardar|guardala|guardalo|guardalas|guardalos'),
  inDiario: g('nel diario|nel mio diario|al diario|al mio diario|in the diary|in my diary|to the diary|to my diary|in my journal|to my journal|in the journal|dans le journal|dans mon journal|au journal|a mon journal|ins tagebuch|in mein tagebuch|im tagebuch|en el diario|en mi diario|a mi diario'),
  completato: g('finit*|completat*|finished|completed|beaten|termine|finie*|durchgespielt|abgeschlossen|terminad*|completad*'),
  fisico: g('fisic*|physical|disco|disc|physique|physisch*'),
  digitale: g('digital*|numerique'),
  pagina: g('pagina|pagine|page|pages|seite|seiten|paginas'),
  serie: g('serie|saga|franchise*|series'),
  doppioni: g('doppion*|foto doppi*|doppie foto|immagini doppi*|duplicat*|duplicate*|double photos|doublon*|photo* en double|image* en double|duplikat*|doppelt*|duplicado*|repetid*'),
  inutili: g('inutilizzat*|non usat*|che non uso|non utilizzat*|unused|not used|inutilise*|non utilise*|ungenutzt*|unbenutzt*|sin usar|no usad*'),
  etichette: g('tag|tags|etichett*|taggar*|parole chiave|tagge*|labels|keywords|etiquett*|mots cles|schlagwort*|etiquet*|palabras clave'),
  statistiche: g('statistic*|statistich*|quanti giochi|quante|numeri della|stats|statistics|how many|statistique*|combien|statistik*|wie viele|estadistica*|cuantos|cuantas'),
  riepilogo: g('riepilog*|riassun*|riassum*|retrospettiv*|anno in|recap*|summary|summar*|year in review|resume|recapitul*|retrospective*|jahresruckblick*|ruckblick*|zusammenfass*|resumen*|resum*'),
  anno: g('anno|year|annee|jahr|jahres*|ano'),
  recensione: g('recension*|review*|critique*|avis|rezension*|bewertung*|resena*'),
  scheda: g('scheda|schede|card|cards|entry|entries|spieleintrag*|fiche*|eintrag*|karteikarte*|ficha*'),
  mancano: g('manca*|incomplet*|vuot*|missing|incomplete|empty|manque*|vide|vides|fehlt|fehlen|fehlend*|unvollstandig*|leer|leere|leeren|leerer|leeres|falta*|vacio*'),
  collegati: g('collegat*|legati a|connected|linked|related|lies a|liees a|relies|verknupft*|verbunden*|zugehorig*|vinculad*|relacionad*|enlazad*'),
  impostazioni: g('impostazion*|settings|preferences|parametre*|reglages de l app|einstellung*|ajustes|configuracion'),
  automazioni: g('automazion*|automation*|automatis*|workflow*|automatisierung*|automatizacion*'),
  home: g('home|pagina iniziale|accueil|startseite|inicio'),
  editor: g('editor|editeur'),
  studio: g('studio|estudio'),
  linea: g('linea del tempo|timeline|cronologia|chronologie|zeitleiste|zeitachse|linea de tiempo'),

  // ── Come ──
  alto: g('in alto|sopra|at the top|on top|top|upper|above|en haut|oben|arriba|en lo alto'),
  basso: g('in basso|sotto|at the bottom|bottom|lower|below|en bas|unten|abajo'),
  meno: g('meno|less|fewer|moins|weniger|menos|riduc*|abbass*|reduce*|lower the|reduis*|baiss*|verringer*|reduc*|baja*'),
  poco: g('un po|appena|leggerment*|slightly|a little|a bit|un peu|legerement|leicht|ein bisschen|etwas|un poco|ligeramente'),
  molto: g('molto|tanto|tantissim*|very|a lot|strong*|tres|beaucoup|fort|sehr|viel|stark*|mucho|muy|bastante'),
  automatica: g('fai tutto|fai tu|automatic*|da sola|da solo|riconosci*|do everything|do it all|automaticall*|recogni*|automatique*|tout seul*|reconnai*|automatisch*|von selbst|erkenn*|automatic*|reconoc*'),
  dire: g('dice|dico|dici|rispond*|domanda|says|said|answers|replies|asks|dit|repond|demande|sagt|sage|antwortet|fragt|responde|pregunta'),
  minimale: g('minimal*|essenzial*|semplice|semplici|discret*|sobri*|piccol*|leggero|leggera|subtle|simple|small|discreet|clean|sobre|petit*|leger*|dezent*|schlicht*|einfach*|klein|kleine|kleinen|kleiner|kleines|unauffallig*|sencill*|pequen*|sutil*'),
  completa: g('complet*|ricco|ricca|ricchi|ricche|full|rich|entier*|riche|vollstandig*|komplett*|llena*|entera'),
  cinema: g('cinematografic*|cinema|da film|filmic*|cinematic*|movie*|film look|cinematographique*|filmisch*|kinoreif*|kino|de cine|de pelicula'),
  sottile: g('sottil*|fin|fine|finissim*|thin|mince*|dunn*|fein*|delgad*|fino|fina'),
  spesso: g('spess*|grosso|grossa|grossi|grosse|gross|grossen|grosser|grosses|marcato|marcata|marcati|marcate|thick*|bold|epais*|gros|dick*|fett|grues*'),
  luminoso: g('luminos*|bagliore|alone|brillante|glow*|halo|lumineu*|leuchtend*|schein|brill*|resplandor'),
  gesso: g('gesso|a gesso|chalk*|craie|kreide*|tiza'),
  schizzo: g('schizz*|abbozz*|sketch*|croquis|skizz*|boceto*'),
  tratteggio: g('tratteggi*|dashed|pointill*|gestrichelt*|discontinu*'),
  doppio: g('doppi*|double|doppelt*|doble'),
  sfoca: g('sfoca*|sfuma*|bokeh|blur*|out of focus|flou|floue|flous|floues|flouter|floute|unscharf*|verschwomm*|weichzeichn*|desenfoc*|difumin*|borros*'),
  calda: g('luce calda|colori caldi|piu cald*|calda|caldo|warm*|chaud*|chaleureu*|warme*|calido|calida|calidos|calidas|calidez'),
  fredda: g('luce fredda|colori freddi|piu fredd*|fredd*|cold*|cool*|froid*|kalt*|kuhl*|fria|frio|frios|frias'),
  chiara: g('piu luminos*|piu chiar*|troppo chiar*|troppo luminos*|schiarisc*|brighter|brighten*|lighter|too bright|plus lumineu*|plus clair*|trop clair*|eclairc*|heller|zu hell|aufhell*|mas luminos*|mas clar*|demasiado clar*|aclara*'),
  scura: g('piu scur*|troppo scur*|scurisc*|darker|darken*|too dark|plus sombre*|trop sombre*|assombri*|dunkler|zu dunkel|abdunkel*|mas oscur*|demasiado oscur*|oscurec*'),
  contrasto: g('contrast*|kontrast*'),
  vivi: g('satura|saturi|saturo|sature|saturer|saturat*|saturaz*|saturac*|saturad*|saturier*|colori vivi|vivac*|vivid*|vibrant*|couleurs vives|eclatant*|kraftige farben|lebendig*|sattig*|colores vivos|vivos'),
  grana: g('grana|granulos*|grain*|korn*|kornung|grano'),
  vignetta: g('vignettatura|vignettature|vignettier*|vignetting|vignettage|vineteado'),
  polvere: g('polvere|dust|poussiere*|staub|polvo'),
  graffi: g('graffi*|scratch*|rayure*|kratzer|aranazo*'),
  nebbia: g('nebbi*|foschi*|fog|foggy|mist|haze|brouillard|brume*|nebel*|dunst|niebla|neblina|bruma'),
  luce: g('infiltrazion*|light leak*|fuite* de lumiere|lichtleck*|lichteinfall|fuga* de luz|raggi di luce|raggio di sole'),
  bande: g('bande nere|letterbox*|black bars|bandes noires|schwarze balken|bandas negras'),
  particelle: g('particell*|pulviscolo|particle*|lucciol*|firefl*|particule*|partikel*|gluhwurm*|particula|particulas|luciernaga*'),
  riavvolgi: g('riavvolg*|rewind*|rembobin*|zuruckspul*|rebobin*'),
  striscia: g('luce di pellicola|striscia di luce|fascia di luce|luce rosa|film burn|light strip|band of light|bande de lumiere|lichtstreifen|lichtband|franja de luz|banda de luz'),
  bordo: g('bordo scuro|bordi scuri sfumati|bordo nero sfumato|dark border|soft dark edge*|bord sombre|dunkler rand|borde oscuro'),
  riflesso: g('rifless*|carta lucida|stampa lucida|glossy|glare|reflection*|reflet*|papier brillant|spiegelung*|glanzpapier|hochglanz|reflejo*|papel brillante'),
  pioggia: g('piogg*|rain|pluie|regen|lluvia'),
  lampi: g('lampi|fulmini|saette|lightning|eclairs|blitze|gewitterblitz*|relampagos|rayos'),
  neve: g('neve|nevicata|snow|snowfall|neige|schnee|schneefall|nieve|nevada'),
  datario: g('data della macchina|data arancione|data stampata|data sulla foto|date stamp|datestamp|orange date|date orange|date imprimee|datumsstempel|orangefarbenes datum|fecha naranja|fecha impresa'),
  inMano: g('camera a mano|camera in mano|camera che trema|a mano libera|handheld*|hand held|shaky|camera a l epaule|camera portee|handkamera|aus der hand|camara en mano'),
  linee: g('linee dentro|linee inclinate|righe dentro|a righe|riempi* di linee|riempi* con le linee|contorno di linee|contorno con le linee|sagoma di linee|sagoma con le linee|outline with lines|shape with lines|silhouette with lines|contour de lignes|contour avec des lignes|silhouette de lignes|kontur mit linien|umriss mit linien|contorno con lineas|contorno de lineas|silueta con lineas|silueta de lineas|tratteggi* dentro|hatch*|lines inside|filled with lines|hachur*|rayures dedans|schraffi*|schraffur*|linien innen|rayas dentro|lineas dentro|lineas inclinadas|sombread*'),
  zigzag: g('zig zag|zigzag*|a zig zag|gekritzel*'),
  ciuffi: g('a ciuffi|ciuffi|pelo|peloso|pelosa|furry|fur|tufts|touffes|poils|buschel*|fell|fellig*|mechones|pelaje'),
  tondo: g('un cerchio solo|cerchio solo|un cerchio intorno|un solo cerchio|single circle|one circle|a circle around|un seul cercle|un cercle autour|ein einzelner kreis|ein kreis um|un solo circulo|un circulo alrededor'),
  tanti: g('cerchi|piu cerchi|circles|several circles|cercles|kreise|mehrere kreise|circulos'),
  dettagli: g('dettagli interni|con i dettagli|linee interne|pieghe|inner details|inner lines|with the details|details interieurs|plis|innere details|innenlinien|detalles internos|pliegues'),
  consumata: g('consumat*|rovinat*|macchiat*|vecchia|worn|stained|old|usee|use|tachee|vieille|abgenutzt*|fleckig*|alte|altes|gastad*|manchad*|vieja'),
  pila: g('pila|mazzo|impilat*|stack*|pile|piled|empile*|stapel*|gestapelt*|monton|apilad*'),
  accantoFoto: g('istantanea accanto|istantanea del|istantanea della|istantanea dell|istantanea con|istantanea in un angolo|polaroid accanto|polaroid del|polaroid della|polaroid dell|polaroid con|polaroid in un angolo|primo piano|close up|closeup|polaroid of|polaroid with|polaroid next to|polaroid in the corner|gros plan|polaroid du|polaroid de la|polaroid avec|nahaufnahme|polaroid von|polaroid mit|primer plano|polaroid del|polaroid de la|polaroid con'),
  /** Da sola non dice niente («la luce passa dalla finestra»): conta se si nomina anche un'atmosfera. */
  lucePassa: g('la luce passa|light goes from|light passes from|la lumiere passe|das licht geht vo*|la luz pasa'),
  luceCambia: g('la luce cambia|luce che cambia|cambia la luce|cambi di luce|passa dal giorno|passa dal tramonto|dal tramonto alla notte|dal giorno alla notte|diventa notte|si fa notte|light changes|changing light|the light change*|turns into night|from day to night|from sunset to night|la lumiere change|du jour a la nuit|la nuit tombe|das licht wechselt|licht andert sich|vom tag zur nacht|es wird nacht|la luz cambia|del dia a la noche|se hace de noche'),
  dipinto: g('dipint*|pittur*|pennellat*|painted|painting|painterly|peint*|peinture|gemalt*|gemalde|pintad*|pintura|dipingi*|dipinger*|paint it|paint this|paint the photo|paint my photo|peins|peindre|peignez|malen|pinta la|pintala|grafica del gioco|stile del gioco|come nel gioco|come le foto del gioco|graphics of the game|game s art style|game art style|like in the game|like the game|comme dans le jeu|style du jeu|wie im spiel|stil des spiels|como en el juego|estilo del juego'),
  matita: g('a matita|disegno a matita|pencil*|crayon|bleistift*|a lapiz|lapiz'),
  bianconero: g('bianconero|monochrom*'),

  // ── Ritoccare ciò che c'è, e montare una storia ──
  troppo: g('troppo|troppa|troppi|troppe|too|trop|demasiad*|zu dunkel|zu hell|zu warm|zu kalt|zu bunt|zu stark|zu viel|zu unscharf|zu kornig'),
  ancora: g('ancora|di piu|piu forte|un altro po|more|again|even more|stronger|encore|plus|davantage|plus fort|noch|noch mehr|mehr|starker|mas|otra vez|aun mas|mas fuerte'),
  sposta: g('spost*|muov*|porta|porta*lo|move|moves|moving|mover|moverlo|moverla|shift|deplac*|bouge|bouger|bougez|verschieb*|beweg|bewege|bewegen|mueve*|despla*'),
  ingrandisci: g('ingrandi*|piu grand*|allarga*|bigger|larger|enlarge*|scale up|agrandi*|plus grand*|vergrosser*|grosser*|agrand*|mas grande*'),
  rimpicciolisci: g('rimpiccioli*|piu piccol*|riduci|smaller|shrink|scale down|reduis*|plus petit*|verkleiner*|kleiner*|reduce*|mas pequen*|encog*'),
  cambia: g('cambia*|modific*|modifier|modifie|modify|sostitui*|correggi*|riscriv*|change*|replace*|rename|rewrite|set the|chang*|remplac*|corrig*|corregir|andere|andern|andert|ersetz*|umbenenn*|reemplaz*|sustitu*|renombra*|rinomina*|chiama*'),
  scelto: g('selezionat*|quest* element*|l elemento|elemento scelto|selected|this element|selectionne*|cet element|ausgewahlt*|dieses element|seleccionad*|este elemento'),
  passaggio: g('passagg*|passage*|transizion*|dissolvenz*|transition*|crossfade*|cross fade|fade|fades|fondu*|enchaine*|ubergang*|uberblend*|transicion*|fundid*'),
  dividi: g('divid*|suddivid*|spezza*|split*|divide*|decoup*|divise*|aufteil*|teil*|unterteil*|separa*'),
  inOrdine: g('riordin*|ordina|ordinale|ordinali|ordinami|ordinare|ordinata|ordinate|ordinati|in ordine|metti in ordine|l ordine|sort|sorted|sorting|reorder*|in order|the order|date order|chronological order|trie|trier|triez|dans l ordre|l ordre|sortier*|ordne|ordnen|reihenfolge|ordena|ordename|ordenar|ordenalas|ordenalos|en orden|el orden'),
  scene: g('scene|pagine|foto|scenes|pages|photos|szenen|seiten|fotos|escenas|paginas'),
  perData: g('data|date|scatto|cronologic*|quando|time|taken|chronological*|chronologique*|prise de vue|datum|aufnahme*|chronologisch*|fecha|cronologic*|tomada*'),
  alContrario: g('contrari*|invers*|invert*|rovesci*|revers*|backwards|envers|umgekehrt*|ruckwarts|reves'),
  capitoli: g('capitoli|chapters|chapitres|kapiteln|capitulos'),
  suono: g('suono|suoni|sonoro|sonora|music|musica|musiche|musicale|musicali|musical|canzon*|rumor*|colonna sonora|sottofondo|audio|sound*|song*|soundtrack|noise*|background music|musique*|un son|le son|du son|des sons|les sons|sons|bruit*|chanson*|bande son|ambiance|musik*|ein ton|einen ton|den ton|der ton|tone|tonen|gerausch*|klang*|lied|hintergrundmusik|sonido*|musicas|musicales|cancion*|ruido*|banda sonora'),
  personaggio: g('personaggi*|character*|personnage*|figur|figuren|personaje*'),
  traduci: g('traduc*|translate*|tradui*|ubersetz*'),
  luogo: g('luogo|posto|place|location|lieu|endroit|ort|lugar|sitio'),
  quanto: g('quant*|com e fatt*|descrivi il progetto|how many|how long|combien|quelle est la duree|wie viel*|wie lang*|cuant*'),
  online: g('online|internet|su internet|sul web|wikidata|on the web|en ligne|sur internet|im internet|im netz|en linea|en internet'),
  sinistra: g('a sinistra|sulla sinistra|sinistra|left|a gauche|gauche|links|nach links|a la izquierda|izquierda'),
  destra: g('a destra|sulla destra|destra|right|a droite|droite|rechts|nach rechts|a la derecha|derecha'),
  centro: g('al centro|in mezzo|nel mezzo|center|centre|middle|au centre|au milieu|mitte|in die mitte|al centro|en el centro'),
} as const;
export type Parola = keyof typeof LESSICO;

/** Le atmosfere pronte e i modi di chiamarle. */
export const ATMOSFERE: Readonly<Record<string, string>> = {
  autunno: 'autunn*|autumn*|fall colors|automn*|herbst*|oton*|nostalgi*|malinconi*|melanchol*|melancoli*|wehmut*',
  dipinto: LESSICO.dipinto, dorata: 'ora dorata|dorat*|golden*|tramonto|sunset|heure doree|dore|doree|dores|dorees|coucher de soleil|goldene*|sonnenuntergang*|hora dorada|atardecer',
  blu: 'memorie blu|blu e lontan*|blue memor*|souvenirs bleus|blaue erinnerung*|recuerdos azules', schizzi: 'a matita|disegno a matita|pencil*|crayon|bleistift*|a lapiz|lapiz', sogno: 'sogn*|dream*|reve|reves|reveur*|onirique*|traum*|sueno*|onirico*',
  vintage: 'vintage|retro|analogic*|anni 70|anni settanta|old film|analog*|argentique|altmodisch*|antigu*', tempesta: 'tempest*|temporal*|storm*|orage*|sturm*|gewitter*|tormenta*', notte: 'nott*|night*|nuit*|nacht*|noche*|nocturn*|lunare',
  'camera-oscura': 'camera oscura|darkroom|chambre noire|dunkelkammer|cuarto oscuro|luce rossa', grigio: LESSICO.bianconero, originale: 'originale|colori originali|original*|ursprunglich*',
};

/** I suoni dell'app e i modi di chiederli. Chi chiede solo «una musica» ha la prima. */
export const SUONI_DETTI: readonly (readonly [string, string])[] = [
  ['pioggia', 'piogg*|piov*|rain|rainy|raining|rainfall|pluie|regen|lluvia'], ['vento', 'vento|ventoso|vent|wind|windy|viento'], ['mare', 'mare|onde|spiaggia|sea|waves|ocean*|beach|mer|vagues|plage|meer|wellen|strand|mar|olas|playa'], ['grilli', 'grill*|notte d estate|crickets|summer night|grillon*|nuit d ete|grillen|sommernacht|noche de verano'], ['uccellini', 'uccell*|bosco|foresta|birds|birdsong|forest|woods|oiseau*|foret|vogel*|wald|pajar*|bosque'], ['fuoco', 'fuoco|falo|camino|fire|bonfire|campfire|fireplace|feu|cheminee|feuer|lagerfeuer|kamin|fuego|hoguera|chimenea'], ['vinile', 'vinil*|giradischi|fruscio|vinyl|record player|vinyle|tourne disque|schallplatte*|plattenspieler|tocadiscos'],
  ['battito', 'battit*|cuore|heartbeat|heart|battement*|coeur|herzschlag|herz|latido*|corazon'], ['riavvolgi', 'riavvolg*|rewind*|rembobin*|zuruckspul*|rebobin*'], ['scatto', 'scatto|otturatore|shutter|camera click|declencheur|ausloser|obturador|disparo'], ['pagina', 'pagina girata|pagina che gira|page turn*|page tournee|umblattern|pasar pagina'], ['bussa', 'bussa*|busso|knock*|frapp*|klopf*|llaman|golpes'], ['avviso', 'avviso|campanell*|notification|chime|carillon court|hinweis*|timbre'], ['matita', 'matita|scriv*|pencil|writing|crayon|bleistift|lapiz'],
  ['lanterne', 'carillon|dolc*|sogn*|ninna*|music box|sweet|dream*|lullaby|boite a musique|doux|douce|douces|berceuse|spieluhr|sanft*|traum*|caja de musica|dulce*|sueno*'], ['nebbia', 'ambient*|sospes*|calm*|atmosferic*|rilass*|quiet|calm|peaceful|relaxing|ambiant*|apais*|ruhig*|entspann*|tranquil*|relajante*'], ['attesa', 'tensione|suspense|ansi*|minaccios*|cupa|cupo|tense|dark|scary|angoiss*|sombre|spannung*|spannend*|duster*|tenso|tensa|inquietante*'], ['strada', 'allegr*|viaggio|ritm*|veloce|happy|upbeat|road trip|cheerful|joyeu*|route|frohlich*|unterwegs|alegre*|viaje'], ['coda', 'final*|titoli di coda|emozionant*|epic*|credits|ending|generique|emouvant*|abspann|bewegend*|creditos|emocionant*'], ['ottobre', 'chitarr*|malinconi*|trist*|nostalgi*|lent*|autunn*|guitar*|sad|melanchol*|slow|guitare|melancoli*|gitarre|traurig*|guitarra|music*|musique|musik|canzon*|song|chanson|cancion*|colonna sonora|soundtrack'],
];
/** Le lingue a parole. */
export const LINGUE_DETTE: readonly (readonly [string, string])[] = [['it', 'italian*|italien*'], ['en', 'ingles*|english|anglais*|englisch*'], ['fr', 'frances*|french|francais*|franzosisch*'], ['de', 'tedesc*|german|allemand*|deutsch*|aleman*'], ['es', 'spagnol*|spanish|espagnol*|spanisch*|espanol*']];

/** I colori, con il valore che usa l'app. */
export const COLORI_DETTI: readonly (readonly [string, string])[] = [
  ['bianc*|white|blanc|blanche*|weiss*|weiß*|blanc*|blanco*', '#ffffff'], ['nero|nera|neri|nere|nerissim*|black|noir*|schwarz*|negro|negra|negros|negras', '#10131f'], ['rosso|rossa|rossi|rosse|red|rouge*|rot|rote|roten|roter|rotes|roj*', '#e0474f'], ['arancio|arancione|arancioni|orange*|naranja*', '#ffb98a'], ['giall*|yellow*|jaune*|gelb*|amarill*|oro|gold|dorato', '#f4c95d'],
  ['verde|verdi|verdes|green|vert|verte|verts|vertes|grun|grune|grunen|gruner|grunes', '#7fc58a'], ['azzurr*|celest*|light blue|sky blue|bleu ciel|hellblau*', '#8fb7e8'], ['blu|blue|bleu*|blau*|azul*', '#6f8dff'], ['viola|lill*|lavanda|purple|violet|violets|violett*|lila|morad*|lavender', '#a5a8ff'], ['rosa|rosato|pink|rose|rosad*', '#ff94a4'], ['grigi*|gray|grey|gris*|grau*', '#bac3e0'], ['panna|crema|cream|creme|beige', '#f4efe6'],
];

/** Modi di dire che contengono una «e»: diventano una parola sola prima di dividere la frase. */
export const INTERI: readonly (readonly [RegExp, string])[] = [
  [/\b(?:in )?bianco e nero\b|\bblack and white\b|\b(?:en )?noir et blanc\b|\bschwarz (?:und )?weiss\b|\bschwarzweiss\b|\b(?:en )?blanco y negro\b|\bb w\b/g, ' bianconero '],
  // «Metti il gatto in evidenza», «make the cat stand out»: il verbo è in due pezzi
  [/\b(?:metti|mets|pon) ([^|]*?)\b(?:in evidenza|en evidence|en evidencia)\b/g, 'evidenzia $1'], [/\bmake ([^|]*?)\bstand out\b/g, 'evidenzia $1'],
  [/\b(?:in |al |im |au |en )?(?:primo piano|premier plan|vordergrund|primer plano)\b|\bin (?:the )?foreground\b/g, ' soggetto '],
  [/\bdata e ora\b|\bdate and time\b|\btime and date\b|\bdate et heure\b|\bdatum und uhrzeit\b|\bfecha y hora\b/g, ' orario '], [/\bnome e azioni\b|\bnomi e azioni\b/g, ' nomi azioni '],
];

/** I numeri fino a dieci, a parole. */
export const NUMERI: readonly string[] = ['zero|null|cero', 'uno|una|un|one|une|ein|eine|einen', 'due|two|deux|zwei|dos|paio|coppia', 'tre|three|trois|drei|tres', 'quattro|four|quatre|vier|cuatro', 'cinque|five|cinq|funf|cinco', 'sei|six|sechs|seis', 'sette|seven|sept|sieben|siete', 'otto|eight|huit|acht|ocho', 'nove|nine|neuf|neun|nueve', 'dieci|ten|dix|zehn|diez'];

/** Formati della pagina: parole, rapporto, nome del formato. */
export const FORMATI_DETTI: readonly (readonly [string, number])[] = [
  ['quadrat*|square|carre|carree|carres|carrees|cuadrad*', 1], ['storie 9 16|stories|reel*|shorts|tiktok|per le storie|storie instagram', 9 / 16], ['verticale|verticali|portrait|in piedi|vertical|hochformat*|hochkant', 4 / 5], ['panoramic*|ultrawide|cinemascope|panorama', 21 / 9], ['orizzontal*|landscape|widescreen|paysage|querformat*|horizontal*|apaisad*', 16 / 9],
];

/** Un'atmosfera a parole → che cosa cercare tra i disegni e le parole scritte a mano (etichette dei disegni, in italiano). */
export const UMORI: readonly (readonly [string, string])[] = [
  ['nostalg*|malinconi*|melanchol*|melancoli*|wehmut*|sehnsucht*|ricord*|passato|past|passe|vergangen*|pasado|vintage|retro|antico|antica|antichi|antiche', 'istantanea cassetta giradischi rullino pellicola lettera soffietto radio clessidra foglia bicicletta altalena quaderno finestra panchina rondine piuma'],
  ['autunn*|autumn*|fall|automn*|herbst*|oton*', 'foglia ramo fungo pioggia ombrello tazza pino felpa volpe nuvola goccia candela libro'],
  ['invern*|winter*|hiver*|inviern*|neve|snow|neige|schnee|nieve|natal*|christmas|noel|weihnacht*|navidad', 'fiocco tazza candela lanterna pino regalo cappello felpa'],
  ['estat*|estiv*|summer*|ete|sommer*|veran*', 'sole ghiacciolo conchiglia onda occhiali barattolo mongolfiera aquilone tenda skateboard'], ['primaver*|spring|printemps|fruhling*', 'fiore ape coccinella farfalla arcobaleno rondine aquilone uccello'],
  ['mare|marin*|spiaggia|sea|beach|ocean*|mer|plage|meer|strand|mar|playa', 'onda faro barca ancora conchiglia gabbiani balena medusa pesce sole ghiacciolo'], ['bosco|foresta|natura|woods|forest|nature|foret|nature|wald|natur|bosque|naturaleza', 'pino albero fungo volpe cervo foglia ramo gufo coniglio falo tenda orme montagna'],
  ['nott*|stell*|night*|star*|nuit|etoile*|nacht*|stern*|noche|estrella*|cielo|sky|ciel|himmel', 'luna stella costellazione stella-cadente pianeta gufo lanterna falo candela luccichii'], ['viaggi*|avventur*|trip|travel*|adventur*|voyage*|aventur*|reise*|abenteuer*|viaj*', 'mappa bussola valigia zaino furgone aereo strada binari cartello tenda segnaposto mongolfiera barca bicicletta biglietto'],
  ['music*|canzon*|concert*|song*|chanson*|musique|musik*|lied*|cancion*', 'nota cassetta cuffie chitarra giradischi disco radio spartito suono biglietto'], ['amor*|amicizi*|romantic*|love|friend*|amour*|amitie*|liebe*|freund*|amistad*', 'cuore cuoricini labbra amici mano lettera infinito fiore'],
  ['festa|complean*|allegr*|party|birthday|happy|joyeu*|fete|anniversaire|feier|geburtstag*|frohlich*|fiesta|cumplean*|alegr*', 'palloncino coriandoli tendina regalo candela ruota corona sorriso ghirigoro pizza ciambella'], ['scuola|studi*|school|study|ecole|schule|escuela', 'zaino quaderno matita libro calendario tris lista occhiali pennarello graffetta'],
  ['magi*|mister*|sogn*|magic*|mystery|dream*|reve|reves|traum*|geheimnis*|suen*', 'spirale luccichii cristallo farfalla occhi-chiusi luna clessidra chiave pianeta stella-cadente porta'], ['paur*|triste*|sad|scary|scared|peur|traurig*|angst|miedo', 'triste pioggia goccia tornado fulmine groviglio ombrello macchia occhi-chiusi'],
  ['fotograf*|photograph*|camera|appareil|kamera|camara', 'fotocamera istantanea rullino pellicola soffietto cinepresa occhio cornice angoli puntina'], ['gioc*|videogioc*|game*|gaming|jeu|jeux|spiel*|juego*', 'joypad televisore dado puzzle tris stella corona fulmine'],
  ['citta|urban*|city|ville|stadt*|ciudad', 'palazzi strada skateboard cartello semaforo furgone bicicletta panchina telefono'],
];
/** Il passaggio tra due scene, come lo si dice. */
export const PASSAGGI_DETTI: readonly (readonly [string, string])[] = [['taglio|taglio netto|cut|cuts|coupe franche|coupe*|harte* schnitt*|schnitt*|corte*|nessuno|nessuna', 'taglio'], [LESSICO.riavvolgi, 'riavvolgi'], ['nero|nera|neri|nere|black|noir*|schwarz*|negro|negra', 'nero'], ['bianc*|white|blanc*|weiss*|blanco*', 'bianco'], ['scorr*|scivol*|slid*|gliss*|schieb*|desliz*', 'scorri'], ['dissolvenz*|crossfade*|cross fade|fade|fades|fondu*|uberblend*|fundid*', 'dissolvenza']];
/** Modi di dire che servono in un punto solo; «comuni» sono parole di tutti i giorni, mai errori di battitura di altre. */
export const FRASI = {
  comuni: 'questo questa queste questi quello quella della delle dello degli nella nelle sulla sulle dalla dopo prima perche quando come sono anche tutto tutti molto poco these those there their with from into about after before should would could please this that avec dans pour cette leurs aber oder nicht wenn dass diese dieser dieses einen einem einer estos estas este esta para pero como cuando',
  /** Parole che accompagnano un nome senza cambiarlo. */
  servizio: 'il|lo|la|i|gli|le|l|un|uno|una|dei|degli|delle|del|della|dello|dell|po|qualche|alcuni|alcune|altro|altra|altri|altre|di|a|al|allo|alla|ai|agli|alle|all|e|in|con|the|an|some|another|of|to|at|on|and|with|les|des|du|de|une|d|aux|au|et|avec|der|die|das|den|dem|ein|eine|einen|einem|einer|noch|um|aus|hin|und|mit|el|los|las|unos|unas|en|y|por|per favore|please|piccol*|grand*|big|small|large|little|petit*|klein|kleine*|pequen*',
  /** Quanto grande: da solo non dice che cosa fare. */
  misure: 'grande|grandi|piu grande|enorme|piccolo|piccola|piccoli|piccole|big|bigger|large|huge|small|grand|grande|gros|petit|petite|gross|klein|kleine*|grandes|pequen*',
  /** «Una cosa», «il soggetto principale»: non è il nome di niente. */
  generiche: 'cosa|cose|qualcosa|elemento|elementi|principale|main|thing|things|something|anything|chose|choses|quelque|principal|principale|haupt*|ding|dinge|etwas|algo|cosas|foto|fotografia|photo|bild|scena|scene|quello|quella|questo|questa|this|that|dal|dalla|nella|nel|dans|aus|from|para|per|fronte|piano|primo',
  /** Aggiungere, e non far nascere: «aggiungi una scena» non è «crea la scena». */
  inPiu: 'aggiung*|inserisc*|add|insert|ajout*|inserer|inserez|hinzu*|fug|fuge|anad*|agreg*',
  mezzo: 'mezzo secondo|half a second|une demi seconde|eine halbe sekunde|halbe sekunde|medio segundo',
  accanto: 'che indica|che punta|pointing to|pointing at|on the|on my|on|qui pointe|qui montre|auf|que apunta|que senala|intorno|attorno|vicino|accanto|di fianco|a fianco|di lato|verso|sopra|sotto|sul|sullo|sulla|sui|sugli|sulle|su|davanti|dietro|addosso|in testa|sulla testa|around|near|next to|beside|toward|towards|on top of|over|above|below|under|behind|in front of|on the head of|autour|pres|a cote|vers|sur|au dessus|sous|derriere|devant|um|neben|uber|unter|hinter|vor|bei|in richtung|junto|cerca|al lado|alrededor|hacia|sobre|encima|debajo|detras',
  qui: 'questa scena|questa pagina|questa foto|this scene|this page|this photo|cette scene|cette page|cette photo|diese szene|diese seite|dieses foto|dieser szene|esta escena|esta pagina|esta foto',
  note: 'not* musical*|musical note*|music note*|note* de musique|musiknote*',
  piano: 'piano|bass*|in sottofondo|soft*|quiet*|doucement|leise*|suave*',
  tra: 'tra le|tra una|fra le|between|entre|zwischen',
} as const;
