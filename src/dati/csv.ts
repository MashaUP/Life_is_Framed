// Tabelle di testo (CSV) come le leggono e le scrivono i fogli di calcolo: virgolette, a capo dentro le celle, virgola o punto e virgola.

/** Una cella che comincia così verrebbe eseguita come formula da un foglio di calcolo: davanti si mette un apostrofo, che rileggendo si toglie. */
const FORMULA = /^[=+\-@\t\r]/, PROTETTA = /^'(?=[=+\-@\t\r'])/;
const cella = (v: string, sep: string): string => { const s = FORMULA.test(v) && !/^-?\d+([.,]\d+)?$/.test(v) ? `'${v}` : PROTETTA.test(v) ? `'${v}` : v; return s.includes(sep) || /["\n\r]/.test(s) || s !== s.trim() ? `"${s.replaceAll('"', '""')}"` : s; };

/** Con l'indicazione di codifica in testa: senza, alcuni programmi rovinano le lettere accentate. */
export const scriviCsv = (righe: readonly (readonly string[])[], sep = ';'): string => `\ufeff${righe.map((r) => r.map((c) => cella(c, sep)).join(sep)).join('\r\n')}\r\n`;

/** Il separatore più usato nella prima riga, fuori dalle virgolette. */
function separatore(s: string): string { const n: Record<string, number> = { ';': 0, ',': 0, '\t': 0 }; let v = false; for (const c of s) { if (c === '"') v = !v; else if (!v && (c === '\n' || c === '\r')) break; else if (!v && c in n) n[c]!++; } return Object.entries(n).sort((a, b) => b[1] - a[1])[0]![0]; }

export function leggiCsv(testo: string, massimo = 20_000): string[][] {
  const s = testo.replace(/^\ufeff/, ''), sep = separatore(s), righe: string[][] = []; let r: string[] = [], c = '', dentro = false;
  const fineCella = (): void => { r.push(c.replace(PROTETTA, '').trim()); c = ''; }, fineRiga = (): void => { fineCella(); if (r.some(Boolean)) righe.push(r); r = []; };
  for (let i = 0; i < s.length; i++) {
    const x = s[i]!;
    if (dentro) { if (x === '"') { if (s[i + 1] === '"') { c += '"'; i++; } else dentro = false; } else c += x; } else if (x === '"' && !c.trim()) { dentro = true; c = ''; } else if (x === sep) fineCella(); else if (x === '\n' || x === '\r') { if (x === '\r' && s[i + 1] === '\n') i++; fineRiga(); if (righe.length > massimo) throw new Error(`Il file ha più di ${massimo.toLocaleString('it-IT')} righe: dividilo in due.`); } else c += x;
  }
  if (c || r.length) fineRiga();
  return righe;
}
