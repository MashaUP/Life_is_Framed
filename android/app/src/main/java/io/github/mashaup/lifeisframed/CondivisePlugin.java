package io.github.mashaup.lifeisframed;

import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.provider.OpenableColumns;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;

/**
 * Foto arrivate dal menu «Condividi» di Android. Le copia nella memoria temporanea dell'app, dove la pagina può leggerle,
 * e le cancella appena sono state importate. Accetta solo immagini offerte da altre app: mai percorsi di file.
 */
@CapacitorPlugin(name = "Condivise")
public class CondivisePlugin extends Plugin {

    private static final int QUANTE = 60;
    private static final long PESO = 150L * 1024 * 1024;

    private final List<Uri> attesa = new ArrayList<>();

    @Override
    public void load() {
        Intent intent = getActivity().getIntent();
        // Riaperta dall'elenco delle app recenti: Android ripresenta la vecchia condivisione, già importata
        if (intent != null && (intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0) {
            raccogli(intent);
        }
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        if (raccogli(intent)) {
            notifyListeners("arrivate", new JSObject());
        }
    }

    private boolean raccogli(Intent intent) {
        if (intent == null || intent.getType() == null || !intent.getType().startsWith("image/")) {
            return false;
        }
        List<Uri> nuove = new ArrayList<>();
        if (Intent.ACTION_SEND.equals(intent.getAction())) {
            nuove.add(una(intent));
        } else if (Intent.ACTION_SEND_MULTIPLE.equals(intent.getAction())) {
            List<Uri> tante = molte(intent);
            if (tante != null) {
                nuove.addAll(tante);
            }
        }
        synchronized (attesa) {
            for (Uri u : nuove) {
                if (u != null && ContentResolver.SCHEME_CONTENT.equals(u.getScheme()) && attesa.size() < QUANTE) {
                    attesa.add(u);
                }
            }
        }
        // Consumato: se Android ricrea la schermata, le stesse foto non si importano due volte
        intent.setAction(Intent.ACTION_MAIN);
        intent.setType(null);
        intent.removeExtra(Intent.EXTRA_STREAM);
        return true;
    }

    @SuppressWarnings("deprecation")
    private static Uri una(Intent intent) {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
            ? intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri.class)
            : (Uri) intent.getParcelableExtra(Intent.EXTRA_STREAM);
    }

    @SuppressWarnings("deprecation")
    private static List<Uri> molte(Intent intent) {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
            ? intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM, Uri.class)
            : intent.<Uri>getParcelableArrayListExtra(Intent.EXTRA_STREAM);
    }

    /** Copia le foto in attesa e dice alla pagina dove sono. I metodi dei plugin girano già fuori dal filo dell'interfaccia. */
    @PluginMethod
    public void prendi(PluginCall call) {
        List<Uri> foto;
        synchronized (attesa) {
            foto = new ArrayList<>(attesa);
            attesa.clear();
        }
        JSArray pronte = new JSArray();
        int perse = 0;
        for (int i = 0; i < foto.size(); i++) {
            Uri u = foto.get(i);
            try {
                String tipo = getContext().getContentResolver().getType(u);
                if (tipo == null || !tipo.startsWith("image/")) {
                    throw new IOException("Non è un'immagine");
                }
                File f = new File(cartella(), System.currentTimeMillis() + "-" + i);
                copia(u, f);
                JSObject o = new JSObject();
                o.put("percorso", f.getAbsolutePath());
                o.put("nome", nome(u));
                o.put("tipo", tipo);
                pronte.put(o);
            } catch (IOException | RuntimeException e) {
                perse++;
            }
        }
        JSObject r = new JSObject();
        r.put("foto", pronte);
        r.put("perse", perse);
        call.resolve(r);
    }

    /** Le copie non servono più: la pagina ha le sue. */
    @PluginMethod
    public void libera(PluginCall call) {
        File[] l = cartella().listFiles();
        if (l != null) {
            for (File f : l) {
                f.delete();
            }
        }
        call.resolve();
    }

    private File cartella() {
        File d = new File(getContext().getCacheDir(), "arrivate");
        d.mkdirs();
        return d;
    }

    private void copia(Uri da, File a) throws IOException {
        Context c = getContext();
        try (InputStream in = c.getContentResolver().openInputStream(da); OutputStream out = new FileOutputStream(a)) {
            if (in == null) {
                throw new IOException("Foto non leggibile");
            }
            byte[] b = new byte[64 * 1024];
            long tot = 0;
            int n;
            while ((n = in.read(b)) > 0) {
                tot += n;
                if (tot > PESO) {
                    throw new IOException("Foto troppo grande");
                }
                out.write(b, 0, n);
            }
        } catch (IOException | RuntimeException e) {
            a.delete();
            throw e;
        }
    }

    private String nome(Uri u) {
        try (Cursor c = getContext().getContentResolver().query(u, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (c != null && c.moveToFirst() && !c.isNull(0)) {
                return c.getString(0);
            }
        } catch (RuntimeException e) {
            // Alcune app non dicono il nome: ne basta uno qualsiasi
        }
        return "Foto";
    }
}
