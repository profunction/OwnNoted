package com.profunction.ownnoted;

import android.app.ActivityManager;
import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioTrack;
import android.os.Process;
import android.util.Log;

import com.k2fsa.sherpa.onnx.GeneratedAudio;
import com.k2fsa.sherpa.onnx.OfflineTts;
import com.k2fsa.sherpa.onnx.OfflineTtsConfig;
import com.k2fsa.sherpa.onnx.OfflineTtsMatchaModelConfig;
import com.k2fsa.sherpa.onnx.OfflineTtsModelConfig;

import java.io.IOException;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;

/** A natural Chinese voice made inside the phone. android/get_voice.py puts its files into the app; without them the phone's own voice is used. */
final class Speaker {
    interface Done { void end(boolean ok, String value); }

    private static final String FOLDER = "voice/";
    private static final int REST_MINUTES = 4;
    private final Context app;
    private final boolean available;
    private final ScheduledExecutorService maker = Executors.newSingleThreadScheduledExecutor(), player = Executors.newSingleThreadScheduledExecutor();
    private final Map<String, GeneratedAudio> sounds = new ConcurrentHashMap<>();
    private volatile int turn;
    private volatile boolean broken;
    private ScheduledFuture<?> rest;
    private OfflineTts voice;

    Speaker(Context context) {
        app = context.getApplicationContext();
        ActivityManager.MemoryInfo info = new ActivityManager.MemoryInfo();
        app.getSystemService(ActivityManager.class).getMemoryInfo(info);
        boolean found = false;
        try {
            String[] files = app.getAssets().list("voice");
            found = files != null && files.length > 5;
        } catch (IOException missing) {
            Log.i("OwnNoted", "No natural voice in this app");
        }
        available = found && info.totalMem >= 2_500_000_000L;
    }

    boolean available() {
        return available && !broken;
    }

    private void load() {
        if (rest != null) rest.cancel(false);
        rest = maker.schedule(this::release, REST_MINUTES, TimeUnit.MINUTES);
        if (voice != null) return;
        long began = System.nanoTime();
        OfflineTtsMatchaModelConfig matcha = new OfflineTtsMatchaModelConfig();
        matcha.setAcousticModel(FOLDER + "model-steps-3.onnx");
        matcha.setVocoder(FOLDER + "vocos-16khz-univ.onnx");
        matcha.setLexicon(FOLDER + "lexicon.txt");
        matcha.setTokens(FOLDER + "tokens.txt");
        OfflineTtsModelConfig model = new OfflineTtsModelConfig();
        model.setMatcha(matcha);
        model.setNumThreads(Math.max(2, Math.min(4, Runtime.getRuntime().availableProcessors() / 2)));
        OfflineTtsConfig config = new OfflineTtsConfig();
        config.setModel(model);
        config.setMaxNumSentences(1);
        voice = new OfflineTts(app.getAssets(), config);
        // The first sentence is always slower, so it is one that nobody hears.
        voice.generate("你好。", 0, 1f);
        Log.i("OwnNoted", "Natural voice ready in " + (System.nanoTime() - began) / 1_000_000 + " ms");
    }

    private void release() {
        if (voice != null) voice.release();
        voice = null;
    }

    void warm() {
        if (available()) maker.execute(() -> {
            Process.setThreadPriority(Process.THREAD_PRIORITY_DEFAULT);
            try {
                load();
            } catch (RuntimeException | LinkageError | OutOfMemoryError failed) {
                Log.w("OwnNoted", "The natural voice did not load", failed);
                broken = true;
            }
        });
    }

    /** Answers with the name of the sound. */
    void make(String name, String text, float speed, Done done) {
        int mine = turn;
        maker.execute(() -> {
            if (mine != turn) {
                done.end(false, "stopped");
                return;
            }
            try {
                load();
                long began = System.nanoTime();
                GeneratedAudio sound = voice.generate(text, 0, Math.max(0.5f, Math.min(2f, speed)));
                if (sound.getSamples().length == 0) throw new IllegalStateException("No sound for these words");
                Log.i("OwnNoted", "Voice: " + sound.getSamples().length * 1000L / sound.getSampleRate() + " ms made in " + (System.nanoTime() - began) / 1_000_000 + " ms");
                if (mine == turn) sounds.put(name, sound);
                done.end(mine == turn, mine == turn ? name : "stopped");
            } catch (RuntimeException | LinkageError | OutOfMemoryError failed) {
                Log.w("OwnNoted", "The natural voice failed", failed);
                if (voice == null) broken = true;
                done.end(false, "Voice failed");
            }
        });
    }

    void play(String name, Done done) {
        int mine = turn;
        player.execute(() -> {
            GeneratedAudio sound = sounds.remove(name);
            if (sound == null || mine != turn) {
                done.end(true, "");
                return;
            }
            float[] samples = sound.getSamples();
            AudioTrack track = null;
            try {
                track = new AudioTrack.Builder()
                        .setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
                        .setAudioFormat(new AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_FLOAT).setSampleRate(sound.getSampleRate()).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
                        .setTransferMode(AudioTrack.MODE_STATIC).setBufferSizeInBytes(samples.length * 4).build();
                if (track.write(samples, 0, samples.length, AudioTrack.WRITE_BLOCKING) <= 0) throw new IllegalStateException("The sound was not taken");
                track.play();
                long latest = System.nanoTime() + (samples.length * 1000L / sound.getSampleRate() + 1500) * 1_000_000;
                while (mine == turn && track.getPlaybackHeadPosition() < samples.length && System.nanoTime() < latest) Thread.sleep(15);
                track.pause();
                done.end(true, "");
            } catch (InterruptedException stopped) {
                done.end(true, "");
            } catch (RuntimeException failed) {
                Log.w("OwnNoted", "The sound was not played", failed);
                done.end(false, "Sound failed");
            } finally {
                if (track != null) track.release();
            }
        });
    }

    void stop() {
        turn++;
        sounds.clear();
    }

    void close() {
        stop();
        maker.execute(this::release);
        maker.shutdown();
        player.shutdown();
    }
}
