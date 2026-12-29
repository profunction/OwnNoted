package com.profunction.ownnoted;

import android.annotation.SuppressLint;
import android.content.pm.ApplicationInfo;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.media.audiofx.AcousticEchoCanceler;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;

import com.k2fsa.sherpa.onnx.OfflineModelConfig;
import com.k2fsa.sherpa.onnx.OfflineRecognizer;
import com.k2fsa.sherpa.onnx.OfflineRecognizerConfig;
import com.k2fsa.sherpa.onnx.OfflineSenseVoiceModelConfig;
import com.k2fsa.sherpa.onnx.OfflineStream;
import com.k2fsa.sherpa.onnx.SileroVadModelConfig;
import com.k2fsa.sherpa.onnx.Vad;
import com.k2fsa.sherpa.onnx.VadModelConfig;

import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.util.Arrays;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Understands speech inside the phone, without a connection and without the phone's own speech service. It waits as long as nobody speaks. */
final class Ear {
    private static final int RATE = 16000, WINDOW = 512, KEPT_BEFORE = 12;
    private static final long REST = 90_000;
    private final MainActivity app;
    private final ModelStore store;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final ExecutorService work = Executors.newSingleThreadExecutor();
    private final Runnable rest = () -> work.execute(this::release);
    private Session session;
    private boolean broken;
    // Only the work thread touches these.
    private OfflineRecognizer recognizer;
    private Vad vad;
    private String loaded = "";

    Ear(MainActivity app) {
        this.app = app;
        store = new ModelStore(app, ModelStore.EAR);
    }

    boolean ready() {
        return !broken && store.ready() != null;
    }

    /** Runs instead when this phone turns out not to manage it. */
    void start(String language, Listener.Result result, Runnable otherwise) {
        stop();
        main.removeCallbacks(rest);
        session = new Session(language.startsWith("zh") ? "zh" : "en", false, false, result, otherwise);
        work.execute(session);
    }

    /** Listens while the phone is reading aloud, with the phone's own voice taken out as far as it can. */
    void startOver(String language, Listener.Result result) {
        stop();
        main.removeCallbacks(rest);
        session = new Session(language.startsWith("zh") ? "zh" : "en", false, true, result, () -> result.end(false, "service"));
        work.execute(session);
    }

    /** Every sentence of a meeting arrives as a part, until finish() is called. */
    void startMeeting(Listener.Result result) {
        stop();
        main.removeCallbacks(rest);
        session = new Session("auto", true, false, result, () -> result.end(false, "service"));
        work.execute(session);
    }

    boolean inMeeting() {
        return session != null && session.meeting;
    }

    /** The last words are still written down before the meeting ends. */
    void finish() {
        if (inMeeting()) session.finishing = true;
    }

    void stop() {
        if (session == null) return;
        session.stopped = true;
        session = null;
        main.postDelayed(rest, REST);
    }

    void close() {
        stop();
        main.removeCallbacks(rest);
        work.execute(this::release);
        work.shutdown();
    }

    private void release() {
        if (recognizer != null) recognizer.release();
        if (vad != null) vad.release();
        recognizer = null;
        vad = null;
        loaded = "";
    }

    private String asset(String name) throws IOException {
        File file = new File(app.getNoBackupFilesDir(), name);
        try (InputStream input = app.getAssets().open("speech/" + name)) {
            if (file.length() != input.available()) Files.copy(input, file.toPath(), StandardCopyOption.REPLACE_EXISTING);
        }
        return file.getPath();
    }

    private void load(String language) throws IOException {
        if (language.equals(loaded)) return;
        release();
        String path = store.ready();
        if (path == null) throw new IOException("The speech model is gone");
        OfflineSenseVoiceModelConfig voice = new OfflineSenseVoiceModelConfig();
        voice.setModel(path);
        voice.setLanguage(language);
        voice.setUseInverseTextNormalization(true);
        OfflineModelConfig model = new OfflineModelConfig();
        model.setSenseVoice(voice);
        model.setTokens(asset("tokens.txt"));
        model.setNumThreads(Math.max(2, Math.min(4, Runtime.getRuntime().availableProcessors() / 2)));
        OfflineRecognizerConfig config = new OfflineRecognizerConfig();
        config.setModelConfig(model);
        SileroVadModelConfig silero = new SileroVadModelConfig();
        silero.setModel(asset("vad.onnx"));
        silero.setMinSilenceDuration(0.5f);
        silero.setMinSpeechDuration(0.2f);
        silero.setMaxSpeechDuration(25);
        VadModelConfig hearing = new VadModelConfig();
        hearing.setSileroVadModelConfig(silero);
        recognizer = new OfflineRecognizer(null, config);
        vad = new Vad(null, hearing);
        loaded = language;
    }

    private String words(float[] samples) {
        OfflineStream stream = recognizer.createStream();
        try {
            stream.acceptWaveform(samples, RATE);
            recognizer.decode(stream);
            String text = recognizer.getResult(stream).getText().trim();
            // A cough or a click becomes a lone sign.
            return text.codePoints().anyMatch(Character::isLetterOrDigit) ? text : "";
        } finally {
            stream.release();
        }
    }

    /** The microphone, or on the test emulator a recorded sentence, because it has nobody to listen to. */
    private final class Sound implements AutoCloseable {
        private AudioRecord record;
        private AcousticEchoCanceler echo;
        private ByteBuffer recorded;
        private final short[] part = new short[WINDOW];

        @SuppressLint("MissingPermission")
        Sound(int seconds, boolean over) throws IOException {
            File file = new File(app.getFilesDir(), "speech.pcm");
            if ((app.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0 && file.exists()) {
                recorded = ByteBuffer.wrap(Files.readAllBytes(file.toPath())).order(ByteOrder.LITTLE_ENDIAN);
                Files.delete(file.toPath());
                return;
            }
            // Some seconds of room, so that words said while the model loads or writes are kept.
            record = new AudioRecord(over ? MediaRecorder.AudioSource.VOICE_COMMUNICATION : MediaRecorder.AudioSource.VOICE_RECOGNITION, RATE, AudioFormat.CHANNEL_IN_MONO,
                    AudioFormat.ENCODING_PCM_16BIT, RATE * 2 * seconds);
            if (record.getState() != AudioRecord.STATE_INITIALIZED) throw new IOException("No microphone");
            if (over && AcousticEchoCanceler.isAvailable()) {
                echo = AcousticEchoCanceler.create(record.getAudioSessionId());
                if (echo != null) echo.setEnabled(true);
            }
            record.startRecording();
        }

        float[] next() throws IOException, InterruptedException {
            if (recorded != null) {
                Arrays.fill(part, (short) 0);
                for (int i = 0; i < WINDOW && recorded.remaining() > 1; i++) part[i] = recorded.getShort();
                Thread.sleep(WINDOW * 1000 / RATE);
            } else {
                for (int done = 0; done < WINDOW; ) {
                    int count = record.read(part, done, WINDOW - done);
                    if (count <= 0) throw new IOException("The microphone stopped: " + count);
                    done += count;
                }
            }
            float[] samples = new float[WINDOW];
            for (int i = 0; i < WINDOW; i++) samples[i] = part[i] / 32768f;
            return samples;
        }

        @Override
        public void close() {
            if (echo != null) echo.release();
            if (record != null) record.release();
        }
    }

    private final class Session implements Runnable {
        private final String language;
        private final boolean meeting, over;
        private final Listener.Result result;
        private final Runnable otherwise;
        private volatile boolean stopped, finishing;

        Session(String language, boolean meeting, boolean over, Listener.Result result, Runnable otherwise) {
            this.language = language;
            this.meeting = meeting;
            this.over = over;
            this.result = result;
            this.otherwise = otherwise;
        }

        private void tell(Runnable news) {
            main.post(() -> { if (!stopped) news.run(); });
        }

        @Override
        public void run() {
            if (stopped) return;
            try (Sound sound = new Sound(meeting ? 40 : 8, over)) {
                load(language);
                vad.reset();
                vad.clear();
                String text = meeting ? write(sound) : listen(sound);
                if (meeting || !text.isEmpty()) tell(() -> { stop(); result.end(true, text); });
            } catch (IOException | InterruptedException | RuntimeException | LinkageError failed) {
                Log.w("OwnNoted", "Listening inside the app failed", failed);
                tell(() -> { broken = !meeting && !over; stop(); otherwise.run(); });
            }
        }

        private void sentences() {
            while (!vad.empty()) {
                String text = words(vad.front().getSamples());
                vad.pop();
                if (!text.isEmpty()) tell(() -> result.part(text));
            }
        }

        private String write(Sound sound) throws IOException, InterruptedException {
            while (!stopped && !finishing) {
                vad.acceptWaveform(sound.next());
                sentences();
            }
            vad.flush();
            sentences();
            return "";
        }

        private String listen(Sound sound) throws IOException, InterruptedException {
            float[] kept = new float[WINDOW * KEPT_BEFORE];
            int size = 0, windows = 0, shown = 0, pause = RATE;
            while (!stopped) {
                float[] samples = sound.next();
                vad.acceptWaveform(samples);
                boolean speaking = vad.isSpeechDetected();
                if (++windows % 3 == 0) {
                    float sum = 0;
                    for (float value : samples) sum += value * value;
                    float level = (float) Math.min(1, Math.sqrt(sum / WINDOW) * 9);
                    tell(() -> result.volume(level));
                }
                // The words so far appear about once a second, together with a little of what came just before them.
                if (!speaking && size > kept.length - WINDOW) System.arraycopy(kept, WINDOW, kept, 0, size -= WINDOW);
                if (size + WINDOW > kept.length) kept = Arrays.copyOf(kept, kept.length * 2);
                System.arraycopy(samples, 0, kept, size, WINDOW);
                size += WINDOW;
                if (speaking && size - shown > pause) {
                    shown = size;
                    long began = System.nanoTime();
                    String soFar = words(Arrays.copyOf(kept, size));
                    // On a slow phone they appear less often, so that the end of the sentence is not kept waiting.
                    pause = (int) Math.max(RATE, (System.nanoTime() - began) * 4 / 1_000_000_000.0 * RATE);
                    if (!soFar.isEmpty()) tell(() -> result.part(soFar));
                }
                while (!vad.empty()) {
                    String text = words(vad.front().getSamples());
                    vad.pop();
                    if (!text.isEmpty()) return text;
                    size = shown = 0;
                    kept = new float[WINDOW * KEPT_BEFORE];
                }
            }
            return "";
        }
    }
}
