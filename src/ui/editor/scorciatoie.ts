// Scorciatoie da tastiera, tutte modificabili da Impostazioni › Scorciatoie.
import { useEffect } from 'react';
import { cambia, muovi, raggruppa, riordina, separaGruppo } from '../../modelli/operazioni.ts';
import { eApple } from '../../servizi/piattaforma.ts';
import { cambiaPreferenze, preferenze, useStabile } from '../usa.ts';
import { DI_MASCHERA, Editore, type Strumento } from './stato.ts';
import { copia as copiaStile } from './Stile.tsx';
import { t as tt } from '../../nucleo/lingue.ts';

export interface Comando { id: string; nome: string; gruppo: 'Modifica' | 'Strumenti' | 'Vista' | 'Elementi'; tasti: string; fai: (ed: Editore, x: Esterni) => void }
/** Ciò che la tastiera può chiedere all'interfaccia dell'editor. */
export interface Esterni { esporta: () => void; anteprima: () => void; incollaStile: () => void; aiuto: () => void }

const s = (id: Strumento, nome: string, tasti: string): Comando => ({ id: `strumento-${id}`, nome, gruppo: 'Strumenti', tasti, fai: (ed) => { ed.usa(ed.stato.strumento === id && id !== 'seleziona' ? 'seleziona' : id); if (DI_MASCHERA.has(id) && !ed.telefono) ed.apri('soggetti', true); } });
export const COMANDI: readonly Comando[] = [
  { id: 'annulla', nome: tt('Annulla¦passo'), gruppo: 'Modifica', tasti: 'Ctrl+Z', fai: (ed) => ed.annulla() },
  { id: 'ripeti', nome: 'Ripeti', gruppo: 'Modifica', tasti: 'Ctrl+Shift+Z', fai: (ed) => ed.ripeti() },
  { id: 'copia', nome: 'Copia', gruppo: 'Modifica', tasti: 'Ctrl+C', fai: (ed) => ed.copia() },
  { id: 'taglia', nome: 'Taglia', gruppo: 'Modifica', tasti: 'Ctrl+X', fai: (ed) => ed.copia(true) },
  { id: 'duplica', nome: 'Duplica', gruppo: 'Modifica', tasti: 'Ctrl+D', fai: (ed) => ed.duplica() },
  { id: 'copia-stile', nome: 'Copia lo stile', gruppo: 'Modifica', tasti: 'Ctrl+Alt+C', fai: (ed) => copiaStile(ed) },
  { id: 'incolla-stile', nome: 'Incolla lo stile', gruppo: 'Modifica', tasti: 'Ctrl+Alt+V', fai: (_, x) => x.incollaStile() },
  { id: 'tutto', nome: 'Seleziona tutto', gruppo: 'Modifica', tasti: 'Ctrl+A', fai: (ed) => ed.scegli(ed.pagina.elementi.filter((e) => e.visibile && !e.bloccato && e.tipo !== 'soggetto' && e.tipo !== 'overlay').map((e) => e.id)) },
  { id: 'elimina', nome: 'Elimina', gruppo: 'Modifica', tasti: 'Delete', fai: (ed) => ed.elimina() },
  { id: 'salva', nome: 'Salva subito', gruppo: 'Modifica', tasti: 'Ctrl+S', fai: (ed) => void ed.salva() },
  { id: 'esporta', nome: 'Esporta', gruppo: 'Modifica', tasti: 'Ctrl+E', fai: (_, x) => x.esporta() },
  s('seleziona', 'Seleziona e sposta', 'V'), s('mano', 'Sposta la vista', 'H'), s('guidata', 'Selezione guidata', 'S'), s('pennello', 'Pennello', 'B'), s('gomma', 'Gomma', 'E'), s('lazo', 'Lazo', 'L'), s('magnetico', 'Lazo magnetico', 'M'), s('poligono', 'Poligono', 'P'), s('punti', 'Punti del bordo', 'N'), s('bacchetta', 'Bacchetta', 'W'), s('cerchia', 'Cerchia una cosa', 'Q'), s('ritaglia', 'Ritaglia la foto', 'C'),
  { id: 'strumento-disegna', nome: 'Disegna', gruppo: 'Strumenti', tasti: 'D', fai: (ed) => ed.apri('disegna', true) },
  { id: 'piu-piccolo', nome: 'Pennello più piccolo', gruppo: 'Strumenti', tasti: '[', fai: (ed) => grandezza(ed, 0.85) },
  { id: 'piu-grande', nome: 'Pennello più grande', gruppo: 'Strumenti', tasti: ']', fai: (ed) => grandezza(ed, 1.18) },
  { id: 'davanti', nome: 'Porta avanti', gruppo: 'Elementi', tasti: 'Ctrl+]', fai: (ed) => ed.modifica('Porta avanti', (p) => riordina(p, ed.stato.scelti, 'avanti')) },
  { id: 'dietro', nome: 'Porta indietro', gruppo: 'Elementi', tasti: 'Ctrl+[', fai: (ed) => ed.modifica('Porta indietro', (p) => riordina(p, ed.stato.scelti, 'indietro')) },
  { id: 'cima', nome: 'Porta davanti a tutto', gruppo: 'Elementi', tasti: 'Ctrl+Shift+]', fai: (ed) => ed.modifica('Porta davanti a tutto', (p) => riordina(p, ed.stato.scelti, 'cima')) },
  { id: 'fondo', nome: 'Porta dietro a tutto', gruppo: 'Elementi', tasti: 'Ctrl+Shift+[', fai: (ed) => ed.modifica('Porta dietro a tutto', (p) => riordina(p, ed.stato.scelti, 'fondo')) },
  { id: 'scena-automatica', nome: 'Crea la scena da sola', gruppo: 'Elementi', tasti: 'Shift+A', fai: (ed) => void import('./Automatica.tsx').then((m) => m.scenaDaSola(ed, preferenze().scena)) },
  { id: 'raggruppa', nome: 'Raggruppa', gruppo: 'Elementi', tasti: 'Ctrl+G', fai: (ed) => { if (ed.stato.scelti.length > 1) ed.modifica('Raggruppa', (p) => raggruppa(p, ed.stato.scelti)); } },
  { id: 'separa', nome: 'Separa il gruppo', gruppo: 'Elementi', tasti: 'Ctrl+Shift+G', fai: (ed) => ed.modifica('Separa il gruppo', (p) => separaGruppo(p, ed.stato.scelti)) },
  { id: 'blocca', nome: 'Blocca o sblocca', gruppo: 'Elementi', tasti: 'Ctrl+L', fai: (ed) => { const v = !ed.sceltiEl.every((e) => e.bloccato); ed.cambia(v ? 'Blocca' : 'Sblocca', (e) => ({ ...e, bloccato: v })); } },
  { id: 'nascondi', nome: 'Mostra o nascondi', gruppo: 'Elementi', tasti: 'Ctrl+Shift+H', fai: (ed) => { const v = !ed.sceltiEl.some((e) => e.visibile); ed.cambia(v ? 'Mostra' : 'Nascondi', (e) => ({ ...e, visibile: v })); } },
  { id: 'adatta', nome: 'Adatta alla finestra', gruppo: 'Vista', tasti: 'Ctrl+0', fai: (ed) => ed.tavolo?.adatta() },
  { id: 'cento', nome: 'Dimensioni reali', gruppo: 'Vista', tasti: 'Ctrl+1', fai: (ed) => ed.tavolo?.zooma(1) },
  { id: 'ingrandisci', nome: 'Ingrandisci', gruppo: 'Vista', tasti: 'Ctrl++', fai: (ed) => ed.tavolo?.zooma(ed.stato.vista.zoom * 1.25) },
  { id: 'riduci', nome: 'Riduci', gruppo: 'Vista', tasti: 'Ctrl+-', fai: (ed) => ed.tavolo?.zooma(ed.stato.vista.zoom / 1.25) },
  { id: 'guide', nome: 'Mostra o nascondi le guide', gruppo: 'Vista', tasti: "Ctrl+'", fai: (ed) => { cambiaPreferenze({ guide: !preferenze().guide }); ed.imposta({}); } },
  { id: 'righelli', nome: 'Righelli', gruppo: 'Vista', tasti: 'Ctrl+R', fai: (ed) => { cambiaPreferenze({ righelli: !preferenze().righelli }); ed.tavolo?.adatta(); } },
  { id: 'originale', nome: 'Vedi la foto originale', gruppo: 'Vista', tasti: 'O', fai: (ed) => ed.imposta({ confronto: !ed.stato.confronto }) },
  { id: 'anteprima', nome: 'Anteprima a tutto schermo', gruppo: 'Vista', tasti: 'F', fai: (_, x) => x.anteprima() },
  { id: 'zona-dopo', nome: 'Vai alla zona successiva', gruppo: 'Vista', tasti: 'F6', fai: () => cambiaZona(1) },
  { id: 'zona-prima', nome: 'Vai alla zona precedente', gruppo: 'Vista', tasti: 'Shift+F6', fai: () => cambiaZona(-1) },
  { id: 'aiuto', nome: 'Elenco delle scorciatoie', gruppo: 'Vista', tasti: '?', fai: (_, x) => x.aiuto() },
];
/** Barra, strumenti, cassetto, scena, proprietà, pagine: con la tastiera si salta dall'una all'altra senza attraversarle tutte. */
function cambiaZona(d: 1 | -1): void {
  const zone = [...document.querySelectorAll<HTMLElement>('.editor .barra, .editor .cassettiera, .editor .cassetto, .editor .piano, .editor .riga-bassa, .editor .pannello, .editor .foglio-basso, .editor .fila-pagine')], i = zone.findIndex((z) => z.contains(document.activeElement));
  for (let k = 1; k <= zone.length; k++) { const z = zone[(((i < 0 && d < 0 ? 0 : i) + d * k) % zone.length + zone.length) % zone.length]!, a = z.matches('.piano') ? z : z.querySelector<HTMLElement>('[aria-pressed="true"]:not(:disabled), [aria-selected="true"]') ?? z.querySelector<HTMLElement>('button:not(:disabled), input, select, textarea, a[href]'); if (a) { a.focus(); return; } }
}
function grandezza(ed: Editore, k: number): void { const s = ed.stato; if (s.strumento === 'disegna') ed.imposta({ matita: { ...s.matita, spessore: Math.max(1, Math.min(90, Math.round(s.matita.spessore * k * 10) / 10)) } }); else ed.imposta({ pennello: { ...s.pennello, dimensione: Math.max(4, Math.min(260, Math.round(s.pennello.dimensione * k))) } }); }

const NOMI_TASTI: Record<string, string> = { ' ': 'Spazio', Backspace: 'Delete', Del: 'Delete' };
/** Combinazione premuta, scritta sempre nello stesso modo. Su Mac Cmd vale come Ctrl. */
export function combinazione(e: Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey'>): string {
  let k = NOMI_TASTI[e.key] ?? e.key;
  if (e.altKey && /^Key[A-Z]$/.test(e.code)) k = e.code.slice(3); // con Alt certi sistemi scrivono un simbolo al posto della lettera
  if (e.shiftKey && (e.ctrlKey || e.metaKey)) k = ({ BracketLeft: '[', BracketRight: ']' } as Record<string, string>)[e.code] ?? k;
  if (k.length === 1) k = k.toUpperCase();
  const simbolo = k.length === 1 && !/[A-Z0-9[\]]/.test(k);
  return [e.ctrlKey || e.metaKey ? 'Ctrl' : '', e.altKey ? 'Alt' : '', e.shiftKey && !simbolo ? 'Shift' : '', k].filter(Boolean).join('+');
}
export const tastiDi = (c: Comando): string => preferenze().scorciatoie[c.id] ?? c.tasti;
export const scritti = (t: string): string => (t ? (eApple ? t.replace('Ctrl+', '⌘').replace('Shift+', '⇧').replace('Alt+', '⌥') : t.replace('Ctrl', tt('Ctrl')).replace('Shift', tt('Maiusc')).replace('Delete', tt('Canc'))) : 'Nessuna');
export const comando = (id: string): Comando => COMANDI.find((c) => c.id === id)!;

export function useTastiera(ed: Editore, x: Esterni): void {
  const giu = useStabile((e: KeyboardEvent): void => {
    const t = e.target as HTMLElement, scrive = t.matches?.('input:not([type="range"]):not([type="checkbox"]):not([type="color"]), textarea, select') || t.isContentEditable;
    if (document.querySelector('dialog[open], .menu, .a-tutto-schermo')) return;
    const c = combinazione(e), zona = COMANDI.find((q) => q.id.startsWith('zona-') && tastiDi(q) === c); if (zona) { e.preventDefault(); zona.fai(ed, x); return; }
    if (scrive) { if (c === 'Ctrl+S') { e.preventDefault(); void ed.salva(); } else if (e.key === 'Escape') t.blur(); return; }
    const sel = ed.tavolo?.selettore;
    if (e.key === ' ' && !t.closest('button, a')) { e.preventDefault(); ed.tavolo?.tieniSpazio(true); return; }
    if (e.key === 'Escape') { if (ed.tavolo?.interrompi()) return; if (ed.stato.strumento === 'ritaglia') { ed.tavolo?.ritaglio.annulla(); return; } if (ed.stato.confronto) { ed.imposta({ confronto: false }); return; } if (ed.stato.strumento !== 'seleziona') ed.usa('seleziona'); else ed.scegli([]); return; }
    if (ed.stato.strumento === 'ritaglia') { if (e.key === 'Enter') { e.preventDefault(); ed.tavolo?.ritaglio.applica(); } return; }
    if (DI_MASCHERA.has(ed.stato.strumento) && sel?.tasto(e.key)) { e.preventDefault(); return; }
    if (/^Arrow/.test(e.key) && ed.stato.scelti.length && !t.closest('[role="menu"], .livelli, input')) {
      e.preventDefault(); const d = e.shiftKey ? 10 : 1, dx = e.key === 'ArrowLeft' ? -d : e.key === 'ArrowRight' ? d : 0, dy = e.key === 'ArrowUp' ? -d : e.key === 'ArrowDown' ? d : 0, ids = ed.sceltiEl.filter((q) => !q.bloccato && q.tipo !== 'soggetto' && q.tipo !== 'overlay').map((q) => q.id);
      ed.modifica('Sposta', (p) => cambia(p, ids, (q) => muovi(q, dx, dy)), `frecce:${ids.join()}`); return;
    }
    // Sulla scena il tasto Tab passa da un elemento all'altro; dopo l'ultimo esce verso i comandi, così nessuno resta chiuso dentro
    const inScena = t.matches('.piano');
    if (e.key === 'Tab') { if (!inScena) return; const l = ed.pagina.elementi.filter((q) => q.visibile), i = l.findIndex((q) => q.id === ed.stato.scelti[0]), n = i < 0 ? (e.shiftKey ? l.length - 1 : 0) : i + (e.shiftKey ? -1 : 1); if (l[n]) { e.preventDefault(); ed.scegli([l[n].id]); } return; }
    if (e.key === 'Enter' && inScena && ed.sceltiEl.length === 1) { e.preventDefault(); ed.tavolo?.quandoDoppio?.(ed.sceltiEl[0]!, true); return; }
    const k = c === 'Ctrl+=' ? 'Ctrl++' : c === 'Ctrl+Y' ? 'Ctrl+Shift+Z' : c, cmd = COMANDI.find((q) => tastiDi(q) === k);
    if (cmd) { e.preventDefault(); if (!e.repeat || ['annulla', 'ripeti', 'piu-piccolo', 'piu-grande', 'ingrandisci', 'riduci'].includes(cmd.id)) cmd.fai(ed, x); }
  }), su = useStabile((e: KeyboardEvent): void => { if (e.key === ' ') ed.tavolo?.tieniSpazio(false); });
  useEffect(() => { document.addEventListener('keydown', giu); document.addEventListener('keyup', su); return () => { document.removeEventListener('keydown', giu); document.removeEventListener('keyup', su); }; }, [giu, su]);
}
