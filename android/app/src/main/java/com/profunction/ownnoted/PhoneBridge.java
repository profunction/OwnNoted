package com.profunction.ownnoted;

import android.appwidget.AppWidgetManager;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Intent;
import android.media.AudioManager;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.Settings;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.util.Base64;
import android.util.Log;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import com.google.mlkit.nl.translate.Translation;
import com.google.mlkit.nl.translate.Translator;
import com.google.mlkit.nl.translate.TranslatorOptions;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/** The methods that public/android.js calls. Answers return through ownNotedReply. */
class PhoneBridge {
    private final MainActivity app;
    private final WebView page;
    private final TextToSpeech speech;
    private final Map<String, Translator> translators = new HashMap<>();
    private volatile boolean speechReady, closed;
    private final ModelStore models, ear;
    private final ModelClient model;
    private final Backups backups;
    private final Shop shop;
    private final Speaker speaker;
    private final Social social;

    PhoneBridge(MainActivity app, WebView page) {
        this.app = app;
        this.page = page;
        models = new ModelStore(app, ModelStore.AI);
        ear = new ModelStore(app, ModelStore.EAR);
        model = new ModelClient(app);
        backups = new Backups(app);
        shop = new Shop(app);
        speaker = new Speaker(app);
        social = new Social(app);
        speech = new TextToSpeech(app, status -> {
            speechReady = status == TextToSpeech.SUCCESS;
            if (speechReady) run("window.ownNotedVoicesChanged && ownNotedVoicesChanged()");
        });
        speech.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) { }
            @Override public void onDone(String id) { reply(id, true, ""); }
            @Override public void onError(String id) { reply(id, false, "Speech failed"); }
        });
    }

    /** Work that arrives after the screen has closed is dropped. */
    private void onScreen(Runnable work) {
        app.runOnUiThread(() -> { if (!closed) work.run(); });
    }

    private void run(String script) {
        page.post(() -> { if (!closed) page.evaluateJavascript(script, null); });
    }

    private void reply(String id, boolean ok, String value) {
        run("ownNotedReply(" + JSONObject.quote(id) + "," + ok + "," + JSONObject.quote(value) + ")");
    }

    @JavascriptInterface
    public String voices() throws JSONException {
        JSONArray list = new JSONArray();
        Set<Voice> voices = speechReady ? speech.getVoices() : null;
        if (voices == null) return "[]";
        Voice standard = speech.getDefaultVoice();
        for (Voice voice : voices) {
            if (voice.getFeatures() != null && voice.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) continue;
            list.put(new JSONObject()
                    .put("name", voice.getLocale().getDisplayName() + " · " + voice.getName())
                    .put("voiceURI", voice.getName())
                    .put("lang", voice.getLocale().toLanguageTag())
                    .put("localService", !voice.isNetworkConnectionRequired())
                    .put("default", voice.equals(standard)));
        }
        return list.toString();
    }

    /** Where voices are chosen and installed. The name of this page is not part of Android's public list, so there is a second way. */
    @JavascriptInterface
    public void voiceSettings() {
        onScreen(() -> {
            for (String page : new String[] {"com.android.settings.TTS_SETTINGS", TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA, Settings.ACTION_SETTINGS}) {
                try {
                    app.startActivity(new Intent(page));
                    return;
                } catch (ActivityNotFoundException | SecurityException missing) {
                    Log.i("OwnNoted", "No such page: " + page);
                }
            }
        });
    }

    /** With the media sound at zero an answer would be read to nobody. */
    @JavascriptInterface
    public boolean sideways() {
        return MainActivity.sideways(app);
    }

    @JavascriptInterface
    public void turn(boolean sideways) {
        onScreen(() -> app.turn(sideways));
    }

    @JavascriptInterface
    public boolean soundOff() {
        return app.getSystemService(AudioManager.class).getStreamVolume(AudioManager.STREAM_MUSIC) == 0;
    }

    @JavascriptInterface
    public void speak(String id, String text, String name, String language, float rate) {
        Set<Voice> voices = speechReady ? speech.getVoices() : null;
        Voice chosen = null;
        if (voices != null) for (Voice voice : voices) if (voice.getName().equals(name)) chosen = voice;
        // A voice that cannot be used any more is a failure, so that another one is tried.
        if (chosen != null) {
            if (speech.setVoice(chosen) != TextToSpeech.SUCCESS) {
                reply(id, false, "Voice not usable");
                return;
            }
        } else if (!language.isEmpty() && speech.setLanguage(Locale.forLanguageTag(language)) < TextToSpeech.LANG_AVAILABLE) {
            reply(id, false, "No voice for this language");
            return;
        }
        speech.setSpeechRate(rate);
        if (speech.speak(text, TextToSpeech.QUEUE_FLUSH, new Bundle(), id) != TextToSpeech.SUCCESS) reply(id, false, "Speech failed");
    }

    @JavascriptInterface
    public void listen(String id, String language) {
        onScreen(() -> app.listen(language, new Listener.Result() {
            @Override public void part(String text) { run("ownNotedHeard(" + JSONObject.quote(text) + ")"); }
            @Override public void volume(float level) { run("ownNotedVolume(" + level + ")"); }
            @Override public void end(boolean ok, String value) { reply(id, ok, value); }
        }));
    }

    @JavascriptInterface
    public void stopListening() {
        onScreen(app::stopListening);
    }

    @JavascriptInterface
    public void listenOver(String id, String language) {
        onScreen(() -> app.listenOver(language, new Listener.Result() {
            @Override public void part(String text) { run("ownNotedHeard(" + JSONObject.quote(text) + ")"); }
            @Override public void volume(float level) { }
            @Override public void end(boolean ok, String value) { reply(id, ok, value); }
        }));
    }

    @JavascriptInterface
    public void recordMeeting(String id) {
        onScreen(() -> app.recordMeeting(new Listener.Result() {
            @Override public void part(String text) { run("ownNotedSentence(" + JSONObject.quote(text) + ")"); }
            @Override public void volume(float level) { }
            @Override public void end(boolean ok, String value) { reply(id, ok, value); }
        }));
    }

    @JavascriptInterface
    public void finishMeeting() {
        onScreen(app::finishMeeting);
    }

    @JavascriptInterface
    public void setReminders(String list) {
        try {
            Reminders.replace(app.getApplicationContext(), list);
        } catch (JSONException | RuntimeException failed) {
            Log.w("OwnNoted", "Reminders were not updated", failed);
        }
        if (!"[]".equals(list)) onScreen(app::allowNotices);
    }

    @JavascriptInterface
    public String modelStatus() throws JSONException {
        return models.status();
    }

    @JavascriptInterface
    public String earStatus() throws JSONException {
        return ear.status();
    }

    @JavascriptInterface
    public String downloadEar(boolean mobile) {
        return ear.download(mobile);
    }

    @JavascriptInterface
    public void deleteEar() {
        onScreen(ear::delete);
    }

    /** An empty answer means that the download has started. */
    @JavascriptInterface
    public String downloadModel(boolean mobile) {
        return models.download(mobile);
    }

    @JavascriptInterface
    public void deleteModel() {
        onScreen(() -> {
            model.close();
            models.delete();
        });
    }

    @JavascriptInterface
    public void askModel(String id, String system, String turns, String question) throws JSONException {
        String path = models.ready();
        if (path == null) {
            reply(id, false, "missing");
            return;
        }
        JSONArray list = new JSONArray(turns);
        String[] earlier = new String[list.length()];
        for (int i = 0; i < earlier.length; i++) earlier[i] = list.getString(i);
        Bundle data = new Bundle();
        data.putString("path", path);
        data.putString("system", system);
        data.putStringArray("turns", earlier);
        data.putString("question", question);
        onScreen(() -> model.ask(data, new Listener.Result() {
            @Override public void part(String text) { run("ownNotedAnswer(" + JSONObject.quote(text) + ")"); }
            @Override public void volume(float level) { }
            @Override public void end(boolean ok, String value) { reply(id, ok, value); }
        }));
    }

    @JavascriptInterface
    public void stopModel() {
        onScreen(model::stop);
    }

    @JavascriptInterface
    public void stopSpeaking() {
        speech.stop();
    }

    /** The natural voice that comes with the app. Each sentence is made first and played when its turn comes. */
    @JavascriptInterface
    public boolean naturalVoice() {
        return speaker.available();
    }

    @JavascriptInterface
    public void warmVoice() {
        speaker.warm();
    }

    @JavascriptInterface
    public void makeVoice(String id, String text, float speed) {
        speaker.make(id, text, speed, (ok, value) -> reply(id, ok, value));
    }

    @JavascriptInterface
    public void playVoice(String id, String sound) {
        speaker.play(sound, (ok, value) -> reply(id, ok, value));
    }

    @JavascriptInterface
    public void stopVoice() {
        speaker.stop();
    }

    /** Loads the AI model while the person is still speaking. */
    @JavascriptInterface
    public void warmModel() {
        String path = models.ready();
        if (path == null || !models.roomy()) return;
        Bundle data = new Bundle();
        data.putString("path", path);
        onScreen(() -> model.warm(data));
    }

    private synchronized Translator translator(String from, String to) {
        if (closed) throw new IllegalStateException("Closed");
        return translators.computeIfAbsent(from + to, key -> Translation.getClient(
                new TranslatorOptions.Builder().setSourceLanguage(from).setTargetLanguage(to).build()));
    }

    /** Downloads the language model the first time. Later translations stay on the phone. */
    @JavascriptInterface
    public void prepareTranslation(String id, String from, String to) {
        translator(from, to).downloadModelIfNeeded()
                .addOnSuccessListener(done -> reply(id, true, ""))
                .addOnFailureListener(error -> reply(id, false, String.valueOf(error.getMessage())));
    }

    @JavascriptInterface
    public void translate(String id, String from, String to, String text) {
        translator(from, to).translate(text)
                .addOnSuccessListener(result -> reply(id, true, result))
                .addOnFailureListener(error -> reply(id, false, String.valueOf(error.getMessage())));
    }

    @JavascriptInterface
    public void saveFile(String name, String content) {
        try {
            byte[] bytes = Base64.decode(content, Base64.DEFAULT);
            app.keepPendingFile(bytes);
            onScreen(() -> app.saveFile(name));
        } catch (IOException | IllegalArgumentException | OutOfMemoryError failed) {
            onScreen(() -> app.say("Could not save / 保存失败"));
        }
    }

    @JavascriptInterface
    public String backupFolder() {
        return backups.folder();
    }

    @JavascriptInterface
    public void chooseBackupFolder(String id) {
        onScreen(() -> app.chooseFolder(kept -> reply(id, kept, "")));
    }

    /** The person picks a video, then the app that gets it. OwnNoted keeps no copy. */
    @JavascriptInterface
    public void shareVideo(String id, String words) {
        onScreen(() -> app.shareVideo(words, sent -> reply(id, true, String.valueOf(sent))));
    }

    @JavascriptInterface
    public String socialAddress() { return social.address(); }

    @JavascriptInterface
    public void socialConnect(String id, String address, String key) { social.connect(address, key, answer(id)); }

    @JavascriptInterface
    public void socialForget() { social.forget(); }

    @JavascriptInterface
    public void socialCall(String id, String method, String path, String body) { social.call(method, path, body, answer(id)); }

    /** The person picks the video. An empty answer means that none was picked. */
    @JavascriptInterface
    public void socialVideo(String id) {
        onScreen(() -> app.chooseVideo(video -> {
            if (video == null) reply(id, true, "");
            else social.upload(video, percent -> run("ownNotedSent(" + percent + ")"), answer(id));
        }));
    }

    /** Android's own print screen, which also saves a PDF. The page prepares what goes on the paper. */
    private Listener.Result answer(String id) {
        return new Listener.Result() {
            @Override public void part(String text) { }
            @Override public void volume(float level) { }
            @Override public void end(boolean ok, String value) { reply(id, ok, value); }
        };
    }

    @JavascriptInterface
    public void shopPrices(String id) { onScreen(() -> shop.prices(answer(id))); }

    @JavascriptInterface
    public void shopBuy(String id, String product, String account) { onScreen(() -> shop.buy(product, account, answer(id))); }

    @JavascriptInterface
    public void shopOwned(String id) { onScreen(() -> shop.owned(answer(id))); }

    @JavascriptInterface
    public void print(String id, String title) {
        onScreen(() -> {
            try {
                app.getSystemService(PrintManager.class).print(title, page.createPrintDocumentAdapter(title),
                        new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build());
                reply(id, true, "");
            } catch (RuntimeException none) {
                Log.w("OwnNoted", "Printing is not available", none);
                reply(id, false, "print");
            }
        });
    }

    @JavascriptInterface
    public void forgetBackupFolder() {
        backups.forget(null);
    }

    /** A notebook with pictures is large, so it arrives in parts. An answer other than an empty one is a fault. */
    @JavascriptInterface
    public String addBackup(boolean first, String part) {
        try {
            if (first) backups.begin();
            backups.add(part);
            return "";
        } catch (IOException | RuntimeException failed) {
            return String.valueOf(failed.getMessage());
        }
    }

    @JavascriptInterface
    public void finishBackup(String id, String name) {
        new Thread(() -> {
            try {
                backups.finish(name);
                reply(id, true, "");
            } catch (IOException | RuntimeException failed) {
                Log.w("OwnNoted", "The folder backup failed", failed);
                reply(id, false, String.valueOf(failed.getMessage()));
            }
        }).start();
    }

    @JavascriptInterface
    public void setWidget(String data) {
        onScreen(() -> TodayWidget.show(app.getApplicationContext(), data));
    }

    /** False when this Home Screen cannot place widgets for apps. */
    @JavascriptInterface
    public boolean pinWidget() {
        AppWidgetManager manager = AppWidgetManager.getInstance(app);
        return manager != null && manager.isRequestPinAppWidgetSupported() &&
                manager.requestPinAppWidget(new ComponentName(app, TodayWidget.class), null, null);
    }

    @JavascriptInterface
    public boolean lockOn() {
        return Lock.on(app);
    }

    @JavascriptInterface
    public void setLock(String id, boolean on) {
        onScreen(() -> app.setLock(on, new Listener.Result() {
            @Override public void part(String text) { }
            @Override public void volume(float level) { }
            @Override public void end(boolean ok, String value) { reply(id, ok, value); }
        }));
    }

    synchronized void close() {
        closed = true;
        shop.close();
        model.close();
        speaker.close();
        social.close();
        // A stuck speech engine must not freeze the screen.
        new Thread(speech::shutdown).start();
        for (Translator translator : translators.values()) translator.close();
        translators.clear();
    }
}
