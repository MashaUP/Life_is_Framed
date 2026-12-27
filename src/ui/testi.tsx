// Testi tradotti con dentro pezzi di interfaccia: un collegamento, una parola in evidenza, un valore disegnato.
import { createElement, Fragment, type ReactNode } from 'react';
import { t } from '../nucleo/lingue.ts';

/** «Le trovi nella <a>Libreria</a>, sono {1}»: i pezzi tra tag passano dalla funzione con lo stesso nome, i numeri prendono i valori. */
export function tr(testo: string, pezzi: Readonly<Record<string, (x: ReactNode) => ReactNode>>, ...valori: readonly ReactNode[]): ReactNode {
  const s = t(testo), riempi = (x: string): ReactNode[] => x.split(/(\{\d\})/).map((y, i) => (i % 2 ? valori[Number(y[1]) - 1] ?? y : y));
  return s.split(/(<([a-z]+)>.*?<\/\2>)/).reduce<ReactNode[]>((f, x, i) => { if (i % 3 === 2) return f; const m = i % 3 === 1 ? /^<([a-z]+)>(.*)<\/\1>$/.exec(x) : null, v = riempi(m ? m[2]! : x).map((y, k) => <Fragment key={k}>{y}</Fragment>); f.push(<Fragment key={i}>{m ? (pezzi[m[1]!]?.(v) ?? v) : v}</Fragment>); return f; }, []);
}

/** Una frase con dentro valori o pezzi di interfaccia: «{1} foto in {2}». La usa chi costruisce l'app per i testi scritti direttamente nelle pagine (scripts/lingue/testi.mjs). */
export function tj(testo: string, ...valori: readonly ReactNode[]): ReactNode {
  if (valori.every((v) => typeof v === 'string' || typeof v === 'number')) return t(testo, ...valori);
  return createElement(Fragment, null, ...t(testo).split(/(\{\d\})/).map((x, i) => (i % 2 ? valori[Number(x[1]) - 1] ?? null : x)));
}
