package io.github.mashaup.lifeisframed;

import android.app.Activity;
import android.app.KeyguardManager;
import android.app.NotificationManager;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.OpenableColumns;
import android.view.Window;
import android.view.WindowManager;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Locale;
import org.json.JSONException;

/**
 * Quello che solo il telefono sa fare: lo sblocco con impronta o codice, la schermata nascosta tra le app recenti,
 * le scorciatoie dell'icona, i file .lifeframed aperti da un'altra app, il ricordo sulla schermata principale e il promemoria.
 */
@CapacitorPlugin(name = "Telefono", permissions = { @Permission(alias = "avvisi", strings = { "android.permission.POST_NOTIFICATIONS" }) })
public class TelefonoPlugin extends Plugin {

    /** Davanti al nome di ogni richiesta: scorciatoie, widget e notifica aprono l'app con una di queste. */
    static final String AZIONE = "io.github.mashaup.lifeisframed.";
    private static final long UN_GIORNO = 24L * 60 * 60 * 1000;

    private String azione = "";
    private Uri file;

    @Override
    public void load() {
        Intent intent = getActivity().getIntent();
        // Riaperta dall'elenco delle app recenti: Android ripresenta la vecchia richiesta, già servita
        if (intent != null && (intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0) {
            raccogli(intent);
        }
        pulisci(getContext().getExternalFilesDir(Environment.DIRECTORY_PICTURES), UN_GIORNO);
        pulisci(aperti(), UN_GIORNO);
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        if (raccogli(intent)) {
            notifyListeners("arrivo", new JSObject(), true);
        }
    }

    private synchronized boolean raccogli(Intent intent) {
        if (intent == null || intent.getAction() == null) {
            return false;
        }
        String a = intent.getAction();
        if (a.startsWith(AZIONE)) {
            azione = a.substring(AZIONE.length()).toLowerCase(Locale.ROOT);
        } else if (Intent.ACTION_VIEW.equals(a) && intent.getData() != null && ContentResolver.SCHEME_CONTENT.equals(intent.getData().getScheme())) {
            file = intent.getData();
        } else {
            return false;
        }
        // Consumato: se Android ricrea la schermata non si ripete
        intent.setAction(Intent.ACTION_MAIN);
        intent.setData(null);
        return true;
    }

    /** Che cosa ha chiesto chi ha toccato una scorciatoia, il widget o la notifica. */
    @PluginMethod
    public void azione(PluginCall call) {
        JSObject r = new JSObject();
        synchronized (this) {
            r.put("azione", azione);
            azione = "";
        }
        call.resolve(r);
    }

    /** Copia il file aperto da un'altra app dove la pagina può leggerlo. Un backup può essere grande: si fa in un filo a parte. */
    @PluginMethod
    public void file(PluginCall call) {
        final Uri u;
        synchronized (this) {
            u = file;
            file = null;
        }
        if (u == null) {
            rispondi(call, "", "");
            return;
        }
        new Thread(() -> {
            try {
                File f = new File(aperti(), System.currentTimeMillis() + ".lifeframed");
                copia(u, f);
                rispondi(call, f.getAbsolutePath(), nome(u));
            } catch (IOException | RuntimeException e) {
                call.reject("Il file non si riesce a leggere.", "file");
            }
        }).start();
    }

    @PluginMethod
    public void liberaFile(PluginCall call) {
        pulisci(aperti(), 0);
        call.resolve();
    }

    private static void rispondi(PluginCall call, String percorso, String nome) {
        JSObject r = new JSObject();
        r.put("percorso", percorso);
        r.put("nome", nome);
        call.resolve(r);
    }

    /** L'impronta, il viso o il codice del telefono: la schermata è di Android, l'app riceve solo un sì o un no. */
    @SuppressWarnings("deprecation")
    @PluginMethod
    public void sblocca(PluginCall call) {
        KeyguardManager k = (KeyguardManager) getContext().getSystemService(Context.KEYGUARD_SERVICE);
        Intent i = k != null && k.isDeviceSecure() ? k.createConfirmDeviceCredentialIntent(call.getString("titolo", ""), call.getString("testo", "")) : null;
        if (i == null) {
            JSObject r = new JSObject();
            r.put("si", false);
            r.put("manca", true);
            call.resolve(r);
            return;
        }
        startActivityForResult(call, i, "sbloccato");
    }

    @ActivityCallback
    private void sbloccato(PluginCall call, ActivityResult esito) {
        if (call == null) {
            return;
        }
        JSObject r = new JSObject();
        r.put("si", esito.getResultCode() == Activity.RESULT_OK);
        call.resolve(r);
    }

    /** Con il diario chiuso la schermata non compare tra le app recenti e non si fotografa. */
    @PluginMethod
    public void nascondi(PluginCall call) {
        boolean si = Boolean.TRUE.equals(call.getBoolean("si", false));
        getActivity()
            .runOnUiThread(() -> {
                Window w = getActivity().getWindow();
                if (si) {
                    w.addFlags(WindowManager.LayoutParams.FLAG_SECURE);
                } else {
                    w.clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
                }
                call.resolve();
            });
    }

    /** I pochi ricordi scelti dalla pagina, per il widget e per il promemoria. Spenti tutti e due, si cancella ogni cosa. */
    @PluginMethod
    public void ricordi(PluginCall call) {
        Context c = getContext();
        try {
            RicordiFuori.salva(c, Boolean.TRUE.equals(call.getBoolean("widget", false)), Boolean.TRUE.equals(call.getBoolean("promemoria", false)), call.getString("vuoto", ""), call.getString("canale", ""), call.getArray("giorni", new JSArray()));
        } catch (IOException | JSONException e) {
            call.reject("I ricordi per la schermata del telefono non si riescono a salvare.", e);
            return;
        }
        RicordoWidget.aggiorna(c);
        Promemoria.programma(c);
        JSObject r = new JSObject();
        r.put("widget", RicordoWidget.quanti(c));
        call.resolve(r);
    }

    /** Il permesso di mandare notifiche: si chiede solo a chi accende il promemoria. */
    @PluginMethod
    public void avvisi(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("avvisi") != PermissionState.GRANTED) {
            requestPermissionForAlias("avvisi", call, "avvisiChiesti");
        } else {
            avvisiChiesti(call);
        }
    }

    @PermissionCallback
    private void avvisiChiesti(PluginCall call) {
        NotificationManager n = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
        JSObject r = new JSObject();
        r.put("si", n != null && n.areNotificationsEnabled());
        call.resolve(r);
    }

    private File aperti() {
        File d = new File(getContext().getCacheDir(), "aperti");
        d.mkdirs();
        return d;
    }

    /** Toglie i file più vecchi di tanto: gli scatti già importati e i file già letti. */
    private static void pulisci(File d, long eta) {
        File[] l = d == null ? null : d.listFiles();
        if (l == null) {
            return;
        }
        for (File f : l) {
            if (f.isFile() && System.currentTimeMillis() - f.lastModified() >= eta) {
                f.delete();
            }
        }
    }

    private void copia(Uri da, File a) throws IOException {
        try (InputStream in = getContext().getContentResolver().openInputStream(da); OutputStream out = new FileOutputStream(a)) {
            if (in == null) {
                throw new IOException("File non leggibile");
            }
            byte[] b = new byte[64 * 1024];
            for (int n; (n = in.read(b)) > 0; ) {
                out.write(b, 0, n);
            }
        }
    }

    private String nome(Uri u) {
        try (Cursor c = getContext().getContentResolver().query(u, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (c != null && c.moveToFirst() && !c.isNull(0)) {
                return c.getString(0);
            }
        } catch (RuntimeException e) {
            // chi manda il file non dice come si chiama
        }
        return "";
    }
}
