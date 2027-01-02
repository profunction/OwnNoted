package com.profunction.ownnoted;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.ServiceConnection;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.Message;
import android.os.Messenger;
import android.os.RemoteException;

/** Talks to the AI process. Every method runs on the main thread, and a lost process is only a failed answer. */
class ModelClient implements ServiceConnection {
    private static final long REST = 3 * 60 * 1000;
    private final Context context;
    private final Handler clock = new Handler(Looper.getMainLooper());
    private final Messenger inbox = new Messenger(new Handler(Looper.getMainLooper(), this::receive));
    private final Runnable rest = this::close;
    private Messenger service;
    private boolean bound;
    private Message waiting;
    private Listener.Result result;
    private int number;

    ModelClient(Context context) {
        this.context = context.getApplicationContext();
    }

    /** Only when nothing is being asked: a question always comes first. */
    void warm(Bundle data) {
        if (result != null || waiting != null) return;
        clock.removeCallbacks(rest);
        Message message = Message.obtain(null, ModelService.WARM, number, 0);
        message.setData(data);
        if (service != null) send(message);
        else {
            waiting = message;
            if (!bound) {
                bound = true;
                if (!context.bindService(new Intent(context, ModelService.class), this, Context.BIND_AUTO_CREATE)) lost();
            }
        }
        if (bound) clock.postDelayed(rest, REST);
    }

    void ask(Bundle question, Listener.Result receiver) {
        stop();
        result = receiver;
        Message message = Message.obtain(null, ModelService.ASK, ++number, 0);
        message.setData(question);
        message.replyTo = inbox;
        if (service != null) {
            send(message);
            return;
        }
        waiting = message;
        if (!bound) {
            bound = true;
            if (!context.bindService(new Intent(context, ModelService.class), this, Context.BIND_AUTO_CREATE)) lost();
        }
    }

    void stop() {
        clock.removeCallbacks(rest);
        waiting = null;
        Listener.Result old = result;
        result = null;
        if (old != null) {
            old.end(false, "stopped");
            if (service != null) send(Message.obtain(null, ModelService.STOP, ++number, 0));
        }
        if (bound) clock.postDelayed(rest, REST);
    }

    void close() {
        clock.removeCallbacks(rest);
        Listener.Result old = result;
        result = null;
        waiting = null;
        service = null;
        if (bound) {
            bound = false;
            context.unbindService(this);
        }
        if (old != null) old.end(false, "stopped");
    }

    private void send(Message message) {
        try {
            service.send(message);
        } catch (RemoteException | RuntimeException gone) {
            lost();
        }
    }

    private void lost() {
        Listener.Result old = result;
        result = null;
        close();
        if (old != null) old.end(false, "memory");
    }

    private boolean receive(Message message) {
        if (result == null || message.arg1 != number) return true;
        String text = message.getData().getString("text", "");
        if (message.what == ModelService.PART) {
            result.part(text);
            return true;
        }
        Listener.Result old = result;
        result = null;
        clock.postDelayed(rest, REST);
        old.end(message.what == ModelService.DONE, message.what == ModelService.DONE ? text : "failed");
        return true;
    }

    @Override
    public void onServiceConnected(ComponentName name, IBinder binder) {
        if (!bound) return;
        service = new Messenger(binder);
        Message first = waiting;
        waiting = null;
        if (first != null) send(first);
    }

    @Override
    public void onServiceDisconnected(ComponentName name) {
        lost();
    }

    @Override
    public void onBindingDied(ComponentName name) {
        lost();
    }
}
