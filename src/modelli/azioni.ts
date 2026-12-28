// Dizionario delle azioni contestuali. Sono suggerimenti per comporre le scene, non un elenco di comandi di un gioco preciso.
import type { CategoriaSoggetto, Glifo, Lingua } from '../nucleo/tipi.ts';

export interface VoceAzione {
  chiave: string;
  icona: string;
  categorie: readonly CategoriaSoggetto[];
  testi: Record<Lingua, string>;
}

const TUTTE: readonly CategoriaSoggetto[] = ['persona', 'animale', 'oggetto', 'luogo'];
const v = (chiave: string, icona: string, categorie: readonly CategoriaSoggetto[], it: string, en: string, es: string, fr: string, de: string): VoceAzione => ({ chiave, icona, categorie, testi: { it, en, es, fr, de } });

export const AZIONI: readonly VoceAzione[] = [
  v('guarda', 'occhio', TUTTE, 'Guarda', 'Look', 'Mirar', 'Regarder', 'Ansehen'),
  v('esamina', 'lente', ['oggetto', 'luogo'], 'Esamina', 'Examine', 'Examinar', 'Examiner', 'Untersuchen'),
  v('parla', 'fumetto', ['persona', 'animale'], 'Parla', 'Speak', 'Hablar', 'Parler', 'Sprechen'),
  v('scatta', 'fotocamera', TUTTE, 'Scatta una foto', 'Take a photo', 'Hacer una foto', 'Prendre une photo', 'Foto machen'),
  v('usa', 'mano', ['oggetto'], 'Usa', 'Use', 'Usar', 'Utiliser', 'Benutzen'),
  v('apri', 'porta', ['oggetto', 'luogo'], 'Apri', 'Open', 'Abrir', 'Ouvrir', 'Öffnen'),
  v('chiudi', 'porta', ['oggetto', 'luogo'], 'Chiudi', 'Close', 'Cerrar', 'Fermer', 'Schließen'),
  v('leggi', 'libro', ['oggetto'], 'Leggi', 'Read', 'Leer', 'Lire', 'Lesen'),
  v('raccogli', 'mano', ['oggetto'], 'Raccogli', 'Pick up', 'Recoger', 'Ramasser', 'Aufheben'),
  v('ascolta', 'cuffie', ['persona', 'animale', 'oggetto', 'luogo'], 'Ascolta', 'Listen', 'Escuchar', 'Écouter', 'Zuhören'),
  v('riavvolgi', 'riavvolgi', TUTTE, 'Riavvolgi', 'Rewind', 'Rebobinar', 'Rembobiner', 'Zurückspulen'),
  v('accarezza', 'zampa', ['animale'], 'Accarezza', 'Pet', 'Acariciar', 'Caresser', 'Streicheln'),
  v('nutri', 'ciotola', ['animale'], 'Dagli da mangiare', 'Feed', 'Dar de comer', 'Nourrir', 'Füttern'),
  v('segui', 'orme', ['persona', 'animale'], 'Segui', 'Follow', 'Seguir', 'Suivre', 'Folgen'),
  v('chiama', 'fumetto', ['persona', 'animale'], 'Chiama', 'Call', 'Llamar', 'Appeler', 'Rufen'),
  v('saluta', 'mano', ['persona'], 'Saluta', 'Wave', 'Saludar', 'Saluer', 'Winken'),
  v('abbraccia', 'cuore', ['persona', 'animale'], 'Abbraccia', 'Hug', 'Abrazar', 'Serrer dans ses bras', 'Umarmen'),
  v('complimenti', 'stella', ['persona'], 'Fai un complimento', 'Compliment', 'Hacer un cumplido', 'Complimenter', 'Kompliment machen'),
  v('chiedi', 'domanda', ['persona'], 'Chiedi', 'Ask', 'Preguntar', 'Demander', 'Fragen'),
  v('consola', 'cuore', ['persona'], 'Consola', 'Comfort', 'Consolar', 'Réconforter', 'Trösten'),
  v('aiuta', 'mano', ['persona', 'animale'], 'Aiuta', 'Help', 'Ayudar', 'Aider', 'Helfen'),
  v('prendi', 'mano', ['oggetto'], 'Prendi', 'Take', 'Coger', 'Prendre', 'Nehmen'),
  v('lascia', 'croce', ['oggetto', 'persona', 'luogo'], 'Lascia stare', 'Leave', 'Dejar', 'Laisser', 'Lassen'),
  v('sposta', 'freccia', ['oggetto'], 'Sposta', 'Move', 'Mover', 'Déplacer', 'Verschieben'),
  v('accendi', 'lampadina', ['oggetto'], 'Accendi', 'Turn on', 'Encender', 'Allumer', 'Einschalten'),
  v('spegni', 'lampadina', ['oggetto'], 'Spegni', 'Turn off', 'Apagar', 'Éteindre', 'Ausschalten'),
  v('suona', 'nota', ['oggetto'], 'Suona', 'Play', 'Tocar', 'Jouer', 'Spielen'),
  v('bevi', 'tazza', ['oggetto'], 'Bevi un sorso', 'Drink', 'Beber', 'Boire', 'Trinken'),
  v('assaggia', 'tazza', ['oggetto'], 'Assaggia', 'Taste', 'Probar', 'Goûter', 'Probieren'),
  v('annusa', 'fiore', ['oggetto', 'luogo'], 'Annusa', 'Smell', 'Oler', 'Sentir', 'Riechen'),
  v('siediti', 'sedia', ['luogo', 'oggetto'], 'Siediti', 'Sit', 'Sentarse', "S'asseoir", 'Hinsetzen'),
  v('entra', 'porta', ['luogo'], 'Entra', 'Enter', 'Entrar', 'Entrer', 'Eintreten'),
  v('bussa', 'porta', ['luogo', 'oggetto'], 'Bussa', 'Knock', 'Llamar a la puerta', 'Frapper', 'Klopfen'),
  v('esplora', 'bussola', ['luogo'], 'Esplora', 'Explore', 'Explorar', 'Explorer', 'Erkunden'),
  v('mappa', 'mappa', ['luogo'], 'Apri la mappa', 'Open map', 'Abrir el mapa', 'Ouvrir la carte', 'Karte öffnen'),
  v('ricorda', 'nuvola', TUTTE, 'Ricorda', 'Remember', 'Recordar', 'Se souvenir', 'Erinnern'),
  v('disegna', 'matita', ['oggetto', 'luogo'], 'Disegna', 'Draw', 'Dibujar', 'Dessiner', 'Zeichnen'),
  v('scrivi', 'matita', ['oggetto'], 'Scrivi', 'Write', 'Escribir', 'Écrire', 'Schreiben'),
  v('nasconditi', 'occhio', ['luogo', 'oggetto'], 'Nasconditi', 'Hide', 'Esconderse', 'Se cacher', 'Verstecken'),
  v('aspetta', 'orologio', ['luogo', 'persona'], 'Aspetta', 'Wait', 'Esperar', 'Attendre', 'Warten'),
  v('ripara', 'chiave', ['oggetto'], 'Ripara', 'Fix', 'Reparar', 'Réparer', 'Reparieren'),
  v('sali', 'freccia', ['luogo', 'oggetto'], 'Sali', 'Get on', 'Subir', 'Monter', 'Aufsteigen'),
  v('avviati', 'freccia', ['luogo', 'animale'], 'Avvicinati', 'Get closer', 'Acercarse', "S'approcher", 'Näher kommen'),
  v('gioca', 'joypad', ['oggetto', 'persona', 'animale'], 'Gioca', 'Play', 'Jugar', 'Jouer', 'Spielen'),
];

export const azione = (chiave: string | null): VoceAzione | undefined => AZIONI.find((a) => a.chiave === chiave);
export const testoAzione = (chiave: string, lingua: Lingua): string => azione(chiave)?.testi[lingua] ?? chiave;

/** Le azioni proposte per prime in base al tipo di soggetto. */
export const SUGGERITE: Record<CategoriaSoggetto, readonly string[]> = {
  persona: ['guarda', 'parla', 'scatta', 'complimenti', 'saluta', 'abbraccia', 'chiedi', 'consola'],
  animale: ['guarda', 'accarezza', 'parla', 'scatta', 'nutri', 'segui', 'chiama', 'avviati'],
  oggetto: ['guarda', 'usa', 'prendi', 'esamina', 'leggi', 'apri', 'accendi', 'suona'],
  luogo: ['guarda', 'scatta', 'esplora', 'siediti', 'entra', 'ricorda', 'bussa', 'mappa'],
};

export const NOMI_CATEGORIE: Record<CategoriaSoggetto, string> = { persona: 'Persona', animale: 'Animale', oggetto: 'Oggetto', luogo: 'Luogo' };
export const NOMI_LINGUE: Record<Lingua, string> = { it: 'Italiano', en: 'Inglese', es: 'Spagnolo', fr: 'Francese', de: 'Tedesco' };

const L = (valore: string): Glifo => ({ genere: 'lettera', valore });
/** Tasti di partenza: a croce ogni lettera ha il suo posto, in lista vanno dall'alto in basso. */
export function glifiPer(n: number, aCroce: boolean): Glifo[] {
  if (aCroce) return ([['A'], ['X', 'B'], ['Y', 'X', 'B'], ['Y', 'X', 'B', 'A']][Math.min(n, 4) - 1] ?? []).map(L);
  return ['Y', 'X', 'A', 'B', 'L', 'R', 'LT', 'RT'].slice(0, n).map(L);
}

export const GLIFI: readonly { gruppo: string; glifi: readonly Glifo[] }[] = [
  { gruppo: 'Controller', glifi: ['A', 'B', 'X', 'Y', 'L', 'R', 'LT', 'RT', 'LB', 'RB'].map(L) },
  { gruppo: 'Forme', glifi: ['triangolo', 'quadrato', 'cerchio', 'croce'].map((valore) => ({ genere: 'forma', valore })) },
  { gruppo: 'Frecce', glifi: ['su', 'giu', 'sinistra', 'destra', 'croce'].map((valore) => ({ genere: 'freccia', valore })) },
  { gruppo: 'Mouse', glifi: ['sinistro', 'destro', 'centro', 'muovi'].map((valore) => ({ genere: 'mouse', valore })) },
  { gruppo: 'Tastiera', glifi: ['E', 'F', 'Q', 'R', 'Tab', 'Esc', 'Spazio', 'Maiusc', '1', '2', '3', '4'].map((valore) => ({ genere: 'tasto', valore })) },
  { gruppo: 'Simboli', glifi: ['occhio', 'lente', 'fumetto', 'fotocamera', 'mano', 'porta', 'libro', 'cuffie', 'riavvolgi', 'zampa', 'cuore', 'stella', 'domanda', 'esclamativo', 'nota', 'lampadina', 'orologio', 'croce', 'spunta'].map((valore) => ({ genere: 'icona', valore })) },
];
