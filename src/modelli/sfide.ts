// Spunti creativi. Nessuna scadenza, nessuna serie da mantenere: si fanno quando se ne ha voglia, o mai.
export interface Spunto { id: string; titolo: string; descrizione: string; icona: string; /** Modello da cui partire. */ modello?: string; /** Oppure un'altra area dell'app. */ vai?: string }

export const SFIDE: readonly Spunto[] = [
  { id: 'ora-dorata', titolo: 'Rincorri l’ora dorata', descrizione: 'Scatta quando il sole è basso e porta la luce ancora più in là con l’atmosfera «Ora dorata».', icona: 'sole', modello: 'cinema' },
  { id: 'esplora-stanza', titolo: 'Una stanza da esplorare', descrizione: 'Fotografa la tua camera e dai un nome e un’azione ad almeno quattro oggetti.', icona: 'lente', modello: 'esplora' },
  { id: 'dialogo', titolo: 'Due parole', descrizione: 'Una scena con due persone e quattro battute. L’ultima deve cambiare il senso delle prime.', icona: 'fumetto', modello: 'conversazione' },
  { id: 'pagina-diario', titolo: 'Una pagina disordinata', descrizione: 'Tre foto, del nastro, uno scarabocchio e una frase che non hai mai detto ad alta voce.', icona: 'quaderno', modello: 'scrapbook' },
  { id: 'prima-dopo', titolo: 'Lo stesso posto, anni dopo', descrizione: 'Ritrova una vecchia foto e rifalla oggi, dallo stesso punto.', icona: 'riavvolgi', modello: 'confronto-riavvolgi' },
  { id: 'gruppo', titolo: 'Tutti nella stessa foto', descrizione: 'Almeno tre soggetti, ognuno con il suo contorno. Uno di loro non deve essere una persona.', icona: 'amici', modello: 'esplora' },
  { id: 'capitolo', titolo: 'Titoli di testa', descrizione: 'Se la tua settimana fosse un capitolo, come si chiamerebbe?', icona: 'ciak', modello: 'capitolo-cinema' },
  { id: 'scelta', titolo: 'Il bivio', descrizione: 'Racconta una scelta che hai fatto davvero. E quella che non hai fatto.', icona: 'domanda', modello: 'scelta' },
  { id: 'fumetto', titolo: 'Quattro vignette', descrizione: 'Una storia minuscola: comincia, si complica, si rompe, finisce.', icona: 'ghirigoro', modello: 'fumetto-4' },
  { id: 'gatto', titolo: 'Intervista a un animale', descrizione: 'Lui parla, tu scrivi i sottotitoli.', icona: 'zampa', modello: 'dialogo' },
  { id: 'oggetto', titolo: 'L’oggetto che resta', descrizione: 'Una cosa piccola che conservi da anni. Nella descrizione, scrivi perché.', icona: 'chiave', modello: 'incontro' },
  { id: 'cartolina', titolo: 'Cartolina a chi sarai', descrizione: 'Una foto di oggi e due righe per te, tra dieci anni.', icona: 'lettera', modello: 'cartolina' },
  { id: 'muro', titolo: 'Il muro dell’estate', descrizione: 'Riempi una parete con le foto di una sola stagione.', icona: 'istantanea', modello: 'muro-parete' },
  { id: 'gioco', titolo: 'La prima volta che hai giocato', descrizione: 'Scrivi dov’eri e con chi, quando hai iniziato il tuo gioco preferito.', icona: 'joypad', vai: '/diario/giochi' },
  { id: 'notte', titolo: 'Notte americana', descrizione: 'Una foto di giorno, trasformata in notte. Aggiungi una luce accesa da qualche parte.', icona: 'luna', modello: 'incontro' },
];
