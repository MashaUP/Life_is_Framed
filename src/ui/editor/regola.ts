// Le regolazioni della foto che si cambiano scorrendoci sopra con il dito: di lato il valore, in su e in giù quale. Stessi nomi e stessi limiti dei cursori in Atmosfera.
import type { Regolazioni } from '../../nucleo/tipi.ts';

type Chiave = 'esposizione' | 'contrasto' | 'luci' | 'ombre' | 'neri' | 'temperatura' | 'tinta' | 'saturazione' | 'sfocatura' | 'bloom' | 'morbido' | 'vignetta' | 'grana';
export const REGOLAZIONI: readonly { k: Chiave; nome: string; min: number }[] = [
  { k: 'esposizione', nome: 'Esposizione', min: -100 }, { k: 'contrasto', nome: 'Contrasto', min: -100 }, { k: 'luci', nome: 'Luci', min: -100 }, { k: 'ombre', nome: 'Ombre', min: -100 }, { k: 'neri', nome: 'Neri sbiaditi', min: 0 },
  { k: 'temperatura', nome: 'Temperatura', min: -100 }, { k: 'tinta', nome: 'Tinta', min: -100 }, { k: 'saturazione', nome: 'Saturazione', min: -100 }, { k: 'sfocatura', nome: 'Sfocatura', min: 0 }, { k: 'bloom', nome: 'Luce diffusa', min: 0 }, { k: 'morbido', nome: 'Morbidezza', min: 0 }, { k: 'vignetta', nome: 'Vignettatura', min: 0 }, { k: 'grana', nome: 'Grana', min: 0 },
];
export const regolazione = (k: string): (typeof REGOLAZIONI)[number] => REGOLAZIONI.find((x) => x.k === k) ?? REGOLAZIONI[0]!;
export const valoreDi = (r: Regolazioni, k: string): number => r[regolazione(k).k];
