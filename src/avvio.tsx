// Prepara preferenze, caratteri e archivio, poi mostra l'app. Parte da main.tsx, quando la lingua è già scelta.
import { createRoot } from 'react-dom/client';
import { ascolta } from './dati/db.ts';
import { linguaApp } from './nucleo/lingue.ts';
import { ascoltaErrori, nelReport, rigaApp } from './servizi/diagnostica.ts';
import { App } from './ui/App.tsx';
import { ditaLibere } from './ui/gesti.ts';
import { caricaLibreria, caricaPreferenze, preferenze } from './ui/usa.ts';

ascoltaErrori(); ditaLibere();
nelReport(() => { const { acceso, motore } = preferenze().assistente; return rigaApp(linguaApp(), acceso, motore); });
const radice = createRoot(document.getElementById('radice')!);
void Promise.all([caricaPreferenze(), caricaLibreria()]).finally(() => { radice.render(<App />); ascolta((e) => { if (e === 'libreria') void caricaLibreria(); }); });
