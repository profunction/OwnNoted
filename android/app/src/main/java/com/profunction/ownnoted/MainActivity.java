package com.profunction.ownnoted;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.IOException;
import java.io.OutputStream;

/** Shows the offline page and lends it the phone's file pickers, voices and translator. */
public class MainActivity extends Activity {
    // A fixed secure address keeps the saved notes in the same place across updates.
    private static final String HOST = "appassets.androidplatform.net";
    private static final int OPEN_FILE = 1, SAVE_FILE = 2;
    private WebView page;
    private PhoneBridge bridge;
    private ValueCallback<Uri[]> chosenFiles;
    private byte[] pendingFile;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        page = new WebView(this);
        setContentView(page);
        WebSettings settings = page.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        bridge = new PhoneBridge(this, page);
        page.addJavascriptInterface(bridge, "OwnNotedAndroid");
        page.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (!HOST.equals(request.getUrl().getHost())) return null;
                if ("/index.html".equals(request.getUrl().getPath())) {
                    try {
                        return new WebResourceResponse("text/html", "utf-8", getAssets().open("index.html"));
                    } catch (IOException missing) {
                        throw new IllegalStateException(missing);
                    }
                }
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, null);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri target = request.getUrl();
                if (HOST.equals(target.getHost())) return false;
                // The page and its bridge never leave the app, so other sites open in the browser.
                if ("https".equals(target.getScheme()) || "http".equals(target.getScheme())) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, target));
                    } catch (ActivityNotFoundException none) {
                        say("找不到浏览器 / No browser found");
                    }
                }
                return true;
            }
        });
        page.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams wanted) {
                if (chosenFiles != null) chosenFiles.onReceiveValue(null);
                chosenFiles = callback;
                String[] types = wanted.getAcceptTypes();
                boolean images = types.length > 0 && types[0].startsWith("image/");
                Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                        .addCategory(Intent.CATEGORY_OPENABLE)
                        .setType(images ? "image/*" : "*/*")
                        .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, wanted.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                startActivityForResult(pick, OPEN_FILE);
                return true;
            }
        });
        page.loadUrl("https://" + HOST + "/index.html");
    }

    void saveFile(String name, byte[] content) {
        pendingFile = content;
        String type = name.endsWith(".json") ? "application/json" : "application/octet-stream";
        startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_TITLE, name), SAVE_FILE);
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == OPEN_FILE && chosenFiles != null) {
            Uri[] files = null;
            if (result == RESULT_OK && data != null) {
                if (data.getClipData() != null) {
                    files = new Uri[data.getClipData().getItemCount()];
                    for (int i = 0; i < files.length; i++) files[i] = data.getClipData().getItemAt(i).getUri();
                } else if (data.getData() != null) files = new Uri[] {data.getData()};
            }
            chosenFiles.onReceiveValue(files);
            chosenFiles = null;
        }
        if (request == SAVE_FILE) {
            byte[] content = pendingFile;
            pendingFile = null;
            if (result != RESULT_OK || data == null || data.getData() == null || content == null) return;
            try (OutputStream output = getContentResolver().openOutputStream(data.getData(), "wt")) {
                output.write(content);
                say("已保存 / Saved");
            } catch (IOException | RuntimeException failed) {
                say("保存失败 / Could not save");
            }
        }
    }

    private void say(String text) {
        Toast.makeText(this, text, Toast.LENGTH_LONG).show();
    }

    @Override
    public void onBackPressed() {
        page.evaluateJavascript("typeof phoneBack === 'function' && phoneBack()", handled -> {
            if (!"true".equals(handled)) moveTaskToBack(true);
        });
    }

    @Override
    protected void onPause() {
        page.evaluateJavascript("typeof flushNotebook === 'function' && void flushNotebook()", null);
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        bridge.close();
        page.destroy();
        super.onDestroy();
    }
}
