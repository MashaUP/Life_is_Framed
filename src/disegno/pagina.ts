// Il disegnatore della pagina: l'unico che mette insieme sfondo, foto, soggetti ed elementi. Lo usano editor, anteprime, miniature ed esportazione.
import type { ElSoggetto, Elemento, Pagina } from '../nucleo/tipi.ts';
import { sfondo } from './carta.ts';
import { disegnaSoggetto, fotoDi, matriceDi } from './contorno.ts';
import { disegnaOverlay } from './effetti.ts';
import { disegnaContenuto } from './elementi.ts';
import { disegnaFoto, disegnaRitaglio, sagoma } from './foto.ts';
import { aParte } from './pennello.ts';
import type { Contesto, Fornitore, Pennello } from './tela.ts';

export interface OpzioniPagina {
  k: number;
  risorse: Fornitore;
  tempo?: number;
  animato?: boolean;
  finale?: boolean;
  bozza?: boolean;
  senzaSfondo?: boolean;
  /** Disegna solo alcuni elementi (miniature, confronto prima/dopo). */
  solo?: (e: Elemento) => boolean;
}

/** Disegna la pagina con l'angolo in alto a sinistra nell'origine corrente della tela. */
export function disegnaPagina(g: Pennello, pagina: Pagina, o: OpzioniPagina): void {
  const c: Contesto = { g, k: o.k, pagina, risorse: o.risorse, tempo: o.tempo ?? 0, animato: o.animato ?? false, finale: o.finale ?? false, bozza: o.bozza ?? false };
  g.save();
  g.scale(o.k, o.k);
  g.beginPath(); g.rect(0, 0, pagina.w, pagina.h); g.clip();
  if (!o.senzaSfondo) sfondo(c, pagina.sfondo, pagina.w, pagina.h);
  const base = g.getTransform();
  for (const e of pagina.elementi) if (e.visibile && (!o.solo || o.solo(e))) { try { disegnaElemento(c, e); } catch (x) { saltato(e, x); g.setTransform(base); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.shadowColor = 'transparent'; } }
  g.restore();
}

const saltati = new Set<string>();
/** Un elemento rovinato si salta e si segnala una volta sola: il resto della scena si vede lo stesso. */
function saltato(e: Elemento, x: unknown): void { if (saltati.has(e.id)) return; saltati.add(e.id); if (typeof reportError === 'function') reportError(x); }

function disegnaElemento(c: Contesto, e: Elemento): void {
  if (e.tipo === 'soggetto') { disegnaSoggetto(c, e); return; }
  if (e.tipo === 'overlay') { disegnaOverlay(c, e); return; }
  const dietro = e.dietro ? c.pagina.elementi.find((s): s is ElSoggetto => s.tipo === 'soggetto' && s.id === e.dietro) : undefined, ma = dietro ? c.risorse.maschera(dietro.maschera) : null, foto = dietro ? fotoDi(c.pagina, dietro) : undefined;
  if (dietro && ma && foto && dietro.maschera) {
    // Dietro il soggetto: si disegna a parte e si toglie la sagoma, così la persona resta davanti alla scritta.
    const m = matriceDi(foto), id = dietro.maschera;
    aParte(c, (h) => posa({ ...c, g: h }, e), (h) => { h.globalCompositeOperation = 'destination-out'; h.globalAlpha = 1; h.shadowColor = 'transparent'; h.transform(m[0], m[1], m[2], m[3], m[4], m[5]); disegnaRitaglio(h, sagoma(id, ma), foto); });
    return;
  }
  posa(c, e);
}

function posa(c: Contesto, e: Elemento): void {
  const { g } = c;
  g.save();
  let dy = 0, k = 1, a = 1;
  if (c.animato && e.anima !== 'nessuna') {
    const t = c.tempo + (e.seme % 10) * 0.37;
    if (e.anima === 'galleggia') dy = Math.sin(t * 1.7) * 8;
    else if (e.anima === 'pulsa') k = 1 + Math.sin(t * 2.6) * 0.035;
    else if (e.anima === 'lampeggia') a = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 3.2));
  }
  g.globalAlpha *= e.opacita * a;
  if (e.tipo === 'etichetta') g.translate(e.x, e.y + dy); // rotazione e scala le applica solo al testo
  else { const m = matriceDi({ x: e.x, y: e.y + dy, rot: e.rot, scala: e.scala * k }); g.transform(m[0], m[1], m[2], m[3], m[4], m[5]); }
  if (e.tipo === 'foto') disegnaFoto(c, e); else disegnaContenuto({ ...c, k: c.k * (e.tipo === 'etichetta' ? 1 : e.scala) }, e);
  g.restore();
}
