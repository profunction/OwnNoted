package com.profunction.ownnoted;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.function.IntConsumer;
import java.util.regex.Pattern;

/**
 * Talks to Postiz, the open-source program that posts to TikTok, Instagram, YouTube and others.
 * It uses nothing from Android, so offline/test_social.py can run it on a computer.
 */
final class Postiz {
    private static final Pattern ADDRESS = Pattern.compile("(https://[\\w.-]+(:\\d+)?|http://127\\.0\\.0\\.1:\\d+)(/[\\w-]+)*/public/v1");
    // Only what the page needs. The page never sees the key.
    private static final Pattern GET = Pattern.compile("/integrations|/posts\\?[\\w=&%.:-]+|/analytics/post/[\\w-]+\\?date=\\d{1,3}");
    private static final Pattern DELETE = Pattern.compile("/posts/[\\w-]+");
    private static final int LONGEST = 8 << 20;

    private Postiz() { }

    static boolean address(String address) {
        return address != null && ADDRESS.matcher(address).matches();
    }

    static boolean allowed(String method, String path) {
        return "GET".equals(method) && GET.matcher(path).matches() || "POST".equals(method) && "/posts".equals(path)
                || "DELETE".equals(method) && DELETE.matcher(path).matches();
    }

    /** The answer is the status, a new line, and the body. */
    static String call(String address, String key, String method, String path, String body) throws IOException {
        if (!allowed(method, path)) throw new IOException("Not allowed");
        HttpURLConnection line = open(address, key, method, path);
        try {
            if ("POST".equals(method)) {
                byte[] data = body.getBytes(StandardCharsets.UTF_8);
                line.setRequestProperty("Content-Type", "application/json");
                line.setDoOutput(true);
                // With a fixed length nothing is sent a second time on its own, so no post goes out twice.
                line.setFixedLengthStreamingMode(data.length);
                try (OutputStream out = line.getOutputStream()) { out.write(data); }
            }
            return answer(line);
        } finally {
            line.disconnect();
        }
    }

    static String upload(String address, String key, String name, String type, InputStream video, long size, IntConsumer sent) throws IOException {
        String edge = "OwnNoted" + Long.toHexString(System.nanoTime());
        byte[] start = ("--" + edge + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"" + name.replaceAll("[^\\w.-]", "_")
                + "\"\r\nContent-Type: " + type.replaceAll("[^\\w/.+-]", "") + "\r\n\r\n").getBytes(StandardCharsets.UTF_8);
        byte[] end = ("\r\n--" + edge + "--\r\n").getBytes(StandardCharsets.UTF_8);
        HttpURLConnection line = open(address, key, "POST", "/upload");
        try {
            line.setRequestProperty("Content-Type", "multipart/form-data; boundary=" + edge);
            line.setDoOutput(true);
            if (size > 0) line.setFixedLengthStreamingMode(start.length + size + end.length); else line.setChunkedStreamingMode(1 << 16);
            try (OutputStream out = line.getOutputStream()) {
                out.write(start);
                byte[] part = new byte[1 << 16];
                long done = 0;
                int last = -1;
                for (int read; (read = video.read(part)) > 0; ) {
                    out.write(part, 0, read);
                    done += read;
                    int percent = size > 0 ? (int) Math.min(99, done * 100 / size) : 0;
                    if (percent != last) sent.accept(last = percent);
                }
                out.write(end);
            }
            return answer(line);
        } finally {
            line.disconnect();
        }
    }

    private static HttpURLConnection open(String address, String key, String method, String path) throws IOException {
        if (!address(address)) throw new IOException("Not a Postiz address");
        HttpURLConnection line = (HttpURLConnection) new URL(address + path).openConnection();
        line.setRequestMethod(method);
        line.setRequestProperty("Authorization", key);
        line.setRequestProperty("Accept", "application/json");
        // The key goes to this address and nowhere else.
        line.setInstanceFollowRedirects(false);
        line.setUseCaches(false);
        line.setConnectTimeout(20000);
        line.setReadTimeout("/upload".equals(path) ? 180000 : 60000);
        return line;
    }

    private static String answer(HttpURLConnection line) throws IOException {
        int status = line.getResponseCode();
        ByteArrayOutputStream text = new ByteArrayOutputStream();
        try (InputStream in = status < 400 ? line.getInputStream() : line.getErrorStream()) {
            byte[] part = new byte[1 << 14];
            for (int read; in != null && (read = in.read(part)) > 0; ) {
                if (text.size() + read > LONGEST) throw new IOException("The answer is too long");
                text.write(part, 0, read);
            }
        }
        return status + "\n" + new String(text.toByteArray(), StandardCharsets.UTF_8);
    }
}
