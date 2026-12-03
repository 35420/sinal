package dev.sinalsaude.app;

import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Set;

/**
 * Fala um texto em português, SÓ com voz instalada no aparelho. O Android também oferece
 * vozes pela internet, que mandariam a frase (dado de saúde) para fora: não são usadas.
 */
@CapacitorPlugin(name = "OfflineSpeech")
public class OfflineSpeechPlugin extends Plugin {

    private TextToSpeech tts;
    private boolean ready = false;
    private PluginCall current;

    @PluginMethod
    public synchronized void speak(PluginCall call) {
        String text = call.getString("text", "");
        if (text == null || text.trim().isEmpty()) {
            call.reject("sem texto", "EMPTY");
            return;
        }
        finish(current, null);
        current = call;
        if (ready) {
            start(call, text);
            return;
        }
        if (tts != null) tts.shutdown();
        tts =
            new TextToSpeech(getContext(), (status) -> {
                synchronized (this) {
                    ready = status == TextToSpeech.SUCCESS;
                    if (current != call) return; // parou ou pediu outra frase
                    if (ready) start(call, text);
                    else finish(call, "NO_VOICE");
                }
            });
    }

    @PluginMethod
    public synchronized void stop(PluginCall call) {
        if (tts != null) tts.stop();
        finish(current, null);
        call.resolve();
    }

    private void start(PluginCall call, String text) {
        Voice voice = offlinePortugueseVoice();
        if (voice == null || tts.setVoice(voice) != TextToSpeech.SUCCESS) {
            finish(call, "NO_VOICE");
            return;
        }
        tts.setSpeechRate(0.95f);
        tts.setOnUtteranceProgressListener(
            new UtteranceProgressListener() {
                @Override
                public void onStart(String id) {}

                @Override
                public void onDone(String id) {
                    end(id, call, null);
                }

                @Override
                public void onError(String id) {
                    end(id, call, "FAILED");
                }
            }
        );
        int result = tts.speak(text, TextToSpeech.QUEUE_FLUSH, new Bundle(), call.getCallbackId());
        if (result != TextToSpeech.SUCCESS) finish(call, "FAILED");
    }

    private synchronized void end(String id, PluginCall call, String error) {
        if (id.equals(call.getCallbackId())) finish(call, error);
    }

    /** Responde uma vez só a cada pedido. */
    private synchronized void finish(PluginCall call, String error) {
        if (call == null || call != current) return;
        current = null;
        if (error == null) call.resolve();
        else call.reject("não foi possível falar", error);
    }

    /** Português do Brasil de preferência; nunca uma voz que precise de internet. */
    private Voice offlinePortugueseVoice() {
        Set<Voice> voices;
        try {
            voices = tts.getVoices();
        } catch (RuntimeException error) {
            return null; // alguns mecanismos de voz falham aqui
        }
        Voice best = null;
        if (voices == null) return null;
        for (Voice voice : voices) {
            String language = voice.getLocale().getLanguage();
            if (!"pt".equals(language) && !"por".equals(language)) continue;
            if (voice.isNetworkConnectionRequired()) continue;
            Set<String> features = voice.getFeatures();
            if (features != null && features.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) continue;
            if (best == null || score(voice) > score(best)) best = voice;
        }
        return best;
    }

    private static int score(Voice voice) {
        String country = voice.getLocale().getCountry();
        boolean brazil = "BR".equals(country) || "BRA".equals(country);
        return (brazil ? 10_000 : 0) + voice.getQuality();
    }

    @Override
    protected void handleOnDestroy() {
        if (tts != null) tts.shutdown();
        tts = null;
        ready = false;
    }
}
