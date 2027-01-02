package com.profunction.ownnoted;

import android.Manifest;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.speech.RecognitionListener;
import android.speech.RecognitionService;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.util.Log;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.LinkedHashSet;

/** One spoken sentence at a time. Every method runs on the main thread. */
class Listener implements RecognitionListener {
    interface Result {
        void part(String text);
        void volume(float level);
        void end(boolean ok, String value);
    }

    private final MainActivity app;
    private SpeechRecognizer recognizer;
    private Result result;
    private String language;
    private static final String ON_PHONE = "phone", USUAL = "usual";
    /** Sent in place of heard words when another service has taken over. */
    static final String SAY_AGAIN = "\u0001";
    private ArrayDeque<String> ways = new ArrayDeque<>();
    private String way;
    private int lastError;
    private boolean spoken;
    /** The words so far. They count when the service never sends its final answer. */
    private String sofar = "";
    private long lastVolume;
    private final Handler clock = new Handler(Looper.getMainLooper());
    // Some recognition services die without a word, which would leave the app listening forever.
    private final Runnable gaveUp = () -> close("unclear");

    Listener(MainActivity app) {
        this.app = app;
    }

    void start(String wanted, Result receiver) {
        stop();
        language = wanted;
        result = receiver;
        ways = ways();
        lastError = 0;
        next();
    }

    /** Every way to listen: on the phone, the usual service, then each other installed service. The one that worked last comes first. */
    private ArrayDeque<String> ways() {
        LinkedHashSet<String> all = new LinkedHashSet<>();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && SpeechRecognizer.isOnDeviceRecognitionAvailable(app)) all.add(ON_PHONE);
        if (SpeechRecognizer.isRecognitionAvailable(app)) {
            all.add(USUAL);
            for (ResolveInfo found : app.getPackageManager().queryIntentServices(new Intent(RecognitionService.SERVICE_INTERFACE), 0)) {
                all.add(new ComponentName(found.serviceInfo.packageName, found.serviceInfo.name).flattenToString());
            }
        }
        ArrayDeque<String> order = new ArrayDeque<>(all);
        String worked = memory().getString(language, "");
        if (order.remove(worked)) order.addFirst(worked);
        return order;
    }

    private SharedPreferences memory() {
        return app.getSharedPreferences("speech", Context.MODE_PRIVATE);
    }

    private void next() {
        way = ways.poll();
        spoken = false;
        sofar = "";
        if (way == null) {
            finish(false, lastError == 0 ? "missing" : reason(lastError) + ":" + lastError);
            return;
        }
        try {
            recognizer = way.equals(ON_PHONE) && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ? SpeechRecognizer.createOnDeviceSpeechRecognizer(app)
                    : way.equals(USUAL) ? SpeechRecognizer.createSpeechRecognizer(app)
                    : SpeechRecognizer.createSpeechRecognizer(app, ComponentName.unflattenFromString(way));
            recognizer.setRecognitionListener(this);
            recognizer.startListening(new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                    .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                    .putExtra(RecognizerIntent.EXTRA_LANGUAGE, language)
                    .putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, app.getPackageName())
                    .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true));
            alive();
        } catch (RuntimeException broken) {
            release();
            next();
        }
    }

    void stop() {
        release();
        result = null;
    }

    private void alive() {
        clock.removeCallbacks(gaveUp);
        if (recognizer != null) clock.postDelayed(gaveUp, 15000);
    }

    private void release() {
        clock.removeCallbacks(gaveUp);
        if (recognizer == null) return;
        SpeechRecognizer old = recognizer;
        recognizer = null;
        try {
            old.destroy();
        } catch (RuntimeException alreadyGone) {
            // The recognition service had disconnected.
        }
    }

    private void close(String reason) {
        if (sofar.isEmpty()) finish(false, reason);
        else finish(true, sofar);
    }

    private void finish(boolean ok, String value) {
        Result receiver = result;
        stop();
        if (receiver != null) receiver.end(ok, value);
    }

    private static String best(Bundle results) {
        ArrayList<String> texts = results == null ? null : results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        return texts == null || texts.isEmpty() || texts.get(0) == null ? "" : texts.get(0);
    }

    @Override public void onResults(Bundle results) {
        String text = best(results);
        if (text.isEmpty()) text = sofar;
        if (!text.isEmpty()) memory().edit().putString(language, way).apply();
        finish(!text.isEmpty(), text.isEmpty() ? "silence" : text);
    }

    @Override public void onPartialResults(Bundle results) {
        alive();
        String text = best(results);
        if (text.isEmpty()) return;
        sofar = text;
        if (result != null) result.part(text);
    }

    @Override public void onError(int error) {
        if (recognizer == null) return;
        if (!sofar.isEmpty() || error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) close("silence");
        else if (error == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS && lastError == 0 && !allowed()) finish(false, "permission");
        else {
            // This service cannot do it, so the next one listens. Words that were already said must be said again.
            Log.i("OwnNoted", "Speech service " + way + " failed with " + error);
            lastError = error;
            boolean again = spoken && !ways.isEmpty();
            release();
            if (again && result != null) result.part(SAY_AGAIN);
            next();
        }
    }

    private boolean allowed() {
        return app.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
    }

    private static String reason(int error) {
        if (error == 12 || error == 13) return "language";
        if (error == SpeechRecognizer.ERROR_NETWORK || error == SpeechRecognizer.ERROR_NETWORK_TIMEOUT) return "network";
        return "service";
    }

    @Override public void onReadyForSpeech(Bundle params) { alive(); }
    @Override public void onBeginningOfSpeech() { spoken = true; alive(); }
    @Override public void onRmsChanged(float volume) {
        // About ten updates a second are enough for the moving orb.
        long now = SystemClock.uptimeMillis();
        if (result == null || now - lastVolume < 90) return;
        lastVolume = now;
        result.volume(Math.max(0, Math.min(1, (volume + 2) / 12)));
    }
    @Override public void onBufferReceived(byte[] buffer) { }
    @Override public void onEndOfSpeech() {
        // The final answer normally follows within a second or two.
        clock.removeCallbacks(gaveUp);
        if (recognizer != null) clock.postDelayed(gaveUp, sofar.isEmpty() ? 10000 : 4000);
    }
    @Override public void onEvent(int type, Bundle params) { }
}
