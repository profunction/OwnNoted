package com.profunction.ownnoted;

import android.app.Service;
import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.Message;
import android.os.Messenger;
import android.os.RemoteException;
import android.util.Log;

import com.google.ai.edge.litertlm.Backend;
import com.google.ai.edge.litertlm.Contents;
import com.google.ai.edge.litertlm.Conversation;
import com.google.ai.edge.litertlm.ConversationConfig;
import com.google.ai.edge.litertlm.Engine;
import com.google.ai.edge.litertlm.EngineConfig;
import com.google.ai.edge.litertlm.MessageCallback;
import com.google.ai.edge.litertlm.SamplerConfig;
import com.google.ai.edge.litertlm.ThinkingConfig;

import java.io.File;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

/** Runs the offline AI in its own process, so that running out of memory cannot close the notebook. */
public class ModelService extends Service {
    static final int ASK = 1, STOP = 2, PART = 3, DONE = 4, FAILED = 5, WARM = 6;
    private static final int LONGEST_ANSWER = 500, SECONDS = 120;
    private HandlerThread worker;
    private Messenger inbox;
    private Engine engine;
    private String loaded;
    private volatile Conversation talking;
    private volatile int newest;

    @Override
    public void onCreate() {
        super.onCreate();
        worker = new HandlerThread("model");
        worker.start();
        Handler work = new Handler(worker.getLooper());
        inbox = new Messenger(new Handler(getMainLooper(), message -> {
            if (message.what == WARM) {
                String path = message.getData().getString("path");
                work.post(() -> {
                    try {
                        load(path);
                    } catch (RuntimeException | LinkageError | OutOfMemoryError failed) {
                        Log.w("OwnNoted", "The model was not loaded early", failed);
                    }
                });
                return true;
            }
            // Stopping has to overtake the answer that is being written.
            newest = message.arg1;
            Conversation current = talking;
            if (current != null) {
                try {
                    current.cancelProcess();
                } catch (RuntimeException finished) {
                    Log.i("OwnNoted", "Nothing to stop");
                }
            }
            if (message.what == ASK) {
                Bundle question = message.getData();
                Messenger reply = message.replyTo;
                int number = message.arg1;
                work.post(() -> answer(question, reply, number));
            }
            return true;
        }));
    }

    @Override
    public IBinder onBind(Intent intent) {
        return inbox.getBinder();
    }

    private static void send(Messenger reply, int what, int number, String text) {
        Message message = Message.obtain(null, what, number, 0);
        Bundle data = new Bundle();
        data.putString("text", text);
        message.setData(data);
        try {
            reply.send(message);
        } catch (RemoteException closed) {
            Log.i("OwnNoted", "The page has closed");
        }
    }

    private void load(String path) {
        if (engine != null && path.equals(loaded)) return;
        if (engine != null) engine.close();
        engine = null;
        Engine fresh = new Engine(new EngineConfig(path, new Backend.CPU(), null, null, 4096, null, new File(path).getParent()));
        fresh.initialize();
        engine = fresh;
        loaded = path;
    }

    private void answer(Bundle question, Messenger reply, int number) {
        if (number != newest) return;
        CountDownLatch finished = new CountDownLatch(1);
        AtomicReference<Throwable> problem = new AtomicReference<>();
        StringBuffer text = new StringBuffer();
        try {
            load(question.getString("path"));
            List<com.google.ai.edge.litertlm.Message> earlier = new ArrayList<>();
            String[] turns = question.getStringArray("turns");
            // Turns alternate between the person and the assistant.
            for (int i = 0; turns != null && i + 1 < turns.length; i += 2) {
                earlier.add(com.google.ai.edge.litertlm.Message.Companion.user(turns[i]));
                earlier.add(com.google.ai.edge.litertlm.Message.Companion.model(turns[i + 1]));
            }
            ConversationConfig setup = new ConversationConfig(Contents.Companion.of(question.getString("system")), earlier,
                    Collections.emptyList(), new SamplerConfig(40, 0.9, 0.4, 0));
            try (Conversation conversation = engine.createConversation(setup)) {
                talking = conversation;
                if (number != newest) return;
                conversation.sendMessageAsync(question.getString("question"), new MessageCallback() {
                    @Override public void onMessage(com.google.ai.edge.litertlm.Message part) {
                        text.append(part);
                        if (number == newest) send(reply, PART, number, text.toString());
                    }
                    @Override public void onDone() { finished.countDown(); }
                    @Override public void onError(Throwable error) {
                        problem.set(error);
                        finished.countDown();
                    }
                }, Collections.emptyMap(), null, null, null, LONGEST_ANSWER, new ThinkingConfig(false));
                if (!finished.await(SECONDS, TimeUnit.SECONDS)) {
                    conversation.cancelProcess();
                    finished.await(10, TimeUnit.SECONDS);
                }
            } finally {
                talking = null;
            }
            if (problem.get() != null) Log.w("OwnNoted", "The answer stopped", problem.get());
        } catch (InterruptedException stopped) {
            Thread.currentThread().interrupt();
        } catch (RuntimeException | LinkageError | OutOfMemoryError failed) {
            Log.w("OwnNoted", "The model failed", failed);
        }
        if (number == newest) send(reply, text.length() > 0 ? DONE : FAILED, number, text.toString());
    }

    @Override
    public void onDestroy() {
        // Ending this process is the surest way to give all of the model's memory back.
        super.onDestroy();
        android.os.Process.killProcess(android.os.Process.myPid());
    }
}
