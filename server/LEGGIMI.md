# Il tuo server per l'assistente

Facoltativo. L'assistente capisce le richieste e propone testi anche senza. Con un modello capisce frasi più libere e scrive su misura.

L'app non può contenere chiavi: chiunque le leggerebbe. Per questo la chiave, se serve, sta in un piccolo programma tuo su Cloudflare Workers, e l'app gli parla con un codice che scegli tu.

## Che cosa passa

| Esce dal dispositivo | Non esce mai |
| --- | --- |
| La frase che scrivi all'assistente | Le foto |
| Nomi di cose riconosciute, titoli, luogo e data che hai scritto | La posizione GPS |
| Le tue recensioni, solo se chiedi di riassumerle | Il resto del diario e della collezione |

Prima di ogni invio l'app mostra il testo e chiede. Il server non scrive niente nei registri.

## Installarlo

Servono un account Cloudflare gratuito e Node 22.

1. Apri un terminale in questa cartella.
2. In `wrangler.toml` controlla `ORIGINI`: deve esserci l'indirizzo del tuo sito.
3. `npx wrangler login`
4. `npx wrangler secret put CODICE` e scrivi un codice lungo, almeno 12 caratteri. È la password del tuo server.
5. `npx wrangler deploy`. Alla fine compare l'indirizzo, che termina con `workers.dev`.
6. Nell'app: **Assistente › Come lavora › Chi scrive i testi › Il tuo server**. Incolla indirizzo e codice.

Il codice resta nell'app solo finché la scheda è aperta: poi si riscrive.

## Quale modello

Di serie usa Workers AI, che non vuole chiavi. Cloudflare regala una quota al giorno; oltre, si paga solo con un piano a pagamento. I prezzi cambiano: guardali su [Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/).

Per un altro servizio compatibile con le API di OpenAI scrivi `API_INDIRIZZO` e `API_MODELLO` in `wrangler.toml`, poi `npx wrangler secret put API_CHIAVE`.

## Sicurezza

- Risponde solo alle pagine in `ORIGINI` e a chi ha il codice.
- Al massimo 20 richieste al minuto per indirizzo di rete, 24 KB per richiesta, 60 secondi di attesa.
- Un indirizzo diverso da `workers.dev` è bloccato dalle regole della pagina: per usarne uno tuo aggiungilo a `REGOLE` in `vite.config.ts`.
- Per chiudere tutto: `npx wrangler delete`.
