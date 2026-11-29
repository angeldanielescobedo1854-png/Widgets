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
import android.graphics.ColorFilter;
import android.graphics.ColorMatrix;
import android.graphics.ColorMatrixColorFilter;
import android.graphics.Paint;
import android.graphics.PorterDuff;
import android.graphics.PorterDuffColorFilter;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.graphics.drawable.AdaptiveIconDrawable;
import android.graphics.drawable.Drawable;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.widget.RemoteViews;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;

public class WheelWidget extends AppWidgetProvider {
    static final String ACTION_ROTATE = "com.angeldaniel.ruedaapps.ROTATE";
    static final String ACTION_SPIN = "com.angeldaniel.ruedaapps.SPIN";
    static final int MAX = 8;
    static final int[] ZONES = {R.id.z0, R.id.z1, R.id.z2, R.id.z3, R.id.z4, R.id.z5, R.id.z6, R.id.z7, R.id.z8};
    // posicion en la rueda (0 = arriba, sentido del reloj, pasos de 45 grados) -> celda de la cuadricula 3x3
    static final int[] SLOT_ZONE = {1, 2, 5, 8, 7, 6, 3, 0};
    static final Object LOCK = new Object();
    static final int DEF_WHEEL = 0xFF262626;

    // ---------- estilo de cada app ----------
    static class Style {
        int bg = 0xFF2E2E2E;
        int border = 0xFF4A4A4A;
        int shape = 0;   // 0 cuadrado redondeado, 1 circulo, 2 cuadrado
        int tint = 0;    // 0 original, 1 grises, 2 silueta blanca, 3 silueta negra
        int scale = 68;  // tamano del icono dentro del cuadro (%)

        Style copy() {
            Style s = new Style();
            s.bg = bg; s.border = border; s.shape = shape; s.tint = tint; s.scale = scale;
            return s;
        }

        String pack() {
            return bg + "," + border + "," + shape + "," + tint + "," + scale;
        }

        static Style unpack(String v) {
            Style s = new Style();
            if (v == null) return s;
            try {
                String[] a = v.split(",");
                s.bg = Integer.parseInt(a[0]);
                s.border = Integer.parseInt(a[1]);
                s.shape = Integer.parseInt(a[2]);
                s.tint = Integer.parseInt(a[3]);
                s.scale = Integer.parseInt(a[4]);
            } catch (Exception e) {
                return new Style();
            }
            return s;
        }
    }

    static Style style(Context c, String pkg) {
        return Style.unpack(prefs(c).getString("st_" + pkg, null));
    }

    static void saveStyle(Context c, String pkg, Style s) {
        prefs(c).edit().putString("st_" + pkg, s.pack()).apply();
    }

    static int wheelColor(Context c) {
        return prefs(c).getInt("wheel_bg", DEF_WHEEL);
    }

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

    static float angleOf(int i, int n) {
        int m = ((i % n) + n) % n;
        return slotOf(m, n) * 45f + 360f * Math.floorDiv(i, n);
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
        final String a = in.getAction();
        if (ACTION_ROTATE.equals(a) || ACTION_SPIN.equals(a)) {
            final PendingResult pr = goAsync();
            new Thread(() -> {
                try {
                    int n = apps(ctx).size();
                    if (ACTION_ROTATE.equals(a)) {
                        animate(ctx, 1, 380);
                    } else if (n >= 2) {
                        int steps = n + 1 + new Random().nextInt(n);
                        animate(ctx, steps, Math.min(4800, 2600 + 130L * steps));
                    }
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

    // ---------- giro (steps posiciones, con frenado al final si son varias) ----------
    static void animate(Context ctx, int steps, long durMs) {
        synchronized (LOCK) {
            AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
            int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, WheelWidget.class));
            List<String> apps = apps(ctx);
            int n = apps.size();
            int off = prefs(ctx).getInt("off", 0);
            if (n >= 2) {
                long start = SystemClock.uptimeMillis();
                while (true) {
                    float t = (SystemClock.uptimeMillis() - start) / (float) durMs;
                    if (t >= 1f) break;
                    float e = steps == 1 ? t * t * (3f - 2f * t) : 1f - (float) Math.pow(1f - t, 3);
                    for (int id : ids) {
                        int[] wh = size(ctx, mgr, id);
                        Bitmap b = draw(ctx, apps, off, steps * e, (int) (wh[0] * 0.75f), (int) (wh[1] * 0.75f));
                        RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.widget_wheel);
                        rv.setImageViewBitmap(R.id.img, b);
                        mgr.partiallyUpdateAppWidget(id, rv);
                    }
                    try {
                        Thread.sleep(35);
                    } catch (InterruptedException ex) {
                        break;
                    }
                }
                off = (((off - steps) % n) + n) % n;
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

    static Drawable iconOf(PackageManager pm, String pkg) {
        try {
            return pm.getApplicationIcon(pkg);
        } catch (PackageManager.NameNotFoundException e) {
            return pm.getDefaultActivityIcon();
        }
    }

    /** Dibuja un cuadro de app con su estilo, centrado en (cx, cy) y de lado t. */
    static void drawTile(Canvas c, float cx, float cy, float t, Drawable d, Style s) {
        RectF r = new RectF(cx - t / 2, cy - t / 2, cx + t / 2, cy + t / 2);
        float rad = s.shape == 1 ? t / 2f : (s.shape == 2 ? t * 0.06f : t * 0.28f);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setStyle(Paint.Style.FILL);
        p.setColor(s.bg);
        c.drawRoundRect(r, rad, rad, p);
        if (Color.alpha(s.border) > 0) {
            float sw = Math.max(1.5f, t * 0.03f);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(sw);
            p.setColor(s.border);
            RectF ri = new RectF(r.left + sw / 2, r.top + sw / 2, r.right - sw / 2, r.bottom - sw / 2);
            c.drawRoundRect(ri, rad, rad, p);
        }
        float side = t * s.scale / 100f;
        int l = Math.round(cx - side / 2), tp = Math.round(cy - side / 2);
        int rr = Math.round(cx + side / 2), b = Math.round(cy + side / 2);
        Drawable src = d;
        if (s.tint >= 2 && Build.VERSION.SDK_INT >= 26 && d instanceof AdaptiveIconDrawable) {
            Drawable fg = ((AdaptiveIconDrawable) d).getForeground();
            if (fg != null) {
                src = fg;
                int pad = Math.round(side * 0.25f);
                src.setBounds(l - pad, tp - pad, rr + pad, b + pad);
            }
        }
        if (src == d) src.setBounds(l, tp, rr, b);
        ColorFilter cf = null;
        if (s.tint == 1) {
            ColorMatrix cm = new ColorMatrix();
            cm.setSaturation(0f);
            cf = new ColorMatrixColorFilter(cm);
        } else if (s.tint == 2) {
            cf = new PorterDuffColorFilter(Color.WHITE, PorterDuff.Mode.SRC_IN);
        } else if (s.tint == 3) {
            cf = new PorterDuffColorFilter(Color.BLACK, PorterDuff.Mode.SRC_IN);
        }
        src.setColorFilter(cf);
        src.draw(c);
        src.setColorFilter(null);
    }

    static Bitmap tilePreview(Context ctx, String pkg, Style s, int px) {
        Bitmap bmp = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(bmp);
        drawTile(c, px / 2f, px / 2f, px * 0.92f, iconOf(ctx.getPackageManager(), pkg), s);
        return bmp;
    }

    static Bitmap draw(Context ctx, List<String> apps, int off, float shift, int w, int h) {
        Bitmap bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(bmp);
        float S = Math.min(w, h), cx = w / 2f, cy = h / 2f;
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);

        p.setColor(wheelColor(ctx));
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
            float u = pos + shift;
            int i = (int) Math.floor(u);
            float f = u - i;
            float a1 = angleOf(i, n), a2 = angleOf(i + 1, n);
            float ang = a1 + (a2 - a1) * f;
            double rad = Math.toRadians(ang - 90f);
            float x = cx + (float) Math.cos(rad) * R, y = cy + (float) Math.sin(rad) * R;

            String pkg = apps.get(k);
            Drawable d = cache.get(pkg);
            if (d == null) {
                d = iconOf(pm, pkg);
                cache.put(pkg, d);
            }
            drawTile(c, x, y, t, d, style(ctx, pkg));
        }

        // centro: boton de girar un paso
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
