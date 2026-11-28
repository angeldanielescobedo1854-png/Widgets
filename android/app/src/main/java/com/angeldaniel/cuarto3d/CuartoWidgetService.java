package com.angeldaniel.cuarto3d;

import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;

/** Entrega los fotogramas del widget uno a uno (carga perezosa, poca memoria). */
public class CuartoWidgetService extends RemoteViewsService {
    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) { return new Frames(getApplicationContext()); }

    static class Frames implements RemoteViewsFactory {
        private final Context ctx; private int[] ids = new int[0];
        Frames(Context c) { ctx = c; }
        @Override public void onCreate() { onDataSetChanged(); }
        @Override public void onDataSetChanged() {
            java.util.ArrayList<Integer> l = new java.util.ArrayList<>();
            for (int i = 0; i < 1000; i++) {
                int r = ctx.getResources().getIdentifier(String.format(java.util.Locale.US, "widget_f%03d", i), "drawable", ctx.getPackageName());
                if (r == 0) break; l.add(r);
            }
            ids = new int[l.size()]; for (int i = 0; i < ids.length; i++) ids[i] = l.get(i);
        }
        @Override public void onDestroy() {}
        @Override public int getCount() { return ids.length; }
        @Override public RemoteViews getViewAt(int pos) {
            RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.widget_frame);
            rv.setImageViewResource(R.id.frame, ids[pos]);
            rv.setOnClickFillInIntent(R.id.frame, new Intent());
            return rv;
        }
        // vista de carga = primer fotograma (nunca un hueco negro)
        @Override public RemoteViews getLoadingView() {
            RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.widget_frame);
            if (ids.length > 0) rv.setImageViewResource(R.id.frame, ids[0]);
            return rv;
        }
        @Override public int getViewTypeCount() { return 1; }
        @Override public long getItemId(int pos) { return pos; }
        @Override public boolean hasStableIds() { return true; }
    }
}
