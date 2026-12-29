// Una storia in un file solo: una pagina HTML con le scene già disegnate, le scelte da toccare e un piccolo lettore. Si apre in qualunque browser, anche senza rete, e non chiama nessuno.
import { inBlob } from '../dati/risorse.ts';
import { postiOpzioni } from '../disegno/misure.ts';
import { linguaApp, t } from '../nucleo/lingue.ts';
import type { ElDialogo, Pagina, Progetto } from '../nucleo/tipi.ts';
import type { Avanti, Note } from './esporta.ts';
import { rendiPagina } from './rendi.ts';
import { bivio, seguente } from './sequenza.ts';

/** Il lato lungo di ogni immagine: nitida su un telefono e su un portatile, senza pesare troppo. */
const LATO = 1600;
/** Una scena del file: le immagini (una per battuta), dove si va dopo, le scelte con il loro posto in centesimi della pagina. */
export interface ScenaFile { nome: string; img: string[]; poi: number; scelte?: { testo: string; vai: number; x: number; y: number; w: number; h: number }[]; domanda?: string }

const dialoghi = (p: Pagina): ElDialogo[] => p.elementi.filter((e): e is ElDialogo => e.tipo === 'dialogo' && e.visibile && e.attiva >= 0 && e.battute.length > 1);
/** La pagina una battuta alla volta. */
export function battuteDi(p: Pagina): Pagina[] {
  const n = Math.max(1, ...dialoghi(p).map((e) => e.battute.length)); if (n < 2) return [p];
  return Array.from({ length: n }, (_, i) => ({ ...p, elementi: p.elementi.map((e) => (e.tipo === 'dialogo' && e.attiva >= 0 && e.battute.length > 1 ? { ...e, attiva: Math.min(i, e.battute.length - 1) } : e)) }));
}
/** Quante immagini conterrà il file: serve a dire quanto peserà. */
export const immaginiDi = (pagine: readonly Pagina[]): number => pagine.reduce((s, p) => s + battuteDi(p).length, 0);

/** Come si passa da una scena all'altra, senza le immagini. */
export function trama(pagine: readonly Pagina[]): Omit<ScenaFile, 'img'>[] {
  return pagine.map((p, i) => {
    const b = bivio(p), cento = (v: number, su: number): number => Math.round((v / su) * 10_000) / 100;
    return { nome: p.nome, poi: seguente(pagine, i) ?? -1, ...(b ? { domanda: b.domanda, scelte: postiOpzioni(b).map(({ i: k, r }) => ({ testo: b.opzioni[k]!.testo, vai: seguente(pagine, i, k) ?? -1, x: cento(Math.max(0, r.x), p.w), y: cento(Math.max(0, r.y), p.h), w: cento(Math.min(r.w, p.w), p.w), h: cento(Math.min(r.h, p.h), p.h) })) } : {}) };
  });
}

const inTesto = (b: Blob): Promise<string> => new Promise((si, no) => { const r = new FileReader(); r.onload = () => si(String(r.result)); r.onerror = () => no(new Error(t('Lettura del file non riuscita'))); r.readAsDataURL(b); });
const sicuro = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** I dati stanno dentro uno script: il segno «<» si scrive in codice, così nessun titolo può chiuderlo. */
const dati = (v: unknown): string => JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, ' ');

/** Il lettore. Sta nel file così com'è: niente librerie, niente rete, niente da installare. */
const LETTORE = `(function(){var S=window.STORIA,T=window.PAROLE,i=0,b=0,giro=[],foto=document.getElementById('foto'),box=document.getElementById('scena'),scelte=document.getElementById('scelte'),dice=document.getElementById('dice'),fine=document.getElementById('fine'),punti=document.getElementById('punti');
function posa(){var s=S[i],q=foto.naturalWidth/foto.naturalHeight||1,W=box.clientWidth,H=box.clientHeight,w=Math.min(W,H*q),h=w/q;scelte.style.width=w+'px';scelte.style.height=h+'px';}
function mostra(){var s=S[i],ultima=b>=s.img.length-1;foto.src=s.img[b];foto.alt=s.nome;fine.hidden=true;scelte.textContent='';if(ultima&&s.scelte){s.scelte.forEach(function(o){var k=document.createElement('button');k.type='button';k.setAttribute('aria-label',o.testo);k.style.left=o.x+'%';k.style.top=o.y+'%';k.style.width=o.w+'%';k.style.height=o.h+'%';k.onclick=function(e){e.stopPropagation();vai(o.vai);};scelte.appendChild(k);});dice.textContent=(s.domanda?s.domanda+' ':'')+T.scegli;}else dice.textContent=s.nome;punti.textContent=T.scena.replace('{1}',giro.length+1);}
function vai(n){if(n<0){fine.hidden=false;fine.querySelector('button').focus();return;}giro.push(i);i=n;b=0;mostra();}
function avanti(){var s=S[i];if(!fine.hidden)return;if(b<s.img.length-1){b++;mostra();return;}if(s.scelte)return;vai(s.poi);}
function indietro(){if(!fine.hidden){fine.hidden=true;return;}if(b>0){b--;mostra();return;}if(giro.length){i=giro.pop();b=S[i].img.length-1;mostra();}}
function capo(e){if(e)e.stopPropagation();giro=[];i=0;b=0;mostra();}
box.addEventListener('click',function(e){var r=box.getBoundingClientRect();if(e.clientX-r.left<r.width*0.28)indietro();else avanti();});
document.getElementById('prima').onclick=indietro;document.getElementById('dopo').onclick=avanti;fine.querySelector('button').onclick=capo;
document.addEventListener('keydown',function(e){if(e.key==='ArrowRight'||(e.key===' '&&e.target===document.body)){e.preventDefault();avanti();}else if(e.key==='ArrowLeft'){e.preventDefault();indietro();}else if(e.key==='Home')capo();});
foto.onload=posa;addEventListener('resize',posa);mostra();})();`;
const VESTE = `html,body{margin:0;height:100%;background:#05070f;color:#f2f3fb;font:16px/1.4 system-ui,sans-serif}body{display:flex;flex-direction:column}#scena{flex:1;min-height:0;position:relative;display:grid;place-items:center;cursor:pointer;touch-action:manipulation}#foto{width:100%;height:100%;object-fit:contain;display:block;position:absolute;inset:0}#scelte{position:relative;pointer-events:none}#scelte button{position:absolute;pointer-events:auto;box-sizing:border-box;min-height:44px;min-width:44px;padding:0;border:2px dashed rgba(255,255,255,.55);border-radius:10px;background:rgba(255,255,255,.04);cursor:pointer}#scelte button:hover,#scelte button:focus-visible{background:rgba(255,255,255,.2);border-style:solid;outline:none}footer{display:flex;align-items:center;gap:12px;padding:8px 12px calc(8px + env(safe-area-inset-bottom))}footer p{margin:0;flex:1;min-width:0}footer span{opacity:.7;white-space:nowrap}footer button,#fine button{min-width:44px;min-height:44px;border:1px solid rgba(255,255,255,.35);border-radius:10px;background:#1b2238;color:inherit;font:inherit;padding:0 14px;cursor:pointer}#fine{position:absolute;inset:0;display:grid;place-content:center;gap:14px;text-align:center;background:rgba(5,7,15,.82);z-index:2}#fine[hidden]{display:none}`;

export async function storiaInUnFile(p: Progetto, titolo: string, avanti: Avanti | undefined, note: Note | undefined): Promise<Blob> {
  const forma = trama(p.pagine), tot = immaginiDi(p.pagine), scene: ScenaFile[] = []; let fatte = 0;
  for (const [i, q] of p.pagine.entries()) {
    const img: string[] = [];
    for (const x of battuteDi(q)) {
      const k = LATO / Math.max(q.w, q.h), r = await rendiPagina(x, { w: Math.round(q.w * k), h: Math.round(q.h * k), adatta: 'contieni', colore: '#05070f' });
      try { img.push(await inTesto(await inBlob(r.tela, 'image/jpeg', 0.86))); } finally { r.tela.width = 0; }
      if (note) { note.ridotta ||= r.ridotta; note.mancano += r.mancano.length; } avanti?.(++fatte, tot);
    }
    scene.push({ ...forma[i]!, img });
  }
  const parole = { scegli: t('Tocca una risposta per andare avanti.'), scena: t('Scena {1}') };
  return new Blob([`<!DOCTYPE html>
<html lang="${linguaApp()}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'"><title>${sicuro(titolo)}</title><style>${VESTE}</style></head>
<body><main id="scena"><img id="foto" alt=""><div id="scelte"></div><div id="fine" hidden><p>${sicuro(t('Fine'))}</p><button type="button">${sicuro(t('Ricomincia'))}</button></div></main>
<footer><button type="button" id="prima" aria-label="${sicuro(t('Indietro'))}">&#8592;</button><p id="dice" role="status"></p><span id="punti"></span><button type="button" id="dopo" aria-label="${sicuro(t('Avanti'))}">&#8594;</button></footer>
<script>window.STORIA=${dati(scene)};window.PAROLE=${dati(parole)};</script><script>${LETTORE}</script></body></html>`], { type: 'text/html' });
}
