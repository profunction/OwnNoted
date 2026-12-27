package com.profunction.ownnoted;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.util.Log;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.time.format.FormatStyle;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** Today's entries on the Home Screen, with a button that starts the voice assistant. */
public class TodayWidget extends AppWidgetProvider {
    private static final int[] ROWS = {R.id.row1, R.id.row2, R.id.row3, R.id.row4, R.id.row5, R.id.row6, R.id.row7, R.id.row8};

    static void show(Context context, String data) {
        context.getSharedPreferences("widget", Context.MODE_PRIVATE).edit().putString("data", data).apply();
        refresh(context);
    }

    static void refresh(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        // Some devices, such as televisions, have no Home Screen widgets.
        if (manager == null) return;
        for (int id : manager.getAppWidgetIds(new ComponentName(context, TodayWidget.class))) draw(context, manager, id);
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) draw(context, manager, id);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
        draw(context, manager, id);
    }

    private static PendingIntent open(Context context, String action) {
        return PendingIntent.getActivity(context, 0, new Intent(context, MainActivity.class).setAction(action)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private static void draw(Context context, AppWidgetManager manager, int id) {
        RemoteViews view = new RemoteViews(context.getPackageName(), R.layout.today_widget);
        view.setOnClickPendingIntent(R.id.widget, open(context, Intent.ACTION_MAIN));
        view.setOnClickPendingIntent(R.id.speak, open(context, "com.profunction.ownnoted.JARVIS"));
        int height = manager.getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 110);
        int room = Math.max(1, Math.min(ROWS.length, (height - 62) / 24));
        LocalDate today = LocalDate.now();
        List<String> lines = new ArrayList<>();
        String empty = "打开 OwnNoted · Open OwnNoted", more = "+%d";
        Locale language = Locale.getDefault();
        try {
            JSONObject data = new JSONObject(context.getSharedPreferences("widget", Context.MODE_PRIVATE).getString("data", "{}"));
            if (data.has("language")) language = Locale.forLanguageTag(data.getString("language"));
            empty = data.optString("empty", empty);
            more = data.optString("more", more);
            if (Lock.on(context)) empty = data.optString("locked", empty);
            else {
                JSONArray entries = data.optJSONArray("entries");
                String now = LocalTime.now().format(DateTimeFormatter.ofPattern("HH:mm"));
                for (int i = 0; entries != null && i < entries.length(); i++) {
                    JSONObject entry = entries.getJSONObject(i);
                    if (!today.toString().equals(entry.getString("date"))) continue;
                    String time = entry.getString("time");
                    if (!time.isEmpty() && entry.getString("end").compareTo(now) <= 0) continue;
                    lines.add((time.isEmpty() ? "○ " : time + "  ") + entry.getString("title"));
                }
            }
        } catch (JSONException damaged) {
            Log.w("OwnNoted", "The widget has nothing to show", damaged);
        }
        view.setTextViewText(R.id.day, today.format(DateTimeFormatter.ofLocalizedDate(FormatStyle.FULL).withLocale(language)));
        view.setViewVisibility(R.id.empty, lines.isEmpty() ? View.VISIBLE : View.GONE);
        view.setTextViewText(R.id.empty, empty);
        for (int i = 0; i < ROWS.length; i++) {
            boolean shown = i < Math.min(room, lines.size());
            view.setViewVisibility(ROWS[i], shown ? View.VISIBLE : View.GONE);
            if (!shown) continue;
            boolean last = i == room - 1 && lines.size() > room;
            view.setTextViewText(ROWS[i], last ? more.replace("%d", String.valueOf(lines.size() - i)) : lines.get(i));
        }
        manager.updateAppWidget(id, view);
    }
}
