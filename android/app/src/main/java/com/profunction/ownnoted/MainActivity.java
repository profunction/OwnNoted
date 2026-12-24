package com.profunction.ownnoted;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.ViewGroup;
import android.webkit.RenderProcessGoneDetail;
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
    private static final int OPEN_FILE = 1, SAVE_FILE = 2, MICROPHONE = 3, NOTICES = 4, OLDEST_BROWSER = 105;
    private WebView page;
    private PhoneBridge bridge;
    private ValueCallback<Uri[]> chosenFiles;
    private byte[] pendingFile;
    private Listener listener;
    private String waitingLanguage;
    private Listener.Result waitingResult;
    private boolean pageReady, jarvisWanted, askedForNotices, asking;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        listener = new Listener(this);
        jarvisWanted = asksForJarvis(getIntent());
        if (!browserIsRecent()) {
            // The page needs features that an old WebView lacks. Explain instead of showing a blank screen.
            askForNewerBrowser();
            return;
        }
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
            public void onPageFinished(WebView view, String url) {
                pageReady = true;
                showJarvis();
            }

            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                // Android can reclaim the page's memory. Saved notes are safe, so open the page again.
                pageReady = false;
                recreate();
                return true;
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
                try {
                    startActivityForResult(pick, OPEN_FILE);
                } catch (ActivityNotFoundException none) {
                    chosenFiles = null;
                    say("找不到文件应用 / No file app found");
                    return false;
                }
                return true;
            }
        });
        page.loadUrl("https://" + HOST + "/index.html");
    }

    void saveFile(String name, byte[] content) {
        pendingFile = content;
        String type = name.endsWith(".json") ? "application/json" : "application/octet-stream";
        try {
            startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_TITLE, name), SAVE_FILE);
        } catch (ActivityNotFoundException none) {
            pendingFile = null;
            say("找不到文件应用 / No file app found");
        }
    }

    void listen(String language, Listener.Result result) {
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
            listener.start(language, result);
            return;
        }
        if (waitingResult != null) waitingResult.end(false, "silence");
        waitingLanguage = language;
        waitingResult = result;
        asking = true;
        requestPermissions(new String[] {Manifest.permission.RECORD_AUDIO}, MICROPHONE);
    }

    void stopListening() {
        listener.stop();
    }

    void allowNotices() {
        if (askedForNotices || Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
                checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) return;
        askedForNotices = asking = true;
        requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, NOTICES);
    }

    @Override
    public void onRequestPermissionsResult(int request, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(request, permissions, results);
        asking = false;
        if (request != MICROPHONE || waitingResult == null) return;
        Listener.Result result = waitingResult;
        waitingResult = null;
        // An empty answer means another permission question interrupted this one.
        if (results.length == 0) result.end(false, "silence");
        else if (results[0] == PackageManager.PERMISSION_GRANTED) listener.start(waitingLanguage, result);
        else result.end(false, "permission");
    }

    private static boolean asksForJarvis(Intent intent) {
        String action = intent == null ? null : intent.getAction();
        return "com.profunction.ownnoted.JARVIS".equals(action) || Intent.ACTION_ASSIST.equals(action);
    }

    private void showJarvis() {
        if (!pageReady || !jarvisWanted) return;
        jarvisWanted = false;
        page.evaluateJavascript("typeof openJarvis === 'function' && void openJarvis(true)", null);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        jarvisWanted = asksForJarvis(intent);
        showJarvis();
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
                if (output == null) throw new IOException("No file");
                output.write(content);
                say("已保存 / Saved");
            } catch (IOException | RuntimeException failed) {
                say("保存失败 / Could not save");
            }
        }
    }

    void say(String text) {
        Toast.makeText(this, text, Toast.LENGTH_LONG).show();
    }

    private static boolean browserIsRecent() {
        PackageInfo browser = WebView.getCurrentWebViewPackage();
        if (browser == null || browser.versionName == null) return false;
        try {
            return Integer.parseInt(browser.versionName.split("\\.")[0]) >= OLDEST_BROWSER;
        } catch (NumberFormatException unusual) {
            return true;
        }
    }

    private void askForNewerBrowser() {
        new AlertDialog.Builder(this).setCancelable(false).setTitle("OwnNoted")
                .setMessage("请先更新「Android System WebView」和 Chrome，再打开 OwnNoted。\n\nPlease update Android System WebView and Chrome, then open OwnNoted again.")
                .setPositiveButton("更新 / Update", (dialog, which) -> {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=com.google.android.webview")));
                    } catch (ActivityNotFoundException none) {
                        say("找不到应用商店 / No app store found");
                    }
                    finish();
                })
                .setNegativeButton("关闭 / Close", (dialog, which) -> finish()).show();
    }

    @Override
    public void onBackPressed() {
        if (page == null) {
            finish();
            return;
        }
        page.evaluateJavascript("typeof phoneBack === 'function' && phoneBack()", handled -> {
            if (!"true".equals(handled)) moveTaskToBack(true);
        });
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (page == null) return;
        // A permission question also pauses the app, but the conversation goes on after it.
        if (!asking) {
            listener.stop();
            page.evaluateJavascript("window.jarvisPaused && jarvisPaused()", null);
        }
        page.evaluateJavascript("typeof flushNotebook === 'function' && void flushNotebook()", null);
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        if (page == null) return;
        listener.stop();
        bridge.close();
        ((ViewGroup) page.getParent()).removeView(page);
        page.destroy();
    }
}
