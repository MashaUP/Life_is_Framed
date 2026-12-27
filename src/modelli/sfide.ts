// Spunti creativi. Nessuna scadenza, nessuna serie da mantenere: si fanno quando se ne ha voglia, o mai.
export interface Spunto { id: string; titolo: string; descrizione: string; icona: string; /** Modello da cui partire. */ modello?: string; /** Oppure un'altra area dell'app. */ vai?: string; /** Quello che si può contare da solo, guardando la linea del tempo. */ conta?: 'giorni' | 'mesi' }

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
  { id: 'foto-al-giorno', titolo: 'Una foto al giorno', descrizione: 'Sette giorni di fila, ogni volta una foto in un ricordo o in una pagina di diario. Anche brutta.', icona: 'fotocamera', vai: '/diario/linea', conta: 'giorni' },
  { id: 'ogni-mese', titolo: 'Un ricordo per ogni mese', descrizione: 'Dodici mesi, almeno un ricordo ciascuno. Vale anche scriverli adesso, ripensandoci.', icona: 'orologio', vai: '/diario/linea', conta: 'mesi' },
  { id: 'cinque-foto', titolo: 'Un viaggio in cinque foto', descrizione: 'La partenza, la strada, l’arrivo, qualcosa che hai mangiato, il ritorno. Il resto si immagina.', icona: 'mappa', modello: 'storia-vuota' },
  { id: 'film', titolo: 'Il film che non esiste', descrizione: 'Bande nere, luce giusta e una battuta sola, che faccia venire voglia di sapere il resto.', icona: 'cinepresa', modello: 'cinema' },
  { id: 'album-gioco', titolo: 'L’album di un gioco', descrizione: 'Le tue schermate, le foto di quando ci giocavi, due righe su chi c’era.', icona: 'dado', modello: 'album' },
  { id: 'fine-anno', titolo: 'Le tue scelte di quest’anno', descrizione: 'Una sotto l’altra, come alla fine di un capitolo. Con le croci, se servono.', icona: 'spunta', modello: 'capitolo-fine' },
  { id: 'a-voce', titolo: 'Raccontala a voce', descrizione: 'Una storia di poche scene con la tua voce sopra. Si registra nel Montaggio, mentre la guardi.', icona: 'cuffie', modello: 'storia-breve' },
  { id: 'notte', titolo: 'Notte americana', descrizione: 'Una foto di giorno, trasformata in notte. Aggiungi una luce accesa da qualche parte.', icona: 'luna', modello: 'incontro' },
];

/** A che punto si è, guardando solo i ricordi con una data scritta a mano. I giorni sono la serie più lunga dell'ultimo mese; i mesi, quelli dell'anno in cui ce ne sono di più: a gennaio non si ricomincia da zero. */
export function aChePunto(conta: 'giorni' | 'mesi', linea: readonly { data: string; stimata: boolean; foto: readonly string[] }[], oggi: string): { fatti: number; su: number } {
  const veri = linea.filter((x) => !x.stimata && x.data <= oggi);
  if (conta === 'mesi') { const anni = new Map<string, number>(); for (const m of new Set(veri.filter((x) => x.data.length >= 7).map((x) => x.data.slice(0, 7)))) anni.set(m.slice(0, 4), (anni.get(m.slice(0, 4)) ?? 0) + 1); return { fatti: Math.max(0, ...anni.values()), su: 12 }; }
  const giorni = new Set(veri.filter((x) => x.foto.length && x.data.length === 10).map((x) => Math.round(Date.parse(`${x.data}T00:00:00Z`) / 86_400_000))), fine = Math.round(Date.parse(`${oggi}T00:00:00Z`) / 86_400_000); let meglio = 0, ora = 0;
  for (let g = fine - 30; g <= fine; g++) { ora = giorni.has(g) ? ora + 1 : 0; meglio = Math.max(meglio, ora); } return { fatti: Math.min(7, meglio), su: 7 };
}
