package com.angeldaniel.ruedaapps;

import android.app.Activity;
import android.app.AlertDialog;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.ScrollView;
import android.widget.SeekBar;
import android.widget.TextView;
import android.widget.Toast;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

public class MainActivity extends Activity {
    private LinearLayout list;
    private TextView header;

    static final String[] SHAPES = {"Cuadrado redondeado", "Círculo", "Cuadrado"};
    static final String[] TINTS = {"Original", "Grises", "Silueta blanca", "Silueta negra"};
    static final int[] PALETTE = {
            0xFF2E2E2E, 0xFF000000, 0xFFFFFFFF, 0xFF4A4A4A, 0xFFE5484D,
            0xFFF76B15, 0xFFFFC53D, 0xFF30A46C, 0xFF0091FF, 0xFF6E56CF,
            0xFFE93D82, 0xFF8D8D8D, 0xFF262626, 0xFF1B1B1B, 0x00000000};

    private int dp(int v) {
        return (int) (v * getResources().getDisplayMetrics().density);
    }

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        ScrollView sv = new ScrollView(this);
        sv.setBackgroundColor(Color.parseColor("#141414"));
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(20), dp(40), dp(20), dp(30));
        sv.addView(root);

        TextView title = new TextView(this);
        title.setText("Rueda de Apps");
        title.setTextColor(Color.WHITE);
        title.setTextSize(26);
        root.addView(title);

        Button pin = button("Poner la rueda en la pantalla");
        pin.setOnClickListener(v -> pinWidget(WheelWidget.class));
        root.addView(pin, lp(16));

        Button pinSpin = button("Poner el botón Girar en la pantalla");
        pinSpin.setOnClickListener(v -> pinWidget(SpinWidget.class));
        root.addView(pinSpin, lp(8));

        Button wc = button("Color de la rueda");
        wc.setOnClickListener(v -> pickColor("Color de la rueda", WheelWidget.wheelColor(this), c -> {
            WheelWidget.prefs(this).edit().putInt("wheel_bg", c | 0xFF000000).apply();
            WheelWidget.updateAll(this);
        }));
        root.addView(wc, lp(8));

        header = new TextView(this);
        header.setTextColor(Color.parseColor("#bbbbbb"));
        header.setTextSize(15);
        root.addView(header, lp(24));

        list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        root.addView(list);

        Button add = button("+ Agregar app");
        add.setOnClickListener(v -> pickApp());
        root.addView(add, lp(12));

        setContentView(sv);
        refresh();
    }

    private Button button(String t) {
        Button bt = new Button(this);
        bt.setText(t);
        bt.setAllCaps(false);
        bt.setTextColor(Color.WHITE);
        bt.setBackgroundColor(Color.parseColor("#2e2e2e"));
        return bt;
    }

    private LinearLayout.LayoutParams lp(int topDp) {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        p.topMargin = dp(topDp);
        return p;
    }

    private void pinWidget(Class<?> cls) {
        AppWidgetManager m = AppWidgetManager.getInstance(this);
        if (Build.VERSION.SDK_INT >= 26 && m.isRequestPinAppWidgetSupported()) {
            m.requestPinAppWidget(new ComponentName(this, cls), null, null);
        } else {
            Toast.makeText(this, "Mantén presionada la pantalla de inicio → Widgets → Rueda de Apps", Toast.LENGTH_LONG).show();
        }
    }

    private void refresh() {
        final List<String> apps = WheelWidget.apps(this);
        header.setText("Apps en la rueda (" + apps.size() + "/" + WheelWidget.MAX + ")");
        list.removeAllViews();
        PackageManager pm = getPackageManager();
        for (final String pkg : apps) {
            LinearLayout row = new LinearLayout(this);
            row.setOrientation(LinearLayout.HORIZONTAL);
            row.setGravity(Gravity.CENTER_VERTICAL);
            row.setPadding(0, dp(6), 0, dp(6));

            ImageView iv = new ImageView(this);
            iv.setImageBitmap(WheelWidget.tilePreview(this, pkg, WheelWidget.style(this, pkg), dp(52)));
            row.addView(iv, new LinearLayout.LayoutParams(dp(52), dp(52)));

            String label = pkg;
            try {
                label = pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString();
            } catch (PackageManager.NameNotFoundException e) {
                // se queda el nombre del paquete
            }
            TextView tv = new TextView(this);
            tv.setText(label);
            tv.setTextColor(Color.WHITE);
            tv.setTextSize(16);
            tv.setPadding(dp(12), 0, 0, 0);
            row.addView(tv, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

            Button st = button("Estilo");
            st.setOnClickListener(v -> styleDialog(pkg));
            row.addView(st);

            Button rm = button("Quitar");
            rm.setOnClickListener(v -> {
                List<String> cur = WheelWidget.apps(this);
                cur.remove(pkg);
                save(cur);
            });
            row.addView(rm);
            list.addView(row);
        }
    }

    private void save(List<String> l) {
        WheelWidget.saveApps(this, l);
        WheelWidget.updateAll(this);
        refresh();
    }

    // ---------- elegir color ----------
    interface ColorCb {
        void on(int color);
    }

    private void pickColor(String title, int cur, final ColorCb cb) {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(dp(16), dp(8), dp(16), dp(8));
        final AlertDialog[] dlg = new AlertDialog[1];

        LinearLayout row = null;
        for (int i = 0; i < PALETTE.length; i++) {
            if (i % 5 == 0) {
                row = new LinearLayout(this);
                row.setOrientation(LinearLayout.HORIZONTAL);
                box.addView(row);
            }
            final int col = PALETTE[i];
            TextView sw = new TextView(this);
            sw.setGravity(Gravity.CENTER);
            GradientDrawable g = new GradientDrawable();
            g.setShape(GradientDrawable.OVAL);
            g.setColor(col);
            g.setStroke(dp(2), Color.parseColor("#888888"));
            sw.setBackground(g);
            if (Color.alpha(col) == 0) {
                sw.setText("✕");
                sw.setTextColor(Color.parseColor("#888888"));
            }
            sw.setOnClickListener(v -> {
                cb.on(col);
                dlg[0].dismiss();
            });
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(44), dp(44));
            lp.setMargins(dp(6), dp(6), dp(6), dp(6));
            row.addView(sw, lp);
        }

        final EditText hex = new EditText(this);
        hex.setHint("#RRGGBB");
        hex.setSingleLine(true);
        box.addView(hex);

        dlg[0] = new AlertDialog.Builder(this)
                .setTitle(title)
                .setView(box)
                .setPositiveButton("Usar código", (d, w) -> {
                    try {
                        cb.on(Color.parseColor(hex.getText().toString().trim()));
                    } catch (Exception e) {
                        Toast.makeText(this, "Código no válido", Toast.LENGTH_SHORT).show();
                    }
                })
                .setNegativeButton("Cancelar", null)
                .create();
        dlg[0].show();
    }

    private void paintColorButton(Button b, int col) {
        if (Color.alpha(col) == 0) {
            b.setText("Sin color");
            b.setTextColor(Color.WHITE);
            b.setBackgroundColor(Color.parseColor("#2e2e2e"));
        } else {
            b.setText(String.format("#%06X", col & 0xFFFFFF));
            b.setBackgroundColor(col);
            b.setTextColor(Color.red(col) * 0.3 + Color.green(col) * 0.6 + Color.blue(col) * 0.1 > 140 ? Color.BLACK : Color.WHITE);
        }
    }

    // ---------- estilo de una app ----------
    private void styleDialog(final String pkg) {
        final WheelWidget.Style st = WheelWidget.style(this, pkg).copy();

        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(dp(20), dp(8), dp(20), dp(8));

        final ImageView prev = new ImageView(this);
        box.addView(prev, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(110)));
        final Runnable upd = () -> prev.setImageBitmap(WheelWidget.tilePreview(this, pkg, st, dp(100)));
        upd.run();

        final Button bg = button("");
        final Button bd = button("");
        final Button sh = button(SHAPES[st.shape]);
        final Button tn = button(TINTS[st.tint]);
        paintColorButton(bg, st.bg);
        paintColorButton(bd, st.border);

        bg.setOnClickListener(v -> pickColor("Fondo", st.bg, c -> {
            st.bg = c;
            paintColorButton(bg, c);
            upd.run();
        }));
        bd.setOnClickListener(v -> pickColor("Borde", st.border, c -> {
            st.border = c;
            paintColorButton(bd, c);
            upd.run();
        }));
        sh.setOnClickListener(v -> {
            st.shape = (st.shape + 1) % SHAPES.length;
            sh.setText(SHAPES[st.shape]);
            upd.run();
        });
        tn.setOnClickListener(v -> {
            st.tint = (st.tint + 1) % TINTS.length;
            tn.setText(TINTS[st.tint]);
            upd.run();
        });

        box.addView(labeled("Fondo", bg));
        box.addView(labeled("Borde", bd));
        box.addView(labeled("Forma", sh));
        box.addView(labeled("Icono", tn));

        TextView sl = new TextView(this);
        sl.setText("Tamaño del icono");
        sl.setPadding(0, dp(10), 0, 0);
        box.addView(sl);
        SeekBar sb = new SeekBar(this);
        sb.setMax(50);
        sb.setProgress(st.scale - 40);
        sb.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            @Override
            public void onProgressChanged(SeekBar s, int p, boolean u) {
                st.scale = 40 + p;
                upd.run();
            }

            @Override
            public void onStartTrackingTouch(SeekBar s) {
            }

            @Override
            public void onStopTrackingTouch(SeekBar s) {
            }
        });
        box.addView(sb);

        ScrollView scroll = new ScrollView(this);
        scroll.addView(box);

        new AlertDialog.Builder(this)
                .setTitle("Estilo")
                .setView(scroll)
                .setPositiveButton("Guardar", (d, w) -> {
                    WheelWidget.saveStyle(this, pkg, st);
                    WheelWidget.updateAll(this);
                    refresh();
                })
                .setNeutralButton("A todas", (d, w) -> {
                    for (String p : WheelWidget.apps(this)) WheelWidget.saveStyle(this, p, st);
                    WheelWidget.updateAll(this);
                    refresh();
                })
                .setNegativeButton("Cancelar", null)
                .show();
    }

    private LinearLayout labeled(String label, View v) {
        LinearLayout r = new LinearLayout(this);
        r.setOrientation(LinearLayout.HORIZONTAL);
        r.setGravity(Gravity.CENTER_VERTICAL);
        r.setPadding(0, dp(6), 0, dp(6));
        TextView t = new TextView(this);
        t.setText(label);
        r.addView(t, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        r.addView(v, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 2f));
        return r;
    }

    // ---------- agregar app ----------
    private void pickApp() {
        final List<String> cur = WheelWidget.apps(this);
        if (cur.size() >= WheelWidget.MAX) {
            Toast.makeText(this, "Máximo " + WheelWidget.MAX + " apps", Toast.LENGTH_SHORT).show();
            return;
        }
        final PackageManager pm = getPackageManager();
        Intent q = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        final List<ResolveInfo> all = new ArrayList<>(pm.queryIntentActivities(q, 0));
        Collections.sort(all, (a, c) -> a.loadLabel(pm).toString().compareToIgnoreCase(c.loadLabel(pm).toString()));
        final List<ResolveInfo> opts = new ArrayList<>();
        for (ResolveInfo r : all)
            if (!cur.contains(r.activityInfo.packageName) && !r.activityInfo.packageName.equals(getPackageName())) opts.add(r);

        ListView lv = new ListView(this);
        lv.setAdapter(new ArrayAdapter<ResolveInfo>(this, 0, opts) {
            @Override
            public View getView(int pos, View v, ViewGroup parent) {
                LinearLayout row = new LinearLayout(MainActivity.this);
                row.setOrientation(LinearLayout.HORIZONTAL);
                row.setGravity(Gravity.CENTER_VERTICAL);
                row.setPadding(dp(16), dp(8), dp(16), dp(8));
                ResolveInfo r = getItem(pos);
                ImageView iv = new ImageView(MainActivity.this);
                iv.setImageDrawable(r.loadIcon(pm));
                row.addView(iv, new LinearLayout.LayoutParams(dp(40), dp(40)));
                TextView tv = new TextView(MainActivity.this);
                tv.setText(r.loadLabel(pm));
                tv.setTextSize(16);
                tv.setPadding(dp(14), 0, 0, 0);
                row.addView(tv);
                return row;
            }
        });
        final AlertDialog dlg = new AlertDialog.Builder(this).setTitle("Elige una app").setView(lv).create();
        lv.setOnItemClickListener((parent, view, pos, id) -> {
            cur.add(opts.get(pos).activityInfo.packageName);
            save(cur);
            dlg.dismiss();
        });
        dlg.show();
    }
}
