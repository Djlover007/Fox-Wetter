package com.example.foxwetter;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.util.UUID;

/** Zufällige Kennung dieser Installation für die Lizenz. Bleibt bei Updates gleich und wandert nicht in Backups. */
@CapacitorPlugin(name = "FoxDevice")
public class FoxDevicePlugin extends Plugin {
    @PluginMethod
    public void id(PluginCall call) {
        try {
            File f = new File(getContext().getNoBackupFilesDir(), "geraet.txt");
            String id = "";
            if (f.exists()) {
                try (FileInputStream in = new FileInputStream(f)) {
                    ByteArrayOutputStream o = new ByteArrayOutputStream();
                    for (int c; (c = in.read()) >= 0; ) o.write(c);
                    id = o.toString("UTF-8").trim();
                }
            }
            if (id.isEmpty()) {
                id = "android-" + UUID.randomUUID();
                try (FileOutputStream out = new FileOutputStream(f)) {
                    out.write(id.getBytes("UTF-8"));
                }
            }
            JSObject r = new JSObject();
            r.put("id", id);
            call.resolve(r);
        } catch (Exception e) {
            call.reject("Gerätenummer nicht verfügbar");
        }
    }
}
