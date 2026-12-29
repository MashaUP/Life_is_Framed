package io.github.mashaup.lifeisframed;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.Base64;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * I ricordi che possono comparire fuori dall'app. Li sceglie la pagina, uno per giorno, con testo già scritto e foto piccola:
 * qui si tengono nella memoria privata dell'app, e si cancellano appena widget e promemoria sono spenti.
 */
final class RicordiFuori {

    private RicordiFuori() {}

    private static File cartella(Context c) {
        return new File(c.getFilesDir(), "ricordi");
    }

    static synchronized void salva(Context c, boolean widget, boolean promemoria, String vuoto, String canale, JSONArray giorni) throws IOException, JSONException {
        File d = cartella(c);
        svuota(d);
        if (!widget && !promemoria) {
            return;
        }
        if (!d.isDirectory() && !d.mkdirs()) {
            throw new IOException("La cartella dei ricordi non si crea");
        }
        JSONArray l = new JSONArray();
        for (int i = 0; i < giorni.length(); i++) {
            JSONObject g = giorni.getJSONObject(i);
            String giorno = g.optString("giorno");
            if (!giorno.matches("\\d{4}-\\d{2}-\\d{2}")) {
                continue;
            }
            String foto = g.optString("foto");
            if (!foto.isEmpty()) {
                scrivi(new File(d, giorno + ".jpg"), Base64.decode(foto, Base64.DEFAULT));
            }
            JSONObject o = new JSONObject();
            o.put("giorno", giorno);
            o.put("titolo", g.optString("titolo"));
            o.put("testo", g.optString("testo"));
            o.put("avvisa", g.optBoolean("avvisa"));
            l.put(o);
        }
        JSONObject t = new JSONObject();
        t.put("widget", widget);
        t.put("promemoria", promemoria);
        t.put("vuoto", vuoto);
        t.put("canale", canale);
        t.put("giorni", l);
        scrivi(new File(d, "elenco.json"), t.toString().getBytes(StandardCharsets.UTF_8));
    }

    /** L'elenco salvato, o null se è tutto spento. */
    static synchronized JSONObject leggi(Context c) {
        File f = new File(cartella(c), "elenco.json");
        if (!f.isFile()) {
            return null;
        }
        try (InputStream in = new FileInputStream(f)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] b = new byte[16 * 1024];
            for (int n; (n = in.read(b)) > 0; ) {
                out.write(b, 0, n);
            }
            return new JSONObject(new String(out.toByteArray(), StandardCharsets.UTF_8));
        } catch (IOException | JSONException e) {
            return null;
        }
    }

    /** Il ricordo di oggi; se oggi non c'è niente, quello di uno dei tre giorni appena passati. */
    static JSONObject diOggi(JSONObject elenco) {
        JSONArray l = elenco.optJSONArray("giorni");
        Calendar c = Calendar.getInstance();
        for (int prima = 0; l != null && prima <= 3; prima++) {
            String g = giorno(c.getTime());
            for (int i = 0; i < l.length(); i++) {
                JSONObject x = l.optJSONObject(i);
                if (x != null && g.equals(x.optString("giorno"))) {
                    return x;
                }
            }
            c.add(Calendar.DAY_OF_YEAR, -1);
        }
        return null;
    }

    static Bitmap foto(Context c, String giorno) {
        File f = new File(cartella(c), giorno + ".jpg");
        return giorno.matches("\\d{4}-\\d{2}-\\d{2}") && f.isFile() ? BitmapFactory.decodeFile(f.getAbsolutePath()) : null;
    }

    static String giorno(Date d) {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.ROOT).format(d);
    }

    private static void scrivi(File f, byte[] b) throws IOException {
        try (OutputStream out = new FileOutputStream(f)) {
            out.write(b);
        }
    }

    private static void svuota(File d) {
        File[] l = d.listFiles();
        if (l != null) {
            for (File f : l) {
                f.delete();
            }
        }
    }
}
