package com.profunction.ownnoted;

import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.provider.DocumentsContract.Document;
import android.util.Log;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.regex.Pattern;

/** Keeps dated copies of the notebook in a folder the person chose, where they outlive the app. */
class Backups {
    private static final int DAYS = 10;
    // Only files with this exact kind of name are ever removed.
    private static final Pattern OURS = Pattern.compile("OwnNoted-auto-\\d{4}-\\d\\d-\\d\\d-\\d{6}\\.json");
    private final Context context;
    private OutputStream writing;

    Backups(Context context) {
        this.context = context.getApplicationContext();
    }

    private SharedPreferences store() {
        return context.getSharedPreferences("backup", Context.MODE_PRIVATE);
    }

    private File draft() {
        return new File(context.getCacheDir(), "folder-backup");
    }

    void keepFolder(Uri tree) {
        context.getContentResolver().takePersistableUriPermission(tree,
                Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        forget(tree);
        store().edit().putString("folder", tree.toString()).apply();
    }

    void forget(Uri except) {
        String old = store().getString("folder", null);
        if (old != null && !old.equals(String.valueOf(except))) {
            try {
                context.getContentResolver().releasePersistableUriPermission(Uri.parse(old),
                        Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            } catch (SecurityException gone) {
                Log.w("OwnNoted", "The old folder was already gone");
            }
        }
        store().edit().remove("folder").apply();
    }

    /** The folder's name, or an empty answer when none is chosen. */
    String folder() {
        String saved = store().getString("folder", null);
        if (saved == null) return "";
        String id = DocumentsContract.getTreeDocumentId(Uri.parse(saved));
        String name = id.substring(id.indexOf(':') + 1);
        return name.isEmpty() ? "/" : name;
    }

    synchronized void begin() throws IOException {
        if (writing != null) writing.close();
        writing = new FileOutputStream(draft());
    }

    synchronized void add(String part) throws IOException {
        writing.write(part.getBytes(StandardCharsets.UTF_8));
    }

    /** Copies the finished draft to the folder. Older files go only after the new one is complete. */
    synchronized void finish(String name) throws IOException {
        writing.close();
        writing = null;
        File source = draft();
        try {
            if (!OURS.matcher(name).matches()) throw new IOException("Unexpected name");
            Uri tree = Uri.parse(store().getString("folder", ""));
            ContentResolver files = context.getContentResolver();
            Uri parent = DocumentsContract.buildDocumentUriUsingTree(tree, DocumentsContract.getTreeDocumentId(tree));
            Uri target = DocumentsContract.createDocument(files, parent, "application/json", name);
            if (target == null) throw new IOException("No new file");
            boolean complete = false;
            try (OutputStream output = files.openOutputStream(target, "wt")) {
                if (output == null) throw new IOException("No access");
                complete = Files.copy(source.toPath(), output) == source.length() && source.length() > 0;
            } finally {
                if (!complete) DocumentsContract.deleteDocument(files, target);
            }
            tidy(files, tree, name);
        } catch (RuntimeException refused) {
            // The folder was removed, or its permission was taken back.
            throw new IOException(refused);
        } finally {
            source.delete();
        }
    }

    /** One file a day for the last ten days with a backup. */
    private void tidy(ContentResolver files, Uri tree, String latest) {
        TreeMap<String, String> ours = new TreeMap<>();
        Uri children = DocumentsContract.buildChildDocumentsUriUsingTree(tree, DocumentsContract.getTreeDocumentId(tree));
        try (Cursor list = files.query(children, new String[] {Document.COLUMN_DOCUMENT_ID, Document.COLUMN_DISPLAY_NAME}, null, null, null)) {
            while (list != null && list.moveToNext()) {
                String name = String.valueOf(list.getString(1));
                if (OURS.matcher(name).matches()) ours.put(name, list.getString(0));
            }
            Set<String> days = new HashSet<>();
            for (Map.Entry<String, String> file : ours.descendingMap().entrySet()) {
                boolean firstOfDay = days.add(file.getKey().substring(0, 24));
                if (firstOfDay && days.size() <= DAYS || file.getKey().equals(latest)) continue;
                DocumentsContract.deleteDocument(files, DocumentsContract.buildDocumentUriUsingTree(tree, file.getValue()));
            }
        } catch (IOException | RuntimeException kept) {
            Log.w("OwnNoted", "Old backups were not removed", kept);
        }
    }
}
