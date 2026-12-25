package com.profunction.ownnoted;

import android.app.ActivityManager;
import android.app.DownloadManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.util.Log;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;

/** Finds, downloads, checks and deletes the offline AI model. Both models are open under Apache 2.0. */
final class ModelStore {
    private enum Model {
        MAIN("Gemma 4 E2B", "gemma-4-E2B-it-litert-lm/resolve/c6a1202a829ddd234650c1adaebfa7215c935c8b/gemma-4-E2B-it.litertlm",
                2481831936L, "3bbd6af6e175fec302cf1a0ebbbf13a0dd15a446215e20abec980042d9f27415"),
        /** Too weak for people. The emulator uses it to check the whole path. */
        TEST("Qwen3 0.6B", "Qwen3-0.6B/resolve/8d42ab5f1db14cad987fac57aeb17d070f9e180d/Qwen3-0.6B_dynamic_wi4b32_afp32.litertlm",
                343490560L, "bf1aba9ce8d963124407353c6aa4cbf72eba78db21ae133de983eac672ce83e0");

        final String title, address, hash;
        final long size;

        Model(String title, String address, long size, String hash) {
            this.title = title;
            this.address = "https://huggingface.co/litert-community/" + address;
            this.size = size;
            this.hash = hash;
        }
    }

    private static final String JOB = "job", CHECKED = "checked", FAILED = "failed", MOBILE = "mobile";
    private static final long GIGABYTE = 1_000_000_000L;
    private final Context context;
    private final SharedPreferences saved;
    private volatile boolean checking;

    ModelStore(Context context) {
        this.context = context.getApplicationContext();
        saved = this.context.getSharedPreferences("model", Context.MODE_PRIVATE);
    }

    private long memory() {
        ActivityManager.MemoryInfo info = new ActivityManager.MemoryInfo();
        context.getSystemService(ActivityManager.class).getMemoryInfo(info);
        return info.totalMem;
    }

    /** Phones report a little less than the memory on their box. */
    private Model choose() {
        if (Build.SUPPORTED_64_BIT_ABIS.length == 0) return null;
        // It used about 1.5 GB when measured, less than smaller models that answered worse.
        if (memory() >= 5 * GIGABYTE) return Model.MAIN;
        boolean testing = (context.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        return testing ? Model.TEST : null;
    }

    private File file(Model model) {
        File folder = context.getExternalFilesDir("models");
        return folder == null ? null : new File(folder, model.name().toLowerCase() + ".litertlm");
    }

    private DownloadManager downloads() {
        return context.getSystemService(DownloadManager.class);
    }

    /** The checked model, or null while there is none. */
    String ready() {
        Model model = choose();
        File file = model == null ? null : file(model);
        return file != null && file.length() == model.size && model.hash.equals(saved.getString(CHECKED, "")) ? file.getPath() : null;
    }

    synchronized String status() throws JSONException {
        Model model = choose();
        JSONObject answer = new JSONObject();
        if (model == null || file(model) == null) return answer.put("state", "unsupported").toString();
        File file = file(model);
        answer.put("name", model.title).put("total", model.size).put("done", 0)
                .put("mobile", saved.getBoolean(MOBILE, false));
        if (ready() != null) return answer.put("state", "ready").toString();
        if (checking) return answer.put("state", "checking").toString();
        long job = saved.getLong(JOB, -1);
        if (job >= 0) {
            try (Cursor row = downloads().query(new DownloadManager.Query().setFilterById(job))) {
                if (row != null && row.moveToFirst()) {
                    int state = row.getInt(row.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
                    answer.put("done", Math.max(0, row.getLong(row.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR))));
                    if (state == DownloadManager.STATUS_SUCCESSFUL) {
                        check(model, file);
                        return answer.put("state", "checking").toString();
                    }
                    if (state != DownloadManager.STATUS_FAILED) {
                        return answer.put("state", state == DownloadManager.STATUS_RUNNING ? "downloading" : "waiting").toString();
                    }
                }
            }
            forget();
            saved.edit().putBoolean(FAILED, true).apply();
        }
        return answer.put("state", saved.getBoolean(FAILED, false) ? "failed" : "none").toString();
    }

    /** Mobile data costs money, so it is used only when the person chose it. */
    synchronized String download(boolean mobile) {
        Model model = choose();
        File file = model == null ? null : file(model);
        if (file == null) return "unsupported";
        if (checking || ready() != null) return "";
        // A running download goes on, unless it waits for Wi-Fi and the person now allows mobile data.
        if (saved.getLong(JOB, -1) >= 0) {
            if (!mobile || saved.getBoolean(MOBILE, false)) return "";
            delete();
        }
        // The engine also writes a prepared copy of part of the model next to it.
        if (file.getParentFile().getUsableSpace() < model.size * 3 / 2 + GIGABYTE / 2) return "space";
        delete();
        long job = downloads().enqueue(new DownloadManager.Request(Uri.parse(model.address))
                .setTitle("OwnNoted AI · " + model.title)
                .setAllowedOverMetered(mobile).setAllowedOverRoaming(false)
                .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE)
                .setDestinationUri(Uri.fromFile(file)));
        saved.edit().putLong(JOB, job).putBoolean(MOBILE, mobile).putBoolean(FAILED, false).apply();
        return "";
    }

    private void forget() {
        long job = saved.getLong(JOB, -1);
        if (job >= 0) downloads().remove(job);
        saved.edit().remove(JOB).apply();
    }

    synchronized void delete() {
        forget();
        saved.edit().remove(CHECKED).putBoolean(FAILED, false).apply();
        File folder = context.getExternalFilesDir("models");
        File[] files = folder == null ? null : folder.listFiles();
        if (files != null) for (File old : files) if (!old.delete()) Log.w("OwnNoted", "Not deleted: " + old);
    }

    private void check(Model model, File file) {
        checking = true;
        new Thread(() -> {
            boolean good = false;
            try (InputStream input = new FileInputStream(file)) {
                MessageDigest digest = MessageDigest.getInstance("SHA-256");
                byte[] part = new byte[1 << 20];
                for (int count; (count = input.read(part)) > 0; ) digest.update(part, 0, count);
                StringBuilder hash = new StringBuilder();
                for (byte value : digest.digest()) hash.append(String.format("%02x", value));
                good = model.hash.contentEquals(hash);
            } catch (IOException | NoSuchAlgorithmException | RuntimeException unreadable) {
                Log.w("OwnNoted", "The model could not be checked", unreadable);
            }
            synchronized (this) {
                // Removing the finished download from Android's list would delete the file with it, so only drop the number.
                if (good) saved.edit().putString(CHECKED, model.hash).remove(JOB).apply();
                else {
                    delete();
                    saved.edit().putBoolean(FAILED, true).apply();
                }
                checking = false;
            }
        }).start();
    }
}
