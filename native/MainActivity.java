package com.example.foxwetter;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(FoxWarnPlugin.class);
        registerPlugin(FoxDevicePlugin.class);
        super.onCreate(savedInstanceState);
        // Zurück-Taste schließt zuerst das Regenradar, dann die App
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView w = getBridge() == null ? null : getBridge().getWebView();
                if (w != null && w.canGoBack()) w.goBack();
                else finish();
            }
        });
    }
}
