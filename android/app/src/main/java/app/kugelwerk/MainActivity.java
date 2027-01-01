package app.kugelwerk;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.Map;
import org.json.JSONObject;

/** Zeigt die mitgelieferte Web-App. Alle Dateien kommen aus der APK. */
public class MainActivity extends Activity {
    // Von Google für App-Dateien reserviert, zeigt auf keinen echten Server.
    private static final String HOST = "appassets.androidplatform.net";
    private static final int SAVE = 1;
    private static final int OPEN = 2;
    private static final int MAX_FILE = 20_000_000;
    private static final String CSP = "default-src 'self' data: blob: 'unsafe-inline'; "
        + "connect-src 'self' data: blob: https://api.github.com https://raw.githubusercontent.com; "
        + "object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'";

    private WebView web;
    private byte[] pending;
    private Updater updater;
    // Nur am Startbildschirm darf ein Update die App schließen.
    private volatile boolean calm;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        updater = new Updater(this);
        web = new WebView(this);
        web.setBackgroundColor(0xFF8FC31F);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        web.addJavascriptInterface(new Bridge(), "Kugelwerk");
        web.setWebViewClient(new Client());
        setContentView(web);
        web.loadUrl("https://" + HOST + "/index.html");
    }

    private class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!HOST.equals(u.getHost())) return null;
            String path = u.getPath() == null ? "" : u.getPath().substring(1);
            Map<String, String> head = new HashMap<>();
            head.put("Content-Security-Policy", CSP);
            try {
                String type = path.endsWith(".html") ? "text/html"
                    : path.endsWith(".js") ? "text/javascript"
                    : path.endsWith(".css") ? "text/css" : "application/octet-stream";
                return new WebResourceResponse(type, "utf-8", 200, "OK", head, getAssets().open("www/" + path));
            } catch (IOException e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", head, new ByteArrayInputStream(new byte[0]));
            }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (HOST.equals(u.getHost())) return false;
            if ("https".equals(u.getScheme())) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, u));
                } catch (ActivityNotFoundException | SecurityException e) {
                    // Kein Browser erlaubt, dann passiert nichts.
                }
            }
            return true;
        }

        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            recreate();
            return true;
        }
    }

    private class Bridge {
        /** Lässt einen Speicherort wählen und schreibt die Datei dorthin. */
        @JavascriptInterface
        public void save(String name, String base64) {
            byte[] data = Base64.decode(base64, Base64.DEFAULT);
            runOnUiThread(() -> {
                pending = data;
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("application/octet-stream")
                    .putExtra(Intent.EXTRA_TITLE, name);
                try {
                    startActivityForResult(i, SAVE);
                } catch (ActivityNotFoundException e) {
                    saved(false);
                }
            });
        }

        /** Lässt eine Datei auswählen und gibt ihren Text an die Web-App. */
        @JavascriptInterface
        public void open() {
            runOnUiThread(() -> {
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                try {
                    startActivityForResult(i, OPEN);
                } catch (ActivityNotFoundException e) {
                    opened(null);
                }
            });
        }

        @JavascriptInterface
        public void calm(boolean on) {
            calm = on;
        }

        /** Hält das Display an, solange die App zu sehen ist. */
        @JavascriptInterface
        public void keepOn(boolean on) {
            runOnUiThread(() -> {
                if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }

        @JavascriptInterface
        public boolean canInstall() {
            return updater.allowed();
        }

        @JavascriptInterface
        public void askInstall() {
            runOnUiThread(() -> updater.ask());
        }

        /** Lädt Version nr. Mit auto wird sie beim Verlassen der App eingebaut. */
        @JavascriptInterface
        public void getUpdate(int nr, boolean auto) {
            runOnUiThread(() -> updater.get(nr, auto));
        }

        @JavascriptInterface
        public void holdUpdate() {
            runOnUiThread(() -> updater.hold());
        }

        @JavascriptInterface
        public void installUpdate() {
            runOnUiThread(() -> updater.install(false));
        }
    }

    /** Meldet der Web-App, wie weit das Update ist. */
    void tell(String state) {
        if (!isDestroyed()) web.evaluateJavascript("window.kugelwerkUpdate && window.kugelwerkUpdate('" + state + "')", null);
    }

    private void opened(String text) {
        web.evaluateJavascript("window.kugelwerkOpened(" + (text == null ? "null" : JSONObject.quote(text)) + ")", null);
    }

    private String readText(Uri uri) {
        try (InputStream in = getContentResolver().openInputStream(uri); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] b = new byte[65536];
            for (int n; (n = in.read(b)) > 0; ) {
                out.write(b, 0, n);
                if (out.size() > MAX_FILE) return null;
            }
            return out.toString("UTF-8");
        } catch (IOException | RuntimeException e) {
            return null;
        }
    }

    private void saved(boolean ok) {
        pending = null;
        web.evaluateJavascript("window.kugelwerkSaved(" + ok + ")", null);
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == OPEN) {
            if (result == RESULT_OK && data != null && data.getData() != null) opened(readText(data.getData()));
            return;
        }
        if (request != SAVE) return;
        boolean ok = false;
        if (result == RESULT_OK && data != null && data.getData() != null && pending != null) {
            try (OutputStream out = getContentResolver().openOutputStream(data.getData())) {
                out.write(pending);
                ok = true;
            } catch (IOException | RuntimeException e) {
                ok = false;
            }
        }
        saved(ok);
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.kugelwerkBack ? window.kugelwerkBack() : false", done -> {
            if (!"true".equals(done)) finish();
        });
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) {
            web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION);
        }
    }

    @Override
    protected void onPause() {
        super.onPause();
        web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        web.evaluateJavascript("window.kugelwerkResumed && window.kugelwerkResumed()", null);
    }

    @Override
    protected void onStop() {
        super.onStop();
        if (calm && pending == null && !isChangingConfigurations()) updater.left();
    }

    @Override
    protected void onDestroy() {
        updater.close();
        web.destroy();
        super.onDestroy();
    }
}
