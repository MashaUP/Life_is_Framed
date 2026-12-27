// L'annuncio della release su Discord: che cosa c'è scritto, che cosa succede se Discord non risponde bene, e che l'indirizzo segreto non finisca mai nei log.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { eWebhook, IMMAGINI, manda, messaggio, testoPerDiscord } from '../../scripts/annuncio.mjs';

const RADICE = resolve(import.meta.dirname, '../..'), REPO = 'MashaUP/Life_is_Framed', FINTO = 'https://discord.com/api/webhooks/123/finto';
const release = (x: object = {}): Parameters<typeof messaggio>[0] => ({ tagName: 'v1.3.0', name: 'Life is Framed 1.3.0', body: 'Assistente, storie con i suoni, pacchetti.', url: `https://github.com/${REPO}/releases/tag/v1.3.0`, publishedAt: '2026-12-27T18:00:00Z', assets: [{ name: 'Life_is_Framed.apk', size: 31_400_000 }, { name: 'Life_is_Framed.apk.sha256', size: 90 }], ...x });
const risposta = (status: number, h: Record<string, string> = {}): Response => new Response(status === 204 ? null : '{}', { status, headers: h });

describe('annuncio su Discord', () => {
  it('dice che cosa è uscito, con i link al sito e all’APK di quella versione', () => {
    const m = messaggio(release(), REPO), e = m.embeds[0]!; assert.equal(e.title, 'Life is Framed 1.3.0'); assert.equal(e.url, `https://github.com/${REPO}/releases/tag/v1.3.0`); assert.equal(e.description, 'Assistente, storie con i suoni, pacchetti.'); assert.equal(e.timestamp, '2026-12-27T18:00:00Z');
    assert.deepEqual(e.fields.map((f) => [f.name, f.value]), [['Nel browser', '[Apri Life is Framed](https://mashaup.github.io/Life_is_Framed/)'], ['Android', `[Scarica l’APK](https://github.com/${REPO}/releases/download/v1.3.0/Life_is_Framed.apk), 31 MB`]]);
  });
  it('un APK che non c’è non si annuncia, e quello di prova si dichiara', () => {
    assert.deepEqual(messaggio(release({ assets: [] }), REPO).embeds[0]!.fields.map((f) => f.name), ['Nel browser']); assert.deepEqual(messaggio(release({ assets: undefined }), REPO).embeds[0]!.fields.length, 1); assert.equal(messaggio(release({ assets: [{ name: 'Life_is_Framed-prova.apk' }] }), REPO).embeds[0]!.fields[1]!.name, 'Android (versione di prova)');
  });
  it('non chiama nessuno per nome, nemmeno se il testo ci prova', () => { const m = messaggio(release({ body: '@everyone guardate <@123>' }), REPO); assert.deepEqual(m.allowed_mentions, { parse: [] }); });
  it('senza titolo usa la versione; un’anteprima si dichiara', () => { assert.equal(messaggio(release({ name: '' }), REPO).embeds[0]!.title, 'Life is Framed v1.3.0'); assert.equal(messaggio(release({ isPrerelease: true }), REPO).embeds[0]!.title, 'Life is Framed 1.3.0 (anteprima)'); });
  it('le due immagini esistono nel repository', () => { for (const f of Object.values(IMMAGINI)) assert.ok(existsSync(join(RADICE, f)), f); const m = messaggio(release(), REPO); assert.equal(m.avatar_url, `https://raw.githubusercontent.com/${REPO}/v1.3.0/${IMMAGINI.icona}`); assert.ok(m.embeds[0]!.image.url.endsWith(IMMAGINI.scena)); });
  it('il testo perde ciò che Discord non mostra e tiene i link', () => {
    assert.equal(testoPerDiscord('<!-- nota -->\r\n## Novità\n\n\n\n#### Suoni\n![x](a.png)Ciao <b>a tutti</b> <https://ko-fi.com/mashaup>'), '## Novità\n\n**Suoni**\nCiao a tutti <https://ko-fi.com/mashaup>'); assert.equal(testoPerDiscord(undefined), '');
    const lungo = testoPerDiscord(Array.from({ length: 80 }, (_, i) => `- Riga numero ${i} con qualche parola`).join('\n'), 'https://esempio'); assert.ok(lungo.length < 1600); assert.match(lungo, /parola\n\n\[Continua a leggere\]\(https:\/\/esempio\)$/);
  });
  it('se Discord chiede di aspettare aspetta quanto dice, poi rimanda lo stesso messaggio', async () => {
    const attese: number[] = [], corpi: string[] = [], giro = [risposta(429, { 'retry-after': '2' }), risposta(429, { 'retry-after': '0.5' }), risposta(200)]; const r = await manda({ a: 1 }, FINTO, { prendi: async (u: string, o: RequestInit) => { assert.equal(u, `${FINTO}?wait=true`); corpi.push(String(o.body)); return giro.shift()!; }, aspetta: async (s: number) => { attese.push(s); } }); assert.deepEqual([r.bene, attese, corpi], [true, [2, 0.5], ['{"a":1}', '{"a":1}', '{"a":1}']]);
  });
  it('con un esito incerto si ferma: niente doppioni', async () => {
    let n = 0; const r = await manda({}, FINTO, { prendi: async () => { n++; return risposta(502); }, aspetta: async () => {} }); assert.deepEqual([r.bene, n], [false, 1]); assert.match(r.perche, /502/); n = 0; const q = await manda({}, FINTO, { prendi: async () => { n++; throw new DOMException('x', 'TimeoutError'); }, aspetta: async () => {} }); assert.deepEqual([q.bene, n], [false, 1]); assert.match(q.perche, /Guarda nel canale/); assert.match((await manda({}, FINTO, { prendi: async () => risposta(404), aspetta: async () => {} })).perche, /creane un altro/);
  });
  it('riconosce solo gli indirizzi di Discord', () => { for (const u of [FINTO, 'https://discordapp.com/api/webhooks/1/a-b_c', 'https://ptb.discord.com/api/v10/webhooks/1/x']) assert.ok(eWebhook(u), u); for (const u of ['http://discord.com/api/webhooks/1/a', 'https://discord.com.altro.it/api/webhooks/1/a', 'https://esempio.it/?https://discord.com/api/webhooks/1/a', '']) assert.ok(!eWebhook(u), u); });
  it('lanciato davvero: senza segreto avvisa e spiega come aggiungerlo, con uno sbagliato si ferma senza scriverlo', () => {
    const d = mkdtempSync(join(tmpdir(), 'annuncio-')), f = join(d, 'release.json'), s = join(d, 'riepilogo.md'); writeFileSync(f, JSON.stringify(release())); writeFileSync(s, ''); const lancia = (env: Record<string, string>, ...altro: string[]): { status: number | null; stdout: string } => { const r = spawnSync(process.execPath, [join(RADICE, 'scripts/annuncio.mjs'), f, ...altro], { encoding: 'utf8', env: { PATH: process.env.PATH, GITHUB_REPOSITORY: REPO, GITHUB_STEP_SUMMARY: s, ...env } }); return { status: r.status, stdout: r.stdout + r.stderr }; };
    const senza = lancia({}); assert.equal(senza.status, 0); assert.match(senza.stdout, /::warning::/); assert.match(readFileSync(s, 'utf8'), /DISCORD_WEBHOOK_URL/); const male = lancia({ DISCORD_WEBHOOK_URL: 'https://esempio.it/segretissimo' }); assert.equal(male.status, 1); assert.match(male.stdout, /::error::/); assert.doesNotMatch(male.stdout, /segretissimo/); const prova = lancia({}, '--prova'); assert.equal(prova.status, 0); assert.equal((JSON.parse(prova.stdout) as { username: string }).username, 'Life is Framed');
  });
  it('nel workflow l’annuncio non dipende dall’APK, e il nome del passo è quello che evita i doppioni', () => {
    const y = readFileSync(join(RADICE, '.github/workflows/release.yml'), 'utf8'), lavoro = y.slice(y.indexOf('\n  annuncio:')); assert.match(lavoro, /if: \$\{\{ !cancelled\(\) && needs\.controlli\.result == 'success'/); assert.match(lavoro, /select\(\.name == "Annuncio su Discord" and \.conclusion == "success"\)/); assert.match(lavoro, /- name: Annuncio su Discord\n/); assert.match(y, /types: \[published\]/);
  });
});
