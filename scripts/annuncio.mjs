// Annuncia una release su Discord. Lo lancia release.yml; per vedere il messaggio senza mandarlo: node scripts/annuncio.mjs <file della release> --prova
import { readFileSync } from 'node:fs';

/** @param {{ name?: string; body?: string; url: string }} r @param {string} repo @param {string} tag @param {string} apk */
export function messaggio(r, repo, tag, apk) {
  const testo = (r.body ?? '').replace(/<!--[\s\S]*?-->/g, '').trim(), firmata = apk === 'Life_is_Framed.apk', [proprietario, nome] = repo.split('/');
  return {
    username: 'Life is Framed', allowed_mentions: { parse: [] },
    embeds: [{
      title: (r.name || `Life is Framed ${tag}`).slice(0, 256), url: r.url, color: 0xa9acff, description: testo.length > 1800 ? `${testo.slice(0, 1800)}…` : testo,
      fields: [{ name: 'Nel browser', value: `https://${proprietario.toLowerCase()}.github.io/${nome}/` }, { name: firmata ? 'Android' : 'Android (versione di prova)', value: `https://github.com/${repo}/releases/download/${tag}/${apk}` }],
    }],
  };
}

if (process.argv[1]?.endsWith('annuncio.mjs')) {
  const corpo = messaggio(JSON.parse(readFileSync(process.argv[2], 'utf8')), process.env.GITHUB_REPOSITORY ?? 'MashaUP/Life_is_Framed', process.env.TAG ?? 'v0.0.0', process.env.APK || 'Life_is_Framed.apk'), url = process.env.DISCORD_WEBHOOK_URL ?? '';
  if (process.argv.includes('--prova')) console.log(JSON.stringify(corpo, null, 2));
  else if (!url) console.log('::warning::Nessun annuncio: manca il segreto DISCORD_WEBHOOK_URL.');
  else if (!/^https:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/.test(url)) { console.log('::error::DISCORD_WEBHOOK_URL non è l’indirizzo di un webhook di Discord.'); process.exitCode = 1; }
  else { const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(20_000) }); if (r.status !== 200 && r.status !== 204) { console.log(`::error::Discord ha risposto ${r.status}: i file sono già nella release, manca solo l’annuncio.`); process.exitCode = 1; } else console.log('Annuncio mandato.'); }
}
