// Che cosa serve per disegnare una pagina: se una foto resta fuori dall'elenco, dal file esportato sparisce senza che nessuno se ne accorga.
import './finto.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { citate, risorseDi } from '../../src/dati/progetti.ts';
import { MODELLI } from '../../src/modelli/modelli.ts';
import { TEMI } from '../../src/modelli/temi.ts';
import { creaEtichetta, creaFoto, creaPagina, creaSoggetto } from '../../src/nucleo/valori.ts';

const T = TEMI[0]!, MIA = 'foto-abcdefgh123456', SUA = 'maschera-abcdefgh123456';

test('l’elenco per esportare prende le foto importate e quelle degli esempi, ognuna al suo posto', () => {
  const f = creaFoto({ risorsa: 'demo:procione' }), g = creaFoto({ risorsa: MIA }), p = creaPagina({ elementi: [f, g, creaSoggetto(T, f.id, { maschera: 'demo:maschera-procione' }), creaSoggetto(T, g.id, { maschera: SUA })] });
  assert.deepEqual(risorseDi([p]), { immagini: ['demo:procione', MIA], maschere: ['demo:maschera-procione', SUA] });
});

test('copie e pulizie dell’archivio non contano gli esempi, che nell’archivio non ci sono', () => {
  const s = new Set<string>(); citate([{ a: 'demo:procione', b: [MIA, { c: 'demo:maschera-procione' }] }], s); assert.deepEqual([...s], [MIA]);
});

test('un testo che somiglia a una foto d’esempio non diventa una foto', () => {
  assert.deepEqual(risorseDi([creaPagina({ elementi: [creaEtichetta(T, { testo: 'demo: la mia foto' })] })]), { immagini: [], maschere: [] });
});

test('ogni modello riempito con foto d’esempio le porta tutte nell’elenco', () => {
  for (const m of MODELLI) {
    const foto = Array.from({ length: m.foto === 'n' ? 6 : Math.max(1, m.foto) }, (_, i) => ({ id: `demo:prova-${i}`, w: 1200, h: 800 })), pagine = m.crea(T, foto), testo = JSON.stringify(pagine.map((p) => p.elementi)), dentro = foto.filter((x) => testo.includes(`"${x.id}"`)).map((x) => x.id);
    assert.deepEqual(risorseDi(pagine).immagini.filter((x) => x.startsWith('demo:')).sort(), dentro.sort(), m.chiave);
  }
});
