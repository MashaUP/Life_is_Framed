package io.github.mashaup.lifeisframed;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

/**
 * Impostazioni › Aggiornamenti. Scarica l'APK di una versione dalla pagina delle release, confronta l'impronta SHA-256 pubblicata accanto,
 * controlla che sia la stessa app con la stessa firma, e lo passa ad Android: installare lo decide chi usa il telefono.
 * L'indirizzo è scritto qui e dalla pagina arriva solo il numero di versione: nient'altro si può scaricare da questa strada.
 */
@CapacitorPlugin(name = "Aggiorna")
public class AggiornaPlugin extends Plugin {

    private static final String DOVE = "https://github.com/MashaUP/Life_is_Framed/releases/download/v%s/Life_is_Framed.apk";
    private static final long MASSIMO = 600L * 1024 * 1024;

    private volatile boolean fermo;
    private Thread lavoro;

    /** Un motivo che la pagina sa spiegare a parole. */
    private static class Guaio extends Exception {

        final String codice;

        Guaio(String codice, String testo) {
            super(testo);
            this.codice = codice;
        }
    }

    @Override
    public void load() {
        // Un APK già installato, o più vecchio, non serve più
        File f = pronto();
        if (f != null && confronta(versioneDi(f), mia()) <= 0) {
            svuota();
        }
    }

    @PluginMethod
    public void pronta(PluginCall call) {
        File f = pronto();
        JSObject r = new JSObject();
        r.put("versione", f == null ? "" : versioneDi(f));
        call.resolve(r);
    }

    @PluginMethod
    public void ferma(PluginCall call) {
        fermo = true;
        call.resolve();
    }

    @PluginMethod
    public synchronized void scarica(PluginCall call) {
        String v = call.getString("versione", "");
        if (v == null || !v.matches("\\d{1,4}\\.\\d{1,4}\\.\\d{1,4}")) {
            call.reject("Il numero di versione non è valido.", "versione");
            return;
        }
        if (lavoro != null && lavoro.isAlive()) {
            call.reject("Lo sto già scaricando.", "gia");
            return;
        }
        fermo = false;
        lavoro = new Thread(() -> tutto(call, v));
        lavoro.start();
    }

    private void tutto(PluginCall call, String v) {
        File d = cartella();
        File parte = new File(d, "parte");
        try {
            svuota();
            String indirizzo = String.format(Locale.ROOT, DOVE, v);
            String attesa = testo(indirizzo + ".sha256").trim().toLowerCase(Locale.ROOT);
            if (!attesa.matches("(?s)[0-9a-f]{64}(\\s.*)?")) {
                throw new Guaio("impronta", "L'impronta pubblicata non si legge.");
            }
            String vera = prendi(indirizzo, parte);
            if (!attesa.startsWith(vera)) {
                throw new Guaio("impronta", "L'impronta non coincide.");
            }
            controlla(parte, v);
            File f = new File(d, v + ".apk");
            if (!parte.renameTo(f)) {
                throw new IOException("Il file non si sposta");
            }
            JSObject r = new JSObject();
            r.put("byte", f.length());
            call.resolve(r);
        } catch (Guaio g) {
            svuota();
            call.reject(g.getMessage(), g.codice);
        } catch (IOException | NoSuchAlgorithmException | RuntimeException e) {
            boolean pieno = d.getUsableSpace() < 5L * 1024 * 1024;
            svuota();
            call.reject("Lo scaricamento non è riuscito.", fermo ? "fermato" : pieno ? "spazio" : "rete");
        }
    }

    private static HttpURLConnection apri(String indirizzo) throws IOException, Guaio {
        HttpURLConnection c = (HttpURLConnection) new URL(indirizzo).openConnection();
        c.setConnectTimeout(15_000);
        c.setReadTimeout(30_000);
        c.setInstanceFollowRedirects(true);
        int stato = c.getResponseCode();
        String host = c.getURL().getHost();
        boolean github = "github.com".equals(host) || host.endsWith(".githubusercontent.com");
        if (stato != HttpURLConnection.HTTP_OK || !github || !"https".equals(c.getURL().getProtocol())) {
            c.disconnect();
            if (stato == 404) {
                throw new Guaio("manca", "Il file non c'è.");
            }
            if (stato == 403 || stato == 429) {
                throw new Guaio("troppe", "Troppe richieste.");
            }
            throw new IOException("Risposta " + stato);
        }
        return c;
    }

    private static String testo(String indirizzo) throws IOException, Guaio {
        HttpURLConnection c = apri(indirizzo);
        try (InputStream in = c.getInputStream()) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] b = new byte[1024];
            for (int n; out.size() < 4096 && (n = in.read(b)) > 0; ) {
                out.write(b, 0, n);
            }
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        } finally {
            c.disconnect();
        }
    }

    /** Scarica e intanto calcola l'impronta: il file non si rilegge. */
    private String prendi(String indirizzo, File a) throws IOException, Guaio, NoSuchAlgorithmException {
        HttpURLConnection c = apri(indirizzo);
        MessageDigest sha = MessageDigest.getInstance("SHA-256");
        try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(a)) {
            long totale = Math.max(0, c.getContentLengthLong());
            long fatti = 0;
            long detto = 0;
            if (totale > MASSIMO) {
                throw new IOException("Troppo grande");
            }
            if (totale > 0 && a.getParentFile().getUsableSpace() < totale + 20L * 1024 * 1024) {
                throw new Guaio("spazio", "Non c'è posto.");
            }
            byte[] b = new byte[64 * 1024];
            for (int n; (n = in.read(b)) > 0; ) {
                if (fermo || (fatti += n) > MASSIMO) {
                    throw new IOException("Fermato");
                }
                sha.update(b, 0, n);
                out.write(b, 0, n);
                long ora = System.currentTimeMillis();
                if (ora - detto > 250 || fatti == totale) {
                    detto = ora;
                    JSObject x = new JSObject();
                    x.put("fatti", fatti);
                    x.put("totale", totale);
                    notifyListeners("avanza", x);
                }
            }
            if (totale > 0 && fatti != totale) {
                throw new IOException("Incompleto");
            }
        } finally {
            c.disconnect();
        }
        StringBuilder s = new StringBuilder();
        for (byte x : sha.digest()) {
            s.append(String.format(Locale.ROOT, "%02x", x));
        }
        return s.toString();
    }

    /** Deve essere Life is Framed, in quella versione, con la firma di quella installata. Se Android non dice la firma di un file, la controlla lui installando. */
    private void controlla(File f, String v) throws Guaio {
        PackageManager pm = getContext().getPackageManager();
        String io = getContext().getPackageName();
        PackageInfo nuovo = pm.getPackageArchiveInfo(f.getAbsolutePath(), conFirme());
        if (nuovo == null || !io.equals(nuovo.packageName) || !v.equals(nuovo.versionName)) {
            throw new Guaio("firma", "Non è questa app.");
        }
        try {
            Set<Signature> sue = firme(nuovo);
            Set<Signature> mie = firme(pm.getPackageInfo(io, conFirme()));
            if (!sue.isEmpty() && !mie.isEmpty() && !sue.equals(mie)) {
                throw new Guaio("firma", "La firma è diversa.");
            }
        } catch (PackageManager.NameNotFoundException e) {
            throw new Guaio("firma", "La firma non si legge.");
        }
    }

    @SuppressWarnings("deprecation")
    private static int conFirme() {
        return Build.VERSION.SDK_INT >= 28 ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
    }

    @SuppressWarnings("deprecation")
    private static Set<Signature> firme(PackageInfo p) {
        Signature[] l = Build.VERSION.SDK_INT >= 28 ? (p.signingInfo == null ? null : p.signingInfo.getApkContentsSigners()) : p.signatures;
        return l == null ? new HashSet<>() : new HashSet<>(Arrays.asList(l));
    }

    /** Apre l'installatore di Android. La prima volta serve il permesso «Consenti da questa origine»: si apre la sua pagina, e si torna. */
    @PluginMethod
    public void installa(PluginCall call) {
        File f = pronto();
        if (f == null) {
            call.reject("Non c'è niente da installare.", "manca");
            return;
        }
        Context c = getContext();
        JSObject r = new JSObject();
        if (Build.VERSION.SDK_INT >= 26 && !c.getPackageManager().canRequestPackageInstalls()) {
            getActivity().startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + c.getPackageName())));
            r.put("esito", "permesso");
        } else {
            Uri u = FileProvider.getUriForFile(c, c.getPackageName() + ".fileprovider", f);
            getActivity().startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(u, "application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK));
            r.put("esito", "aperta");
        }
        call.resolve(r);
    }

    private File cartella() {
        File d = new File(getContext().getCacheDir(), "aggiornamento");
        d.mkdirs();
        return d;
    }

    private File pronto() {
        File[] l = cartella().listFiles((d, n) -> n.matches("\\d+\\.\\d+\\.\\d+\\.apk"));
        return l == null || l.length == 0 ? null : l[0];
    }

    private static String versioneDi(File f) {
        return f.getName().replace(".apk", "");
    }

    private String mia() {
        try {
            String v = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0).versionName;
            return v == null ? "0.0.0" : v;
        } catch (PackageManager.NameNotFoundException e) {
            return "0.0.0";
        }
    }

    /** Negativo se a è più vecchia di b. */
    static int confronta(String a, String b) {
        String[] x = a.split("\\.");
        String[] y = b.split("\\.");
        for (int i = 0; i < 3; i++) {
            int d = numero(x, i) - numero(y, i);
            if (d != 0) {
                return d;
            }
        }
        return 0;
    }

    private static int numero(String[] l, int i) {
        try {
            return i < l.length ? Integer.parseInt(l[i].replaceAll("\\D.*", "")) : 0;
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    private void svuota() {
        File[] l = cartella().listFiles();
        if (l != null) {
            for (File f : l) {
                f.delete();
            }
        }
    }
}
