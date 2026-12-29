package io.github.mashaup.lifeisframed;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONObject;

/** «In questo giorno» sulla schermata del telefono: la foto e due righe di un altro anno. Legge solo ciò che l'app ha messo da parte. */
public class RicordoWidget extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager gestore, int[] ids) {
        for (int id : ids) {
            gestore.updateAppWidget(id, vista(context));
        }
    }

    static void aggiorna(Context context) {
        AppWidgetManager m = AppWidgetManager.getInstance(context);
        ComponentName io = new ComponentName(context, RicordoWidget.class);
        if (m.getAppWidgetIds(io).length > 0) {
            m.updateAppWidget(io, vista(context));
        }
    }

    static int quanti(Context context) {
        return AppWidgetManager.getInstance(context).getAppWidgetIds(new ComponentName(context, RicordoWidget.class)).length;
    }

    private static RemoteViews vista(Context context) {
        RemoteViews v = new RemoteViews(context.getPackageName(), R.layout.widget_ricordo);
        JSONObject elenco = RicordiFuori.leggi(context);
        boolean acceso = elenco != null && elenco.optBoolean("widget");
        JSONObject oggi = acceso ? RicordiFuori.diOggi(elenco) : null;
        Bitmap foto = oggi == null ? null : RicordiFuori.foto(context, oggi.optString("giorno"));
        v.setTextViewText(R.id.ricordo_titolo, oggi != null ? oggi.optString("titolo") : context.getString(R.string.app_name));
        v.setTextViewText(R.id.ricordo_testo, oggi != null ? oggi.optString("testo") : acceso ? elenco.optString("vuoto") : context.getString(R.string.widget_spento));
        if (foto != null) {
            v.setImageViewBitmap(R.id.ricordo_foto, foto);
        }
        v.setViewVisibility(R.id.ricordo_foto, foto != null ? View.VISIBLE : View.GONE);
        Intent apri = new Intent(context, MainActivity.class).setAction(TelefonoPlugin.AZIONE + (oggi != null ? "RICORDO" : "IMPOSTAZIONI")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        v.setOnClickPendingIntent(R.id.ricordo, PendingIntent.getActivity(context, 1, apri, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        return v;
    }
}
