package io.github.mashaup.lifeisframed;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import java.text.ParseException;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Il promemoria: al massimo una notifica al mese, alle dieci del mattino, senza server e senza foto sullo schermo bloccato.
 * L'orario non è esatto: decide Android, che così non sveglia il telefono apposta. Dopo un riavvio si riprogramma da solo.
 */
public class Promemoria extends BroadcastReceiver {

    private static final String AVVISA = TelefonoPlugin.AZIONE + "AVVISA";
    private static final String CANALE = "ricordi";
    private static final int ORA = 10;

    @Override
    public void onReceive(Context context, Intent intent) {
        if (AVVISA.equals(intent.getAction())) {
            mostra(context);
        }
        programma(context);
    }

    /** Mette la sveglia per il prossimo giorno segnato, o la toglie se il promemoria è spento. */
    static void programma(Context context) {
        AlarmManager sveglie = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (sveglie == null) {
            return;
        }
        PendingIntent p = PendingIntent.getBroadcast(context, 2, new Intent(context, Promemoria.class).setAction(AVVISA), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        sveglie.cancel(p);
        long prossima = prossima(RicordiFuori.leggi(context), System.currentTimeMillis());
        if (prossima > 0) {
            sveglie.set(AlarmManager.RTC, prossima, p);
        }
    }

    /** Quando tocca al prossimo giorno segnato; 0 se non ce n'è. */
    static long prossima(JSONObject elenco, long adesso) {
        long meglio = 0;
        JSONArray l = elenco != null && elenco.optBoolean("promemoria") ? elenco.optJSONArray("giorni") : null;
        for (int i = 0; l != null && i < l.length(); i++) {
            JSONObject x = l.optJSONObject(i);
            if (x == null || !x.optBoolean("avvisa")) {
                continue;
            }
            try {
                Date d = new SimpleDateFormat("yyyy-MM-dd", Locale.ROOT).parse(x.optString("giorno"));
                Calendar c = Calendar.getInstance();
                c.setTime(d);
                c.set(Calendar.HOUR_OF_DAY, ORA);
                long t = c.getTimeInMillis();
                if (t > adesso && (meglio == 0 || t < meglio)) {
                    meglio = t;
                }
            } catch (ParseException e) {
                // giorno illeggibile: si salta
            }
        }
        return meglio;
    }

    @SuppressWarnings("deprecation")
    private static void mostra(Context context) {
        JSONObject elenco = RicordiFuori.leggi(context);
        JSONObject oggi = elenco != null && elenco.optBoolean("promemoria") ? RicordiFuori.diOggi(elenco) : null;
        NotificationManager n = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (oggi == null || !oggi.optBoolean("avvisa") || n == null || !n.areNotificationsEnabled()) {
            return;
        }
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) {
            n.createNotificationChannel(new NotificationChannel(CANALE, elenco.optString("canale", context.getString(R.string.app_name)), NotificationManager.IMPORTANCE_LOW));
            b = new Notification.Builder(context, CANALE);
        } else {
            b = new Notification.Builder(context).setPriority(Notification.PRIORITY_LOW);
        }
        Intent apri = new Intent(context, MainActivity.class).setAction(TelefonoPlugin.AZIONE + "RICORDO").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        n.notify(
            1,
            b
                .setSmallIcon(R.drawable.ic_avviso)
                .setContentTitle(oggi.optString("titolo"))
                .setContentText(oggi.optString("testo"))
                .setVisibility(Notification.VISIBILITY_PRIVATE)
                .setAutoCancel(true)
                .setContentIntent(PendingIntent.getActivity(context, 3, apri, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE))
                .build()
        );
    }
}
