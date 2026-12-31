package com.example.foxwetter;

import android.Manifest;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import androidx.core.app.NotificationManagerCompat;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.concurrent.TimeUnit;

/** Schaltet die Unwetter-Meldungen ein und aus. Geprüft wird alle 30 Minuten im Hintergrund. */
@CapacitorPlugin(
    name = "FoxWarn",
    permissions = { @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS }) }
)
public class FoxWarnPlugin extends Plugin {
    private static final String WORK = "fox-warnungen";

    @PluginMethod
    public void enable(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notifications") != PermissionState.GRANTED) {
            requestPermissionForAlias("notifications", call, "afterPermission");
        } else {
            finishEnable(call);
        }
    }

    @PermissionCallback
    private void afterPermission(PluginCall call) {
        if (call != null) finishEnable(call);
    }

    private void finishEnable(PluginCall call) {
        boolean ok = NotificationManagerCompat.from(getContext()).areNotificationsEnabled();
        if (ok) {
            if (!save(call)) return;
            schedule(true);
        }
        JSObject r = new JSObject();
        r.put("granted", ok);
        call.resolve(r);
    }

    /** Warnungen außerhalb Deutschlands für die Anzeige in der App. */
    @PluginMethod
    public void europe(PluginCall call) {
        final String cc = call.getString("cc", ""), codes = call.getString("codes", "");
        final Double lat = call.getDouble("lat"), lon = call.getDouble("lon");
        if (lat == null || lon == null) {
            call.reject("Ort fehlt");
            return;
        }
        new Thread(() -> {
            try {
                JSArray l = new JSArray();
                for (EuropeWarn.Item w : WarnWorker.europe(cc, codes, lat, lon)) {
                    JSObject o = new JSObject();
                    o.put("event", w.event);
                    o.put("severity", w.severity);
                    o.put("level", WarnWorker.color(w.severity));
                    o.put("area", w.area);
                    o.put("onset", w.onset);
                    o.put("expires", w.expires);
                    l.put(o);
                }
                JSObject r = new JSObject();
                r.put("alerts", l);
                call.resolve(r);
            } catch (Exception e) {
                call.reject("Warnungen nicht erreichbar");
            }
        }).start();
    }

    @PluginMethod
    public void setPlace(PluginCall call) {
        if (!save(call)) return;
        schedule(false);
        call.resolve();
    }

    @PluginMethod
    public void disable(PluginCall call) {
        WorkManager.getInstance(getContext()).cancelUniqueWork(WORK);
        prefs(getContext()).edit().clear().apply();
        call.resolve();
    }

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("fox_warn", Context.MODE_PRIVATE);
    }

    private boolean save(PluginCall call) {
        Double lat = call.getDouble("lat"), lon = call.getDouble("lon");
        if (lat == null || lon == null) {
            call.reject("Ort fehlt");
            return false;
        }
        String key = lat + "," + lon;
        SharedPreferences p = prefs(getContext());
        SharedPreferences.Editor e = p.edit();
        if (!key.equals(p.getString("place", ""))) e.clear(); // anderer Ort: alte Meldungen vergessen
        e.putString("place", key).putString("lat", "" + lat).putString("lon", "" + lon);
        e.putString("cc", call.getString("cc", "DE")).putString("codes", call.getString("codes", ""));
        e.putString("name", call.getString("name", "")).apply();
        return true;
    }

    private void schedule(boolean now) {
        Constraints net = new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
        PeriodicWorkRequest w = new PeriodicWorkRequest.Builder(WarnWorker.class, 30, TimeUnit.MINUTES).setConstraints(net).build();
        WorkManager.getInstance(getContext()).enqueueUniquePeriodicWork(
            WORK, now ? ExistingPeriodicWorkPolicy.CANCEL_AND_REENQUEUE : ExistingPeriodicWorkPolicy.KEEP, w);
    }
}
