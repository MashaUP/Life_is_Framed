// Il server facoltativo dell'assistente (server/worker.js), provato con un modello finto: chi può entrare, quanto può chiedere, che cosa torna.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
// @ts-expect-error è un file JavaScript senza tipi: gira su Cloudflare così com'è
import worker from '../../server/worker.js';

type Ambiente = Record<string, unknown>;
const CODICE = 'un codice lungo', ORIGINE = 'https://mashaup.github.io';
const env = (o: Ambiente = {}): Ambiente => ({ ORIGINI: `${ORIGINE}, http://localhost:5173`, CODICE, AI: { run: async (m: string, d: { messages: { content: string }[] }) => ({ response: `${m}|${d.messages.map((x) => x.content).join('|')}`, usage: { prompt_tokens: 12, completion_tokens: 4 } }) }, ...o });
const chiama = async (metodo: string, o: { corpo?: unknown; testa?: Record<string, string>; ambiente?: Ambiente } = {}): Promise<{ stato: number; j: Record<string, unknown>; r: Response }> => { const r = (await worker.fetch(new Request('https://prova.workers.dev/', { method: metodo, headers: { Origin: ORIGINE, Authorization: `Bearer ${CODICE}`, ...o.testa }, ...(o.corpo === undefined ? {} : { body: typeof o.corpo === 'string' ? o.corpo : JSON.stringify(o.corpo) }) }), o.ambiente ?? env())) as Response, t = await r.text(); return { stato: r.status, j: t ? (JSON.parse(t) as Record<string, unknown>) : {}, r }; };
const buona = { sistema: 'Rispondi in JSON.', testo: 'Ciao', max: 100 };

describe('server dell’assistente', () => {
  it('risponde solo alle pagine permesse', async () => {
    assert.equal((await chiama('POST', { corpo: buona, testa: { Origin: 'https://altro.example' } })).stato, 403);
    const p = await chiama('OPTIONS'); assert.equal(p.stato, 204); assert.equal(p.r.headers.get('Access-Control-Allow-Origin'), ORIGINE);
    assert.equal((await chiama('GET', { testa: { Origin: 'http://localhost:5173' } })).stato, 200);
  });
  it('vuole il codice, e non parte se il codice è troppo corto', async () => {
    assert.equal((await chiama('GET', { testa: { Authorization: 'Bearer sbagliato' } })).stato, 401);
    assert.equal((await chiama('GET', { testa: { Authorization: '' } })).stato, 401);
    assert.equal((await chiama('GET', { ambiente: env({ CODICE: 'corto' }) })).stato, 503);
  });
  it('dice quale modello usa e passa la richiesta', async () => {
    assert.deepEqual((await chiama('GET')).j, { pronto: true, modello: '@cf/meta/llama-3.3-70b-instruct-fp8-fast' });
    const r = await chiama('POST', { corpo: buona, ambiente: env({ MODELLO: 'mio' }) });
    assert.deepEqual(r.j, { testo: 'mio|Rispondi in JSON.|Ciao', modello: 'mio', entrata: 12, uscita: 4 });
    assert.equal(r.r.headers.get('Cache-Control'), 'no-store');
  });
  it('se il modello rifiuta lo schema riprova senza', async () => { const visti: boolean[] = [], AI = { run: async (_: string, d: { response_format?: unknown }) => { visti.push(!!d.response_format); if (d.response_format) throw new Error('no'); return { response: { a: 1 } }; } }, r = await chiama('POST', { corpo: { ...buona, schema: { type: 'object' } }, ambiente: env({ AI }) }); assert.deepEqual(visti, [true, false]); assert.equal(r.j['testo'], '{"a":1}'); });
  it('richieste storte, lunghe o troppe: si ferma prima del modello', async () => {
    let usato = 0; const AI = { run: async () => { usato++; return { response: '' }; } };
    assert.equal((await chiama('POST', { corpo: '{storto', ambiente: env({ AI }) })).stato, 400);
    assert.equal((await chiama('POST', { corpo: { testo: 'manca il resto' }, ambiente: env({ AI }) })).stato, 400);
    assert.equal((await chiama('POST', { corpo: { ...buona, testo: 'a'.repeat(30_000) }, ambiente: env({ AI }) })).stato, 413);
    assert.equal((await chiama('POST', { corpo: buona, ambiente: env({ AI, LIMITE: { limit: async () => ({ success: false }) } }) })).stato, 429);
    assert.equal((await chiama('DELETE', { ambiente: env({ AI }) })).stato, 405); assert.equal(usato, 0);
  });
  it('un modello che si rompe non racconta niente di sé', async () => { const AI = { run: async () => { throw new Error('segreto interno'); } }, r = await chiama('POST', { corpo: buona, ambiente: env({ AI }) }); assert.equal(r.stato, 502); assert.doesNotMatch(JSON.stringify(r.j), /segreto/); });
  it('con un servizio compatibile la chiave va solo a lui', async () => {
    const vero = globalThis.fetch; let visto: { url: string; chiave: string | null } | null = null;
    globalThis.fetch = (async (u: string, o: RequestInit) => { visto = { url: String(u), chiave: new Headers(o.headers).get('Authorization') }; return new Response(JSON.stringify({ model: 'x-1', choices: [{ message: { content: 'ecco' } }], usage: { prompt_tokens: 3, completion_tokens: 1 } })); }) as typeof fetch;
    try { const r = await chiama('POST', { corpo: buona, ambiente: env({ API_INDIRIZZO: 'https://api.example/v1/', API_CHIAVE: 'chiave-finta', API_MODELLO: 'x' }) }); assert.deepEqual(visto, { url: 'https://api.example/v1/chat/completions', chiave: 'Bearer chiave-finta' }); assert.deepEqual(r.j, { testo: 'ecco', modello: 'x-1', entrata: 3, uscita: 1 }); assert.doesNotMatch(JSON.stringify(r.j), /chiave-finta/); } finally { globalThis.fetch = vero; }
  });
});
