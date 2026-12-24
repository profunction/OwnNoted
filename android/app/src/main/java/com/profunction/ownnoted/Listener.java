package com.profunction.ownnoted;

import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;

import java.util.ArrayList;

/** One spoken sentence at a time. Every method runs on the main thread. */
class Listener implements RecognitionListener {
    interface Result {
        void part(String text);
        void end(boolean ok, String value);
    }

    private final MainActivity app;
    private SpeechRecognizer recognizer;
    private Result result;
    private String language;
    private boolean onPhone;

    Listener(MainActivity app) {
        this.app = app;
    }

    void start(String wanted, Result receiver) {
        stop();
        language = wanted;
        result = receiver;
        // Prefer recognition that keeps the sound on the phone.
        begin(Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && SpeechRecognizer.isOnDeviceRecognitionAvailable(app));
    }

    private void begin(boolean local) {
        onPhone = local;
        if (!local && !SpeechRecognizer.isRecognitionAvailable(app)) {
            finish(false, "missing");
            return;
        }
        try {
            recognizer = local ? SpeechRecognizer.createOnDeviceSpeechRecognizer(app) : SpeechRecognizer.createSpeechRecognizer(app);
            recognizer.setRecognitionListener(this);
            recognizer.startListening(new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                    .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                    .putExtra(RecognizerIntent.EXTRA_LANGUAGE, language)
                    .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true));
        } catch (RuntimeException broken) {
            release();
            if (local) begin(false);
            else finish(false, "missing");
        }
    }

    void stop() {
        release();
        result = null;
    }

    private void release() {
        if (recognizer == null) return;
        SpeechRecognizer old = recognizer;
        recognizer = null;
        try {
            old.destroy();
        } catch (RuntimeException alreadyGone) {
            // The recognition service had disconnected.
        }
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
        finish(!text.isEmpty(), text.isEmpty() ? "silence" : text);
    }

    @Override public void onPartialResults(Bundle results) {
        String text = best(results);
        if (result != null && !text.isEmpty()) result.part(text);
    }

    @Override public void onError(int error) {
        if (recognizer == null) return;
        boolean silence = error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT;
        if (onPhone && !silence && error != SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) {
            release();
            begin(false);
            return;
        }
        String reason = "unclear";
        if (silence) reason = "silence";
        else if (error == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) reason = "permission";
        else if (error == SpeechRecognizer.ERROR_NETWORK || error == SpeechRecognizer.ERROR_NETWORK_TIMEOUT || error == SpeechRecognizer.ERROR_SERVER) reason = "network";
        else if (error == 12 || error == 13) reason = "language";
        finish(false, reason);
    }

    @Override public void onReadyForSpeech(Bundle params) { }
    @Override public void onBeginningOfSpeech() { }
    @Override public void onRmsChanged(float volume) { }
    @Override public void onBufferReceived(byte[] buffer) { }
    @Override public void onEndOfSpeech() { }
    @Override public void onEvent(int type, Bundle params) { }
}
