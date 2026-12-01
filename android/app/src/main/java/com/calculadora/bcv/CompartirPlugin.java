package com.calculadora.bcv;

import android.content.Intent;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Plugin propio de Capacitor: abre la hoja de compartir de Android (WhatsApp, SMS,
 * Telegram, correo, "Copiar", etc.) con un texto plano. Autor: Renato Andara (RA 2026)
 *
 * Se llama desde TypeScript con registerPlugin('Compartir').compartir({ texto, titulo }).
 */
@CapacitorPlugin(name = "Compartir")
public class CompartirPlugin extends Plugin {

    @PluginMethod
    public void compartir(PluginCall call) {
        String texto = call.getString("texto");
        if (texto == null || texto.isEmpty()) {
            call.reject("Falta el texto a compartir.");
            return;
        }
        String titulo = call.getString("titulo", "Compartir");

        Intent envio = new Intent(Intent.ACTION_SEND);
        envio.setType("text/plain");
        envio.putExtra(Intent.EXTRA_TEXT, texto);

        Intent selector = Intent.createChooser(envio, titulo);
        getActivity().startActivity(selector);
        call.resolve();
    }
}
