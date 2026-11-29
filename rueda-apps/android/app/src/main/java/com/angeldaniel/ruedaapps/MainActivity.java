package com.angeldaniel.ruedaapps;

import android.app.Activity;
import android.app.AlertDialog;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Color;
import android.graphics.drawable.Drawable;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

public class MainActivity extends Activity {
    private LinearLayout list;
    private TextView header;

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

        Button pin = button("Poner widget en la pantalla");
        pin.setOnClickListener(v -> pinWidget());
        root.addView(pin, lp(16));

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

    private void pinWidget() {
        AppWidgetManager m = AppWidgetManager.getInstance(this);
        if (Build.VERSION.SDK_INT >= 26 && m.isRequestPinAppWidgetSupported()) {
            m.requestPinAppWidget(new ComponentName(this, WheelWidget.class), null, null);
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
            String label = pkg;
            try {
                iv.setImageDrawable(pm.getApplicationIcon(pkg));
                label = pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString();
            } catch (PackageManager.NameNotFoundException e) {
                iv.setImageDrawable(pm.getDefaultActivityIcon());
            }
            row.addView(iv, new LinearLayout.LayoutParams(dp(40), dp(40)));

            TextView tv = new TextView(this);
            tv.setText(label);
            tv.setTextColor(Color.WHITE);
            tv.setTextSize(16);
            tv.setPadding(dp(14), 0, 0, 0);
            row.addView(tv, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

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
