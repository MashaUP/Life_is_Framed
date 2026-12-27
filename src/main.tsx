// Punto di partenza: prepara preferenze, caratteri e archivio, poi mostra l'app.
import './stile/font.css';
import './stile/base.css';
import './stile/guscio.css';
import './stile/pezzi.css';
import { createRoot } from 'react-dom/client';
import { ascoltaErrori } from './servizi/diagnostica.ts';
import { App } from './ui/App.tsx';
import { caricaLibreria, caricaPreferenze } from './ui/usa.ts';

ascoltaErrori();
const radice = createRoot(document.getElementById('radice')!);
void Promise.all([caricaPreferenze(), caricaLibreria()]).finally(() => radice.render(<App />));
