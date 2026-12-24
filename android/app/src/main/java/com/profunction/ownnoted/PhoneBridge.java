package com.profunction.ownnoted;

import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import com.google.mlkit.nl.translate.Translation;
import com.google.mlkit.nl.translate.Translator;
import com.google.mlkit.nl.translate.TranslatorOptions;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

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
    private volatile boolean speechReady;

    PhoneBridge(MainActivity app, WebView page) {
        this.app = app;
        this.page = page;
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

    private void run(String script) {
        page.post(() -> page.evaluateJavascript(script, null));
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
            if (voice.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) continue;
            list.put(new JSONObject()
                    .put("name", voice.getLocale().getDisplayName() + " · " + voice.getName())
                    .put("voiceURI", voice.getName())
                    .put("lang", voice.getLocale().toLanguageTag())
                    .put("localService", !voice.isNetworkConnectionRequired())
                    .put("default", voice.equals(standard)));
        }
        return list.toString();
    }

    @JavascriptInterface
    public void speak(String id, String text, String name, String language, float rate) {
        Set<Voice> voices = speechReady ? speech.getVoices() : null;
        Voice chosen = null;
        if (voices != null) for (Voice voice : voices) if (voice.getName().equals(name)) chosen = voice;
        if (chosen != null) speech.setVoice(chosen);
        else if (!language.isEmpty()) speech.setLanguage(Locale.forLanguageTag(language));
        speech.setSpeechRate(rate);
        if (speech.speak(text, TextToSpeech.QUEUE_FLUSH, new Bundle(), id) != TextToSpeech.SUCCESS) reply(id, false, "Speech failed");
    }

    @JavascriptInterface
    public void stopSpeaking() {
        speech.stop();
    }

    private synchronized Translator translator(String from, String to) {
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
        byte[] bytes = Base64.decode(content, Base64.DEFAULT);
        app.runOnUiThread(() -> app.saveFile(name, bytes));
    }

    synchronized void close() {
        speech.shutdown();
        for (Translator translator : translators.values()) translator.close();
    }
}
