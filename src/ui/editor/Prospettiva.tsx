// La finestra «Raddrizza»: si portano quattro angoli su un quadro, un cartello, una pagina, e la foto si mette dritta. L'originale non si tocca mai.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as KeyDi, type PointerEvent as PuntaDi, type ReactElement } from 'react';
import { apriImmagine, ErroreImmagine, perEditor, prendiMaschera, quandoPronta, registraMaschera, salvaTela } from '../../dati/risorse.ts';
import { prendi } from '../../dati/db.ts';
import { riquadroSoggetto } from '../../disegno/contorno.ts';
import { daFoto, girata } from '../../disegno/foto.ts';
import { creaTela } from '../../disegno/tela.ts';
import { INTERA, inversaP, misuraDritta, perP, raddrizza, raddrizzaMaschera, vaBene, versoAngoli, type Angoli, type Proiezione } from '../../immagini/prospettiva.ts';
import { misuraMaschera, riquadroMaschera } from '../../maschere/maschera.ts';
import { ritaglioPer } from '../../modelli/pagine.ts';
import { applica, inversa } from '../../nucleo/matrice.ts';
import type { ElFoto, ElSoggetto, Elemento, Id, Punto } from '../../nucleo/tipi.ts';
import { segnalaErrore } from '../avvisi.tsx';
import { Cursore, Finestra } from '../comuni.tsx';
import { useStabile } from '../usa.ts';
import { useEditore, type Editore } from './stato.ts';

/** Come la foto è stata raddrizzata, se lo è stata e se nel frattempo non è stata sostituita con un'altra. */
export const prospettivaDi = (f: ElFoto): NonNullable<ElFoto['prospettiva']> | null => (f.prospettiva && f.prospettiva.per === f.risorsa ? f.prospettiva : null);

const NOMI = ['Angolo in alto a sinistra', 'Angolo in alto a destra', 'Angolo in basso a destra', 'Angolo in basso a sinistra'];

export function Prospettiva({ foto, chiudi }: { foto: ElFoto; chiudi: () => void }): ReactElement {
  const ed = useEditore(), gia = prospettivaDi(foto), da = gia?.da ?? foto.risorsa!, origine = gia ? { w: gia.w, h: gia.h } : foto.origine;
  // Si lavora sulla foto come si vede, giri e specchio compresi; i conti si fanno sull'originale
  const vista = useMemo(() => { const m = daFoto({ w: 1, h: 1, giri: foto.giri, specchio: foto.specchio, ritaglio: { x: 0, y: 0, w: 1, h: 1 } }), i = inversa(m); const su = (p: Punto): Punto => { const q = applica(m, p); return { x: q.x + 0.5, y: q.y + 0.5 }; }, giu = (p: Punto): Punto => applica(i, { x: p.x - 0.5, y: p.y - 0.5 }), quale = (p: Punto): number => INTERA.findIndex((c) => Math.abs(c.x - p.x) + Math.abs(c.y - p.y) < 0.01);
    return { misura: girata({ giri: foto.giri, origine }), /** Gli angoli dell'originale come si vedono qui, ognuno al suo nuovo posto. */ inVista: (a: Angoli) => INTERA.map((c) => su(a[quale(giu(c))]!)) as unknown as Angoli, inOriginale: (a: Angoli) => INTERA.map((c) => giu(a[quale(su(c))]!)) as unknown as Angoli, giu: [i[0], i[2], i[4] - (i[0] + i[2]) / 2, i[1], i[3], i[5] - (i[1] + i[3]) / 2, 0, 0, 1] as const satisfies Proiezione };
  }, [foto.giri, foto.specchio, origine.w, origine.h]); // eslint-disable-line react-hooks/exhaustive-deps -- contano solo le misure
  const [q, setQ] = useState<Angoli>(() => (gia ? vista.inVista(gia.angoli) : null) ?? [{ x: 0.12, y: 0.12 }, { x: 0.88, y: 0.12 }, { x: 0.88, y: 0.88 }, { x: 0.12, y: 0.88 }]), [stira, setStira] = useState(gia?.stira ?? 0), [attivo, setAttivo] = useState<number | null>(null), [lavora, setLavora] = useState(false), [, pronta] = useState(0);
  const grande = useRef<HTMLCanvasElement>(null), piccola = useRef<HTMLCanvasElement>(null), lente = useRef<HTMLCanvasElement>(null), campo = useRef<HTMLDivElement>(null), buona = vaBene(q), img = perEditor.immagine(da);
  useEffect(() => quandoPronta(() => pronta((x) => x + 1)), []);
  const disegna = useStabile((): void => {
    const t = grande.current, i = perEditor.immagine(da); if (!t || !i) return; const { w, h } = vista.misura, z = Math.min(1, 1500 / Math.max(w, h)); t.width = Math.round(w * z); t.height = Math.round(h * z);
    const g = t.getContext('2d')!, m = daFoto({ w: 1, h: 1, giri: foto.giri, specchio: foto.specchio, ritaglio: { x: 0, y: 0, w: 1, h: 1 } }); g.setTransform(t.width, 0, 0, t.height, t.width / 2, t.height / 2); g.transform(m[0], m[1], m[2], m[3], m[4], m[5]); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, 1, 1);
  });
  useEffect(() => { disegna(); }, [disegna, img]);
  // L'anteprima del risultato, piccola ma vera
  useEffect(() => {
    const t = piccola.current; if (!t || !img || !buona) return; const lato = 420, k = Math.min(1, 700 / Math.max(img.width, img.height)), a = creaTela(img.width * k, img.height * k); a.g.drawImage(img, 0, 0, a.tela.width, a.tela.height); const s = a.g.getImageData(0, 0, a.tela.width, a.tela.height), d = misuraDritta(q, vista.misura.w, vista.misura.h, stira), z = lato / Math.max(d.w, d.h), W = Math.max(8, Math.round(d.w * z)), H = Math.max(8, Math.round(d.h * z));
    const px = raddrizza(s.data, s.width, s.height, perP(vista.giu, versoAngoli(q)), W, H); // dal rettangolo alla foto come si vede, e da lì all'originale
    t.width = W; t.height = H; t.getContext('2d')!.putImageData(new ImageData(px, W, H), 0, 0); a.tela.width = 0;
  }, [q, stira, img, buona, vista]);
  useEffect(() => { const l = lente.current, t = grande.current; if (!l || !t || attivo === null) return; const p = q[attivo]!, g = l.getContext('2d')!, r = 26 * (t.width / Math.max(1, t.clientWidth)); l.width = 220; l.height = 220; g.fillStyle = '#05070f'; g.fillRect(0, 0, 220, 220); g.drawImage(t, p.x * t.width - r, p.y * t.height - r, 2 * r, 2 * r, 0, 0, 220, 220); g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(110, 82); g.lineTo(110, 138); g.moveTo(82, 110); g.lineTo(138, 110); g.stroke(); });
  const metti = (i: number, p: Punto): void => { const v = { x: Math.max(0, Math.min(1, p.x)), y: Math.max(0, Math.min(1, p.y)) }; setQ((o) => o.map((x, j) => (j === i ? v : x)) as unknown as Angoli); };
  const prendiAngolo = (i: number) => (e: PuntaDi<HTMLButtonElement>): void => { if (e.button) return; e.preventDefault(); const b = e.currentTarget, r = campo.current!.getBoundingClientRect(), p0 = q[i]!, x0 = e.clientX, y0 = e.clientY; b.focus(); b.setPointerCapture(e.pointerId); setAttivo(i); const m = (x: PointerEvent): void => metti(i, { x: p0.x + (x.clientX - x0) / r.width, y: p0.y + (x.clientY - y0) / r.height }), f = (): void => { b.removeEventListener('pointermove', m); b.removeEventListener('pointerup', f); b.removeEventListener('pointercancel', f); setAttivo(null); }; b.addEventListener('pointermove', m); b.addEventListener('pointerup', f); b.addEventListener('pointercancel', f); };
  const tasti = (i: number) => (e: KeyDi): void => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault(); const k = e.shiftKey ? 0.02 : 0.003; metti(i, { x: q[i]!.x + d[0]! * k, y: q[i]!.y + d[1]! * k }); };
  const fai = async (x: Angoli | null): Promise<void> => { setLavora(true); await new Promise((si) => setTimeout(si, 30)); try { await applicaProspettiva(ed, foto.id, x && vista.inOriginale(x), stira); chiudi(); } catch (e) { segnalaErrore(e); setLavora(false); } };
  return (
    <Finestra titolo="Raddrizza" ampia nome="raddrizza" chiudi={chiudi} piede={<>{gia && <button type="button" className="p" disabled={lavora} onClick={() => void fai(null)}>Torna alla foto com’era</button>}<button type="button" className="p primo" disabled={lavora || !buona || !img} aria-busy={lavora} onClick={() => void fai(q)}>{lavora ? 'Raddrizzo…' : 'Raddrizza'}</button></>}>
      <div className="raddrizza">
        <div className="foto-intera"><div ref={campo} style={{ aspectRatio: `${vista.misura.w} / ${vista.misura.h}`, ['--r' as string]: vista.misura.w / vista.misura.h }}>
          <canvas ref={grande} role="img" aria-label="La foto con i quattro angoli" />
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d={`M0 0H100V100H0Z M${q.map((p) => `${p.x * 100} ${p.y * 100}`).join(' L')} Z`} fillRule="evenodd" className="fuori" /><path d={`M${q.map((p) => `${p.x * 100} ${p.y * 100}`).join(' L')} Z`} className={buona ? 'bordo-q' : 'bordo-q storto'} /></svg>
          {q.map((p, i) => <button key={NOMI[i]} type="button" className="angolo" aria-label={`${NOMI[i]}. Spostalo con le frecce`} style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }} onPointerDown={prendiAngolo(i)} onKeyDown={tasti(i)} />)}
          {attivo !== null && <canvas ref={lente} className="lente" style={q[attivo]!.x < 0.5 && q[attivo]!.y < 0.5 ? { right: 8 } : { left: 8 }} aria-hidden="true" />}
        </div></div>
        <div className="colonna">
          <p className="tenue">Porta i quattro angoli su quelli di un quadro, un cartello, una pagina o una finestra.</p>
          <div className="dritta">{buona ? <canvas ref={piccola} role="img" aria-label="Come diventa" /> : <p className="minuto" role="status">Gli angoli si incrociano: rimettili in ordine, uno per parte.</p>}</div>
          <Cursore nome="Più largo o più alto" valore={stira * 100} min={-100} max={100} base={0} cambia={(v) => setStira(v / 100)} />
          <button type="button" className="p piccolo" onClick={() => { setQ(INTERA); setStira(0); }}>Angoli sui bordi della foto</button>
          <p className="minuto">Le selezioni che hai fatto si raddrizzano con la foto. L’originale resta: puoi tornarci quando vuoi.</p>
        </div>
      </div>
    </Finestra>
  );
}

/** Crea la foto raddrizzata e porta con sé selezioni, nomi e azioni. Con «null» torna all'originale. */
export async function applicaProspettiva(ed: Editore, id: Id, angoli: Angoli | null, stira: number): Promise<void> {
  const p = ed.pagina, f = p.elementi.find((e): e is ElFoto => e.id === id && e.tipo === 'foto'); if (!f?.risorsa) return;
  const gia = prospettivaDi(f), da = gia?.da ?? f.risorsa, o = gia ? { w: gia.w, h: gia.h } : f.origine; let nuova = { id: da, ...o };
  // Dal rettangolo nuovo all'originale, e dall'originale alla foto com'è adesso
  const verso: Proiezione = angoli ? versoAngoli(angoli) : versoAngoli(INTERA), ora: Proiezione = gia ? inversaP(versoAngoli(gia.angoli)) : versoAngoli(INTERA), misto = perP(ora, verso);
  if (angoli) {
    const r = await prendi('risorse', da), blob = r?.blob ?? (da.startsWith('demo:') ? await (await fetch(new URL(`demo/${da.slice(5)}.jpg`, document.baseURI))).blob() : null); if (!blob) throw new ErroreImmagine('La foto non c’è più nell’archivio.');
    const i = await apriImmagine(blob), k = Math.min(1, Math.sqrt(24e6 / (i.width * i.height))), a = creaTela(i.width * k, i.height * k); a.g.imageSmoothingQuality = 'high'; a.g.drawImage(i, 0, 0, a.tela.width, a.tela.height); if ('close' in i) i.close();
    const s = a.g.getImageData(0, 0, a.tela.width, a.tela.height); a.tela.width = 0; const gira = f.giri % 2 ? -1 : 1, d = misuraDritta(angoli, s.width, s.height, stira * gira), px = raddrizza(s.data, s.width, s.height, verso, d.w, d.h), t = creaTela(d.w, d.h); t.g.putImageData(new ImageData(px, d.w, d.h), 0, 0);
    const salvata = await salvaTela(t.tela, 'foto', r?.nome || f.nome, /png|webp/.test(blob.type) ? 'image/png' : 'image/jpeg'); t.tela.width = 0; nuova = { id: salvata.id, w: d.w, h: d.h };
  }
  const maschere = new Map<Id, { maschera: Id; riquadro: ElSoggetto['riquadro'] }>(), m = misuraMaschera(nuova.w, nuova.h);
  for (const e of p.elementi) if (e.tipo === 'soggetto' && e.foto === id && e.maschera) { const v = await prendiMaschera(e.maschera); if (!v) continue; const n = raddrizzaMaschera(v, misto, m.w, m.h), r = riquadroMaschera(n); maschere.set(e.id, { maschera: registraMaschera(n), riquadro: r?.riquadro ?? null }); }
  ed.modifica(angoli ? 'Raddrizza la foto' : 'Foto com’era', (q) => {
    const vecchia = q.elementi.find((e): e is ElFoto => e.id === id && e.tipo === 'foto'); if (!vecchia) return q;
    const g = girata({ giri: vecchia.giri, origine: nuova }), rapporto = g.w / g.h, area = vecchia.w * vecchia.h, forma = vecchia.principale ? { w: vecchia.w, h: vecchia.h } : { w: Math.sqrt(area * rapporto), h: Math.sqrt(area / rapporto) }, { prospettiva: _prima, ...resto } = vecchia;
    const n: ElFoto = { ...resto, ...forma, risorsa: nuova.id, origine: { w: nuova.w, h: nuova.h }, ritaglio: ritaglioPer(g.w, g.h, forma.w, forma.h), ...(angoli ? { prospettiva: { per: nuova.id, da, w: o.w, h: o.h, angoli: [...angoli] as [Punto, Punto, Punto, Punto], stira } } : {}) };
    const dopo = { ...q, elementi: q.elementi.map((e): Elemento => (e.id === id ? n : e.tipo === 'soggetto' && maschere.has(e.id) ? { ...e, ...maschere.get(e.id)! } : e)) };
    // Nomi e azioni seguono il loro soggetto di quanto si è spostato
    const passo = new Map<Id, Punto>(); for (const e of q.elementi) if (e.tipo === 'soggetto' && maschere.has(e.id)) { const a = riquadroSoggetto(q, e), s = dopo.elementi.find((x): x is ElSoggetto => x.id === e.id && x.tipo === 'soggetto')!, b = riquadroSoggetto(dopo, s); if (a && b) passo.set(e.id, { x: b.x + b.w / 2 - a.x - a.w / 2, y: b.y + b.h / 2 - a.y - a.h / 2 }); }
    return { ...dopo, elementi: dopo.elementi.map((e) => { const d = e.soggetto ? passo.get(e.soggetto) : undefined; return d ? { ...e, x: Math.max(40, Math.min(q.w - 40, e.x + d.x)), y: Math.max(40, Math.min(q.h - 40, e.y + d.y)) } : e; }) };
  });
}
