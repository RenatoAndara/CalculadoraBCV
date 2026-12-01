package com.calculadora.bcv;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Plugins propios: se registran antes de super.onCreate
        registerPlugin(CompartirPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
