// Salvataggio e condivisione dei file prodotti. Nel browser è un normale download; nell'app Android le immagini vanno in Immagini/Life is Framed.
import { nativo } from './piattaforma.ts';

const CARTELLA = 'Life is Framed';

function inBase64(b: Blob): Promise<string> {
  return new Promise((si, no) => { const r = new FileReader(); r.onload = () => si(String(r.result).split(',')[1] ?? ''); r.onerror = () => no(new Error('Lettura del file non riuscita')); r.readAsDataURL(b); });
}

type Cartella = 'ExternalStorage' | 'Documents' | 'Cache' | 'Data';
/** Un nome ancora libero: su Android scrivere su un file che esiste lo sostituisce senza chiedere, e una foto già salvata andrebbe persa. */
async function libero(cartella: string, nome: string, dove: Cartella): Promise<string> {
  const { Filesystem, Directory } = await import('@capacitor/filesystem'), p = nome.lastIndexOf('.'), base = p > 0 ? nome.slice(0, p) : nome, est = p > 0 ? nome.slice(p) : '';
  for (let i = 1; i < 100; i++) { const n = i > 1 ? `${base} (${i})${est}` : nome; try { await Filesystem.stat({ path: `${cartella}/${n}`, directory: Directory[dove] }); } catch { return n; } }
  return `${base} ${Date.now()}${est}`;
}

/** Scrive a pezzi: un'unica stringa enorme farebbe finire la memoria della WebView. */
export async function scriviNativo(b: Blob, percorso: string, dove: Cartella): Promise<string> {
  const { Filesystem, Directory } = await import('@capacitor/filesystem'), PEZZO = 3 * 512 * 1024, directory = Directory[dove];
  const r = await Filesystem.writeFile({ path: percorso, directory, recursive: true, data: await inBase64(b.slice(0, PEZZO)) });
  try { for (let i = PEZZO; i < b.size; i += PEZZO) await Filesystem.appendFile({ path: percorso, directory, data: await inBase64(b.slice(i, i + PEZZO)) }); }
  catch (e) { await Filesystem.deleteFile({ path: percorso, directory }).catch(() => {}); throw e; } // spazio finito a metà: niente file monchi in giro
  return r.uri;
}

export interface EsitoSalvataggio { dove: string }

/** Salva in una cartella pubblica del telefono. Se il nome risulta occupato da un file che non si può toccare (app reinstallata), ci riprova con l'ora. */
async function inCartella(b: Blob, cartella: string, nome: string, dove: Cartella): Promise<void> {
  try { await scriviNativo(b, `${cartella}/${await libero(cartella, nome, dove)}`, dove); }
  catch { const p = nome.lastIndexOf('.'); await scriviNativo(b, `${cartella}/${nome.slice(0, p)} ${Date.now()}${nome.slice(p)}`, dove); }
}

export async function salvaFile(b: Blob, nome: string): Promise<EsitoSalvataggio> {
  if (nativo) {
    if (/^(?:image|video)\//.test(b.type)) { try { await inCartella(b, `Pictures/${CARTELLA}`, nome, 'ExternalStorage'); return { dove: `Galleria › Immagini/${CARTELLA}` }; } catch { /* permesso negato o cartella non accessibile: si prova con Documenti */ } }
    try { await inCartella(b, CARTELLA, nome, 'Documents'); return { dove: `Documenti/${CARTELLA}` }; } catch { if (!(await condividiFile(b, nome))) throw new Error('Il file non è stato salvato: Android non lascia scrivere qui e la condivisione è stata chiusa.'); return { dove: 'dove hai scelto tu' }; }
  }
  const u = URL.createObjectURL(b), a = document.createElement('a');
  a.href = u; a.download = nome; a.rel = 'noopener'; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 60_000);
  return { dove: 'Download' };
}

export function puoCondividere(b: Blob, nome: string): boolean {
  if (nativo) return true;
  try { return !!navigator.canShare?.({ files: [new File([b], nome, { type: b.type })] }); } catch { return false; }
}

const PASSATI = 'condivisi', GIORNO = 86_400_000;
/** Le copie passate ad altre app restano nella memoria temporanea, perché chi le riceve può leggerle con calma. Quelle di ieri non servono più a nessuno. */
async function sgombra(): Promise<void> {
  const { Filesystem, Directory } = await import('@capacitor/filesystem'), directory = Directory.Cache;
  try { for (const f of (await Filesystem.readdir({ path: PASSATI, directory })).files) if (Date.now() - f.mtime > GIORNO) await Filesystem.deleteFile({ path: `${PASSATI}/${f.name}`, directory }); } catch { /* la cartella non c'è ancora */ }
}

/** Apre il pannello di condivisione del sistema. Falso se la persona ci ripensa. */
export async function condividiFile(b: Blob, nome: string): Promise<boolean> {
  try {
    if (nativo) { await sgombra(); const uri = await scriviNativo(b, `${PASSATI}/${nome}`, 'Cache'), { Share } = await import('@capacitor/share'); await Share.share({ title: nome, files: [uri] }); return true; }
    await navigator.share({ files: [new File([b], nome, { type: b.type })], title: nome });
    return true;
  } catch (e) { if ((e as Error).name === 'AbortError' || /cancel/i.test((e as Error).message ?? '')) return false; throw e; }
}
