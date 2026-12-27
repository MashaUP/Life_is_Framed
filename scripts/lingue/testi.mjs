// I testi dell'interfaccia. Nel codice si scrivono in italiano e basta: qui si trovano, e durante la costruzione dell'app si avvolgono in una chiamata al dizionario.
// Così nessuno può dimenticarsi di tradurre un testo nuovo: «npm run check» lo trova e si ferma. Regole complete in docs/ARCHITECTURE.md › Lingue.
import ts from 'typescript';

const K = ts.SyntaxKind, UGUALE = new Set([K.EqualsEqualsEqualsToken, K.ExclamationEqualsEqualsToken, K.EqualsEqualsToken, K.ExclamationEqualsToken, K.InKeyword, K.InstanceOfKeyword]);
/** Funzioni che ricevono nomi tecnici, non testi da leggere. */
const TECNICHE = new Set(['addEventListener', 'removeEventListener', 'includes', 'startsWith', 'endsWith', 'indexOf', 'lastIndexOf', 'match', 'matchAll', 'replace', 'replaceAll', 'split', 'join', 'querySelector', 'querySelectorAll', 'closest', 'matches', 'getAttribute', 'setAttribute', 'toggleAttribute', 'hasAttribute', 'removeAttribute', 'createElement', 'createElementNS', 'getContext', 'has', 'delete', 'test', 'dispatchEvent', 'getPropertyValue', 'setProperty', 'leggiValore', 'scriviValore', 'matchMedia', 'getItem', 'setItem', 'removeItem', 'require', 'URL', 'Event', 'CustomEvent', 'RegExp', 'supports', 'registerPlugin', 'localeCompare', 'toLocaleDateString', 'toLocaleString', 'toLocaleTimeString', 'annota', 'load', 'check', 'getElementById', 'toDataURL', 'execCommand', 'canPlayType', 'isTypeSupported', 'BroadcastChannel', 'transaction', 'objectStore', 'open']);
const ATTRIBUTI = new Set(['className', 'id', 'key', 'type', 'role', 'href', 'src', 'd', 'points', 'viewBox', 'fill', 'stroke', 'rel', 'target', 'accept', 'autoComplete', 'inputMode', 'enterKeyHint', 'chiave', 'transform', 'preserveAspectRatio', 'htmlFor', 'data-primo', 'aria-live', 'aria-current', 'aria-haspopup', 'aria-controls', 'aria-labelledby', 'aria-describedby', 'capture', 'loading', 'decoding', 'method', 'disegno', 'strokeLinecap', 'strokeLinejoin']);
/** Tabelle che contengono già tutte le lingue: le funzioni che le costruiscono non hanno testi da tradurre. */
const TABELLE = [[/\/modelli\/azioni\.ts$/, 'v'], [/\/nucleo\/font\.ts$/, 'f']];
const IN_LINEA = new Set(['b', 'strong', 'em', 'i', 'a', 'small', 'span', 'kbd', 'code', 'button', 'q', 'mark', 'sub', 'sup']);

export const haLettere = (s) => /\p{L}{2}/u.test(s);
/** Un testo da leggere: più parole, o una parola con la maiuscola. Le parole sole e minuscole sono quasi sempre nomi tecnici: se sono testi si scrive t('…') a mano. */
export const sembraTesto = (s) => haLettere(s.replace(/\{\d\}/g, '')) && (/^[^\p{L}]*\p{Lu}/u.test(s.replace(/\{\d\}/g, '')) || /\p{L}[^\p{L}\d{}]*[\s’'][^\p{L}]*\p{L}|\{\d\}[,.:;]? \p{L}{2}|\p{L}{2} ?[«:]? ?\{\d\}|^\d+ \p{L}{3}/u.test(s));

/** Il testo di un pezzo di JSX come lo mostrerebbe il browser. */
const cotto = (s) => { const r = s.split(/\r?\n/), n = r.length; return r.map((x, i) => { let y = x.replace(/\t/g, ' '); if (i > 0) y = y.replace(/^ +/, ''); if (i < n - 1) y = y.replace(/ +$/, ''); return y; }).filter(Boolean).join(' '); };
const scrivi = (s) => JSON.stringify(s);

/**
 * Percorre un file. «chiavi» = i testi del dizionario (o null: tutti quelli che sembrano testi).
 * Restituisce il codice trasformato e l'elenco dei testi trovati, con il tipo e la riga.
 */
export function lavora(codice, file, chiavi) {
  const sf = ts.createSourceFile(file, codice, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS), trovati = [], dubbi = [];
  let usaT = false, usaJ = false;
  const riga = (n) => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;
  const vale = (k, n, tipo) => { if (!sembraTesto(k)) return false; if (chiavi && !chiavi.has(k)) { trovati.push({ k, tipo, riga: riga(n), manca: true }); return false; } trovati.push({ k, tipo, riga: riga(n) }); return true; };
  const nomeChiamata = (c) => { const e = c.expression; return ts.isIdentifier(e) ? e.text : ts.isPropertyAccessExpression(e) ? e.name.text : e.kind === K.ImportKeyword ? 'require' : ''; };

  /** Vero se in questa posizione un testo non va mai tradotto. */
  const tecnico = (n) => {
    let p = n.parent;
    while (p && (ts.isParenthesizedExpression(p) || ts.isAsExpression(p) || ts.isSatisfiesExpression(p) || ts.isNonNullExpression(p))) p = p.parent;
    if (!p) return true;
    if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p) || ts.isExternalModuleReference(p) || ts.isLiteralTypeNode(p) || ts.isEnumMember(p) || ts.isCaseClause(p) || ts.isExpressionStatement(p) || ts.isTemplateLiteralTypeSpan(p) || ts.isTaggedTemplateExpression(p)) return true;
    if ((ts.isPropertyAssignment(p) || ts.isPropertyDeclaration(p) || ts.isPropertySignature(p) || ts.isMethodDeclaration(p) || ts.isBindingElement(p)) && p.name === n) return true;
    if (ts.isElementAccessExpression(p) && p.argumentExpression === n) return true;
    if (ts.isBinaryExpression(p) && UGUALE.has(p.operatorToken.kind)) { if (sembraTesto(n.text ?? '') && (!chiavi || chiavi.has(n.text))) dubbi.push({ k: n.text, riga: riga(n) }); return true; }
    if ((ts.isCallExpression(p) || ts.isNewExpression(p)) && p.arguments?.includes(n)) { const c = nomeChiamata(p); if (TECNICHE.has(c)) return true; if (c === 'conChiave') return true; }
    if (ts.isJsxAttribute(p)) return ATTRIBUTI.has(p.name.getText(sf)) || /^data-/.test(p.name.getText(sf));
    if (ts.isJsxExpression(p) && ts.isJsxAttribute(p.parent)) return ATTRIBUTI.has(p.parent.name.getText(sf)) || /^data-/.test(p.parent.name.getText(sf));
    return false;
  };
  const nellAttributo = (n) => { for (let p = n.parent; p && !ts.isStatement(p) && !ts.isJsxElement(p); p = p.parent) if (ts.isJsxAttribute(p)) return ATTRIBUTI.has(p.name.getText(sf)) || /^data-/.test(p.name.getText(sf)); return false; };

  const figli = (n) => { const f = []; ts.forEachChild(n, (c) => { f.push(c); }); return f; };
  const inizio = (n) => (n.kind === K.JsxText ? n.pos : n.getStart(sf));
  const dentro = (n) => { let r = '', p = inizio(n); for (const f of figli(n)) { const a = inizio(f); if (a < p) continue; r += codice.slice(p, a) + rendi(f); p = f.end; } return r + codice.slice(p, n.end); };

  /** Testo, valori e parole in evidenza di uno stesso periodo diventano una frase sola: ogni lingua può cambiare l'ordine. */
  const contenuto = (cc) => {
    const v = cc.map((c) => c.kind === K.JsxText ? { t: cotto(c.text), c } : { c, e: ts.isJsxExpression(c) && !!c.expression, l: ts.isJsxElement(c) && IN_LINEA.has(c.openingElement.tagName.getText(sf)) }).filter((x) => x.t !== '');
    let r = '';
    for (let i = 0; i < v.length; i++) {
      const x = v[i]; let a = i;
      if (x.t === undefined || !haLettere(x.t)) {
        // un valore seguito dal suo testo («{n} foto») fa parte della frase
        if ((x.e || x.l) && v[i + 1]?.t !== undefined && haLettere(v[i + 1].t) && /^[\s.,:;)%»!?]/.test(v[i + 1].t)) { a = i; } else { r += x.t !== undefined ? codice.slice(x.c.pos, x.c.end) : rendi(x.c); continue; }
      }
      let b = x.t === undefined ? i + 1 : i;
      for (let j = b + 1; j < v.length; j++) { const y = v[j]; if (y.t !== undefined) { if (haLettere(y.t)) b = j; else if (!/^[\s\p{P}]*$/u.test(y.t)) break; } else if (!y.e && !y.l) break; }
      if ((v[b + 1]?.e || v[b + 1]?.l) && /[\s«(“"/]$/.test(v[b].t ?? '')) b++;
      if (b > a && v[b].t === undefined && v[b + 1]?.t !== undefined && /^\p{P}+$/u.test(v[b + 1].t.trim())) b++;
      const pezzi = v.slice(a, b + 1), valori = []; let k = '';
      for (const y of pezzi) { if (y.t !== undefined) k += y.t; else { valori.push(y.c); k += `{${valori.length}}`; } }
      const prima = /^\s*/.exec(k)[0], dopo = /\s*$/.exec(k)[0], netto = k.trim();
      if (!netto || !vale(netto, x.c, 'jsx')) { for (const y of pezzi) r += y.t !== undefined ? codice.slice(y.c.pos, y.c.end) : rendi(y.c); i = b; continue; }
      const arg = valori.map((y) => (ts.isJsxExpression(y) ? rendi(y.expression) : rendi(y)));
      if (valori.length) { usaJ = true; r += `${prima ? '{" "}' : ''}{__j(${[scrivi(netto), ...arg].join(', ')})}${dopo ? '{" "}' : ''}`; } else { usaT = true; r += `${prima ? '{" "}' : ''}{__t(${scrivi(netto)})}${dopo ? '{" "}' : ''}`; }
      i = b;
    }
    return r;
  };

  function rendi(n) {
    if (ts.isJsxElement(n)) return dentroSolo(n.openingElement) + contenuto(n.children) + codice.slice(n.closingElement.getStart(sf), n.closingElement.end);
    if (ts.isJsxFragment(n)) return codice.slice(n.openingFragment.getStart(sf), n.openingFragment.end) + contenuto(n.children) + codice.slice(n.closingFragment.getStart(sf), n.closingFragment.end);
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && ['t', 'tt', 'tn', 'tr', 'tj'].includes(n.expression.text)) {
      const quali = n.expression.text === 'tn' ? [1, 2] : [0];
      for (const i of quali) for (const l of letterali(n.arguments[i])) trovati.push({ k: l.text, tipo: n.expression.text, riga: riga(l), ...(chiavi && !chiavi.has(l.text) ? { manca: true } : {}) });
      return `${codice.slice(inizio(n), n.arguments.pos)}${n.arguments.map((a, i) => (quali.includes(i) ? codice.slice(a.pos, a.end) : codice.slice(a.pos, inizio(a)) + rendi(a))).join(',')}${codice.slice(n.arguments.end, n.end)}`;
    }
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && TABELLE.some(([r, f]) => f === n.expression.text && r.test(file.replaceAll('\\', '/')))) return codice.slice(inizio(n), n.end);
    if (ts.isStringLiteral(n) || n.kind === K.NoSubstitutionTemplateLiteral) {
      if (!sembraTesto(n.text) || tecnico(n) || !vale(n.text, n, 'testo')) return codice.slice(inizio(n), n.end);
      usaT = true; const s = `__t(${scrivi(n.text)})`; return ts.isJsxAttribute(n.parent) ? `{${s}}` : s;
    }
    if (ts.isTemplateExpression(n)) {
      let k = n.head.text; const val = []; for (const s of n.templateSpans) { val.push(s.expression); k += `{${val.length}}${s.literal.text}`; }
      if (val.length < 10 && sembraTesto(k) && !tecnico(n) && !nellAttributo(n) && vale(k, n, 'modello')) { usaT = true; return `__t(${[scrivi(k), ...val.map(rendi)].join(', ')})`; }
    }
    return dentro(n);
  }
  const letterali = (n) => (!n ? [] : ts.isStringLiteral(n) || n.kind === K.NoSubstitutionTemplateLiteral ? [n] : ts.isConditionalExpression(n) ? [...letterali(n.whenTrue), ...letterali(n.whenFalse)] : ts.isParenthesizedExpression(n) ? letterali(n.expression) : []);
  const dentroSolo = (n) => dentro(n);
  let fuori = '', p = 0; for (const s of sf.statements) { fuori += codice.slice(p, s.getStart(sf)) + rendi(s); p = s.end; } fuori += codice.slice(p);
  return { codice: fuori, trovati, dubbi, usaT, usaJ };
}

/** Il plugin di Vite: traduce ogni modulo di «src» prima che diventi JavaScript. */
export function lingue(chiavi) {
  return {
    name: 'life-is-framed:lingue', enforce: 'pre',
    transform(codice, id) {
      const f = id.split('?')[0].replaceAll('\\', '/'); if (!/\/src\/.+\.tsx?$/.test(f) || /\/src\/(lingue|nucleo\/lingue|ui\/testi|sw|ai\/(cose|lessico|nomi|parole-vere)|dati\/collezione-nomi|modelli\/catalogo|servizi\/diagnostica|esporta\/pdf|immagini\/controllo)/.test(f)) return null; // il catalogo resta in italiano nell'archivio e si traduce quando si legge
      const r = lavora(codice, f, chiavi()); if (!r.usaT && !r.usaJ) return null;
      return { code: `${r.usaT ? "import { t as __t } from '/src/nucleo/lingue.ts';" : ''}${r.usaJ ? "import { tj as __j } from '/src/ui/testi.tsx';" : ''}${r.codice}`, map: null };
    },
  };
}
