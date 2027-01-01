package app.kugelwerk;

import android.app.PendingIntent;
import android.content.ActivityNotFoundException;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Lädt neue Versionen von der GitHub-Seite der App und baut sie ein.
 * Android nimmt nur Dateien an, die mit demselben Schlüssel unterschrieben sind.
 * Alle Methoden laufen im Hauptthread, nur das Laden im Hintergrund.
 */
class Updater {
    private static final String STATUS = "app.kugelwerk.UPDATE";
    // Ab Android 12 darf sich eine App ohne Nachfrage selbst erneuern.
    private static final boolean SILENT = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S;

    private final MainActivity app;
    private final Handler main = new Handler(Looper.getMainLooper());
    private File ready;
    private Intent confirm;
    private boolean auto, loading, installing, closed, ask;

    private final BroadcastReceiver status = new BroadcastReceiver() {
        @Override
        public void onReceive(Context c, Intent i) {
            installing = false;
            int code = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
            if (code == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                confirm = i.getParcelableExtra(Intent.EXTRA_INTENT);
                // Nur nach einem Tipp sofort fragen, sonst beim nächsten Öffnen.
                if (ask) showConfirm();
                else app.tell("ready");
            } else if (code == PackageInstaller.STATUS_FAILURE_ABORTED) {
                app.tell("ready");
            } else if (code != PackageInstaller.STATUS_SUCCESS) {
                drop();
                app.tell("failed");
            }
        }
    };

    Updater(MainActivity app) {
        this.app = app;
        IntentFilter f = new IntentFilter(STATUS);
        if (Build.VERSION.SDK_INT >= 33) app.registerReceiver(status, f, Context.RECEIVER_NOT_EXPORTED);
        else app.registerReceiver(status, f);
        // Reste früherer Versuche aufräumen.
        PackageInstaller pi = app.getPackageManager().getPackageInstaller();
        for (PackageInstaller.SessionInfo s : pi.getMySessions()) {
            try {
                pi.abandonSession(s.getSessionId());
            } catch (SecurityException e) {
                // Schon vorbei.
            }
        }
        File[] old = app.getCacheDir().listFiles((d, n) -> n.startsWith("update-"));
        if (old != null) for (File x : old) if (!x.getName().equals(name(number(x)) ) || number(x) <= BuildConfig.VERSION_CODE) x.delete();
    }

    private static String name(int nr) {
        return "update-" + nr + ".apk";
    }

    private static int number(File f) {
        try {
            return Integer.parseInt(f.getName().replaceAll("\\D", ""));
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    boolean allowed() {
        return app.getPackageManager().canRequestPackageInstalls();
    }

    void ask() {
        try {
            app.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + app.getPackageName())));
        } catch (ActivityNotFoundException | SecurityException e) {
            app.tell("failed");
        }
    }

    void hold() {
        auto = false;
    }

    void get(int nr, boolean auto) {
        this.auto = auto;
        if (loading || nr <= BuildConfig.VERSION_CODE) return;
        File done = new File(app.getCacheDir(), name(nr));
        if (done.exists()) {
            ready = done;
            app.tell("ready");
            return;
        }
        loading = true;
        new Thread(() -> {
            boolean ok = load(nr, done);
            main.post(() -> {
                loading = false;
                if (closed) return;
                if (ok) ready = done;
                app.tell(ok ? "ready" : "failed");
            });
        }).start();
    }

    private boolean load(int nr, File done) {
        File part = new File(app.getCacheDir(), name(nr) + ".part");
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL("https://github.com/" + BuildConfig.REPO + "/releases/download/v" + nr + "/kugelwerk.apk").openConnection();
            c.setConnectTimeout(20000);
            c.setReadTimeout(30000);
            if (c.getResponseCode() != 200) return false;
            long want = c.getContentLengthLong();
            try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(part)) {
                copy(in, out);
            }
            return (want < 0 || part.length() == want) && part.renameTo(done);
        } catch (IOException | RuntimeException e) {
            return false;
        } finally {
            if (c != null) c.disconnect();
            part.delete();
        }
    }

    private static void copy(InputStream in, OutputStream out) throws IOException {
        byte[] b = new byte[65536];
        for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n);
    }

    /** Die App wurde am Startbildschirm verlassen: jetzt stört das Einbauen nicht. */
    void left() {
        if (SILENT && auto && confirm == null) install(true);
    }

    void install(boolean quiet) {
        ask = !quiet;
        if (confirm != null && !quiet) {
            showConfirm();
            return;
        }
        if (ready == null || installing || !allowed()) return;
        installing = true;
        PackageInstaller pi = app.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        p.setAppPackageName(app.getPackageName());
        if (SILENT) p.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        int id = -1;
        try {
            id = pi.createSession(p);
            try (PackageInstaller.Session s = pi.openSession(id)) {
                try (InputStream in = new FileInputStream(ready); OutputStream out = s.openWrite("kugelwerk", 0, ready.length())) {
                    copy(in, out);
                    s.fsync(out);
                }
                int flags = PendingIntent.FLAG_UPDATE_CURRENT | (SILENT ? PendingIntent.FLAG_MUTABLE : 0);
                Intent back = new Intent(STATUS).setPackage(app.getPackageName());
                s.commit(PendingIntent.getBroadcast(app, id, back, flags).getIntentSender());
            }
        } catch (IOException | RuntimeException e) {
            installing = false;
            if (id >= 0) {
                try {
                    pi.abandonSession(id);
                } catch (SecurityException x) {
                    // Schon vorbei.
                }
            }
            drop();
            app.tell("failed");
        }
    }

    private void showConfirm() {
        Intent i = confirm;
        confirm = null;
        if (i == null) return;
        try {
            app.startActivity(i);
        } catch (ActivityNotFoundException | SecurityException e) {
            app.tell("failed");
        }
    }

    private void drop() {
        if (ready != null) ready.delete();
        ready = null;
    }

    void close() {
        closed = true;
        app.unregisterReceiver(status);
    }
}
