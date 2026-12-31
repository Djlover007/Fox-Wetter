package com.example.foxwetter;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONObject;

/** Holt die amtlichen Warnungen (Deutschland: DWD über Bright Sky, sonst MeteoAlarm) und meldet neue. */
public class WarnWorker extends Worker {
    private static final String CHANNEL = "unwetter";

    public WarnWorker(@NonNull Context c, @NonNull WorkerParameters p) {
        super(c, p);
    }

    @NonNull
    @Override
    public Result doWork() {
        SharedPreferences p = FoxWarnPlugin.prefs(getApplicationContext());
        String place = p.getString("place", "");
        if (place.isEmpty()) return Result.success();
        String cc = p.getString("cc", "DE");
        try {
            if (!"DE".equals(cc)) {
                List<EuropeWarn.Item> eu = europe(cc, p.getString("codes", ""), Double.parseDouble(p.getString("lat", "0")), Double.parseDouble(p.getString("lon", "0")));
                for (EuropeWarn.Item w : eu) {
                    if (isStopped() || !place.equals(p.getString("place", ""))) break;
                    String key = w.event + " " + w.severity;
                    if (isNew(p, key, w.expires)) show(p.getString("name", ""), w.event, key, "Warnstufe " + color(w.severity) + ", Region " + w.area, w.expires);
                }
                return Result.success();
            }
            String json = get("https://api.brightsky.dev/alerts?lat=" + p.getString("lat", "") + "&lon=" + p.getString("lon", ""));
            if (json == null) return Result.success(); // Ort außerhalb von Deutschland
            JSONArray l = new JSONObject(json).optJSONArray("alerts");
            long now = System.currentTimeMillis();
            for (int i = 0; l != null && i < l.length(); i++) {
                if (isStopped() || !place.equals(p.getString("place", ""))) break;
                JSONObject a = l.getJSONObject(i);
                String event = a.isNull("event_de") ? "WETTERWARNUNG" : a.optString("event_de");
                if ("test".equals(a.optString("status")) || !important(a.optString("severity"), event)) continue;
                long end = a.isNull("expires") ? now + 6 * 3600000L : time(a.optString("expires"), now + 6 * 3600000L);
                if (end <= now) continue;
                if (isNew(p, event, end)) show(p.getString("name", ""), event, event, a.isNull("description_de") ? "" : a.optString("description_de"), end);
            }
            return Result.success();
        } catch (Exception e) {
            return Result.retry();
        }
    }

    /** Wird eine laufende Warnung verlängert, soll sie nicht noch einmal gemeldet werden. */
    private static boolean isNew(SharedPreferences p, String key, long end) {
        boolean known = p.getLong("seen_" + key, 0) > System.currentTimeMillis();
        p.edit().putLong("seen_" + key, end).apply();
        return !known;
    }

    static String color(String severity) {
        return "extreme".equals(severity) ? "Rot" : "severe".equals(severity) ? "Orange" : "Gelb";
    }

    /** Warnungen von MeteoAlarm; leere Liste, wenn es für das Land keine gibt. */
    static List<EuropeWarn.Item> europe(String cc, String codes, double lat, double lon) throws Exception {
        String url = EuropeWarn.url(cc);
        if (url == null) return new ArrayList<>();
        HttpURLConnection h = open(url);
        try {
            if (h.getResponseCode() != 200) throw new Exception("HTTP " + h.getResponseCode());
            try (InputStream in = h.getInputStream()) {
                return EuropeWarn.read(in, cc, codes, lat, lon, System.currentTimeMillis());
            }
        } finally {
            h.disconnect();
        }
    }

    /** Ab Warnstufe 2 immer; Glätte und Gewitter schon ab Stufe 1. */
    static boolean important(String severity, String event) {
        if (!"minor".equalsIgnoreCase(severity)) return true;
        String e = event.toUpperCase(Locale.GERMAN);
        return e.contains("GLÄTTE") || e.contains("GLATTEIS") || e.contains("GEWITTER");
    }

    static long time(String iso, long def) {
        try {
            SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US);
            f.setTimeZone(TimeZone.getTimeZone("UTC")); // Bright Sky liefert UTC
            Date d = f.parse(iso.substring(0, 19));
            return d == null ? def : d.getTime();
        } catch (Exception e) {
            return def;
        }
    }

    private void show(String name, String event, String key, String detail, long end) {
        Context c = getApplicationContext();
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26) {
            nm.createNotificationChannel(new NotificationChannel(CHANNEL, "Unwetterwarnungen", NotificationManager.IMPORTANCE_HIGH));
        }
        SimpleDateFormat f = new SimpleDateFormat("EEE HH:mm", Locale.GERMAN);
        String until = "Bis " + f.format(new Date(end)) + " Uhr. ";
        String text = until + detail;
        Intent open = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        nm.notify(key.hashCode(), new NotificationCompat.Builder(c, CHANNEL)
            .setSmallIcon(R.drawable.ic_fox_warn)
            .setColor(0xFFD9651A)
            .setContentTitle("Warnung vor " + event + (name.isEmpty() ? "" : " in " + name))
            .setContentText(text)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setContentIntent(pi)
            .setAutoCancel(true)
            .build());
    }

    private static HttpURLConnection open(String url) throws Exception {
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        h.setConnectTimeout(15000);
        h.setReadTimeout(20000);
        h.setRequestProperty("User-Agent", "Fox-Wetter Android");
        return h;
    }

    private static String get(String url) throws Exception {
        HttpURLConnection h = open(url);
        try {
            int code = h.getResponseCode();
            if (code == 404) return null;
            if (code != 200) throw new Exception("HTTP " + code);
            try (InputStream in = h.getInputStream()) {
                ByteArrayOutputStream o = new ByteArrayOutputStream();
                byte[] b = new byte[8192];
                for (int n; (n = in.read(b)) > 0; ) o.write(b, 0, n);
                return o.toString("UTF-8");
            }
        } finally {
            h.disconnect();
        }
    }
}
