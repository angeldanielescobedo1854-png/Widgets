package com.angeldaniel.ruedaapps;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

/** Widget separado: un boton que hace girar la rueda. */
public class SpinWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        Intent spin = new Intent(ctx, WheelWidget.class).setAction(WheelWidget.ACTION_SPIN);
        PendingIntent pi = PendingIntent.getBroadcast(ctx, 2, spin,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        for (int id : ids) {
            RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.widget_spin);
            rv.setOnClickPendingIntent(R.id.spin_root, pi);
            mgr.updateAppWidget(id, rv);
        }
    }
}
