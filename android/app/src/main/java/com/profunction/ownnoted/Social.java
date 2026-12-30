package com.profunction.ownnoted;

import android.content.Context;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import android.webkit.MimeTypeMap;

import java.io.IOException;
import java.io.InputStream;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.function.IntConsumer;

/** Keeps the Postiz key in this app's own storage on this phone, outside notes, backups and device sync. */
class Social {
    private interface Work { String run() throws IOException; }
    private final Context app;
    private final SharedPreferences kept;
    private final ExecutorService line = Executors.newFixedThreadPool(2);

    Social(Context app) {
        this.app = app;
        kept = app.getSharedPreferences("social", Context.MODE_PRIVATE);
    }

    String address() { return kept.getString("address", ""); }

    void forget() { kept.edit().clear().apply(); }

    /** The key is kept only after it has opened the list of accounts. */
    void connect(String address, String key, Listener.Result result) {
        run(result, () -> {
            String answer = Postiz.call(address, key.trim(), "GET", "/integrations", "");
            if (answer.startsWith("200\n[")) kept.edit().putString("address", address).putString("key", key.trim()).apply();
            return answer;
        });
    }

    void call(String method, String path, String body, Listener.Result result) {
        run(result, () -> Postiz.call(address(), kept.getString("key", ""), method, path, body));
    }

    void upload(Uri video, IntConsumer sent, Listener.Result result) {
        run(result, () -> {
            String type = app.getContentResolver().getType(video), end = MimeTypeMap.getSingleton().getExtensionFromMimeType(type);
            long size = 0;
            try (Cursor row = app.getContentResolver().query(video, new String[] { OpenableColumns.SIZE }, null, null, null)) {
                if (row != null && row.moveToFirst() && !row.isNull(0)) size = row.getLong(0);
            }
            try (InputStream in = app.getContentResolver().openInputStream(video)) {
                if (in == null) throw new IOException("The video cannot be read");
                return Postiz.upload(address(), kept.getString("key", ""), "video." + (end == null ? "mp4" : end), type == null ? "video/mp4" : type, in, size, sent);
            }
        });
    }

    private void run(Listener.Result result, Work work) {
        line.execute(() -> {
            try {
                result.end(true, work.run());
            } catch (IOException | RuntimeException fault) {
                // Only the kind of fault: a message could hold the address or more.
                result.end(false, fault.getClass().getSimpleName());
            }
        });
    }

    void close() { line.shutdown(); }
}
