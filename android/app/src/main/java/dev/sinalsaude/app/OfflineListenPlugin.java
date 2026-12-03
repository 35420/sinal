package dev.sinalsaude.app;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognitionSupport;
import android.speech.RecognitionSupportCallback;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import androidx.annotation.RequiresApi;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;
import java.util.List;

/**
 * Transforma a fala em texto SÓ dentro do aparelho (Android 12 ou mais novo). Nunca usa o
 * reconhecimento comum (createSpeechRecognizer), que pode mandar o áudio para a internet.
 * O SpeechRecognizer só pode ser usado na thread principal: tudo aqui passa por onMain().
 */
@CapacitorPlugin(
    name = "OfflineListen",
    permissions = { @Permission(alias = OfflineListenPlugin.MICROPHONE, strings = { Manifest.permission.RECORD_AUDIO }) }
)
public class OfflineListenPlugin extends Plugin {

    static final String MICROPHONE = "microphone";
    private static final String LANGUAGE = "pt-BR";

    private SpeechRecognizer recognizer;
    private PluginCall current;

    private void onMain(Runnable action) {
        getBridge().executeOnMainThread(action);
    }

    private boolean supported() {
        return (
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && SpeechRecognizer.isOnDeviceRecognitionAvailable(getContext())
        );
    }

    private static Intent request() {
        return new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, LANGUAGE)
            .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            .putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
    }

    /** Dá para ouvir português neste aparelho? Não liga o microfone nem pede permissão. */
    @PluginMethod
    public void check(PluginCall call) {
        if (!supported()) {
            resolveStatus(call, "unavailable");
        } else if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            resolveStatus(call, "unknown"); // o Android 12 não diz quais idiomas tem
        } else {
            onMain(() -> checkLanguage(call));
        }
    }

    @RequiresApi(Build.VERSION_CODES.TIRAMISU)
    private void checkLanguage(PluginCall call) {
        Context context = getContext();
        SpeechRecognizer probe = SpeechRecognizer.createOnDeviceSpeechRecognizer(context);
        probe.checkRecognitionSupport(
            request(),
            context.getMainExecutor(),
            new RecognitionSupportCallback() {
                @Override
                public void onSupportResult(RecognitionSupport support) {
                    probe.destroy();
                    if (has(support.getInstalledOnDeviceLanguages())) resolveStatus(call, "ready");
                    else if (has(support.getPendingOnDeviceLanguages())) resolveStatus(call, "downloading");
                    else if (has(support.getSupportedOnDeviceLanguages())) resolveStatus(call, "download");
                    else resolveStatus(call, "unavailable");
                }

                @Override
                public void onError(int error) {
                    probe.destroy();
                    resolveStatus(call, "unknown");
                }
            }
        );
    }

    private static boolean has(List<String> languages) {
        for (String language : languages) {
            if (LANGUAGE.equalsIgnoreCase(language.replace('_', '-'))) return true;
        }
        return false;
    }

    private static void resolveStatus(PluginCall call, String status) {
        call.resolve(new JSObject().put("status", status));
    }

    /** A pessoa pediu: o Android baixa o idioma (é ele que baixa; nada do app é enviado). */
    @PluginMethod
    public void download(PluginCall call) {
        if (!supported() || Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            call.reject("sem reconhecimento no aparelho", "UNAVAILABLE");
            return;
        }
        onMain(() -> {
            SpeechRecognizer loader = SpeechRecognizer.createOnDeviceSpeechRecognizer(getContext());
            loader.triggerModelDownload(request());
            // O pedido sai por uma conexão que ainda está abrindo: destruir já o cancelaria.
            getBridge().getWebView().postDelayed(loader::destroy, 10_000);
            call.resolve();
        });
    }

    @PluginMethod
    public void listen(PluginCall call) {
        if (!supported()) {
            call.reject("sem reconhecimento no aparelho", "UNAVAILABLE");
        } else if (getPermissionState(MICROPHONE) == PermissionState.GRANTED) {
            onMain(() -> start(call));
        } else {
            requestPermissionForAlias(MICROPHONE, call, "microphoneAnswer");
        }
    }

    @PermissionCallback
    private void microphoneAnswer(PluginCall call) {
        if (call == null) return;
        if (getPermissionState(MICROPHONE) == PermissionState.GRANTED) onMain(() -> start(call));
        else call.reject("microfone bloqueado", "DENIED");
    }

    @RequiresApi(Build.VERSION_CODES.S)
    private void start(PluginCall call) {
        finish("CANCELED"); // só uma escuta por vez
        current = call;
        recognizer = SpeechRecognizer.createOnDeviceSpeechRecognizer(getContext());
        recognizer.setRecognitionListener(new Listener(call));
        recognizer.startListening(request());
    }

    /** Terminou de falar: espera o resultado do que já foi ouvido. */
    @PluginMethod
    public void stop(PluginCall call) {
        onMain(() -> {
            if (recognizer != null) recognizer.stopListening();
            call.resolve();
        });
    }

    /** Desliga o microfone e descarta o que foi ouvido. */
    @PluginMethod
    public void cancel(PluginCall call) {
        onMain(() -> {
            finish("CANCELED");
            call.resolve();
        });
    }

    /** Na thread principal. Desliga tudo; se alguém esperava a frase, responde com o erro. */
    private void finish(String error) {
        PluginCall waiting = release();
        if (waiting != null) waiting.reject("não foi possível ouvir", error);
    }

    private PluginCall release() {
        PluginCall waiting = current;
        current = null;
        if (recognizer != null) recognizer.destroy();
        recognizer = null;
        return waiting;
    }

    private static String best(Bundle results) {
        ArrayList<String> texts = results == null ? null : results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        return texts == null || texts.isEmpty() || texts.get(0) == null ? "" : texts.get(0).trim();
    }

    private static String code(int error) {
        switch (error) {
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS:
                return "DENIED";
            case SpeechRecognizer.ERROR_NO_MATCH:
            case SpeechRecognizer.ERROR_SPEECH_TIMEOUT:
                return "NO_SPEECH";
            case SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED:
            case SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE:
                return "NO_LANGUAGE";
            default:
                return "FAILED";
        }
    }

    /** Responde só pela escuta que o criou: uma resposta atrasada da anterior é ignorada. */
    private class Listener implements RecognitionListener {

        private final PluginCall call;

        Listener(PluginCall call) {
            this.call = call;
        }

        @Override
        public void onPartialResults(Bundle results) {
            String text = best(results);
            if (call == current && !text.isEmpty()) notifyListeners("partial", new JSObject().put("text", text));
        }

        @Override
        public void onResults(Bundle results) {
            if (call != current) return;
            String text = best(results);
            if (text.isEmpty()) {
                finish("NO_SPEECH");
                return;
            }
            release();
            call.resolve(new JSObject().put("text", text));
        }

        @Override
        public void onError(int error) {
            if (call == current) finish(code(error));
        }

        @Override
        public void onReadyForSpeech(Bundle params) {}

        @Override
        public void onBeginningOfSpeech() {}

        @Override
        public void onRmsChanged(float level) {}

        @Override
        public void onBufferReceived(byte[] buffer) {}

        @Override
        public void onEndOfSpeech() {}

        @Override
        public void onEvent(int type, Bundle params) {}
    }

    /** O app saiu da frente: o microfone não fica ligado. (Chamado na thread principal.) */
    @Override
    protected void handleOnPause() {
        finish("CANCELED");
    }

    @Override
    protected void handleOnDestroy() {
        finish("CANCELED");
    }
}
