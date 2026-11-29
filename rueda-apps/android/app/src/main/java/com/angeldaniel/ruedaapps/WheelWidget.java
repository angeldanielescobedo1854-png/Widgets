package com.angeldaniel.ruedaapps;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.os.Bundle;
import android.widget.RemoteViews;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class WheelWidget extends AppWidgetProvider {
    static final String ACTION_ROTATE = "com.angeldaniel.ruedaapps.ROTATE";
    static final int MAX = 8;
    static final int[] ZONES = {R.id.z0, R.id.z1, R.id.z2, R.id.z3, R.id.z4, R.id.z5, R.id.z6, R.id.z7, R.id.z8};
    // posicion en la rueda (0 = arriba, sentido del reloj, pasos de 45 grados) -> celda de la cuadricula 3x3
    static final int[] SLOT_ZONE = {1, 2, 5, 8, 7, 6, 3, 0};
    static final Object LOCK = new Object();

    // ---------- datos ----------
    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("rueda", Context.MODE_PRIVATE);
    }

    static List<String> apps(Context c) {
        List<String> l = new ArrayList<>();
        for (String s : prefs(c).getString("apps", "").split("\n")) if (!s.isEmpty()) l.add(s);
        return l;
    }

    static void saveApps(Context c, List<String> l) {
        StringBuilder sb = new StringBuilder();
        for (String s : l) sb.append(s).append('\n');
        prefs(c).edit().putString("apps", sb.toString()).putInt("off", 0).apply();
    }

    static int slotOf(int p, int n) {
        return (p * 8) / n;
    }

    // ---------- ciclo de vida del widget ----------
    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) pushFull(ctx, mgr, id, prefs(ctx).getInt("off", 0));
    }

    @Override
    public void onAppWidgetOptionsChanged(Context ctx, AppWidgetManager mgr, int id, Bundle opts) {
        pushFull(ctx, mgr, id, prefs(ctx).getInt("off", 0));
    }

    @Override
    public void onReceive(final Context ctx, Intent in) {
        super.onReceive(ctx, in);
        if (ACTION_ROTATE.equals(in.getAction())) {
            final PendingResult pr = goAsync();
            new Thread(() -> {
                try {
                    rotate(ctx);
                } finally {
                    pr.finish();
                }
            }).start();
        }
    }

    static void updateAll(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        int off = prefs(ctx).getInt("off", 0);
        for (int id : mgr.getAppWidgetIds(new ComponentName(ctx, WheelWidget.class))) pushFull(ctx, mgr, id, off);
    }

    // ---------- giro ----------
    static void rotate(Context ctx) {
        synchronized (LOCK) {
            AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
            int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, WheelWidget.class));
            List<String> apps = apps(ctx);
            int n = apps.size();
            int off = prefs(ctx).getInt("off", 0);
            if (n >= 2) {
                int frames = 8;
                for (int f = 1; f < frames; f++) {
                    float t = f / (float) frames;
                    for (int id : ids) {
                        int[] wh = size(ctx, mgr, id);
                        Bitmap b = draw(ctx, apps, off, t, wh[0], wh[1]);
                        RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.widget_wheel);
                        rv.setImageViewBitmap(R.id.img, b);
                        mgr.partiallyUpdateAppWidget(id, rv);
                    }
                    try {
                        Thread.sleep(45);
                    } catch (InterruptedException e) {
                        break;
                    }
                }
                off = (off - 1 + n) % n;
                prefs(ctx).edit().putInt("off", off).apply();
            }
            for (int id : ids) pushFull(ctx, mgr, id, off);
        }
    }

    // ---------- pintado ----------
    static int[] size(Context ctx, AppWidgetManager mgr, int id) {
        Bundle o = mgr.getAppWidgetOptions(id);
        float d = ctx.getResources().getDisplayMetrics().density;
        float w = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 180) * d;
        float h = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 180) * d;
        float sc = Math.min(1f, 480f / Math.max(w, h));
        return new int[]{Math.max(120, (int) (w * sc)), Math.max(120, (int) (h * sc))};
    }

    static void pushFull(Context ctx, AppWidgetManager mgr, int id, int off) {
        List<String> apps = apps(ctx);
        int n = apps.size();
        int[] wh = size(ctx, mgr, id);
        RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.widget_wheel);
        rv.setImageViewBitmap(R.id.img, draw(ctx, apps, off, 0f, wh[0], wh[1]));

        PackageManager pm = ctx.getPackageManager();
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        PendingIntent open = PendingIntent.getActivity(ctx, 99, new Intent(ctx, MainActivity.class), flags);
        for (int s = 0; s < 8; s++) {
            int p = -1;
            for (int q = 0; q < n; q++) if (slotOf(q, n) == s) p = q;
            PendingIntent pi = open;
            if (p >= 0) {
                String pkg = apps.get((p + off) % n);
                Intent li = pm.getLaunchIntentForPackage(pkg);
                if (li != null) {
                    li.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    pi = PendingIntent.getActivity(ctx, 100 + s, li, flags);
                }
            }
            rv.setOnClickPendingIntent(ZONES[SLOT_ZONE[s]], pi);
        }
        Intent rot = new Intent(ctx, WheelWidget.class).setAction(ACTION_ROTATE);
        rv.setOnClickPendingIntent(ZONES[4], PendingIntent.getBroadcast(ctx, 1, rot, flags));
        mgr.updateAppWidget(id, rv);
    }

    static Bitmap draw(Context ctx, List<String> apps, int off, float prog, int w, int h) {
        Bitmap bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(bmp);
        float S = Math.min(w, h), cx = w / 2f, cy = h / 2f;
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);

        p.setColor(Color.parseColor("#262626"));
        c.drawCircle(cx, cy, S / 2f - 2, p);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(2);
        p.setColor(Color.parseColor("#1a1a1a"));
        c.drawCircle(cx, cy, S / 2f - 2, p);

        int n = apps.size();
        float R = S * 0.36f, t = S * 0.22f;
        PackageManager pm = ctx.getPackageManager();
        Map<String, Drawable> cache = new HashMap<>();

        for (int k = 0; k < n; k++) {
            int pos = ((k - off) % n + n) % n;
            float a1 = slotOf(pos, n) * 45f;
            float ang = a1;
            if (prog > 0f) {
                int p2 = (pos + 1) % n;
                float a2 = slotOf(p2, n) * 45f;
                if (p2 == 0) a2 += 360f;
                float e = prog * prog * (3f - 2f * prog);
                ang = a1 + (a2 - a1) * e;
            }
            double rad = Math.toRadians(ang - 90f);
            float x = cx + (float) Math.cos(rad) * R, y = cy + (float) Math.sin(rad) * R;

            RectF r = new RectF(x - t / 2, y - t / 2, x + t / 2, y + t / 2);
            p.setStyle(Paint.Style.FILL);
            p.setColor(Color.parseColor("#2e2e2e"));
            c.drawRoundRect(r, t * 0.28f, t * 0.28f, p);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(Math.max(1.5f, S * 0.006f));
            p.setColor(Color.parseColor("#4a4a4a"));
            c.drawRoundRect(r, t * 0.28f, t * 0.28f, p);

            String pkg = apps.get(k);
            Drawable d = cache.get(pkg);
            if (d == null) {
                try {
                    d = pm.getApplicationIcon(pkg);
                } catch (PackageManager.NameNotFoundException e) {
                    d = pm.getDefaultActivityIcon();
                }
                cache.put(pkg, d);
            }
            int in = (int) (t * 0.16f);
            d.setBounds((int) r.left + in, (int) r.top + in, (int) r.right - in, (int) r.bottom - in);
            d.draw(c);
        }

        // centro: boton de girar
        p.setStyle(Paint.Style.FILL);
        p.setColor(Color.parseColor("#1b1b1b"));
        c.drawCircle(cx, cy, S * 0.09f, p);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(Math.max(1.5f, S * 0.005f));
        p.setColor(Color.parseColor("#444444"));
        c.drawCircle(cx, cy, S * 0.09f, p);
        p.setStyle(Paint.Style.FILL);
        p.setColor(Color.WHITE);
        p.setTextAlign(Paint.Align.CENTER);
        p.setTypeface(Typeface.DEFAULT_BOLD);
        p.setTextSize(S * 0.11f);
        c.drawText(n == 0 ? "+" : "↻", cx, cy + S * 0.04f, p);
        if (n == 0) {
            p.setTextSize(S * 0.055f);
            c.drawText("Abre la app y agrega apps", cx, cy + S * 0.22f, p);
        }
        return bmp;
    }
}
