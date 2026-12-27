package com.profunction.ownnoted;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Rings for scheduled entries, also after a restart or while the app is closed. */
public class Reminders extends BroadcastReceiver {
    private static final String CHANNEL = "schedule", STORE = "reminders", LIST = "list";

    static synchronized void replace(Context context, String list) throws JSONException {
        JSONArray wanted = new JSONArray(list);
        // An overdue alarm that Android has held back should still ring.
        for (JSONObject old : read(context)) {
            if (old.getLong("at") > System.currentTimeMillis()) alarms(context).cancel(ring(context, old));
        }
        context.getSharedPreferences(STORE, Context.MODE_PRIVATE).edit().putString(LIST, wanted.toString()).apply();
        schedule(context);
    }

    private static AlarmManager alarms(Context context) {
        return context.getSystemService(AlarmManager.class);
    }

    private static JSONObject[] read(Context context) throws JSONException {
        JSONArray saved = new JSONArray(context.getSharedPreferences(STORE, Context.MODE_PRIVATE).getString(LIST, "[]"));
        JSONObject[] entries = new JSONObject[saved.length()];
        for (int i = 0; i < entries.length; i++) entries[i] = saved.getJSONObject(i);
        return entries;
    }

    private static PendingIntent ring(Context context, JSONObject entry) throws JSONException {
        Intent intent = new Intent(context, Reminders.class).setAction("ring:" + entry.getString("id"))
                .putExtra("title", entry.getString("title"))
                .putExtra("text", entry.optString("text", "OwnNoted")).putExtra("open", entry.optString("open"));
        return PendingIntent.getBroadcast(context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void schedule(Context context) throws JSONException {
        AlarmManager alarms = alarms(context);
        boolean exact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarms.canScheduleExactAlarms();
        for (JSONObject entry : read(context)) {
            long at = entry.getLong("at");
            if (at <= System.currentTimeMillis()) continue;
            if (exact) alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, ring(context, entry));
            else alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, ring(context, entry));
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        String action = String.valueOf(intent.getAction());
        if (!action.startsWith("ring:")) {
            try {
                schedule(context);
            } catch (JSONException | RuntimeException damaged) {
                context.getSharedPreferences(STORE, Context.MODE_PRIVATE).edit().clear().apply();
            }
            return;
        }
        NotificationManager notices = context.getSystemService(NotificationManager.class);
        notices.createNotificationChannel(new NotificationChannel(CHANNEL, "日程提醒 / Reminders", NotificationManager.IMPORTANCE_HIGH));
        PendingIntent open = PendingIntent.getActivity(context, 0, new Intent(context, MainActivity.class)
                .setAction("review".equals(intent.getStringExtra("open")) ? MainActivity.REVIEW : Intent.ACTION_MAIN), PendingIntent.FLAG_IMMUTABLE);
        String text = intent.getStringExtra("text");
        TodayWidget.refresh(context);
        notices.notify(action.hashCode(), new Notification.Builder(context, CHANNEL)
                .setSmallIcon(R.drawable.notice_mark).setColor(context.getColor(R.color.brand))
                .setContentTitle(intent.getStringExtra("title")).setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text))
                .setCategory(Notification.CATEGORY_REMINDER).setContentIntent(open).setAutoCancel(true).build());
    }
}
