package com.profunction.ownnoted;

import android.Manifest;
import androidx.core.content.FileProvider;
import android.provider.MediaStore;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.DocumentsContract;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.view.WindowInsets;
import android.webkit.GeolocationPermissions;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Consumer;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Shows the offline page and lends it the phone's file pickers, voices and translator. */
public class MainActivity extends Activity {
    // A fixed secure address keeps the saved notes in the same place across updates.
    private static final String HOST = "appassets.androidplatform.net";
    static final String REVIEW = "com.profunction.ownnoted.REVIEW";
    private static final int OPEN_FILE = 1, SAVE_FILE = 2, MICROPHONE = 3, NOTICES = 4, FOLDER = 5, VIDEO = 6, PHOTO = 7, PLACE = 8, OLDEST_BROWSER = 105;
    private GeolocationPermissions.Callback placeAnswer;
    private String placeOrigin;
    private WebView page;
    private PhoneBridge bridge;
    private ValueCallback<Uri[]> chosenFiles;
    private static int lostPages;
    private static long lastLoss;
    private boolean resumed;
    private int visits;
    private Listener listener;
    private Ear ear;
    private String waitingLanguage;
    private Listener.Result waitingResult;
    // Kept while the process lives, so that a rebuilt screen does not ask again.
    private static boolean opened;
    private static long leftAt;
    private Lock lock;
    private View cover;
    private boolean locked, waitForTap, reviewWanted;
    private Consumer<Boolean> folderResult;
    private Consumer<Uri> videoResult;
    private Intent shared;
    /** The answer of a sign-in in the browser. */
    private String signedIn;
    private boolean pageReady, jarvisWanted, askedForNotices, asking;

    static boolean sideways(android.content.Context context) {
        return context.getSharedPreferences("screen", MODE_PRIVATE).getBoolean("sideways", false);
    }

    /** The screen stays the way the person chose, also after the app was closed. */
    void turn(boolean sideways) {
        getSharedPreferences("screen", MODE_PRIVATE).edit().putBoolean("sideways", sideways).apply();
        setRequestedOrientation(sideways ? android.content.pm.ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE : android.content.pm.ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
    }

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        if (sideways(this)) turn(true);
        listener = new Listener(this);
        ear = new Ear(this);
        lock = new Lock(this);
        // A screen that Android rebuilds keeps its old intent, which must not open the microphone again.
        if (saved == null) keepWishes(getIntent());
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
        cover = makeCover();
        frame.addView(cover);
        setContentView(frame);
        hideFromRecents();
        if (Lock.on(this) && !(opened && SystemClock.elapsedRealtime() - leftAt < 60000)) lockNow();
        else opened = true;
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
                if (path.matches("/shared/\\d+")) {
                    try {
                        return new WebResourceResponse("application/octet-stream", null,
                                Files.newInputStream(new File(getCacheDir(), path.substring(1).replace('/', '-')).toPath()));
                    } catch (IOException missing) {
                        Log.w("OwnNoted", "Nothing shared at " + path);
                    }
                }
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
                showWishes();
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
                        say("No browser found / 找不到浏览器");
                    }
                }
                return true;
            }
        });
        page.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback answer) {
                if (origin == null || !HOST.equals(Uri.parse(origin).getHost())) {
                    answer.invoke(origin, false, false);
                    return;
                }
                // An approximate position is enough for the map to work.
                if (mayLocate()) {
                    answer.invoke(origin, true, false);
                    return;
                }
                if (placeAnswer != null) placeAnswer.invoke(placeOrigin, false, false);
                placeAnswer = answer;
                placeOrigin = origin;
                asking = true;
                requestPermissions(new String[] {Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, PLACE);
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams wanted) {
                if (chosenFiles != null) chosenFiles.onReceiveValue(null);
                chosenFiles = callback;
                if (wanted.isCaptureEnabled() && takePhoto()) return true;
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
                    say("No file app found / 找不到文件应用");
                    return false;
                }
                return true;
            }
        });
        page.loadUrl("https://" + HOST + "/index.html");
    }

    /** One photo at a time, in the cache. The next one takes its place. */
    private File photoFile() {
        return new File(getCacheDir(), "photos/receipt.jpg");
    }

    private Uri photoAddress() {
        return FileProvider.getUriForFile(this, getPackageName() + ".photos", photoFile());
    }

    /** The phone's own camera app takes the picture, so OwnNoted needs no camera permission. */
    private boolean takePhoto() {
        photoFile().getParentFile().mkdirs();
        photoFile().delete();
        try {
            Uri address = photoAddress();
            Intent camera = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, address)
                    .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            camera.setClipData(ClipData.newRawUri("", address));
            startActivityForResult(camera, PHOTO);
            return true;
        } catch (ActivityNotFoundException | SecurityException none) {
            // Without a camera app the file window opens instead.
            return false;
        }
    }

    void keepPendingFile(byte[] content) throws IOException {
        Files.write(pendingFile().toPath(), content);
    }

    void saveFile(String name) {
        String type = name.endsWith(".json") ? "application/json" : name.endsWith(".mp4") ? "video/mp4"
                : name.endsWith(".webm") ? "video/webm" : "application/octet-stream";
        try {
            startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_TITLE, name), SAVE_FILE);
        } catch (ActivityNotFoundException none) {
            pendingFile().delete();
            say("No file app found / 找不到文件应用");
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
        if (request == PLACE && placeAnswer != null) {
            GeolocationPermissions.Callback answer = placeAnswer;
            placeAnswer = null;
            answer.invoke(placeOrigin, mayLocate(), false);
            return;
        }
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

    private boolean mayLocate() {
        return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED ||
                checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    private static boolean asksForJarvis(Intent intent) {
        String action = intent == null ? null : intent.getAction();
        return "com.profunction.ownnoted.JARVIS".equals(action) || Intent.ACTION_ASSIST.equals(action);
    }

    private void keepWishes(Intent intent) {
        String action = intent == null ? null : intent.getAction();
        jarvisWanted = asksForJarvis(intent);
        reviewWanted = REVIEW.equals(action);
        Uri link = Intent.ACTION_VIEW.equals(action) ? intent.getData() : null;
        if (link != null && getPackageName().equals(link.getScheme()) && "login".equals(link.getHost())) signedIn = link.toString();
        if (Intent.ACTION_SEND.equals(action) || Intent.ACTION_SEND_MULTIPLE.equals(action)) shared = intent;
    }

    /** What was asked from outside, once the page is there and unlocked. */
    private void showWishes() {
        if (!pageReady || !resumed || locked) return;
        if (jarvisWanted) page.evaluateJavascript("typeof openJarvis === 'function' && void openJarvis(true)", null);
        if (reviewWanted) page.evaluateJavascript("typeof openCarryOver === 'function' && void openCarryOver()", null);
        if (signedIn != null) page.evaluateJavascript("window.cloudReturned && void cloudReturned(" + JSONObject.quote(signedIn) + ")", null);
        jarvisWanted = reviewWanted = false;
        signedIn = null;
        if (shared == null) return;
        Intent received = shared;
        shared = null;
        new Thread(() -> readShared(received)).start();
    }

    private void readShared(Intent received) {
        List<Uri> pictures = new ArrayList<>();
        String words = "";
        try {
            // Another app fills these, so nothing about them is certain.
            CharSequence text = received.getCharSequenceExtra(Intent.EXTRA_TEXT);
            String subject = received.getStringExtra(Intent.EXTRA_SUBJECT);
            words = text == null ? "" : text.toString();
            if (subject != null && !words.contains(subject)) words = (subject + "\n" + words).trim();
            if (Intent.ACTION_SEND_MULTIPLE.equals(received.getAction())) {
                List<Uri> list = received.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
                if (list != null) pictures.addAll(list);
            } else if (received.getParcelableExtra(Intent.EXTRA_STREAM) instanceof Uri) {
                pictures.add(received.getParcelableExtra(Intent.EXTRA_STREAM));
            }
        } catch (RuntimeException odd) {
            Log.w("OwnNoted", "The shared content could not be read", odd);
        }
        int kept = 0;
        for (Uri picture : pictures) {
            // Never this app's own files.
            if (kept == 6 || picture == null || !"content".equals(picture.getScheme())) continue;
            File target = new File(getCacheDir(), "shared-" + kept);
            try (InputStream input = getContentResolver().openInputStream(picture)) {
                if (input == null) continue;
                Files.copy(input, target.toPath(), StandardCopyOption.REPLACE_EXISTING);
                kept++;
            } catch (IOException | RuntimeException unreadable) {
                Log.w("OwnNoted", "A shared picture could not be read", unreadable);
            }
        }
        String script = "typeof receiveShared === 'function' && void receiveShared(" + JSONObject.quote(words.substring(0, Math.min(words.length(), 200000))) + "," + kept + ")";
        runOnUiThread(() -> { if (!isDestroyed()) page.evaluateJavascript(script, null); });
    }

    private View makeCover() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setBackgroundColor(Color.WHITE);
        box.setClickable(true);
        ImageView mark = new ImageView(this);
        mark.setImageResource(R.mipmap.ic_launcher);
        int size = (int) (72 * getResources().getDisplayMetrics().density);
        box.addView(mark, new LinearLayout.LayoutParams(size, size));
        Button open = new Button(this);
        open.setText("Unlock / 解锁");
        open.setOnClickListener(view -> askToUnlock());
        box.addView(open, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        box.setVisibility(View.GONE);
        return box;
    }

    private void lockNow() {
        locked = true;
        opened = waitForTap = false;
        cover.setVisibility(View.VISIBLE);
        page.setVisibility(View.INVISIBLE);
    }

    private void askToUnlock() {
        if (!locked || lock.busy()) return;
        if (!Lock.on(this)) {
            unlocked();
            return;
        }
        lock.ask(passed -> {
            if (passed) unlocked();
            else waitForTap = true;
        });
    }

    private void unlocked() {
        locked = false;
        opened = true;
        cover.setVisibility(View.GONE);
        page.setVisibility(View.VISIBLE);
        if (resumed) page.evaluateJavascript("window.jarvisResumed && jarvisResumed()", null);
        showWishes();
    }

    private void hideFromRecents() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) setRecentsScreenshotEnabled(!Lock.on(this));
    }

    /** Both switching on and switching off need the owner of the phone. */
    void setLock(boolean on, Listener.Result result) {
        if (!Lock.possible(this)) {
            result.end(false, "none");
            return;
        }
        lock.ask(passed -> {
            if (passed) {
                Lock.set(this, on);
                hideFromRecents();
                TodayWidget.refresh(this);
            }
            result.end(passed, passed ? "" : "refused");
        });
    }

    void shareVideo(String words, Consumer<Boolean> result) {
        chooseVideo(video -> result.accept(video != null && sendVideo(video, words)));
    }

    /** The answer is null if no video was chosen. */
    void chooseVideo(Consumer<Uri> result) {
        if (videoResult != null) videoResult.accept(null);
        videoResult = result;
        try {
            startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("video/*"), VIDEO);
        } catch (ActivityNotFoundException none) {
            videoResult = null;
            result.accept(null);
            say("No file app found / 找不到文件应用");
        }
    }

    private boolean sendVideo(Uri video, String words) {
        String type = getContentResolver().getType(video);
        Intent send = new Intent(Intent.ACTION_SEND).setType(type == null ? "video/*" : type)
                .putExtra(Intent.EXTRA_STREAM, video).putExtra(Intent.EXTRA_TEXT, words)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        send.setClipData(ClipData.newRawUri("", video));
        try {
            startActivity(Intent.createChooser(send, null));
            return true;
        } catch (ActivityNotFoundException | SecurityException refused) {
            Log.w("OwnNoted", "This video cannot be shared", refused);
            return false;
        }
    }

    void chooseFolder(Consumer<Boolean> result) {
        if (folderResult != null) folderResult.accept(false);
        folderResult = result;
        try {
            startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE)
                    // Android refuses the top folder and Download, so the picker starts where one tap is enough.
                    .putExtra(DocumentsContract.EXTRA_INITIAL_URI, Uri.parse("content://com.android.externalstorage.documents/document/primary%3ADocuments")), FOLDER);
        } catch (ActivityNotFoundException none) {
            folderResult = null;
            result.accept(false);
            say("No file app found / 找不到文件应用");
        }
    }

    @Override
    protected void onStart() {
        super.onStart();
        if (page != null && !locked && !lock.busy() && Lock.on(this) && SystemClock.elapsedRealtime() - leftAt > 60000 && leftAt > 0) lockNow();
    }

    @Override
    protected void onStop() {
        super.onStop();
        if (!locked) leftAt = SystemClock.elapsedRealtime();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        keepWishes(intent);
        showWishes();
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == Lock.REQUEST) lock.end(result == RESULT_OK);
        if (request == FOLDER) {
            boolean kept = false;
            if (result == RESULT_OK && data != null && data.getData() != null) {
                try {
                    new Backups(this).keepFolder(data.getData());
                    kept = true;
                } catch (SecurityException refused) {
                    Log.w("OwnNoted", "This folder cannot be used", refused);
                }
            }
            Consumer<Boolean> waiting = folderResult;
            folderResult = null;
            if (waiting != null) waiting.accept(kept);
        }
        if (request == VIDEO) {
            Consumer<Uri> waiting = videoResult;
            videoResult = null;
            if (waiting != null) waiting.accept(result == RESULT_OK && data != null ? data.getData() : null);
        }
        if (request == PHOTO && chosenFiles != null) {
            boolean taken = result == RESULT_OK && photoFile().length() > 0;
            chosenFiles.onReceiveValue(taken ? new Uri[] {photoAddress()} : null);
            chosenFiles = null;
        }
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
            String message = saved ? "Saved / 已保存" : "Could not save. Please export again / 保存失败，请再导出一次";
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
                .setMessage("The page stopped several times, perhaps because memory is low. Saved notes are safe. Close other apps first.\n\n页面多次中断，手机内存可能不足。已保存的笔记还在。请先关闭其他应用。")
                .setPositiveButton("Reopen / 重新打开", (dialog, which) -> {
                    lostPages = 0;
                    recreate();
                })
                .setNegativeButton("Close / 关闭", (dialog, which) -> finish()).show();
    }

    private void askForNewerBrowser() {
        new AlertDialog.Builder(this).setCancelable(false).setTitle("OwnNoted")
                .setMessage("Please update Android System WebView and Chrome, then open OwnNoted again.\n\n请先更新「Android System WebView」和 Chrome，再打开 OwnNoted。")
                .setPositiveButton("Update / 更新", (dialog, which) -> {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=com.google.android.webview")));
                    } catch (ActivityNotFoundException none) {
                        say("No app store found / 找不到应用商店");
                    }
                    finish();
                })
                .setNegativeButton("Close / 关闭", (dialog, which) -> finish()).show();
    }

    @Override
    public void onBackPressed() {
        if (page == null) {
            finish();
            return;
        }
        if (locked) {
            moveTaskToBack(true);
            return;
        }
        // The page answers a little later. By then the person may have left and come back, and must not be sent away again.
        int visit = visits;
        page.evaluateJavascript("typeof phoneBack === 'function' && phoneBack()", handled -> {
            if (!"true".equals(handled) && resumed && visit == visits) moveTaskToBack(true);
        });
    }

    @Override
    protected void onResume() {
        super.onResume();
        resumed = true;
        visits++;
        if (page == null) return;
        if (locked) {
            if (!waitForTap) askToUnlock();
            return;
        }
        page.evaluateJavascript("window.jarvisResumed && jarvisResumed()", null);
        showWishes();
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
        if (!asking && !locked) page.evaluateJavascript("typeof backupWhenLeaving === 'function' && void backupWhenLeaving()", null);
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
