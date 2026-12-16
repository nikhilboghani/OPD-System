package com.opdsystem.app;

import android.os.Bundle;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                setEnabled(false);
                getBridge().getWebView().evaluateJavascript(
                    "window.dispatchEvent(new Event('velora:back', {cancelable:true}))",
                    result -> {
                        // A cancelled event means the web app handled Back.
                        if (!"false".equals(result)) {
                            getOnBackPressedDispatcher().onBackPressed();
                        }
                        setEnabled(true);
                    }
                );
            }
        });
    }
}
