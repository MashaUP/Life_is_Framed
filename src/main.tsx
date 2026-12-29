// Punto di partenza: gli stili, poi la lingua, poi tutto il resto. L'ordine conta: i cataloghi (modelli, pezzi, sfide) si traducono mentre si caricano.
import './stile/font.css';
import './stile/base.css';
import './stile/guscio.css';
import './stile/pezzi.css';
import './stile/aspetti.css';
import { avviaLingua } from './servizi/lingua.ts';

void avviaLingua().then(() => import('./avvio.tsx'));
