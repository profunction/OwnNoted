package com.profunction.ownnoted;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.DocumentsContract;
import android.util.Log;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.view.WindowInsets;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import java.io.File;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.file.Files;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Shows the offline page and lends it the phone's file pickers, voices and translator. */
public class MainActivity extends Activity {
    // A fixed secure address keeps the saved notes in the same place across updates.
    private static final String HOST = "appassets.androidplatform.net";
    private static final int OPEN_FILE = 1, SAVE_FILE = 2, MICROPHONE = 3, NOTICES = 4, OLDEST_BROWSER = 105;
    private WebView page;
    private PhoneBridge bridge;
    private ValueCallback<Uri[]> chosenFiles;
    private static int lostPages;
    private static long lastLoss;
    private boolean resumed;
    private Listener listener;
    private Ear ear;
    private String waitingLanguage;
    private Listener.Result waitingResult;
    private boolean pageReady, jarvisWanted, askedForNotices, asking;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        listener = new Listener(this);
        ear = new Ear(this);
        // A screen that Android rebuilds keeps its old intent, which must not open the microphone again.
        jarvisWanted = saved == null && asksForJarvis(getIntent());
        if (!browserIsRecent()) {
            // The page needs features that an old WebView lacks. Explain instead of showing a blank screen.
            askForNewerBrowser();
            return;
        }
        try {
            if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
            page = new WebView(this);
        } catch (RuntimeException updating) {
            // Android has no usable WebView, for example while it is being updated.
            page = null;
            askForNewerBrowser();
            return;
        }
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(Color.WHITE);
        frame.addView(page);
        if (Build.VERSION.SDK_INT >= 35) {
            // Newer Android draws apps under the system bars, so keep the page clear of them and the keyboard.
            frame.setOnApplyWindowInsetsListener((view, insets) -> {
                Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(frame);
        WebSettings settings = page.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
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
                String path = String.valueOf(request.getUrl().getPath());
                if (path.matches("/extras/[\\w.-]+")) {
                    try {
                        return new WebResourceResponse("application/octet-stream", null, getAssets().open(path.substring(1)));
                    } catch (IOException missing) {
                        Log.w("OwnNoted", "No file " + path);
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
                long now = SystemClock.elapsedRealtime();
                lostPages = now - lastLoss < 60000 ? lostPages + 1 : 1;
                lastLoss = now;
                if (lostPages < 3) recreate();
                else askToReopen();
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

    void keepPendingFile(byte[] content) throws IOException {
        Files.write(pendingFile().toPath(), content);
    }

    void saveFile(String name) {
        String type = name.endsWith(".json") ? "application/json" : "application/octet-stream";
        try {
            startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_TITLE, name), SAVE_FILE);
        } catch (ActivityNotFoundException none) {
            pendingFile().delete();
            say("找不到文件应用 / No file app found");
        }
    }

    void listen(String language, Listener.Result result) {
        if (!resumed) {
            result.end(false, "silence");
            return;
        }
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
            hear(language, result);
            return;
        }
        if (waitingResult != null) waitingResult.end(false, "silence");
        waitingLanguage = language;
        waitingResult = result;
        asking = true;
        requestPermissions(new String[] {Manifest.permission.RECORD_AUDIO}, MICROPHONE);
    }

    /** Writes down everything said until the meeting is finished. The screen stays on, because Android silences apps in the background. */
    void recordMeeting(Listener.Result result) {
        if (!resumed) {
            result.end(false, "silence");
            return;
        }
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            if (waitingResult != null) waitingResult.end(false, "silence");
            waitingLanguage = null;
            waitingResult = result;
            asking = true;
            requestPermissions(new String[] {Manifest.permission.RECORD_AUDIO}, MICROPHONE);
            return;
        }
        listener.stop();
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        ear.startMeeting(new Listener.Result() {
            @Override public void part(String text) { result.part(text); }
            @Override public void volume(float level) { }
            @Override public void end(boolean ok, String value) {
                getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                result.end(ok, value);
            }
        });
    }

    void finishMeeting() {
        ear.finish();
    }

    /** The offline model once it is there, and the phone's own service until then. */
    private void hear(String language, Listener.Result result) {
        if (ear.inMeeting()) {
            result.end(false, "silence");
            return;
        }
        listener.stop();
        if (ear.ready()) ear.start(language, result, () -> listener.start(language, result));
        else listener.start(language, result);
    }

    /** Only the offline model can do this. The phone's own service would beep into the answer. */
    void listenOver(String language, Listener.Result result) {
        if (!resumed || ear.inMeeting() || !ear.ready() ||
                checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) result.end(false, "silence");
        else ear.startOver(language, result);
    }

    void stopListening() {
        if (!ear.inMeeting()) ear.stop();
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
        else if (results[0] == PackageManager.PERMISSION_GRANTED) {
            if (waitingLanguage == null) recordMeeting(result);
            else hear(waitingLanguage, result);
        }
        else result.end(false, "permission");
    }

    private static boolean asksForJarvis(Intent intent) {
        String action = intent == null ? null : intent.getAction();
        return "com.profunction.ownnoted.JARVIS".equals(action) || Intent.ACTION_ASSIST.equals(action);
    }

    private void showJarvis() {
        if (!pageReady || !jarvisWanted || !resumed) return;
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
            if (result == RESULT_OK && data != null && data.getData() != null) writePendingFile(data.getData());
            else pendingFile().delete();
        }
    }

    /** Kept on disk, because Android may close the app while the save screen is open. */
    private File pendingFile() {
        return new File(getCacheDir(), "pending-export");
    }

    private void writePendingFile(Uri target) {
        Context context = getApplicationContext();
        File source = pendingFile();
        new Thread(() -> {
            boolean saved = false;
            try (OutputStream output = context.getContentResolver().openOutputStream(target, "wt")) {
                if (output != null && source.length() > 0) {
                    Files.copy(source.toPath(), output);
                    saved = true;
                }
            } catch (IOException | RuntimeException failed) {
                Log.w("OwnNoted", "Export failed", failed);
            }
            source.delete();
            if (!saved) {
                try {
                    // An empty file must not pass for a backup.
                    DocumentsContract.deleteDocument(context.getContentResolver(), target);
                } catch (IOException | RuntimeException kept) {
                    Log.w("OwnNoted", "Empty export was not removed", kept);
                }
            }
            String message = saved ? "已保存 / Saved" : "保存失败，请再导出一次 / Could not save. Please export again";
            new Handler(Looper.getMainLooper()).post(() -> Toast.makeText(context, message, Toast.LENGTH_LONG).show());
        }).start();
    }

    void say(String text) {
        Toast.makeText(this, text, Toast.LENGTH_LONG).show();
    }

    private boolean browserIsRecent() {
        try {
            // Some makers number their WebView differently, so ask for the engine it is built on.
            Matcher engine = Pattern.compile("Chrome/(\\d+)").matcher(WebSettings.getDefaultUserAgent(this));
            return !engine.find() || Integer.parseInt(engine.group(1)) >= OLDEST_BROWSER;
        } catch (RuntimeException missing) {
            return false;
        }
    }

    private void askToReopen() {
        if (isFinishing()) return;
        new AlertDialog.Builder(this).setCancelable(false).setTitle("OwnNoted")
                .setMessage("页面多次中断，手机内存可能不足。已保存的笔记还在。请先关闭其他应用。\n\nThe page stopped several times, perhaps because memory is low. Saved notes are safe. Close other apps first.")
                .setPositiveButton("重新打开 / Reopen", (dialog, which) -> {
                    lostPages = 0;
                    recreate();
                })
                .setNegativeButton("关闭 / Close", (dialog, which) -> finish()).show();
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
    protected void onResume() {
        super.onResume();
        resumed = true;
        if (page != null) page.evaluateJavascript("window.jarvisResumed && jarvisResumed()", null);
        showJarvis();
    }

    @Override
    protected void onPause() {
        super.onPause();
        resumed = false;
        if (page == null) return;
        // A permission question also pauses the app, but the conversation goes on after it.
        if (!asking) {
            stopListening();
            finishMeeting();
            page.evaluateJavascript("window.jarvisPaused && jarvisPaused()", null);
        }
        page.evaluateJavascript("typeof flushNotebook === 'function' && void flushNotebook()", null);
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        if (page == null) return;
        listener.stop();
        ear.close();
        bridge.close();
        ((ViewGroup) page.getParent()).removeView(page);
        page.destroy();
    }
}
