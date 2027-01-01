package app.vercel.promes;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.SystemClock;
import android.util.Base64;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.MimeTypeMap;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import org.json.JSONObject;
import org.json.JSONTokener;

import java.io.OutputStream;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** One app of the site in a WebView. Which app it is comes from BuildConfig, filled in from apps.json. */
public class MainActivity extends Activity {
    private static final int PICK_FILE = 1;
    private static final int SAVE_FILE = 2;
    private static final Uri HOME = Uri.parse(BuildConfig.START_URL);

    private FrameLayout root;
    private WebView web;
    private View fullscreen;
    private WebChromeClient.CustomViewCallback fullscreenDone;
    private ValueCallback<Uri[]> pickDone;
    private byte[] toSave;
    private long lastCrash;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        root = new FrameLayout(this);
        setContentView(root);
        openWeb();
    }

    private void openWeb() {
        web = new WebView(this);
        web.setBackgroundColor(Color.TRANSPARENT);
        root.addView(web, 0, new FrameLayout.LayoutParams(-1, -1));

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        // The site hides its tab bar when it sees this name (src/in-app.js).
        s.setUserAgentString(s.getUserAgentString() + " PromesApp/" + BuildConfig.VERSION_NAME);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true); // Spotify's player

        web.setWebViewClient(new Pages());
        web.setWebChromeClient(new Chrome());
        web.setDownloadListener((url, agent, disposition, mime, size) -> {
            if (url.startsWith("blob:")) saveBlob(url, mime);
            else openOutside(Uri.parse(url));
        });
        web.loadUrl(BuildConfig.START_URL);
    }

    private void openOutside(Uri uri) {
        String scheme = uri.getScheme();
        if (!"https".equals(scheme) && !"http".equals(scheme) && !"mailto".equals(scheme)) return;
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, R.string.no_app, Toast.LENGTH_SHORT).show();
        }
    }

    private class Pages extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (!request.isForMainFrame()) return false;
            if ("https".equals(uri.getScheme()) && HOME.getHost().equals(uri.getHost())) return false;
            openOutside(uri);
            return true;
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (!request.isForMainFrame()) return;
            String page = "<meta name=viewport content='width=device-width'>"
                    + "<body style='margin:0;height:100vh;display:grid;place-content:center;gap:20px;text-align:center;"
                    + "font:17px sans-serif;color:#fff;background:" + BuildConfig.COLOR + "'>"
                    + getString(R.string.offline)
                    + "<a style='color:#fff;font-weight:bold;padding:12px' href='" + request.getUrl() + "'>"
                    + getString(R.string.retry) + "</a>";
            view.loadDataWithBaseURL(BuildConfig.START_URL, page, "text/html", "utf-8", BuildConfig.START_URL);
        }

        // The page ran out of memory (the 3D games can). Start it again instead of closing the app,
        // unless it only just did: a page that always fails must not restart forever.
        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            leaveFullscreen();
            root.removeView(view);
            view.destroy();
            long now = SystemClock.elapsedRealtime();
            boolean again = lastCrash > 0 && now - lastCrash < 60_000;
            lastCrash = now;
            openWeb();
            if (again) {
                finish();
                return true;
            }
            Toast.makeText(MainActivity.this, R.string.restarted, Toast.LENGTH_LONG).show();
            return true;
        }
    }

    private class Chrome extends WebChromeClient {
        @Override
        public void onShowCustomView(View view, CustomViewCallback done) {
            leaveFullscreen();
            fullscreen = view;
            fullscreenDone = done;
            root.addView(view, new FrameLayout.LayoutParams(-1, -1));
            hideBars();
        }

        @Override
        public void onHideCustomView() {
            leaveFullscreen();
        }

        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> done, FileChooserParams params) {
            if (pickDone != null) pickDone.onReceiveValue(null);
            pickDone = done;
            try {
                startActivityForResult(params.createIntent(), PICK_FILE);
                return true;
            } catch (ActivityNotFoundException e) {
                pickDone = null;
                return false;
            }
        }

        // Only protected playback, which Spotify needs. No camera or microphone.
        @Override
        public void onPermissionRequest(PermissionRequest request) {
            for (String r : request.getResources()) {
                if (PermissionRequest.RESOURCE_PROTECTED_MEDIA_ID.equals(r)) {
                    request.grant(new String[]{r});
                    return;
                }
            }
            request.deny();
        }
    }

    private void leaveFullscreen() {
        if (fullscreen == null) return;
        root.removeView(fullscreen);
        fullscreen = null;
        fullscreenDone.onCustomViewHidden();
        hideBars();
    }

    // Android 8 to 15 all still follow these flags for an app that targets 34.
    @SuppressWarnings("deprecation")
    private void hideBars() {
        boolean hide = BuildConfig.FULLSCREEN || fullscreen != null;
        getWindow().getDecorView().setSystemUiVisibility(hide
                ? View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                : 0);
    }

    // A WebView can't download a file the page made itself, so read it out of the page and ask where to put it.
    private void saveBlob(String url, String mime) {
        String js = "(function(){try{var x=new XMLHttpRequest();x.open('GET'," + JSONObject.quote(url) + ",false);"
                + "x.overrideMimeType('text/plain; charset=x-user-defined');x.send();"
                + "var t=x.responseText,o=[];for(var i=0;i<t.length;i+=8192){var c=[];"
                + "for(var j=i;j<Math.min(i+8192,t.length);j++)c.push(t.charCodeAt(j)&255);"
                + "o.push(String.fromCharCode.apply(null,c))}return btoa(o.join(''))}catch(e){return ''}})()";
        web.evaluateJavascript(js, result -> {
            try {
                toSave = Base64.decode((String) new JSONTokener(result).nextValue(), Base64.DEFAULT);
                if (toSave.length == 0) throw new IllegalStateException("empty file");
                String type = mime == null || mime.isEmpty() ? "application/octet-stream" : mime.split(";")[0];
                String ext = MimeTypeMap.getSingleton().getExtensionFromMimeType(type);
                String name = getString(R.string.app_name) + " "
                        + new SimpleDateFormat("yyyy-MM-dd HHmm", Locale.US).format(new Date())
                        + (ext == null ? "" : "." + ext);
                startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                        .addCategory(Intent.CATEGORY_OPENABLE)
                        .setType(type)
                        .putExtra(Intent.EXTRA_TITLE, name), SAVE_FILE);
            } catch (Exception e) {
                Toast.makeText(this, R.string.not_saved, Toast.LENGTH_LONG).show();
            }
        });
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        if (request == PICK_FILE && pickDone != null) {
            pickDone.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
            pickDone = null;
        } else if (request == SAVE_FILE) {
            byte[] bytes = toSave;
            toSave = null;
            if (result != RESULT_OK || data == null || data.getData() == null) return;
            int message = R.string.not_saved;
            if (bytes != null) {
                try (OutputStream out = getContentResolver().openOutputStream(data.getData())) {
                    out.write(bytes);
                    message = R.string.saved;
                } catch (Exception ignored) {
                    // message already says it was not saved
                }
            }
            Toast.makeText(this, message, Toast.LENGTH_SHORT).show();
        }
    }

    @Override
    public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) hideBars();
    }

    // Leaving with Back keeps the page as it was, so a game is still there on return.
    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (fullscreen != null) leaveFullscreen();
        else if (web.canGoBack()) web.goBack();
        else moveTaskToBack(true);
    }

    @Override
    protected void onPause() {
        web.onPause();
        CookieManager.getInstance().flush();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        root.removeAllViews();
        web.destroy();
        super.onDestroy();
    }
}
