// Il tuo server per l'assistente di Life is Framed, da mettere su Cloudflare Workers. È facoltativo: l'app funziona anche senza.
// Riceve solo testo e lo passa a un modello: quelli di Workers AI, oppure un servizio compatibile con le API di OpenAI.
// Le chiavi stanno qui, nei segreti di Cloudflare: l'app conosce soltanto l'indirizzo e il codice d'accesso che scegli tu.
// Non scrive niente nei registri: né le richieste, né le risposte, né chi le manda. Come si installa: server/LEGGIMI.md

const MODELLO = '@cf/meta/llama-3.3-70b-instruct-fp8-fast', MAX_BYTE = 24_000, MAX_PAROLE = 1200, ATTESA = 60_000;

const risposta = (stato, corpo, cors) => new Response(corpo === null ? null : JSON.stringify(corpo), { status: stato, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...cors } });
const errore = (stato, messaggio, cors = {}) => risposta(stato, { errore: messaggio }, cors);

/** Confronta due testi senza far capire, dal tempo che ci mette, quanti caratteri sono giusti. */
async function uguali(a, b) {
  const impronta = async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))), [x, y] = await Promise.all([impronta(a), impronta(b)]);
  let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}

/** Tiene solo ciò che serve, e della misura giusta. */
function leggi(x) {
  const testo = (v, max) => (typeof v === 'string' && v.trim() ? v.slice(0, max) : null), sistema = testo(x?.sistema, 12_000), richiesta = testo(x?.testo, 8_000);
  if (!sistema || !richiesta) return null;
  return { messaggi: [{ role: 'system', content: sistema }, { role: 'user', content: richiesta }], schema: x.schema && typeof x.schema === 'object' && !Array.isArray(x.schema) ? x.schema : null, max: Math.max(16, Math.min(MAX_PAROLE, Math.round(Number(x.max)) || 700)) };
}
const intero = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : null);

/** I modelli di Cloudflare: non serve nessuna chiave, basta il collegamento «AI» in wrangler.toml. */
async function daCloudflare(env, r) {
  const modello = env.MODELLO || MODELLO, chiedi = (schema) => env.AI.run(modello, { messages: r.messaggi, max_tokens: r.max, ...(schema ? { response_format: { type: 'json_schema', json_schema: schema } } : {}) });
  // Non tutti i modelli accettano uno schema: se quello scelto lo rifiuta si riprova senza, l'app controlla comunque la risposta
  const u = r.schema ? await chiedi(r.schema).catch(() => chiedi(null)) : await chiedi(null), t = u?.response ?? u?.choices?.[0]?.message?.content ?? '';
  return { testo: typeof t === 'string' ? t : JSON.stringify(t), modello, entrata: intero(u?.usage?.prompt_tokens), uscita: intero(u?.usage?.completion_tokens) };
}
/** Un servizio compatibile con OpenAI: indirizzo e modello nelle variabili, chiave nei segreti. */
async function daServizio(env, r) {
  const u = await fetch(`${env.API_INDIRIZZO.replace(/\/+$/, '')}/chat/completions`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.API_CHIAVE}` }, body: JSON.stringify({ model: env.API_MODELLO, messages: r.messaggi, max_tokens: r.max, ...(r.schema ? { response_format: { type: 'json_object' } } : {}) }), signal: AbortSignal.timeout(ATTESA) });
  if (!u.ok) throw new Error(`stato ${u.status}`);
  const j = await u.json(); return { testo: String(j?.choices?.[0]?.message?.content ?? ''), modello: String(j?.model ?? env.API_MODELLO), entrata: intero(j?.usage?.prompt_tokens), uscita: intero(j?.usage?.completion_tokens) };
}

export default {
  async fetch(richiesta, env) {
    // Solo le pagine elencate in ORIGINI possono chiamarlo dal browser
    const origine = richiesta.headers.get('Origin') ?? '', permesse = String(env.ORIGINI ?? '').split(',').map((x) => x.trim()).filter(Boolean), cors = permesse.includes(origine) ? { 'Access-Control-Allow-Origin': origine, 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Max-Age': '86400', Vary: 'Origin' } : null;
    if (!cors) return errore(403, 'Questa pagina non è tra quelle permesse.');
    if (richiesta.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (!env.CODICE || String(env.CODICE).length < 12) return errore(503, 'Manca il segreto CODICE, o è più corto di 12 caratteri.', cors);
    // Prima il limite, poi il codice: così non si può provare a indovinarlo all'infinito
    if (env.LIMITE) { const { success } = await env.LIMITE.limit({ key: richiesta.headers.get('CF-Connecting-IP') ?? 'tutti' }); if (!success) return errore(429, 'Troppe richieste: riprova tra un minuto.', cors); }
    const codice = /^Bearer (.{1,400})$/.exec(richiesta.headers.get('Authorization') ?? '')?.[1] ?? ''; if (!(await uguali(codice, String(env.CODICE)))) return errore(401, 'Codice d’accesso sbagliato.', cors);
    const servizio = !!(env.API_INDIRIZZO && env.API_CHIAVE && env.API_MODELLO); if (!servizio && !env.AI) return errore(503, 'Non c’è nessun modello collegato.', cors);
    if (richiesta.method === 'GET') return risposta(200, { pronto: true, modello: servizio ? env.API_MODELLO : env.MODELLO || MODELLO }, cors);
    if (richiesta.method !== 'POST') return errore(405, 'Metodo non previsto.', cors);
    const corpo = await richiesta.text(); if (corpo.length > MAX_BYTE) return errore(413, 'Richiesta troppo lunga.', cors);
    let r = null; try { r = leggi(JSON.parse(corpo)); } catch { /* non è JSON */ } if (!r) return errore(400, 'Richiesta non valida.', cors);
    let timer;
    try { const scade = new Promise((_, no) => { timer = setTimeout(() => no(new Error('tempo scaduto')), ATTESA); }); return risposta(200, await Promise.race([servizio ? daServizio(env, r) : daCloudflare(env, r), scade]), cors); } catch { return errore(502, 'Il modello non ha risposto.', cors); } finally { clearTimeout(timer); }
  },
};
