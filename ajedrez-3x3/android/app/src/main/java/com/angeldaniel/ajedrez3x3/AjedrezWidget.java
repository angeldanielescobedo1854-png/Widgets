package com.angeldaniel.ajedrez3x3;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

public class AjedrezWidget extends AppWidgetProvider {
    static final String ACTION_TAP = "com.angeldaniel.ajedrez3x3.TAP";
    static final String ACTION_RESET = "com.angeldaniel.ajedrez3x3.RESET";
    static final int[] CELLS = {R.id.c0, R.id.c1, R.id.c2, R.id.c3, R.id.c4, R.id.c5, R.id.c6, R.id.c7, R.id.c8};
    static final String[] GLYPH = {"♜︎", "♞︎", "♝︎"}; // torre, caballo, alfil
    static final int[] START_C = {0, 1, 2};
    static final int[] START_R = {2, 2, 2};

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) mgr.updateAppWidget(id, build(ctx));
    }

    @Override
    public void onReceive(Context ctx, Intent in) {
        super.onReceive(ctx, in);
        String a = in.getAction();
        if (ACTION_TAP.equals(a)) {
            tap(ctx, in.getIntExtra("i", -1));
        } else if (ACTION_RESET.equals(a)) {
            prefs(ctx).edit().clear().apply();
        } else {
            return;
        }
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, AjedrezWidget.class));
        for (int id : ids) mgr.updateAppWidget(id, build(ctx));
    }

    static SharedPreferences prefs(Context ctx) { return ctx.getSharedPreferences("ajedrez", Context.MODE_PRIVATE); }

    static int pieceAt(SharedPreferences p, int c, int r) {
        for (int k = 0; k < 3; k++)
            if (p.getInt("c" + k, START_C[k]) == c && p.getInt("r" + k, START_R[k]) == r) return k;
        return -1;
    }

    static boolean pathClear(SharedPreferences p, int c, int r, int tc, int tr) {
        int dc = Integer.signum(tc - c), dr = Integer.signum(tr - r);
        c += dc; r += dr;
        while (c != tc || r != tr) {
            if (pieceAt(p, c, r) >= 0) return false;
            c += dc; r += dr;
        }
        return true;
    }

    static boolean legal(SharedPreferences p, int k, int tc, int tr) {
        int c = p.getInt("c" + k, START_C[k]), r = p.getInt("r" + k, START_R[k]);
        int dc = Math.abs(tc - c), dr = Math.abs(tr - r);
        if (dc == 0 && dr == 0) return false;
        if (k == 0) return (dc == 0 || dr == 0) && pathClear(p, c, r, tc, tr);
        if (k == 2) return dc == dr && pathClear(p, c, r, tc, tr);
        return (dc == 1 && dr == 2) || (dc == 2 && dr == 1);
    }

    static void tap(Context ctx, int i) {
        if (i < 0 || i > 8) return;
        SharedPreferences p = prefs(ctx);
        int c = i % 3, r = i / 3, sel = p.getInt("sel", -1);
        int k = pieceAt(p, c, r);
        SharedPreferences.Editor e = p.edit();
        if (k >= 0) {
            e.putInt("sel", sel == k ? -1 : k);
        } else if (sel >= 0 && legal(p, sel, c, r)) {
            e.putInt("c" + sel, c).putInt("r" + sel, r).putInt("moves", p.getInt("moves", 0) + 1).putInt("sel", -1);
        } else {
            e.putInt("sel", -1);
        }
        e.apply();
    }

    static PendingIntent pi(Context ctx, String action, int code, int i) {
        Intent in = new Intent(ctx, AjedrezWidget.class).setAction(action).putExtra("i", i);
        return PendingIntent.getBroadcast(ctx, code, in, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static RemoteViews build(Context ctx) {
        SharedPreferences p = prefs(ctx);
        int sel = p.getInt("sel", -1);
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_ajedrez);
        for (int i = 0; i < 9; i++) {
            int c = i % 3, r = i / 3, k = pieceAt(p, c, r);
            v.setTextViewText(CELLS[i], k >= 0 ? GLYPH[k] : "");
            int bg = (r + c) % 2 == 0 ? 0xFFE8DCC4 : 0xFFB89572;
            if (k >= 0 && k == sel) bg = 0xFFD9C46A;
            v.setInt(CELLS[i], "setBackgroundColor", bg);
            v.setOnClickPendingIntent(CELLS[i], pi(ctx, ACTION_TAP, i, i));
        }
        v.setTextViewText(R.id.reset, "Movimientos: " + p.getInt("moves", 0) + "   ·   Reiniciar");
        v.setOnClickPendingIntent(R.id.reset, pi(ctx, ACTION_RESET, 9, -1));
        return v;
    }
}
