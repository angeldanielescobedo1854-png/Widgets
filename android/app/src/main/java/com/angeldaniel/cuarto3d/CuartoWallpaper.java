package com.angeldaniel.cuarto3d;

import android.media.MediaPlayer;
import android.net.Uri;
import android.service.wallpaper.WallpaperService;
import android.view.SurfaceHolder;

/** Fondo de pantalla animado: reproduce la habitación en bucle continuo a 30 fps. */
public class CuartoWallpaper extends WallpaperService {
    @Override public Engine onCreateEngine() { return new VideoEngine(); }

    class VideoEngine extends Engine {
        private MediaPlayer mp;
        private boolean ready = false, visible = true;

        @Override public void onSurfaceCreated(SurfaceHolder holder) {
            super.onSurfaceCreated(holder);
            try {
                mp = new MediaPlayer();
                mp.setDataSource(CuartoWallpaper.this, Uri.parse("android.resource://" + getPackageName() + "/" + R.raw.cuarto));
                mp.setSurface(holder.getSurface());
                mp.setLooping(true);
                mp.setVolume(0f, 0f);
                mp.setOnPreparedListener(p -> { ready = true; p.start(); if (!visible) p.pause(); });
                mp.setOnErrorListener((p, w, x) -> { release(); return true; });
                mp.prepareAsync();
            } catch (Exception e) { release(); }
        }

        @Override public void onVisibilityChanged(boolean v) {
            visible = v;
            if (mp == null || !ready) return;          // si aún no está listo, arrancará al prepararse
            try { if (v) mp.start(); else mp.pause(); } catch (IllegalStateException ignored) {}
        }

        @Override public void onSurfaceDestroyed(SurfaceHolder holder) { release(); super.onSurfaceDestroyed(holder); }
        @Override public void onDestroy() { release(); super.onDestroy(); }
        private void release() { ready = false; if (mp != null) { try { mp.release(); } catch (Exception ignored) {} mp = null; } }
    }
}
