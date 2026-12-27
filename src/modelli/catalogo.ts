// Catalogo di partenza: la serie Life is Strange. Solo fatti pubblici (titoli, date, piattaforme); le descrizioni sono scritte da noi,
// le copertine le mette chi usa l'app. Fonti e data del controllo in docs/RIFERIMENTI.md.
import type { TipoVoce } from '../dati/tipi-dati.ts';
import { t as tt } from '../nucleo/lingue.ts';

/** Aumenta quando si aggiungono voci: chi ha già l'app riceve solo quelle nuove. */
export const VERSIONE_CATALOGO = 1;

export interface VoceCatalogo {
  chiave: string; titolo: string; tipo: TipoVoce; madre?: string; uscita: string; sviluppatore: string; piattaforme: readonly string[]; descrizione: string;
  /** Versione del catalogo in cui la voce è comparsa (1 se manca). */ dal?: number;
}

export const FRANCHISE_BASE = {
  chiave: 'lis', nome: 'Life is Strange', colore: '#8fa2ff',
  descrizione: 'Avventure narrative in cui le scelte contano e un potere insolito cambia la vita di ragazzi comuni. Pubblicate da Square Enix dal 2015.',
};

const ORIGINALI = ['PC', 'PlayStation 3', 'PlayStation 4', 'Xbox 360', 'Xbox One', 'macOS', 'Linux', 'iOS', 'Android'];

export const CATALOGO: readonly VoceCatalogo[] = [
  { chiave: 'lis1', titolo: 'Life is Strange', tipo: 'principale', uscita: '2015-01-30', sviluppatore: 'Dontnod Entertainment', piattaforme: ORIGINALI, descrizione: 'Una studentessa di fotografia scopre di poter riavvolgere il tempo e ritrova la migliore amica d’infanzia. Cinque episodi, usciti tra gennaio e ottobre 2015.' },
  { chiave: 'bts', titolo: 'Life is Strange: Before the Storm', tipo: 'prequel', uscita: '2017-08-31', sviluppatore: 'Deck Nine', piattaforme: ['PC', 'PlayStation 4', 'Xbox One', 'macOS', 'Linux', 'iOS', 'Android'], descrizione: 'Tre episodi ambientati tre anni prima del primo gioco: un’amicizia nata per caso cambia tutto.' },
  { chiave: 'farewell', titolo: 'Farewell', tipo: 'espansione', madre: 'bts', uscita: '2018-03-06', sviluppatore: 'Deck Nine', piattaforme: ['PC', 'PlayStation 4', 'Xbox One'], descrizione: 'Episodio bonus di Before the Storm: un ultimo pomeriggio insieme prima di una partenza. Fa parte della Deluxe Edition.' },
  { chiave: 'spirit', titolo: 'The Awesome Adventures of Captain Spirit', tipo: 'spinoff', uscita: '2018-06-25', sviluppatore: 'Dontnod Entertainment', piattaforme: ['PC', 'PlayStation 4', 'Xbox One'], descrizione: 'Breve avventura gratuita: un sabato mattina visto con la fantasia di un bambino. Fa da ponte verso Life is Strange 2.' },
  { chiave: 'lis2', titolo: 'Life is Strange 2', tipo: 'principale', uscita: '2018-09-27', sviluppatore: 'Dontnod Entertainment', piattaforme: ['PC', 'PlayStation 4', 'Xbox One', 'macOS', 'Linux', 'Nintendo Switch'], descrizione: 'Due fratelli in fuga lungo la costa ovest degli Stati Uniti. Cinque episodi, usciti tra settembre 2018 e dicembre 2019; su Switch dal 2023.' },
  { chiave: 'truecolors', titolo: 'Life is Strange: True Colors', tipo: 'principale', uscita: '2021-09-10', sviluppatore: 'Deck Nine', piattaforme: ['PC', 'PlayStation 4', 'PlayStation 5', 'Xbox One', 'Xbox Series X|S', 'Stadia', 'Nintendo Switch'], descrizione: 'In una cittadina di montagna, una ragazza che vede le emozioni degli altri cerca la verità su una perdita. Su Switch da dicembre 2021.' },
  { chiave: 'wavelengths', titolo: 'Wavelengths', tipo: 'espansione', madre: 'truecolors', uscita: '2021-09-30', sviluppatore: 'Deck Nine', piattaforme: ['PC', 'PlayStation 4', 'PlayStation 5', 'Xbox One', 'Xbox Series X|S', 'Nintendo Switch'], descrizione: 'Un anno dietro il microfono di una radio locale, prima dei fatti di True Colors. Fa parte della Deluxe Edition.' },
  { chiave: 'remastered', titolo: 'Life is Strange Remastered Collection', tipo: 'raccolta', uscita: '2022-02-01', sviluppatore: 'Deck Nine', piattaforme: ['PC', 'PlayStation 4', 'Xbox One', 'Stadia', 'Nintendo Switch'], descrizione: 'Il primo gioco e Before the Storm con grafica e animazioni rifatte. Su Switch è uscita il 27 settembre 2022 con il nome Arcadia Bay Collection.' },
  { chiave: 'doubleexposure', titolo: 'Life is Strange: Double Exposure', tipo: 'principale', uscita: '2024-10-29', sviluppatore: 'Deck Nine', piattaforme: ['PC', 'PlayStation 5', 'Xbox Series X|S', 'Nintendo Switch'], descrizione: 'La fotografa del primo gioco, ormai adulta, si muove tra due linee temporali per risolvere un omicidio. Su Switch dal 19 novembre 2024.' },
  { chiave: 'reunion', titolo: 'Life is Strange: Reunion', tipo: 'principale', uscita: '2026-03-26', sviluppatore: 'Deck Nine', piattaforme: ['PC', 'PlayStation 5', 'Xbox Series X|S'], descrizione: 'Seguito di Double Exposure: due protagoniste storiche si ritrovano per chiudere la loro storia.' },
];

export const PIATTAFORME: readonly string[] = ['PC', 'PlayStation 5', 'PlayStation 4', 'PlayStation 3', 'Xbox Series X|S', 'Xbox One', 'Xbox 360', 'Nintendo Switch 2', 'Nintendo Switch', 'Steam Deck', 'macOS', 'Linux', 'iOS', 'Android', 'Stadia', 'Altro'];
export const NEGOZI: readonly string[] = ['Steam', 'PlayStation Store', 'Xbox Store', 'Nintendo eShop', 'Epic Games Store', 'GOG', 'Humble Bundle', 'Amazon', 'GameStop', tt('Usato'), tt('Regalo')];
export const EDIZIONI: readonly string[] = ['Standard', 'Deluxe', 'Ultimate', 'Collector’s', 'Limited', 'Complete Season', 'Remastered'];
